// CCF Multi-2D — Angled 2.5D Stand View inside the full-screen map-first layout (one-way sync of integration/2d-sim 19a35db0).
// Native-Linux Chromium over CDP (software WebGL2 via SwiftShader). At 1920x1080 and 1280x720 on a fresh 5-rack Forest Maker
// woodland it checks, with measured numbers and PASS/FAIL per gate:
//   G1 switcher home        #view-switch is its own pill in .map-overlay.ov-top-left, no .topbar/<header>, no stacked bar
//   G2 geometry, panel open  2.5D canvas covers #map-pane edge to edge (top <= 4 px, height >= 95 %, width >= 75 % of window)
//   G3 geometry, collapsed   after #inspector-toggle: width >= 95 % of window, height >= 95 %, top <= 4 px
//   G4 resize correctness    canvas CSS size == drawing buffer / pixel ratio, camera aspect == w/h, no white/transparent edge
//   G5 switch integrity      three 2D -> 2.5D -> 2D round trips keep selection, Crop Tree marks, Work Plan ids, drafts, lens;
//                            no page reload
//   G6 no leak               each 2.5D -> 2D switch removes the canvas and the renderer; WebGL contexts do not accumulate
//   G7 interaction/layering  2.5D tree click opens the inspector; Crop Tree toggle + competitor gate work; orbit drag works;
//                            pills sit above the canvas and every other point of the map reaches the canvas
//   G8 clean console         zero console errors, CSP violations, 404/5xx or failed loads
//   F1 SVG fallback          (1280x720, separate browser with WebGL disabled) 2.5D refuses cleanly and 2D keeps working
// Writes exactly two PNGs (1920x1080 only), a JSON summary and prints a log; --out must be outside the repository.
// Usage: node drive-view25d-fullscreen-sync.mjs --url <server /multi URL> --out <evidence dir> [--chrome <path>]
'use strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const url = opt('url');
const out = opt('out');
const CHROME = opt('chrome', process.env.CHROME || join(process.env.HOME || '', '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'));
const PRESET = 'fm-064-sitka-edge-broadleaves-v1';
const VIEWPORTS = [{ w: 1920, h: 1080 }, { w: 1280, h: 720 }];
const CYCLES = 3;
const LENS = 'regeneration';
const SHOT_OPEN = 'view25d-fullscreen-panel-open-1920x1080.png';
const SHOT_COLLAPSED = 'view25d-fullscreen-panel-collapsed-1920x1080.png';

