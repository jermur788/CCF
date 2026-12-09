#!/usr/bin/env node
// Real-browser capture for MULTI-2D-HEDGEROW-FOUNDATION-V1 (adapted from tests/view25d-hedgerows/capture-hedgerows.mjs).
// Launches Chromium with GPU flags (or SwiftShader if --angle swiftshader), connects over CDP to a running SitkaP1 UI
// server, waits for the Hedgerow Foundation banks and the hedgerow trees, records the bank summary, the shared bank
// materials (alpha-to-coverage) and the WebGL context antialias flag, captures wide + close-up screenshots, checks 0
// console / network / CSP errors, measures median & p95 frame time and checks remount memory. Exit 1 when the banks are
// not drawn, the context is not antialiased, the foliage material lacks alphaToCoverage or any browser error occurred.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland, startMenuState } from '../shared/start-menu.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};

const url = opt('url');
const outDir = opt('out');
const angle = opt('angle', 'gl');
const chromeBin = opt('chrome', '/usr/bin/chromium');
const vpW = Number(opt('width', '1920'));
const vpH = Number(opt('height', '1080'));
const prefix = opt('prefix', '');

if (!url || !outDir) {
  console.error('Usage: node capture-hedgerow-foundation.mjs --url <http://127.0.0.1:PORT/s/CAP/multi> --out <evidenceDir> [--angle gl|swiftshader] [--prefix name-]');
  process.exit(2);
}

mkdirSync(outDir, { recursive: true });

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP WebSocket failed')), { once: true });
    });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && cdp.pending.has(msg.id)) {
        const { resolve, reject } = cdp.pending.get(msg.id);
        cdp.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        cdp.events.push(msg);
      }
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evaluate(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) {
    throw new Error('page error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  }
  return res.result.value;
}

async function waitFor(cdp, expr, what, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(cdp, '(async () => Boolean(await (' + expr + ')))()').catch(() => false)) return true;
    await sleep(100);
  }
  throw new Error('timed out waiting for ' + what);
}

async function clickEl(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 20000);
  await evaluate(cdp, `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await sleep(80);
  const pt = await evaluate(cdp, `(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, ok: r.width > 0 && r.height > 0 };
  })()`);
  if (!pt || !pt.ok) throw new Error('cannot click ' + selector);
  const base = { x: pt.x, y: pt.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
  await sleep(220);
}

const ADAPTER = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href))";
const STORE = "(await import(new URL('multi/store.js', location.href).href))";

function percentile(arr, p) {
  const s = arr.slice().sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return Number(s[idx].toFixed(3));
}

function stats(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  const med = s[Math.floor(s.length / 2)];
  return {
    samples: s.length,
    minMs: Number(s[0].toFixed(3)),
    medianMs: Number(med.toFixed(3)),
    p95Ms: percentile(s, 95),
    maxMs: Number(s[s.length - 1].toFixed(3)),
  };
}

async function launchChrome() {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-hedgebank-chrome-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const flags = [
    '--headless=new',
    '--no-sandbox',
    '--ozone-platform=x11',
    '--use-gl=angle',
    '--use-angle=' + angle,
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${vpW},${vpH}`,
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
  ];
  if (angle === 'gl') flags.push('--enable-gpu');
  else flags.push('--enable-unsafe-swiftshader');
  flags.push('about:blank');

  const child = spawn(chromeBin, flags, { stdio: 'ignore', env: { ...process.env, DISPLAY: process.env.DISPLAY || ':0' } });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(100);
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* retry */ }
  }
  if (!target) {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    throw new Error('Chromium did not expose CDP target');
  }
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), child, profile };
}

