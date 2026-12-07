// CCF Multi-2D — Angled 2.5D Stand View (Three.js) First Playable Slice verifier over real Windows Edge CDP.
// Proves: lazy-load, Scenario 1 loop on 0.16 ha / 2-rack Sitka plot, orbit/pan/zoom/rack focus, raycast picking,
// flat + CCF_TEST_SYNTHETIC_SLOPE ground-pick accuracy, WebGL2 fallback, WebGL disposal across switches,
// 0.64 ha / ~1,344-tree telemetry, and (asset pass v2, Phase E) a real mixed Sitka spruce + Sessile oak + European beech
// stand with distinct per-species geometry/materials, species-correct picking, deadwood, year-advance leak checks,
// fallback species, and 4 real 1920x1080 PNG screenshots (--save-screenshots 1). The 3 first-slice screenshots are
// still available with --save-legacy-screenshots 1. --only-mixed 1 runs Phase E alone (development use only).
// Scots pine (task mrk-multi-2d-scots-pine-25d-v1): on the Scots pine + Sitka preset the driver waits until the pine
// asset group is ready and asserts the supplied-asset pine path before E10-E14 (asset path, picking, per-LOD visuals and
// frame time, orbit + view-toggle leak checks with pine present); E08 fails if pine is hidden or procedural. Visible
// supplied pine batches, zero drawn procedural pine crowns, the asset render path and decoded pine textures are HARD
// preconditions (first mount and every remount): if one fails, the pine phase stops and no further pine evidence is taken.
// Workshop packs (task view25d-deadwood-regen-v1, Phase W): on a custom woodland with real Felled stems, planted saplings,
// a shelter and the Undergrowth overlay, the deadwood / regen packs must reach 'ready' with all 12 textures decoded and the
// drawn workshop counts must equal the engine records (W01-W06). Repair R1 adds: fresh-felling brash only (W02, engine
// deathYear vs ecological year), real drawn sapling batches inside the translucent active shelter (W03), no brash after the
// fellings become historical (W07), and stage-5 logs omitted in a real-browser synthetic frame (W08).
// --only-workshop 1 runs Phase W alone.
// Playtest fixes (view25d-playtest-fixes-20261205), Phase P: P01-P07 check the realistic Sitka / oak / beech, the earthy central
// rack (never gravel) with brash, the outside-only gravel access road through a 4.5-5.5 m hedge entrance in line with the rack,
// and the ranked competitor badges 1-5 (engine order, panel tick sync, cleared on deselect); with --save-screenshots 1 it saves
// screenshots/{a,b,c,d}-*.png. --only-playtest 1 runs Phase P alone. P08 (review round 1) clicks a competitor in the 2.5D view with
// the reference active (toggle, reference unchanged) and checks an ordinary reference shows no badges.
// Phase F (--perf-only 1): pan / orbit frame time on the 0.64 ha and mixed stands; VIEW25D_ANGLE=gl uses the host GPU.
// Opening introduction + blank start: every page load opens the Three-Page Opening Introduction and a fresh server loads no
// woodland. wait2DReady() closes the intro through its real Next / Next / Begin buttons (tests/shared/intro-opening.mjs)
// and, on a blank start, starts the built-in MA-1 stand through the real New woodland dialog (MA-1 has no recipe, so it is
// never resumed after a reload; recipe / preset woodlands made with woodland/new are).
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland, startMenuState } from '../shared/start-menu.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};

const flatUrl = opt('url');
const slopeUrl = opt('slope-url');
const outDir = opt('out', '.');
const vpArg = opt('viewport', '1920x1080');
const saveShots = opt('save-screenshots', '0') === '1';
const saveLegacyShots = opt('save-legacy-screenshots', '0') === '1';
const onlyMixed = opt('only-mixed', '0') === '1';
const onlyWorkshop = opt('only-workshop', '0') === '1';
// --only-playtest 1 runs Phase P (playtest fixes) alone (development use only).
const onlyPlaytest = opt('only-playtest', '0') === '1';
// --perf-only 1 runs only the pan / orbit frame-time pass (Phase F; uses only page hooks that base and head share).
const perfOnly = opt('perf-only', '0') === '1';
const [vpW, vpH] = vpArg.split('x').map(Number);
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

if (!flatUrl || !slopeUrl || !Number.isFinite(vpW) || !Number.isFinite(vpH)) {
  console.error('Usage: node drive-view25d-slice.mjs --url <flatUrl> --slope-url <slopeUrl> --out <dir> --viewport <WxH> [--save-screenshots 1]');
  process.exit(2);
}

let failures = 0;
const vpTag = `[${vpW}x${vpH}]`;
const log = (msg) => console.log(msg);
function check(ok, title) {
  log(`${ok ? 'PASS' : 'FAIL'} ${vpTag} ${title}`);
  if (!ok) failures += 1;
}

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
  close() {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function launchEdge(w, h) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-view25d-edge-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, [
    '--headless=new',
    '--use-gl=angle',
    // Default: deterministic software SwiftShader. VIEW25D_ANGLE=gl (or another ANGLE backend) uses the host GPU instead,
    // for the hardware frame-time pass (review round 1, B4).
    '--use-angle=' + (process.env.VIEW25D_ANGLE || 'swiftshader'),
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${w},${h}`,
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    'about:blank',
  ], { stdio: 'ignore', detached: false });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* retry */ }
  }
  if (!target) {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    throw new Error('Edge did not expose a CDP page target');
  }
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), child, profile };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evaluate(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) {
    throw new Error('page error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  }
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

async function clickEl(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 15000);
  if (selector === '#view-mode-25d') await ensureView25dButtonReachable(cdp);
  await evaluate(cdp, `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await sleep(60);
  const pt = await evaluate(cdp, `(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, ok: r.width > 0 && r.height > 0 };
  })()`);
  if (!pt || !pt.ok) throw new Error('cannot click ' + selector);
  await clickPoint(cdp, pt.x, pt.y);
}

// UI Redesign Slice 2: the Starting Menu (#start-menu) covers the workspace after every page load (and from Menu). A real
// mouse click on the 2.5D view button would land on the menu and the view would never switch, so before that click the
// menu is closed the way a player does ("Back to the woodland"), and the button must be the topmost element at its centre:
// a future overlay regression then fails here with a clear message instead of a 2.5D mount timeout.
async function ensureView25dButtonReachable(cdp) {
  if ((await startMenuState(cdp)).open) await closeStartMenuToWoodland(cdp);
  await evaluate(cdp, "document.getElementById('view-mode-25d')?.scrollIntoView({ block: 'center', inline: 'nearest' })");
  await sleep(60);
  const hit = await evaluate(cdp, `(() => {
    const b = document.getElementById('view-mode-25d');
    if (!b) return { ok: false, what: 'missing' };
    const r = b.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const name = (e) => e ? e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '') : 'null';
    const cover = top && top.closest('[id]');
    return { ok: Boolean(top && b.contains(top)), what: name(top) + (cover && cover !== top ? ' in #' + cover.id : '') };
  })()`);
  if (!hit.ok) throw new Error('#view-mode-25d is not the topmost element at its centre (covered by ' + hit.what + ')');
}

async function clickPoint(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
  await sleep(220);
}

async function dragPoints(cdp, x0, y0, x1, y1, button = 'left', steps = 8) {
  const buttons = button === 'right' ? 2 : 1;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button, buttons, clickCount: 1, pointerType: 'mouse' });
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = y0 + ((y1 - y0) * i) / steps;
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button, buttons, pointerType: 'mouse' });
    await sleep(25);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button, buttons: 0, clickCount: 1, pointerType: 'mouse' });
  await sleep(200);
}

async function wheelAt(cdp, x, y, deltaY) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY, pointerType: 'mouse' });
  await sleep(200);
}

async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => {
    const r = await fetch(${JSON.stringify(path)}, ${body === undefined
      ? `{ method: 'GET', cache: 'no-store' }`
      : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text();
    let p = null; try { p = JSON.parse(raw); } catch {}
    return { status: r.status, payload: p };
  })()`);
}

const STORE = "(await import(new URL('multi/store.js', location.href).href))";
// The inspector heading (#insp-id) shows the store's short title ("Rack 1 · Tree 1"), not the raw engine ID, since the UI
// redesign. These map it back: the expression is true when the heading is the given tree's title, and inspTreeId() returns
// the selected engine ID when the heading shows that tree's title (otherwise the raw heading text).
const inspShows = (treeId) => `(async () => document.getElementById('insp-id')?.textContent === (${STORE}).treeTitle(${JSON.stringify(treeId)}))()`;
const INSP_TREE_ID_EXPR = `(async () => { const st = ${STORE}; const t = document.getElementById('insp-id')?.textContent || ''; const sel = st.selectedId();
  return sel && st.treeTitle(sel) === t ? sel : t; })()`;
const inspTreeId = (cdp) => evaluate(cdp, INSP_TREE_ID_EXPR);
const ADAPTER = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href))";
const GEOMETRY = "(await import(new URL('multi/map/view25d/geometry.js', location.href).href))";

function makeAuditor(cdp) {
  const bad = [], consoleIssues = [], csp = [], view25dReqs = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') {
        consoleIssues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      }
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') {
        consoleIssues.push(JSON.stringify(e.params.args).slice(0, 300));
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
        if (!u.startsWith('data:') && /\/multi\/map\/view25d\/|three(?:\.core|\.module)?\.min\.js|OrbitControls\.js/i.test(u)) {
          view25dReqs.push(st + ' ' + u.replace(/^.*\/multi\//, 'multi/'));
        }
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) {
        bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
      }
      if (e.method === 'Network.requestWillBeSent') {
        const u = e.params.request?.url || '';
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL-REQ ' + u);
      }
    }
    cdp.events.length = 0;
  };
  return { collect, bad, consoleIssues, csp, view25dReqs };
}

// Harness evidence for the opening introduction and blank-start handling (reported as H01 / H02).
const harness = { introDismissals: 0, introLabels: [], introClicks: [], blankStartBootstraps: [] };

// Blank start: a fresh page draws no woodland until the player chooses one (New / Load). A recipe woodland (custom / preset)
// is resumed on reload, but the built-in MA-1 stand is not, so the driver starts it the way a player does: New -> the
// built-in MA-1 choice -> Start woodland (confirming the discard prompt if one appears). Real clicks only, no reload.
async function startStandardWoodlandViaNewDialog(cdp, label) {
  await clickEl(cdp, '#woodland-open');
  await waitFor(cdp, "document.getElementById('woodland-dialog')?.open === true && document.querySelector('input[name=\"woodland-choice\"][value=\"ma-1\"]')",
    label + ': New woodland dialog with the MA-1 choice', 20000);
  const radioId = await evaluate(cdp, "document.querySelector('input[name=\"woodland-choice\"][value=\"ma-1\"]').id");
  await clickEl(cdp, `label[for="${radioId}"]`);
  await waitFor(cdp, `document.getElementById(${JSON.stringify(radioId)}).checked && !document.getElementById('woodland-create').disabled`, label + ': MA-1 selected');
  if (await evaluate(cdp, "Boolean(document.getElementById('woodland-economy')?.checked)")) await clickEl(cdp, '#woodland-economy');
  await clickEl(cdp, '#woodland-create');
  const deadline = Date.now() + 40000;
  for (;;) {
    const st = await evaluate(cdp, `({ open: document.getElementById('woodland-dialog')?.open === true,
      confirm: !document.getElementById('woodland-confirm-box')?.hidden,
      blank: document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true',
      crowns: document.querySelectorAll('#crowns use').length, busy: document.documentElement.classList.contains('busy') })`);
    if (st.confirm && st.open) await clickEl(cdp, '#woodland-confirm-discard');
    else if (!st.open && !st.blank && st.crowns > 0 && !st.busy) break;
    if (Date.now() > deadline) throw new Error(label + ': New -> MA-1 did not draw a woodland ' + JSON.stringify(st));
    await sleep(150);
  }
}

async function wait2DReady(cdp, label) {
  // Three-Page Opening Introduction: opened by every page load; closed here through its real buttons (no page internals).
  const intro = await dismissIntroOpening(cdp);
  if (intro.shown) {
    harness.introDismissals += 1;
    harness.introLabels.push(label);
    harness.introClicks.push(intro.clicks);
  }
  await waitFor(cdp, "(document.querySelectorAll('#crowns use').length > 0 || document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true') && !document.documentElement.classList.contains('busy')",
    label + ' (woodland or blank start)', 40000);
  const blank = await evaluate(cdp, "document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true' && document.querySelectorAll('#crowns use').length === 0");
  if (blank) {
    // The New Woodland tile lives on the Starting Menu; reopen the menu through its real Menu button if it is closed.
    if (!(await startMenuState(cdp)).open) await clickEl(cdp, '#menu-open');
    await startStandardWoodlandViaNewDialog(cdp, label);
    harness.blankStartBootstraps.push(label);
  }
  await waitFor(cdp, "document.getElementById('crowns') && document.querySelectorAll('#crowns use').length > 0 && !document.documentElement.classList.contains('busy')", label, 40000);
  // Slice 2 Starting Menu: shown after the introduction's Begin over an open woodland (and normally closed by itself after a
  // New woodland). Close it through "Back to the woodland" so the workspace behind it takes the driver's clicks.
  if ((await startMenuState(cdp)).open) await closeStartMenuToWoodland(cdp);
}

async function wait25DReady(cdp, label) {
  await waitFor(cdp, "Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && document.getElementById('view-mode-25d')?.getAttribute('aria-pressed') === 'true'", label, 20000);
  await sleep(300);
}

async function saveScreenshot(cdp, filename) {
  await sleep(300);
  const res = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const buf = Buffer.from(res.data, 'base64');
  const fullPath = join(outDir, filename);
  writeFileSync(fullPath, buf);
  const size = statSync(fullPath).size;
  log(`SHOT ${filename} (${size} bytes)`);
  return { path: fullPath, size };
}

async function createPlot(cdp, targetUrl, body, label) {
  const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const fence = { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision };
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { ...body, economyEnabled: false, fence, confirmDiscardUnsaved: true });
  if (made.status !== 200) throw new Error(label + ' woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 300));
  await cdp.send('Page.navigate', { url: targetUrl });
  await sleep(300);
  await wait2DReady(cdp, label);
}

const telemetry = { viewport: `${vpW}x${vpH}` };

// ---- Phase E helpers (asset pass v2) ----
// Like createPlot, but also fails on an HTTP-200 refusal so a refused recipe can never silently leave the old stand.
async function createPlotStrict(cdp, targetUrl, body, label) {
  const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const fence = { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision };
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { ...body, economyEnabled: false, fence, confirmDiscardUnsaved: true });
  const refusal = made.payload && (made.payload.refusal || made.payload.notice);
  if (made.status !== 200 || (refusal && refusal.code)) {
    throw new Error(label + ' woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 400));
  }
  await cdp.send('Page.navigate', { url: targetUrl });
  await sleep(300);
  await wait2DReady(cdp, label);
}

const median =(arr) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// Finds a living tree of one species in the focused rack whose projected crown raycasts back to itself.
async function findPickableTree(cdp, speciesId) {
  return evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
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
        const hit = d.hitTestClientPoint(p.clientX, p.clientY);
        if (hit && hit.hitKind === 'tree' && hit.treeId === tr.treeId) {
          return { areaId: area.areaId, treeId: tr.treeId, species: st.speciesLabel(${JSON.stringify(speciesId)}), clientX: p.clientX, clientY: p.clientY };
        }
      }
    }
    return null;
  })()`);
}

async function clearTreeSelection(cdp) {
  for (let i = 0; i < 4; i++) {
    const sel = await evaluate(cdp, `(async () => (${STORE}).selectedId())()`);
    if (sel === null) return true;
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(250);
  }
  return (await evaluate(cdp, `(async () => (${STORE}).selectedId())()`)) === null;
}

// ---- Scots pine supplied-asset helpers (repair of review finding 3; hardened in repair 2) ----
// wait25DReady only proves the canvas mounted; textures decode afterwards and Scots pine stays hidden until its own
// readiness group is ready. waitPineAssetsReady waits until every asset group has settled AND the current build reflects
// it (readyAfterMountMs is set only after the readiness rebuilds), then enforces the HARD pine preconditions below and
// throws if any fails, so no pine evidence (clicks, screenshots, timings, memory samples) is ever collected against a
// hidden, procedural or invisible pine. It is used for the first pine mount and again after every remount.
async function waitPineAssetsReady(cdp, label, timeoutMs = 30000) {
  await waitFor(cdp, `(async () => {
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    // Settled = pine no longer pending AND (the settle rebuild ran, or pine failed so there is nothing to wait for).
    return Boolean(d && d.assets && d.assets.pine && d.assets.pine.state !== 'pending' &&
      (d.assets.readyAfterMountMs !== null || d.assets.pine.state !== 'ready'));
  })()`, label + ' (asset groups settled)', timeoutMs);
  await sleep(300);
  const st = await pineAssetState(cdp);
  const problems = pineGateProblems(st);
  if (problems.length > 0) {
    throw new Error(label + ': Scots pine supplied-asset precondition failed [' + problems.join('; ') + ']: ' + JSON.stringify(st));
  }
  return st;
}

// The hard preconditions for any pine evidence: pine group ready with all textures decoded, the pine species drawn on the
// asset path with the asset crown/trunk builders, every standing pine on the asset path, visible supplied pine batches,
// and ZERO drawn procedural pine crown meshes. Returns the list of violations (empty = OK).
function pineGateProblems(st) {
  if (!st) return ['no 2.5D diagnostics'];
  const out = [];
  if (st.state !== 'ready') out.push('pine asset state ' + st.state + (st.error ? ' (' + st.error + ')' : ''));
  if (!st.texturesDecoded) out.push('pine textures not all decoded');
  if (!st.species) out.push('no scots-pine species in the build');
  else {
    if (st.species.renderPath !== 'asset') out.push('renderPath ' + st.species.renderPath);
    if (st.species.crownBuilder !== 'asset:scots-pine:Crown') out.push('crownBuilder ' + st.species.crownBuilder);
    if (st.species.trunkBuilder !== 'asset:scots-pine:Trunk') out.push('trunkBuilder ' + st.species.trunkBuilder);
  }
  if (!(st.standing > 0)) out.push('no standing pines');
  if (!st.layer || st.layer.trees !== st.standing) out.push('asset-layer pines ' + (st.layer ? st.layer.trees : 0) + ' != standing ' + st.standing);
  if (!st.layer || !(st.layer.drawnBatches > 0)) out.push('no visible asset-tree:scots-pine batches');
  if (st.proceduralPineCrownMeshes !== 0) out.push(st.proceduralPineCrownMeshes + ' drawn procedural pine crown mesh(es)');
  return out;
}

// Read-only pine render state from the live adapter: asset group state, the pine species summary, and the per-species
// asset layer stats (visible drawn batches, bark pick batches, trees on the asset path). proceduralPineCrownMeshes counts
// drawn procedural pine crown batches (the scene catalog marks the invisible pick proxies with role 'pick-proxy').
async function pineAssetState(cdp) {
  return evaluate(cdp, `(async () => {
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    if (!d || !d.assets) return null;
    const species = (d.species || []).find((s) => s.speciesId === 'scots-pine') || null;
    const lod = d.assets.lod;
    return {
      state: d.assets.pine ? d.assets.pine.state : null,
      error: d.assets.pine ? d.assets.pine.error : null,
      texturesDecoded: d.assets.pine && d.assets.pine.textures ? d.assets.pine.textures.every((t) => t.decoded) : false,
      coreReady: d.assets.ready,
      species,
      standing: d.counts && d.counts.bySpecies ? d.counts.bySpecies['scots-pine'] || 0 : 0,
      layer: lod && lod.bySpecies ? lod.bySpecies['scots-pine'] || null : null,
      lodCounts: lod ? lod.lodCounts : null,
      pineAssetMeshes: (d.meshes || []).filter((m) => m.name.startsWith('asset-tree:scots-pine:')).length,
      proceduralPineCrownMeshes: (d.meshes || []).filter((m) => m.name.startsWith('crown:pine') && m.role !== 'pick-proxy').length,
      webglErrors: d.webglErrors,
      memory: d.memory,
    };
  })()`);
}