let vp = '[----x---]';
let failures = 0;
const summary = { task: 'multi-2d-view25d-fullscreen-sync-20261202', preset: PRESET, cycles: CYCLES, startedUtc: new Date().toISOString(), viewports: {}, screenshots: {} };
const log = (line) => console.log(line);
function gate(id, name, ok, detail, data) {
  log(`${ok ? 'PASS' : 'FAIL'} ${vp} ${id} ${name}: ${detail}`);
  if (!ok) failures++;
  const key = vp.slice(1, -1);
  summary.viewports[key] = summary.viewports[key] || {};
  summary.viewports[key][id] = { name, pass: ok, detail, ...(data ? { data } : {}) };
}
const info = (line) => log(`INFO ${vp} ${line}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- evidence directory must be outside the repository -----------------------------------------------------------------
function refuseRepoOut(dir) {
  const here = dirname(fileURLToPath(import.meta.url));
  const repo = realpathSync(execFileSync('git', ['-C', here, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim());
  mkdirSync(dir, { recursive: true });
  const real = realpathSync(resolve(dir));
  if (real === repo || real.startsWith(repo + sep)) {
    console.error('STOP: evidence dir is inside the repository: ' + real);
    process.exit(2);
  }
  return real;
}

// ---- CDP plumbing (same shape as tests/fullscreen-layout-ui and tests/view25d-assets) ----------------------------------
class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', () => rej(new Error('CDP WebSocket failed')), { once: true });
    });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && cdp.pending.has(msg.id)) {
        const { res, rej } = cdp.pending.get(msg.id);
        cdp.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
      } else if (msg.method) cdp.events.push(msg);
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}
async function freePort() {
  const net = await import('node:net');
  return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
}
async function launch(w, h, { webgl = true } = {}) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-v25dfs-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const flags = ['--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars',
    '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--remote-debugging-port=' + port, '--user-data-dir=' + profile];
  if (webgl) flags.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist');
  else flags.push('--disable-gpu', '--disable-webgl', '--disable-webgl2');
  const child = spawn(CHROME, [...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderrTail = '';
  let exited = null;
  child.stderr.on('data', (chunk) => { stderrTail = (stderrTail + chunk.toString()).slice(-600); });
  child.on('exit', (code, signal) => { exited = code !== null ? 'exit ' + code : 'signal ' + signal; });
  child.on('error', (error) => { exited = 'spawn error ' + error.message; });
  let target = null;
  for (let i = 0; i < 300 && !target && !exited; i++) {
    await sleep(100);
    try { target = (await (await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) })).json()).find((t) => t.type === 'page'); } catch { /* retry */ }
  }
  if (!target) {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    throw new Error('Chromium did not expose a CDP page target (' + (exited || 'still running') + '; ' + CHROME + '; stderr: ' + stderrTail.replace(/\s+/g, ' ').slice(-300) + ')');
  }
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), child, profile };
}
async function closeBrowser(b) {
  try { await b.cdp.send('Browser.close'); } catch { /* ignore */ }
  b.cdp.close();
  await sleep(600);
  try { b.child.kill(); } catch { /* ignore */ }
  try { rmSync(b.profile, { recursive: true, force: true }); } catch { /* ignore */ }
}
async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('page error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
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
async function setViewport(cdp, w, h) {
  vp = `[${w}x${h}]`;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await sleep(500);
}
async function mouse(cdp, type, x, y, buttons) {
  await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons: buttons || 0, clickCount: 1, pointerType: 'mouse' });
}
async function clickPoint(cdp, x, y) {
  await mouse(cdp, 'mouseMoved', x, y, 0);
  await mouse(cdp, 'mousePressed', x, y, 1);
  await mouse(cdp, 'mouseReleased', x, y, 0);
  await sleep(250);
}
// Real hit-tested click: the element under the click point must be the target (or inside it), so a covered control fails.
async function click(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 20000);
  const p = await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const top = document.elementFromPoint(x, y);
    return { x, y, ok: r.width > 0 && r.height > 0, hit: Boolean(top && (top === e || e.contains(top))) }; })()`);
  if (!p || !p.ok) throw new Error('cannot click ' + selector + ' (not rendered)');
  if (!p.hit) throw new Error('cannot click ' + selector + ' (covered at its centre)');
  await clickPoint(cdp, p.x, p.y);
}
async function shot(cdp, name) {
  await sleep(400);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const buf = Buffer.from(data.data, 'base64');
  writeFileSync(join(out, name), buf);
  const meta = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex') };
  summary.screenshots[name] = meta;
  log(`SHOT ${name} ${meta.width}x${meta.height} ${meta.bytes} bytes sha256=${meta.sha256}`);
}
async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => { const r = await fetch(${JSON.stringify(path)}, ${body === undefined
    ? `{ method: 'GET', cache: 'no-store' }`
    : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text(); let p = null; try { p = JSON.parse(raw); } catch {} return { status: r.status, payload: p }; })()`);
}
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
const STORE = "(await import(new URL('multi/store.js', location.href).href))";
const ADAPTER = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href))";
const DIAG = `(${ADAPTER}).getActiveView25dDiagnostics()`;
const CANVAS = "document.querySelector('#view25d-host canvas.view25d-canvas')";

function makeAuditor(cdp) {
  const issues = [], csp = [], bad = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') issues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && (e.params.type === 'error' || e.params.type === 'warning')) {
        const txt = JSON.stringify(e.params.args).slice(0, 300);
        if (e.params.type === 'error' || /THREE/i.test(txt)) issues.push(e.params.type + ': ' + txt);
      }
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
        // A deliberate server refusal (400/409) is logged by Chrome as a failed resource; it is not a page error.
        else if (!(e.params.entry.source === 'network' && /status of (400|409)/.test(txt))) issues.push(txt);
      }
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status, u = e.params.response?.url || '';
        if (st === 404 || st >= 500) bad.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
    }
    cdp.events.length = 0;
  };
  return { collect, issues, csp, bad, reset() { issues.length = 0; csp.length = 0; bad.length = 0; } };
}

// Counts every WebGL context the page creates (weakly, so the probe itself never keeps one alive).
const GL_PROBE = `(() => {
  const orig = HTMLCanvasElement.prototype.getContext;
  const probe = { created: 0, refs: [] };
  Object.defineProperty(window, '__v25dfsGl', { value: probe });
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = orig.call(this, type, ...rest);
    if (ctx && /webgl/i.test(String(type)) && !probe.refs.some((r) => r.deref() === ctx)) { probe.created += 1; probe.refs.push(new WeakRef(ctx)); }
    return ctx;
  };
})();`;
async function glCounts(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  await sleep(150);
  await cdp.send('HeapProfiler.collectGarbage');
  return evaluate(cdp, `(() => { const p = window.__v25dfsGl; if (!p) return null;
    let alive = 0, notLost = 0, attached = 0;
    for (const r of p.refs) { const c = r.deref(); if (!c) continue; alive += 1; if (!c.isContextLost()) notLost += 1; if (c.canvas && c.canvas.isConnected) attached += 1; }
    return { created: p.created, alive, notLost, attached, docWebglCanvases: [...document.querySelectorAll('canvas')].filter((c) => c.classList.contains('view25d-canvas')).length }; })()`);
}

async function wait2DReady(cdp, what) {
  await waitFor(cdp, `document.querySelectorAll('#crowns g[data-tree-id]').length > 0 && !document.documentElement.classList.contains('busy')`, what + ': 2D map drawn', 40000);
  await sleep(300);
}
async function wait25DReady(cdp, what) {
  await waitFor(cdp, `Boolean(${CANVAS}) && document.getElementById('view-mode-25d').getAttribute('aria-pressed') === 'true'`, what + ': 2.5D canvas', 20000);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d && d.mounted && d.renderCount > 0 && d.assets && d.assets.ready && d.renderPath === 'asset'; })()`, what + ': 2.5D assets ready', 60000);
  await sleep(300);
}
async function newWoodland(cdp) {
  const view = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { choice: 'preset', presetId: PRESET, economyEnabled: false, fence: fenceOf(view), confirmDiscardUnsaved: true });
  if (made.status !== 200) throw new Error('woodland/new HTTP ' + made.status);
  await cdp.send('Page.navigate', { url });
  await sleep(500);
  await wait2DReady(cdp, 'new 5-rack woodland');
}
async function setInspector(cdp, open) {
  const isOpen = await evaluate(cdp, `document.getElementById('workspace').getAttribute('data-inspector') !== 'collapsed'`);
  if (isOpen !== open) await click(cdp, '#inspector-toggle');
  await waitFor(cdp, `document.getElementById('workspace').getAttribute('data-inspector') === '${open ? 'open' : 'collapsed'}'`, 'inspector ' + (open ? 'open' : 'collapsed'));
  await sleep(250);
}
async function switchTo(cdp, mode) {
  await click(cdp, mode === '25d' ? '#view-mode-25d' : '#view-mode-2d');
  if (mode === '25d') await wait25DReady(cdp, 'switch to 2.5D');
  else {
    await waitFor(cdp, `(async () => document.getElementById('view-mode-2d').getAttribute('aria-pressed') === 'true' && document.getElementById('view25d-host').hidden && ${DIAG} === null)()`, 'switch to 2D');
    await wait2DReady(cdp, 'back in 2D');
  }
}

