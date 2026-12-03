// CCF Multi-2D — Angled 2.5D quick marks under REAL X11 mouse input (CCF-2D-25D-QUICKMARK-20261202).
// Headed Chromium on a private X display (Xvfb, or Xephyr when Xvfb is not installed); every click and drag on the canvas
// is sent with xdotool (XTEST), so it travels X server -> Chromium's X11 event source -> Blink exactly like a physical
// mouse. CDP is used only for setup (new woodland, switching to 2.5D, framing the camera) and for reading state back.
// A page-level event log (window capture + bubble phase) records pointerdown / pointerup / pointercancel / contextmenu /
// auxclick / mousedown / mouseup / gotpointercapture / lostpointercapture / wheel with button, buttons, pointerId, target
// and defaultPrevented, so the real browser sequence for left, right and middle clicks is captured.
//   --phase diagnose  only logs the sequences and outcomes (no PASS / FAIL), for the root-cause audit;
//   --phase verify    RI-00..RI-11 gates: stationary and 6-9 px jittered right / middle clicks toggle Crop Tree / Pending
//                     Fell on the selected tree; a wheel notch during a middle press is swallowed; >= 20 px right / middle
//                     drags never toggle; clicks away from the selected tree (over another tree or bare ground) act on the selected tree; engine refusals are shown; the browser context menu
//                     and middle autoscroll stay suppressed; a reversed chord restores the pointer cursor; no pointercancel;
//   --phase chord     debug only: one reversed chord with cursor / held-button samples every 100 ms.
// --browser chromium (headed Chrome for Testing, CDP for setup) or firefox (system Firefox, WebDriver BiDi via bidi-shim.mjs).
// QM_HOLD=<seconds> pauses after setup so the page can be poked from outside (debugging the X display).
// Usage: node real-input-xdotool.mjs --url <flat /multi URL> --display :91 [--phase verify] [--browser firefox]
//        [--out <dir outside repo>] [--chrome <path>] [--firefox <path>] [--viewport 1920x1080]
'use strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BidiAsCdp } from './bidi-shim.mjs';
import { CANVAS, Cdp, DIAG, STORE, evaluate, newWoodland, sleep, wait25DReady, waitFor } from './mg-cdp.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const url = opt('url');
const display = opt('display', ':91');
const phase = opt('phase', 'diagnose');
const outDir = opt('out', '.');
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);
const browserKind = opt('browser', 'chromium');
const FIREFOX = opt('firefox', process.env.FIREFOX || '/usr/bin/firefox');
const CHROME = opt('chrome', process.env.CHROME || (process.env.HOME + '/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome'));
if (!url) { console.error('Usage: node real-input-xdotool.mjs --url <flat /multi URL> --display :N [--phase diagnose|verify]'); process.exit(2); }

const report = { browser: browserKind, display, phase, viewport: `${vpW}x${vpH}`, sequences: {}, gates: [] };
let passes = 0;
let failures = 0;
function check(ok, id, title, data) {
  console.log(`${ok ? 'PASS' : 'FAIL'} [real-x11 ${browserKind}] ${id} ${title}`);
  report.gates.push({ id, ok: Boolean(ok), title, data: data === undefined ? null : data });
  if (ok) passes += 1; else failures += 1;
}

// ---- xdotool (X server level input) ----------------------------------------------------------------------------------
const X_BUTTON = { left: 1, middle: 2, right: 3 };
function xdo(...argv) { return execFileSync('xdotool', argv.map(String), { env: { ...process.env, DISPLAY: display }, encoding: 'utf8' }); }
let offset = { x: 0, y: 0 }; // screen = client + offset (calibrated)
const sx = (x) => Math.round(x + offset.x);
const sy = (y) => Math.round(y + offset.y);
async function xMove(x, y) { xdo('mousemove', sx(x), sy(y)); await sleep(30); }
async function xDown(button) { xdo('mousedown', X_BUTTON[button]); }
async function xUp(button) { xdo('mouseup', X_BUTTON[button]); }
// A human click: arrive, settle, press, hold ~110 ms (optionally drifting through `path` offsets), release.
async function xClick(x, y, button, { holdMs = 110, path = [] } = {}) {
  await xMove(x, y);
  await sleep(120);
  await xDown(button);
  const step = path.length ? Math.max(8, Math.floor(holdMs / (path.length + 1))) : holdMs;
  for (const [dx, dy] of path) { await sleep(step); xdo('mousemove', sx(x + dx), sy(y + dy)); }
  await sleep(step);
  await xUp(button);
  await sleep(350);
}
async function xDrag(x0, y0, x1, y1, button, steps = 12) {
  await xMove(x0, y0);
  await sleep(120);
  await xDown(button);
  for (let i = 1; i <= steps; i++) { await sleep(16); xdo('mousemove', sx(x0 + ((x1 - x0) * i) / steps), sy(y0 + ((y1 - y0) * i) / steps)); }
  await sleep(40);
  await xUp(button);
  await sleep(350);
}