// Scots pine phase (E10-E14) on the Scots pine + Sitka preset: asset path, picking, visuals, frame time and leak checks,
// all with verified supplied-asset pine present. Any failed precondition (including E10) THROWS: the caller records the
// abort as a failure and E11-E14 are not run, so no invalid pine evidence is collected.
async function runPinePhase(cdp, presetId) {
  const pre = await waitPineAssetsReady(cdp, presetId + ' pine assets');
  telemetry.scotsPine = { presetId, initial: pre };
  const e10 = pineGateProblems(pre);
  if (pre.webglErrors !== 0) e10.push(pre.webglErrors + ' WebGL errors');
  if (!(pre.pineAssetMeshes > 0)) e10.push('no asset-tree:scots-pine meshes in the scene catalog');
  if (pre.species && pre.standing >= 12 && (pre.species.assetVariantsUsed || []).length !== 3) e10.push('art variants ' + JSON.stringify(pre.species.assetVariantsUsed));
  check(e10.length === 0,
    `E10 Scots pine draws from the supplied Pass 3 assets (renderPath=${pre.species && pre.species.renderPath}, crown=${pre.species && pre.species.crownBuilder}, ` +
    `trunk=${pre.species && pre.species.trunkBuilder}, ${pre.layer ? pre.layer.trees : 0}/${pre.standing} standing pines on the asset path, ` +
    `${pre.layer ? pre.layer.drawnBatches : 0} visible asset-tree:scots-pine batches, variants=${JSON.stringify(pre.species && pre.species.assetVariantsUsed)}, ` +
    `procedural pine crown batches=${pre.proceduralPineCrownMeshes}, textures decoded=${pre.texturesDecoded})${e10.length ? ' problems: ' + e10.join('; ') : ''}`);
  if (e10.length > 0) throw new Error('E10 failed; E11-E14 not run: ' + e10.join('; '));

  // Picking: opaque pine bark batches are in the pick list, and a real click on a pine crown selects that pine.
  await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
  await sleep(250);
  const target = await findPickableTree(cdp, 'scots-pine');
  let pinePick = { ok: false, why: 'no unoccluded pine crown' };
  if (target) {
    await clickPoint(cdp, target.clientX, target.clientY);
    await waitFor(cdp, inspShows(target.treeId), 'inspector shows Scots pine', 15000).catch(() => false);
    const role = await evaluate(cdp, "document.getElementById('insp-role')?.textContent || ''");
    const id = await inspTreeId(cdp);
    pinePick = { treeId: target.treeId, id, role, ok: id === target.treeId && role.includes(target.species) };
  }
  const pickBatches = pre.layer ? pre.layer.pickBatches : 0;
  check(pinePick.ok && pickBatches > 0,
    `E11 real 3D click on a supplied-asset pine crown selects it in the inspector (${JSON.stringify(pinePick)}); ${pickBatches} opaque pine bark batches in the pick list`);
  await clearTreeSelection(cdp);

  // Visual + frame time per LOD with pine framed (SwiftShader timings are telemetry only; the gate is LOD-ordered
  // triangles and zero WebGL errors). Screenshots are kept for the owner's visual review.
  const focus = target || (await findPickableTree(cdp, 'scots-pine'));
  // World point to frame / orbit: the picked pine's mid-crown, else the centre of the focused rack's living pines.
  const focusPt = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const areaId = ${JSON.stringify(focus ? focus.areaId : null)} || st.state.areaId;
    const a = st.state.view.areas.find((x) => x.areaId === areaId) || st.areaView(areaId);
    const pines = a.trees.filter((x) => x.isLiving && st.speciesOf(x.treeId) === 'scots-pine');
    const t = pines.find((x) => x.treeId === ${JSON.stringify(focus ? focus.treeId : null)});
    if (t) return { x: t.xm, y: (t.elevationM || 0) + t.heightM * 0.6, z: t.zm };
    const n = Math.max(1, pines.length);
    return { x: pines.reduce((s, x) => s + x.xm, 0) / n, y: 8, z: pines.reduce((s, x) => s + x.zm, 0) / n };
  })()`);
  const perLod = [];
  for (const lod of [0, 1, 2]) {
    await frameWorldPoint(cdp, focusPt.x, focusPt.y, focusPt.z, { zoom: 3.2, polarDeg: 52 });
    const r = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const lodCounts = d.forceAssetLod(${lod});
      const frames = d.benchmarkFrames(6);
      const after = (${ADAPTER}).getActiveView25dDiagnostics();
      return { lod: ${lod}, lodCounts, frames, renderInfo: after.renderInfo, webglErrors: after.webglErrors };
    })()`);
    perLod.push({ lod, lodCounts: r.lodCounts, frameMedianMs: Number(median(r.frames).toFixed(2)), frameMaxMs: Number(Math.max(...r.frames).toFixed(2)),
      triangles: r.renderInfo.triangles, calls: r.renderInfo.calls, webglErrors: r.webglErrors });
    if (saveShots) await saveScreenshot(cdp, `scots-pine-lod${lod}-closeup-${vpW}x${vpH}.png`);
  }
  await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().forceAssetLod(null))()`);
  telemetry.scotsPine.perLod = perLod;
  check(perLod.length === 3 && perLod.every((p) => p.webglErrors === 0 && Number.isFinite(p.frameMedianMs)) &&
    perLod[0].triangles > perLod[1].triangles && perLod[1].triangles > perLod[2].triangles,
    `E12 pine stand renders at forced LOD 0/1/2 with zero WebGL errors; frame time telemetry ${JSON.stringify(perLod.map((p) => ({ lod: p.lod, medianMs: p.frameMedianMs, tris: p.triangles, calls: p.calls })))}`);
  if (saveShots) {
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
    await saveScreenshot(cdp, `scots-pine-sitka-overview-${vpW}x${vpH}.png`);
  }

  // Leak: WebGL geometry/texture counters sampled (a) as a baseline before any orbit, (b) after each 4-azimuth orbit
  // while still in 2.5D, and (c) after each 2D -> 2.5D remount (which re-applies the hard pine preconditions). Every
  // sample must equal the baseline and show pine on the asset path, so the claim covers orbit AND view toggles.
  const sample = async (label) => {
    const st = await pineAssetState(cdp);
    const problems = pineGateProblems(st);
    if (problems.length > 0) throw new Error('E13 ' + label + ': pine precondition failed [' + problems.join('; ') + ']');
    return { label, geometries: st.memory.geometries, textures: st.memory.textures, renderPath: st.species.renderPath,
      drawnBatches: st.layer.drawnBatches, webglErrors: st.webglErrors };
  };
  // Warm-up: WebGL registers geometry lazily on first visible draw, so a renderer that has drawn LOD0/1/2 reports more
  // geometries than a fresh remount at the fit view. Baseline and every post-remount sample therefore first run the SAME
  // deterministic sequence (fit camera, draw each forced LOD, release the force, fit camera) so counts are comparable.
  const warmThenSample = async (label) => {
    await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      d.setCamera({ kind: 'fit' });
      for (const lod of [0, 1, 2]) d.forceAssetLod(lod);
      d.forceAssetLod(null);
      d.setCamera({ kind: 'fit' });
    })()`);
    return sample(label);
  };
  const samples = [await warmThenSample('baseline before orbit')];
  for (let i = 0; i < 3; i++) {
    for (const az of [30, 120, 210, 300]) {
      await frameWorldPoint(cdp, focusPt.x, focusPt.y, focusPt.z, { azimuthDeg: az, zoom: 2.4 });
    }
    samples.push(await sample('cycle ' + i + ' after orbit (still 2.5D)'));
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
    await clickEl(cdp, '#view-mode-2d');
    await wait2DReady(cdp, 'pine leak cycle ' + i + ' to 2D');
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'pine leak cycle ' + i + ' to 2.5D');
    await waitPineAssetsReady(cdp, 'pine leak cycle ' + i + ' remount'); // hard preconditions after every remount
    samples.push(await warmThenSample('cycle ' + i + ' after remount'));
  }
  telemetry.scotsPine.leakSamples = samples;
  const base = samples[0];
  check(base.geometries > 0 && samples.every((c) => c.geometries === base.geometries && c.textures === base.textures &&
    c.renderPath === 'asset' && c.drawnBatches > 0 && c.webglErrors === 0),
    `E13 pine stand: WebGL geometries/textures equal the pre-orbit baseline after every orbit and every one of 3 view toggles, pine on the asset path throughout (${JSON.stringify(samples)})`);

  // Final state after the cycles: pine is ready synchronously from the page image cache (no procedural pine frame).
  const final = await pineAssetState(cdp);
  const finalProblems = pineGateProblems(final);
  check(finalProblems.length === 0,
    `E14 Scots pine stays on the supplied-asset path with visible pine batches and no procedural pine crown after remounts (state=${final && final.state}, renderPath=${final && final.species && final.species.renderPath})${finalProblems.length ? ' problems: ' + finalProblems.join('; ') : ''}`);
  // Propagate to the caller so E08 also fails on a failed final hard gate.
  if (finalProblems.length > 0) throw new Error('E14 final pine gate failed: ' + finalProblems.join('; '));
}

