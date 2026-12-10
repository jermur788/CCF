// CCF Multi 2D — Full-screen map-first layout & floating controls (CCF-2D-FULLSCREEN-20261201): 8-gate real-Edge check.
// Spec: specs/multi-2d-fullscreen-map-layout-v1/spec.md §5. Runs at 1920x1080 and 1280x720 on a fresh 5-rack Forest Maker
// woodland with Rack 3 focused. Every gate prints PASS/FAIL with the measured numbers; a JSON summary and the four mandatory
// screenshots are written to --out (outside the repository). Modelled on tests/crown-ui/drive-crown-ui.mjs (headless Edge over
// CDP, Windows node, WSL server). The capability URL is never printed.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland, revealFor } from '../shared/start-menu.mjs';

// UI Redesign Slice 2: every load opens the painted introduction, whose Begin opens the Starting Menu over the woodland. A
// woodland created through the API before navigation is "open", so the menu offers Back to the woodland.
async function enterWoodland(cdp) {
  await dismissIntroOpening(cdp);
  await closeStartMenuToWoodland(cdp);
}

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const url = opt('url');
const out = opt('out', '.');
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PRESET = 'fm-064-sitka-edge-broadleaves-v1';
const FOCUS_RACK = 'MA-C';
// UI Redesign Slice 2: the right-hand panel floats over a full-window map: 400 px at 1920 x 1080, 320 px at 1280 x 720.
const VIEWPORTS = [{ w: 1920, h: 1080, panelWidth: 400 }, { w: 1280, h: 720, panelWidth: 320 }];
const ID_RE = /\bMA-[A-Z0-9]+-\d+\b/;
const SPECIES = ['Sitka spruce', 'Sessile oak', 'European beech', 'Scots pine', 'Downy birch', 'Common alder'];
const HOVER_RE = new RegExp('^(' + SPECIES.join('|') + ') · R\\d+-P?\\d+$');

let vp = '[----x---]';
let failures = 0;
const summary = { task: 'CCF-2D-FULLSCREEN-20261201', preset: PRESET, focusRack: FOCUS_RACK, startedUtc: new Date().toISOString(), viewports: {} };
const log = (line) => console.log(line);
function gate(id, name, ok, detail, data) {
  log(`${ok ? 'PASS' : 'FAIL'} ${vp} ${id} ${name}: ${detail}`);
  if (!ok) failures++;
  const key = vp.slice(1, -1);
  summary.viewports[key] = summary.viewports[key] || {};
  summary.viewports[key][id] = { name, pass: ok, detail, ...(data ? { data } : {}) };
}
const info = (line) => log(`INFO ${vp} ${line}`);

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('websocket failed')), { once: true });
    });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && cdp.pending.has(message.id)) {
        const { resolve, reject } = cdp.pending.get(message.id);
        cdp.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
      } else if (message.method) cdp.events.push(message);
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
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)); });
  });
}
async function launch(width, height) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-fullscreen-edge-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${height}`, '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', detached: false });
  let target = null;
  for (let attempt = 0; attempt < 200 && !target; attempt++) {
    await sleep(100);
    try { target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page'); } catch { /* wait */ }
  }
  if (!target) { try { child.kill('SIGKILL'); } catch { /* ignore */ } throw new Error('Edge did not expose a page target'); }
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), child, profile };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error('page error: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
  return result.result.value;
}
async function waitFor(cdp, expression, what, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(cdp, '(async () => Boolean(await (' + expression + ')))()').catch(() => false)) return true;
    await sleep(100);
  }
  const alert = await evaluate(cdp, "document.getElementById('alert')?.textContent?.slice(0, 240) || ''").catch(() => '');
  const errors = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'))
    .map((e) => (e.params.exceptionDetails?.exception?.description || e.params.entry?.text || '').split(/\n/).slice(0, 3).join(' | ')).slice(0, 4);
  throw new Error('timed out waiting for ' + what + ' | alert=' + alert + (errors.length ? ' | page errors: ' + errors.join(' || ') : ''));
}
async function setViewport(cdp, w, h) {
  vp = `[${w}x${h}]`;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
}
async function mouseAt(cdp, x, y, press) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  if (!press) return;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
}
// A real hit-tested click: the element at the click point must be the target (or inside it), so a covered control fails.
async function click(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 20000);
  // UI Redesign Slice 2: open the container (More, Overlays, Map Key, Advance Year menu, Starting Menu) holding the target.
  await revealFor(cdp, selector);
  const rect = await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const top = document.elementFromPoint(x, y);
    return { x, y, ok: r.width > 0 && r.height > 0, hit: Boolean(top && (top === e || e.contains(top))) }; })()`);
  if (!rect || !rect.ok) throw new Error('cannot click ' + selector + ' (not rendered)');
  if (!rect.hit) throw new Error('cannot click ' + selector + ' (covered at its centre)');
  await mouseAt(cdp, rect.x, rect.y, true);
  await sleep(250);
}
async function shot(cdp, name) {
  await sleep(350);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = join(out, name);
  writeFileSync(file, Buffer.from(data.data, 'base64'));
  log('SHOT ' + name);
  summary.screenshots = (summary.screenshots || []).concat(name);
}
async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => { const r = await fetch(${JSON.stringify(path)}, ${body === undefined
    ? `{ method: 'GET', cache: 'no-store' }`
    : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text(); let p = null; try { p = JSON.parse(raw); } catch {} return { status: r.status, payload: p }; })()`);
}
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
const STORE = "(await import(new URL('multi/store.js', location.href).href))";

function makeAuditor(cdp) {
  const issues = [], csp = [], bad = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') issues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') issues.push(JSON.stringify(e.params.args).slice(0, 300));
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
  return { collect, issues, csp, bad };
}

async function waitReady(cdp, what) {
  await waitFor(cdp, `Boolean(document.querySelector('#view25d-host canvas')) && !document.documentElement.classList.contains('busy')`,
    what + ': map drawn', 40000);
  await sleep(400);
}
async function newWoodland(cdp) {
  const view = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { choice: 'preset', presetId: PRESET, economyEnabled: false,
    fence: fenceOf(view), confirmDiscardUnsaved: true });
  if (made.status !== 200) throw new Error('woodland/new HTTP ' + made.status);
  await cdp.send('Page.navigate', { url });
  await sleep(500);
  await enterWoodland(cdp);
  await waitReady(cdp, 'new 5-rack woodland');
  // Focus Rack 3 by a real click on the horizontal mini-map.
  await click(cdp, `#woodland-minimap [data-minimap-lane="${FOCUS_RACK}"] .minimap-poly`);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.areaId === '${FOCUS_RACK}' && !st.state.busy; })()`, 'Rack 3 focus');
  await waitReady(cdp, 'Rack 3 focused');
}
async function setInspector(cdp, open) {
  const isOpen = await evaluate(cdp, `document.getElementById('workspace').getAttribute('data-inspector') !== 'collapsed'`);
  if (isOpen !== open) await click(cdp, '#inspector-toggle');
  await waitFor(cdp, `document.getElementById('workspace').getAttribute('data-inspector') === '${open ? 'open' : 'collapsed'}'`, 'inspector ' + open);
  await sleep(500);
}