// Everything that must survive a 2D <-> 2.5D switch, plus page-identity proofs that no reload happened.
const SNAPSHOT = `(async () => { const st = ${STORE}; const s = st.state; const v = s.view;
  const nav = performance.getEntriesByType('navigation')[0];
  return { marker: window.__v25dfsMarker || null, timeOrigin: performance.timeOrigin, navType: nav ? nav.type : null,
    areaId: s.areaId, selectedId: st.selectedId(), selected: JSON.stringify(s.selected),
    cropMarks: v.areas.map((a) => a.areaId + ':' + [...(a.cropTreeIds || [])].sort().join(',')).sort().join('|'),
    pending: JSON.stringify(v.pending), approved: JSON.stringify(v.approved), planStateRevision: v.planStateRevision,
    drafts: JSON.stringify(s.drafts), draftIds: v.areas.flatMap((a) => st.draftOf(a.areaId)).sort().join(','),
    lens: s.lens, lensPressed: document.querySelector('[data-lens-btn][aria-pressed="true"]')?.getAttribute('data-lens-btn') || null,
    year: v.source.ecologicalYear }; })()`;
const SNAP_KEYS = ['marker', 'timeOrigin', 'areaId', 'selectedId', 'selected', 'cropMarks', 'pending', 'approved', 'planStateRevision', 'drafts', 'draftIds', 'lens', 'lensPressed', 'year'];

// Canvas/host/pane geometry plus the adapter's own viewport numbers and an edge pixel sample of the drawing buffer.
const GEOMETRY = `(async () => {
  const pane = document.getElementById('map-pane').getBoundingClientRect();
  const host = document.getElementById('view25d-host').getBoundingClientRect();
  const c = ${CANVAS}; const cr = c.getBoundingClientRect();
  const d = ${DIAG}; const vpd = d ? d.viewport : null;
  const tmp = document.createElement('canvas'); tmp.width = c.width; tmp.height = c.height;
  const g = tmp.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0);
  const W = c.width, H = c.height; const pts = [];
  for (let i = 0; i <= 24; i++) { const x = Math.round((W - 1) * i / 24), y = Math.round((H - 1) * i / 24); pts.push([x, 1], [x, H - 2], [1, y], [W - 2, y]); }
  let white = 0, transparent = 0;
  for (const [x, y] of pts) { const p = g.getImageData(x, y, 1, 1).data; if (p[3] < 250) transparent += 1; if (p[0] > 235 && p[1] > 235 && p[2] > 235) white += 1; }
  const r = (b) => ({ l: +b.left.toFixed(1), t: +b.top.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1), r: +b.right.toFixed(1), b: +b.bottom.toFixed(1) });
  return { vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, pane: r(pane), host: r(host), canvas: r(cr), canvasAttr: { w: c.width, h: c.height },
    canvases: document.getElementById('view25d-host').querySelectorAll('canvas').length, viewport: vpd,
    edgeSamples: pts.length, white, transparent }; })()`;

function geometryVerdict(g, minWidthPct) {
  const topOff = g.canvas.t - g.pane.t;
  const hPct = 100 * g.canvas.h / g.pane.h;
  const wPanePct = 100 * g.canvas.w / g.pane.w;
  const wWinPct = 100 * g.canvas.w / g.vw;
  const edges = Math.max(Math.abs(g.canvas.l - g.pane.l), Math.abs(g.canvas.t - g.pane.t), Math.abs(g.canvas.r - g.pane.r), Math.abs(g.canvas.b - g.pane.b));
  const ok = topOff <= 4 && hPct >= 95 && wWinPct >= minWidthPct && wPanePct >= 99.5 && edges <= 1 && g.canvases === 1;
  return { ok, text: `canvas ${g.canvas.w}x${g.canvas.h}@(${g.canvas.l},${g.canvas.t}) vs pane ${g.pane.w}x${g.pane.h}@(${g.pane.l},${g.pane.t}): top offset ${topOff.toFixed(1)}px, ` +
    `height ${hPct.toFixed(1)}% of pane, width ${wPanePct.toFixed(1)}% of pane / ${wWinPct.toFixed(1)}% of window (min ${minWidthPct}%), max edge gap ${edges.toFixed(1)}px, canvases in host ${g.canvases}` };
}
function resizeVerdict(g) {
  const v = g.viewport;
  if (!v) return { ok: false, text: 'adapter viewport diagnostics missing' };
  const pr = Math.min(g.dpr || 1, 2);
  const cssW = Math.round(g.canvas.w), cssH = Math.round(g.canvas.h);
  const bufOk = Math.abs(v.bufferW - Math.floor(cssW * pr)) <= 1 && Math.abs(v.bufferH - Math.floor(cssH * pr)) <= 1 && v.bufferW === g.canvasAttr.w && v.bufferH === g.canvasAttr.h;
  const contOk = Math.abs(v.containerW - cssW) <= 1 && Math.abs(v.containerH - cssH) <= 1 && v.pixelRatio === pr;
  const aspect = cssW / cssH;
  const aspectErr = Math.abs(v.cameraAspect - aspect) / aspect;
  const bufAspectErr = Math.abs(v.bufferW / v.bufferH - aspect) / aspect;
  const ok = bufOk && contOk && aspectErr <= 0.005 && bufAspectErr <= 0.005 && g.white === 0 && g.transparent === 0;
  return { ok, text: `CSS ${cssW}x${cssH}, adapter container ${v.containerW}x${v.containerH}, drawing buffer ${v.bufferW}x${v.bufferH} (canvas attr ${g.canvasAttr.w}x${g.canvasAttr.h}, pixel ratio ${v.pixelRatio}, cap 2); ` +
    `camera aspect ${v.cameraAspect.toFixed(4)} vs w/h ${aspect.toFixed(4)} (err ${(aspectErr * 100).toFixed(3)}%), buffer aspect err ${(bufAspectErr * 100).toFixed(3)}%; ` +
    `edge pixels ${g.edgeSamples} sampled: ${g.white} white, ${g.transparent} transparent` };
}
async function settledGeometry(cdp) {
  // main.js re-renders the active renderer from its #map-pane ResizeObserver on the next animation frame.
  await waitFor(cdp, `(async () => { const d = ${DIAG}; const p = document.getElementById('map-pane'); const c = ${CANVAS};
    return d && d.viewport && c && d.viewport.containerW === p.clientWidth && d.viewport.containerH === p.clientHeight && c.width === d.viewport.bufferW; })()`, 'renderer resized to pane', 8000).catch(() => {});
  await sleep(300);
  return evaluate(cdp, GEOMETRY);
}

