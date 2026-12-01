// CCF Multi 2D — Crown sprites, Sheet v2 icons and unified rack UI (CCF-2D-CROWNUI-20261130), real Edge over CDP.
// Modes: 'main' (art, icon identity, 1/2/5/8/10-rack navigation, mini-map jump, Pending -> Approve -> Execute pills,
// 2,700-stem performance, colour + greyscale screenshots at 1920x1080 and 1280x720, Save v3) and 'load' (after a server
// restart: Load the Save v3 slot and check the woodland and rack names come back).
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const mode = opt('mode', 'main');
const slotName = opt('slot', 'crownui-v3');
const url = opt('url');
const out = opt('out', '.');
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const expectedPath = join(out, 'crownui-expected.json');
let vpLabel = '[1920x1080]';
let failures = 0;
const log = (line) => console.log(line);
function check(ok, title) {
  log(`${ok ? 'PASS' : 'FAIL'} ${vpLabel} ${mode}: ${title}`);
  if (!ok) failures++;
}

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
  const profile = join(tmpdir(), 'ccf-crownui-edge-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${height}`,
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', detached: false });
  let target = null;
  for (let attempt = 0; attempt < 200 && !target; attempt++) {
    await new Promise((r) => setTimeout(r, 100));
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
    if (await evaluate(cdp, 'Boolean(' + expression + ')').catch(() => false)) return true;
    await sleep(100);
  }
  const alert = await evaluate(cdp, "document.getElementById('alert')?.textContent?.slice(0, 240) || ''").catch(() => '');
  throw new Error('timed out waiting for ' + what + ' | alert=' + alert);
}
async function setViewport(cdp, w, h) {
  vpLabel = `[${w}x${h}]`;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
}
async function click(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 15000);
  await evaluate(cdp, `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await sleep(80);
  const rect = await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, ok: r.width > 0 && r.height > 0 }; })()`);
  if (!rect || !rect.ok) throw new Error('cannot click ' + selector);
  const base = { x: rect.x, y: rect.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await sleep(200);
}
async function pressKey(cdp, key, vk) {
  const params = { key, code: key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: key === 'Enter' ? '\r' : undefined };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
  await sleep(200);
}
async function shot(cdp, name) {
  await sleep(250);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = join(out, `crownui-${mode}-${name}-${vpLabel.slice(1, -1)}.png`);
  writeFileSync(file, Buffer.from(data.data, 'base64'));
  log('SHOT ' + file);
}
async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => { const r = await fetch(${JSON.stringify(path)}, ${body === undefined
    ? `{ method: 'GET', cache: 'no-store' }`
    : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text(); let p = null; try { p = JSON.parse(raw); } catch {} return { status: r.status, payload: p }; })()`);
}
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
async function currentView(cdp) { return (await fetchJson(cdp, 'api/multi/view')).payload.view; }

// The page's own module instances (same URLs as main.js imports, so the same live state).
const STORE = "(await import(new URL('multi/store.js', location.href).href))";
const RENDERER = "(await import(new URL('multi/map/renderer-svg.js', location.href).href))";
const MINIMAP = "(await import(new URL('multi/map/minimap.js', location.href).href))";

function makeAuditor(cdp) {
  const bad = [], consoleIssues = [], csp = [], art = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') consoleIssues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') consoleIssues.push(JSON.stringify(e.params.args).slice(0, 300));
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
        else if (!(e.params.entry.source === 'network' && /status of (400|409)/.test(txt))) consoleIssues.push(txt);
      }
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status, u = e.params.response?.url || '';
        if (st === 404 || st >= 500) bad.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
        if (/\/multi\/art\//.test(u)) art.push(st + ' ' + u.replace(/^.*\/multi\/art\//, ''));
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL ' + u);
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
      if (e.method === 'Network.requestWillBeSent') {
        const u = e.params.request?.url || '';
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL-REQ ' + u);
      }
    }
    cdp.events.length = 0;
  };
  return { collect, bad, consoleIssues, csp, art };
}

async function waitReady(cdp, what) {
  await waitFor(cdp, `document.getElementById('crowns') && document.querySelectorAll('#crowns use').length > 0 &&
    !document.documentElement.classList.contains('busy')`, what + ': map drawn', 40000);
}
async function waitArt(cdp) {
  await waitFor(cdp, `document.querySelectorAll('symbol[data-art-state="ready"][data-art]').length >= 35 ||
    document.querySelectorAll('symbol[data-art-state="failed"]').length > 0`, 'art symbols settled', 30000);
}
async function reread(cdp, what) {
  await click(cdp, '#reread');
  await waitReady(cdp, what);
}
async function navigate(cdp, what) {
  await cdp.send('Page.navigate', { url });
  await sleep(400);
  await waitReady(cdp, what);
  await waitArt(cdp);
}
async function newWoodland(cdp, body, what) {
  const view = await currentView(cdp);
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { ...body, economyEnabled: false, fence: fenceOf(view), confirmDiscardUnsaved: true });
  if (made.status !== 200) throw new Error(what + ': woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 300));
  await navigate(cdp, what);
}

// Player-facing wording audit: visible text plus aria-label / title / placeholder of every element.
const WORDING_AUDIT = `(() => {
  const bad = [];
  const re = /\\b(lanes?|areas?)\\b/i;
  const clean = (s) => s.replace(/basal area/gi, '');
  for (const line of document.body.innerText.split('\\n')) if (re.test(clean(line))) bad.push('TEXT: ' + line.trim().slice(0, 120));
  for (const elx of document.querySelectorAll('[aria-label],[title],[placeholder]')) {
    for (const a of ['aria-label', 'title', 'placeholder']) {
      const v = elx.getAttribute(a);
      if (v && re.test(clean(v))) bad.push(a + ': ' + v.slice(0, 120));
    }
  }
  if (re.test(clean(document.title))) bad.push('document.title: ' + document.title);
  return [...new Set(bad)];
})()`;

async function rackLayout(cdp, n, label) {
  const r = await evaluate(cdp, `(async () => { const st = ${STORE};
    const areas = st.allAreas();
    const vis = st.visibleLaneIds(areas, st.state.areaId, st.state.singleLaneMode, window.innerWidth);
    const borders = [...document.querySelectorAll('#lane-borders [data-lane-border]')].map((e) => e.getAttribute('data-lane-border'));
    const pills = [...document.querySelectorAll('#lane-borders .lane-label-pill text')].map((e) => e.textContent);
    const mm = document.getElementById('woodland-minimap');
    const toggle = document.getElementById('lane-mode-toggle');
    return { n: areas.length, focused: st.state.areaId, focusedName: st.rackName(st.state.areaId), vis, borders, pills,
      minimapVisible: Boolean(mm && !mm.hidden && mm.getBoundingClientRect().width > 0),
      minimapRacks: mm ? mm.querySelectorAll('[data-minimap-lane]').length : 0,
      minimapLabels: mm ? [...mm.querySelectorAll('.minimap-label')].map((t) => t.textContent) : [],
      chips: [...document.querySelectorAll('#area-switch .area-name')].map((e) => e.textContent),
      toggleVisible: Boolean(toggle && !toggle.hidden), toggleText: toggle ? toggle.textContent : '',
      activeBorder: document.querySelector('.lane-border-active')?.getAttribute('data-lane-border') || null,
      subtitle: document.getElementById('map-subtitle')?.textContent || '' }; })()`);
  const expectNames = Array.from({ length: n }, (_, i) => 'Rack ' + (i + 1));
  const neighboursOk = n === 1 ? r.borders.length === 0 : r.borders.length === r.vis.length && r.vis.length >= 2 && r.vis.includes(r.focused);
  check(r.n === n && neighboursOk && r.activeBorder === (n === 1 ? null : r.focused) &&
    (n === 1 || r.pills.some((p) => p === r.focusedName + ' · focused')) && r.minimapVisible && r.minimapRacks === n &&
    JSON.stringify(r.chips) === JSON.stringify(expectNames) && r.toggleVisible === (n >= 2),
    `D3 ${label}: ${n}-rack woodland shows the focused rack + neighbours (${JSON.stringify(r.borders)} around ${r.focusedName}), mini-map ${r.minimapRacks} racks, chips ${JSON.stringify(r.chips)}`);
  return r;
}

async function minimapJump(cdp, areaId, label) {
  await click(cdp, `#woodland-minimap [data-minimap-lane="${areaId}"] .minimap-poly`);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.areaId === ${JSON.stringify(areaId)} && !st.state.busy; })()`, 'mini-map jump to ' + areaId);
  await waitReady(cdp, 'after jump');
  const r = await evaluate(cdp, `(async () => { const st = ${STORE}; return {
    focused: st.state.areaId, name: st.rackName(st.state.areaId),
    chipPressed: document.querySelector('#area-switch [data-area="' + st.state.areaId + '"]')?.getAttribute('aria-pressed'),
    activeBorder: document.querySelector('.lane-border-active')?.getAttribute('data-lane-border') || null,
    minimapActive: document.querySelector('#woodland-minimap .minimap-lane.active')?.getAttribute('data-minimap-lane'),
    rows: document.getElementById('rows-shown')?.textContent || '' }; })()`);
  check(r.focused === areaId && r.chipPressed === 'true' && r.minimapActive === areaId &&
    (r.activeBorder === null || r.activeBorder === areaId) && r.rows.includes(r.name),
    `D3 ${label}: mini-map click focuses ${r.name} (chip pressed, map + mini-map + tree table in sync: "${r.rows}")`);
}