async function main() {
  const { cdp, child, profile } = await launchChrome();
  const consoleErrors = [];
  const networkErrors = [];
  const cspErrors = [];

  const drainEvents = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      } else if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') {
        consoleErrors.push(JSON.stringify(e.params.args).slice(0, 300));
      } else if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) cspErrors.push(txt);
        else consoleErrors.push(txt);
      } else if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        const u = e.params.response?.url || '';
        if (st === 404 || st >= 500) networkErrors.push(st + ' ' + u);
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) networkErrors.push('EXTERNAL ' + u);
      } else if (e.method === 'Network.loadingFailed' && !e.params.canceled) {
        networkErrors.push('LOAD_FAIL ' + (e.params.errorText || ''));
      }
    }
    cdp.events.length = 0;
  };

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });

    await cdp.send('Page.navigate', { url });
    await sleep(400);
    await dismissIntroOpening(cdp);
    await waitFor(cdp, "(document.querySelectorAll('#crowns use').length > 0 || document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true') && !document.documentElement.classList.contains('busy')", '2D ready or blank start');

    const blank = await evaluate(cdp, "document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true' && document.querySelectorAll('#crowns use').length === 0");
    if (blank) {
      if (!(await startMenuState(cdp)).open) await clickEl(cdp, '#menu-open');
      await clickEl(cdp, '#woodland-open');
      await waitFor(cdp, "document.getElementById('woodland-dialog')?.open === true && document.querySelector('input[name=\"woodland-choice\"][value=\"ma-1\"]')", 'MA-1 radio');
      const radioId = await evaluate(cdp, "document.querySelector('input[name=\"woodland-choice\"][value=\"ma-1\"]').id");
      await clickEl(cdp, `label[for="${radioId}"]`);
      if (await evaluate(cdp, "Boolean(document.getElementById('woodland-economy')?.checked)")) await clickEl(cdp, '#woodland-economy');
      await clickEl(cdp, '#woodland-create');
      await waitFor(cdp, "document.querySelectorAll('#crowns use').length > 0 && !document.documentElement.classList.contains('busy')", 'MA-1 woodland loaded', 40000);
    }
    if ((await startMenuState(cdp)).open) await closeStartMenuToWoodland(cdp);

    // Switch to 2.5D view via real UI button.
    await clickEl(cdp, '#view-mode-25d');
    await waitFor(cdp, "Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && document.getElementById('view-mode-25d')?.getAttribute('aria-pressed') === 'true'", '2.5D mounted');

    // Wait for realistic assets + hedgerow trees + paths-road to finish decoding.
    await waitFor(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      if (!d || !d.assets || !d.assets.ready || !d.surround || !d.surround.drawn) return false;
      if (d.hedgerow && d.hedgerow.state === 'pending') return false;
      if (d.hedgebank && d.hedgebank.state === 'pending') return false;
      return true;
    })()`, '2.5D assets and hedgerow ready', 45000);
    await sleep(400);

    const glInfo = await evaluate(cdp, `(() => {
      const c = document.querySelector('#view25d-host canvas.view25d-canvas');
      const gl = c && c.getContext('webgl2');
      if (!gl) return { renderer: null, vendor: null };
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        glRenderer: gl.getParameter(gl.RENDERER),
      };
    })()`);

    const diag = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      return {
        counts: d.counts,
        memory: d.memory,
        renderInfo: d.renderInfo,
        surround: d.surround,
        hedgerowTrees: d.hedgerowTrees || null,
        hedgerow: d.hedgerow ? { state: d.hedgerow.state, ready: d.hedgerow.ready, error: d.hedgerow.error, textures: d.hedgerow.textures, uniqueHawthornGeometries: d.hedgerow.uniqueHawthornGeometries, materials: d.hedgerow.materials } : null,
        assetsReady: d.assets ? d.assets.ready : false,
        hedgerowBanks: d.hedgerowBanks || null,
        hedgebank: d.hedgebank ? { state: d.hedgebank.state, ready: d.hedgebank.ready, error: d.hedgebank.error, textures: d.hedgebank.textures,
          uniqueGeometries: d.hedgebank.uniqueGeometries, materials: d.hedgebank.materials, lodDistancesM: d.hedgebank.lodDistancesM, maxDistanceM: d.hedgebank.maxDistanceM } : null,
        antialias: d.antialias,
      };
    })()`);

    const saveShot = async (name) => {
      await sleep(250);
      const res = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      const p = join(outDir, prefix + name);
      writeFileSync(p, Buffer.from(res.data, 'base64'));
      return { file: p, bytes: statSync(p).size };
    };

    const shots = {};
    // 1. Default fit view + frame-time benchmark.
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
    shots.defaultFit = await saveShot('01-default-fit.png');
    const benchFit = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().benchmarkFrames(30))()`);

    // 2. Wide surround view (shows perimeter hedgerow, hawthorn/oak/beech mix, lane, field hedges, farmstead, mist).
    const fp = diag.surround.footprint;
    const cx = (fp.minXM + fp.maxXM) / 2;
    const cz = (fp.minZM + fp.maxZM) / 2;
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${cx}, 0, ${cz}, { zoom: 0.65, polarDeg: 44, azimuthDeg: 22 }))()`);
    shots.wideSurround = await saveShot('02-wide-surround.png');
    const benchWide = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().benchmarkFrames(30))()`);

    // 3. Woodland edge / rack entrance close-up (shows rack entrance gap, gravel road, nearby gnarled hawthorn & oak/beech).
    const ent = diag.surround.perimeterHedge && diag.surround.perimeterHedge.entrance;
    const ex = ent && ent.available ? ent.centre.xM : fp.minXM;
    const ez = ent && ent.available ? ent.centre.zM : fp.minZM;
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${ex}, 2.0, ${ez}, { zoom: 2.2, polarDeg: 52, azimuthDeg: -28 }))()`);
    shots.edgeEntrance = await saveShot('03-woodland-edge-rack-entrance.png');
    const benchEntrance = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().benchmarkFrames(20))()`);

    // 4. Close-up on north/east perimeter hedgerow standards (gnarled hawthorns + mature oak & beech).
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${fp.maxXM + 3}, 4.0, ${fp.maxZM - 4}, { zoom: 1.9, polarDeg: 55, azimuthDeg: 35 }))()`);
    shots.hedgerowCloseup = await saveShot('04-hedgerow-standards-closeup.png');

    // 5. Close-up of the east perimeter hedgebank (trunks of the hedgerow standards sprouting from the sod bank).
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${fp.maxXM + 6}, 1.5, ${cz}, { zoom: 3.6, polarDeg: 58, azimuthDeg: 35 }))()`);
    shots.bankCloseEast = await saveShot('05-east-hedgebank-close.png');
    // 6. Low close-up of the camera-facing south side (low field_low bank) from the field.
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${fp.minXM + 6}, 1.0, ${fp.minZM - 3}, { zoom: 3.0, polarDeg: 60, azimuthDeg: 20 }))()`);
    shots.bankCloseSouth = await saveShot('06-south-hedgebank-close.png');

    // Non-pickable check: hitTestClientPoint at canvas point projected over a surround position outside the stand.
    const surroundPick = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const p = d.projectWorldToClient(${fp.maxXM + 5}, 3.0, ${fp.maxZM - 4});
      if (!p) return { projected: false, hit: null };
      return { projected: true, hit: d.hitTestClientPoint(p.clientX, p.clientY) };
    })()`);

    // Remount leak check: 2.5D -> 2D -> 2.5D -> check memory stability.
    const memBefore = diag.memory;
    await clickEl(cdp, '#view-mode-2d');
    await waitFor(cdp, "document.getElementById('view-mode-2d')?.getAttribute('aria-pressed') === 'true'", 'back to 2D');
    await sleep(200);
    await clickEl(cdp, '#view-mode-25d');
    await waitFor(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      if (!d || !d.assets || !d.assets.ready || !d.surround || !d.surround.drawn) return false;
      if (d.hedgerow && d.hedgerow.state === 'pending') return false;
      if (d.hedgebank && d.hedgebank.state === 'pending') return false;
      return true;
    })()`, 'remount 2.5D ready', 45000);
    await sleep(300);
    const memAfterRemount = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().memory)()`);

    drainEvents();

    const allFrames = [...benchFit, ...benchWide, ...benchEntrance];
    const telemetry = {
      angle,
      viewport: `${vpW}x${vpH}`,
      gl: glInfo,
      consoleErrors,
      networkErrors,
      cspErrors,
      diag,
      surroundPick,
      memory: { before: memBefore, afterRemount: memAfterRemount },
      frameTimes: {
        defaultFit: stats(benchFit),
        wideSurround: stats(benchWide),
        edgeEntrance: stats(benchEntrance),
        combined: stats(allFrames),
      },
      shots,
    };
    const tPath = join(outDir, prefix + 'telemetry.json');
    writeFileSync(tPath, JSON.stringify(telemetry, null, 2) + '\n');
    console.log(JSON.stringify({
      gl: glInfo,
      errors: { console: consoleErrors.length, network: networkErrors.length, csp: cspErrors.length },
      hedgerowTrees: diag.hedgerowTrees,
      hedgerowBanks: diag.hedgerowBanks,
      antialias: diag.antialias,
      surroundEntrance: ent,
      surroundPick,
      memory: telemetry.memory,
      frameTimes: telemetry.frameTimes,
      telemetryPath: tPath,
      shots,
    }, null, 2));

    const okErrors = consoleErrors.length === 0 && networkErrors.length === 0 && cspErrors.length === 0;
    if (!okErrors) {
      console.error('BROWSER ERRORS:', { consoleErrors, networkErrors, cspErrors });
      process.exitCode = 1;
    }
    const foliage = diag.hedgebank && (diag.hedgebank.materials || []).find((m) => m.name === 'hedgebank-foliage');
    const okBanks = diag.hedgerowBanks && diag.hedgerowBanks.drawn === true && diag.antialias === true && foliage && foliage.alphaToCoverage === true &&
      diag.hedgebank.textures.every((t) => t.decoded);
    console.log('HEDGEBANK-CAPTURE ' + (okBanks && okErrors ? 'PASS' : 'FAIL') + ': banks drawn ' + Boolean(diag.hedgerowBanks && diag.hedgerowBanks.drawn) +
      ', antialias ' + diag.antialias + ', foliage alphaToCoverage ' + Boolean(foliage && foliage.alphaToCoverage) + ', browser errors ' + (consoleErrors.length + networkErrors.length + cspErrors.length));
    if (!okBanks) process.exitCode = 1;
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