async function pickCrown2D(cdp) {
  return evaluate(cdp, `(async () => { const st = ${STORE};
    const pane = document.getElementById('map-pane').getBoundingClientRect();
    const cx = pane.left + pane.width * 0.45, cy = pane.top + pane.height * 0.55; const cand = [];
    for (const g of document.querySelectorAll('#crowns [data-lane-crowns="' + st.state.areaId + '"] g[data-tree-id]')) {
      const id = g.getAttribute('data-tree-id'); const crown = g.querySelector('circle.crown'); if (!crown) continue;
      const r = crown.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y); const hit = top && top.closest('g[data-tree-id]');
      if (!hit || hit.getAttribute('data-tree-id') !== id || r.width < 12 || !st.livingIn(st.state.areaId, id)) continue;
      cand.push({ id, x, y, d: Math.hypot(x - cx, y - cy), label: st.treeLabel(id) });
    }
    cand.sort((a, b) => a.d - b.d); return cand[0] || null; })()`);
}
async function pickTree25D(cdp, excludeIds) {
  return evaluate(cdp, `(async () => { const st = ${STORE}; const d = ${DIAG}; const c = ${CANVAS};
    const exclude = new Set(${JSON.stringify(excludeIds)});
    const area = st.state.view.areas.find((a) => a.areaId === st.state.areaId); if (!area) return null;
    const crop = new Set(area.cropTreeIds || []);
    const rect = c.getBoundingClientRect(); const cx = rect.left + rect.width * 0.5, cy = rect.top + rect.height * 0.55;
    const cands = [];
    for (const tr of (area.trees || []).filter((t) => t.isLiving && !crop.has(t.treeId) && !exclude.has(t.treeId))) {
      for (const frac of [0.78, 0.66, 0.9]) {
        const p = d.projectWorldToClient(tr.xm, (tr.elevationM || 0) + tr.heightM * frac, tr.zm);
        if (!p || p.clientX < rect.left + 40 || p.clientX > rect.right - 40 || p.clientY < rect.top + 40 || p.clientY > rect.bottom - 40) continue;
        cands.push({ treeId: tr.treeId, clientX: p.clientX, clientY: p.clientY, dist: Math.hypot(p.clientX - cx, p.clientY - cy) });
        break;
      }
    }
    cands.sort((a, b) => a.dist - b.dist);
    for (const k of cands.slice(0, 60)) {
      if (document.elementFromPoint(k.clientX, k.clientY) !== c) continue;
      const hit = d.hitTestClientPoint(k.clientX, k.clientY);
      if (hit && hit.hitKind === 'tree' && hit.treeId === k.treeId) return { ...k, areaId: area.areaId, label: st.treeLabel(k.treeId), title: st.treeTitle(k.treeId) };
    }
    return null; })()`);
}

// Pills/cards above the canvas take the pointer; every other sampled point of the map reaches the canvas.
const LAYERING = `(() => {
  const pane = document.getElementById('map-pane').getBoundingClientRect(); const c = ${CANVAS};
  const overlays = [...document.querySelectorAll('#map-pane .map-overlay > *:not(.sr-only), #inspector-toggle')]
    .filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; });
  const rects = overlays.map((e) => ({ id: e.id || e.className.split(' ').slice(0, 2).join('.'), r: e.getBoundingClientRect(), pe: getComputedStyle(e).pointerEvents }));
  const onTop = [], notOnTop = [];
  for (const o of rects) {
    if (o.pe === 'none') continue;
    const x = o.r.left + o.r.width / 2, y = o.r.top + o.r.height / 2; const top = document.elementFromPoint(x, y);
    const el = overlays[rects.indexOf(o)];
    (top && (top === el || el.contains(top)) ? onTop : notOnTop).push(o.id);
  }
  let open = 0, canvasHits = 0, misses = [];
  for (let i = 1; i < 12; i++) for (let j = 1; j < 9; j++) {
    const x = pane.left + pane.width * i / 12, y = pane.top + pane.height * j / 9;
    if (rects.some((o) => x >= o.r.left - 2 && x <= o.r.right + 2 && y >= o.r.top - 2 && y <= o.r.bottom + 2)) continue;
    open += 1; const top = document.elementFromPoint(x, y);
    if (top === c) canvasHits += 1; else misses.push(Math.round(x) + ',' + Math.round(y) + '→' + (top ? (top.id || top.className || top.localName) : 'null'));
  }
  const wrappers = [...document.querySelectorAll('#map-pane .map-overlay')].map((e) => getComputedStyle(e).pointerEvents);
  const z = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).zIndex : null; };
  return { overlays: rects.length, onTop, notOnTop, open, canvasHits, misses: misses.slice(0, 6), wrappersNone: wrappers.every((p) => p === 'none'), wrappers: wrappers.length,
    zHost: z('#view25d-host'), zOverlay: z('#map-pane .map-overlay'), zToggle: z('#inspector-toggle') }; })()`;

