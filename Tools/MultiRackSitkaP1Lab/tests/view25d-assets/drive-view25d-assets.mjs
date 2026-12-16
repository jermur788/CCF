// CCF Multi-2D — Angled 2.5D Stand View realistic assets V3 verifier over native-Linux Chromium (CDP).
// Asset-derived behavioural equivalents of the procedural Phase E checks in tests/view25d-slice/drive-view25d-slice.mjs
// (which is reused unchanged by run-view25d-assets-linux.sh). CDP helpers, the mixed-stand recipe (seed 20261202, 60 x 48 m,
// 3 racks, age 40, 650 stems/ha, 20 % oak / 20 % beech), the close-up framing search and the Year-12 Crop Tree + Work
// Plan sequence are carried over from that driver; the assertions are new and target the supplied-asset render path.
// Usage: node drive-view25d-assets.mjs --url <flat /multi URL> --slope-url <slope /multi URL> --out <dir> --viewport WxH
//        [--save-screenshots 1] [--chrome <path>] [--gpu swiftshader|d3d12]
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland, enterDefaultWoodland, startMenuState } from '../shared/start-menu.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';
import { defaultAngleBackend, defaultChromiumExecutable, noOverflowExpr, withFreshServer } from '../shared/chromium-boot.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
let flatUrl = opt('url');
let slopeUrl = opt('slope-url');
const outDir = opt('out', '.');
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);
const saveShots = opt('save-screenshots', '0') === '1';
const CHROME = opt('chrome', defaultChromiumExecutable());
const GPU = opt('gpu', defaultAngleBackend());
if (!Number.isFinite(vpW) || !Number.isFinite(vpH)) {
  console.error('Usage: node drive-view25d-assets.mjs [--url <flatUrl> --slope-url <slopeUrl>] --out <dir> --viewport <WxH> [--save-screenshots 1]');
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

let failures = 0;
const vpTag = `[${vpW}x${vpH}]`;
const log = (msg) => console.log(msg);
function check(ok, title) {
  log(`${ok ? 'PASS' : 'FAIL'} ${vpTag} ${title}`);
  if (!ok) failures += 1;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (arr) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const pct = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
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
        if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
      } else if (msg.method) {
        cdp.events.push(msg);
      }
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve) => { const srv = net.createServer(); srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); }); });
}

// Launch flags per backend. Honors CCF_ANGLE / VIEW25D_ANGLE / --gpu (default gl on Linux for real WebGL2).
// d3d12 = headful WSLg X11 window, ANGLE over Mesa's d3d12 Gallium driver on the host GPU (needs DISPLAY + GALLIUM_DRIVER).
export function chromeFlags(gpu, w, h) {
  const common = ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${w},${h}`];
  if (gpu === 'd3d12') return [...common, '--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu', '--window-position=0,0'];
  const angle = process.env.CCF_ANGLE || process.env.VIEW25D_ANGLE || gpu || defaultAngleBackend();
  return [...common, '--headless=new', '--use-gl=angle', `--use-angle=${angle}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
}

async function launchChrome(w, h) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-view25d-assets-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const env = { ...process.env };
  if (GPU === 'd3d12') Object.assign(env, { GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: '/usr/lib/wsl/lib', DISPLAY: env.DISPLAY || ':0' });
  const child = spawn(CHROME, [...chromeFlags(GPU, w, h), '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', env });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(100);
    try { target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page'); } catch { /* retry */ }
  }
  if (!target) { try { child.kill('SIGKILL'); } catch { /* ignore */ } throw new Error('Chromium did not expose a CDP page target'); }
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), child, profile };
}