// Visible text nodes under a root (rendered, non-zero box, not visibility:hidden), with their text.
const VISIBLE_TEXTS = (rootExpr) => `(() => {
  const root = ${rootExpr}; if (!root) return [];
  const out = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue.trim(); if (!t) continue;
    const p = n.parentElement; if (!p) continue;
    const rects = p.getClientRects(); if (rects.length === 0) continue;
    const cs = getComputedStyle(p); if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    if (p.closest('.sr-only, [aria-hidden="true"] .sr-only')) continue;
    out.push(t);
  }
  return out; })()`;

async function runViewport(cdp, audit, spec) {
  await setViewport(cdp, spec.w, spec.h);
  await newWoodland(cdp);
  await setInspector(cdp, true);
  const W = spec.w, H = spec.h;

  // ---- G1 Map Height ----------------------------------------------------------------------------------------------------
  const g1 = await evaluate(cdp, `(() => { const r = document.getElementById('map-pane').getBoundingClientRect();
    const d = document.documentElement;
    return { top: r.top, height: r.height, iw: innerWidth, ih: innerHeight, sw: d.scrollWidth, sh: d.scrollHeight,
      topbar: Boolean(document.querySelector('.topbar, header.topbar')), summaryInFlow: Boolean(document.querySelector('body > .summary, body > .notice, body > .messages')) }; })()`);
  const hPct = 100 * g1.height / g1.ih;
  gate('G1', 'Map Height', g1.top <= 4 && hPct >= 95 && g1.sw <= g1.iw && g1.sh <= g1.ih && !g1.topbar && !g1.summaryInFlow,
    `map top ${g1.top.toFixed(1)}px; height ${g1.height.toFixed(0)}/${g1.ih} = ${hPct.toFixed(1)}%; page scroll ${g1.sw}x${g1.sh} within ${g1.iw}x${g1.ih}; stacked bars removed=${!g1.topbar && !g1.summaryInFlow}`, g1);

  // ---- G2 Map Width (open, then collapsed) ------------------------------------------------------------------------------
  const widths = async () => evaluate(cdp, `(() => { const m = document.getElementById('map-pane').getBoundingClientRect();
    const s = document.getElementById('side'); const sr = s.getBoundingClientRect();
    return { map: m.width, side: s.offsetParent ? sr.width : 0, vw: innerWidth }; })()`);
  const open = await widths();
  await setInspector(cdp, false);
  const closed = await widths();
  if (W === 1920) await shot(cdp, '1920x1080-panel-collapsed.png');
  // R5: Learn (a floating pill on the map) must expand the collapsed inspector by itself.
  await click(cdp, '#learn-open');
  await sleep(400);
  const learnExpands = await evaluate(cdp, `document.getElementById('workspace').getAttribute('data-inspector') === 'open' &&
    document.getElementById('side').getAttribute('data-pane') === 'learn'`);
  await click(cdp, '[data-pane-button="tree"]');
  await setInspector(cdp, true);
  const openPct = 100 * open.map / open.vw, closedPct = 100 * closed.map / closed.vw;
  gate('G2', 'Map Width', openPct >= 95 && closedPct >= 95 && Math.abs(open.side - spec.panelWidth) <= 2 && closed.side === 0 && learnExpands,
    `panel open: map ${open.map.toFixed(0)}/${open.vw} = ${openPct.toFixed(1)}% (the panel floats over it), panel ${open.side.toFixed(0)}px (want ${spec.panelWidth} ±2); ` +
    `collapsed: map ${closed.map.toFixed(0)}/${closed.vw} = ${closedPct.toFixed(1)}%; Learn re-expands the collapsed inspector: ${learnExpands}`, { open, closed, learnExpands });

  // ---- G3 Horizontal racks & unobstructed ruler -------------------------------------------------------------------------
  const g3 = await evaluate(cdp, `(async () => { const st = ${STORE};
    const order = st.allAreas().map((a) => a.areaId);
    const racks = [...document.querySelectorAll('#lane-borders [data-lane-border]')].map((e) => { const r = e.getBoundingClientRect();
      return { id: e.getAttribute('data-lane-border'), name: st.rackName(e.getAttribute('data-lane-border')), l: r.left, t: r.top, w: r.width, h: r.height }; })
      .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    const pane = document.getElementById('map-pane').getBoundingClientRect();
    const labels = [...document.querySelectorAll('#ruler text[data-ruler-label]')].map((e) => { const r = e.getBoundingClientRect();
      return { text: e.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    const pills = [...document.querySelectorAll('#lane-labels .rack-name-pill')].map((g) => { const r = g.getBoundingClientRect();
      return { text: g.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    const ov = [...document.querySelectorAll('#map-pane .ov-pill, #woodland-minimap, #inspector-toggle')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0)
      .map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    return { racks, labels, pills, ov, pane: { l: pane.left, t: pane.top, r: pane.right, b: pane.bottom }, focused: st.rackName(st.state.areaId) }; })()`);
  const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const horizontal = g3.racks.length >= 2 && g3.racks.every((r) => r.w > r.h);
  const stacked = g3.racks.every((r, i) => i === 0 || r.t > g3.racks[i - 1].t);
  const want = ['0 m', '10 m', '20 m', '30 m', '40 m'];
  const labelInfo = want.map((t) => {
    const lb = g3.labels.find((x) => x.text === t);
    if (!lb) return { t, ok: false, why: 'missing' };
    const inside = lb.l >= g3.pane.l && lb.r <= g3.pane.r && lb.t >= g3.pane.t && lb.b <= g3.pane.b && lb.r - lb.l > 0;
    const hitPills = g3.pills.filter((p) => overlap(lb, p) > 0).map((p) => p.text);
    const hitOv = g3.ov.filter((p) => overlap(lb, p) > 0).map((p) => p.id);
    return { t, ok: inside && hitPills.length === 0, inside, hitPills, hitOv, box: [lb.l, lb.t, lb.r, lb.b].map((n) => Math.round(n)) };
  });
  gate('G3', 'Horizontal Rack & Unobstructed Ruler', horizontal && stacked && labelInfo.every((x) => x.ok),
    `racks ${g3.racks.map((r) => `${r.name} ${r.w.toFixed(0)}x${r.h.toFixed(0)}@y${r.t.toFixed(0)}`).join(', ')} (w>h=${horizontal}, stacked top-down=${stacked}); ` +
    `focused ${g3.focused}; labels ${labelInfo.map((x) => `${x.t}${x.ok ? '' : '(' + (x.why || (x.inside ? 'overlaps ' + x.hitPills.join('/') : 'clipped')) + ')'}`).join(', ')}; ` +
    `rack-name pills ${g3.pills.length}, label/pill overlaps ${labelInfo.reduce((s, x) => s + (x.hitPills ? x.hitPills.length : 0), 0)}`, { racks: g3.racks, labelInfo, pills: g3.pills });
  const ovHits = labelInfo.filter((x) => x.hitOv && x.hitOv.length);
  info(`ruler labels under floating pills (not a gate condition): ${ovHits.length ? ovHits.map((x) => x.t + '→' + x.hitOv.join('/')).join(', ') : 'none'}`);

  // ---- G4 Compact floating nav ------------------------------------------------------------------------------------------
  const g4 = await evaluate(cdp, `(() => { const n = document.getElementById('map-nav'); const pane = document.getElementById('map-pane').getBoundingClientRect();
    if (!n) return null; const r = n.getBoundingClientRect();
    const ids = ['zoom-in', 'zoom-out', 'zoom-fit', 'pan-north', 'pan-south', 'pan-east', 'pan-west'];
    return { w: r.width, h: r.height, l: r.left, t: r.top, r: r.right, b: r.bottom, inside: r.left >= pane.left && r.right <= pane.right && r.top >= pane.top && r.bottom <= pane.bottom,
      bottomRight: r.right > pane.left + pane.width * 0.6 && r.bottom > pane.top + pane.height * 0.6,
      controls: ids.filter((id) => n.querySelector('#' + id)), letters: ['pan-north', 'pan-south', 'pan-east', 'pan-west'].map((id) => document.getElementById(id)?.textContent.trim()).join(''),
      bg: getComputedStyle(n).backgroundColor, oldDock: document.getElementById('map-dock') !== null || document.getElementById('area-switch') !== null }; })()`);
  gate('G4', 'Compact Floating Nav', Boolean(g4) && g4.inside && g4.bottomRight && g4.w <= 160 && g4.h <= 110 && g4.controls.length === 7 && !g4.oldDock && /rgba\(.*0?\.\d+\)/.test(g4.bg),
    g4 ? `#map-nav ${g4.w.toFixed(0)}x${g4.h.toFixed(0)}px (max 160x110) at bottom-right=${g4.bottomRight}, inside map=${g4.inside}; controls ${g4.controls.length}/7 (+ − fit ${g4.letters}); ` +
      `semi-transparent bg ${g4.bg}; old #map-dock present=${g4.oldDock}` : '#map-nav missing', g4);

  // ---- INFO (not gates): rotated pan pad semantics and the Woodland details dialog ------------------------------------------
  try {
    const cam = () => evaluate(cdp, `(async () => {
      const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics();
      return { zoom: d.camera.zoom, u: d.camera.target[0], v: d.camera.target[2],
        northOk: !document.getElementById('pan-north').disabled };
    })()`);
    await click(cdp, '#zoom-in');
    await sleep(300);
    const z1 = await cam();
    let panText = 'pan north disabled at this zoom';
    if (z1.northOk) {
      await click(cdp, '#pan-north');
      await sleep(300);
      const z2 = await cam();
      panText = `N (right-hand pad button) moved the view centre V ${z1.v.toFixed(2)} → ${z2.v.toFixed(2)} m (north = smaller V: ${z2.v < z1.v}), U unchanged: ${Math.abs(z2.u - z1.u) < 1e-6}`;
    }
    await click(cdp, '#zoom-fit');
    await sleep(300);
    const z3 = await cam();
    info(`pan/zoom: zoom-in → ${z1.zoom}×; ${panText}; fit → ${z3.zoom}× (centre reset: ${z3.zoom === 1})`);
    await click(cdp, '#details-open');
    const dlg = await evaluate(cdp, `({ open: document.getElementById('details-dialog').open, badge: document.getElementById('experiment-badge').textContent.slice(0, 90) })`);
    await click(cdp, '#details-close');
    const closedDlg = await evaluate(cdp, `!document.getElementById('details-dialog').open`);
    info(`Woodland details dialog: opened=${dlg.open} ("${dlg.badge}…"), closed again=${closedDlg}`);
    await waitReady(cdp, 'after INFO checks');
  } catch (error) { info('pan/zoom/details INFO check error: ' + error.message); }

  // ---- G7a click a rotated crown → exact tree; G6 hover --------------------------------------------------------------------
  const target = await evaluate(cdp, `(async () => { const st = ${STORE};
    const items = st.sceneOf('${FOCUS_RACK}').filter((i) => i.status === 'Living');
    const pane = document.getElementById('map-pane').getBoundingClientRect();
    const cx = pane.left + pane.width * 0.45, cy = pane.top + pane.height * 0.55;
    const cand = [];
    for (const g of document.querySelectorAll('#crowns [data-lane-crowns="${FOCUS_RACK}"] g[data-tree-id]')) {
      const id = g.getAttribute('data-tree-id'); const it = items.find((i) => i.treeId === id); if (!it) continue;
      const r = g.querySelector('circle.crown').getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y); const hitG = top && top.closest('g[data-tree-id]');
      if (!hitG || hitG.getAttribute('data-tree-id') !== id || r.width < 14) continue;
      cand.push({ id, x, y, d: Math.hypot(x - cx, y - cy), label: st.treeLabel(id), title: st.treeTitle(id), species: st.speciesLabel(st.speciesOf(id)) });
    }
    cand.sort((a, b) => a.d - b.d); return cand.slice(0, 4); })()`);
  if (!target.length) throw new Error('no clickable crown found in Rack 3');
  const pick = target[0];

  // G6: hover tag text, single line, nothing but "<Species> · R<n>-<num>"; no north-up/native tooltip text over the map.
  await mouseAt(cdp, pick.x, pick.y, false);
  await sleep(250);
  const g6 = await evaluate(cdp, `(() => { const t = document.getElementById('map-hover-tag'); const r = t.getBoundingClientRect();
    // UI Redesign Slice 2: the floating bars (with icon tooltips, per the packet) now sit inside #map-pane, so the "over the
    // map" scan covers the map drawing itself and whatever is stacked under the hovered crown, not the floating chrome.
    const map = document.getElementById('map');
    const under = document.elementsFromPoint(${pick.x}, ${pick.y}).flatMap((e) => { const out = []; for (let n = e; n && n !== document.body; n = n.parentElement) out.push(n); return out; });
    const titled = [...new Set([...map.querySelectorAll('[title]'), ...under.filter((e) => e.hasAttribute && e.hasAttribute('title'))])];
    const pane = document.getElementById('map-pane');
    const titles = titled.map((e) => e.getAttribute('title'));
    const titleList = titled.map((e) => (e.id || e.getAttribute('class') || e.localName) + '="' + e.getAttribute('title') + '"');
    const svgTitles = [...document.querySelectorAll('#map title')].map((e) => e.textContent);
    const aria = [...pane.querySelectorAll('[aria-label],[aria-describedby],[aria-labelledby]')].map((e) => e.getAttribute('aria-label') || '');
    const all = titles.concat(svgTitles, aria, [document.getElementById('map').getAttribute('title') || '']);
    return { text: t.textContent, visible: !t.hidden && r.width > 0, children: t.children.length, h: r.height,
      lines: t.innerText.split('\\n').length, titles: titles.length, titleList, svgTitles: svgTitles.length,
      northUp: all.filter((s) => /north[ -]?up|map of the focus/i.test(s)) }; })()`);
  const hoverWant = pick.species + ' · ' + pick.label;
  gate('G6', 'Minimal Species Hover', g6.visible && g6.text === hoverWant && HOVER_RE.test(g6.text) && g6.children === 0 && g6.lines === 1 &&
    g6.northUp.length === 0 && g6.titles === 0 && g6.svgTitles === 0,
    `hover tag "${g6.text}" (expected "${hoverWant}", one line=${g6.lines === 1}, height ${g6.h.toFixed(0)}px); native title attrs over map ${g6.titles}${g6.titles ? ' [' + g6.titleList.join('; ').slice(0, 200) + ']' : ''}, SVG <title> ${g6.svgTitles}, "north up"/"map of the focus" texts ${g6.northUp.length}`, g6);
  if (W === 1920) await shot(cdp, '1920x1080-tree-hover.png');

  // G7: real click on the rotated crown selects exactly that tree; inspector header uses the long label.
  await mouseAt(cdp, pick.x, pick.y, true);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() !== null && !st.state.busy; })()`, 'selection');
  await waitFor(cdp, `document.querySelectorAll('#competition-content input[data-draft]').length >= 2`, 'competitors', 20000);
  const sel = await evaluate(cdp, `(async () => { const st = ${STORE}; const id = st.selectedId();
    return { id, label: st.treeLabel(id), header: document.getElementById('insp-id').textContent }; })()`);
  const selectedOk = sel.id === pick.id && sel.label === pick.label && sel.header === pick.title;
  // Crop Tree toggle (mark, then unmark, then mark again for the screenshot).
  const cropState = async () => evaluate(cdp, `(async () => { const st = ${STORE}; return st.areaView('${FOCUS_RACK}').cropTreeIds.includes(st.selectedId()); })()`);
  let cropOk = false;
  const crop0 = await cropState();
  await click(cdp, '#crop-button');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.areaView('${FOCUS_RACK}').cropTreeIds.includes(st.selectedId()) === ${!crop0} && !st.state.busy; })()`, 'crop toggle');
  await click(cdp, '#crop-button');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.areaView('${FOCUS_RACK}').cropTreeIds.includes(st.selectedId()) === ${crop0} && !st.state.busy; })()`, 'crop toggle back');
  if (!crop0) {
    await click(cdp, '#crop-button');
    await waitFor(cdp, `(async () => { const st = ${STORE}; return st.areaView('${FOCUS_RACK}').cropTreeIds.includes(st.selectedId()) && !st.state.busy; })()`, 'crop mark');
  }
  cropOk = (await cropState()) === true;
  // Mark: tick two competitors and add them to the Work Plan (multi-tree felling plan).
  const comps = await evaluate(cdp, `[...document.querySelectorAll('#competition-content input[data-draft]')].filter((i) => !i.disabled).slice(0, 2).map((i) => i.getAttribute('data-draft'))`);
  const compLabels = await evaluate(cdp, `(async () => { const st = ${STORE}; return ${JSON.stringify(comps)}.map((id) => st.treeLabel(id)); })()`);
  for (const id of comps) await click(cdp, `#competition-content input[data-draft="${id}"]`);
  await click(cdp, '#add-button');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.view.pending.length >= ${comps.length} && !st.state.busy && !st.state.batch; })()`, 'pending fells');
  await sleep(500);

  // ---- G5 short labels (map, competitor list, inspector header, Work Plan) -------------------------------------------------
  const mapTexts = await evaluate(cdp, VISIBLE_TEXTS(`document.getElementById('map-pane')`));
  const compTexts = await evaluate(cdp, VISIBLE_TEXTS(`document.getElementById('competition-content')`));
  const headTexts = await evaluate(cdp, VISIBLE_TEXTS(`document.querySelector('#tree-panel .ref-head')`));
  if (W !== 1920) await shot(cdp, `${W}x${H}-panel-open.png`);
  else await shot(cdp, '1920x1080-panel-open.png');
  await click(cdp, '[data-pane-button="plan"]');
  await sleep(300);
  const planTexts = await evaluate(cdp, VISIBLE_TEXTS(`document.getElementById('pane-plan')`));
  const scan = { map: mapTexts, competitors: compTexts, inspectorHeader: headTexts, workPlan: planTexts };
  const hits = Object.fromEntries(Object.entries(scan).map(([k, v]) => [k, v.filter((t) => ID_RE.test(t))]));
  const shortSeen = { map: mapTexts.filter((t) => /^R\d+-\d+$/.test(t)).length, competitors: compTexts.filter((t) => /^R\d+-\d+$/.test(t)).length,
    workPlan: planTexts.filter((t) => /R\d+-\d+/.test(t)).length, header: headTexts.find((t) => /^Rack \d+ · Tree \d+$/.test(t)) || null };
  const total = Object.values(hits).reduce((s, v) => s + v.length, 0);
  gate('G5', 'Short Tree Label', total === 0 && shortSeen.competitors >= 2 && shortSeen.workPlan >= comps.length && Boolean(shortSeen.header),
    `raw MA-…-NNN visible: map ${hits.map.length}, competitors ${hits.competitors.length}, inspector header ${hits.inspectorHeader.length}, Work Plan ${hits.workPlan.length}; ` +
    `short labels seen: map ${shortSeen.map}, competitors ${shortSeen.competitors}, Work Plan ${shortSeen.workPlan}, header "${shortSeen.header}"`, { hits, shortSeen });

  // Approve → Execute.
  await click(cdp, '#approve');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.view.approved !== null && !st.state.busy; })()`, 'approved');
  await sleep(300);
  await click(cdp, '#execute');
  await waitFor(cdp, `document.getElementById('execute-dialog').open`, 'execute dialog');
  await click(cdp, '#execute-confirm');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.view.approved === null && st.state.view.pending.length === 0 && !st.state.busy; })()`, 'executed', 40000);
  const felled = await evaluate(cdp, `(async () => { const st = ${STORE}; return ${JSON.stringify(comps)}.filter((id) => (st.itemOf('${FOCUS_RACK}', id) || {}).status === 'Felled').length; })()`);
  await sleep(400);
  const afterExec = (await evaluate(cdp, VISIBLE_TEXTS(`document.getElementById('map-pane')`))).filter((t) => /COMPLETED|HISTORY LOG/i.test(t));

  // Advance one year (no unexecuted work remains, so no consent is needed).
  const year0 = await evaluate(cdp, `(async () => { const st = ${STORE}; return st.state.view.source.ecologicalYear; })()`);
  await click(cdp, '#advance');
  await sleep(300);
  const consent = await evaluate(cdp, `document.getElementById('consent-dialog').open`);
  if (consent) await click(cdp, '#consent-advance');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.view.source.ecologicalYear === ${year0 + 1} && !st.state.busy; })()`, 'advanced', 60000);
  await waitReady(cdp, 'after advance');
  audit.collect();
  gate('G7', 'Core Interaction', selectedOk && cropOk && comps.length >= 2 && felled === comps.length && audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0,
    `clicked ${pick.label} at (${pick.x.toFixed(0)}, ${pick.y.toFixed(0)}) → selected ${sel.label} (header "${sel.header}"); Crop Tree toggled on/off; ` +
    `Work Plan marked ${comps.length} (${compLabels.join(', ')}) → Approve → Execute → ${felled} felled; ` +
    `console/page errors ${audit.issues.length}, CSP ${audit.csp.length}, 404/5xx/load failures ${audit.bad.length}`,
    { selected: sel, picked: pick, felled, issues: audit.issues.slice(0, 5), csp: audit.csp.slice(0, 5), bad: audit.bad.slice(0, 5) });

  // ---- G8 no completed-work clutter ------------------------------------------------------------------------------------
  const g8 = await evaluate(cdp, `(async () => { const st = ${STORE};
    const texts = ${VISIBLE_TEXTS(`document.getElementById('map-pane')`)};
    const svgText = [...document.querySelectorAll('#map text')].map((t) => t.textContent);
    const stumps = document.querySelectorAll('#crowns g.tree.s-Felled').length;
    return { clutter: texts.filter((t) => /COMPLETED|HISTORY LOG/i.test(t)), svgClutter: svgText.filter((t) => /COMPLETED|HISTORY LOG/i.test(t)),
      pills: document.querySelectorAll('#map [data-status-pill]').length, stumps, year: st.state.view.source.ecologicalYear }; })()`);
  gate('G8', 'Zero Completed-Work Map Clutter', afterExec.length === 0 && g8.clutter.length === 0 && g8.svgClutter.length === 0 && g8.pills === 0 && g8.stumps >= comps.length,
    `after Execute: ${afterExec.length} COMPLETED/HISTORY LOG texts in the map; after Advance to Year ${g8.year}: ${g8.clutter.length} visible + ${g8.svgClutter.length} SVG texts, ` +
    `${g8.pills} status pills; ${g8.stumps} felled stumps drawn as symbols only`, g8);
}