async function runViewport(cdp, audit, spec) {
  await setViewport(cdp, spec.w, spec.h);
  await newWoodland(cdp);
  await setInspector(cdp, true);
  const is1920 = spec.w === 1920;

  // ---- G1 switcher home (2D) ------------------------------------------------------------------------------------------
  const g1 = await evaluate(cdp, `(() => {
    const sw = document.getElementById('view-switch'); const pane = document.getElementById('map-pane').getBoundingClientRect();
    const tl = sw ? sw.closest('.map-overlay.ov-top-left') : null;
    const r = sw ? sw.getBoundingClientRect() : null; const cs = sw ? getComputedStyle(sw) : null;
    const pills = [...document.querySelectorAll('#map-pane .ov-pill, #inspector-toggle, #woodland-minimap')].filter((e) => e !== sw && !e.hidden && e.getBoundingClientRect().width > 0);
    const ov = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const overlaps = r ? pills.filter((p) => ov(r, p.getBoundingClientRect()) > 0).map((p) => p.id || p.className) : [];
    const kids = tl ? [...tl.children].filter((e) => e.getBoundingClientRect().width > 0) : [];
    const widest = kids.reduce((m, e) => Math.max(m, e.getBoundingClientRect().width), 0);
    const actions = document.querySelector('.ov-top-left > .ov-actions');
    const wideTopBars = [...document.body.querySelectorAll('body *')].filter((e) => { const b = e.getBoundingClientRect();
      return b.top <= 2 && b.height > 0 && b.height < 120 && b.width >= innerWidth * 0.9 && !e.closest('#map-pane') && !['MAIN', 'SECTION'].includes(e.tagName); }).map((e) => e.id || e.className || e.tagName);
    const btns = sw ? [...sw.querySelectorAll('.view-switch-btn')].map((b) => [b.id, b.getAttribute('data-view-mode'), b.getAttribute('aria-pressed')].join(':')) : [];
    const notice = document.getElementById('view25d-notice');
    return { inTopLeft: Boolean(tl), isPill: Boolean(sw && sw.classList.contains('ov-pill')), role: sw && sw.getAttribute('role'), aria: sw && sw.getAttribute('aria-label'),
      btns, rect: r && { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, bg: cs && cs.backgroundColor, radius: cs && parseFloat(cs.borderTopLeftRadius),
      parentIsActions: Boolean(actions && actions.contains(sw)), afterActions: Boolean(actions && sw && actions.nextElementSibling === sw),
      topbar: Boolean(document.querySelector('.topbar, header')), wideTopBars, overlaps, widestPct: 100 * widest / pane.width, kids: kids.length,
      noticeHome: Boolean(notice && notice.closest('.map-overlay.ov-top-centre')), noticeHidden: Boolean(notice && notice.hidden) }; })()`);
  const semi = /rgba\(.*,\s*0?\.\d+\)/.test(g1.bg || '');
  const g1ok = g1.inTopLeft && g1.isPill && !g1.parentIsActions && g1.afterActions && g1.role === 'group' && g1.btns.length === 2 &&
    g1.btns[0] === 'view-mode-2d:2d:true' && g1.btns[1] === 'view-mode-25d:25d:false' && !g1.topbar && g1.wideTopBars.length === 0 &&
    g1.overlaps.length === 0 && g1.rect && g1.rect.w <= 320 && g1.rect.h <= 48 && g1.widestPct < 75 && semi && g1.radius >= 8 && g1.noticeHome && g1.noticeHidden;
  gate('G1', 'Switcher home', g1ok,
    `#view-switch in .map-overlay.ov-top-left=${g1.inTopLeft}, own .ov-pill=${g1.isPill} directly after .ov-actions=${g1.afterActions}, ` +
    `${g1.rect ? `${g1.rect.w}x${g1.rect.h}px @(${g1.rect.l},${g1.rect.t})` : 'missing'}, bg ${g1.bg}, radius ${g1.radius}px; buttons ${g1.btns.join(' ')}; ` +
    `.topbar/<header> present=${g1.topbar}, full-width top bars ${g1.wideTopBars.length}; overlaps with other pills ${g1.overlaps.length}${g1.overlaps.length ? ' ' + g1.overlaps.join('/') : ''}; ` +
    `widest top-left pill ${g1.widestPct.toFixed(1)}% of pane (single floating group, ${g1.kids} pills); #view25d-notice in .ov-top-centre=${g1.noticeHome}, hidden=${g1.noticeHidden}`, g1);

  // ---- state to carry across switches: selection, Crop Tree mark, pending Work Plan orders, a local draft, lens ----------
  const pick = await pickCrown2D(cdp);
  if (!pick) throw new Error('no clickable 2D crown found');
  await clickPoint(cdp, pick.x, pick.y);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === ${JSON.stringify(pick.id)} && !st.state.busy; })()`, '2D selection');
  await waitFor(cdp, `document.querySelectorAll('#competition-content input[data-draft]').length >= 2`, 'competitors', 20000);
  const isCrop = async () => evaluate(cdp, `(async () => { const st = ${STORE}; return st.areaView(st.state.areaId).cropTreeIds.includes(st.selectedId()); })()`);
  if (!(await isCrop())) {
    await click(cdp, '#crop-button');
    await waitFor(cdp, `(async () => { const st = ${STORE}; return st.areaView(st.state.areaId).cropTreeIds.includes(st.selectedId()) && !st.state.busy; })()`, 'crop mark (2D)');
  }
  await waitFor(cdp, `[...document.querySelectorAll('#competition-content input[data-draft]')].filter((i) => !i.disabled).length >= 2`, 'competitors unlocked', 10000);
  const firstTwo = await evaluate(cdp, `[...document.querySelectorAll('#competition-content input[data-draft]')].filter((i) => !i.disabled).slice(0, 2).map((i) => i.getAttribute('data-draft'))`);
  for (const id of firstTwo) await click(cdp, `#competition-content input[data-draft="${id}"]`);
  await click(cdp, '#add-button');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.view.pending.length >= 2 && !st.state.busy && !st.state.batch; })()`, 'pending orders');
  await sleep(400);
  const draftId = await evaluate(cdp, `[...document.querySelectorAll('#competition-content input[data-draft]')].filter((i) => !i.disabled && !i.checked).map((i) => i.getAttribute('data-draft'))[0] || null`);
  if (draftId) {
    await click(cdp, `#competition-content input[data-draft="${draftId}"]`);
    await waitFor(cdp, `(async () => { const st = ${STORE}; return st.draftOf(st.state.areaId).includes(${JSON.stringify(draftId)}); })()`, 'local draft tick');
  }
  await click(cdp, `[data-lens-btn="${LENS}"]`);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.lens === '${LENS}' && !st.state.busy; })()`, 'lens ' + LENS);
  await evaluate(cdp, `window.__v25dfsMarker = 'v25dfs-${spec.w}-' + Math.random().toString(36).slice(2)`);
  const base = await evaluate(cdp, SNAPSHOT);
  info(`carried state: selected ${pick.label}, crop marks "${base.cropMarks.replace(/MA-[A-Z0-9]+-/g, '')}", pending orders ${JSON.parse(base.pending).length}, ` +
    `local draft ids [${base.draftIds}], lens ${base.lens}, Work Plan revision ${base.planStateRevision}`);
  const glBefore = await glCounts(cdp);

  // ---- first 2.5D visit: G2 / G3 / G4 ----------------------------------------------------------------------------------
  await switchTo(cdp, '25d');
  const gOpen = await settledGeometry(cdp);
  const v2 = geometryVerdict(gOpen, 75);
  const r2 = resizeVerdict(gOpen);
  gate('G2', 'Geometry, panel open', v2.ok, v2.text, gOpen);
  if (is1920) await shot(cdp, SHOT_OPEN);
  await setInspector(cdp, false);
  const gClosed = await settledGeometry(cdp);
  const v3 = geometryVerdict(gClosed, 95);
  gate('G3', 'Geometry, panel collapsed', v3.ok, v3.text, gClosed);
  const r3 = resizeVerdict(gClosed);
  if (is1920) await shot(cdp, SHOT_COLLAPSED);
  await setInspector(cdp, true);
  const gReopen = await settledGeometry(cdp);
  const r4 = resizeVerdict(gReopen);
  const v4 = geometryVerdict(gReopen, 75);
  gate('G4', 'Resize correctness', r2.ok && r3.ok && r4.ok && v4.ok && gClosed.canvas.w > gOpen.canvas.w,
    `open: ${r2.text} || collapsed: ${r3.text} || re-opened: ${r4.text}; width open→collapsed→open ${gOpen.canvas.w}→${gClosed.canvas.w}→${gReopen.canvas.w}px`,
    { open: gOpen.viewport, collapsed: gClosed.viewport, reopened: gReopen.viewport });

  // ---- G5 / G6: three 2D <-> 2.5D round trips (the first one is already half done) --------------------------------------
  const diffs = [];
  const leak = [];
  const compare = (tag, snap) => { for (const k of SNAP_KEYS) if (snap[k] !== base[k]) diffs.push(`${tag}:${k}`); };
  compare('cycle1-25d', await evaluate(cdp, SNAPSHOT));
  for (let cycle = 1; cycle <= CYCLES; cycle++) {
    if (cycle > 1) { await switchTo(cdp, '25d'); compare(`cycle${cycle}-25d`, await evaluate(cdp, SNAPSHOT)); }
    await switchTo(cdp, '2d');
    compare(`cycle${cycle}-2d`, await evaluate(cdp, SNAPSHOT));
    const hostKids = await evaluate(cdp, `document.getElementById('view25d-host').children.length`);
    const diagNull = await evaluate(cdp, `(async () => ${DIAG} === null)()`);
    const gl = await glCounts(cdp);
    leak.push({ cycle, hostKids, diagNull, ...gl });
  }
  const last = await evaluate(cdp, SNAPSHOT);
  gate('G5', 'Switch integrity', diffs.length === 0 && last.navType === 'navigate',
    `${CYCLES} round trips 2D→2.5D→2D: ${diffs.length} differences${diffs.length ? ' [' + diffs.slice(0, 8).join(', ') + ']' : ''}; ` +
    `selected ${last.selectedId === base.selectedId}, crop marks ${last.cropMarks === base.cropMarks}, pending Work Plan ${last.pending === base.pending} (${JSON.parse(last.pending).length} orders, revision ${last.planStateRevision}), ` +
    `local drafts [${last.draftIds}] ${last.draftIds === base.draftIds}, lens ${last.lens} ${last.lens === base.lens}; no reload: marker kept ${last.marker === base.marker}, timeOrigin kept ${last.timeOrigin === base.timeOrigin}`,
    { base, last, diffs });
  const leakOk = leak.every((l) => l.hostKids === 0 && l.diagNull && l.docWebglCanvases === 0 && l.attached === 0 && l.notLost <= glBefore.notLost);
  gate('G6', 'No leak', leakOk,
    `before first 2.5D: contexts created ${glBefore.created}, alive-not-lost ${glBefore.notLost}; after each return to 2D: ` +
    leak.map((l) => `#${l.cycle} host children ${l.hostKids}, diagnostics null ${l.diagNull}, created ${l.created}, alive ${l.alive}, alive-not-lost ${l.notLost}, attached ${l.attached}`).join('; '),
    { glBefore, leak });

  // ---- G7: interaction + overlay layering in 2.5D ------------------------------------------------------------------------
  await switchTo(cdp, '25d');
  const layering = await evaluate(cdp, LAYERING);
  const orbit0 = await evaluate(cdp, `(async () => { const d = ${DIAG}; return d.camera; })()`);
  const dragFrom = await evaluate(cdp, `(() => { const c = ${CANVAS}; const r = c.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.75], [0.45, 0.6], [0.55, 0.85], [0.35, 0.7]]) { const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (document.elementFromPoint(x, y) === c && document.elementFromPoint(x + 160, y) === c) return { x, y }; } return null; })()`);
  let orbitOk = false; let orbit1 = null;
  const selBeforeDrag = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  if (dragFrom) {
    await mouse(cdp, 'mouseMoved', dragFrom.x, dragFrom.y, 0);
    await mouse(cdp, 'mousePressed', dragFrom.x, dragFrom.y, 1);
    for (let k = 1; k <= 8; k++) { await mouse(cdp, 'mouseMoved', dragFrom.x + 20 * k, dragFrom.y, 1); await sleep(30); }
    await mouse(cdp, 'mouseReleased', dragFrom.x + 160, dragFrom.y, 0);
    await sleep(300);
    orbit1 = await evaluate(cdp, `(async () => { const d = ${DIAG}; return d.camera; })()`);
    orbitOk = Math.abs(orbit1.azimuthAngleDeg - orbit0.azimuthAngleDeg) > 2;
  }
  const selAfterDrag = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
  // Collapse the inspector first: a tree click in 2.5D must open it again with that tree.
  await setInspector(cdp, false);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; const p = document.getElementById('map-pane'); return d && d.viewport && d.viewport.containerW === p.clientWidth; })()`, 'collapsed resize', 8000).catch(() => {});
  await sleep(300);
  const tree = await pickTree25D(cdp, [base.selectedId, ...JSON.parse(base.pending).map((p) => p.treeId).filter(Boolean)]);
  if (!tree) throw new Error('no pickable 2.5D tree found');
  await clickPoint(cdp, tree.clientX, tree.clientY);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === ${JSON.stringify(tree.treeId)} && !st.state.busy; })()`, '2.5D tree selection');
  await waitFor(cdp, `document.querySelectorAll('#competition-content input[data-draft]').length >= 1`, '2.5D competitors', 20000);
  await sleep(300);
  const sel = await evaluate(cdp, `(async () => { const st = ${STORE};
    const inputs = [...document.querySelectorAll('#competition-content input[data-draft]')];
    return { id: st.selectedId(), header: document.getElementById('insp-id').textContent, inspector: document.getElementById('workspace').getAttribute('data-inspector'),
      gateNote: Boolean(document.getElementById('competitor-crop-gate')), gated: Boolean(document.querySelector('#competition-content .comp-rows.crop-gated')),
      inputs: inputs.length, enabled: inputs.filter((i) => !i.disabled).length, crop: st.areaView(st.state.areaId).cropTreeIds.includes(st.selectedId()) }; })()`);
  await click(cdp, '#crop-button');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.areaView(st.state.areaId).cropTreeIds.includes(st.selectedId()) && !st.state.busy; })()`, '2.5D crop mark');
  await waitFor(cdp, `!document.getElementById('competitor-crop-gate') && [...document.querySelectorAll('#competition-content input[data-draft]')].some((i) => !i.disabled)`, 'competitor gate unlocked', 10000).catch(() => {});
  const unlocked = await evaluate(cdp, `(() => { const inputs = [...document.querySelectorAll('#competition-content input[data-draft]')];
    return { gateNote: Boolean(document.getElementById('competitor-crop-gate')), gated: Boolean(document.querySelector('#competition-content .comp-rows.crop-gated')),
      inputs: inputs.length, enabled: inputs.filter((i) => !i.disabled).map((i) => i.getAttribute('data-draft')) }; })()`);
  let ticked = false;
  if (unlocked.enabled.length) {
    await click(cdp, `#competition-content input[data-draft="${unlocked.enabled[0]}"]`);
    ticked = await evaluate(cdp, `(async () => { const st = ${STORE}; return st.draftOf(st.state.areaId).includes(${JSON.stringify(unlocked.enabled[0])}); })()`);
  }
  // Crop Tree toggle: unmark again, then the gate must lock the list once more.
  await click(cdp, '#crop-button');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return !st.areaView(st.state.areaId).cropTreeIds.includes(st.selectedId()) && !st.state.busy; })()`, '2.5D crop unmark');
  await sleep(300);
  const relocked = await evaluate(cdp, `(() => ({ gateNote: Boolean(document.getElementById('competitor-crop-gate')),
    enabled: [...document.querySelectorAll('#competition-content input[data-draft]')].filter((i) => !i.disabled).length }))()`);
  const stillMounted = await evaluate(cdp, `(async () => { const d = ${DIAG}; return Boolean(d && d.mounted && ${CANVAS}); })()`);
  const layerOk = layering.notOnTop.length === 0 && layering.onTop.length >= 6 && layering.open >= 20 && layering.canvasHits === layering.open && layering.wrappersNone &&
    Number(layering.zHost) < Number(layering.zOverlay);
  const g7ok = layerOk && orbitOk && selAfterDrag === selBeforeDrag && sel.id === tree.treeId && sel.header === tree.title && sel.inspector === 'open' &&
    !sel.crop && sel.gateNote && sel.gated && sel.enabled === 0 && sel.inputs >= 1 && !unlocked.gateNote && !unlocked.gated && unlocked.enabled.length >= 1 && ticked &&
    relocked.gateNote && relocked.enabled === 0 && stillMounted;
  gate('G7', 'Interaction & overlay layering', g7ok,
    `layering: ${layering.onTop.length}/${layering.onTop.length + layering.notOnTop.length} pills/cards on top of the canvas${layering.notOnTop.length ? ' (covered: ' + layering.notOnTop.join(', ') + ')' : ''}, ` +
    `${layering.canvasHits}/${layering.open} open map points reach the canvas${layering.misses.length ? ' (misses ' + layering.misses.join('; ') + ')' : ''}, ${layering.wrappers} overlay wrappers pointer-events:none=${layering.wrappersNone}, ` +
    `z host ${layering.zHost} < overlay ${layering.zOverlay}, toggle ${layering.zToggle}; orbit drag azimuth ${orbit0.azimuthAngleDeg}°→${orbit1 ? orbit1.azimuthAngleDeg : 'n/a'}° (selection unchanged ${selAfterDrag === selBeforeDrag}); ` +
    `inspector collapsed → clicked ${tree.label} at (${tree.clientX.toFixed(0)}, ${tree.clientY.toFixed(0)}) → selected ${sel.id === tree.treeId}, header "${sel.header}", inspector ${sel.inspector}; ` +
    `competitor gate before Crop: note ${sel.gateNote}, ${sel.enabled}/${sel.inputs} ticks enabled; after Crop: note ${unlocked.gateNote}, ${unlocked.enabled.length}/${unlocked.inputs} enabled, tick → draft ${ticked}; ` +
    `after un-Crop: note ${relocked.gateNote}, ${relocked.enabled} enabled; 2.5D still mounted ${stillMounted}`,
    { layering, orbit0, orbit1, tree, sel, unlocked, relocked });

  // Leave in 2D and check the final teardown too.
  await switchTo(cdp, '2d');
  const glEnd = await glCounts(cdp);
  info(`final return to 2D: contexts created ${glEnd.created}, alive ${glEnd.alive}, alive-not-lost ${glEnd.notLost}, attached ${glEnd.attached}, host children ${await evaluate(cdp, `document.getElementById('view25d-host').children.length`)}`);
  summary.viewports[vp.slice(1, -1)].glEnd = glEnd;

  // ---- G8 clean console ------------------------------------------------------------------------------------------------
  audit.collect();
  gate('G8', 'Clean console', audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0,
    `console/page errors ${audit.issues.length}, CSP violations ${audit.csp.length}, 404/5xx/failed loads ${audit.bad.length}` +
    (audit.issues.length + audit.csp.length + audit.bad.length ? ' ' + JSON.stringify([...audit.issues, ...audit.csp, ...audit.bad].slice(0, 4)).slice(0, 600) : ''),
    { issues: audit.issues.slice(0, 8), csp: audit.csp.slice(0, 8), bad: audit.bad.slice(0, 8) });
}

async function prepare(cdp) {
  await seedTutorialOpeningNone(cdp);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: GL_PROBE });
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.send('Page.enable');
  await cdp.send('HeapProfiler.enable');
  for (let i = 0; i < 50; i++) { try { await fetch(url, { signal: AbortSignal.timeout(2000) }); break; } catch { await sleep(200); } }
  await cdp.send('Page.navigate', { url });
  await sleep(600);
  await waitFor(cdp, `document.readyState === 'complete' && Boolean(document.getElementById('view-switch'))`, 'first load', 30000);
}

async function svgFallback() {
  vp = '[1280x720]';
  const b = await launch(1280, 720, { webgl: false });
  try {
    await prepare(b.cdp);
    await setViewport(b.cdp, 1280, 720);
    const audit = makeAuditor(b.cdp);
    audit.collect(); audit.reset();
    await newWoodland(b.cdp);
    const webgl2 = await evaluate(b.cdp, `(async () => (${ADAPTER}).isWebGL2Available())()`);
    await click(b.cdp, '#view-mode-25d');
    await waitFor(b.cdp, `!document.getElementById('view25d-notice').hidden`, 'fallback notice', 20000);
    await sleep(300);
    const fb = await evaluate(b.cdp, `(async () => { const n = document.getElementById('view25d-notice'); const r = n.getBoundingClientRect();
      return { notice: n.textContent, visible: r.width > 0 && r.height > 0, pressed2d: document.getElementById('view-mode-2d').getAttribute('aria-pressed'),
        hostHidden: document.getElementById('view25d-host').hidden, hostKids: document.getElementById('view25d-host').children.length,
        mode: document.getElementById('map-pane').getAttribute('data-view-mode'), crowns: document.querySelectorAll('#crowns g[data-tree-id]').length, diagNull: ${DIAG} === null }; })()`);
    const pick = await pickCrown2D(b.cdp);
    let selected = false;
    if (pick) {
      await clickPoint(b.cdp, pick.x, pick.y);
      selected = await waitFor(b.cdp, `(async () => { const st = ${STORE}; return st.selectedId() === ${JSON.stringify(pick.id)}; })()`, 'fallback 2D selection', 10000).catch(() => false);
    }
    audit.collect();
    gate('F1', 'SVG fallback (WebGL disabled)', webgl2 === false && fb.visible && /unavailable/i.test(fb.notice) && fb.pressed2d === 'true' && fb.hostHidden && fb.hostKids === 0 &&
      fb.mode === '2d' && fb.crowns > 0 && fb.diagNull && selected && audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0,
      `WebGL2 available ${webgl2}; 2.5D click → notice "${fb.notice}" visible ${fb.visible}, 2D pressed ${fb.pressed2d}, host hidden ${fb.hostHidden} (${fb.hostKids} children), ` +
      `pane mode ${fb.mode}, ${fb.crowns} SVG crowns, crown click selects ${pick ? pick.label : 'n/a'}: ${selected}; console errors ${audit.issues.length}, CSP ${audit.csp.length}, 404/5xx ${audit.bad.length}`,
      { fb, issues: audit.issues.slice(0, 4) });
  } finally { await closeBrowser(b); }
}

async function main() {
  if (!url || !out) { console.error('Usage: node drive-view25d-fullscreen-sync.mjs --url <server /multi URL> --out <evidence dir outside the repository>'); process.exit(2); }
  summary.out = refuseRepoOut(out);
  const b = await launch(1920, 1080);
  try {
    await prepare(b.cdp);
    const audit = makeAuditor(b.cdp);
    audit.collect(); audit.reset();
    summary.browser = await evaluate(b.cdp, 'navigator.userAgent');
    for (const spec of VIEWPORTS) {
      try { await runViewport(b.cdp, audit, spec); } catch (error) { gate('FATAL', 'driver', false, error.message); }
      audit.collect(); audit.reset();
    }
  } finally { await closeBrowser(b); }
  try { await svgFallback(); } catch (error) { gate('F1', 'SVG fallback (WebGL disabled)', false, 'check error: ' + error.message); }
  summary.finishedUtc = new Date().toISOString();
  summary.failures = failures;
  summary.overall = failures === 0 ? 'PASS' : 'FAIL';
  writeFileSync(join(out, 'view25d-fullscreen-sync-summary.json'), JSON.stringify(summary, null, 2));
  const line = `OVERALL ${summary.overall} (${failures} failed)\n`;
  process.stdout.write(line, () => process.exit(failures === 0 ? 0 : 1));
}

main().catch((error) => { process.stdout.write('FAIL FATAL ' + error.message + '\n', () => process.exit(1)); });