async function artChecks(cdp, audit) {
  await waitArt(cdp);
  const a = await evaluate(cdp, `(async () => {
    const syms = [...document.querySelectorAll('symbol[data-art]')];
    const res = [];
    for (const s of syms) {
      const img = s.querySelector('image');
      const href = img ? img.getAttribute('href') : '';
      let w = 0, h = 0;
      if (href.startsWith('data:image/png')) {
        const im = new Image(); im.src = href;
        try { await im.decode(); } catch {}
        w = im.naturalWidth; h = im.naturalHeight;
      }
      res.push({ id: s.id, file: s.getAttribute('data-art'), state: s.getAttribute('data-art-state'), bytes: href.length, w, h });
    }
    return res; })()`);
  audit.collect();
  const crowns = a.filter((x) => x.file.startsWith('crowns/'));
  const icons = a.filter((x) => x.file.startsWith('icons/'));
  check(crowns.length === 18 && crowns.every((c) => c.state === 'ready' && c.w >= 256 && c.h >= 256),
    `D2 18 crown sprites (6 species x 3 variants) load from local routes, naturalWidth >= 256 (${crowns.map((c) => c.id.replace('ccf-crown-', '') + ':' + c.w).join(', ')})`);
  check(icons.length === 17 && icons.every((c) => c.state === 'ready' && c.w > 0 && c.bytes > 2000),
    `D1 17 Sheet v2 icon identities present and non-empty (${icons.map((c) => c.id + ':' + c.w + 'px').join(', ')})`);
  const art200 = audit.art.filter((x) => x.startsWith('200 ')).length;
  check(art200 >= 35 && audit.art.every((x) => x.startsWith('200 ')), `D2 every art route answered HTTP 200 (${art200} responses, ${audit.art.length} total)`);
  return a;
}