async function frameWorldPoint(cdp, xM, yM, zM, opts) {
  await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${xM}, ${yM}, ${zM}, ${JSON.stringify(opts)}))()`);
  await sleep(250);
}

// ---- Phase P: playtest fixes (task view25d-playtest-fixes-20261205) ----
// Real-browser checks and the four review screenshots (saved under <out>/screenshots/ with --save-screenshots 1):
//   P01/P07 realistic Sitka spruce / sessile oak / European beech on the asset path with every realistic texture decoded;
//   P02 central extraction rack drawn as rack earth (never the gravel material) with brash feathering;
//   P03 grey gravel only on the outside access road, through a 4.5-5.5 m hedge entrance in line with the rack;
//   P04-P06 ranked competitor badges 1-5 in the engine's order, synced with the Competitors panel tick, gone on deselect.
// Any thrown step is recorded as a failure and the rest of the run continues.
async function savePlaytestShot(cdp, name) {
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  return saveScreenshot(cdp, join('screenshots', `${name}-${vpW}x${vpH}.png`));
}

const PLAYTEST_DIAG = `(async () => {
  const d = (${ADAPTER}).getActiveView25dDiagnostics();
  if (!d || !d.ground || !d.assets) return null;
  const pr = d.ground.pathsRoad || {};
  const tr = d.assets.trees || null;
  return {
    ready: Boolean(d.assets.ready), pine: d.assets.pine ? d.assets.pine.state : null,
    trees: tr ? { state: tr.state, decoded: Array.isArray(tr.textures) && tr.textures.every((t) => t.decoded), materials: tr.materials,
      sharedNormals: tr.sharedNormals } : null,
    species: (d.species || []).map((s) => ({ id: s.speciesId, path: s.renderPath, crown: s.crownBuilder })),
    lod: d.assets.lod ? d.assets.lod.bySpecies : null,
    pathsState: pr.state || null, pathsDrawn: Boolean(pr.drawn), rackSurface: pr.rackSurface || null, rackBrash: pr.rackBrash || null,
    roadEdge: pr.road ? pr.road.edge : null, meshMaterials: (d.meshes || []).map((m) => m.material),
    surround: d.surround ? { accessRoad: d.surround.accessRoad || null, entrance: d.surround.perimeterHedge ? d.surround.perimeterHedge.entrance : null,
      continuous: d.surround.perimeterHedge ? d.surround.perimeterHedge.continuous : null } : null,
    badges: d.management ? d.management.competitorBadges : null,
    webglErrors: d.webglErrors, renderInfo: d.renderInfo,
  };
})()`;

async function playtestState(cdp) {
  return evaluate(cdp, PLAYTEST_DIAG);
}

// Waits until CORE (realistic trees + ground) and the path / road textures are ready and the surround has rebuilt with the
// textured gravel access road (the readiness rebuilds have run).
async function waitPlaytestReady(cdp, label, needRoad) {
  try {
    await waitFor(cdp, `(async () => { const s = await ${PLAYTEST_DIAG}; return Boolean(s && s.ready && s.trees && s.trees.decoded && s.pathsState === 'ready' &&
      (!${needRoad ? 'true' : 'false'} || (s.surround && s.surround.accessRoad && s.surround.accessRoad.textured))); })()`, label, 40000);
  } catch (err) {
    // Say which precondition was missing.
    const s = await playtestState(cdp).catch(() => null);
    const brief = s ? { ready: s.ready, trees: s.trees && { state: s.trees.state, decoded: s.trees.decoded }, pathsState: s.pathsState,
      accessRoad: s.surround && s.surround.accessRoad, entrance: s.surround && s.surround.entrance, roadEdge: s.roadEdge } : null;
    throw new Error(err.message + ' | state ' + JSON.stringify(brief));
  }
  await sleep(400);
}

async function frameTimes(cdp) {
  return evaluate(cdp, `(async () => {
    const t = (${ADAPTER}).getActiveView25dDiagnostics().benchmarkFrames(6).slice().sort((a, b) => a - b);
    return { median: Number(t[Math.floor(t.length / 2)].toFixed(2)), max: Number(t[t.length - 1].toFixed(2)) };
  })()`);
}

async function runPlaytestPhase(cdp) {
  telemetry.playtest = {};
  // ---- Standard woodland (blank start -> built-in MA-1: two plots, central rack on their shared edge) ----
  try {
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'fresh page before playtest-fix checks');
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'playtest 2.5D mount');
    await waitPlaytestReady(cdp, 'playtest: realistic trees, path / road textures and the gravel access road ready', true);
    const s = await playtestState(cdp);
    telemetry.playtest.standard = s;
    const sp = (id) => s.species.find((x) => x.id === id);
    check(s.trees && s.trees.state === 'decoded' && s.trees.decoded && sp('sitka-spruce') && sp('sitka-spruce').path === 'asset' && s.webglErrors === 0 &&
      s.lod && s.lod['sitka-spruce'] && s.lod['sitka-spruce'].drawnBatches > 0 && s.trees.sharedNormals.every((n) => n.attached),
      `P01 realistic Sitka spruce drawn from the workshop model with every realistic texture decoded and the shared pine bark normal attached (materials ${JSON.stringify(s.trees && s.trees.materials)}, sitka batches ${s.lod && s.lod['sitka-spruce'] ? s.lod['sitka-spruce'].drawnBatches : 0})`);
    // ---- Ranked competitor badges on a selected Crop Tree ----
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
    await sleep(300);
    const target = await findPickableTree(cdp, 'sitka-spruce');
    if (!target) throw new Error('no pickable Sitka crown for the badge check');
    await clickPoint(cdp, target.clientX, target.clientY);
    await waitFor(cdp, inspShows(target.treeId), 'inspector shows the badge target', 15000);
    await clickEl(cdp, '#crop-button');
    await waitFor(cdp, `(async () => (${STORE}).areaView(${JSON.stringify(target.areaId)}).cropTreeIds.includes(${JSON.stringify(target.treeId)}))()`, 'badge target marked Crop Tree', 15000);
    const waitBadges = `(async () => { const st = ${STORE}; const c = st.currentReport(); const s = await ${PLAYTEST_DIAG};
      return Boolean(c && c.targetTreeId === ${JSON.stringify(target.treeId)} && s && s.badges && s.badges.length > 0 &&
        s.badges.every((b) => c.topFive.findIndex((n) => n.treeId === b.treeId) + 1 === b.rank)); })()`;
    await waitFor(cdp, waitBadges, 'competitor badges for the Crop Tree', 20000).catch(async (err) => {
      const why = await evaluate(cdp, `(async () => { const out = {};
        try { const st = ${STORE}; const c = st.currentReport(); out.competition = c ? { target: c.targetTreeId, topFive: (c.topFive || []).map((n) => n.treeId) } : null; out.areaId = st.state.areaId; } catch (e) { out.storeError = String(e); }
        try { const d = (${ADAPTER}).getActiveView25dDiagnostics(); out.badges = d && d.management ? d.management.competitorBadges : null; out.mapMode = d && d.frame ? d.frame.mapMode : null; } catch (e) { out.adapterError = String(e); }
        out.panel = document.querySelectorAll('#competition-content [data-draft]').length; return out; })()`).catch((e) => ({ evalError: String(e) }));
      throw new Error(err.message + ' | ' + JSON.stringify(why));
    });
    const b1 = await evaluate(cdp, `(async () => { const st = ${STORE}; const s = await ${PLAYTEST_DIAG};
      const ranks = [...document.querySelectorAll('.comp-rows li .rank')].map((n) => n.textContent.trim());
      return { report: st.currentReport().topFive.map((n) => n.treeId), badges: s.badges, panelRanks: ranks, meshes: (${ADAPTER}).getActiveView25dDiagnostics().meshes.filter((m) => m.name === 'competitor-badges') }; })()`);
    telemetry.playtest.badges = b1;
    check(b1.report.length >= 5 && JSON.stringify(b1.badges.map((b) => b.rank)) === '[1,2,3,4,5]' &&
      JSON.stringify(b1.badges.map((b) => b.treeId)) === JSON.stringify(b1.report.slice(0, 5)) && b1.panelRanks.join() === '1,2,3,4,5' &&
      b1.meshes.length === 1 && b1.meshes[0].role === 'management' && b1.badges.every((b) => b.y > b.topY + 1),
      `P04 selected Crop Tree ${target.treeId}: badges ${b1.badges.map((b) => b.rank + '=' + b.treeId).join(', ')} in the engine report order (= the Competitors panel ranks), floating above the crowns, display-only`);
    // Tick competitor 2 in the right-hand panel: badge 2 turns to the checked state.
    const second = b1.badges[1] ? b1.badges[1].treeId : null;
    if (second) {
      await clickEl(cdp, `input[data-draft="${second}"]`);
      await waitFor(cdp, `(async () => { const s = await ${PLAYTEST_DIAG}; return Boolean(s && s.badges && s.badges[1] && s.badges[1].state === 'draft'); })()`, 'badge 2 checked', 15000);
    }
    const b2 = await playtestState(cdp);
    check(Boolean(second) && b2.badges[1].state === 'draft' && b2.badges.filter((b, i) => i !== 1).every((b, i) => b.state === b1.badges[i === 0 ? 0 : i + 1].state),
      `P05 ticking competitor 2 in the Competitors panel shows badge 2 as checked; the other badges keep their state (${b2.badges.map((b) => b.rank + ':' + b.state).join(', ')})`);
    if (saveShots) {
      const tree = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.areaView(${JSON.stringify(target.areaId)}); const t = a.trees.find((x) => x.treeId === ${JSON.stringify(target.treeId)}); return { x: t.xm, z: t.zm, h: t.heightM, y: t.elevationM || 0 }; })()`);
      await frameWorldPoint(cdp, tree.x, tree.y + tree.h * 0.55, tree.z, { zoom: 3.0, polarDeg: 46 });
      await savePlaytestShot(cdp, 'd-crop-tree-competitor-badges');
    }

    // P08 (review round 1): with the Crop Tree reference active, a real click on competitor 4's crown in the 2.5D view
    // toggles its checked state through the shared rank-toggle path (badge 4 and its ring turn to 'draft'); the reference
    // stays selected; a second click unticks it. Then an ordinary (non-Crop) reference shows zero badges and zero rings.
    const fourth = b1.badges.find((b) => b.rank === 4);
    const ref = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.areaView(${JSON.stringify(target.areaId)}); const t = a.trees.find((x) => x.treeId === ${JSON.stringify(fourth.treeId)}); return { x: t.xm, z: t.zm, h: t.heightM, y: t.elevationM || 0 }; })()`);
    await frameWorldPoint(cdp, ref.x, ref.y + ref.h * 0.5, ref.z, { zoom: 3.4, polarDeg: 48 });
    const findClick = () => evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const rect = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect();
      for (const frac of [0.7, 0.55, 0.85, 0.45, 0.95]) for (const dx of [0, -0.4, 0.4]) {
        const p = d.projectWorldToClient(${ref.x} + dx, ${ref.y} + ${ref.h} * frac, ${ref.z});
        if (!p || p.clientX < rect.left + 20 || p.clientX > rect.right - 20 || p.clientY < rect.top + 20 || p.clientY > rect.bottom - 20) continue;
        const hit = d.hitTestClientPoint(p.clientX, p.clientY);
        if (hit && hit.hitKind === 'tree' && hit.treeId === ${JSON.stringify(fourth.treeId)}) return { clientX: p.clientX, clientY: p.clientY };
      }
      return null;
    })()`);
    const pt = await findClick();
    if (!pt) throw new Error('no unoccluded click point on competitor 4 ' + fourth.treeId);
    const toggleState = `(async () => { const st = ${STORE}; const s = await ${PLAYTEST_DIAG};
      const b = s && s.badges ? s.badges.find((x) => x.rank === 4) : null;
      const box = document.querySelector('#competition-content [data-draft="${fourth.treeId}"]');
      return { selected: st.selectedId(), state: b ? b.state : null, badges: s && s.badges ? s.badges.length : 0, ticked: Boolean(box && box.checked),
        toggle: (${ADAPTER}).getActiveView25dDiagnostics().competitorToggle, ring: ((${ADAPTER}).getActiveView25dDiagnostics().management.competitors || []).find((c) => c.treeId === ${JSON.stringify(fourth.treeId)}) || null }; })()`;
    await clickPoint(cdp, pt.clientX, pt.clientY);
    await waitFor(cdp, `(async () => { const r = await ${toggleState}; return r.state === 'draft' && r.ticked; })()`, 'competitor 4 ticked by a 2.5D click', 15000);
    const t1 = await evaluate(cdp, toggleState);
    const pt2 = (await findClick()) || pt;
    await clickPoint(cdp, pt2.clientX, pt2.clientY);
    await waitFor(cdp, `(async () => { const r = await ${toggleState}; return r.state === 'competitor' && !r.ticked; })()`, 'competitor 4 unticked by a second 2.5D click', 15000);
    const t2 = await evaluate(cdp, toggleState);
    telemetry.playtest.competitorClick = { treeId: fourth.treeId, afterFirst: t1, afterSecond: t2 };
    check(t1.selected === target.treeId && t2.selected === target.treeId && t1.state === 'draft' && t1.ticked && t1.ring && t1.ring.state === 'draft' &&
      t2.state === 'competitor' && !t2.ticked && t2.ring && t2.ring.state === 'competitor' && t1.badges === 5 && t2.badges === 5 &&
      t1.toggle && t1.toggle.treeId === fourth.treeId && t1.toggle.rank === 4,
      `P08 a 2.5D click on competitor 4 (${fourth.treeId}) toggles its checked state through the rank-toggle path (badge + ring + panel tick: draft, then back), the reference ${target.treeId} stays selected`);
    await clearTreeSelection(cdp);
    await waitFor(cdp, `(async () => { const s = await ${PLAYTEST_DIAG}; return Boolean(s && s.badges && s.badges.length === 0); })()`, 'badges cleared on deselect', 15000);
    const b3 = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().meshes.filter((m) => m.name === 'competitor-badges').length)()`);
    check(b3 === 0, 'P06 deselecting the tree removes every competitor badge (layer disposed with the build)');
    // P08b: an ordinary reference (not a Crop Tree) with an engine competition report shows zero badges and zero rings.
    const plainId = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.areaView(${JSON.stringify(target.areaId)});
      const t = a.trees.find((x) => x.isLiving && !a.cropTreeIds.includes(x.treeId) && x.treeId !== ${JSON.stringify(target.treeId)}); return t ? t.treeId : null; })()`);
    await evaluate(cdp, `(() => { const el = document.getElementById('quick-id'); el.value = ${JSON.stringify(plainId)}; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
    await waitFor(cdp, inspShows(plainId), 'ordinary reference selected', 15000);
    await waitFor(cdp, `(async () => { const r = (${STORE}).currentReport(); return Boolean(r && r.targetTreeId === ${JSON.stringify(plainId)} && r.topFive.length > 0); })()`, 'ordinary reference competition report', 20000);
    await sleep(600);
    const plain = await evaluate(cdp, `(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics(); return { badges: d.management.competitorBadges.length, rings: (d.management.competitors || []).length,
      meshes: d.meshes.filter((m) => m.name === 'competitor-badges').length, report: (${STORE}).currentReport().topFive.length }; })()`);
    check(plain.badges === 0 && plain.rings === 0 && plain.meshes === 0 && plain.report > 0,
      `P08b ordinary reference ${plainId} (not a Crop Tree, engine report of ${plain.report} competitors): zero badges and zero competitor rings`);
    await clearTreeSelection(cdp);

  } catch (err) {
    check(false, 'P standard-woodland playtest checks aborted: ' + (err && err.message ? err.message : String(err)));
  }
  // ---- Scots pine + Sitka two-zone preset: two plots side by side with the central rack on their shared edge ----
  try {
    await clickEl(cdp, '#view-mode-2d');
    await wait2DReady(cdp, 'back to 2D before the playtest rack preset');
    await createPlotStrict(cdp, flatUrl, { choice: 'preset', presetId: 'fm-064-scots-pine-sitka-two-zone-v1' }, 'playtest rack preset');
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'playtest rack preset 2.5D mount');
    await waitPlaytestReady(cdp, 'playtest rack preset: assets, path / road textures and the gravel access road ready', true);
    // Cut the southern 32 m of the central extraction rack the way the Scenario 1 rack work does: fell the standing trees whose
    // trunks touch the rack corridor (within 3.4 m of the shared edge), through the real Work Plan, so the corridor is clear
    // of trunks and drawn. The engine decides every result; nothing here changes a tree directly.
    const cut = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const e = (${ADAPTER}).getActiveView25dDiagnostics().ground.pathsRoad.road.edge;
      const s0 = e.start.zM <= e.end.zM ? e.start : e.end;
      const t = { x: (e.end.xM - e.start.xM) / e.lengthM, z: (e.end.zM - e.start.zM) / e.lengthM };
      const dir = s0 === e.start ? 1 : -1;
      const out = [];
      for (const a of st.state.view.areas.filter((x) => Array.isArray(x.trees))) for (const tr of a.trees) {
        if (!tr.isLiving) continue;
        const dx = tr.xm - s0.xM, dz = tr.zm - s0.zM;
        const along = dir * (dx * t.x + dz * t.z), across = Math.abs(dx * t.z - dz * t.x);
        if (along >= -1 && along <= 32 && across < 3.4) out.push({ areaId: a.areaId, treeId: tr.treeId });
      }
      return out;
    })()`);
    for (const f of cut) await apiFenced(cdp, 'api/multi/pending/add', { areaId: f.areaId, treeId: f.treeId, reason: 'Extraction rack cut (playtest check)' });
    // Reload so the page store sees the queued orders (as Phase W does), then Approve and Execute through the Work Plan UI.
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'playtest rack preset: plan reloaded');
    if (cut.length) await approveAndExecute(cdp);
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'playtest rack preset 2.5D after the rack cut');
    log(`INFO ${vpTag} P rack preset: felled ${cut.length} rack-line trees through the Work Plan before the rack checks`);
    await waitFor(cdp, `(async () => { const s = await ${PLAYTEST_DIAG}; return Boolean(s && s.rackSurface && s.rackSurface.triangles > 0); })()`, 'central rack corridor drawn after the rack cut', 30000)
      .catch(() => null);
    await waitPlaytestReady(cdp, 'playtest rack preset ready after the rack cut', true);
    const s = await playtestState(cdp);
    telemetry.playtest.rackPreset = s;
    const rs = s.rackSurface || {};
    check(s.pathsDrawn && rs.surface === 'rack-earth' && rs.gravel === false && rs.material === 'paths-rack-earth' && !s.meshMaterials.includes('paths-road-road') &&
      s.rackBrash && s.rackBrash.count > 0,
      `P02 central extraction rack drawn as rack earth ('${rs.material}', uv frame ${rs.uvFrame}, ${rs.triangles} triangles) with ${s.rackBrash ? s.rackBrash.count : 0} brash pieces feathering both edges; no woodland mesh uses the gravel material`);
    const e = s.surround && s.surround.entrance, road = s.surround && s.surround.accessRoad;
    const edge = s.roadEdge;
    const onRackEnd = e && edge && [edge.start, edge.end].some((p) => Math.abs(p.xM - e.rackEnd.xM) < 1e-3 && Math.abs(p.zM - e.rackEnd.zM) < 1e-3);
    check(Boolean(e && e.available && road && road.drawn && road.material === 'paths-road-gravel' && road.textured && onRackEnd &&
      e.clearWidthM >= 4.5 && e.clearWidthMaxM <= 5.5 && e.stemsInside === 0 && e.roundedEnds && e.gate === false && s.surround.continuous === false),
      `P03 grey gravel only on the outside access road (${road ? road.shape + ', ' + road.lengthM + ' m, ' + road.material : 'missing'}) through one hedge entrance at the rack end ` +
      `(clear ${e ? e.clearWidthM + '-' + e.clearWidthMaxM : '?'} m, ${e ? e.stemsInside : '?'} stems inside, rounded ends, no gate)`);
    telemetry.playtest.rackPreset.frameMs = await frameTimes(cdp);
    log(`INFO ${vpTag} P frame time on the Scots pine + Sitka preset (SwiftShader software WebGL) median=${telemetry.playtest.rackPreset.frameMs.median} ms max=${telemetry.playtest.rackPreset.frameMs.max} ms`);
    if (saveShots && e) {
      // (b) Looking in along the rack from just outside the entrance: earthy rack inside, grey gravel road outside.
      const az = (Math.atan2(e.axis.x, -e.axis.z) * 180) / Math.PI;
      await frameWorldPoint(cdp, e.rackEnd.xM + e.axis.x * 2, 0, e.rackEnd.zM + e.axis.z * 2, { zoom: 2.4, polarDeg: 56, azimuthDeg: az });
      await savePlaytestShot(cdp, 'b-earthy-rack-vs-outside-gravel');
      // (c) The hedge entrance itself, closer and from the side.
      await frameWorldPoint(cdp, e.centre.xM, 0, e.centre.zM, { zoom: 4.6, polarDeg: 52, azimuthDeg: az + 38 });
      await savePlaytestShot(cdp, 'c-hedge-entrance-gap');
    }
  } catch (err) {
    check(false, 'P rack-preset playtest checks aborted: ' + (err && err.message ? err.message : String(err)));
  }
  // ---- Mixed Sitka / oak / beech stand: realistic models side by side (screenshot a) ----
  try {
    await clickEl(cdp, '#view-mode-2d');
    await wait2DReady(cdp, 'back to 2D before the playtest mixed stand');
    await createPlotStrict(cdp, flatUrl, { choice: 'custom', standingDeadwood: false, recipe: { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null,
      widthM: 60, lengthM: 48, laneCount: 3, startAgeYears: 40, stemsPerHa: 650, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 } }, 'playtest mixed stand');
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'playtest mixed 2.5D mount');
    await waitPlaytestReady(cdp, 'playtest mixed stand assets ready', false);
    const m = await playtestState(cdp);
    telemetry.playtest.mixed = m;
    const sp = (id) => m.species.find((x) => x.id === id);
    const three = ['sitka-spruce', 'sessile-oak', 'beech'];
    check(three.every((id) => sp(id) && sp(id).path === 'asset' && m.lod[id] && m.lod[id].drawnBatches > 0) && m.trees.decoded &&
      three.every((id) => m.trees.materials.includes('asset-' + id + '-realistic-bark') && m.trees.materials.includes('asset-' + id + '-foliage')) && m.webglErrors === 0,
      `P07 realistic Sitka spruce, sessile oak and European beech all drawn from the workshop models (batches ${three.map((id) => id + '=' + (m.lod[id] ? m.lod[id].drawnBatches : 0)).join(', ')}, zero WebGL errors)`);
    telemetry.playtest.mixed.frameMs = await frameTimes(cdp);
    log(`INFO ${vpTag} P frame time on the mixed stand (SwiftShader software WebGL) median=${telemetry.playtest.mixed.frameMs.median} ms max=${telemetry.playtest.mixed.frameMs.max} ms, calls=${m.renderInfo.calls}, tris=${m.renderInfo.triangles}`);
    if (saveShots) {
      // Frame the spot where an oak, a beech and a Sitka spruce stand closest together (screenshot framing only).
      const spot = await evaluate(cdp, `(async () => {
        const st = ${STORE};
        const living = st.state.view.areas.filter((a) => Array.isArray(a.trees)).flatMap((a) => a.trees.filter((t) => t.isLiving).map((t) => ({ ...t, sp: st.speciesOf(t.treeId) })));
        let best = null;
        for (const o of living.filter((t) => t.sp === 'sessile-oak')) {
          const near = (sp) => living.filter((t) => t.sp === sp).reduce((m, t) => Math.min(m, Math.hypot(t.xm - o.xm, t.zm - o.zm)), Infinity);
          const score = near('beech') + near('sitka-spruce');
          if (!best || score < best.score) best = { score, x: o.xm, z: o.zm, h: o.heightM, y: o.elevationM || 0 };
        }
        return best;
      })()`);
      if (spot) {
        await frameWorldPoint(cdp, spot.x, spot.y + spot.h * 0.5, spot.z, { zoom: 2.2, polarDeg: 58 });
        await savePlaytestShot(cdp, 'a-realistic-sitka-oak-beech');
      }
    }
  } catch (err) {
    check(false, 'P mixed-stand playtest checks aborted: ' + (err && err.message ? err.message : String(err)));
  }
}

// ---- Phase F: pan / orbit frame time (review round 1, B4; --perf-only 1) ----
// Measures GPU-synchronised frame times while the camera orbits and pans, on the 0.64 ha / ~1,344-tree pure Sitka stand
// (D01's preset) and the mixed Sitka / oak / beech stand. Uses ONLY page hooks that the base and this branch share
// (setCamera, frameWorldPoint, benchmarkFrames = render + 1-pixel readPixels, renderInfo), so the same driver measures a
// base-built server and a head-built server identically. Run with VIEW25D_ANGLE=gl for the host GPU; the unmasked WebGL
// renderer string is recorded. Writes perf-<stand>-<angle>-<viewport>.json and logs median / p95 per framing.
const PERF_ACCEPT = Object.freeze({ medianMs: 33.3, p95Ms: 50 });

function pct(arr, q) {
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))];
}