// ---- headed Chromium on the private display ----------------------------------------------------------------------------
async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve) => { const srv = net.createServer(); srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); }); });
}
async function launchHeaded() {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-qm-x11-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  // No --headless: Chromium's real X11 platform. Kiosk = full-screen page, so client coordinates map 1:1 to the screen
  // (still calibrated below). SwiftShader because the nested / virtual X server has no GPU.
  const flags = ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1', '--ozone-platform=x11',
    '--window-position=0,0', `--window-size=${vpW},${vpH}`, '--kiosk', '--no-sandbox', '--test-type', '--password-store=basic',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'];
  const child = spawn(CHROME, flags, { stdio: 'ignore', env: { ...process.env, DISPLAY: display } });
  let target = null;
  for (let i = 0; i < 300 && !target; i++) {
    await sleep(100);
    try { target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page'); } catch { /* retry */ }
  }
  if (!target) { try { child.kill('SIGKILL'); } catch { /* ignore */ } throw new Error('headed Chromium exposed no CDP page target on ' + display); }
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  console.log('INFO cdp port ' + port);
  return {
    cdp,
    async close() {
      try { await Promise.race([cdp.send('Browser.close'), sleep(2000)]); } catch { /* ignore */ }
      cdp.close(); await sleep(400);
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
    },
  };
}

// ---- page instrumentation --------------------------------------------------------------------------------------------
const LOGGED = ['pointerdown', 'pointerup', 'pointercancel', 'contextmenu', 'auxclick', 'mousedown', 'mouseup', 'click',
  'gotpointercapture', 'lostpointercapture', 'wheel'];
async function installLog(cdp) {
  await evaluate(cdp, `(() => {
    if (window.__qmLog) return true;
    window.__qmLog = []; window.__qmMoves = { count: 0, last: null, maxBtnTravel: 0 };
    const canvas = ${CANVAS};
    const tgt = (e) => e.target === canvas ? 'canvas' : (e.target && e.target.id ? '#' + e.target.id : (e.target && e.target.nodeName) || '?');
    const rec = (ph) => (e) => window.__qmLog.push({ t: Math.round(performance.now()), ph, type: e.type, button: e.button, buttons: e.buttons,
      pointerId: e.pointerId === undefined ? null : e.pointerId, target: tgt(e), prevented: e.defaultPrevented, x: Math.round(e.clientX), y: Math.round(e.clientY) });
    for (const type of ${JSON.stringify(LOGGED)}) { window.addEventListener(type, rec('cap'), { capture: true, passive: true }); window.addEventListener(type, rec('bub'), { passive: true }); }
    // Pointer capture events fire at the capturing element and do not always bubble to window in a useful order: log at the canvas.
    for (const type of ['gotpointercapture', 'lostpointercapture']) canvas.addEventListener(type, rec('canvas'), { passive: true });
    window.addEventListener('pointermove', (e) => { const m = window.__qmMoves; m.count += 1; m.last = { x: e.clientX, y: e.clientY, buttons: e.buttons }; }, { capture: true, passive: true });
    return true; })()`);
}
const clearLog = (cdp) => evaluate(cdp, '(() => { window.__qmLog.length = 0; return true; })()');
const readLog = (cdp) => evaluate(cdp, '(() => window.__qmLog.slice())()');
const compact = (log) => log.filter((e) => e.ph !== 'bub' || ['contextmenu', 'mousedown', 'auxclick', 'pointerdown', 'pointerup'].includes(e.type))
  .map((e) => `${e.t} ${e.ph} ${e.type} b=${e.button} bs=${e.buttons} id=${e.pointerId} ${e.target}${e.prevented ? ' PREVENTED' : ''} @${e.x},${e.y}`);

const diag = (cdp, expr) => evaluate(cdp, `(async () => { const d = ${DIAG}; return ${expr}; })()`);
const idle = (cdp) => waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle', 30000);
const treeFacts = (cdp, areaId, treeId) => evaluate(cdp, `(async () => {
  const st = ${STORE}; const v = st.state.view; const a = v.areas.find((x) => x.areaId === ${JSON.stringify(areaId)});
  const item = st.itemOf(${JSON.stringify(areaId)}, ${JSON.stringify(treeId)});
  return { crop: a.cropTreeIds.includes(${JSON.stringify(treeId)}), status: item ? item.status : null, pendingCount: v.pending.length,
    approved: v.approved !== null && v.approved !== undefined, planRev: v.planStateRevision, year: v.source.ecologicalYear,
    selected: st.selectedId(), mode: st.state.mapMode,
    alert: (document.getElementById('alert')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 300) };
})()`);
async function pointFor(cdp, areaId, treeId) {
  return evaluate(cdp, `(async () => {
    const st = ${STORE}; const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect();
    const a = st.state.view.areas.find((x) => x.areaId === ${JSON.stringify(areaId)}); const t = a.trees.find((x) => x.treeId === ${JSON.stringify(treeId)});
    // Prefer a point whose 12 px neighbourhood also picks this tree, so jittered clicks stay on the crown.
    let fallback = null;
    for (const f of [0.62, 0.55, 0.7, 0.75, 0.5, 0.86]) for (const [ox, oy] of [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
      const p = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * f, t.zm); if (!p) continue;
      const x = Math.round(p.clientX + ox), y = Math.round(p.clientY + oy);
      if (x < rect.left + 40 || x > rect.right - 40 || y < rect.top + 40 || y > rect.bottom - 40) continue;
      if (document.elementFromPoint(x, y) !== canvas) continue;
      const own = (px, py) => { const h = d.hitTestClientPoint(px, py); return h && h.hitKind === 'tree' && h.treeId === t.treeId && h.areaId === a.areaId; };
      if (!own(x, y)) continue;
      if (!fallback) fallback = { x, y, robust: false };
      if ([[9, 0], [-9, 0], [0, 9], [0, -9], [6, 6], [-6, 6], [6, -6], [-6, -6]].every(([jx, jy]) => own(x + jx, y + jy))) return { x, y, robust: true };
    }
    return fallback || { none: true, rect: [rect.left, rect.top, rect.width, rect.height], p: d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * 0.62, t.zm), el: (() => { const q = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * 0.62, t.zm); let e = q && document.elementFromPoint(q.clientX, q.clientY); const chain = []; while (e && chain.length < 8) { chain.push(e.nodeName + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : '')); e = e.parentElement; } return chain.join(' < ') + ' | ' + (document.elementFromPoint(q.clientX, q.clientY)?.textContent || '').slice(0, 120); })() };
  })()`);
}
async function frameOn(cdp, areaId, treeId, zoom) {
  await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === ${JSON.stringify(areaId)});
    const t = a.trees.find((x) => x.treeId === ${JSON.stringify(treeId)});
    return ${DIAG}.frameWorldPoint(t.xm, t.elevationM || 0, t.zm, { zoom: ${zoom}, polarDeg: 40, azimuthDeg: 22 }); })()`);
  await sleep(400);
}
// Aim at the tree's BASE (ground level), like the live camera: frameWorldPoint is a test hook that can hold the target at
// canopy height, and the first real drag would then snap it to the ground and jump the whole scene (never seen in play).
async function fresh(cdp, T) {
  await frameOn(cdp, T.areaId, T.treeId, 2.0);
  const p = await pointFor(cdp, T.areaId, T.treeId);
  if (!p || p.none) throw new Error('no click point for ' + T.treeId + ': ' + JSON.stringify(p));
  return p;
}
async function dismissAlert(cdp) {
  await evaluate(cdp, `(async () => { const b = document.querySelector('#alert [data-alert-dismiss], #alert button.alert-dismiss, #alert button[aria-label^="Dismiss"]'); if (b) b.click(); return true; })()`).catch(() => {});
  await sleep(150);
}

async function calibrate(cdp) {
  // Move the real X pointer to two known screen points and read clientX/Y back from the page. On a freshly started
  // nested X server the first motions after the window maps are sometimes not delivered to the page (seen with Xephyr),
  // so each probe point is approached in small steps and retried until the page reports a pointermove there.
  const probe = [[400, 300], [900, 650]];
  const seen = [];
  for (const [x, y] of probe) {
    let got = null;
    for (let attempt = 0; attempt < 25 && !got; attempt++) {
      for (let k = 4; k >= 0; k--) { xdo('mousemove', x + k * 3, y + k * 2); await sleep(40); }
      // Delivery can lag behind the X server, so wait for the final position (x is unshifted: the window is at +0+0).
      for (let w = 0; w < 20 && !got; w++) {
        await sleep(100);
        const last = await evaluate(cdp, '(() => window.__qmMoves.last)()');
        if (last && last.x === x && Math.abs(last.y - y) <= 200) got = last;
      }
    }
    seen.push(got);
  }
  if (!seen[0] || !seen[1]) {
    const dbg = await evaluate(cdp, '(() => JSON.stringify({ moves: window.__qmMoves, focus: document.hasFocus(), vis: document.visibilityState }))()').catch((e) => String(e));
    throw new Error('calibration: no pointermove reached the page | ' + dbg + ' | xdotool ' + xdo('getmouselocation').trim());
  }
  const ox = probe[0][0] - seen[0].x, oy = probe[0][1] - seen[0].y;
  if (Math.abs((probe[1][0] - seen[1].x) - ox) > 1 || Math.abs((probe[1][1] - seen[1].y) - oy) > 1) throw new Error('calibration inconsistent: ' + JSON.stringify(seen));
  offset = { x: ox, y: oy };
  report.calibration = { offset, seen };
  console.log(`INFO calibration screen = client + (${ox}, ${oy})`);
}

// Where the canvas sits and what the camera shows: a wheel notch can scroll an ancestor (moving the canvas) or zoom.
const geometry = (cdp) => evaluate(cdp, `(async () => { const c = ${CANVAS}; const r = c.getBoundingClientRect(); const d = ${DIAG};
  const scrolled = [...document.querySelectorAll('*')].filter((e) => e.scrollTop || e.scrollLeft).map((e) => (e.id || e.className || e.nodeName) + ':' + e.scrollTop + '/' + e.scrollLeft);
  return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], scrollY: Math.round(scrollY), scrolled, zoom: d.camera.zoom, target: d.camera.target }; })()`);

async function capture(cdp, name, fn, areaId, treeId) {
  await clearLog(cdp);
  const before = await treeFacts(cdp, areaId, treeId);
  const qBefore = await diag(cdp, 'd.quickMark');
  const geomBefore = await geometry(cdp);
  await fn();
  await idle(cdp).catch(() => {});
  await sleep(250);
  const after = await treeFacts(cdp, areaId, treeId);
  const q = await diag(cdp, 'd.quickMark');
  const cursor = await diag(cdp, 'd.cursor');
  const log = await readLog(cdp);
  const geomAfter = await geometry(cdp);
  report.sequences[name] = { before, after, quickMarkBefore: qBefore, quickMark: q, cursor, log, geomBefore, geomAfter };
  console.log(`--- ${name}: crop ${before.crop}->${after.crop} status ${before.status}->${after.status} quickMark ${qBefore.lastOutcome}/${qBefore.dispatched} -> ${q.lastOutcome}/${q.dispatched} (b=${q.lastButton} travel=${q.lastTravelPx}) cursor=${cursor && cursor.computed}`);
  if (JSON.stringify(geomBefore) !== JSON.stringify(geomAfter)) console.log('    geometry ' + JSON.stringify(geomBefore) + ' -> ' + JSON.stringify(geomAfter));
  for (const line of compact(log)) console.log('    ' + line);
  return report.sequences[name];
}

async function setup(cdp) {
  // No Emulation.setDeviceMetricsOverride here: the page must use the real window size so X coordinates map to it.
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await seedTutorialOpeningNone(cdp);
  await cdp.send('Page.navigate', { url });
  await sleep(800);
  await waitFor(cdp, "document.readyState === 'complete' && Boolean(document.getElementById('view-switch'))", 'first load', 60000);
  const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3,
    startAgeYears: 30, stemsPerHa: 650, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
  await newWoodland(cdp, url, { choice: 'custom', recipe, standingDeadwood: true });
  // Setup only (not under test): a DOM click on the view switch, so the headed window needs no CDP input.
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before 2.5D', 20000);
  await evaluate(cdp, `(() => { document.getElementById('view-mode-25d').click(); return { w: innerWidth, h: innerHeight, sx: screenX, sy: screenY }; })()`)
    .then((win) => { report.window = win; console.log('INFO window ' + JSON.stringify(win)); });
  try { await wait25DReady(cdp, 'real-input 2.5D'); } catch (err) {
    const why = await evaluate(cdp, `(() => ({ notice: document.getElementById('view25d-notice')?.textContent || null,
      webgl2: Boolean(document.createElement('canvas').getContext('webgl2')), pressed: document.getElementById('view-mode-25d')?.getAttribute('aria-pressed') }))()`).catch(() => null);
    throw new Error(err.message + ' | ' + JSON.stringify(why));
  }
  await installLog(cdp);
  const T = await evaluate(cdp, `(async () => {
    const st = ${STORE}; const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const xs = a.polygon.map((p) => p.xm), zs = a.polygon.map((p) => p.zm);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const liv = a.trees.filter((t) => t.isLiving && st.speciesOf(t.treeId) === 'sitka-spruce' && !a.cropTreeIds.includes(t.treeId) && st.itemOf(a.areaId, t.treeId).status === 'Living');
    liv.sort((p, q) => Math.hypot(p.xm - cx, p.zm - cz) - Math.hypot(q.xm - cx, q.zm - cz));
    return { areaId: a.areaId, treeId: liv[0].treeId, label: st.treeLabel(liv[0].treeId), others: liv.slice(1, 14).map((t) => t.treeId) };
  })()`);
  report.focal = T;
  await frameOn(cdp, T.areaId, T.treeId, 2.0);
  if (process.env.QM_HOLD) { console.log('INFO holding ' + process.env.QM_HOLD + ' s'); await sleep(Number(process.env.QM_HOLD) * 1000); }
  await calibrate(cdp);
  return T;
}

async function diagnose(cdp, T) {
  const steps = [
    ['D1-left-select', (p) => xClick(p.x, p.y, 'left')],
    ['D2-right-stationary', (p) => xClick(p.x, p.y, 'right')],
    ['D3-middle-stationary', (p) => xClick(p.x, p.y, 'middle')],
    ['D4-right-quick', async (p) => { await xMove(p.x, p.y); await sleep(120); xdo('click', 3); await sleep(350); }],
    ['D5-middle-quick', async (p) => { await xMove(p.x, p.y); await sleep(120); xdo('click', 2); await sleep(350); }],
    ['D6-right-jitter-7px', (p) => xClick(p.x, p.y, 'right', { path: [[2, 1], [5, 3], [6, 4]] })],
    ['D7-middle-jitter-7px', (p) => xClick(p.x, p.y, 'middle', { path: [[2, 1], [5, 3], [6, 4]] })],
    // Middle press with one wheel notch in the middle (xdotool buttons 4 / 5 are wheel up / down).
    ['D8-middle-with-wheel', async (p) => { await xMove(p.x, p.y); await sleep(120); await xDown('middle'); await sleep(50); xdo('click', 5); await sleep(60); await xUp('middle'); await sleep(350); }],
    // Chord: left down, right down, left up, right up (reversed release), then the pointer rests on the tree.
    ['D9-chord-reversed', async (p) => { await xMove(p.x, p.y); await sleep(120); await xDown('left'); await sleep(40); await xDown('right'); await sleep(40); await xUp('left'); await sleep(40); await xUp('right'); await sleep(400); }],
  ];
  for (const [name, fn] of steps) {
    await dismissAlert(cdp);
    const p = await fresh(cdp, T);
    if (name === 'D1-left-select') console.log(`INFO focal ${T.label} (${T.treeId}) at client ${p.x},${p.y} robust=${p.robust}`);
    await capture(cdp, name, () => fn(p), T.areaId, T.treeId);
  }
}

// Debug phase: one reversed chord on the selected tree, sampling the cursor / held-button diagnostics for a second after.
async function chordProbe(cdp, T) {
  let p = await fresh(cdp, T);
  await xClick(p.x, p.y, 'left');
  p = await fresh(cdp, T);
  await xMove(p.x, p.y); await sleep(400);
  console.log('INFO before ' + JSON.stringify(await diag(cdp, 'd.cursor')));
  await installLog(cdp); await clearLog(cdp);
  await xDown('left'); await sleep(40); await xDown('right'); await sleep(40); await xUp('left'); await sleep(40); await xUp('right');
  for (let i = 0; i < 10; i++) { await sleep(100); console.log('INFO +' + (i + 1) * 100 + 'ms ' + JSON.stringify(await diag(cdp, '({ c: d.cursor, pick: d.hitTestClientPoint(' + p.x + ', ' + p.y + ') })'))); }
  for (const line of compact(await readLog(cdp))) console.log('    ' + line);
}

async function verify(cdp, T) {
  await dismissAlert(cdp);
  const p0 = await fresh(cdp, T);
  check(p0.robust, 'RI-00', `focal ${T.label} has a click point whose 9 px neighbourhood also picks it (client ${p0.x},${p0.y})`, p0);
  const s0 = await capture(cdp, 'RI-00-left-select', () => xClick(p0.x, p0.y, 'left'), T.areaId, T.treeId);
  if (s0.after.selected !== T.treeId) throw new Error('real left-click did not select ' + T.treeId);
  // Every capture re-frames the camera on the focal tree first (a drift or drag in the previous one moved it).
  const cap = async (name, fn, treeId = T.treeId) => { await dismissAlert(cdp); const p = await fresh(cdp, T); return capture(cdp, name, () => fn(p), T.areaId, treeId); };
  const cam = () => diag(cdp, '({ target: d.camera.target, zoom: d.camera.zoom })');

  // RI-01 / RI-02 stationary physical right click: Crop on, then off.
  const r1 = await cap('RI-01-right-stationary', (p) => xClick(p.x, p.y, 'right'));
  const r2 = await cap('RI-02-right-stationary-again', (p) => xClick(p.x, p.y, 'right'));
  const ctx = [...r1.log, ...r2.log].filter((e) => e.type === 'contextmenu' && e.ph === 'bub');
  check(!r1.before.crop && r1.after.crop && !r2.after.crop && r1.quickMark.lastOutcome === 'dispatched' && r2.quickMark.lastOutcome === 'dispatched' &&
    r2.quickMark.dispatched === r1.quickMarkBefore.dispatched + 2 && r2.after.selected === T.treeId && r2.after.pendingCount === r1.before.pendingCount && !r2.after.approved,
  'RI-01', `physical right-click (X button 3) on selected ${T.label} toggles Crop Tree on and off (${r1.before.crop} -> ${r1.after.crop} -> ${r2.after.crop}); exactly one dispatch per click; no plan / approval change`,
  { r1: r1.quickMark, r2: r2.quickMark });
  check(ctx.length >= 2 && ctx.every((e) => e.prevented && e.target === 'canvas'), 'RI-02', `the native context menu is suppressed on the canvas for every real right-click (${ctx.length} contextmenu events, all prevented)`, ctx);

  // RI-03 / RI-04 stationary physical middle click: Pending Fell added, then removed.
  const m1 = await cap('RI-03-middle-stationary', (p) => xClick(p.x, p.y, 'middle'));
  const m2 = await cap('RI-04-middle-stationary-again', (p) => xClick(p.x, p.y, 'middle'));
  const midDown = [...m1.log, ...m2.log].filter((e) => e.type === 'mousedown' && e.button === 1 && e.ph === 'bub');
  check(m1.before.status === 'Living' && m1.after.status === 'PendingFell' && m2.after.status === 'Living' && m1.quickMark.lastOutcome === 'dispatched' &&
    m2.quickMark.lastOutcome === 'dispatched' && !m1.after.approved && !m2.after.approved && m1.after.year === m1.before.year && !m1.after.crop,
  'RI-03', `physical middle-click (X button 2) on selected ${T.label} adds then removes Pending Fell (${m1.before.status} -> ${m1.after.status} -> ${m2.after.status}); never approved, year ${m1.before.year} unchanged`,
  { m1: m1.quickMark, m2: m2.quickMark });
  check(midDown.length >= 2 && midDown.every((e) => e.prevented && e.target === 'canvas'), 'RI-04', `middle-button autoscroll default is suppressed on the canvas (${midDown.length} middle mousedowns, all prevented)`, midDown);

  // RI-05 jittered (6-9 px) right and middle clicks still toggle (the base build read every one of these as a drag).
  const j1 = await cap('RI-05a-right-jitter-8px', (p) => xClick(p.x, p.y, 'right', { holdMs: 140, path: [[3, 1], [6, 3], [7, 4], [6, 4]] }));
  const j2 = await cap('RI-05b-right-jitter-7px', (p) => xClick(p.x, p.y, 'right', { holdMs: 140, path: [[-2, 3], [-5, 6], [-4, 6]] }));
  const j3 = await cap('RI-05c-middle-jitter-7px', (p) => xClick(p.x, p.y, 'middle', { holdMs: 140, path: [[2, 2], [5, 4], [6, 4]] }));
  const j4 = await cap('RI-05d-middle-jitter-9px-wheel', async (p) => {
    await xMove(p.x, p.y); await sleep(120); await xDown('middle'); await sleep(30);
    xdo('mousemove', sx(p.x + 4), sy(p.y + 3)); await sleep(30); xdo('click', 5); await sleep(30);
    xdo('mousemove', sx(p.x + 7), sy(p.y + 5)); await sleep(40); await xUp('middle'); await sleep(350);
  });
  check(j1.after.crop && !j2.after.crop && j3.after.status === 'PendingFell' && j4.after.status === 'Living' &&
    [j1, j2, j3, j4].every((q) => q.quickMark.lastOutcome === 'dispatched' && q.quickMark.lastTravelPx > 5 && q.quickMark.lastTravelPx <= 10),
  'RI-05', `right / middle clicks with real 6-9 px drift (one with a wheel notch during the middle press) still toggle: travel ${[j1, j2, j3, j4].map((q) => q.quickMark.lastTravelPx).join(', ')} px, picked at ${[j1, j2, j3, j4].map((q) => q.quickMark.pickedAt).join(', ')}`,
  [j1, j2, j3, j4].map((q) => ({ q: q.quickMark, crop: q.after.crop, status: q.after.status })));
  const wheelEv = j4.log.filter((e) => e.type === 'wheel' && e.ph === 'bub');
  // One wheel notch would zoom by 5 %; the press's own 5 px vertical drift dollies by about 0.25 %, which is allowed.
  const zoomChange = Math.abs(j4.geomAfter.zoom - j4.geomBefore.zoom) / j4.geomBefore.zoom;
  check(wheelEv.length >= 1 && wheelEv.every((e) => e.prevented) && zoomChange < 0.01 && j4.geomAfter.scrolled.length === 0 && j4.geomAfter.scrollY === 0,
    'RI-05w', `a wheel notch during a middle press is swallowed on the canvas (${wheelEv.length} wheel event(s), all prevented): no wheel zoom (${j4.geomBefore.zoom} -> ${j4.geomAfter.zoom}, drift dolly ${(zoomChange * 100).toFixed(2)} %), no page scroll`, { wheelEv, zoomChange });

  // RI-06 real drags of 20 px or more pan / dolly and never toggle.
  let c0 = null;
  const d1 = await cap('RI-06a-right-drag-24px', async (p) => { c0 = await cam(); await xDrag(p.x, p.y, p.x + 20, p.y + 13, 'right'); });
  const c1 = await cam();
  let c2 = null;
  const d2 = await cap('RI-06b-middle-drag-22px', async (p) => { c2 = await cam(); await xDrag(p.x, p.y, p.x + 4, p.y + 22, 'middle'); });
  const c3 = await cam();
  check(d1.quickMark.lastOutcome === 'drag' && d2.quickMark.lastOutcome === 'drag' && d1.after.crop === d1.before.crop && d2.after.status === d2.before.status &&
    d1.after.planRev === d1.before.planRev && d2.after.planRev === d2.before.planRev && JSON.stringify(c1.target) !== JSON.stringify(c0.target) && c3.zoom !== c2.zoom && d1.quickMark.dispatched === d2.quickMark.dispatched,
  'RI-06', `real right-drag (${d1.quickMark.lastTravelPx} px) pans (target ${JSON.stringify(c0.target)} -> ${JSON.stringify(c1.target)}) and real middle-drag (${d2.quickMark.lastTravelPx} px) dollies (zoom ${c2.zoom} -> ${c3.zoom}); neither toggles`,
  { d1: d1.quickMark, d2: d2.quickMark, c0, c1, c2, c3 });

  // RI-07 engine refusals stay visible: Crop on, then middle-click -> "Not sent: Fell" (CropTreeRetained); status unchanged.
  await cap('RI-07a-right-crop-on', (p) => xClick(p.x, p.y, 'right'));
  const rf = await cap('RI-07b-middle-on-crop', (p) => xClick(p.x, p.y, 'middle'));
  await cap('RI-07c-right-crop-off', (p) => xClick(p.x, p.y, 'right'));
  check(rf.before.crop && rf.after.crop && rf.after.status === 'Living' && rf.quickMark.lastOutcome === 'dispatched' && /Not sent: Fell/.test(rf.after.alert),
    'RI-07', `middle-click on a Crop Tree is visibly refused ("${rf.after.alert.slice(0, 120)}"), status stays ${rf.after.status}`, { q: rf.quickMark, alert: rf.after.alert });
  // RI-11 right-click on a Pending Fell tree: the engine refuses the Crop designation and says so.
  await cap('RI-11a-middle-pending-on', (p) => xClick(p.x, p.y, 'middle'));
  const rp = await cap('RI-11b-right-on-pending', (p) => xClick(p.x, p.y, 'right'));
  const rpOff = await cap('RI-11c-middle-pending-off', (p) => xClick(p.x, p.y, 'middle'));
  check(rp.before.status === 'PendingFell' && rp.after.status === 'PendingFell' && !rp.after.crop && rp.quickMark.lastOutcome === 'dispatched' && rp.after.alert.length > 0 && rpOff.after.status === 'Living',
    'RI-11', `right-click on a Pending Fell tree is visibly refused by the engine ("${rp.after.alert.slice(0, 120)}"); no Crop; middle-click then removes the Pending Fell`, { q: rp.quickMark, alert: rp.after.alert });

  // RI-08 owner decision 2026-12-03: with T selected, real right / middle clicks ANYWHERE on the canvas act on T, wherever
  // the pointer is: over another tree S and over bare ground. S and the selection never change.
  await fresh(cdp, T);
  let S = null;
  for (const id of T.others) { const q = await pointFor(cdp, T.areaId, id); if (q && q.robust) { S = { id, p: q }; break; } }
  if (!S) throw new Error('no robust click point on any other tree');
  const G = await evaluate(cdp, `(async () => { const d = ${DIAG}; const canvas = ${CANVAS}; const rect = canvas.getBoundingClientRect();
    const ground = (x, y) => { const h = d.hitTestClientPoint(x, y); return h && h.hitKind === 'ground'; };
    for (let gy = 0.15; gy <= 0.9; gy += 0.05) for (let gx = 0.1; gx <= 0.9; gx += 0.04) {
      const x = Math.round(rect.left + rect.width * gx), y = Math.round(rect.top + rect.height * gy);
      if (document.elementFromPoint(x, y) !== canvas || !ground(x, y)) continue;
      if ([[9, 0], [-9, 0], [0, 9], [0, -9]].every(([ox, oy]) => ground(x + ox, y + oy))) return { x, y };
    }
    return null; })()`);
  if (!G) throw new Error('no robust bare-ground click point');
  console.log(`INFO RI-08 other tree ${S.id} at ${S.p.x},${S.p.y}; bare ground at ${G.x},${G.y}`);
  await dismissAlert(cdp);
  const sBefore = await treeFacts(cdp, T.areaId, S.id);
  const awayFn = (pt, button) => async () => { await frameOn(cdp, T.areaId, T.treeId, 2.0); await xClick(pt.x, pt.y, button); };
  const a1 = await capture(cdp, 'RI-08a-right-over-other-tree', awayFn(S.p, 'right'), T.areaId, T.treeId);
  const a2 = await capture(cdp, 'RI-08b-right-over-ground', awayFn(G, 'right'), T.areaId, T.treeId);
  const a3 = await capture(cdp, 'RI-08c-middle-over-other-tree', awayFn(S.p, 'middle'), T.areaId, T.treeId);
  const a4 = await capture(cdp, 'RI-08d-middle-over-ground', awayFn(G, 'middle'), T.areaId, T.treeId);
  const sAfter = await treeFacts(cdp, T.areaId, S.id);
  const away = [a1, a2, a3, a4];
  check(!a1.before.crop && a1.after.crop && !a2.after.crop && a3.after.status === 'PendingFell' && a4.after.status === 'Living' &&
    away.every((q) => q.quickMark.lastOutcome === 'dispatched' && q.quickMark.lastRequest && q.quickMark.lastRequest.treeId === T.treeId && q.after.selected === T.treeId) &&
    !a3.after.approved && a4.after.pendingCount === a1.before.pendingCount &&
    sAfter.crop === sBefore.crop && sAfter.status === sBefore.status, 'RI-08',
    `with ${T.label} selected, real right / middle clicks away from it act on ${T.label}: over tree ${S.id} Crop on, over bare ground Crop off, over ${S.id} Pending Fell added, over ground removed; ${S.id} and the selection unchanged`,
    { a: away.map((q) => ({ q: q.quickMark, crop: q.after.crop, status: q.after.status })), sBefore, sAfter });

  // RI-09 reversed chord (left down, right down, left up, right up) leaves the pointer cursor over the tree, not grab.
  let settle = null;
  const ch = await cap('RI-09-chord-reversed', async (p) => {
    await xMove(p.x, p.y); await sleep(400);
    await xDown('left'); await sleep(40); await xDown('right'); await sleep(40); await xUp('left'); await sleep(40); await xUp('right');
    // X input reaches headed SwiftShader pages with some lag: wait for the final pointerup to be delivered, then give the
    // cursor up to 3 s to settle (it is refreshed on the next animation frame). The base build stays on grab indefinitely.
    const t0 = Date.now();
    await waitFor(cdp, '(() => window.__qmLog.some((e) => e.type === "pointerup" && e.buttons === 0))()', 'chord pointerup delivered', 5000).catch(() => {});
    const tUp = Date.now();
    let c = null;
    while (Date.now() - tUp < 3000) { c = await diag(cdp, 'd.cursor'); if (c && c.computed === 'pointer') break; await sleep(50); }
    settle = { pointerupAfterMs: tUp - t0, cursorAfterPointerupMs: Date.now() - tUp, cursor: c };
  });
  check(settle && settle.cursor && settle.cursor.onTree && settle.cursor.computed === 'pointer' && settle.cursor.heldButton === null && ch.after.crop === ch.before.crop && ch.after.planRev === ch.before.planRev &&
    ch.quickMark.dispatched === ch.quickMarkBefore.dispatched,
    'RI-09', `after a reversed-release chord the cursor over the tree returns to "${settle && settle.cursor && settle.cursor.computed}" (not stuck on grab; ${settle && settle.cursorAfterPointerupMs} ms after the pointerup), no button held, nothing toggled`, { settle, q: ch.quickMark });

  // RI-10 no pointercancel interrupted any real click.
  const cancels = Object.entries(report.sequences).flatMap(([k, q]) => q.log.filter((e) => e.type === 'pointercancel').map((e) => ({ k, e })));
  check(cancels.length === 0, 'RI-10', `no pointercancel during any real-input sequence (${cancels.length})`, cancels);
}

// Firefox (the Linux Mint default browser) over WebDriver BiDi for setup / readback only; input still comes from xdotool.
async function launchFirefox() {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-qm-ff-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  writeFileSync(join(profile, 'user.js'), [
    ['browser.shell.checkDefaultBrowser', false], ['browser.aboutwelcome.enabled', false], ['datareporting.policy.dataSubmissionEnabled', false],
    ['toolkit.telemetry.reportingpolicy.firstRun', false], ['browser.startup.homepage_override.mstone', '"ignore"'], ['browser.tabs.warnOnClose', false],
    ['webgl.force-enabled', true], ['remote.active-protocols', 1], ['browser.sessionstore.resume_from_crash', false],
  ].map(([k, v]) => `user_pref("${k}", ${v});`).join('\n') + '\n');
  const child = spawn(FIREFOX, ['--no-remote', '--new-instance', '--profile', profile, '--remote-debugging-port', String(port), '--kiosk', 'about:blank'],
    { stdio: 'ignore', detached: true, env: { ...process.env, DISPLAY: display, MOZ_ENABLE_WAYLAND: '0' } });
  let cdp = null;
  for (let i = 0; i < 300 && !cdp; i++) { await sleep(100); try { cdp = await BidiAsCdp.connect(port); } catch { /* retry */ } }
  if (!cdp) { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* ignore */ } throw new Error('Firefox exposed no BiDi endpoint on ' + display); }
  // With no window manager Firefox's kiosk window opens at 1280x972; size it to the screen.
  await sleep(500);
  for (const w of xdo('search', '--onlyvisible', '--class', 'firefox').trim().split('\n').filter(Boolean)) { try { xdo('windowmove', w, 0, 0); xdo('windowsize', w, vpW, vpH); } catch { /* ignore */ } }
  await sleep(800);
  console.log('INFO firefox BiDi port ' + port);
  return {
    cdp,
    async close() {
      try { await Promise.race([cdp.send('Browser.close'), sleep(2000)]); } catch { /* ignore */ }
      cdp.close(); await sleep(400);
      try { process.kill(-child.pid, 'SIGKILL'); } catch { /* ignore */ }
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
    },
  };
}

const browser = browserKind === 'firefox' ? await launchFirefox() : await launchHeaded();
try {
  const T = await setup(browser.cdp);
  if (phase === 'verify') await verify(browser.cdp, T);
  else if (phase === 'chord') await chordProbe(browser.cdp, T);
  else await diagnose(browser.cdp, T);
} catch (err) {
  console.log(`FAIL [real-x11 ${browserKind}] RI-XX ` + (err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err));
  failures += 1;
} finally {
  await browser.close();
}
try { mkdirSync(outDir, { recursive: true }); writeFileSync(join(outDir, `real-input-${browserKind}-${phase}.json`), JSON.stringify(report, null, 1)); } catch { /* ignore */ }
if (phase === 'verify') console.log(`REAL-INPUT SUMMARY: ${passes} passed, ${failures} failed`);
else console.log(`REAL-INPUT DIAGNOSE done (${failures} errors)`);
process.exit(failures === 0 ? 0 : 1);