async function evaluate(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error('page error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  return res.result.value;
}
async function waitFor(cdp, expr, what, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(cdp, '(async () => Boolean(await (' + expr + ')))()').catch(() => false)) return true;
    await sleep(100);
  }
  const alert = await evaluate(cdp, "document.getElementById('alert')?.textContent?.slice(0, 200) || ''").catch(() => '');
  throw new Error('timed out waiting for ' + what + ' | alert=' + alert);
}
async function clickPoint(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
  await sleep(220);
}
async function clickEl(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 15000);
  await evaluate(cdp, `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await sleep(60);
  const pt = await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, ok: r.width > 0 && r.height > 0 }; })()`);
  if (!pt || !pt.ok) throw new Error('cannot click ' + selector);
  await clickPoint(cdp, pt.x, pt.y);
}
async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => {
    const r = await fetch(${JSON.stringify(path)}, ${body === undefined
      ? `{ method: 'GET', cache: 'no-store' }`
      : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text(); let p = null; try { p = JSON.parse(raw); } catch {}
    return { status: r.status, payload: p };
  })()`);
}

const STORE = "(await import(new URL('multi/store.js', location.href).href))";
const ADAPTER = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href))";
const DIAG = `(${ADAPTER}).getActiveView25dDiagnostics()`;
const inspShows = (treeId) => `(async () => document.getElementById('insp-id')?.textContent === (${STORE}).treeTitle(${JSON.stringify(treeId)}))()`;
const INSP_TREE_ID_EXPR = `(async () => { const st = ${STORE}; const t = document.getElementById('insp-id')?.textContent || ''; const sel = st.selectedId(); return sel && st.treeTitle(sel) === t ? sel : t; })()`;
const inspTreeId = (cdp) => evaluate(cdp, INSP_TREE_ID_EXPR);

function makeAuditor(cdp) {
  const bad = [], consoleIssues = [], csp = [], view25dReqs = [], dataUris = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') consoleIssues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && (e.params.type === 'error' || e.params.type === 'warning')) {
        const txt = JSON.stringify(e.params.args).slice(0, 300);
        if (e.params.type === 'error' || /THREE/i.test(txt)) consoleIssues.push(e.params.type + ': ' + txt);
      }
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
        else if (!(e.params.entry.source === 'network' && /status of (400|409)/.test(txt))) consoleIssues.push(txt);
      }
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        const u = e.params.response?.url || '';
        if (st === 404 || st >= 500) bad.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL ' + u);
        if (u.startsWith('data:image/png')) dataUris.push(u.slice(0, 30));
        if (!u.startsWith('data:') && /\/multi\/map\/view25d\/|three(?:\.core|\.module)?\.min\.js|OrbitControls\.js/i.test(u)) view25dReqs.push(st + ' ' + u.replace(/^.*\/multi\//, 'multi/'));
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
      if (e.method === 'Network.requestWillBeSent') {
        const u = e.params.request?.url || '';
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL-REQ ' + u);
      }
    }
    cdp.events.length = 0;
  };
  return { collect, bad, consoleIssues, csp, view25dReqs, dataUris };
}

async function waitWoodlandReady(cdp, label) {
  await dismissIntroOpening(cdp);
  await waitFor(cdp, "(Boolean(document.querySelector('#view25d-host canvas')) || document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true') && !document.documentElement.classList.contains('busy')", label + ' (workspace)', 40000);
  const blank = await evaluate(cdp, "document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true'");
  if (blank) {
    await enterDefaultWoodland(cdp, { timeoutMs: 40000 });
  } else if ((await startMenuState(cdp)).open) {
    await closeStartMenuToWoodland(cdp, { timeoutMs: 40000 });
  }
  await waitFor(cdp, "Boolean(document.querySelector('#view25d-host canvas')) && !document.documentElement.classList.contains('busy')", label, 40000);
  await sleep(250);
}
async function wait25DAssets(cdp, label) {
  await waitFor(cdp, "Boolean(document.querySelector('#view25d-host canvas.view25d-canvas'))", label, 20000);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d && d.assets && d.assets.ready && d.renderPath === 'asset'; })()`, label + ' (assets ready)', 30000);
  await sleep(250);
}
async function saveScreenshot(cdp, filename) {
  await sleep(300);
  const res = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const buf = Buffer.from(res.data, 'base64');
  const fullPath = join(outDir, filename);
  writeFileSync(fullPath, buf);
  const sha = createHash('sha256').update(buf).digest('hex');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  log(`SHOT ${filename} ${w}x${h} ${statSync(fullPath).size} bytes sha256=${sha}`);
  return { path: fullPath, size: buf.length, sha256: sha, width: w, height: h };
}
async function createPlotStrict(cdp, targetUrl, body, label) {
  const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const fence = { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision };
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { ...body, economyEnabled: false, fence, confirmDiscardUnsaved: true });
  const refusal = made.payload && (made.payload.refusal || made.payload.notice);
  if (made.status !== 200 || (refusal && refusal.code)) throw new Error(label + ' woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 400));
  await cdp.send('Page.navigate', { url: targetUrl });
  await sleep(300);
  await waitWoodlandReady(cdp, label);
}
async function frameWorldPoint(cdp, xM, yM, zM, o) {
  await evaluate(cdp, `(async () => ${DIAG}.frameWorldPoint(${xM}, ${yM}, ${zM}, ${JSON.stringify(o)}))()`);
  await sleep(250);
}
async function clearTreeSelection(cdp) {
  for (let i = 0; i < 4; i++) {
    if ((await evaluate(cdp, `(async () => (${STORE}).selectedId())()`)) === null) return true;
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(250);
  }
  return (await evaluate(cdp, `(async () => (${STORE}).selectedId())()`)) === null;
}
async function findPickableTree(cdp, speciesId) {
  return evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = ${DIAG};
    const area = (st.state.view.areas.find((a) => a.areaId === st.state.areaId) || st.areaView(st.state.areaId));
    const rect = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect();
    const living = area.trees.filter((tr) => tr.isLiving);
    const cx = living.reduce((a, t) => a + t.xm, 0) / Math.max(1, living.length);
    const cz = living.reduce((a, t) => a + t.zm, 0) / Math.max(1, living.length);
    const cands = living.filter((tr) => st.speciesOf(tr.treeId) === ${JSON.stringify(speciesId)})
      .sort((a, b) => Math.hypot(a.xm - cx, a.zm - cz) - Math.hypot(b.xm - cx, b.zm - cz));
    for (const tr of cands) {
      for (const frac of [0.78, 0.66, 0.9]) {
        const p = d.projectWorldToClient(tr.xm, (tr.elevationM || 0) + tr.heightM * frac, tr.zm);
        if (!p || p.clientX < rect.left + 60 || p.clientX > rect.right - 60 || p.clientY < rect.top + 60 || p.clientY > rect.bottom - 60) continue;
        if (document.elementFromPoint(p.clientX, p.clientY) !== document.querySelector('#view25d-host canvas.view25d-canvas')) continue;
        const hit = d.hitTestClientPoint(p.clientX, p.clientY);
        if (hit && hit.hitKind === 'tree' && hit.treeId === tr.treeId) {
          return { areaId: area.areaId, treeId: tr.treeId, species: st.speciesLabel(${JSON.stringify(speciesId)}), clientX: p.clientX, clientY: p.clientY };
        }
      }
    }
    return null;
  })()`);
}
const stateDigest = (cdp) => evaluate(cdp, `(async () => {
  const st = ${STORE};
  const v = st.state.view;
  return JSON.stringify({ src: v.source, rev: v.planStateRevision, pending: v.pending, approved: v.approved, sum: v.woodlandSummary,
    trees: v.areas.map((a) => (a.trees || []).map((t) => [t.treeId, t.xm, t.zm, t.dbhCm, t.heightM, t.isLiving]).join(';')) });
})()`);

const telemetry = { viewport: `${vpW}x${vpH}`, gpuMode: GPU, screenshots: {} };

async function closeupFraming(cdp, mode, zoom) {
  // Carried over from drive-view25d-slice.mjs: score candidate camera targets by what real raycast picks see there.
  return evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = ${DIAG};
    const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
    const rect = canvas.getBoundingClientRect();
    const visible = st.state.view.areas.filter((a) => Array.isArray(a.trees));
    const living = visible.flatMap((a) => a.trees.filter((t) => t.isLiving));
    const sp = (id) => st.speciesOf(id);
    const xs = living.map((t) => t.xm), zs = living.map((t) => t.zm);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const inner = (x, z) => x > minX + 5 && x < maxX - 5 && z > minZ + 4 && z < maxZ - 5;
    const sample = (inset, cols, rows) => {
      const counts = {}; let total = 0;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = rect.left + rect.width * (inset + (1 - 2 * inset) * (i + 0.5) / cols);
        const y = rect.top + rect.height * (inset + (1 - 2 * inset) * (j + 0.5) / rows);
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const hit = d.hitTestClientPoint(x, y);
        if (!hit || hit.hitKind !== 'tree' || !hit.treeId) continue;
        const s = sp(hit.treeId); counts[s] = (counts[s] || 0) + 1; total += 1;
      }
      return { counts, total, share: (s) => (total ? (counts[s] || 0) / total : 0) };
    };
    const cands = [];
    if (${JSON.stringify(mode)} === 'sitka') {
      for (const t of living) if (sp(t.treeId) === 'sitka-spruce') cands.push({ xm: t.xm, zm: t.zm, y: (t.elevationM || 0) + t.heightM * 0.5, id: t.treeId });
    } else {
      const oaks = living.filter((t) => sp(t.treeId) === 'sessile-oak' && inner(t.xm, t.zm));
      const beeches = living.filter((t) => sp(t.treeId) === 'beech' && inner(t.xm, t.zm));
      for (const o of oaks) for (const b of beeches) {
        const dd = Math.hypot(o.xm - b.xm, o.zm - b.zm);
        if (dd < 3 || dd > 10) continue;
        cands.push({ xm: (o.xm + b.xm) / 2, zm: (o.zm + b.zm) / 2, y: (o.elevationM || 0) + Math.min(o.heightM, b.heightM) * 0.42, oak: o.treeId, beech: b.treeId });
      }
    }
    let best = null;
    const azimuths = ${JSON.stringify(mode)} === 'sitka' ? [22, 112, 202, 292] : [22];
    // Framing only. Stop when the centre samples clearly show the required species.
    framing: for (const c of cands) for (const azimuthDeg of azimuths) {
      d.frameWorldPoint(c.xm, c.y, c.zm, { zoom: ${zoom}, polarDeg: 42, azimuthDeg, render: false });
      const centre = sample(0.3, 8, 5);
      const whole = sample(0.08, 10, 6);
      if (centre.total < 20) continue;
      const coverage = whole.total / 60;
      const score = ${JSON.stringify(mode)} === 'sitka'
        ? centre.share('sitka-spruce') * 2 + whole.share('sitka-spruce') + coverage * 0.5 - whole.share('beech') * 1.5 - (azimuthDeg === 22 ? 0 : 0.05)
        : Math.min(centre.share('sessile-oak'), centre.share('beech')) * 3 - centre.share('sitka-spruce') * 0.5 + Math.min(whole.share('sessile-oak'), whole.share('beech')) + coverage;
      if (!best || score > best.score) best = { ...c, azimuthDeg, score: Number(score.toFixed(3)), centre: centre.counts, whole: whole.counts };
      if (${JSON.stringify(mode)} === 'sitka' ? score >= 3 && centre.counts['sitka-spruce'] >= 30 :
        score >= 2 && centre.counts['sessile-oak'] >= 10 && centre.counts.beech >= 10) break framing;
    }
    return best ? { ...best, candidates: cands.length } : null;
  })()`);
}