async function crownGeometry(cdp, label) {
  const g = await evaluate(cdp, `(() => {
    const out = { n: 0, bad: [], hrefs: {}, variants: {} };
    for (const grp of document.querySelectorAll('#crowns g[data-tree-id]')) {
      const c = grp.querySelector('circle.crown'); const u = grp.querySelector('use.crown-art');
      if (!c || !u) continue;
      out.n++;
      const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'), r = +c.getAttribute('r');
      const x = +u.getAttribute('x'), y = +u.getAttribute('y'), w = +u.getAttribute('width'), h = +u.getAttribute('height');
      const t = u.getAttribute('transform') || '';
      const m = /^rotate\\((-?[\\d.]+) (-?[\\d.]+) (-?[\\d.]+)\\)$/.exec(t);
      const href = u.getAttribute('href');
      out.hrefs[href.replace(/-\\d$/, '')] = (out.hrefs[href.replace(/-\\d$/, '')] || 0) + 1;
      out.variants[grp.getAttribute('data-tree-id')] = href;
      const near = (p, q) => Math.abs(p - q) <= 0.0015;
      if (!(near(x, cx - r) && near(y, cy - r) && near(w, 2 * r) && w === h && m && near(+m[2], cx) && near(+m[3], cy)) && !/standing-dead/.test(href)) {
        if (out.bad.length < 5) out.bad.push({ id: grp.getAttribute('data-tree-id'), cx, cy, r, x, y, w, h, t });
      }
    }
    return out; })()`);
  check(g.n > 0 && g.bad.length === 0,
    `D2 ${label}: ${g.n} crowns drawn at x = u - r, y = v - r, width = height = 2r, rotated about (u, v); zero elliptical crowns (bad=${JSON.stringify(g.bad)})`);
  return g;
}

async function iconIdentity(cdp) {
  // Legend and Work Plan use the same symbol for the same verb; status words are exact.
  await click(cdp, '#legend-toggle');
  await waitFor(cdp, "!document.getElementById('legend-panel').hidden", 'full legend open');
  const lg = await evaluate(cdp, `(() => { const m = {};
    for (const li of document.querySelectorAll('#legend > li[data-legend-key]')) {
      m[li.getAttribute('data-legend-key')] = { uses: [...li.querySelectorAll('use')].map((u) => u.getAttribute('href')), name: li.querySelector('.legend-name')?.textContent };
    }
    const chips = [...document.querySelectorAll('#legend-compact-items .legend-chip use')].map((u) => u.getAttribute('href'));
    return { m, chips, heading: document.getElementById('legend-heading').textContent }; })()`);
  await shot(cdp, 'legend-full');
  await click(cdp, '#legend-toggle');
  const want = { fell: '#ccf-action-fell', prune: '#ccf-action-prune', 'clear-undergrowth': '#ccf-action-clear', plant: '#ccf-action-plant',
    'shelter-active': '#ccf-action-shelter', 'shelter-expired': '#ccf-action-shelter-expired', 'spot-clear': '#ccf-action-spot',
    selected: '#ccf-selected-tree', crop: '#ccf-crop-tree', pending: '#ccf-status-pending', approved: '#ccf-status-approved',
    felled: '#ccf-status-completed', 'standing-dead': '#ccf-deadwood', seedlings: '#ccf-natural-seedlings', undergrowth: '#ccf-undergrowth',
    browse: '#ccf-browse', sitka: '#ccf-crown-sitka-spruce-1', oak: '#ccf-crown-sessile-oak-1', beech: '#ccf-crown-beech-1' };
  const missing = Object.entries(want).filter(([k, href]) => !lg.m[k] || !lg.m[k].uses.includes(href)).map(([k]) => k);
  check(missing.length === 0, `D1 full legend shows every Sheet v2 identity (${Object.keys(lg.m).length} entries; ${lg.heading}; missing=${JSON.stringify(missing)})`);
  check(lg.m.pending?.name === 'PENDING' && lg.m.approved?.name === 'APPROVED' && lg.m.felled?.name === 'COMPLETED · HISTORY LOG',
    `D1 status words exact in the legend: ${lg.m.pending?.name} / ${lg.m.approved?.name} / ${lg.m.felled?.name}`);
  return lg;
}

async function spotAndClearChecks(cdp) {
  const spot = await evaluate(cdp, `(() => { const s = document.getElementById('ccf-spot-clear'); const green = [];
    for (const e of s.querySelectorAll('*')) { for (const a of ['fill', 'stroke']) { const v = (e.getAttribute(a) || '').toLowerCase();
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(v); if (m) { const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
        if (g > r + 25 && g > b + 25) green.push(v); } } }
    return { green, uses: s.querySelectorAll('use, image').length }; })()`);
  check(spot.green.length === 0 && spot.uses === 0, `D1 Spot Clear map ring (#ccf-spot-clear, r = 0.564 m) is seedling-free: no green plant marks inside (${JSON.stringify(spot)})`);
}

