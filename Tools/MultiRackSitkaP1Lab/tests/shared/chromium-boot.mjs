// Shared launch, layout, hit testing and disposable server helpers for the /multi browser drivers.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serverStoppedCleanly } from './server-stop.mjs';
export const LAB_ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const DEFAULT_DOTNET = process.env.DOTNET || 'dotnet';
export const DEFAULT_UI_DLL = process.env.UI_DLL || (
  existsSync(join(LAB_ROOT, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll'))
    ? join(LAB_ROOT, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll')
    : join(LAB_ROOT, 'src/Ui/bin/Debug/net8.0/sitkap1-ui.dll')
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function defaultChromiumExecutable() {
  return process.env.CHROMIUM || process.env.CHROME || process.env.EDGE ||
    (process.platform === 'win32'
      ? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
      : '/usr/bin/chromium');
}

export function defaultAngleBackend() {
  return process.env.CCF_ANGLE || process.env.VIEW25D_ANGLE || 'gl';
}

// Headless Chromium launch flags. WebGL journeys always enable ANGLE (CCF_ANGLE=gl by default) and omit --disable-gpu.
// Only explicit WebGL-disabled fallback checks pass { noWebgl: true }.
export function chromiumLaunchArgs(width, height, { angle, noWebgl = false, extra = [] } = {}) {
  const base = [
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${width},${height}`,
  ];
  const gpu = noWebgl
    ? ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis', '--disable-gpu']
    : ['--use-gl=angle', `--use-angle=${angle || defaultAngleBackend()}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  return [...base, ...gpu, ...extra];
}

export function noOverflowExpr(width) {
  return `(() => {
    const doc = document.documentElement.scrollWidth;
    const body = document.body.scrollWidth;
    const scroll = window.scrollX;
    return { ok: window.innerWidth === ${width} && doc <= ${width} && body <= ${width} && scroll === 0, width: ${width}, innerWidth: window.innerWidth, doc, body, scroll };
  })()`;
}

async function evalCdp(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'evaluate error');
  }
  return res.result?.value;
}

// Finds any unobstructed pickable tree on the active 2.5D canvas matching an optional predicate on (tree, area, view).
export async function findVisibleStandTree(cdp, areaId, predicateSource = 't.isLiving') {
  return evalCdp(cdp, `(async () => {
    const s = await import(new URL('multi/store.js', location.href));
    const a = await import(new URL('multi/map/view25d/adapter.js', location.href));
    const d = a.getActiveView25dDiagnostics?.();
    const canvas = document.querySelector('#view25d-host canvas');
    const view = s.state.view;
    const targetAreaId = ${JSON.stringify(areaId)} || s.state.areaId;
    const area = view?.areas?.find((x) => x.areaId === targetAreaId);
    if (!d || !canvas || !area) return null;
    const pred = (t, area, view) => Boolean(${predicateSource});
    const candidates = area.trees.filter((t) => pred(t, area, view));
    const offsets = [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]];
    for (const tree of candidates) {
      const h = tree.heightM || 14;
      const fractions = tree.isLiving ? [0.75, 0.60, 0.88, 0.45] : [0.02, 0.12, 0.35];
      for (const f of fractions) {
        const p = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + h * f, tree.zm);
        if (!p) continue;
        for (const [dx, dy] of offsets) {
          const x = p.clientX + dx, y = p.clientY + dy;
          if (document.elementFromPoint(x, y) !== canvas) continue;
          const hit = d.hitTestClientPoint(x, y);
          if (hit && hit.hitKind === 'tree' && hit.areaId === targetAreaId && hit.treeId === tree.treeId) {
            return { areaId: targetAreaId, treeId: tree.treeId, x, y, xm: tree.xm, zm: tree.zm, speciesId: tree.speciesId };
          }
        }
      }
    }
    return null;
  })()`);
}

// Starts a fresh isolated sitkap1-ui server on a scratch fixture copy with its own XDG_DATA_HOME, invokes work({ url, baseUrl, scratch }),
// then stops the server on SIGINT and verifies exit 0 + empty stderr (Windows: see server-stop.mjs). A failure in work wins
// over an unclean stop, so the real reason is the one reported.
export async function withFreshServer(work, { extraArgs = [], env = {}, label = 'server', fixture = 'derived', dll = DEFAULT_UI_DLL } = {}) {
  const scratch = await mkdtemp(join(tmpdir(), `ccf-drv-${label}-`));
  const fxDir = join(scratch, 'fixture');
  const xdg = join(scratch, 'xdg');
  await mkdir(xdg, { recursive: true });
  await cp(join(LAB_ROOT, 'fixtures', fixture), fxDir, { recursive: true });
  const child = spawn(DEFAULT_DOTNET, [dll, fxDir, ...extraArgs], {
    cwd: LAB_ROOT,
    env: { ...process.env, XDG_DATA_HOME: xdg, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d.toString(); });
  child.stderr.on('data', (d) => { err += d.toString(); });
  const exited = new Promise((resolve) => {
    child.once('exit', (code, signal) => resolve({ code, signal }));
    child.once('error', (error) => resolve({ error }));
  });
  let failed = false;
  try {
    const deadline = Date.now() + 30000;
    let baseUrl = null;
    while (Date.now() < deadline && !baseUrl) {
      const m = out.match(/http:\/\/127\.0\.0\.1:[0-9]+\/s\/[0-9a-f]{64}\//);
      if (m) baseUrl = m[0];
      else await sleep(80);
    }
    if (!baseUrl) throw new Error(`${label} printed no launch URL: ${err.slice(0, 300)}`);
    return await work({ baseUrl, url: baseUrl + 'multi', scratch, xdg, fxDir });
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    child.kill('SIGINT');
    const exit = await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 8000, null).unref())]);
    if (!exit) {
      child.kill('SIGKILL');
      await exited;
    }
    await rm(scratch, { recursive: true, force: true }).catch(() => {});
    if (!serverStoppedCleanly(exit, err)) {
      const problem = `${label} unclean shutdown: exit=${JSON.stringify(exit)} stderr=${err.replace(/\/s\/[0-9a-f]{64}\//g, '/s/<cap>/').slice(0, 400)}`;
      if (failed) console.error(problem);
      else throw new Error(problem);
    }
  }
}

// Chromium reports a refused request in both Network and Log. Match the exact
// endpoint and maximum number of 409s exercised by this phase's refusal checks.
export function expectedConflicts(routes) {
  const limits = { response: { ...routes }, log: { ...routes } };
  return (event) => {
    const { entry, response } = event.params;
    const network = event.method === 'Network.responseReceived';
    if (network ? response.status !== 409 : entry.source !== 'network' || !/status of 409\b/.test(entry.text)) return false;
    const route = (network ? response.url : entry.url)?.split('/api/multi/')[1];
    const remaining = network ? limits.response : limits.log;
    if (!(remaining[route] > 0)) {
      console.error('Unexpected HTTP 409 on ' + route);
      return false;
    }
    remaining[route]--;
    if (network) console.log('EXPECTED HTTP 409 on ' + route);
    return true;
  };
}