// Asset tree layer summary (every living stand tree draws its single LOD0 model since 2026-12-11; no LOD counts / rules):
// the tier, the distinct tier LODs drawn, trees / drawn trees, asset tree triangles and how often the instances were rewritten.
const lodSnapshot = (cdp) => evaluate(cdp, `(async () => { const d = ${DIAG}; const tl = d.assets.treeLayer;
  const lod = tl ? { treeLod: tl.treeLod, tierLods: [...new Set(tl.tiers.map((t) => t.lod))], trees: tl.trees, drawnTrees: tl.drawnTrees, triangles: tl.triangles, updates: tl.updates } : null;
  return { lod, calls: d.renderInfo.calls, triangles: d.renderInfo.triangles, zoom: d.camera.zoom }; })()`);
const allLod0 = (l) => Boolean(l) && l.treeLod === 0 && l.tierLods.length === 1 && l.tierLods[0] === 0 && l.drawnTrees === l.trees && l.trees > 0;

async function run(cdp, audit) {
  await cdp.send('Page.navigate', { url: flatUrl });
  await waitFor(cdp, 'document.readyState === "complete"', 'woodland page loaded');
  // ---- V02: real mixed stand renders through the supplied assets ----
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 40, stemsPerHa: 650, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
  await createPlotStrict(cdp, flatUrl, { choice: 'custom', recipe, standingDeadwood: true }, 'mixed Sitka/oak/beech CustomSplit stand');
  const engine = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const visible = {}; const all = {};
    for (const area of st.state.view.areas) for (const tr of (area.trees || [])) {
      if (!tr.isLiving) continue; const sp = st.speciesOf(tr.treeId); all[sp] = (all[sp] || 0) + 1;
    }
    return { areaHa: Number(st.state.view.woodlandSummary.areaHa.toFixed(4)), racks: st.allAreas().length, living: st.state.view.woodlandSummary.livingCount, bySpecies: all };
  })()`);
  telemetry.mixedStand = { recipe, engine };
  const digestBefore = await stateDigest(cdp);
  audit.collect();
  await wait25DAssets(cdp, 'mixed stand 2.5D');
  audit.collect();
  const d0 = await evaluate(cdp, `(async () => {
    const d = ${DIAG};
    const c = document.querySelector('#view25d-host canvas.view25d-canvas');
    const gl = c.getContext('webgl2'); const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { counts: d.counts, species: d.species, assets: d.assets, renderPath: d.renderPath, shadows: d.shadows, memory: d.memory, renderInfo: d.renderInfo,
      webglErrors: d.webglErrors, meshes: d.meshes, gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
  })()`);
  telemetry.mixedStand.view25d = { counts: d0.counts, species: d0.species, assets: { ...d0.assets, textures: d0.assets.textures.map((t) => ({ key: t.key, decoded: t.decoded, width: t.width })) }, gpu: d0.gpu };
  telemetry.gpuRenderer = d0.gpu;
  log(`INFO ${vpTag} GPU renderer: ${d0.gpu}`);
  const sp = (id) => d0.species.find((s) => s.speciesId === id);
  const trio = ['sitka-spruce', 'sessile-oak', 'beech'].map(sp);
  check(trio.every((s) => s && s.renderPath === 'asset' && s.crownBuilder === 'asset:' + s.speciesId + ':Crown') && d0.counts.assetTrees === d0.counts.living &&
    ['sitka-spruce', 'sessile-oak', 'beech'].every((id) => d0.counts.bySpecies[id] > 0),
    `V02 all three headline species draw supplied-asset geometry (assetTrees=${d0.counts.assetTrees}/${d0.counts.living} visible living; ${JSON.stringify(d0.counts.bySpecies)}; engine ${JSON.stringify(engine.bySpecies)})`);
  check(d0.assets.ready && d0.assets.textures.length === 11 && d0.assets.textures.every((t) => t.decoded) && d0.assets.source.archiveSha256 === '652f108c6744117670db1ba4ee777e93a5e6a36103559561738c1aa0c80a1e24' &&
    d0.shadows.groundTextureSource === 'asset:forest-floor' && d0.webglErrors === 0,
    `V03 embedded payload decoded in-page: ${d0.assets.models} models, ${d0.assets.textures.length}/11 textures decoded, archive ${d0.assets.source.archiveSha256.slice(0, 12)}.., floor=${d0.shadows.groundTextureSource}, decode ${d0.assets.decodeMs} ms, textures ready ${d0.assets.readyAfterMountMs} ms after mount`);
  const assetMeshes = d0.meshes.filter((m) => m.role === 'asset' && m.name.startsWith('asset-tree:'));
  const mats = new Set(assetMeshes.map((m) => m.material));
  const proxies = d0.meshes.filter((m) => m.role === 'pick-proxy');
  check(['sitka-spruce', 'sessile-oak', 'beech'].every((s) => (mats.has('asset-' + s + '-realistic-bark') || mats.has('asset-' + s + '-bark')) && mats.has('asset-' + s + '-foliage')) && proxies.length > 0 &&
    new Set(trio.map((s) => s.crownMeanColorHex)).size === 3,
    `V04 per-species bark/foliage asset materials (${[...mats].join(',')}), ${assetMeshes.length} asset batches, ${proxies.length} invisible pick proxies, distinct drawn foliage tones ${trio.map((s) => s.crownMeanColorHex).join('/')}`);

  // ---- V05: authoritative positions and dimensions reach the asset instances unchanged ----
  const pos = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = ${DIAG};
    const sample = d.assetTreeSample(100000);
    let maxPosErr = 0, maxDimErr = 0, checked = 0;
    for (const r of sample) {
      const t = st.treeIn(r.areaId, r.treeId);
      if (!t) return { error: 'missing ' + r.treeId };
      maxPosErr = Math.max(maxPosErr, Math.abs(r.trunkTranslation[0] - t.xm), Math.abs(r.trunkTranslation[2] + t.zm), Math.abs(r.trunkTranslation[1] - (t.elevationM || 0)));
      if (Number.isFinite(t.heightM) && t.heightM > 0) maxDimErr = Math.max(maxDimErr, Math.abs(r.dims.heightM - t.heightM));
      if (Number.isFinite(t.dbhCm) && t.dbhCm > 0) maxDimErr = Math.max(maxDimErr, Math.abs(r.dims.dbhM - Math.max(0.08, t.dbhCm / 100)));
      checked += 1;
    }
    return { checked, maxPosErr, maxDimErr, variants: [...new Set(sample.map((r) => r.variant))].sort() };
  })()`);
  check(!pos.error && pos.checked === d0.counts.assetTrees && pos.maxPosErr < 1e-4 && pos.maxDimErr < 1e-9 &&
    pos.variants.length === 4 && ['dominant', 'mature', 'open', 'suppressed'].every((v) => pos.variants.includes(v)),
    `V05 ${pos.checked} asset instances sit at authoritative xm/elevation/-zm (max ${pos.maxPosErr.toExponential(2)} m) with authoritative height/DBH (max ${pos.maxDimErr}); stable visual variants ${JSON.stringify(pos.variants)}`);

  // ---- V06: species-correct real clicks; picking through the proxies only (asset cards never decide a pick) ----
  const picked = [];
  for (const s of ['sitka-spruce', 'sessile-oak', 'beech']) {
    const target = await findPickableTree(cdp, s);
    if (!target) { picked.push({ s, ok: false, why: 'no unoccluded crown' }); continue; }
    await clickPoint(cdp, target.clientX, target.clientY);
    await waitFor(cdp, inspShows(target.treeId), 'inspector shows ' + s, 15000).catch(() => false);
    const role = await evaluate(cdp, "document.getElementById('insp-role')?.textContent || ''");
    const id = await inspTreeId(cdp);
    picked.push({ s, treeId: target.treeId, id, ok: id === target.treeId && role.includes(target.species) });
  }
  check(picked.every((p) => p.ok), `V06 real 3D clicks on a Sitka, an oak and a beech crown select the matching tree/species (${JSON.stringify(picked)})`);
  await clearTreeSelection(cdp);
  // Let the inspector close and the map pane settle (it resizes the canvas) before comparing pick grids.
  await sleep(600);
  await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'sync' }))()`);
  await sleep(200);
  const lodPick = await evaluate(cdp, `(async () => {
    const d = ${DIAG};
    const rect = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect();
    const grid = () => { const out = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
      const h = d.hitTestClientPoint(rect.left + rect.width * (0.15 + 0.1 * i), rect.top + rect.height * (0.15 + 0.13 * j));
      out.push(h ? h.hitKind + ':' + (h.treeId || '') : 'none'); } return out.join('|'); };
    const tl = () => { const t = d.assets.treeLayer; return t ? { treeLod: t.treeLod, tierLods: [...new Set(t.tiers.map((x) => x.lod))], trees: t.trees, drawnTrees: t.drawnTrees } : null; };
    const auto = grid(); const t0 = tl();
    d.setCamera({ kind: 'sync' }); const g1 = grid();
    d.setCamera({ kind: 'sync' }); const g2 = grid(); const t2 = tl();
    const diff = (a, b) => { const x = a.split('|'), y = b.split('|'); const out = []; x.forEach((v, i) => { if (v !== y[i]) out.push(i + ':' + v + '>' + y[i]); }); return out.slice(0, 6); };
    return { same: auto === g1 && g1 === g2, d1: diff(auto, g1), d2: diff(g1, g2), t0, t2,
      trees: auto.split('|').filter((x) => x.startsWith('tree:')).length, ground: auto.split('|').filter((x) => x.startsWith('ground')).length };
  })()`);
  check(lodPick.same && lodPick.trees > 5 && allLod0(lodPick.t0) && allLod0(lodPick.t2),
    `V07 48-point raycast grid identical across synced redraws with every asset tree on its single LOD0 model (${lodPick.trees} tree hits, ${lodPick.ground} ground hits; tree layer ${JSON.stringify(lodPick.t0)}; diffs ${JSON.stringify([lodPick.d1, lodPick.d2])})`);

  // ---- V08: LOD0 at every zoom (no projected-size LOD); no re-bucketing without a camera change ----
  await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'fit' }))()`);
  const fit = await lodSnapshot(cdp);
  const reb0 = await evaluate(cdp, `(async () => { const d = ${DIAG}; d.setCamera({ kind: 'sync' }); d.setCamera({ kind: 'sync' }); return ${DIAG}.assets.lodRebuckets; })()`);
  const reb1 = await evaluate(cdp, `(async () => { const d = ${DIAG}; d.setCamera({ kind: 'sync' }); return ${DIAG}.assets.lodRebuckets; })()`);
  for (let i = 0; i < 9; i++) await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'zoom', step: 1 }))()`);
  const close = await lodSnapshot(cdp);
  await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'fit' }))()`);
  const back = await lodSnapshot(cdp);
  telemetry.mixedStand.lod = { fit, close, back };
  // Fit, close-up and back to fit all draw every asset tree with its LOD0 model; zooming never rewrites the asset tree
  // instances (same update count, same asset tree triangles), and synced redraws re-bucket nothing (workshop snags).
  check([fit, close, back].every((s) => allLod0(s.lod)) && close.zoom > fit.zoom &&
    close.lod.updates === fit.lod.updates && back.lod.updates === fit.lod.updates &&
    close.lod.triangles === fit.lod.triangles && back.lod.triangles === fit.lod.triangles && reb0 === reb1,
    `V08 every asset tree on LOD0 at fit ${JSON.stringify(fit.lod)} (calls=${fit.calls}, tris=${fit.triangles}), zoom ${close.zoom} (tris=${close.triangles}) and back to fit (tris=${back.triangles}); zoom rewrites no asset instances; sync redraws re-bucket nothing (${reb0} -> ${reb1})`);

  // Picking latency + synced frame time (also measured separately by perf-view25d-assets.mjs).
  const perf = await evaluate(cdp, `(async () => {
    const d = ${DIAG};
    const rect = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect();
    const picks = [];
    for (let i = 0; i < 20; i++) { const t0 = performance.now(); d.hitTestClientPoint(rect.left + rect.width * (0.2 + 0.03 * i), rect.top + rect.height * (0.25 + 0.025 * i)); picks.push(performance.now() - t0); }
    const frames = d.benchmarkFrames(12);
    return { picks, frames, renderInfo: ${DIAG}.renderInfo };
  })()`);
  telemetry.mixedStand.perf = { pickMedianMs: median(perf.picks), pickMaxMs: Math.max(...perf.picks), frameMedianMs: median(perf.frames), frameP90Ms: pct(perf.frames, 0.9), renderInfo: perf.renderInfo };
  check(Math.max(...perf.picks) < 50, `V09 mixed-stand raycast picking < 50 ms (median ${median(perf.picks).toFixed(2)} ms, max ${Math.max(...perf.picks).toFixed(2)} ms); synced frame median ${median(perf.frames).toFixed(1)} ms on ${GPU} (${d0.gpu})`);

  if (saveShots) {
    await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'set', zoom: 1.15 }))()`);
    await sleep(200);
    telemetry.screenshots.overview = { ...(await saveScreenshot(cdp, `mixed-sitka-oak-beech-overview-${vpW}x${vpH}.png`)), lod: await lodSnapshot(cdp) };
    const sitkaSpot = await closeupFraming(cdp, 'sitka', 6);
    if (!sitkaSpot?.centre['sitka-spruce']) throw new Error('No visible Sitka close-up');
    await frameWorldPoint(cdp, sitkaSpot.xm, sitkaSpot.y, sitkaSpot.zm, { zoom: 6, polarDeg: 42, azimuthDeg: sitkaSpot.azimuthDeg });
    telemetry.screenshots.sitka = { ...(await saveScreenshot(cdp, `sitka-spruce-closeup-${vpW}x${vpH}.png`)), framing: sitkaSpot, lod: await lodSnapshot(cdp) };
    const pairSpot = await closeupFraming(cdp, 'oak-beech', 4.6);
    if (!pairSpot?.centre['sessile-oak'] || !pairSpot.centre.beech) throw new Error('Oak and beech must both be visible in the close-up');
    await frameWorldPoint(cdp, pairSpot.xm, pairSpot.y, pairSpot.zm, { zoom: 4.6, polarDeg: 42, azimuthDeg: 22 });
    telemetry.screenshots.oakBeech = { ...(await saveScreenshot(cdp, `oak-and-beech-closeup-${vpW}x${vpH}.png`)), framing: pairSpot, lod: await lodSnapshot(cdp) };
    await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'fit' }))()`);
    for (const k of ['overview', 'sitka', 'oakBeech']) log(`SHOTINFO ${k} ${JSON.stringify({ sha256: telemetry.screenshots[k].sha256, lod: telemetry.screenshots[k].lod.lod, tris: telemetry.screenshots[k].lod.triangles, framing: telemetry.screenshots[k].framing || null })}`);
  }

  // ---- V10: graphics layer never mutates authoritative state ----
  const digestAfterView = await stateDigest(cdp);
  check(digestAfterView === digestBefore, 'V10 orbit/zoom changes, synced redraws, hit tests and screenshots leave the authoritative woodland state byte-identical');

  // ---- V11: Year 1..12 growth/mortality rebuilds on the asset path, no GPU resource growth ----
  const years = [];
  for (let year = 1; year <= 12; year++) {
    await clickEl(cdp, '#advance');
    await waitFor(cdp, `document.getElementById('year-value')?.textContent?.trim() === '${year}'`, 'advance to Year ' + year, 60000);
    await sleep(250);
    years.push(await evaluate(cdp, `(async () => { const d = ${DIAG}; return { year: ${year}, g: d.memory.geometries, t: d.memory.textures, path: d.renderPath,
      living: d.counts.living, assetTrees: d.counts.assetTrees, snags: d.counts.snags, logs: d.counts.fallenLogs,
      assetSnags: (d.counts.assetSnags || 0) + (d.counts.workshopSnags || 0), assetLogs: (d.counts.assetLogs || 0) + (d.counts.workshopLogs || 0),
      maxH: Math.max(...d.assetTreeSample(100000).map((r) => r.dims.heightM)), treeLod: d.assets.treeLayer ? d.assets.treeLayer.treeLod : null,
      tierLods: d.assets.treeLayer ? [...new Set(d.assets.treeLayer.tiers.map((t) => t.lod))] : null, err: d.webglErrors }; })()`));
  }
  telemetry.mixedStand.years = years;
  const maxGeo = Math.max(...years.map((y) => y.g));
  check(years.every((y) => y.path === 'asset' && y.assetTrees === y.living && y.err === 0 && y.treeLod === 0 && y.tierLods.join() === '0') && years.every((y) => y.t === years[0].t) &&
    maxGeo <= years[0].g + 80 && years[11].maxH > years[0].maxH && (years[11].assetSnags + years[11].assetLogs) >= 1,
    `V11 Year 1-12 rebuilds stay on the asset path with constant textures (${years[0].t}) and bounded geometries (${years.map((y) => y.g).join(',')}), growth visible (tallest ${years[0].maxH.toFixed(2)} -> ${years[11].maxH.toFixed(2)} m), deadwood drawn from assets (snags ${years[11].assetSnags}, logs ${years[11].assetLogs})`);

  // ---- V12: Crop Tree + Work Plan pending -> approved -> executed marker transitions + asset stumps ----
  const cropPick = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = ${DIAG};
    const dw = [...d.deadwood.snags, ...d.deadwood.logs];
    const visible = st.state.view.areas.filter((a) => Array.isArray(a.trees));
    const all = visible.flatMap((a) => a.trees.filter((t) => t.isLiving).map((t) => ({ t, areaId: a.areaId })));
    const xs = all.map((e) => e.t.xm), zs = all.map((e) => e.t.zm);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const logs = d.deadwood.logs || [];
    const logPoint = (p, f) => ({ x: p.xM + Math.cos(p.yawRad || 0) * f * (p.lengthM || 0), z: p.zM + Math.sin(p.yawRad || 0) * f * (p.lengthM || 0) });
    const edgeDist = (x, z) => Math.min(x - minX, maxX - x, z - minZ, maxZ - z);
    const logEdge = (p) => Math.min(...[-0.4, -0.2, 0, 0.2, 0.4].map((f) => { const q = logPoint(p, f); return edgeDist(q.x, q.z); }));
    const logDist = (t, p) => { const half = (p.lengthM || 0) / 2; const ux = Math.cos(p.yawRad || 0), uz = Math.sin(p.yawRad || 0);
      const s = Math.max(-half, Math.min(half, (t.xm - p.xM) * ux + (t.zm - p.zM) * uz)); return Math.hypot(t.xm - (p.xM + ux * s), t.zm - (p.zM + uz * s)); };
    const targetLog = logs.length ? logs.slice().sort((a, b) => logEdge(a) - logEdge(b))[0] : null;
    let best = null, bestScore = Infinity;
    for (const e of all) {
      const t = e.t; let score;
      if (targetLog) { const nearLog = logDist(t, targetLog); if (nearLog < 2.5 || nearLog > 6) continue; score = Math.abs(nearLog - 4) + Math.max(0, edgeDist(t.xm, t.zm)) * 0.5; }
      else { if (t.xm < minX + 4 || t.xm > maxX - 4) continue; const south = (t.zm - minZ) / Math.max(1, maxZ - minZ); if (south > 0.3) continue;
        const near = dw.length ? Math.min(...dw.map((p) => Math.hypot(p.xM - t.xm, p.zM - t.zm))) : 99; score = Math.abs(near - 5) * 2 + south * 10; }
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best ? { treeId: best.t.treeId, areaId: best.areaId, xm: best.t.xm, zm: best.t.zm, heightM: best.t.heightM, targetLog: targetLog ? { id: targetLog.id } : null } : null;
  })()`);
  await evaluate(cdp, `(() => { const el = document.getElementById('quick-id'); el.value = ${JSON.stringify(cropPick.treeId)}; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
  await waitFor(cdp, inspShows(cropPick.treeId), 'crop candidate selected');
  await clickEl(cdp, '#crop-button');
  await waitFor(cdp, `(async () => (${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(cropPick.areaId)}).cropTreeIds.includes(${JSON.stringify(cropPick.treeId)}))()`, 'Crop Tree marked');
  await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]').length > 0", 'competitor checkboxes');
  const compIds = await evaluate(cdp, "[...document.querySelectorAll('#competition-content [data-draft]')].slice(0, 5).map((e) => e.getAttribute('data-draft'))");
  const markers = async () => evaluate(cdp, `(async () => { const d = ${DIAG}; return { solid: d.counts.solidRings, dashed: d.counts.dashedRings, collars: d.counts.collars, halos: d.counts.cropHalos,
    stumps: d.counts.stumps, assetStumps: (d.counts.assetStumps || 0) + (d.counts.workshopStumps || 0), living: d.counts.living, assetTrees: d.counts.assetTrees, path: d.renderPath,
    assetSnags: (d.counts.assetSnags || 0) + (d.counts.workshopSnags || 0), assetLogs: (d.counts.assetLogs || 0) + (d.counts.workshopLogs || 0), deadwoodBranches: d.counts.deadwoodBranches, webglErrors: d.webglErrors,
    liveMeshes: d.meshes.filter((m) => m.count > 0).map((m) => m.name) }; })()`);
  const mCrop = await markers();
  for (const cid of compIds) await clickEl(cdp, `#competition-content [data-draft="${cid}"]`);
  await waitFor(cdp, "!document.getElementById('add-form').hidden", 'Add to Fell plan button');
  await clickEl(cdp, '#add-button');
  await waitFor(cdp, `(async () => (${STORE}).state.view.pending.length >= ${compIds.length})()`, 'Pending Fell queued');
  await sleep(250);
  const mPending = await markers();
  await clickEl(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "!document.getElementById('approve').disabled", 'Approve enabled');
  await clickEl(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('execute').disabled", 'Execute enabled');
  await sleep(250);
  const mApproved = await markers();
  await clickEl(cdp, '#execute');
  // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, `(async () => !(${STORE}).state.view.approved && (${STORE}).state.view.pending.length === 0)()`, 'Work Plan executed');
  await sleep(300);
  await clearTreeSelection(cdp);
  const mExec = await markers();
  telemetry.mixedStand.workPlan = { cropPick, compIds, mCrop, mPending, mApproved, mExec };
  check(mCrop.halos >= 1 && mPending.dashed >= compIds.length && mApproved.dashed === 0 && mApproved.solid >= mPending.solid + compIds.length &&
    mExec.assetStumps >= mCrop.assetStumps + compIds.length && mExec.living === mCrop.living - compIds.length && mExec.assetTrees === mExec.living && mExec.path === 'asset',
    `V12 Crop Tree halo, pending amber dashed (${mPending.dashed}), approved pale-blue solid (${mApproved.solid}), Execute -> ${compIds.length} competitors become asset stumps (${mCrop.assetStumps} -> ${mExec.assetStumps}), living ${mCrop.living} -> ${mExec.living}`);
  // Asset-derived equivalent of legacy E07 (workshop or V2 deadwood assets model their own branches, so procedural stubs = 0).
  const live = (...prefixes) => mExec.liveMeshes.filter((n) => prefixes.some((p) => n.startsWith(p)));
  check(mExec.halos >= 1 && mExec.assetSnags >= 1 && mExec.assetLogs >= 1 && mExec.assetStumps >= compIds.length && mExec.deadwoodBranches === 0 &&
    mExec.webglErrors === 0 && live('stump-fresh:', 'workshop-stump:').length > 0 && live('snag:', 'workshop-snag:').length > 0 && live('fallen-log:', 'workshop-log:').length > 0,
    `V12b after Execute (E07 equivalent): crop halos ${mExec.halos}, asset stumps ${mExec.assetStumps} (>= ${compIds.length}), asset snags ${mExec.assetSnags}, asset logs ${mExec.assetLogs}, procedural branch stubs ${mExec.deadwoodBranches} (asset deadwood models its own branches), webglErrors ${mExec.webglErrors}, live meshes ${JSON.stringify([...live('stump-fresh:', 'workshop-stump:'), ...live('snag:', 'workshop-snag:'), ...live('fallen-log:', 'workshop-log:')])}`);

  if (saveShots) {
    await evaluate(cdp, "(() => { document.querySelectorAll('[data-alert-action=\"dismiss\"]').forEach((b) => b.click()); if (document.activeElement) document.activeElement.blur(); })()");
    await sleep(500);
    // Deadwood framing search carried over from drive-view25d-slice.mjs (visibility by real raycast picks).
    const shot = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = ${DIAG};
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const rect = canvas.getBoundingClientRect();
      const area = st.state.view.areas.find((a) => a.areaId === ${JSON.stringify(cropPick.areaId)});
      const crop = area.trees.find((t) => t.treeId === ${JSON.stringify(cropPick.treeId)});
      const ground = crop.elevationM || 0;
      const dw = d.deadwood;
      const near = (list, maxD) => list.map((p) => ({ ...p, dist: Math.hypot(p.xM - crop.xm, p.zM - crop.zm) })).filter((p) => p.dist <= maxD).sort((a, b) => a.dist - b.dist)[0] || null;
      const targetLogId = ${JSON.stringify(cropPick.targetLog ? cropPick.targetLog.id : null)};
      const log = (dw.logs || []).find((l) => targetLogId !== null && l.id === targetLogId) || near(dw.logs || [], 14);
      // Up to three nearby snags are tried as the snag subject; the framing keeps the one that is actually visible.
      const snagCands = (dw.snags || []).map((p) => ({ ...p, dist: Math.hypot(p.xM - crop.xm, p.zM - crop.zm) })).filter((p) => p.dist <= 14).sort((a, b) => a.dist - b.dist).slice(0, 3);
      let snag = null, snagH = 6;
      const setSnag = (s) => { snag = s; const rec = s ? st.state.view.areas.flatMap((a) => a.trees || []).find((t) => t.treeId === s.id) : null; snagH = rec && rec.heightM > 0 ? rec.heightM : 6; };
      const stumpIds = new Set(${JSON.stringify(compIds)});
      const stumps = (dw.stumps || []).filter((s) => stumpIds.has(s.id));
      const logPts = log ? [-0.38, -0.19, 0, 0.19, 0.38].map((f) => ({ x: log.xM + Math.cos(log.yawRad) * f * log.lengthM, z: log.zM + Math.sin(log.yawRad) * f * log.lengthM, y: log.elevationM + log.radiusM * 1.8 })) : [];
      const ringR = Math.max((crop.crownRadiusM || 2) * 1.02, 1.05) * 1.02;
      const onCanvas = (p) => p && p.clientX > rect.left + 4 && p.clientX < rect.right - 4 && p.clientY > rect.top + 4 && p.clientY < rect.bottom - 4 && document.elementFromPoint(p.clientX, p.clientY) === canvas;
      const visibleAt = (x, y, z, ownId) => { const p = d.projectWorldToClient(x, y, z); if (!onCanvas(p)) return false; const hit = d.hitTestClientPoint(p.clientX, p.clientY); return !hit || hit.hitKind !== 'tree' || hit.treeId === ownId; };
      const evalFrame = () => {
        const top = d.projectWorldToClient(crop.xm, ground + crop.heightM + 0.35, crop.zm);
        const r = {
          logPoints: logPts.filter((q) => visibleAt(q.x, q.y, q.z, null)).length,
          stumps: stumps.filter((s) => visibleAt(s.xM, s.elevationM + 0.35, s.zM, s.id)).length,
          groundRing: [0, 1, 2, 3, 4, 5].filter((k) => visibleAt(crop.xm + Math.cos(k * Math.PI / 3) * ringR, ground + 0.1, crop.zm + Math.sin(k * Math.PI / 3) * ringR, crop.treeId)).length,
          canopyHaloInFrame: Boolean(onCanvas(top) && top.ndcY < 0.92),
          snagPoints: snag ? [0.12, 0.25, 0.4, 0.55].filter((f) => visibleAt(snag.xM, snag.elevationM + snagH * f, snag.zM, snag.id)).length : 0,
        };
        r.score = r.logPoints * 3 + r.stumps * 2 + r.groundRing + (r.canopyHaloInFrame ? 5 : 0) + r.snagPoints * 2 - (snag && r.snagPoints === 0 ? 8 : 0);
        return r;
      };
      const ty = ground + crop.heightM * 0.3;
      const centroid = () => { const pts = [{ xM: crop.xm, zM: crop.zm }, ...stumps]; if (log) pts.push(log); if (snag) pts.push(snag);
        return [pts.reduce((a, q) => a + q.xM, 0) / pts.length, pts.reduce((a, q) => a + q.zM, 0) / pts.length]; };
      let best = null;
      for (const cand of (snagCands.length ? snagCands : [null])) {
        setSnag(cand);
        const [cx, cz] = centroid();
        for (const polarDeg of [40, 36, 44, 32, 28, 22, 16]) for (let azimuthDeg = 22; azimuthDeg < 382; azimuthDeg += 30) {
          d.frameWorldPoint(cx, ty, cz, { zoom: 3.2, polarDeg, azimuthDeg, render: false });
          const r = evalFrame();
          const outsideBand = Math.max(0, 35 - polarDeg, polarDeg - 45);
          const pref = r.score - outsideBand * 0.4 - Math.abs(polarDeg - 40) * 0.01 - Math.min(Math.abs(azimuthDeg - 22), 360 - Math.abs(azimuthDeg - 22)) * 0.001;
          if (!best || pref > best.pref) best = { polarDeg, azimuthDeg, zoom: 3.2, pref, eval: r, snag: cand, cx, cz };
        }
      }
      setSnag(best.snag);
      const tx = best.cx, tz = best.cz;
      const base = best.eval;
      const keeps = (r) => r.logPoints >= Math.min(3, base.logPoints) && r.stumps >= Math.min(2, base.stumps) && r.groundRing >= Math.min(2, base.groundRing) && r.snagPoints >= Math.min(1, base.snagPoints) && r.canopyHaloInFrame === base.canopyHaloInFrame;
      const keyPts = [...logPts, ...stumps.map((s) => ({ x: s.xM, y: s.elevationM + 0.4, z: s.zM })),
        ...[0, 1, 2, 3, 4, 5].map((k) => ({ x: crop.xm + Math.cos(k * Math.PI / 3) * ringR, y: ground, z: crop.zm + Math.sin(k * Math.PI / 3) * ringR })),
        { x: crop.xm, y: ground + crop.heightM + 1.2, z: crop.zm }, ...(snag ? [{ x: snag.xM, y: snag.elevationM + snagH * 0.5, z: snag.zM }] : [])];
      const safe = { left: rect.left + 210, right: rect.right - 40, top: rect.top + 50, bottom: rect.bottom - 30 };
      let fx = tx, fz = tz, zoomFit = best.zoom;
      for (let pass = 0; pass < 3; pass++) {
        d.frameWorldPoint(fx, ty, fz, { zoom: zoomFit, polarDeg: best.polarDeg, azimuthDeg: best.azimuthDeg, render: false });
        const sp = keyPts.map((q) => d.projectWorldToClient(q.x, q.y, q.z));
        const bx0 = Math.min(...sp.map((p) => p.clientX)), bx1 = Math.max(...sp.map((p) => p.clientX)), by0 = Math.min(...sp.map((p) => p.clientY)), by1 = Math.max(...sp.map((p) => p.clientY));
        const o = d.projectWorldToClient(fx, ty, fz), ex = d.projectWorldToClient(fx + 1, ty, fz), ez = d.projectWorldToClient(fx, ty, fz + 1);
        const j11 = ex.clientX - o.clientX, j12 = ez.clientX - o.clientX, j21 = ex.clientY - o.clientY, j22 = ez.clientY - o.clientY;
        const det = j11 * j22 - j12 * j21; if (Math.abs(det) < 1e-6) break;
        const wantX = (bx0 + bx1) / 2 - (safe.left + safe.right) / 2, wantY = (by0 + by1) / 2 - (safe.top + safe.bottom) / 2;
        fx += (j22 * wantX - j12 * wantY) / det; fz += (-j21 * wantX + j11 * wantY) / det;
        if (pass === 0) zoomFit = Math.min(8, zoomFit * Math.min((safe.right - safe.left) / Math.max(1, bx1 - bx0), (safe.bottom - safe.top) / Math.max(1, by1 - by0)) * 0.94);
      }
      d.frameWorldPoint(fx, ty, fz, { zoom: zoomFit, polarDeg: best.polarDeg, azimuthDeg: best.azimuthDeg, render: false });
      const fitted = evalFrame();
      if (keeps(fitted)) best = { ...best, zoom: Number(zoomFit.toFixed(3)), eval: fitted, tx: fx, tz: fz };
      return { target: { xM: best.tx !== undefined ? best.tx : tx, y: ty, zM: best.tz !== undefined ? best.tz : tz }, polarDeg: best.polarDeg, azimuthDeg: best.azimuthDeg, zoom: best.zoom,
        visibility: best.eval, logId: log ? log.id : null, snagId: snag ? snag.id : null, stumpIds: stumps.map((s) => s.id) };
    })()`);
    await frameWorldPoint(cdp, shot.target.xM, shot.target.y, shot.target.zM, { zoom: shot.zoom, polarDeg: shot.polarDeg, azimuthDeg: shot.azimuthDeg });
    telemetry.screenshots.deadwood = { ...(await saveScreenshot(cdp, `stumps-deadwood-and-crop-ring-${vpW}x${vpH}.png`)), framing: shot, lod: await lodSnapshot(cdp) };
    log(`SHOTINFO deadwood ${JSON.stringify({ sha256: telemetry.screenshots.deadwood.sha256, framing: shot, lod: telemetry.screenshots.deadwood.lod.lod })}`);
    log(`INFO ${vpTag} deadwood capture visibility: snagPoints=${shot.visibility.snagPoints}/4 (snag ${shot.snagId}), logPoints=${shot.visibility.logPoints}/5, stumps=${shot.visibility.stumps}, groundRing=${shot.visibility.groundRing}/6, canopyHalo=${shot.visibility.canopyHaloInFrame}`);
    const shots = Object.values(telemetry.screenshots);
    check(shots.length === 4 && shots.every((s) => s.width === vpW && s.height === vpH && s.size > 100000),
      `V13 four genuine ${vpW}x${vpH} browser screenshots captured (${shots.map((s) => s.path.split('/').pop() + ' ' + s.sha256.slice(0, 12)).join('; ')})`);
    await evaluate(cdp, `(async () => ${DIAG}.setCamera({ kind: 'fit' }))()`);
  }

  // ---- V15: synthetic-slope server: asset trees and logs follow authoritative elevations ----
  await cdp.send('Page.navigate', { url: slopeUrl });
  await sleep(300);
  await waitFor(cdp, 'document.readyState === "complete"', 'slope page loaded');
  await createPlotStrict(cdp, slopeUrl, { choice: 'custom', recipe, standingDeadwood: true }, 'slope mixed stand');
  await wait25DAssets(cdp, 'slope 2.5D');
  const slope = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = ${DIAG};
    const sample = d.assetTreeSample(100000);
    let maxErr = 0, minElev = Infinity;
    for (const r of sample) { const t = st.treeIn(r.areaId, r.treeId); const e = t.elevationM || 0; minElev = Math.min(minElev, e);
      maxErr = Math.max(maxErr, Math.abs(r.trunkTranslation[1] - e), Math.abs(r.trunkTranslation[0] - t.xm), Math.abs(r.trunkTranslation[2] + t.zm)); }
    return { n: sample.length, maxErr, minElev, path: d.renderPath, err: d.webglErrors };
  })()`);
  check(slope.path === 'asset' && slope.n > 0 && slope.minElev > 5 && slope.maxErr < 1e-3 && slope.err === 0,
    `V15 CCF_TEST_SYNTHETIC_SLOPE: ${slope.n} asset trees stand on their authoritative elevations (min ${slope.minElev.toFixed(2)} m, max error ${slope.maxErr.toExponential(2)} m)`);

  // ---- V16: hygiene & overflow ----
  const ov = await evaluate(cdp, noOverflowExpr(vpW));
  check(ov.ok, `V16-OV zero horizontal overflow at ${vpTag} (${JSON.stringify(ov)})`);
  audit.collect();
  const glErr = await evaluate(cdp, `(() => { const c = document.querySelector('#view25d-host canvas.view25d-canvas'); const gl = c ? c.getContext('webgl2') : null; return gl ? gl.getError() : -1; })()`);
  const external = audit.bad.filter((b) => /EXTERNAL/.test(b));
  check(glErr === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0 && external.length === 0 && audit.bad.length === 0,
    `V16 gl.getError()=${glErr}, console errors/THREE warnings=${audit.consoleIssues.length} ${JSON.stringify(audit.consoleIssues.slice(0, 3))}, CSP=${audit.csp.length}, external=${external.length}, 404/5xx/load failures=${audit.bad.length}`);
}