async function workPlanCycle(cdp) {
  const view = await currentView(cdp);
  const st = await evaluate(cdp, `(async () => { const st = ${STORE}; return { areaIdx: st.state.view.areas.findIndex((a) => a.areaId === st.state.areaId), areaId: st.state.areaId,
    cells: st.state.ecology ? st.state.ecology.cellsCompact.filter((r) => r[7] > 0).slice(0, 3) : [] }; })()`);
  const area = view.areas.find((a) => a.areaId === st.areaId);
  const tree = area.trees.find((t) => t.isLiving && !t.isCrop);
  const add = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(view), areaId: st.areaId, treeId: tree.treeId, reason: 'CrownUI check' });
  const cellRow = st.cells.find((r) => r[0] === st.areaIdx);
  let clear = { status: 0 };
  if (cellRow) {
    const v2 = await currentView(cdp);
    clear = await fetchJson(cdp, 'api/multi/clear/add', { fence: fenceOf(v2), areaId: st.areaId, column: cellRow[1], row: cellRow[2] });
  }
  check(add.status === 200, `D1 setup: a Pending Fell queued on ${tree.treeId} (HTTP ${add.status}); ClearUndergrowth on a seedling cell (HTTP ${clear.status})`);
  await reread(cdp, 'after queuing work');
  await click(cdp, '#view-plan');
  await sleep(300);
  const pend = await evaluate(cdp, `(() => ({
    pills: [...document.querySelectorAll('.wp-pill')].map((p) => ({ icon: p.getAttribute('data-action-icon'), text: p.textContent.trim() })),
    ring: Boolean(document.querySelector('#marks circle.ring-pending')), action: Boolean(document.querySelector('#marks use.ib-action[href="#ccf-action-fell"]')),
    chip: Boolean(document.querySelector('#marks use.ib-pending')),
    spared: document.querySelectorAll('#clear-cells [data-spared-seedlings="true"]').length,
    glyphs: /[☑✂]|◷\\s*(P\\b|Pending)|✓\\s*(A\\b|Approved)/.test((document.getElementById('side')?.innerText || '') + (document.getElementById('legend-bar')?.innerText || '') +
      [...document.querySelectorAll('#marks text, #legend')].map((e) => e.textContent).join(' ')) }))()`);
  const fellPill = pend.pills.find((p) => p.icon === 'ccf-action-fell');
  check(Boolean(fellPill) && fellPill.text.includes('PENDING') && pend.ring && pend.action && pend.chip,
    `D1 Pending Fell: Work Plan row uses #ccf-action-fell + "PENDING" chip; map shows dashed amber ring + axe badge + clock chip (${JSON.stringify(fellPill)})`);
  check(!pend.glyphs, 'D1 no placeholder status glyphs (◷P / ✓A / ☑ / ✂) in the side panel, legend or map badges');
  await shot(cdp, 'pending');
  await click(cdp, '#approve');
  await waitFor(cdp, "[...document.querySelectorAll('.wp-pill')].some((p) => p.textContent.includes('APPROVED'))", 'approved chips');
  const appr = await evaluate(cdp, `(() => ({ ring: Boolean(document.querySelector('#marks circle.ring-approved')), chip: Boolean(document.querySelector('#marks use.ib-approved')) }))()`);
  check(appr.ring && appr.chip, 'D1 Approved: "APPROVED" chips in the Work Plan; map shows the solid pale-blue ring + check chip');
  await shot(cdp, 'approved');
  await click(cdp, '#execute');
  await waitFor(cdp, "document.getElementById('execute-confirm') && !document.getElementById('execute-confirm').disabled && document.getElementById('execute-confirm').offsetParent !== null", 'execute dialog');
  await click(cdp, '#execute-confirm');
  await waitFor(cdp, `document.querySelector('#crowns g[data-tree-id="${tree.treeId}"]')?.getAttribute('class')?.includes('s-Felled')`, 'tree felled');
  await sleep(300);
  const done = await evaluate(cdp, `(() => ({ chips: [...document.querySelectorAll('[data-status-chip="completed"]')].map((c) => c.textContent.trim()),
    badge: Boolean(document.querySelector('#marks use.ib-executed')) }))()`);
  check(done.chips.some((t) => t === 'COMPLETED · HISTORY LOG') && done.badge,
    `D1 Completed: "COMPLETED · HISTORY LOG" chip (${done.chips.length}) and the clipboard badge on the felled stump`);
}

// Clear Undergrowth on a 2.5 m cell that the engine reports as holding natural seedlings: the whole cell is marked and the
// seedling cohort marker stays drawn inside it. Advances up to three real years until such a cell exists.
async function clearSparesSeedlings(cdp) {
  let cell = null;
  for (let year = 0; year < 4 && !cell; year++) {
    cell = await evaluate(cdp, `(async () => { const st = ${STORE}; const idx = st.state.view.areas.findIndex((a) => a.areaId === st.state.areaId);
      const row = (st.state.ecology?.cellsCompact || []).find((r) => r[0] === idx && r[7] > 0); return row ? { areaId: st.state.areaId, column: row[1], row: row[2] } : null; })()`);
    if (!cell) {
      const v = await currentView(cdp);
      const adv = await fetchJson(cdp, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: false });
      if (adv.status !== 200) break;
      await reread(cdp, 'after a year advance');
    }
  }
  check(Boolean(cell), 'D1 setup: found a 2.5 m cell with natural seedlings in the focused rack ' + JSON.stringify(cell));
  if (!cell) return;
  const v = await currentView(cdp);
  const add = await fetchJson(cdp, 'api/multi/clear/add', { fence: fenceOf(v), ...cell });
  await reread(cdp, 'after Clear Undergrowth');
  const r = await evaluate(cdp, `(() => { const g = document.querySelector('#clear-cells [data-clear-cell="${cell.column}:${cell.row}"]');
    return g ? { spared: g.getAttribute('data-spared-seedlings'), poly: Boolean(g.querySelector('polygon')), marker: g.querySelector('use')?.getAttribute('href') } : null; })()`);
  check(add.status === 200 && r && r.poly && r.spared === 'true' && r.marker === '#ccf-natural-seedlings',
    `D1 Clear Undergrowth covers the whole 2.5 m cell and visibly spares its seedlings (HTTP ${add.status}, ${JSON.stringify(r)})`);
  for (let i = 0; i < 6; i++) await click(cdp, '#zoom-in');
  await shot(cdp, 'clear-undergrowth-spares-seedlings');
  await click(cdp, '#zoom-fit');
}