async function main() {
  if (!url) throw new Error('--url is required');
  mkdirSync(out, { recursive: true });
  const { cdp, child, profile } = await launch(1920, 1080);
  try {
    await seedTutorialOpeningNone(cdp);
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    // The WSL server's loopback relay can refuse the first connection for a moment.
    for (let i = 0; i < 50; i++) { try { await fetch(url, { signal: AbortSignal.timeout(2000) }); break; } catch { await sleep(200); } }
    await cdp.send('Page.navigate', { url });
    await sleep(600);
    // A fresh server starts blank (nothing drawn until a woodland is chosen): only the introduction is dismissed here; the
    // first viewport's newWoodland() creates the 5-rack woodland through the API and enters it.
    await dismissIntroOpening(cdp);
    const audit = makeAuditor(cdp);
    audit.collect();
    audit.issues.length = 0; audit.csp.length = 0; audit.bad.length = 0;
    for (const spec of VIEWPORTS) {
      try {
        await runViewport(cdp, audit, spec);
      } catch (error) {
        gate('FATAL', 'driver', false, error.message);
      }
      audit.issues.length = 0; audit.csp.length = 0; audit.bad.length = 0;
    }
    // Single-rack focus (M): only the focused rack is drawn; it stays horizontal with its ruler and name, and a real crown click
    // still selects exactly that tree. (The engine's woodland builder needs at least two racks, so a one-rack woodland cannot be
    // created here; single-rack focus is the one-rack view a player can reach.) Reported, not one of the 8 gates.
    try {
      await click(cdp, '#lane-mode-toggle');
      await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.singleLaneMode && !st.state.busy; })()`, 'single-rack focus on');
      await waitReady(cdp, 'single-rack focus');
      // R5: collapse the inspector first; the crown click below must expand it again.
      await setInspector(cdp, false);
      await waitReady(cdp, 'single-rack focus, inspector collapsed');
      const one = await evaluate(cdp, `(async () => { const st = ${STORE};
        const crowns = [...document.querySelectorAll('#crowns g[data-tree-id]')];
        let pickId = null, x = 0, y = 0;
        for (const g of crowns) { const r = g.querySelector('circle.crown').getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2;
          const top = document.elementFromPoint(x, y); if (top && top.closest('g[data-tree-id]') === g && r.width > 10) { pickId = g.getAttribute('data-tree-id'); break; } }
        const borders = [...document.querySelectorAll('#lane-borders [data-lane-border]')];
        const outline = (borders[0] || document.getElementById('area-outline')).getBoundingClientRect();
        return { racks: borders.length, w: outline.width, h: outline.height, labels: [...document.querySelectorAll('#ruler text')].map((t) => t.textContent),
          names: [...document.querySelectorAll('#lane-labels .rack-name-pill')].map((g) => g.textContent), pickId, x, y, pickLabel: pickId ? st.treeLabel(pickId) : null }; })()`);
      let selected = null;
      if (one.pickId) {
        await mouseAt(cdp, one.x, one.y, true);
        await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() !== null && !st.state.busy; })()`, 'one-rack selection');
        selected = await evaluate(cdp, `(async () => { const st = ${STORE}; return st.treeLabel(st.selectedId()); })()`);
      }
      const treeExpands = await evaluate(cdp, `document.getElementById('workspace').getAttribute('data-inspector') === 'open'`);
      await click(cdp, '#lane-mode-toggle');
      await waitFor(cdp, `(async () => { const st = ${STORE}; return !st.state.singleLaneMode && !st.state.busy; })()`, 'single-rack focus off');
      audit.collect();
      info(`single-rack focus: ${one.racks} rack drawn, border ${one.w.toFixed(0)}x${one.h.toFixed(0)}px (w>h=${one.w > one.h}), rack names ${JSON.stringify(one.names)}, ` +
        `ruler ${one.labels.join(', ')}; with the inspector collapsed, clicked ${one.pickLabel} → selected ${selected}, inspector re-expanded: ${treeExpands}; page errors ${audit.issues.length}`);
      summary.treeClickExpandsInspector = treeExpands;
      summary.singleRackFocus = { ...one, selected, pageErrors: audit.issues.slice(0, 3) };
    } catch (error) { info('single-rack focus check error: ' + error.message); }
    // Money On check (R2: Cash and Landowner hours appear only when Money is On). Reported, not one of the 8 gates.
    try {
      const view = (await fetchJson(cdp, 'api/multi/view')).payload.view;
      await fetchJson(cdp, 'api/multi/woodland/new', { choice: 'preset', presetId: PRESET, economyEnabled: true, fence: fenceOf(view), confirmDiscardUnsaved: true });
      await cdp.send('Page.navigate', { url });
      await sleep(500);
      await enterWoodland(cdp);
      await waitReady(cdp, 'Money On woodland');
      const money = await evaluate(cdp, `(() => ({ cash: !document.getElementById('status-cash').hidden && document.getElementById('status-cash-value').textContent,
        hours: !document.getElementById('status-hours').hidden && document.getElementById('status-hours-value').textContent,
        pill: document.querySelector('.ov-status').innerText.replace(/\\s+/g, ' ') }))()`);
      info(`Money On status pill: "${money.pill}" (cash shown: ${Boolean(money.cash)}, hours shown: ${Boolean(money.hours)})`);
      summary.moneyOn = money;
    } catch (error) { info('Money On check skipped: ' + error.message); }
    // Repair cycle 1 (S-2): with Money On, queue a Fell and a Prune, open the Work Plan and require zero raw engine tree IDs in its
    // visible text (the felling-dispositions and non-harvest tables used to print them). The History drawer is scanned too.
    try {
      let v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
      const trees = v.areas.find((a) => a.areaId === FOCUS_RACK).trees.map((t) => t.treeId);
      const queue = async (path, extra, skip) => {
        for (const treeId of trees.slice(0, 60)) {
          if (treeId === skip) continue;
          const r = await fetchJson(cdp, path, { fence: fenceOf(v), areaId: FOCUS_RACK, treeId, ...extra });
          v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
          if (r.status === 200) return treeId;
        }
        return null;
      };
      const pruned = await queue('api/multi/prune/add', {});
      const felled = await queue('api/multi/pending/add', { reason: 'fullscreen-layout gate: Money On raw-ID check' }, pruned);
      await cdp.send('Page.navigate', { url });
      await sleep(500);
      await enterWoodland(cdp);
      await waitReady(cdp, 'Money On woodland with a Fell and a Prune');
      await click(cdp, '[data-pane-button="plan"]');
      // UI Redesign Slice 2: the detailed quote tables sit in the Work Plan's "Quote details" disclosure; open it to scan them.
      await waitFor(cdp, `!document.getElementById('plan-quote-details').hidden`, 'Quote details disclosure');
      if (!(await evaluate(cdp, `document.getElementById('plan-quote-details').open`))) await click(cdp, '#plan-quote-details > summary');
      await waitFor(cdp, `(() => { const t = document.getElementById('pane-plan').innerText;
        return /Felling dispositions/.test(t) && /Non-harvest labour/.test(t); })()`, 'Money On Work Plan quote tables');
      const planTexts = await evaluate(cdp, VISIBLE_TEXTS(`document.getElementById('pane-plan')`));
      const planLeaks = planTexts.filter((t) => ID_RE.test(t));
      await click(cdp, '#history-open');
      await waitFor(cdp, `!document.getElementById('history-drawer').hidden`, 'History drawer open');
      await sleep(600);
      const historyLeaks = (await evaluate(cdp, VISIBLE_TEXTS(`document.getElementById('history-drawer')`))).filter((t) => ID_RE.test(t));
      await click(cdp, '#history-close');
      gate('M1', 'Money On Work Plan and History show no raw tree IDs', Boolean(pruned && felled) && planLeaks.length === 0 && historyLeaks.length === 0,
        `queued Prune ${pruned ? 'yes' : 'NO'} + Fell ${felled ? 'yes' : 'NO'}; #pane-plan ${planTexts.length} visible texts, ${planLeaks.length} raw IDs ` +
        `${JSON.stringify(planLeaks.slice(0, 4))}; History drawer ${historyLeaks.length} raw IDs ${JSON.stringify(historyLeaks.slice(0, 4))}`);
    } catch (error) { gate('M1', 'Money On Work Plan and History show no raw tree IDs', false, 'check error: ' + error.message); }
  } finally {
    try { await cdp.send('Browser.close'); } catch { /* ignore */ }
    cdp.close();
    await sleep(800);
    try { child.kill(); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  summary.finishedUtc = new Date().toISOString();
  summary.failures = failures;
  summary.overall = failures === 0 ? 'PASS' : 'FAIL';
  writeFileSync(join(out, 'fullscreen-layout-summary.json'), JSON.stringify(summary, null, 2));
  log(`OVERALL ${summary.overall} (${failures} failed)`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => { log('FAIL FATAL ' + error.message); process.exit(1); });