async function perfStand(cdp, label, create) {
  await cdp.send('Page.navigate', { url: flatUrl });
  await sleep(300);
  await wait2DReady(cdp, 'fresh page before perf ' + label);
  await create();
  await clickEl(cdp, '#view-mode-25d');
  await wait25DReady(cdp, 'perf ' + label + ' 2.5D mount');
  // Asset readiness (base and head): CORE textures attached and the readiness rebuild done; path / road layer settled.
  await waitFor(cdp, `(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics();
    return Boolean(d && d.assets && d.assets.ready && d.assets.readyAfterMountMs !== null && d.ground && (!d.ground.pathsRoad || d.ground.pathsRoad.state !== 'pending')); })()`,
  'perf ' + label + ' assets ready', 60000);
  await sleep(1500);
  return evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
    const gl = canvas.getContext('webgl2');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : null);
    const vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null;
    const pts = st.state.view.areas.flatMap((a) => (a.polygon || []));
    const xs = pts.map((p) => p.xm), zs = pts.map((p) => p.zm);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    d.benchmarkFrames(8); // warm-up (shader compile, first uploads)
    const run = (steps) => {
      const out = [];
      for (const step of steps) {
        step();
        for (const t of d.benchmarkFrames(3)) out.push(t);
      }
      return out;
    };
    // Fit framing: 12 orbit steps (azimuth +15 deg, polar 40 / 45 / 50) round the stand centre, then 12 pan steps.
    d.setCamera({ kind: 'fit' });
    const fitZoom = d.camera ? d.camera.zoom : 1;
    const orbit = (zoom) => Array.from({ length: 12 }, (_, i) => () => d.frameWorldPoint(cx, 0, cz, { azimuthDeg: 22 + i * 15, polarDeg: 40 + (i % 3) * 5, zoom }));
    const pan = Array.from({ length: 12 }, (_, i) => () => d.setCamera({ kind: 'pan', east: i % 2 === 0 ? 0.15 : -0.15, south: i % 4 < 2 ? 0.1 : -0.1 }));
    const fit = run([...orbit(fitZoom), ...pan]);
    const info = (${ADAPTER}).getActiveView25dDiagnostics().renderInfo;
    // Close framing (zoom 2.6: near trees take LOD0 / LOD1): 12 orbit steps.
    const close = run(orbit(2.6));
    const closeInfo = (${ADAPTER}).getActiveView25dDiagnostics().renderInfo;
    const stats = (a) => ({ samples: a.length, median: Number(a.slice().sort((p, q) => p - q)[Math.floor(a.length / 2)].toFixed(2)),
      p95: Number((a.slice().sort((p, q) => p - q)[Math.min(a.length - 1, Math.floor(0.95 * (a.length - 1) + 0.5))]).toFixed(2)), max: Number(Math.max(...a).toFixed(2)) });
    return { renderer, vendor, living: st.state.view.woodlandSummary.livingCount, visibleLiving: d.counts ? d.counts.living : null,
      fit: { ...stats(fit), calls: info.calls, triangles: info.triangles, raw: fit.map((t) => Number(t.toFixed(2))) },
      close: { ...stats(close), calls: closeInfo.calls, triangles: closeInfo.triangles, raw: close.map((t) => Number(t.toFixed(2))) } };
  })()`);
}

async function runPerfPhase(cdp) {
  const angle = process.env.VIEW25D_ANGLE || 'swiftshader';
  const stands = [
    ['d01-pure-sitka-0.64ha', () => createPlot(cdp, flatUrl, { choice: 'preset', presetId: 'fm-064-pure-sitka-v1' }, 'perf 0.64 ha ~1,344-tree stand')],
    ['mixed-sitka-oak-beech', () => createPlotStrict(cdp, flatUrl, { choice: 'custom', standingDeadwood: true, recipe: { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1,
      presetId: null, widthM: 60, lengthM: 48, laneCount: 3, startAgeYears: 40, stemsPerHa: 650, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 } }, 'perf mixed stand')],
  ];
  const all = {};
  for (const [label, create] of stands) {
    try {
      const r = await perfStand(cdp, label, create);
      all[label] = r;
      writeFileSync(join(outDir, `perf-${label}-${angle}-${vpW}x${vpH}.json`), JSON.stringify(r, null, 2) + '\n');
      for (const framing of ['fit', 'close']) {
        const f = r[framing];
        log(`PERF ${vpTag} ${label} ${framing} angle=${angle} renderer="${r.renderer}" median=${f.median} ms p95=${f.p95} ms max=${f.max} ms samples=${f.samples} calls=${f.calls} tris=${f.triangles}`);
      }
      if (angle !== 'swiftshader') {
        check(r.fit.median <= PERF_ACCEPT.medianMs && r.fit.p95 <= PERF_ACCEPT.p95Ms && r.close.median <= PERF_ACCEPT.medianMs && r.close.p95 <= PERF_ACCEPT.p95Ms,
          `F01 ${label} pan / orbit on "${r.renderer}": fit median ${r.fit.median} / p95 ${r.fit.p95} ms, close median ${r.close.median} / p95 ${r.close.p95} ms (accept median <= ${PERF_ACCEPT.medianMs}, p95 <= ${PERF_ACCEPT.p95Ms})`);
      }
    } catch (err) {
      check(false, `F ${label} perf pass aborted: ` + (err && err.message ? err.message : String(err)));
    }
  }
  telemetry.perf = { angle, accept: PERF_ACCEPT, stands: all };
}

async function runMixedSpeciesPhase(cdp, audit) {
  // ---- Phase E: real mixed Sitka spruce + Sessile oak + European beech stand (Forest Maker CustomSplit; no Core edits) ----
  await cdp.send('Page.navigate', { url: flatUrl });
  await sleep(300);
  await wait2DReady(cdp, 'fresh page before mixed-species stand');
  const mixedRecipe = {
    generatorId: 'ccf-2d-forest-maker',
    generatorVersion: 1,
    presetId: null,
    widthM: 60,
    lengthM: 48,
    laneCount: 3,
    startAgeYears: 40,
    stemsPerHa: 650,
    seed: 20261202,
    speciesMix: 'CustomSplit',
    oakPercent: 20,
    beechPercent: 20,
  };
  await createPlotStrict(cdp, flatUrl, { choice: 'custom', recipe: mixedRecipe, standingDeadwood: true }, 'mixed Sitka/oak/beech CustomSplit stand');
  const mixedInfo = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const bySpecies = {};
    for (const area of st.state.view.areas) {
      for (const tr of (area.trees || [])) {
        if (!tr.isLiving) continue;
        const sp = st.speciesOf(tr.treeId);
        bySpecies[sp] = (bySpecies[sp] || 0) + 1;
      }
    }
    return {
      areaHa: Number(st.state.view.woodlandSummary.areaHa.toFixed(4)),
      racks: st.allAreas().length,
      areasWithTrees: st.state.view.areas.filter((a) => Array.isArray(a.trees)).length,
      totalLiving: st.state.view.woodlandSummary.livingCount,
      bySpecies,
    };
  })()`);
  telemetry.mixedStand = { recipe: mixedRecipe, engine: mixedInfo };

  await clickEl(cdp, '#view-mode-25d');
  await wait25DReady(cdp, 'mixed-species 2.5D mount');
  const mixedDiag = await evaluate(cdp, `(async () => {
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    return { counts: d.counts, species: d.species, meshes: d.meshes, crownCatalog: d.crownCatalog, trunkCatalog: d.trunkCatalog,
      shadows: d.shadows, webglErrors: d.webglErrors, renderInfo: d.renderInfo, memory: d.memory };
  })()`);
  telemetry.mixedStand.view25d = mixedDiag;
  const eng = mixedInfo.bySpecies;
  const vis = mixedDiag.counts.bySpecies || {};
  check((eng['sitka-spruce'] || 0) > 0 && (eng['sessile-oak'] || 0) > 0 && (eng.beech || 0) > 0 &&
    (vis['sitka-spruce'] || 0) > 0 && (vis['sessile-oak'] || 0) > 0 && (vis.beech || 0) > 0 && mixedDiag.webglErrors === 0,
    `E01 real mixed stand (${mixedInfo.areaHa} ha, ${mixedInfo.racks} racks, ${mixedInfo.totalLiving} living) renders all three species ` +
    `(engine ${JSON.stringify(eng)}; 2.5D visible ${JSON.stringify(vis)})`);

  const pickSp = (id) => (mixedDiag.species || []).find((s) => s.speciesId === id) || null;
  const trio = [pickSp('sitka-spruce'), pickSp('sessile-oak'), pickSp('beech')];
  const allThree = trio.every(Boolean);
  const distinct = (key) => allThree && new Set(trio.map((s) => s[key])).size === 3;
  check(allThree && distinct('crownBuilder') && distinct('trunkBuilder') && distinct('foliageHex') && distinct('barkHex') && distinct('crownMeanColorHex'),
    `E02 distinct per-species crown/trunk builders and colours: ` +
    trio.map((s) => s ? `${s.speciesId}{crown=${s.crownBuilder}, trunk=${s.trunkBuilder}, foliage=${s.foliageHex}, bark=${s.barkHex}, bakedCrown=${s.crownMeanColorHex}, variants=${JSON.stringify(s.variantsUsed)}}` : 'missing').join('; '));

  const meshNames = (mixedDiag.meshes || []).map((m) => m.name);
  const crownMats = new Set((mixedDiag.meshes || []).filter((m) => m.name.startsWith('crown:')).map((m) => m.material));
  const hasMesh = (prefix) => meshNames.some((n) => n.startsWith(prefix));
  check(hasMesh('crown:sitka:') && hasMesh('crown:oak:') && hasMesh('crown:beech:') && hasMesh('trunk:spruce') && hasMesh('trunk:oak') && hasMesh('trunk:beech') &&
    crownMats.has('crown-sitka') && crownMats.has('crown-oak') && crownMats.has('crown-beech') &&
    mixedDiag.shadows && mixedDiag.shadows.enabled && mixedDiag.shadows.groundTexture,
    `E03 separate instanced per-species meshes + materials, soft shadows and procedural floor texture (meshes=${JSON.stringify(meshNames)}, crownMaterials=${JSON.stringify([...crownMats])}, shadows=${JSON.stringify(mixedDiag.shadows)}, calls=${mixedDiag.renderInfo.calls}, tris=${mixedDiag.renderInfo.triangles})`);

  // Species-correct 3D picking: click a real oak crown and a real beech crown.
  const picked = [];
  for (const sp of ['sessile-oak', 'beech']) {
    const target = await findPickableTree(cdp, sp);
    if (!target) { picked.push({ sp, ok: false, why: 'no unoccluded crown' }); continue; }
    await clickPoint(cdp, target.clientX, target.clientY);
    await waitFor(cdp, inspShows(target.treeId), 'inspector shows ' + sp, 15000).catch(() => false);
    const role = await evaluate(cdp, "document.getElementById('insp-role')?.textContent || ''");
    const id = await inspTreeId(cdp);
    picked.push({ sp, treeId: target.treeId, id, role, ok: id === target.treeId && role.includes(target.species) });
  }
  check(picked.length === 2 && picked.every((p) => p.ok),
    `E04 real 3D clicks on an oak crown and a beech crown select the matching species in the inspector (${JSON.stringify(picked)})`);
  await clearTreeSelection(cdp);

  // Picking and synced frame-time telemetry on the mixed stand.
  await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
  const mixedPerf = await evaluate(cdp, `(async () => {
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    const rect = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect();
    const picks = [];
    for (let i = 0; i < 20; i++) {
      const x = rect.left + rect.width * (0.2 + 0.03 * i);
      const y = rect.top + rect.height * (0.25 + 0.025 * i);
      const t0 = performance.now();
      d.hitTestClientPoint(x, y);
      picks.push(performance.now() - t0);
    }
    const frames = d.benchmarkFrames(6);
    return { picks, frames, renderInfo: (${ADAPTER}).getActiveView25dDiagnostics().renderInfo };
  })()`);
  telemetry.mixedStand.perf = {
    pickMedianMs: Number(median(mixedPerf.picks).toFixed(3)),
    pickMaxMs: Number(Math.max(...mixedPerf.picks).toFixed(3)),
    syncedFrameMedianMs: Number(median(mixedPerf.frames).toFixed(2)),
    syncedFrameMaxMs: Number(Math.max(...mixedPerf.frames).toFixed(2)),
    renderInfo: mixedPerf.renderInfo,
  };
  check(telemetry.mixedStand.perf.pickMaxMs < 50,
    `E05 mixed-stand raycast picking < 50 ms (median ${telemetry.mixedStand.perf.pickMedianMs} ms, max ${telemetry.mixedStand.perf.pickMaxMs} ms over 20 picks; ` +
    `synced frame median ${telemetry.mixedStand.perf.syncedFrameMedianMs} ms on software SwiftShader WebGL, calls=${mixedPerf.renderInfo.calls}, tris=${mixedPerf.renderInfo.triangles})`);

  if (saveShots) {
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'set', zoom: 1.15 }))()`);
    await saveScreenshot(cdp, 'mixed-sitka-oak-beech-overview-1920x1080.png');
    // Close-up framing: score candidate camera targets by what is actually visible there. Each candidate is framed
    // without rendering, then a grid of real raycast picks over the canvas records whose crowns are frontmost, so
    // foreground trees that would hide the subject count against a candidate. Screenshot framing only.
    const closeupSearch = (mode, zoom) => `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const rect = canvas.getBoundingClientRect();
      const visible = st.state.view.areas.filter((a) => Array.isArray(a.trees));
      const living = visible.flatMap((a) => a.trees.filter((t) => t.isLiving));
      const sp = (id) => st.speciesOf(id);
      const xs = living.map((t) => t.xm), zs = living.map((t) => t.zm);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const inner = (x, z) => x > minX + 5 && x < maxX - 5 && z > minZ + 4 && z < maxZ - 5;
      const sample = (inset, cols, rows) => {
        const counts = {};
        let total = 0;
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) {
            const x = rect.left + rect.width * (inset + (1 - 2 * inset) * (i + 0.5) / cols);
            const y = rect.top + rect.height * (inset + (1 - 2 * inset) * (j + 0.5) / rows);
            if (document.elementFromPoint(x, y) !== canvas) continue;
            const hit = d.hitTestClientPoint(x, y);
            if (!hit || hit.hitKind !== 'tree' || !hit.treeId) continue;
            const s = sp(hit.treeId);
            counts[s] = (counts[s] || 0) + 1;
            total += 1;
          }
        }
        return { counts, total, share: (s) => (total ? (counts[s] || 0) / total : 0) };
      };
      const cands = [];
      if (${JSON.stringify(mode)} === 'sitka') {
        for (const t of living) {
          // Any Sitka; candidates near an edge can be seen from that side (the stand then fills the background).
          if (sp(t.treeId) === 'sitka-spruce') cands.push({ xm: t.xm, zm: t.zm, y: (t.elevationM || 0) + t.heightM * 0.5, id: t.treeId });
        }
      } else {
        const oaks = living.filter((t) => sp(t.treeId) === 'sessile-oak' && inner(t.xm, t.zm));
        const beeches = living.filter((t) => sp(t.treeId) === 'beech' && inner(t.xm, t.zm));
        for (const o of oaks) {
          for (const b of beeches) {
            const dd = Math.hypot(o.xm - b.xm, o.zm - b.zm);
            if (dd < 3 || dd > 10) continue;
            cands.push({ xm: (o.xm + b.xm) / 2, zm: (o.zm + b.zm) / 2, y: (o.elevationM || 0) + Math.min(o.heightM, b.heightM) * 0.42, oak: o.treeId, beech: b.treeId });
          }
        }
      }
      let best = null;
      const azimuths = ${JSON.stringify(mode)} === 'sitka' ? [22, 112, 202, 292] : [22];
      for (const c of cands) {
        for (const azimuthDeg of azimuths) {
          d.frameWorldPoint(c.xm, c.y, c.zm, { zoom: ${zoom}, polarDeg: 42, azimuthDeg, render: false });
          const centre = sample(0.3, 8, 5);
          const whole = sample(0.08, 10, 6);
          if (centre.total < 20) continue;
          // coverage penalises frames that run off the stand edge into empty background.
          const coverage = whole.total / 60;
          const score = ${JSON.stringify(mode)} === 'sitka'
            ? centre.share('sitka-spruce') * 2 + whole.share('sitka-spruce') + coverage * 0.5 - whole.share('beech') * 1.5 - (azimuthDeg === 22 ? 0 : 0.05)
            : Math.min(centre.share('sessile-oak'), centre.share('beech')) * 3 - centre.share('sitka-spruce') * 0.5 +
              Math.min(whole.share('sessile-oak'), whole.share('beech')) + coverage;
          if (!best || score > best.score) best = { ...c, azimuthDeg, score: Number(score.toFixed(3)), centre: centre.counts, whole: whole.counts };
        }
      }
      return best ? { ...best, candidates: cands.length } : null;
    })()`;
    const closeZoom = 4.6;
    const sitkaZoom = 6; // tighter: about 30 m across, so a Sitka group fills the frame without the stand edge
    const sitkaSpot = await evaluate(cdp, closeupSearch('sitka', sitkaZoom));
    if (sitkaSpot) await frameWorldPoint(cdp, sitkaSpot.xm, sitkaSpot.y, sitkaSpot.zm, { zoom: sitkaZoom, polarDeg: 42, azimuthDeg: sitkaSpot.azimuthDeg });
    await saveScreenshot(cdp, 'sitka-spruce-closeup-1920x1080.png');
    console.log(`SHOTINFO sitka-spruce-closeup ${JSON.stringify(sitkaSpot)}`);
    const pairSpot = await evaluate(cdp, closeupSearch('oak-beech', closeZoom));
    if (pairSpot) await frameWorldPoint(cdp, pairSpot.xm, pairSpot.y, pairSpot.zm, { zoom: closeZoom, polarDeg: 42, azimuthDeg: 22 });
    telemetry.mixedStand.closeups = { sitkaSpot, pairSpot };
    await saveScreenshot(cdp, 'oak-and-beech-closeup-1920x1080.png');
    console.log(`SHOTINFO oak-and-beech-closeup ${JSON.stringify(pairSpot)}`);
    await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
  }

  // Advance 12 years with standing deadwood on; WebGL geometry/texture counts must not grow when the scene contents
  // (kinds of objects) stay the same, i.e. year-advance rebuilds dispose everything they create. 12 years (not 6) so
  // several snags have fallen into logs, some near the stand edge where the deadwood screenshot can see them.
  const yearMem = [];
  for (let year = 1; year <= 12; year++) {
    await clickEl(cdp, '#advance');
    await waitFor(cdp, `document.getElementById('year-value')?.textContent?.trim() === '${year}'`, 'mixed stand advance to Year ' + year, 90000);
    await sleep(300);
    yearMem.push(await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      // Kinds of drawn objects: every mesh, plus which workshop snag LODs hold instances. The LOD batches exist from the start
      // with 0 instances, and a LOD's shared geometry first reaches the GPU when a snag first uses it (a one-off upload of a
      // pack geometry, not a per-rebuild leak), so a newly used LOD counts as new content.
      const snagLod = d.workshop && d.workshop.snagLod ? Object.entries(d.workshop.snagLod.byModel).map(([k, c]) => k + ':' + c.map((n) => (n > 0 ? 1 : 0)).join('')).sort().join(',') : '';
      const kinds = d.meshes.map((m) => m.name).sort().join(',') + '|snag-lods:' + snagLod;
      return { year: ${year}, geometries: d.memory.geometries, textures: d.memory.textures, kinds, counts: d.counts, webglErrors: d.webglErrors };
    })()`));
  }
  telemetry.mixedStand.yearAdvance = yearMem.map((m) => ({ year: m.year, geometries: m.geometries, textures: m.textures, kinds: m.kinds,
    snags: m.counts.snags, logs: m.counts.fallenLogs, living: m.counts.living }));
  let comparedPairs = 0;
  let stablePairs = 0;
  for (let i = 1; i < yearMem.length; i++) {
    if (yearMem[i].kinds !== yearMem[i - 1].kinds) continue;
    comparedPairs += 1;
    if (yearMem[i].geometries === yearMem[i - 1].geometries && yearMem[i].textures === yearMem[i - 1].textures) stablePairs += 1;
  }
  const texturesConstant = yearMem.every((m) => m.textures === yearMem[0].textures);
  check(comparedPairs >= 1 && stablePairs === comparedPairs && texturesConstant && yearMem.every((m) => m.webglErrors === 0),
    `E06 year-advance rebuilds leak no WebGL geometries/textures (${JSON.stringify(yearMem.map((m) => ({ y: m.year, g: m.geometries, t: m.textures, snags: m.counts.snags, logs: m.counts.fallenLogs })))}; ${stablePairs}/${comparedPairs} same-content year pairs identical)`);

  // Crop Tree + felled competitors next to natural deadwood, then the deadwood / crop-ring screenshot.
  const cropPick = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    const dw = [...d.deadwood.snags, ...d.deadwood.logs];
    const visible = st.state.view.areas.filter((a) => Array.isArray(a.trees));
    const all = visible.flatMap((a) => a.trees.filter((t) => t.isLiving).map((t) => ({ t, areaId: a.areaId })));
    const xs = all.map((e) => e.t.xm), zs = all.map((e) => e.t.zm);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    // Ground-level deadwood under a closed canopy is only visible near the stand edge (seen from outside, under the
    // edge crowns). So when fallen logs exist, take the log lying closest to an edge and a crop tree 2.5-6 m from it
    // (clear of the log itself); felling its competitors also opens the canopy there. Otherwise: a crop tree in the
    // camera-side (southern) front rows with natural deadwood (snag or log) a few metres away.
    const logs = d.deadwood.logs || [];
    const logPoint = (p, f) => ({ x: p.xM + Math.cos(p.yawRad || 0) * f * (p.lengthM || 0), z: p.zM + Math.sin(p.yawRad || 0) * f * (p.lengthM || 0) });
    const edgeDist = (x, z) => Math.min(x - minX, maxX - x, z - minZ, maxZ - z);
    const logEdge = (p) => Math.min(...[-0.4, -0.2, 0, 0.2, 0.4].map((f) => { const q = logPoint(p, f); return edgeDist(q.x, q.z); }));
    const logDist = (t, p) => {
      const half = (p.lengthM || 0) / 2;
      const ux = Math.cos(p.yawRad || 0), uz = Math.sin(p.yawRad || 0);
      const s = Math.max(-half, Math.min(half, (t.xm - p.xM) * ux + (t.zm - p.zM) * uz));
      return Math.hypot(t.xm - (p.xM + ux * s), t.zm - (p.zM + uz * s));
    };
    const targetLog = logs.length ? logs.slice().sort((a, b) => logEdge(a) - logEdge(b))[0] : null;
    let best = null, bestScore = Infinity;
    for (const e of all) {
      const t = e.t;
      let score;
      if (targetLog) {
        const nearLog = logDist(t, targetLog);
        if (nearLog < 2.5 || nearLog > 6) continue;
        score = Math.abs(nearLog - 4) + Math.max(0, edgeDist(t.xm, t.zm)) * 0.5;
      } else {
        if (t.xm < minX + 4 || t.xm > maxX - 4) continue;
        const south = (t.zm - minZ) / Math.max(1, maxZ - minZ);
        if (south > 0.3) continue;
        const near = dw.length ? Math.min(...dw.map((p) => Math.hypot(p.xM - t.xm, p.zM - t.zm))) : 99;
        score = Math.abs(near - 5) * 2 + south * 10;
      }
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best ? { treeId: best.t.treeId, areaId: best.areaId, xm: best.t.xm, zm: best.t.zm, heightM: best.t.heightM,
      y: (best.t.elevationM || 0) + best.t.heightM * 0.38, deadwoodVisible: dw.length,
      targetLog: targetLog ? { id: targetLog.id, xM: targetLog.xM, zM: targetLog.zM, edgeDistM: Number(logEdge(targetLog).toFixed(2)) } : null } : null;
  })()`);
  await evaluate(cdp, `(() => {
    const el = document.getElementById('quick-id');
    el.value = ${JSON.stringify(cropPick.treeId)};
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  })()`);
  await waitFor(cdp, inspShows(cropPick.treeId), 'crop candidate selected');
  await clickEl(cdp, '#crop-button');
  await waitFor(cdp, `(async () => (${STORE}).state.view.areas.find((a) => a.areaId === ${JSON.stringify(cropPick.areaId)}).cropTreeIds.includes(${JSON.stringify(cropPick.treeId)}))()`, 'mixed Crop Tree marked');
  await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]').length > 0", 'mixed competitor checkboxes');
  // Up to 5 nearest competitors: a heavier crown thinning opens a gap in the closed canopy onto the nearby deadwood.
  const compIds = await evaluate(cdp, "[...document.querySelectorAll('#competition-content [data-draft]')].slice(0, 5).map((e) => e.getAttribute('data-draft'))");
  for (const cid of compIds) await clickEl(cdp, `#competition-content [data-draft="${cid}"]`);
  await waitFor(cdp, "!document.getElementById('add-form').hidden", 'mixed Add to Fell plan button');
  await clickEl(cdp, '#add-button');
  await waitFor(cdp, `(async () => (${STORE}).state.view.pending.length >= ${compIds.length})()`, 'mixed Pending Fell queued');
  await clickEl(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "!document.getElementById('approve').disabled", 'mixed Approve enabled');
  await clickEl(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('execute').disabled", 'mixed Execute enabled');
  await clickEl(cdp, '#execute');
  await waitFor(cdp, "document.getElementById('execute-dialog')?.open === true", 'mixed Execute confirm dialog');
  await clickEl(cdp, '#execute-confirm');
  await waitFor(cdp, `(async () => !(${STORE}).state.view.approved && (${STORE}).state.view.pending.length === 0)()`, 'mixed Work Plan executed');
  await sleep(300);
  const selectionCleared = await clearTreeSelection(cdp);
  const dwDiag = await evaluate(cdp, `(async () => {
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    return { counts: d.counts, deadwood: d.deadwood, webglErrors: d.webglErrors };
  })()`);
  const nearbyDw = [...dwDiag.deadwood.snags, ...dwDiag.deadwood.logs]
    .map((p) => ({ ...p, dist: Math.hypot(p.xM - cropPick.xm, p.zM - cropPick.zm) }))
    .sort((a, b) => a.dist - b.dist)[0] || null;
  check(dwDiag.counts.stumps >= compIds.length && compIds.length >= 1 && dwDiag.counts.cropHalos >= 1 &&
    // Branch stubs are procedural (fallback species only); supplied snag / log assets (V2 or workshop) model their own.
    (dwDiag.counts.snags + dwDiag.counts.fallenLogs) >= 1 &&
    (dwDiag.counts.deadwoodBranches >= 1 || dwDiag.counts.assetSnags + dwDiag.counts.assetLogs + (dwDiag.counts.workshopSnags || 0) + (dwDiag.counts.workshopLogs || 0) >= 1) &&
    dwDiag.webglErrors === 0,
    `E07 Crop Tree halo + ${compIds.length} felled competitors as cut stumps + natural deadwood in the mixed stand ` +
    `(crop=${cropPick.treeId}, stumps=${dwDiag.counts.stumps}, snags=${dwDiag.counts.snags}, logs=${dwDiag.counts.fallenLogs}, deadwoodBranches=${dwDiag.counts.deadwoodBranches}, cropHalos=${dwDiag.counts.cropHalos}, selectionCleared=${selectionCleared}, nearestDeadwood=${nearbyDw ? nearbyDw.dist.toFixed(1) + ' m' : 'none'})`);
  if (saveShots) {
    // Search camera angles (polar 36-44 deg, any azimuth) around the crop tree, its felled-competitor stumps, the
    // nearest fallen log and the nearest snag; keep the view where most of them are actually unoccluded (real raycast
    // picks at their projected points), then zoom in as far as that still holds. Screenshot framing only.
    // Dismiss the year-event notice first so the map canvas has its full height.
    await evaluate(cdp, "(() => { document.querySelectorAll('[data-alert-action=\"dismiss\"]').forEach((b) => b.click()); if (document.activeElement) document.activeElement.blur(); })()");
    await sleep(500);
    const shot = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const rect = canvas.getBoundingClientRect();
      const area = st.state.view.areas.find((a) => a.areaId === ${JSON.stringify(cropPick.areaId)});
      const crop = area.trees.find((t) => t.treeId === ${JSON.stringify(cropPick.treeId)});
      const ground = crop.elevationM || 0;
      const dw = d.deadwood;
      const near = (list, maxD) => list.map((p) => ({ ...p, dist: Math.hypot(p.xM - crop.xm, p.zM - crop.zm) }))
        .filter((p) => p.dist <= maxD).sort((a, b) => a.dist - b.dist)[0] || null;
      const targetLogId = ${JSON.stringify(cropPick.targetLog ? cropPick.targetLog.id : null)};
      const log = (dw.logs || []).find((l) => targetLogId !== null && l.id === targetLogId) || near(dw.logs || [], 14);
      const snag = near(dw.snags || [], 12);
      const snagRec = snag ? st.state.view.areas.flatMap((a) => a.trees || []).find((t) => t.treeId === snag.id) : null;
      const snagH = snagRec && snagRec.heightM > 0 ? snagRec.heightM : 6;
      const stumpIds = new Set(${JSON.stringify(compIds)});
      const stumps = (dw.stumps || []).filter((s) => stumpIds.has(s.id));
      const logPts = log ? [-0.38, -0.19, 0, 0.19, 0.38].map((f) => ({
        x: log.xM + Math.cos(log.yawRad) * f * log.lengthM,
        z: log.zM + Math.sin(log.yawRad) * f * log.lengthM,
        y: log.elevationM + log.radiusM * 1.8,
      })) : [];
      const ringR = Math.max((crop.crownRadiusM || 2) * 1.02, 1.05) * 1.02;
      const onCanvas = (p) => p && p.clientX > rect.left + 4 && p.clientX < rect.right - 4 && p.clientY > rect.top + 4 && p.clientY < rect.bottom - 4 &&
        document.elementFromPoint(p.clientX, p.clientY) === canvas;
      // A point is visible when it is on the canvas (not under a HUD panel) and no other tree is hit in front of it.
      const visibleAt = (x, y, z, ownId) => {
        const p = d.projectWorldToClient(x, y, z);
        if (!onCanvas(p)) return false;
        const hit = d.hitTestClientPoint(p.clientX, p.clientY);
        return !hit || hit.hitKind !== 'tree' || hit.treeId === ownId;
      };
      const evalFrame = () => {
        const top = d.projectWorldToClient(crop.xm, ground + crop.heightM + 0.35, crop.zm);
        const r = {
          logPoints: logPts.filter((q) => visibleAt(q.x, q.y, q.z, null)).length,
          stumps: stumps.filter((s) => visibleAt(s.xM, s.elevationM + 0.35, s.zM, s.id)).length,
          groundRing: [0, 1, 2, 3, 4, 5].filter((k) => visibleAt(crop.xm + Math.cos(k * Math.PI / 3) * ringR, ground + 0.1, crop.zm + Math.sin(k * Math.PI / 3) * ringR, crop.treeId)).length,
          canopyHaloInFrame: Boolean(onCanvas(top) && top.ndcY < 0.92),
          canopyHaloNdcY: top ? Number(top.ndcY.toFixed(3)) : null,
          snagPoints: snag ? [0.3, 0.5, 0.7].filter((f) => visibleAt(snag.xM, snag.elevationM + snagH * f, snag.zM, snag.id)).length : 0,
        };
        r.score = r.logPoints * 3 + r.stumps * 2 + r.groundRing + (r.canopyHaloInFrame ? 5 : 0) + r.snagPoints * 2;
        return r;
      };
      const pts = [{ xM: crop.xm, zM: crop.zm }, ...stumps];
      if (log) pts.push(log);
      if (snag) pts.push(snag);
      const tx = pts.reduce((a, q) => a + q.xM, 0) / pts.length;
      const tz = pts.reduce((a, q) => a + q.zM, 0) / pts.length;
      const ty = ground + crop.heightM * 0.3;
      let best = null;
      // 35-45 deg is the default viewing band; steeper 28-32 deg views (reachable by orbiting) are allowed but penalised
      // so they only win when the closed canopy hides the deadwood from every 35-45 deg view.
      for (const polarDeg of [40, 36, 44, 32, 28, 22, 16]) {
        for (let azimuthDeg = 22; azimuthDeg < 382; azimuthDeg += 30) {
          d.frameWorldPoint(tx, ty, tz, { zoom: 3.2, polarDeg, azimuthDeg, render: false });
          const r = evalFrame();
          const outsideBand = Math.max(0, 35 - polarDeg, polarDeg - 45);
          const pref = r.score - outsideBand * 0.4 - Math.abs(polarDeg - 40) * 0.01 - Math.min(Math.abs(azimuthDeg - 22), 360 - Math.abs(azimuthDeg - 22)) * 0.001;
          if (!best || pref > best.pref) best = { polarDeg, azimuthDeg, zoom: 3.2, pref, eval: r };
        }
      }
      // Re-centre on the screen bounding box of the key features and zoom it to fill the HUD-free part of the canvas,
      // so thin ground-level deadwood is large enough to read; keep that only while every feature stays visible.
      const base = best.eval;
      const keeps = (r) => r.logPoints >= Math.min(3, base.logPoints) && r.stumps >= Math.min(2, base.stumps) &&
        r.groundRing >= Math.min(2, base.groundRing) && r.snagPoints >= Math.min(1, base.snagPoints) && r.canopyHaloInFrame === base.canopyHaloInFrame;
      // Bounding-box points: the log's middle stretch, the stumps, the ground ring, the canopy-top halo and the snag's
      // middle (the full snag height and log tips may run off-frame; visibility is still checked by keeps()).
      const keyPts = [
        ...logPts,
        ...stumps.map((s) => ({ x: s.xM, y: s.elevationM + 0.4, z: s.zM })),
        ...[0, 1, 2, 3, 4, 5].map((k) => ({ x: crop.xm + Math.cos(k * Math.PI / 3) * ringR, y: ground, z: crop.zm + Math.sin(k * Math.PI / 3) * ringR })),
        { x: crop.xm, y: ground + crop.heightM + 1.2, z: crop.zm },
        ...(snag ? [{ x: snag.xM, y: snag.elevationM + snagH * 0.5, z: snag.zM }] : []),
      ];
      const safe = { left: rect.left + 210, right: rect.right - 40, top: rect.top + 50, bottom: rect.bottom - 30 };
      // Pass 0 picks the zoom that fits the bounding box (its size scales linearly with zoom); every pass re-centres it
      // at the current zoom, because an orthographic zoom scales about the canvas centre, not the safe-area centre.
      let fx = tx, fz = tz, zoomFit = best.zoom;
      for (let pass = 0; pass < 3; pass++) {
        d.frameWorldPoint(fx, ty, fz, { zoom: zoomFit, polarDeg: best.polarDeg, azimuthDeg: best.azimuthDeg, render: false });
        const sp = keyPts.map((q) => d.projectWorldToClient(q.x, q.y, q.z));
        const bx0 = Math.min(...sp.map((p) => p.clientX)), bx1 = Math.max(...sp.map((p) => p.clientX));
        const by0 = Math.min(...sp.map((p) => p.clientY)), by1 = Math.max(...sp.map((p) => p.clientY));
        // Screen Jacobian of a ground-plane target shift (moving the target by +1 m moves points by -J px).
        const o = d.projectWorldToClient(fx, ty, fz), ex = d.projectWorldToClient(fx + 1, ty, fz), ez = d.projectWorldToClient(fx, ty, fz + 1);
        const j11 = ex.clientX - o.clientX, j12 = ez.clientX - o.clientX, j21 = ex.clientY - o.clientY, j22 = ez.clientY - o.clientY;
        const det = j11 * j22 - j12 * j21;
        if (Math.abs(det) < 1e-6) break;
        const wantX = (bx0 + bx1) / 2 - (safe.left + safe.right) / 2;
        const wantY = (by0 + by1) / 2 - (safe.top + safe.bottom) / 2;
        fx += (j22 * wantX - j12 * wantY) / det;
        fz += (-j21 * wantX + j11 * wantY) / det;
        if (pass === 0) {
          const fit = Math.min((safe.right - safe.left) / Math.max(1, bx1 - bx0), (safe.bottom - safe.top) / Math.max(1, by1 - by0));
          zoomFit = Math.min(8, zoomFit * fit * 0.94);
        }
      }
      d.frameWorldPoint(fx, ty, fz, { zoom: zoomFit, polarDeg: best.polarDeg, azimuthDeg: best.azimuthDeg, render: false });
      const fitted = evalFrame();
      if (keeps(fitted)) best = { ...best, zoom: Number(zoomFit.toFixed(3)), eval: fitted, tx: fx, tz: fz };
      const finalX = best.tx !== undefined ? best.tx : tx;
      const finalZ = best.tz !== undefined ? best.tz : tz;
      return { target: { xM: finalX, y: ty, zM: finalZ }, polarDeg: best.polarDeg, azimuthDeg: best.azimuthDeg, zoom: best.zoom, visibility: best.eval,
        logId: log ? log.id : null, snagId: snag ? snag.id : null, stumpIds: stumps.map((s) => s.id), logPointsTotal: logPts.length };
    })()`);
    await frameWorldPoint(cdp, shot.target.xM, shot.target.y, shot.target.zM, { zoom: shot.zoom, polarDeg: shot.polarDeg, azimuthDeg: shot.azimuthDeg });
    await saveScreenshot(cdp, 'stumps-deadwood-and-crop-ring-1920x1080.png');
    console.log(`SHOTINFO stumps-deadwood-and-crop-ring ${JSON.stringify(shot)}`);
    telemetry.mixedStand.deadwoodShot = shot;
    telemetry.mixedStand.deadwoodScene_screen = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const area = st.state.view.areas.find((a) => a.areaId === ${JSON.stringify(cropPick.areaId)});
      const tr = area.trees.find((t) => t.treeId === ${JSON.stringify(cropPick.treeId)});
      const top = d.projectWorldToClient(tr.xm, (tr.elevationM || 0) + tr.heightM + 0.35, tr.zm);
      const base = d.projectWorldToClient(tr.xm, (tr.elevationM || 0), tr.zm);
      const hitTop = d.hitTestClientPoint(top.clientX, top.clientY + 6);
      return { heightM: tr.heightM, top, base, hitTop: hitTop ? hitTop.treeId : null, camera: d.camera };
    })()`);
  }
  telemetry.mixedStand.deadwoodScene = { cropPick, compIds, counts: dwDiag.counts, nearestDeadwood: nearbyDw, positions: dwDiag.deadwood };

  // Scots pine (Scots pine + Sitka preset) renders from its supplied Pass 3 assets; Downy birch + Common alder (Wet Valley
  // preset) keep their procedural fallback silhouettes. Both through the existing preset create API. The pine preset waits
  // for pine asset readiness and runs the Scots pine phase (E10-E14) before moving on.
  const fb = {};
  const fbSpecies = [];
  let fbWebglErrors = 0;
  let pineRenderPath = null;
  let pineCrownBuilder = null;
  let pineGatePassed = false;
  // First hard-gate failure of any stage (initial gate, E10 abort, second gate, remount, E14). Must stay null for E08.
  let pineGateFailure = null;
  for (const presetId of ['fm-064-scots-pine-sitka-two-zone-v1', 'fm-064-wet-valley-birch-alder-v1']) {
    await clickEl(cdp, '#view-mode-2d');
    await wait2DReady(cdp, 'back to 2D before ' + presetId);
    await createPlotStrict(cdp, flatUrl, { choice: 'preset', presetId }, presetId);
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, presetId + ' 2.5D mount');
    const isPinePreset = presetId === 'fm-064-scots-pine-sitka-two-zone-v1';
    // Pine preset: the hard supplied-asset precondition must hold before any pine evidence. On failure E08 fails and
    // E10-E14 are skipped (recorded as a failure), and the run continues with the next preset.
    let pineGateOk = false;
    if (isPinePreset) {
      try {
        await waitPineAssetsReady(cdp, presetId);
        pineGateOk = true;
        pineGatePassed = true;
      } catch (err) {
        if (!pineGateFailure) pineGateFailure = 'initial gate: ' + (err && err.message ? err.message : err);
        check(false, `E10 Scots pine supplied-asset precondition failed; E11-E14 not run: ${err && err.message ? err.message : err}`);
      }
    }
    const fbDiag = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const pine = d.species.find((s) => s.speciesId === 'scots-pine') || null;
      return { bySpecies: d.counts.bySpecies, species: d.species.map((s) => s.speciesId + ':' + s.renderPath + ':' + s.crownBuilder), webglErrors: d.webglErrors,
        pineRenderPath: pine ? pine.renderPath : null, pineCrownBuilder: pine ? pine.crownBuilder : null };
    })()`);
    for (const [k, v] of Object.entries(fbDiag.bySpecies || {})) fb[k] = (fb[k] || 0) + v;
    fbSpecies.push(...fbDiag.species);
    fbWebglErrors += fbDiag.webglErrors;
    if (isPinePreset) {
      pineRenderPath = fbDiag.pineRenderPath;
      pineCrownBuilder = fbDiag.pineCrownBuilder;
      if (pineGateOk) {
        try {
          await runPinePhase(cdp, presetId);
        } catch (err) {
          // runPinePhase throws on a failed E10, second gate, remount precondition or final gate: no further pine evidence,
          // and the failing stage is carried into the E08 verdict.
          if (!pineGateFailure) pineGateFailure = 'pine phase: ' + (err && err.message ? err.message : err);
          check(false, `Scots pine phase aborted, remaining E1x pine checks not run: ${err && err.message ? err.message : err}`);
        }
      }
    }
  }
  check((fb['scots-pine'] || 0) > 0 && pineGatePassed && pineGateFailure === null && pineRenderPath === 'asset' && pineCrownBuilder === 'asset:scots-pine:Crown' &&
    (fb['downy-birch'] || 0) > 0 && (fb['common-alder'] || 0) > 0 && fbWebglErrors === 0,
    `E08 Scots pine renders from supplied assets (hard precondition ${pineGatePassed && pineGateFailure === null ? 'met' : 'NOT met'}${pineGateFailure ? ', failed stage = ' + pineGateFailure : ''};${pineRenderPath}, ${pineCrownBuilder}); Downy birch and Common alder fallback silhouettes render; zero WebGL errors (${JSON.stringify(fb)}; ${JSON.stringify([...new Set(fbSpecies)])})`);

  // Mixed-phase hygiene: zero WebGL errors from the context itself, zero console/CSP errors, zero external requests.
  audit.collect();
  const glErr = await evaluate(cdp, `(() => {
    const c = document.querySelector('#view25d-host canvas.view25d-canvas');
    const gl = c ? c.getContext('webgl2') : null;
    return gl ? gl.getError() : -1;
  })()`);
  const external = audit.bad.filter((b) => /EXTERNAL/.test(b));
  check(glErr === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0 && external.length === 0,
    `E09 Phase E: gl.getError()=${glErr} (0 = NO_ERROR), console errors=${audit.consoleIssues.length}, CSP=${audit.csp.length}, external requests=${external.length}`);
}

// ---- Phase W: workshop deadwood / regen packs on real engine records (task view25d-deadwood-regen-v1) ----
async function apiFenced(cdp, path, body) {
  const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const fence = { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision };
  const r = await fetchJson(cdp, path, { ...body, fence });
  const refusal = r.payload && r.payload.refusal;
  if (r.status !== 200 || (refusal && refusal.code)) throw new Error(path + ' HTTP ' + r.status + ' refusal ' + JSON.stringify(refusal || (r.payload && (r.payload.notice || r.payload.error)) || null).slice(0, 400));
  return r.payload;
}
// UI Redesign Slice 2 replaced the modal Work Plan sheet (and its #plan-close button) with a tab of the right-hand panel;
// body[data-plan-overlay] still marks the tab as on screen. A player leaves it by choosing the Tree tab.
async function closePlanOverlay(cdp) {
  if (await evaluate(cdp, "document.body.getAttribute('data-plan-overlay') === 'open'")) {
    await clickEl(cdp, '[data-pane-button="tree"]');
    await waitFor(cdp, "document.body.getAttribute('data-plan-overlay') !== 'open'", 'Work Plan overlay closed');
    await sleep(200);
  }
}
// Approve and Execute through the real Work Plan UI (as a player would).
async function approveAndExecute(cdp) {
  await clickEl(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "!document.getElementById('approve').disabled", 'Approve enabled');
  await clickEl(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('execute').disabled", 'Execute enabled');
  await sleep(300);
  await clickEl(cdp, '#execute');
  await waitFor(cdp, "document.getElementById('execute-dialog')?.open === true", 'Execute confirm dialog');
  await clickEl(cdp, '#execute-confirm');
  await waitFor(cdp, `(async () => !(${STORE}).state.view.approved)()`, 'Work Plan executed', 60000);
  await sleep(500);
  await closePlanOverlay(cdp);
}
async function waitWorkshopPacksReady(cdp, label, timeoutMs = 30000) {
  await waitFor(cdp, `(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics(); return d && d.assets && d.assets.deadwoodPack && d.assets.regenPack &&
    d.assets.deadwoodPack.state === 'ready' && d.assets.regenPack.state === 'ready' && d.workshop && d.workshop.deadwood.state === 'ready' && d.workshop.regen.state === 'ready'; })()`,
    label + ': workshop packs ready', timeoutMs);
}

async function runWorkshopPhase(cdp, audit) {
  await cdp.send('Page.navigate', { url: flatUrl });
  await sleep(300);
  await wait2DReady(cdp, 'fresh page before workshop stand');
  const opts = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;
  const builder = { ...opts.builder.defaultRecipe, template: 'Rectangle', widthM: 60, depthM: 48, laneCount: 3, moisturePattern: 'StreamCorridor',
    corridorWidthM: 8, startAgeYears: 25, stockingStemsPerHectare: 800, seed: 20261204 };
  await createPlotStrict(cdp, flatUrl, { choice: 'custom', builder }, 'workshop custom woodland');
  // Six living trees of the focused rack to fell, and two open points for planting (one with a shelter).
  const plan = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const living = a.trees.filter((t) => t.isLiving);
    const xs = a.polygon.map((p) => p.xm), zs = a.polygon.map((p) => p.zm);
    const minX = Math.min(...xs) + 2, maxX = Math.max(...xs) - 2, minZ = Math.min(...zs) + 2, maxZ = Math.max(...zs) - 2;
    const fell = living.filter((t, i) => i % Math.max(1, Math.floor(living.length / 6)) === 0).slice(0, 6).map((t) => ({ treeId: t.treeId, speciesId: st.speciesOf(t.treeId) }));
    const fellIds = new Set(fell.map((f) => f.treeId));
    const standing = living.filter((t) => !fellIds.has(t.treeId));
    const c = [];
    for (let x = minX; x <= maxX; x += 0.5) for (let z = minZ; z <= maxZ; z += 0.5) c.push({ x, z, d: Math.min(...standing.map((t) => Math.hypot(t.xm - x, t.zm - z))) });
    c.sort((p, q) => q.d - p.d);
    const pts = [c[0]];
    for (const p of c) { if (pts.length >= 2) break; if (Math.hypot(pts[0].x - p.x, pts[0].z - p.z) > 6) pts.push(p); }
    return { areaId: a.areaId, fell, pts };
  })()`);
  for (const f of plan.fell) await apiFenced(cdp, 'api/multi/pending/add', { areaId: plan.areaId, treeId: f.treeId, reason: 'Workshop asset check' });
  await apiFenced(cdp, 'api/multi/plant/add', { areaId: plan.areaId, speciesId: 'scots-pine', xM: plan.pts[0].x, zM: plan.pts[0].z });
  await apiFenced(cdp, 'api/multi/plant/add', { areaId: plan.areaId, speciesId: 'sessile-oak', xM: plan.pts[1].x, zM: plan.pts[1].z });
  await apiFenced(cdp, 'api/multi/shelter/add', { areaId: plan.areaId, xM: plan.pts[1].x, zM: plan.pts[1].z });
  await cdp.send('Page.navigate', { url: flatUrl });
  await sleep(300);
  await wait2DReady(cdp, 'workshop plan reloaded');
  await approveAndExecute(cdp);
  const engine = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const a = st.state.view.areas.find((x) => x.areaId === st.state.areaId);
    const eco = st.state.ecology || {};
    return {
      felled: (a.trees || []).filter((t) => !t.isLiving).map((t) => t.treeId),
      // Engine felling year of each Felled scene item (the value the MapFrame passes through read-only as deathYear).
      felledYears: Object.fromEntries(st.sceneOf(a.areaId).filter((i) => i.status === 'Felled').map((i) => [i.treeId, i.deathYear])),
      ecologicalYear: st.state.view.source.ecologicalYear,
      planted: (eco.planted || []).filter((j) => j.isActive).map((j) => ({ id: j.juvenileId, sp: j.speciesId, h: j.heightM })),
      shelters: (eco.shelters || []).map((s) => ({ id: s.shelterId, juv: s.juvenileId, eff: s.isEffective })),
    };
  })()`);
  telemetry.workshop = { plan, engine };

  await clickEl(cdp, '#view-mode-25d');
  await wait25DReady(cdp, 'workshop 2.5D mount');
  let packsReady = true;
  try { await waitWorkshopPacksReady(cdp, 'workshop'); } catch (err) { packsReady = false; telemetry.workshop.packError = String(err && err.message ? err.message : err); }
  const w1 = await evaluate(cdp, `(async () => {
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    const tex = [...d.assets.deadwoodPack.textures, ...d.assets.regenPack.textures];
    return { dw: d.assets.deadwoodPack.state, rg: d.assets.regenPack.state, textures: tex.length, decoded: tex.filter((t) => t.decoded).length,
      dwMs: d.assets.deadwoodPack.textureReadyMs, rgMs: d.assets.regenPack.textureReadyMs, packRebuilds: d.assets.packRebuilds,
      materials: [...d.assets.deadwoodPack.materials, ...d.assets.regenPack.materials], modelMaterials: d.assets.regenPack.modelMaterials || [],
      webglErrors: d.webglErrors };
  })()`);
  check(packsReady && w1.dw === 'ready' && w1.rg === 'ready' && w1.textures === 12 && w1.decoded === 12 && w1.webglErrors === 0,
    `W01 workshop deadwood + regen packs ready in the browser: 12/12 embedded textures decoded (deadwood ${w1.dwMs} ms, regen ${w1.rgMs} ms after mount), packRebuilds=${w1.packRebuilds}, materials ${w1.materials.map((m) => m.name + (m.alphaTest ? '@' + m.alphaTest : '')).join(', ')}`);

  const w2 = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    const wk = d.workshop;
    const visible = new Set(st.state.view.areas.map((a) => a.areaId));
    // Drawn instances per workshop model: the p0 batch of each model holds one instance per drawn record (mesh catalog).
    const drawn = {};
    for (const m of d.meshes || []) {
      const hit = /^workshop-(sapling|shelter):([^:]+):p0$/.exec(m.name);
      if (hit) drawn[hit[2]] = { count: m.count, material: m.material };
    }
    return { counts: d.counts, deadwood: wk.deadwood, regen: wk.regen, snagLod: wk.snagLod, drawn,
      stumpIds: wk.samples.stumps.map((s) => s.treeId), brash: wk.samples.brash, brashOmitted: wk.samples.brashOmitted, saplings: wk.samples.saplings,
      shelters: wk.samples.shelters, shelterMg: d.management.shelters.map((s) => ({ id: s.shelterId, eff: s.effective })), areaId: st.state.areaId };
  })()`);
  const felledSet = new Set(engine.felled);
  const coniferFelled = plan.fell.filter((f) => f.speciesId === 'sitka-spruce' || f.speciesId === 'scots-pine').length;
  check(engine.felled.length === plan.fell.length && w2.counts.workshopStumps >= plan.fell.length && plan.fell.every((f) => w2.stumpIds.includes(f.treeId)) &&
    w2.stumpIds.every((id) => felledSet.has(id) || !id.startsWith(plan.areaId)) && w2.brash.length + w2.deadwood.brashSkipped >= coniferFelled &&
    w2.brash.every((b) => felledSet.has(b.treeId) && b.distanceM >= 1.2 && b.distanceM <= 1.8),
    `W02 every engine Felled stem draws a workshop stump (${w2.counts.workshopStumps}: ${JSON.stringify(w2.deadwood.stumps)}), conifer stems get a brash mat beside them (${w2.brash.length} mats, ${w2.deadwood.brashSkipped} skipped; ${JSON.stringify(w2.deadwood.brash)})`);
  const freshOk = coniferFelled > 0 && w2.brash.length > 0 && w2.deadwood.brashHistorical === 0 && w2.counts.brashMats === w2.brash.length &&
    w2.brash.every((b) => Number.isFinite(b.deathYear) && b.deathYear === engine.felledYears[b.treeId] && b.deathYear >= engine.ecologicalYear - 1);
  check(freshOk,
    `W02b brash only for fresh fellings: every drawn mat's MapFrame deathYear equals the engine scene deathYear and is within one year of ecological year ${engine.ecologicalYear} (${JSON.stringify(w2.brash.map((b) => [b.treeId, b.deathYear]))}); historical ${w2.deadwood.brashHistorical}`);
  const shelterAgree = engine.shelters.length === w2.shelters.length && engine.shelters.every((s) => w2.shelters.some((x) => x.shelterId === s.id && x.isEffective === (s.eff === true)));
  const saplingAgree = engine.planted.length === w2.saplings.length && engine.planted.every((j) => w2.saplings.some((x) => x.juvenileId === j.id && Math.abs(x.heightM - j.h) < 1e-6 && Math.abs(x.scale - j.h / 1.5) < 1e-3));
  // Drawn sapling batches (not diagnostic records): per sapling model, the p0 batch instance count equals the engine's
  // planted juveniles of that species, and the juvenile inside an active shelter is among them.
  const SAPLING_KEY = { 'sitka-spruce': 'sapling-sitka', 'scots-pine': 'sapling-pine', 'sessile-oak': 'sapling-oak', beech: 'sapling-beech' };
  const expectedByKey = {};
  for (const j of engine.planted) { const k = SAPLING_KEY[j.sp]; if (k) expectedByKey[k] = (expectedByKey[k] || 0) + 1; }
  const drawnSaplings = Object.entries(w2.drawn).filter(([k]) => k.startsWith('sapling-'));
  const batchesAgree = Object.keys(expectedByKey).length > 0 && Object.entries(expectedByKey).every(([k, n]) => w2.drawn[k] && w2.drawn[k].count === n) &&
    drawnSaplings.every(([k]) => expectedByKey[k] > 0) && drawnSaplings.reduce((n, [, v]) => n + v.count, 0) === engine.planted.length &&
    w2.counts.workshopSaplings === engine.planted.length;
  const activeShelters = engine.shelters.filter((s) => s.eff === true);
  const shelteredSamples = activeShelters.map((s) => w2.saplings.find((x) => x.juvenileId === s.juv)).filter(Boolean);
  const shelteredDrawn = activeShelters.length > 0 && shelteredSamples.length === activeShelters.length &&
    shelteredSamples.every((x) => x.insideActiveShelter === true && w2.drawn[x.modelKey] && w2.drawn[x.modelKey].count >= 1) &&
    w2.regen.saplingsInsideActiveShelter === activeShelters.length;
  const activeTube = w2.drawn['tree-shelter-active'];
  const tubeMat = w1.modelMaterials.find((m) => activeTube && m.name === activeTube.material);
  const tubeTranslucent = Boolean(activeTube && activeTube.count === activeShelters.length && tubeMat && tubeMat.transparent === true &&
    Math.abs(tubeMat.opacity - 0.55) < 1e-6 && tubeMat.depthWrite === false) &&
    (!w2.drawn['tree-shelter-expired'] || w1.materials.some((m) => m.name === w2.drawn['tree-shelter-expired'].material && m.transparent === false));
  check(saplingAgree && shelterAgree && batchesAgree && shelteredDrawn && tubeTranslucent && w2.counts.workshopShelters === engine.shelters.length,
    `W03 planted juveniles are DRAWN as species sapling instances at engine height / 1.5 (batches ${JSON.stringify(Object.fromEntries(drawnSaplings.map(([k, v]) => [k, v.count])))} = engine ${JSON.stringify(expectedByKey)}; ${JSON.stringify(w2.saplings.map((x) => [x.speciesId, x.heightM, x.scale, x.insideActiveShelter]))}); the sapling inside the active shelter is drawn (${shelteredSamples.map((x) => x.speciesId + ' ' + x.heightM.toFixed(2) + ' m').join(', ')}) through a translucent tube (${activeTube ? activeTube.material : 'none'} opacity ${tubeMat ? tubeMat.opacity : '?'}, depthWrite ${tubeMat ? tubeMat.depthWrite : '?'}); shelters follow engine isEffective (${JSON.stringify(engine.shelters)})`);

  await evaluate(cdp, `(() => { const s = document.getElementById('overlay-select'); s.value = 'undergrowth'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await waitFor(cdp, `(async () => (${STORE}).state.overlay === 'undergrowth')()`, 'Undergrowth overlay on');
  await sleep(600);
  const w4 = await evaluate(cdp, `(async () => {
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    return { ug: d.workshop.regen.undergrowth, mg: { bramble: d.management.undergrowth.bramble, bracken: d.management.undergrowth.bracken },
      inside: d.workshop.samples.undergrowth.every((u) => u.insideCell), n: d.counts.undergrowthPatches };
  })()`);
  check(w4.ug.bramble === w4.mg.bramble && w4.ug.bracken === w4.mg.bracken && w4.n === w4.mg.bramble + w4.mg.bracken && w4.inside,
    `W04 undergrowth patches exactly on the engine's supplied cells with cover (bramble ${w4.ug.bramble} = ${w4.mg.bramble} cells, bracken ${w4.ug.bracken} = ${w4.mg.bracken} cells), each inside its cell`);
  if (saveShots && w2.brash.length) {
    const b = w2.brash[0];
    await frameWorldPoint(cdp, b.xM, 0.3, b.zM, { zoom: 6 });
    await saveScreenshot(cdp, `W-workshop-stump-brash-undergrowth-${vpW}x${vpH}.png`);
  }
  await evaluate(cdp, `(() => { const s = document.getElementById('overlay-select'); s.value = 'off'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await waitFor(cdp, `(async () => (${STORE}).state.overlay === 'off')()`, 'overlay off');
  await sleep(600);
  const w5 = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().counts.undergrowthPatches)()`);
  check(w5 === 0, `W05 with the overlay off the engine supplies no undergrowth cells and no patch is drawn (${w5})`);
  if (saveShots && w2.saplings.length) {
    const sp = w2.saplings[0];
    await frameWorldPoint(cdp, sp.xM, 0.5, sp.zM, { zoom: 7 });
    await saveScreenshot(cdp, `W-workshop-sapling-shelter-${vpW}x${vpH}.png`);
  }
  // W07: advance until every felling is three ecological years old; the same Felled stems keep their stumps but no longer
  // draw brash (historical fellings), and the omissions say why.
  const lastFelling = Math.max(...plan.fell.map((f) => engine.felledYears[f.treeId]));
  const targetYear = lastFelling + 3;
  let yearNow = engine.ecologicalYear;
  while (yearNow < targetYear) {
    await clickEl(cdp, '#advance');
    await waitFor(cdp, `document.getElementById('year-value')?.textContent?.trim() === '${yearNow + 1}'`, 'workshop advance to Year ' + (yearNow + 1), 90000);
    yearNow += 1;
  }
  await waitWorkshopPacksReady(cdp, 'workshop after advance');
  await sleep(400);
  const w7 = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const d = (${ADAPTER}).getActiveView25dDiagnostics();
    return { year: st.state.view.source.ecologicalYear, counts: d.counts, deadwood: d.workshop.deadwood, brash: d.workshop.samples.brash,
      omitted: d.workshop.samples.brashOmitted, stumpIds: d.workshop.samples.stumps.map((s) => s.treeId), webglErrors: d.webglErrors };
  })()`);
  const plannedConifers = plan.fell.filter((f) => f.speciesId === 'sitka-spruce' || f.speciesId === 'scots-pine').map((f) => f.treeId);
  check(Number.isFinite(lastFelling) && w7.year === targetYear && w7.counts.brashMats === 0 && w7.brash.length === 0 && w7.deadwood.brashHistorical >= plannedConifers.length &&
    plannedConifers.every((id) => w7.omitted.some((o) => o.treeId === id && o.reason === 'historical' && o.deathYear === engine.felledYears[id] && o.deathYear <= w7.year - 2)) &&
    plan.fell.every((f) => w7.stumpIds.includes(f.treeId)) && w7.webglErrors === 0,
    `W07 historical fellings draw no brash: at Year ${w7.year} (fellings in Year ${lastFelling}) brash mats ${w7.counts.brashMats}, ${w7.deadwood.brashHistorical} omitted as historical (${JSON.stringify(w7.omitted.slice(0, 6).map((o) => [o.treeId, o.deathYear, o.reason]))}); all ${plan.fell.length} stumps still drawn`);

  // Two view switches: the pack resources belong to the mount, so the GPU geometry / texture totals return to the same values.
  const mem = [];
  for (let i = 0; i < 2; i++) {
    await clickEl(cdp, '#view-mode-2d');
    await wait2DReady(cdp, 'workshop switch to 2D ' + i);
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'workshop switch to 2.5D ' + i);
    await waitWorkshopPacksReady(cdp, 'workshop remount ' + i);
    await sleep(400);
    mem.push(await evaluate(cdp, `(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics(); return [d.memory.geometries, d.memory.textures, d.counts.workshopStumps]; })()`));
  }
  audit.collect();
  const glErr = await evaluate(cdp, `(() => { const c = document.querySelector('#view25d-host canvas.view25d-canvas'); const gl = c ? c.getContext('webgl2') : null; return gl ? gl.getError() : -1; })()`);
  check(JSON.stringify(mem[0]) === JSON.stringify(mem[1]) && glErr === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0,
    `W06 2D/2.5D switches keep identical GPU geometry/texture totals with the packs (${JSON.stringify(mem)}); gl.getError()=${glErr}; console=${audit.consoleIssues.length}, CSP=${audit.csp.length}, 404/5xx/external=${JSON.stringify(audit.bad)}`);
  // W08: production frames filter complete-breakdown logs upstream, so a real-browser synthetic frame (the page's own
  // geometry module and Three.js, with a second primitives set whose deadwood pack is ready) proves stage 5 is omitted
  // while stage 0 uses the workshop log and -1 keeps the legacy path.
  const w8 = await evaluate(cdp, `(async () => {
    const G = ${GEOMETRY};
    const prims = G.createSharedPrimitives();
    await prims.assets.whenReady;
    await prims.assets.deadwoodPack.whenReady;
    const area = { areaId: 'W8', extent: { minXM: 0, minZM: 0, sideM: 40 },
      polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }], groundElevations: [], items: [], planted: [],
      pineRecruits: [], nativeRecruits: [], shelters: [], overlayCells: [],
      deadwoodLogs: [0, -1, 5].map((stage, i) => ({ deadwoodId: 'W8-' + stage, treeId: 'T-W8-' + i, u: 10 + 8 * i, v: 20, xM: 10 + 8 * i, zM: 20, elevationM: 0,
        dbhCm: 30, heightM: 18, lengthM: 18, stemDiameterM: 0.3, speciesId: 'sitka-spruce', decayStageIndex: stage, windBearing: 90 })) };
    const b = G.buildStandScene({ areaId: 'W8', sceneRevision: 1, ecologicalYear: 5, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [area] }, prims);
    const out = { pack: prims.assets.deadwoodPack.state, deadwood: b.workshop.deadwood, omitted: b.workshop.samples.logsOmitted,
      logIds: b.deadwood.logs.map((l) => l.id), fallenLogs: b.counts.fallenLogs, workshopLogs: b.counts.workshopLogs };
    b.dispose();
    prims.dispose();
    return out;
  })()`);
  check(w8.pack === 'ready' && w8.deadwood.logStage5Omitted === 1 && w8.fallenLogs === 2 && w8.workshopLogs === 1 && w8.deadwood.logFallback === 1 &&
    !w8.logIds.includes('W8-5') && w8.logIds.includes('W8-0') && w8.logIds.includes('W8--1') && w8.omitted.length === 1 && w8.omitted[0].reason === 'complete-breakdown',
    `W08 stage-5 (complete breakdown) logs are omitted in the browser renderer (omitted ${w8.deadwood.logStage5Omitted}; drawn ${JSON.stringify(w8.logIds)}: stage 0 workshop, -1 legacy path)`);
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0,
    `W09 workshop phase ends with zero console / CSP / 404 / external issues after W07-W08 (console=${audit.consoleIssues.length}, CSP=${audit.csp.length}, bad=${JSON.stringify(audit.bad)})`);
  telemetry.workshop.diagnostics = { w1, w2: { counts: w2.counts, deadwood: w2.deadwood, regen: w2.regen, snagLod: w2.snagLod, drawn: w2.drawn }, w4, w7, w8, mem };
}

(async () => {
  const { cdp, child, profile } = await launchEdge(vpW, vpH);
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    const audit = makeAuditor(cdp);

    // Phases A-D (first playable slice checks) run unless --only-mixed 1 is passed for Phase E development.
    if (!onlyMixed && !onlyWorkshop && !onlyPlaytest && !perfOnly) {
    // ---- Phase A: Fresh 2D lazy-load check & 0.16 ha / 2-rack Sitka Scenario 1 loop ----
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'fresh 2D load');
    audit.collect();
    const hasCanvas2D = await evaluate(cdp, "Boolean(document.querySelector('#view25d-host canvas'))");
    check(audit.view25dReqs.length === 0 && !hasCanvas2D,
      `A01 fresh 2D session loads zero view25d/Three.js modules and creates zero WebGL canvas (reqs=${JSON.stringify(audit.view25dReqs)})`);

    // Build 0.16 ha / 2-rack Pure Sitka plot (40m x 40m = 0.16 ha, 2 racks, Sitka 100%).
    const opts = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;
    const speciesList = opts.builder.species.map((s) => s.value);
    const sitkaTwoRackBuilder = {
      ...opts.builder.defaultRecipe,
      template: 'Rectangle',
      widthM: 40,
      depthM: 40,
      southWest: 0,
      southEast: 0,
      northEast: 0,
      northWest: 0,
      laneCount: 2,
      moisturePattern: 'Uniform',
      uniformClass: 'FreshMoistMineral',
      paintOverrides: [],
      deerBrowsing: 'Standard',
      speciesMix: speciesList.map((s) => ({ speciesId: s, percent: s === 'sitka-spruce' ? 100 : 0 })),
      startAgeYears: 30,
      stockingStemsPerHectare: 1600,
      edgeSeedTreeCount: 0,
      seed: 20261201,
    };
    await createPlot(cdp, flatUrl, { choice: 'custom', builder: sitkaTwoRackBuilder }, '0.16 ha 2-rack Sitka plot');
    audit.collect();
    const plotInfo = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const sum = st.state.view.woodlandSummary;
      const areas = st.allAreas();
      return { areaHa: Number(sum.areaHa.toFixed(4)), rackCount: areas.length, totalLiving: sum.livingCount, areaIds: areas.map((a) => a.areaId) };
    })()`);
    check(Math.abs(plotInfo.areaHa - 0.16) < 0.005 && plotInfo.rackCount === 2 && audit.view25dReqs.length === 0,
      `A02 0.16 ha / 2-rack Sitka plot ready in 2D (areaHa=${plotInfo.areaHa}, racks=${plotInfo.rackCount}, living=${plotInfo.totalLiving}, view25dReqs=${audit.view25dReqs.length})`);

    // Capture extreme N/S/E/W living tree IDs and their real rendered 2D SVG screen coordinates on the FLAT serve
    // before switching to 2.5D so we can verify non-mirrored screen-space orientation on identical tree IDs.
    const orient2D = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const allLiving = [];
      for (const area of st.allAreas()) {
        for (const tr of area.trees) {
          if (tr.isLiving) allLiving.push({ areaId: area.areaId, treeId: tr.treeId, xm: tr.xm, zm: tr.zm, elev: tr.elevationM || 0 });
        }
      }
      const north = allLiving.reduce((best, t) => (t.zm > best.zm ? t : best), allLiving[0]);
      const south = allLiving.reduce((best, t) => (t.zm < best.zm ? t : best), allLiving[0]);
      const east = allLiving.reduce((best, t) => (t.xm > best.xm ? t : best), allLiving[0]);
      const west = allLiving.reduce((best, t) => (t.xm < best.xm ? t : best), allLiving[0]);
      const svgPt = (t) => {
        const el = document.querySelector('#crowns g[data-tree-id="' + t.treeId + '"] circle.crown')
          || document.querySelector('#crowns g[data-tree-id="' + t.treeId + '"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          treeId: t.treeId,
          xm: Number(t.xm.toFixed(3)),
          zm: Number(t.zm.toFixed(3)),
          clientX: Number((r.left + r.width / 2).toFixed(2)),
          clientY: Number((r.top + r.height / 2).toFixed(2)),
        };
      };
      return {
        north: svgPt(north),
        south: svgPt(south),
        east: svgPt(east),
        west: svgPt(west),
      };
    })()`);

    // Switch to 2.5D Stand.
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, '2.5D mount');
    audit.collect();
    const diagInit = await evaluate(cdp, `(async () => {
      const mod = ${ADAPTER};
      const d = mod.getActiveView25dDiagnostics();
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const gl = canvas.getContext('webgl2');
      const px = new Uint8Array(4 * 4 * 4);
      const cw = canvas.width, ch = canvas.height;
      gl.readPixels(Math.floor(cw / 2) - 2, Math.floor(ch / 2) - 2, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const nonBg = [...px].some((v, idx) => idx % 4 !== 3 && v !== 11 && v !== 21 && v !== 35);
      return {
        mounted: d.mounted,
        camType: d.camera.type,
        polar: d.camera.polarAngleDeg,
        azimuth: d.camera.azimuthAngleDeg,
        zoom: d.camera.zoom,
        counts: d.counts,
        memory: d.memory,
        renderInfo: d.renderInfo,
        lastRenderMs: d.lastRenderMs,
        webglErrors: d.webglErrors,
        canvasW: cw,
        canvasH: ch,
        nonBg,
      };
    })()`);
    check(diagInit.mounted && diagInit.camType === 'OrthographicCamera' && diagInit.polar >= 35 && diagInit.polar <= 45 &&
      diagInit.counts.living === plotInfo.totalLiving && diagInit.counts.groundAreas === 2 && diagInit.webglErrors === 0 &&
      audit.view25dReqs.length >= 4 && audit.bad.length === 0 && audit.csp.length === 0 && audit.consoleIssues.length === 0,
      `A03 2.5D WebGL2 mounted cleanly (ortho polar=${diagInit.polar} deg, living=${diagInit.counts.living}, racks=${diagInit.counts.groundAreas}, calls=${diagInit.renderInfo.calls}, nonBg=${diagInit.nonBg}, reqs=${audit.view25dReqs.length})`);

    // Screen-space non-mirrored orientation assertion on FLAT server (FR-7 right-handed handedness):
    // northmost tree must project HIGHER (smaller clientY) than southmost tree,
    // eastmost tree must project FURTHER RIGHT (larger clientX) than westmost tree,
    // and both relative orderings must match the 2D SVG map for the exact same tree IDs.
    const orient25D = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const ids = ${JSON.stringify(orient2D)};
      const projPt = (t) => {
        const p = d.projectWorldToClient(t.xm, 0, t.zm);
        return p ? {
          treeId: t.treeId,
          xm: t.xm,
          zm: t.zm,
          clientX: Number(p.clientX.toFixed(2)),
          clientY: Number(p.clientY.toFixed(2)),
        } : null;
      };
      return {
        north: projPt(ids.north),
        south: projPt(ids.south),
        east: projPt(ids.east),
        west: projPt(ids.west),
      };
    })()`);
    const ok2DN = Boolean(orient2D.north && orient2D.south && orient2D.north.clientY < orient2D.south.clientY);
    const ok2DE = Boolean(orient2D.east && orient2D.west && orient2D.east.clientX > orient2D.west.clientX);
    const ok25DN = Boolean(orient25D.north && orient25D.south && orient25D.north.clientY < orient25D.south.clientY);
    const ok25DE = Boolean(orient25D.east && orient25D.west && orient25D.east.clientX > orient25D.west.clientX);
    telemetry.screenOrientation = { svg2D: orient2D, view25D: orient25D };
    check(ok2DN && ok2DE && ok25DN && ok25DE,
      `A03b flat screen-space orientation matches 2D (north-up/east-right, non-mirrored): ` +
      `2.5D N(${orient25D.north?.treeId} z=${orient25D.north?.zm}) clientY=${orient25D.north?.clientY} < S(${orient25D.south?.treeId} z=${orient25D.south?.zm}) clientY=${orient25D.south?.clientY}, ` +
      `E(${orient25D.east?.treeId} x=${orient25D.east?.xm}) clientX=${orient25D.east?.clientX} > W(${orient25D.west?.treeId} x=${orient25D.west?.xm}) clientX=${orient25D.west?.clientX} | ` +
      `2D N clientY=${orient2D.north?.clientY} < S clientY=${orient2D.south?.clientY}, E clientX=${orient2D.east?.clientX} > W clientX=${orient2D.west?.clientX}`);

    if (saveLegacyShots) {
      await saveScreenshot(cdp, '25d-two-rack-overview.png');
    }

    // Orbit, pan, bounded zoom, rack focus (confirming drag > 5 px never selects a tree).
    const canvasRect = await evaluate(cdp, "(() => { const r = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()");
    const midX = canvasRect.x + canvasRect.w * 0.55;
    const midY = canvasRect.y + canvasRect.h * 0.50;

    // Orbit drag (right mouse button; strategy-game mapping since the nav / regen playtest slice 2026-12-07)
    await dragPoints(cdp, midX, midY, midX + 90, midY - 40, 'right', 8);
    const afterOrbit = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const sel = (${STORE}).selectedId();
      return { polar: d.camera.polarAngleDeg, azimuth: d.camera.azimuthAngleDeg, sel };
    })()`);
    check(Math.abs(afterOrbit.azimuth - diagInit.azimuth) > 5 && afterOrbit.sel === null,
      `A04 right-drag orbits camera (az ${diagInit.azimuth} -> ${afterOrbit.azimuth} deg, polar ${afterOrbit.polar} deg) without selecting a tree (sel=${afterOrbit.sel})`);

    // Pan drag (left mouse button, > 5 px so it never selects)
    const beforePan = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().camera.target)()`);
    await dragPoints(cdp, midX, midY, midX - 70, midY + 45, 'left', 6);
    const afterPan = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      return { target: d.camera.target, pos: d.camera.position };
    })()`);
    const panDist = Math.hypot(afterPan.target[0] - beforePan[0], afterPan.target[2] - beforePan[2]);
    check(panDist > 1.0 && afterPan.target[1] >= -0.05 && afterPan.pos[1] > 10,
      `A05 left-drag pans along ground plane (shift=${panDist.toFixed(2)} m, targetY=${afterPan.target[1]}, camY=${afterPan.pos[1]} never underground)`);

    // Scroll zoom (zoom in then zoom out, bounded)
    await wheelAt(cdp, midX, midY, -360);
    const zIn = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().camera.zoom)()`);
    await wheelAt(cdp, midX, midY, 1200);
    await wheelAt(cdp, midX, midY, 1200);
    const zOut = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().camera.zoom)()`);
    check(zIn > diagInit.zoom && zOut >= 0.44 && zOut < zIn,
      `A06 bounded scroll zoom works (fit=${diagInit.zoom} -> in=${zIn} -> out=${zOut}, stays within [0.45, 8.0])`);

    // Fit & Rack focus (Rack 2 -> Rack 1)
    await clickEl(cdp, '#zoom-fit');
    await sleep(150);
    const rack2Id = plotInfo.areaIds[1];
    const rack1Id = plotInfo.areaIds[0];
    await clickEl(cdp, `#woodland-minimap [data-minimap-lane="${rack2Id}"] .minimap-poly`); // the whole-woodland minimap rack (the old #area-switch control was retired by the UI redesign)
    await sleep(250);
    const focusR2 = await evaluate(cdp, `(async () => ({ areaId: (${STORE}).state.areaId, target: (${ADAPTER}).getActiveView25dDiagnostics().camera.target }))()`);
    await clickEl(cdp, `#woodland-minimap [data-minimap-lane="${rack1Id}"] .minimap-poly`); // the whole-woodland minimap rack
    await sleep(250);
    const focusR1 = await evaluate(cdp, `(async () => ({ areaId: (${STORE}).state.areaId, target: (${ADAPTER}).getActiveView25dDiagnostics().camera.target }))()`);
    check(focusR2.areaId === rack2Id && focusR1.areaId === rack1Id && Math.hypot(focusR2.target[0] - focusR1.target[0], focusR2.target[2] - focusR1.target[2]) > 5,
      `A07 rack focus switches camera cleanly (${rack2Id} target=${JSON.stringify(focusR2.target)} -> ${rack1Id} target=${JSON.stringify(focusR1.target)})`);

    // Reframe to Fit and pick a real tree via raycast click on its 3D crown!
    await clickEl(cdp, '#zoom-fit');
    await sleep(200);
    const targetTree = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const area = st.areaView(st.state.areaId);
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const rect = canvas.getBoundingClientRect();
      // Find a living tree near the south-facing front of Rack 1 whose projected upper crown raycasts cleanly to itself,
      // so the Crop Tree double gold ring, pending competitor ring, and resulting cut stump are clearly visible.
      const candidates = area.trees.filter((tr) => tr.isLiving).sort((a, b) => (a.zm - b.zm) || (Math.abs(a.xm - 20) - Math.abs(b.xm - 20)));
      for (const tr of candidates) {
        if (tr.xm < 10 || tr.xm > 30) continue;
        const yProbe = (tr.elevationM || 0) + tr.heightM * 0.72;
        const proj = d.projectWorldToClient(tr.xm, yProbe, tr.zm);
        if (!proj || proj.clientX < rect.left + 120 || proj.clientX > rect.right - 120 || proj.clientY < rect.top + 80 || proj.clientY > rect.bottom - 80) continue;
        const hit = d.hitTestClientPoint(proj.clientX, proj.clientY);
        if (hit && hit.hitKind === 'tree' && hit.treeId === tr.treeId) {
          return {
            areaId: area.areaId,
            treeId: tr.treeId,
            dbhCm: tr.dbhCm,
            heightM: tr.heightM,
            species: st.speciesLabel(st.speciesOf(tr.treeId)),
            clientX: proj.clientX,
            clientY: proj.clientY,
          };
        }
      }
      return null;
    })()`);
    check(Boolean(targetTree), `A08 located unoccluded 3D tree crown for real raycast click (${targetTree ? targetTree.treeId : 'none'})`);

    await clickPoint(cdp, targetTree.clientX, targetTree.clientY);
    await waitFor(cdp, inspShows(targetTree.treeId), 'inspector shows clicked tree');
    const inspCheck = await evaluate(cdp, `(async () => ({
      id: await ${INSP_TREE_ID_EXPR},
      role: document.getElementById('insp-role')?.textContent || '',
      keyText: document.getElementById('insp-key')?.textContent || '',
    }))()`);
    const dbhStr = targetTree.dbhCm.toFixed(1);
    const heightStr = targetTree.heightM.toFixed(1);
    check(inspCheck.id === targetTree.treeId && inspCheck.role.includes(targetTree.species) &&
      inspCheck.keyText.includes(dbhStr) && inspCheck.keyText.includes(heightStr),
      `A09 3D tree click populates inspector with matching species/DBH/height (${inspCheck.id}, "${inspCheck.role}", "${inspCheck.keyText.replace(/\s+/g, ' ').trim()}")`);

    // Mark Crop Tree -> double gold marker.
    await clickEl(cdp, '#crop-button');
    await waitFor(cdp, `(async () => { const st = ${STORE}; return st.areaView(${JSON.stringify(targetTree.areaId)}).cropTreeIds.includes(${JSON.stringify(targetTree.treeId)}); })()`, 'Crop Tree marked');
    const afterCrop = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().counts)()`);
    check(afterCrop.solidRings >= 2 && afterCrop.collars >= 2,
      `A10 Mark Crop Tree adds double gold ring + collar in 3D (solidRings=${afterCrop.solidRings}, collars=${afterCrop.collars})`);

    // Wait for competition panel -> tick top competitor -> Add to Work Plan -> pending fell dashed amber marker.
    await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]').length > 0", 'competitor checkboxes');
    const compId = await evaluate(cdp, "document.querySelector('#competition-content [data-draft]').getAttribute('data-draft')");
    await clickEl(cdp, `#competition-content [data-draft="${compId}"]`);
    await waitFor(cdp, "!document.getElementById('add-form').hidden", 'Add to Fell plan button');
    await clickEl(cdp, '#add-button');
    await waitFor(cdp, `(async () => (${STORE}).state.view.pending.some((o) => o.treeId === ${JSON.stringify(compId)}))()`, 'Pending Fell queued');
    const afterPending = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().counts)()`);
    check(afterPending.dashedRings >= 1,
      `A11 competitor ${compId} queued to Work Plan shows dashed amber Pending ring in 3D (dashedRings=${afterPending.dashedRings})`);

    if (saveLegacyShots) {
      await saveScreenshot(cdp, '25d-selected-crop-and-pending.png');
    }

    // Work Plan -> Approve -> Execute -> felled competitor becomes stump in 3D.
    await clickEl(cdp, '[data-pane-button="plan"]');
    await waitFor(cdp, "!document.getElementById('approve').disabled", 'Approve button enabled');
    await clickEl(cdp, '#approve');
    await waitFor(cdp, "!document.getElementById('execute').disabled", 'Execute button enabled');
    const afterApprove = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().counts)()`);
    check(afterApprove.dashedRings === 0 && afterApprove.solidRings >= 3,
      `A12 Approve transitions Pending dashed ring to solid pale-blue Approved ring in 3D (dashed=${afterApprove.dashedRings}, solid=${afterApprove.solidRings})`);

    await clickEl(cdp, '#execute');
    await waitFor(cdp, "document.getElementById('execute-dialog')?.open === true", 'Execute confirm dialog');
    await clickEl(cdp, '#execute-confirm');
    await waitFor(cdp, `(async () => !(${STORE}).state.view.approved && (${STORE}).state.view.events.length === 1)()`, 'Work Plan executed');
    const afterExec = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const st = ${STORE};
      const tr = st.treeIn(${JSON.stringify(targetTree.areaId)}, ${JSON.stringify(compId)});
      return { counts: d.counts, isLiving: tr.isLiving, deathCause: tr.death?.cause, webglErrors: d.webglErrors };
    })()`);
    check(!afterExec.isLiving && afterExec.deathCause === 'fell' && afterExec.counts.stumps >= 1 && afterExec.webglErrors === 0,
      `A13 Execute converts felled competitor ${compId} into 3D cut stump (stumps=${afterExec.counts.stumps}, living=${afterExec.counts.living})`);

    // Advance 1 Year -> clean update, zero WebGL errors. Since the UI redesign the Work Plan opens as a centred overlay that
    // takes clicks, so it is closed with its own Close button first (as a player would; Close never changes the plan).
    await closePlanOverlay(cdp);
    await clickEl(cdp, '#advance');
    await waitFor(cdp, "document.getElementById('year-value')?.textContent?.trim() === '1'", 'Advance to Year 1', 90000); // software WebGL: as the MG driver
    await sleep(300);
    const afterAdvance = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const st = ${STORE};
      return {
        year: st.state.view.source.ecologicalYear,
        counts: d.counts,
        webglErrors: d.webglErrors,
        cropIds: st.areaView(${JSON.stringify(targetTree.areaId)}).cropTreeIds.slice(),
        selected: st.selectedId(),
        livingCount: st.state.view.woodlandSummary.livingCount,
      };
    })()`);
    check(afterAdvance.year === 1 && afterAdvance.counts.stumps >= 1 && afterAdvance.webglErrors === 0,
      `A14 Advance 1 Year updates 3D stand cleanly (year=${afterAdvance.year}, living=${afterAdvance.livingCount}, stumps=${afterAdvance.counts.stumps}, snags=${afterAdvance.counts.snags}, logs=${afterAdvance.counts.fallenLogs}, webglErrors=${afterAdvance.webglErrors})`);

    if (saveLegacyShots) {
      await saveScreenshot(cdp, '25d-after-fell-and-advance.png');
    }

    // Switch back to 2D Map -> identical tree IDs, marks, woodland state, and zero lingering 2.5D canvas.
    await clickEl(cdp, '#view-mode-2d');
    await wait2DReady(cdp, 'return to 2D Map');
    const afterBack2D = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const area = st.areaView(${JSON.stringify(targetTree.areaId)});
      const felledTree = st.treeIn(${JSON.stringify(targetTree.areaId)}, ${JSON.stringify(compId)});
      return {
        diag: d,
        hasCanvas: Boolean(document.querySelector('#view25d-host canvas')),
        year: st.state.view.source.ecologicalYear,
        cropIds: area.cropTreeIds.slice(),
        selected: st.selectedId(),
        livingCount: st.state.view.woodlandSummary.livingCount,
        felledStillDead: !felledTree.isLiving,
      };
    })()`);
    check(afterBack2D.diag === null && !afterBack2D.hasCanvas &&
      afterBack2D.year === afterAdvance.year &&
      JSON.stringify(afterBack2D.cropIds) === JSON.stringify(afterAdvance.cropIds) &&
      afterBack2D.selected === afterAdvance.selected &&
      afterBack2D.livingCount === afterAdvance.livingCount &&
      afterBack2D.felledStillDead,
      `A15 switch back to 2D Map preserves identical state (year=${afterBack2D.year}, selected=${afterBack2D.selected}, crops=${JSON.stringify(afterBack2D.cropIds)}, living=${afterBack2D.livingCount})`);

    // View-switch WebGL resource disposal check (3 cycles 2D <-> 2.5D).
    const switchGeos = [];
    for (let i = 0; i < 3; i++) {
      await clickEl(cdp, '#view-mode-25d');
      await wait25DReady(cdp, 'switch cycle ' + i);
      const mem = await evaluate(cdp, `(async () => (${ADAPTER}).getActiveView25dDiagnostics().memory)()`);
      switchGeos.push(mem.geometries);
      await clickEl(cdp, '#view-mode-2d');
      await wait2DReady(cdp, 'switch cycle back ' + i);
    }
    telemetry.switchGeometries = switchGeos;
    const stableGeos = switchGeos.every((g) => g === switchGeos[0]);
    check(stableGeos && switchGeos[0] > 0,
      `A16 WebGL geometry count stays strictly constant across repeated view switches (${JSON.stringify(switchGeos)}, zero leak)`);

    // ---- Phase B: Ground-pick accuracy on flat ground AND CCF_TEST_SYNTHETIC_SLOPE ----
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'flat ground pick 2.5D');
    await clickEl(cdp, '[data-lens-btn="regeneration"]');
    await clickEl(cdp, '#mode-plant');
    await waitFor(cdp, "!document.getElementById('plant-panel').hidden", 'Plant mode drawer');
    const flatPickProbe = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const area = st.areaView(st.state.areaId);
      const ext = area.extent;
      const testX = ext.minXM + 10.5;
      const testZ = ext.minZM + 18.25;
      const proj = d.projectWorldToClient(testX, 0, testZ);
      const hit = d.hitTestClientPoint(proj.clientX, proj.clientY);
      const roundTrip = hit ? d.projectWorldToClient(hit.xM, hit.elevationM, hit.zM) : null;
      return { testX, testZ, proj, hit, roundTrip };
    })()`);
    await clickPoint(cdp, flatPickProbe.proj.clientX, flatPickProbe.proj.clientY);
    await waitFor(cdp, `(async () => Boolean((${STORE}).state.plantDraft))()`, 'flat plantDraft populated');
    const flatDraft = await evaluate(cdp, `(async () => ({ draft: (${STORE}).state.plantDraft, hitElev: ${flatPickProbe.hit ? flatPickProbe.hit.elevationM : 'null'} }))()`);
    const flatErr = Math.hypot(flatDraft.draft.xM - flatPickProbe.testX, flatDraft.draft.zM - flatPickProbe.testZ);
    const flatRtPx = flatPickProbe.roundTrip
      ? Math.hypot(flatPickProbe.roundTrip.clientX - flatPickProbe.proj.clientX, flatPickProbe.roundTrip.clientY - flatPickProbe.proj.clientY)
      : Infinity;
    check(flatErr <= 0.25 && Math.abs(flatPickProbe.hit.elevationM) < 1e-4 && flatRtPx <= 0.5,
      `B01 flat ground-pick accurate (want=(${flatPickProbe.testX.toFixed(2)},${flatPickProbe.testZ.toFixed(2)}), got=(${flatDraft.draft.xM.toFixed(2)},${flatDraft.draft.zM.toFixed(2)}), err=${flatErr.toFixed(3)} m, elev=${flatPickProbe.hit.elevationM.toFixed(3)} m, roundTrip=${flatRtPx.toFixed(3)} px)`);

    // Record flat MA-1 horizontal metrics for slope invariance comparison.
    await createPlot(cdp, flatUrl, { choice: 'ma-1' }, 'flat MA-1 metrics baseline');
    const flatMa1 = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      return st.state.view.areas.map((a) => ({
        areaId: a.areaId,
        areaM2Exact: a.areaM2Exact,
        living: a.stand.livingCount,
        t0: { id: a.trees[0].treeId, xm: a.trees[0].xm, zm: a.trees[0].zm, elev: a.trees[0].elevationM || 0 },
      }));
    })()`);

    // Navigate to sloped server (CCF_TEST_SYNTHETIC_SLOPE="slopeX=0.15,slopeZ=0.05,base=10").
    await cdp.send('Page.navigate', { url: slopeUrl });
    await sleep(300);
    await wait2DReady(cdp, 'sloped server 2D load');
    const slopeMa1 = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      return st.state.view.areas.map((a) => ({
        areaId: a.areaId,
        areaM2Exact: a.areaM2Exact,
        living: a.stand.livingCount,
        t0: { id: a.trees[0].treeId, xm: a.trees[0].xm, zm: a.trees[0].zm, elev: a.trees[0].elevationM || 0 },
      }));
    })()`);
    const horizMatch = flatMa1.length === slopeMa1.length && flatMa1.every((f, i) =>
      f.areaId === slopeMa1[i].areaId && f.areaM2Exact === slopeMa1[i].areaM2Exact && f.living === slopeMa1[i].living &&
      f.t0.id === slopeMa1[i].t0.id && f.t0.xm === slopeMa1[i].t0.xm && f.t0.zm === slopeMa1[i].t0.zm);
    check(horizMatch && slopeMa1[0].t0.elev > 5.0,
      `B02 CCF_TEST_SYNTHETIC_SLOPE carries non-zero elevationM (${slopeMa1[0].t0.elev} m) while horizontal metrics stay bit-identical`);

    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, 'sloped server 2.5D mount');
    await clickEl(cdp, '[data-lens-btn="regeneration"]');
    await clickEl(cdp, '#mode-plant');
    await waitFor(cdp, "!document.getElementById('plant-panel').hidden", 'Plant mode on sloped stand');
    const slopeProbe = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const s4 = st.s4Area(st.state.areaId);
      const cell = s4.ground[Math.floor(s4.ground.length / 2)];
      const testX = cell.centreXM;
      const testZ = cell.centreZM;
      const expectedY = cell.elevationM;
      const proj = d.projectWorldToClient(testX, expectedY, testZ);
      const hit = d.hitTestClientPoint(proj.clientX, proj.clientY);
      const roundTrip = hit ? d.projectWorldToClient(hit.xM, hit.elevationM, hit.zM) : null;
      return { testX, testZ, expectedY, proj, hit, roundTrip };
    })()`);
    await clickPoint(cdp, slopeProbe.proj.clientX, slopeProbe.proj.clientY);
    await waitFor(cdp, `(async () => Boolean((${STORE}).state.plantDraft))()`, 'sloped plantDraft populated');
    const slopeDraft = await evaluate(cdp, `(async () => (${STORE}).state.plantDraft)()`);
    const slopeXZErr = Math.hypot(slopeDraft.xM - slopeProbe.testX, slopeDraft.zM - slopeProbe.testZ);
    const slopeYErr = Math.abs(slopeProbe.hit.elevationM - slopeProbe.expectedY);
    const slopeRtPx = slopeProbe.roundTrip
      ? Math.hypot(slopeProbe.roundTrip.clientX - slopeProbe.proj.clientX, slopeProbe.roundTrip.clientY - slopeProbe.proj.clientY)
      : Infinity;
    check(slopeXZErr <= 0.25 && slopeYErr <= 0.15 && slopeProbe.hit.elevationM > 5.0 && slopeRtPx <= 0.5,
      `B03 sloped ground-pick accurate (want=(${slopeProbe.testX.toFixed(2)},${slopeProbe.testZ.toFixed(2)}, y=${slopeProbe.expectedY.toFixed(2)}), got=(${slopeDraft.xM.toFixed(2)},${slopeDraft.zM.toFixed(2)}, y=${slopeProbe.hit.elevationM.toFixed(2)}), xzErr=${slopeXZErr.toFixed(3)} m, yErr=${slopeYErr.toFixed(3)} m, roundTrip=${slopeRtPx.toFixed(3)} px)`);

    // ---- Phase C: Automatic fallback when WebGL2 context creation is unavailable ----
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'fallback test load');
    // Select a tree in 2D before attempting 2.5D switch.
    const preSel = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const firstId = st.areaView(st.state.areaId).trees.find((t) => t.isLiving).treeId;
      document.getElementById('quick-id').value = firstId;
      document.getElementById('quick-id').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return firstId;
    })()`);
    await waitFor(cdp, inspShows(preSel), 'pre-fallback tree selected');
    // Override canvas.getContext('webgl2') to return null.
    await evaluate(cdp, `(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, opts) {
        if (type === 'webgl2') return null;
        return orig.call(this, type, opts);
      };
    })()`);
    await clickEl(cdp, '#view-mode-25d');
    await sleep(400);
    const fb = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      const notice = document.getElementById('view25d-notice');
      return {
        btn2dPressed: document.getElementById('view-mode-2d')?.getAttribute('aria-pressed'),
        btn25dPressed: document.getElementById('view-mode-25d')?.getAttribute('aria-pressed'),
        noticeVisible: Boolean(notice && !notice.hidden && notice.textContent.trim().length > 0),
        noticeText: notice ? notice.textContent.trim() : '',
        selected: st.selectedId(),
        svgVisible: getComputedStyle(document.getElementById('map')).display !== 'none',
        hasCanvas: Boolean(document.querySelector('#view25d-host canvas')),
      };
    })()`);
    check(fb.btn2dPressed === 'true' && fb.btn25dPressed === 'false' && fb.noticeVisible && fb.svgVisible && !fb.hasCanvas && fb.selected === preSel,
      `C01 WebGL2-unavailable cleanly falls back to 2D SVG with inline notice ("${fb.noticeText}") and zero lost selection (${fb.selected})`);

    // ---- Phase D: 0.64 ha / ~1,344-tree multi-rack stand telemetry ----
    await cdp.send('Page.navigate', { url: flatUrl });
    await sleep(300);
    await wait2DReady(cdp, 'fresh page before 0.64 ha telemetry');
    await createPlot(cdp, flatUrl, { choice: 'preset', presetId: 'fm-064-pure-sitka-v1' }, '0.64 ha ~1,344-tree stand');
    const bigInfo = await evaluate(cdp, `(async () => {
      const st = ${STORE};
      return {
        areaHa: Number(st.state.view.woodlandSummary.areaHa.toFixed(4)),
        totalLiving: st.state.view.woodlandSummary.livingCount,
        racks: st.allAreas().length,
      };
    })()`);
    await clickEl(cdp, '#view-mode-25d');
    await wait25DReady(cdp, '0.64 ha 2.5D mount');
    const bigTel = await evaluate(cdp, `(async () => {
      const d = (${ADAPTER}).getActiveView25dDiagnostics();
      const canvas = document.querySelector('#view25d-host canvas.view25d-canvas');
      const rect = canvas.getBoundingClientRect();
      const renderTimes = [];
      for (let i = 0; i < 10; i++) {
        d.setCamera({ kind: 'pan', east: i % 2 === 0 ? 0.2 : -0.2, south: 0 });
        renderTimes.push((${ADAPTER}).getActiveView25dDiagnostics().lastRenderMs);
      }
      d.setCamera({ kind: 'fit' });
      const pickTimes = [];
      for (let i = 0; i < 10; i++) {
        const x = rect.left + rect.width * (0.25 + 0.05 * i);
        const y = rect.top + rect.height * (0.30 + 0.04 * i);
        d.hitTestClientPoint(x, y);
        pickTimes.push((${ADAPTER}).getActiveView25dDiagnostics().lastPickMs);
      }
      const fin = (${ADAPTER}).getActiveView25dDiagnostics();
      const median = (arr) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
      return {
        renderMedianMs: Number(median(renderTimes).toFixed(3)),
        renderMaxMs: Number(Math.max(...renderTimes).toFixed(3)),
        pickMedianMs: Number(median(pickTimes).toFixed(3)),
        pickMaxMs: Number(Math.max(...pickTimes).toFixed(3)),
        memory: fin.memory,
        renderInfo: fin.renderInfo,
        counts: fin.counts,
        webglErrors: fin.webglErrors,
      };
    })()`);
    telemetry.largeStand = { ...bigInfo, ...bigTel };
    check(Math.abs(bigInfo.areaHa - 0.64) < 0.01 && bigInfo.totalLiving >= 1200 && bigTel.webglErrors === 0 && bigTel.renderInfo.calls < 40,
      `D01 0.64 ha / ${bigInfo.totalLiving}-tree (${bigInfo.racks}-rack) telemetry: visibleLiving=${bigTel.counts.living}, renderMedian=${bigTel.renderMedianMs} ms (max ${bigTel.renderMaxMs} ms), pickMedian=${bigTel.pickMedianMs} ms (max ${bigTel.pickMaxMs} ms), geos=${bigTel.memory.geometries}, calls=${bigTel.renderInfo.calls}, tris=${bigTel.renderInfo.triangles}`);
    // GPU-synchronised frame time on the large stand (software SwiftShader WebGL here; not a hardware-GPU profile).
    telemetry.largeStand.syncedFrameMs = await evaluate(cdp, `(async () => {
      const t = (${ADAPTER}).getActiveView25dDiagnostics().benchmarkFrames(6);
      const s = t.slice().sort((a, b) => a - b);
      return { median: Number(s[Math.floor(s.length / 2)].toFixed(2)), max: Number(s[s.length - 1].toFixed(2)), samples: t.map((x) => Number(x.toFixed(2))) };
    })()`);
    log(`INFO ${vpTag} D01 synced frame time (SwiftShader software WebGL) median=${telemetry.largeStand.syncedFrameMs.median} ms max=${telemetry.largeStand.syncedFrameMs.max} ms`);
    }

    // Phase P (playtest fixes): realistic trees, earthy rack vs outside gravel, hedge entrance, ranked competitor badges.
    if (((!onlyMixed && !onlyWorkshop) || onlyPlaytest) && !perfOnly) await runPlaytestPhase(cdp);
    if (!onlyWorkshop && !onlyPlaytest && !perfOnly) await runMixedSpeciesPhase(cdp, audit);
    if (!onlyPlaytest && !perfOnly) await runWorkshopPhase(cdp, audit);
    if (perfOnly) await runPerfPhase(cdp);

    // Harness: the opening introduction was closed through its real buttons after every page load (never page internals),
    // and blank starts were opened through the real New woodland dialog.
    check(harness.introDismissals > 0 && harness.introClicks.every((n) => n === 3),
      `H01 Three-Page Opening Introduction closed via its real Next / Next / Begin buttons after every page load (${harness.introDismissals} loads, clicks ${JSON.stringify([...new Set(harness.introClicks)])})`);
    log(`INFO ${vpTag} H02 blank starts opened via the real New dialog (built-in MA-1): ${JSON.stringify(harness.blankStartBootstraps)}`);
    telemetry.harness = harness;

    // Final clean audit check.
    audit.collect();
    check(audit.bad.length === 0 && audit.csp.length === 0 && audit.consoleIssues.length === 0,
      `Z01 zero 404/5xx/external/CSP/console errors across entire run (bad=${JSON.stringify(audit.bad)}, csp=${audit.csp.length}, console=${JSON.stringify(audit.consoleIssues)})`);

    writeFileSync(join(outDir, `telemetry-${vpW}x${vpH}.json`), JSON.stringify(telemetry, null, 2) + '\n');
  } catch (err) {
    check(false, 'driver error: ' + (err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : String(err)));
  } finally {
    try { await cdp.send('Browser.close'); } catch { /* ignore */ }
    cdp.close();
    await sleep(500);
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  // Exit only after the summary line has been flushed: on a Windows pipe stdout writes are asynchronous, and an
  // immediate process.exit() could drop it (the PASS/FAIL lines and the exit code were never affected).
  const code = failures === 0 ? 0 : 1;
  process.stdout.write(`DRIVER ${vpTag}: ${code === 0 ? 'PASS' : 'FAIL'} (${failures} failed)\n`, () => process.exit(code));
  setTimeout(() => process.exit(code), 5000).unref();
})();