async function runAssetsDriver() {
  const { cdp, child, profile } = await launchChrome(vpW, vpH);
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    const audit = makeAuditor(cdp);
    await run(cdp, audit);
    writeFileSync(join(outDir, `asset-telemetry-${vpW}x${vpH}-${GPU}.json`), JSON.stringify(telemetry, null, 2) + '\n');
  } catch (err) {
    check(false, 'driver error: ' + (err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : String(err)));
    try { writeFileSync(join(outDir, `asset-telemetry-${vpW}x${vpH}-${GPU}.partial.json`), JSON.stringify(telemetry, null, 2) + '\n'); } catch { /* ignore */ }
  } finally {
    // Chromium may close the socket before acknowledging Browser.close.
    if (child.exitCode === null) child.kill('SIGTERM');
    cdp.close();
    await sleep(500);
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

(async () => {
  if (flatUrl && slopeUrl) {
    await runAssetsDriver();
  } else {
    await withFreshServer(async ({ url: fUrl }) => {
      await withFreshServer(async ({ url: sUrl }) => {
        flatUrl = flatUrl || fUrl;
        slopeUrl = slopeUrl || sUrl;
        await runAssetsDriver();
      }, { label: `view25d-assets-slope-${vpW}x${vpH}`, env: { CCF_TEST_SYNTHETIC_SLOPE: 'slopeX=0.15,slopeZ=0.05,base=10' } });
    }, { label: `view25d-assets-flat-${vpW}x${vpH}` });
  }
  const code = failures === 0 ? 0 : 1;
  process.stdout.write(`ASSET-DRIVER ${vpTag}: ${code === 0 ? 'PASS' : 'FAIL'} (${failures} failed)\n`, () => process.exit(code));
  setTimeout(() => process.exit(code), 5000).unref();
})();