async function speciesPreset(cdp, presetId, wanted, name) {
  await newWoodland(cdp, { choice: 'preset', presetId }, presetId);
  const ids = await evaluate(cdp, `(async () => (${STORE}).allAreas().map((a) => a.areaId))()`);
  let hrefs = {};
  for (const id of ids) {
    if (id !== ids[0]) await minimapJump(cdp, id, presetId);
    const g = await crownGeometry(cdp, presetId + ' ' + id);
    for (const [k, n] of Object.entries(g.hrefs)) hrefs[k] = (hrefs[k] || 0) + n;
    if (wanted.every((w) => hrefs[w] > 0)) break;
  }
  check(wanted.every((w) => hrefs[w] > 0), `D2 ${presetId}: species drawn with their own sprites ${JSON.stringify(hrefs)}`);
  for (let i = 0; i < 4; i++) await click(cdp, '#zoom-in');
  await shot(cdp, name + '-zoom');
  await evaluate(cdp, "document.documentElement.style.filter = 'grayscale(1)'");
  await shot(cdp, name + '-zoom-greyscale');
  await evaluate(cdp, "document.documentElement.style.filter = ''");
}

async function syntheticRackChecks(cdp) {
  const r = await evaluate(cdp, `(async () => { const st = ${STORE};
    const mk = (n) => Array.from({ length: n }, (_, i) => ({ areaId: 'SYN-' + (i + 1) }));
    const ten = mk(10);
    return { one: st.visibleLaneIds(mk(1), 'SYN-1', false, 1920), two: st.visibleLaneIds(mk(2), 'SYN-2', false, 1280),
      tenFirst: st.visibleLaneIds(ten, 'SYN-1', false, 1920), tenMid: st.visibleLaneIds(ten, 'SYN-5', false, 1920),
      tenLast: st.visibleLaneIds(ten, 'SYN-10', false, 1920), tenMid1280: st.visibleLaneIds(ten, 'SYN-5', false, 1280),
      tenSingle: st.visibleLaneIds(ten, 'SYN-5', true, 1920) }; })()`);
  check(JSON.stringify(r.one) === '["SYN-1"]' && JSON.stringify(r.two) === '["SYN-1","SYN-2"]' &&
    JSON.stringify(r.tenFirst) === '["SYN-1","SYN-2"]' && JSON.stringify(r.tenMid) === '["SYN-4","SYN-5","SYN-6"]' &&
    JSON.stringify(r.tenLast) === '["SYN-9","SYN-10"]' && r.tenMid1280.length === 2 && r.tenMid1280.includes('SYN-5') &&
    JSON.stringify(r.tenSingle) === '["SYN-5"]',
    `D3 synthetic 1- and 10-rack layout rule (presentation-only; engine allows 2-8): ${JSON.stringify(r)}`);
  // Synthetic 10-rack mini-map: draw it from a 10-polygon overview, check labels and jump callback, then reload.
  const mm = await evaluate(cdp, `(async () => { const st = ${STORE}; const mm = ${MINIMAP};
    const saved = st.state.standOverview, savedArea = st.state.areaId;
    st.state.standOverview = { areas: Array.from({ length: 10 }, (_, i) => ({ areaId: 'SYN-' + (i + 1), label: 'Lane ' + (i + 1),
      polygon: [{ xm: 0, zm: i * 8 }, { xm: 80, zm: i * 8 }, { xm: 80, zm: i * 8 + 8 }, { xm: 0, zm: i * 8 + 8 }], stand: { livingCount: 10 } })) };
    st.state.areaId = 'SYN-7';
    let jumped = null;
    mm.renderMinimap((id) => { jumped = id; });
    const host = document.getElementById('woodland-minimap');
    const labels = [...host.querySelectorAll('.minimap-label')].map((t) => t.textContent);
    host.querySelector('[data-minimap-lane="SYN-3"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const title = host.querySelector('.minimap-title').textContent, scope = host.querySelector('.minimap-mode').textContent;
    st.state.standOverview = saved; st.state.areaId = savedArea;
    return { labels, jumped, title, scope }; })()`);
  check(mm.labels.length === 10 && mm.labels[0] === 'R1' && mm.labels[9] === 'R10' && mm.jumped === 'SYN-3' && mm.title === 'Woodland (10 racks)' &&
    mm.scope.startsWith('Rack 7 focused'), `D3 synthetic 10-rack mini-map: ${JSON.stringify(mm)}`);
  await navigate(cdp, 'restore after synthetic mini-map');
}

async function performance(cdp) {
  const runs = await evaluate(cdp, `(async () => { const rd = ${RENDERER};
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const times = [];
    for (let i = 0; i < 7; i++) {
      const t0 = performance.now(); rd.svgRenderer.render(); document.getElementById('map').getBoundingClientRect(); await frame();
      times.push(performance.now() - t0);
    }
    return { times, crowns: document.querySelectorAll('#crowns use.crown-art').length }; })()`);
  const sorted = runs.times.slice().sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  log(`PERF full-frame render (render() + layout + 2 animation frames), ${runs.crowns} crowns: median ${median.toFixed(1)} ms, all ${runs.times.map((t) => t.toFixed(1)).join(', ')} ms`);
  // Cold: reload; an in-page observer records when the crowns layer first holds every crown, and resource timings show
  // when the woodland reads and the 35 art files finished.
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__crownuiT = {};
    new MutationObserver(function () { var n = document.querySelectorAll('#crowns use.crown-art').length;
      if (n >= ${runs.crowns} && !window.__crownuiT.allCrowns) window.__crownuiT.allCrowns = performance.now(); })
      .observe(document, { childList: true, subtree: true });` });
  await cdp.send('Page.navigate', { url });
  await sleep(200);
  await waitReady(cdp, 'cold reload');
  await waitArt(cdp);
  const cold = await evaluate(cdp, `(() => { const res = performance.getEntriesByType('resource');
    const end = (re) => Math.max(0, ...res.filter((r) => re.test(r.name)).map((r) => r.responseEnd));
    return { allCrowns: window.__crownuiT?.allCrowns || null, artDone: end(/\\/multi\\/art\\//), readsDone: end(/\\/api\\/multi\\/(view|stand)/),
      domContentLoaded: performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd || 0 }; })()`);
  log(`PERF cold reload: DOMContentLoaded ${cold.domContentLoaded.toFixed(0)} ms, woodland reads done ${cold.readsDone.toFixed(0)} ms, ` +
    `all ${runs.crowns} crowns in the DOM ${cold.allCrowns === null ? 'n/a' : cold.allCrowns.toFixed(0)} ms, 35 art files done ${cold.artDone.toFixed(0)} ms (after navigation start)`);
  // Pan/zoom responsiveness: zoom in and out, timing each full re-render.
  const zoom = await evaluate(cdp, `(async () => { const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const t = []; for (const id of ['zoom-in', 'zoom-in', 'zoom-out', 'zoom-out']) { const t0 = performance.now(); document.getElementById(id).click(); await frame(); t.push(performance.now() - t0); }
    return t; })()`);
  log(`PERF zoom step re-render: ${zoom.map((t) => t.toFixed(1)).join(', ')} ms`);
  check(runs.crowns >= 2500 && median < 250, `D2 ${runs.crowns}-crown stand renders without a visible stall (median full frame ${median.toFixed(1)} ms < 250 ms)`);
  return { median, crowns: runs.crowns, times: runs.times, cold, zoom };
}

async function crownGallery(cdp, name) {
  // A test-only overlay showing all 18 crown symbols at one size, so colour and greyscale differences are easy to compare.
  await evaluate(cdp, `(() => { const NS = 'http://www.w3.org/2000/svg';
    const species = ['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine', 'downy-birch', 'common-alder'];
    const g = document.createElementNS(NS, 'svg'); g.id = 'crownui-gallery'; g.setAttribute('viewBox', '0 0 660 340');
    g.setAttribute('width', '660'); g.setAttribute('height', '340');
    g.style.position = 'fixed'; g.style.left = '10px'; g.style.top = '10px'; g.style.zIndex = '99'; g.style.background = '#1b2430';
    species.forEach((sp, i) => { for (let v = 1; v <= 3; v++) { const u = document.createElementNS(NS, 'use');
      u.setAttribute('href', '#ccf-crown-' + sp + '-' + v); u.setAttribute('x', 10 + i * 108); u.setAttribute('y', 10 + (v - 1) * 108);
      u.setAttribute('width', 100); u.setAttribute('height', 100); g.append(u); } });
    document.body.append(g); })()`);
  await shot(cdp, name + '-colour');
  await evaluate(cdp, "document.documentElement.style.filter = 'grayscale(1)'");
  await shot(cdp, name + '-greyscale');
  await evaluate(cdp, "document.documentElement.style.filter = ''; document.getElementById('crownui-gallery').remove()");
}

async function mainPhase(cdp) {
  const audit = makeAuditor(cdp);
  await setViewport(cdp, 1920, 1080);
  await navigate(cdp, 'MA-1 initial load');
  await artChecks(cdp, audit);
  audit.collect();
  check(audit.bad.length === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0,
    `D4 initial load: zero 404/5xx/external requests, zero console errors, zero CSP violations (net=${JSON.stringify(audit.bad)}, console=${JSON.stringify(audit.consoleIssues)}, csp=${audit.csp.length})`);

  // ---- 2 racks (built-in MA-1) ----
  await rackLayout(cdp, 2, 'MA-1');
  await crownGeometry(cdp, 'MA-1');
  const variantsBefore = (await crownGeometry(cdp, 'MA-1 re-render')).variants;
  await iconIdentity(cdp);
  await spotAndClearChecks(cdp);
  await shot(cdp, 'ma1-two-racks');
  const words2 = await evaluate(cdp, WORDING_AUDIT);
  check(words2.length === 0, `D3 wording audit (2 racks): no player-facing "lane"/"area" (${JSON.stringify(words2.slice(0, 12))})`);
  await minimapJump(cdp, 'MA-B', 'MA-1');
  await click(cdp, '#lane-mode-toggle');
  const single = await evaluate(cdp, `({ b: document.querySelectorAll('#lane-borders [data-lane-border]').length, p: document.getElementById('lane-mode-toggle').getAttribute('aria-pressed'), t: document.getElementById('lane-mode-toggle').textContent })`);
  await click(cdp, '#lane-mode-toggle');
  const both = await evaluate(cdp, `({ b: document.querySelectorAll('#lane-borders [data-lane-border]').length, p: document.getElementById('lane-mode-toggle').getAttribute('aria-pressed') })`);
  check(single.b === 1 && single.p === 'true' && single.t.includes('On') && both.b === 2 && both.p === 'false',
    `D3 single-rack focus toggle is obvious and reversible (on: ${JSON.stringify(single)}, off: ${JSON.stringify(both)})`);
  // keyboard: focus the Rack 1 mini-map polygon and press Enter.
  await evaluate(cdp, "document.querySelector('#woodland-minimap [data-minimap-lane=\"MA-A\"]').focus()");
  await pressKey(cdp, 'Enter', 13);
  await waitFor(cdp, `(async () => (${STORE}).state.areaId === 'MA-A')()`, 'keyboard mini-map jump');
  check(true, 'D3 keyboard: Enter on a focused mini-map rack focuses it (Rack 1)');
  await workPlanCycle(cdp);
  await navigate(cdp, 'reload MA-1');
  const variantsAfter = (await crownGeometry(cdp, 'MA-1 after reload')).variants;
  const same = Object.keys(variantsBefore).filter((id) => variantsAfter[id]).every((id) => variantsAfter[id] === variantsBefore[id]);
  check(same && Object.keys(variantsBefore).length > 100, `D2 deterministic variant per tree id survives reload (${Object.keys(variantsBefore).length} trees compared)`);
  const varCount = new Set(Object.values(variantsAfter)).size;
  check(varCount >= 3, `D2 woodland looks varied: ${varCount} distinct crown sprites in MA-1`);

  // ---- 5 racks (0.64 ha preset) ----
  await newWoodland(cdp, { choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1' }, '5-rack preset');
  await rackLayout(cdp, 5, '5-rack preset');
  await crownGeometry(cdp, '5-rack preset');
  await shot(cdp, 'five-racks');
  const words5 = await evaluate(cdp, WORDING_AUDIT);
  check(words5.length === 0, `D3 wording audit (5 racks): no player-facing "lane"/"area" (${JSON.stringify(words5.slice(0, 12))})`);
  const v5 = await currentView(cdp);
  const ids5 = (await evaluate(cdp, `(async () => (${STORE}).allAreas().map((a) => a.areaId))()`));
  await minimapJump(cdp, ids5[4], '5-rack preset');
  await rackLayout(cdp, 5, '5-rack preset after jump to Rack 5');
  await minimapJump(cdp, ids5[2], '5-rack preset');
  await rackLayout(cdp, 5, '5-rack preset after jump to Rack 3');
  await setViewport(cdp, 1280, 720);
  await waitReady(cdp, '1280 resize');
  await rackLayout(cdp, 5, '5-rack preset at 1280x720');
  await shot(cdp, 'five-racks');
  await setViewport(cdp, 1920, 1080);
  await waitReady(cdp, '1920 resize');

  // Save v3 of the 5-rack woodland (round trip finished by the 'load' phase after a server restart).
  const vs = await currentView(cdp);
  const saved = await fetchJson(cdp, 'api/multi/save', { fence: fenceOf(vs), slot: slotName, replaceExisting: true });
  const racksNow = await evaluate(cdp, `(async () => { const st = ${STORE}; return st.allAreas().map((a) => ({ id: a.areaId, name: st.rackName(a.areaId), living: a.stand.livingCount })); })()`);
  check(saved.status === 200, `D4 Save v3 of the 5-rack woodland to slot ${slotName} (HTTP ${saved.status})`);
  writeFileSync(expectedPath, JSON.stringify({ experimentId: vs.experiment.experimentId, year: vs.source.ecologicalYear, racks: racksNow }, null, 2));
  void v5;
  await clearSparesSeedlings(cdp);
  await speciesPreset(cdp, 'fm-064-scots-pine-sitka-two-zone-v1', ['#ccf-crown-scots-pine', '#ccf-crown-sitka-spruce'], 'scots-pine');
  await speciesPreset(cdp, 'fm-064-wet-valley-birch-alder-v1', ['#ccf-crown-downy-birch', '#ccf-crown-common-alder'], 'birch-alder');

  // ---- 8 racks (engine maximum; custom builder) ----
  const options = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;
  const SP = options.builder.species.map((s) => s.value);
  const builder = (lanes, stocking) => ({ ...options.builder.defaultRecipe, template: 'Rectangle', widthM: 100, depthM: 100,
    southWest: 0, southEast: 0, northEast: 0, northWest: 0, laneCount: lanes, moisturePattern: 'Uniform', uniformClass: 'FreshMoistMineral',
    paintOverrides: [], deerBrowsing: 'Standard', speciesMix: SP.map((s, i) => ({ speciesId: s, percent: [17, 17, 17, 17, 16, 16][i] })),
    startAgeYears: 30, stockingStemsPerHectare: stocking, edgeSeedTreeCount: 0, seed: 20261130 });
  await newWoodland(cdp, { choice: 'custom', builder: builder(8, 1200) }, '8-rack custom');
  await rackLayout(cdp, 8, '8-rack custom');
  const ids8 = await evaluate(cdp, `(async () => (${STORE}).allAreas().map((a) => a.areaId))()`);
  await minimapJump(cdp, ids8[7], '8-rack custom');
  await rackLayout(cdp, 8, '8-rack custom after jump to Rack 8');
  await minimapJump(cdp, ids8[3], '8-rack custom');
  await rackLayout(cdp, 8, '8-rack custom after jump to Rack 4');
  await shot(cdp, 'eight-racks');
  const words8 = await evaluate(cdp, WORDING_AUDIT);
  check(words8.length === 0, `D3 wording audit (8 racks): no player-facing "lane"/"area" (${JSON.stringify(words8.slice(0, 12))})`);

  // ---- 1 and 10 racks: the engine creates 2-8 racks only, so the shared layout rule and mini-map are checked on synthetic lists.
  await syntheticRackChecks(cdp);

  // ---- 2,700-stem, two-rack, six-species woodland: performance, colour and greyscale ----
  await newWoodland(cdp, { choice: 'custom', builder: builder(2, 2700) }, '2,700-stem six-species woodland');
  await rackLayout(cdp, 2, '2,700-stem custom');
  const g = await crownGeometry(cdp, '2,700-stem custom');
  log('INFO 2,700-stem custom woodland crown sprites by species (engine species map): ' + JSON.stringify(g.hrefs));
  const perf = await performance(cdp);
  await shot(cdp, 'six-species-fit');
  for (let i = 0; i < 4; i++) await click(cdp, '#zoom-in');
  await shot(cdp, 'six-species-zoom');
  await evaluate(cdp, "document.documentElement.style.filter = 'grayscale(1)'");
  await shot(cdp, 'six-species-zoom-greyscale');
  await evaluate(cdp, "document.documentElement.style.filter = ''");
  await crownGallery(cdp, 'gallery');
  await setViewport(cdp, 1280, 720);
  await waitReady(cdp, '1280 six-species');
  await shot(cdp, 'six-species-zoom');
  await crownGallery(cdp, 'gallery');
  await setViewport(cdp, 1920, 1080);
  writeFileSync(join(out, 'crownui-perf.json'), JSON.stringify(perf, null, 2));

  // MA-1 at 1280x720 for the 2-rack screenshot pair.
  await newWoodland(cdp, { choice: 'ma-1' }, 'MA-1 again');
  await setViewport(cdp, 1280, 720);
  await waitReady(cdp, '1280 MA-1');
  await rackLayout(cdp, 2, 'MA-1 at 1280x720');
  await shot(cdp, 'ma1-two-racks');

  audit.collect();
  check(audit.bad.length === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0,
    `D4 whole main run: zero 404/5xx/external, zero console errors, zero CSP violations (net=${JSON.stringify(audit.bad.slice(0, 5))}, console=${JSON.stringify(audit.consoleIssues.slice(0, 5))}, csp=${audit.csp.length})`);
}

async function loadPhase(cdp) {
  const audit = makeAuditor(cdp);
  await setViewport(cdp, 1920, 1080);
  await navigate(cdp, 'restarted server');
  const expected = JSON.parse(readFileSync(expectedPath, 'utf8'));
  const v = await currentView(cdp);
  const loaded = await fetchJson(cdp, 'api/multi/load', { fence: fenceOf(v), slot: slotName });
  check(loaded.status === 200, `D4 Load of Save v3 slot ${slotName} after a server restart (HTTP ${loaded.status})`);
  await navigate(cdp, 'after load');
  const now = await evaluate(cdp, `(async () => { const st = ${STORE}; return { experimentId: st.state.view.experiment.experimentId,
    year: st.state.view.source.ecologicalYear, racks: st.allAreas().map((a) => ({ id: a.areaId, name: st.rackName(a.areaId), living: a.stand.livingCount })),
    chips: [...document.querySelectorAll('#area-switch .area-name')].map((e) => e.textContent) }; })()`);
  check(now.experimentId === expected.experimentId && now.year === expected.year &&
    JSON.stringify(now.racks) === JSON.stringify(expected.racks) && JSON.stringify(now.chips) === JSON.stringify(expected.racks.map((r) => r.name)),
    `D4 Save -> restart -> Load restores the woodland and its rack names (${now.experimentId}, ${JSON.stringify(now.chips)})`);
  await rackLayout(cdp, 5, 'loaded 5-rack woodland');
  await shot(cdp, 'loaded-five-racks');
  audit.collect();
  check(audit.bad.length === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0,
    `D4 load run: zero 404/5xx/external, zero console errors, zero CSP violations (net=${JSON.stringify(audit.bad)}, console=${JSON.stringify(audit.consoleIssues)})`);
}

(async () => {
  const { cdp, child, profile } = await launch(1920, 1080);
  let exitCode = 0;
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    if (mode === 'main') await mainPhase(cdp); else await loadPhase(cdp);
  } catch (error) {
    check(false, 'driver error: ' + (error && error.stack ? error.stack.split('\n').slice(0, 3).join(' | ') : error));
  } finally {
    try { await cdp.send('Browser.close'); } catch { /* ignore */ }
    cdp.close();
    await sleep(600);
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  exitCode = failures === 0 ? 0 : 1;
  log(`DRIVER ${mode}: ${failures === 0 ? 'PASS' : 'FAIL'} (${failures} failed)`);
  process.exit(exitCode);
})();
