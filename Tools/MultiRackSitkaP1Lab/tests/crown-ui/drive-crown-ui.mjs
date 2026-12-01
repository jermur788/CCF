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
const gpu = opt('gpu', '0') === '1';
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
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; this.listeners = new Map(); }
  on(method, fn) { this.listeners.set(method, fn); }
  off(method) { this.listeners.delete(method); }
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
      } else if (message.method && cdp.listeners.has(message.method)) {
        Promise.resolve(cdp.listeners.get(message.method)(message.params)).catch((error) => check(false, 'fixture handler: ' + error.message));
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
  const child = spawn(EDGE, ['--headless=new', ...(gpu ? [] : ['--disable-gpu']), '--no-first-run', '--no-default-browser-check',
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
    // Await the expression first: an async condition is a Promise, and Boolean(Promise) is always true (repair cycle 1 fix:
    // the earlier waits on async conditions returned at once).
    if (await evaluate(cdp, '(async () => Boolean(await (' + expression + ')))()').catch(() => false)) return true;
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

// Every drawn crown (sprite and hit disc) is compared with the ENGINE-FED scene item for that tree (store.itemOf: centre u, v
// and radiusM from the server scene), not with a sibling element built from the same object (repair cycle 1, F7).
const CROWN_VS_SCENE = `(async () => { const st = ${STORE};
    const out = { n: 0, bad: [], hrefs: {}, variants: {}, noScene: 0 };
    const near = (p, q) => Math.abs(p - q) <= 0.0015;
    for (const grp of document.querySelectorAll('#crowns g[data-tree-id]')) {
      const c = grp.querySelector('circle.crown'); const u = grp.querySelector('use.crown-art');
      if (!c || !u) continue;
      const lane = grp.closest('[data-lane-crowns]');
      const aid = lane ? lane.getAttribute('data-lane-crowns') : st.state.areaId;
      const id = grp.getAttribute('data-tree-id');
      const item = st.itemOf(aid, id);
      if (!item) { out.noScene++; continue; }
      out.n++;
      const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'), r = +c.getAttribute('r');
      const x = +u.getAttribute('x'), y = +u.getAttribute('y'), w = +u.getAttribute('width'), h = +u.getAttribute('height');
      const t = u.getAttribute('transform') || '';
      const m = /^rotate\\((-?[\\d.]+) (-?[\\d.]+) (-?[\\d.]+)\\)$/.exec(t);
      const href = u.getAttribute('href');
      out.hrefs[href.replace(/-\\d$/, '')] = (out.hrefs[href.replace(/-\\d$/, '')] || 0) + 1;
      out.variants[id] = href;
      const E = { u: item.u, v: item.v, r: item.radiusM };
      const ok = near(cx, E.u) && near(cy, E.v) && near(r, E.r) && near(x, E.u - E.r) && near(y, E.v - E.r) && near(w, 2 * E.r) && w === h &&
        m && near(+m[2], E.u) && near(+m[3], E.v);
      if (!ok && out.bad.length < 5) out.bad.push({ id, engine: E, hit: [cx, cy, r], sprite: [x, y, w, h], t });
    }
    return out; })()`;
async function crownGeometry(cdp, label) {
  const g = await evaluate(cdp, CROWN_VS_SCENE);
  check(g.n > 0 && g.bad.length === 0 && g.noScene === 0,
    `D2/F7 ${label}: ${g.n} crowns (sprite + hit disc) match the engine-fed scene item: centre (u, v), x = u - r, y = v - r, width = height = 2r, rotated about (u, v) (bad=${JSON.stringify(g.bad)}, not in scene=${g.noScene})`);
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
  await statusPillCheck(cdp, 'pending', 'PENDING', tree.treeId);
  await actionControlIcons(cdp, 'Work Plan remove controls (Fell, Clear Undergrowth)', [
    [`[data-remove="${tree.treeId}"]`, 'ccf-action-fell'],
    ...(clear.status === 200 ? [['[data-clear-remove]', 'ccf-action-clear']] : []),
  ]);
  await shot(cdp, 'pending');
  await click(cdp, '#approve');
  await waitFor(cdp, "[...document.querySelectorAll('.wp-pill')].some((p) => p.textContent.includes('APPROVED'))", 'approved chips');
  const appr = await evaluate(cdp, `(() => ({ ring: Boolean(document.querySelector('#marks circle.ring-approved')), chip: Boolean(document.querySelector('#marks use.ib-approved')) }))()`);
  check(appr.ring && appr.chip, 'D1 Approved: "APPROVED" chips in the Work Plan; map shows the solid pale-blue ring + check chip');
  await statusPillCheck(cdp, 'approved', 'APPROVED', tree.treeId);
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
  await statusPillCheck(cdp, 'completed', 'COMPLETED · HISTORY LOG', tree.treeId);
  await shot(cdp, 'completed');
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

// Repair cycle 1 (F1): camera responsiveness with the player's own controls. A capture-phase click listener stamps each
// zoom / pan click with its input-event time; the sample ends when the next frame has been presented (first task after the
// next animation frame). The same steps assert that a camera step keeps every crown node attached: the probed crown group
// and its rack group are the very same DOM nodes afterwards, and the renderer never re-filled a crown layer.
const CAMERA_ACCEPT_MS = 100;
async function cameraResponsiveness(cdp, label) {
  await evaluate(cdp, `(() => { window.__camLat = [];
    if (window.__camLatHooked) return; window.__camLatHooked = true;
    document.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('#zoom-in,#zoom-out,#pan-north,#pan-south,#pan-east,#pan-west') : null;
      if (!b) return;
      const t0 = e.timeStamp, id = b.id;
      requestAnimationFrame(() => { const ch = new MessageChannel(); ch.port1.onmessage = () => window.__camLat.push({ id, ms: performance.now() - t0 }); ch.port2.postMessage(0); });
    }, true); })()`);
  const js = await evaluate(cdp, `(async () => { const rd = ${RENDERER}; const full = [], cam = [];
    for (let i = 0; i < 5; i++) { const t0 = performance.now(); rd.svgRenderer.render(); full.push(+(performance.now() - t0).toFixed(1)); }
    for (let i = 0; i < 5; i++) { const t0 = performance.now(); rd.svgRenderer.camera(); cam.push(+(performance.now() - t0).toFixed(1)); }
    return { full, cam }; })()`);
  log(`INFO ${label}: synchronous renderer call (JavaScript + the style/layout it forces; no paint): full render() ${js.full.join(', ')} ms; camera() ${js.cam.join(', ')} ms`);
  await click(cdp, '#zoom-fit');
  const before = await evaluate(cdp, `(async () => { const rd = ${RENDERER};
    window.__crownProbe = { node: document.querySelector('#crowns g[data-tree-id]'), lane: document.querySelector('#crowns > g[data-lane-crowns]'),
      fills: rd.crownLayerStats.fills, cameraSteps: rd.crownLayerStats.cameraSteps, viewBox: document.getElementById('map').getAttribute('viewBox') };
    window.__crownProbe.node.setAttribute('data-camera-probe', '1');
    return { crowns: document.querySelectorAll('#crowns use.crown-art').length, fills: rd.crownLayerStats.fills, cameraSteps: rd.crownLayerStats.cameraSteps,
      id: window.__crownProbe.node.getAttribute('data-tree-id') }; })()`);
  const steps = ['zoom-in', 'zoom-in', 'zoom-in', 'pan-east', 'pan-east', 'pan-south', 'pan-south', 'pan-west', 'pan-west',
    'pan-north', 'pan-north', 'zoom-out', 'zoom-out', 'zoom-in', 'pan-east', 'pan-south', 'zoom-out', 'zoom-out'];
  const viewBoxes = new Set();
  for (const id of steps) {
    const enabled = await evaluate(cdp, `!document.getElementById('${id}').disabled`);
    if (!enabled) continue;
    await click(cdp, '#' + id);
    await sleep(120);
    viewBoxes.add(await evaluate(cdp, "document.getElementById('map').getAttribute('viewBox')"));
  }
  const after = await evaluate(cdp, `(async () => { const rd = ${RENDERER}; const p = window.__crownProbe;
    const again = document.querySelector('#crowns g[data-tree-id="' + p.node.getAttribute('data-tree-id') + '"]');
    return { lat: window.__camLat, fills: rd.crownLayerStats.fills, cameraSteps: rd.crownLayerStats.cameraSteps, connected: p.node.isConnected, same: again === p.node,
      laneSame: document.querySelector('#crowns > g[data-lane-crowns]') === p.lane, flag: again ? again.getAttribute('data-camera-probe') : null,
      crowns: document.querySelectorAll('#crowns use.crown-art').length }; })()`);
  const med = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
  const pan = after.lat.filter((s) => s.id.startsWith('pan-')).map((s) => s.ms);
  const zoom = after.lat.filter((s) => s.id.startsWith('zoom-')).map((s) => s.ms);
  const r = { label, crowns: before.crowns, pan: { n: pan.length, median: med(pan), max: Math.max(...pan), all: pan.map((x) => +x.toFixed(1)) },
    zoom: { n: zoom.length, median: med(zoom), max: Math.max(...zoom), all: zoom.map((x) => +x.toFixed(1)) } };
  log(`PERF ${label}: ${before.crowns} crowns, input-to-frame pan median ${r.pan.median.toFixed(1)} ms (n=${pan.length}, max ${r.pan.max.toFixed(1)}), ` +
    `zoom median ${r.zoom.median.toFixed(1)} ms (n=${zoom.length}, max ${r.zoom.max.toFixed(1)})`);
  const camSteps = after.cameraSteps - before.cameraSteps;
  check(after.connected && after.same && after.laneSame && after.flag === '1' && after.fills === before.fills && viewBoxes.size >= 4 && after.crowns === before.crowns &&
    camSteps === after.lat.length,
    `F1 ${label}: ${pan.length} pan + ${zoom.length} zoom steps changed the viewBox ${viewBoxes.size} times and kept every crown node attached ` +
    `(probe ${before.id} same node: ${after.same}, rack group same: ${after.laneSame}, crown-layer fills ${before.fills} -> ${after.fills}; camera-only redraws ${camSteps} of ${after.lat.length} steps)`);
  return r;
}

async function gpuInfo(cdp) {
  return evaluate(cdp, `(() => { try { const c = document.createElement('canvas'); const gl = c.getContext('webgl');
    if (!gl) return 'no WebGL'; const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { return 'error ' + e.message; } })()`);
}

async function perfPhase(cdp) {
  const audit = makeAuditor(cdp);
  await setViewport(cdp, 1920, 1080);
  await navigate(cdp, 'perf initial load');
  const renderer = await gpuInfo(cdp);
  log(`INFO browser: ${gpu ? 'GPU allowed (no --disable-gpu)' : 'software (--disable-gpu)'}; WebGL renderer: ${renderer}`);
  const options = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;
  const SP = options.builder.species.map((s) => s.value);
  const results = [];
  for (const stocking of [1300, 2700, 3000]) {
    const builder = { ...options.builder.defaultRecipe, template: 'Rectangle', widthM: 100, depthM: 100,
      southWest: 0, southEast: 0, northEast: 0, northWest: 0, laneCount: 2, moisturePattern: 'Uniform', uniformClass: 'FreshMoistMineral',
      paintOverrides: [], deerBrowsing: 'Standard', speciesMix: SP.map((s, i) => ({ speciesId: s, percent: [17, 17, 17, 17, 16, 16][i] })),
      startAgeYears: 30, stockingStemsPerHectare: stocking, edgeSeedTreeCount: 0, seed: 20261130 };
    await newWoodland(cdp, { choice: 'custom', builder }, stocking + '-stem two-rack woodland');
    for (const [w, h] of [[1920, 1080], [1280, 720]]) {
      await setViewport(cdp, w, h);
      await waitReady(cdp, 'perf resize');
      results.push({ viewport: w + 'x' + h, gpu, renderer, ...(await cameraResponsiveness(cdp, stocking + '-stem ' + w + 'x' + h)) });
    }
    await setViewport(cdp, 1920, 1080);
  }
  const worst = results.reduce((m, r) => Math.max(m, r.pan.median, r.zoom.median), 0);
  // The acceptance criterion is set on the reference configuration (headless Edge, software raster, as in the independent
  // review). The GPU-allowed run is reported separately and is not pass/fail (headless GPU timing on this host is noisy).
  if (gpu) log(`INFO F1 GPU-allowed run (report only): worst median input-to-frame ${worst.toFixed(1)} ms over 1,300 / 2,700 / 3,000 crowns at 1920x1080 and 1280x720`);
  else check(worst <= CAMERA_ACCEPT_MS, `F1 responsiveness criterion: median input-to-frame for pan and for zoom <= ${CAMERA_ACCEPT_MS} ms at 1,300, 2,700 and 3,000 crowns, 1920x1080 and 1280x720 (worst median ${worst.toFixed(1)} ms; software raster)`);
  writeFileSync(join(out, `crownui-camera-${gpu ? 'gpu' : 'software'}.json`), JSON.stringify(results, null, 2));
  audit.collect();
  check(audit.bad.length === 0 && audit.consoleIssues.length === 0 && audit.csp.length === 0,
    `D4 perf run: zero 404/5xx/external, zero console errors, zero CSP violations (net=${JSON.stringify(audit.bad.slice(0, 5))}, console=${JSON.stringify(audit.consoleIssues.slice(0, 5))})`);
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

// ---- Repair cycle 1 checks ------------------------------------------------------------------------------------------------

// F7: a real selected-tree competition report on MA-1. The tree is chosen through the exact tree-ID control; the selected tree
// and its five competitors must be drawn at their engine centre and radius (no scaling, no displacement).
async function competitionGeometry(cdp, treeId) {
  await click(cdp, '#quick-id');
  await evaluate(cdp, "document.getElementById('quick-id').value = ''");
  await cdp.send('Input.insertText', { text: treeId });
  await pressKey(cdp, 'Enter', 13);
  await waitFor(cdp, `(async () => { const st = ${STORE}; const r = st.currentReport(); return r && r.targetTreeId === ${JSON.stringify(treeId)} && r.topFive.length === 5; })()`,
    'competition report for ' + treeId);
  await sleep(300);
  const r = await evaluate(cdp, `(async () => { const st = ${STORE}; const rep = st.currentReport();
    const aid = st.state.areaId; const ids = [rep.targetTreeId, ...rep.topFive.map((n) => n.treeId)];
    const view = st.areaView(aid);
    return ids.map((id) => { const item = st.itemOf(aid, id); const tree = view.trees.find((t) => t.treeId === id);
      const grp = document.querySelector('#crowns g[data-tree-id="' + id + '"]'); const use = grp && grp.querySelector('use.crown-art');
      const hit = grp && grp.querySelector('circle.crown');
      const bb = use ? use.getBBox() : null;
      return { id, engineRadius: tree ? tree.crownRadiusM : null, scene: item ? { u: item.u, v: item.v, r: item.radiusM } : null,
        sprite: use ? { x: +use.getAttribute('x'), y: +use.getAttribute('y'), w: +use.getAttribute('width'), h: +use.getAttribute('height'), bbW: bb.width, bbH: bb.height } : null,
        hit: hit ? { cx: +hit.getAttribute('cx'), cy: +hit.getAttribute('cy'), r: +hit.getAttribute('r') } : null,
        focused: grp ? !grp.getAttribute('class').includes('dimmed') : false }; }); })()`);
  const near = (p, q) => Math.abs(p - q) <= 0.0015;
  const bad = r.filter((t) => !(t.scene && t.sprite && t.hit && near(t.sprite.w, 2 * t.scene.r) && near(t.sprite.h, 2 * t.scene.r) &&
    near(t.sprite.bbW, 2 * t.scene.r) && near(t.sprite.x, t.scene.u - t.scene.r) && near(t.sprite.y, t.scene.v - t.scene.r) &&
    near(t.hit.cx, t.scene.u) && near(t.hit.cy, t.scene.v) && near(t.hit.r, t.scene.r) && Math.abs(t.engineRadius - t.scene.r) <= 0.0006 && t.focused));
  const sel = r[0];
  log(`INFO F7 competition focus on ${sel.id}: engine crownRadiusM ${sel.engineRadius} (scene ${sel.scene && sel.scene.r}) -> expected diameter ` +
    `${(2 * sel.engineRadius).toFixed(6)} m; rendered sprite ${sel.sprite && sel.sprite.w} x ${sel.sprite && sel.sprite.h} m (getBBox ${sel.sprite && sel.sprite.bbW.toFixed(3)} m) at ` +
    `(${sel.sprite && sel.sprite.x}, ${sel.sprite && sel.sprite.y}); competitors ${r.slice(1).map((t) => t.id + ' r ' + t.scene.r + ' -> w ' + t.sprite.w).join(', ')}`);
  check(r.length === 6 && bad.length === 0,
    `F7 competition focus on ${sel.id} (real report, 5 competitors): every focused crown is drawn at its engine centre and radius, unscaled and unmoved ` +
    `(${sel.id}: engine r ${sel.engineRadius} -> rendered ${sel.sprite && sel.sprite.w} x ${sel.sprite && sel.sprite.h} m; bad=${JSON.stringify(bad.slice(0, 2))})`);
  await crownGeometry(cdp, 'MA-1 competition focus on ' + sel.id);
  await shot(cdp, 'competition-focus-' + sel.id);
}

// F2: the racks stay clear of the mini-map (and of the open full legend), every rack point stays selectable, and the mini-map
// stays clickable and keyboard-reachable, with the Work Plan alert open.
const CLEARANCE = `(() => {
    const map = document.getElementById('map'); const inv = map.getScreenCTM().inverse();
    const mmEl = document.getElementById('woodland-minimap'); const lgEl = document.getElementById('legend-panel');
    const rect = (e) => { if (!e || e.hidden) return null; const b = e.getBoundingClientRect(); return b.width > 0 ? b : null; };
    const mm = rect(mmEl), lg = rect(lgEl);
    const covers = [mm, lg].filter(Boolean);
    const inside = (b, x, y) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    let crownsUnder = 0, crowns = 0; const nearCorner = [];
    for (const g of document.querySelectorAll('#crowns g[data-tree-id]')) {
      const c = g.querySelector('circle.crown'); if (!c) continue; const b = c.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2; crowns++;
      if (covers.some((k) => inside(k, x, y))) crownsUnder++;
      const lane = g.closest('[data-lane-crowns]');
      nearCorner.push({ id: g.getAttribute('data-tree-id'), area: lane ? lane.getAttribute('data-lane-crowns') : null, x, y });
    }
    let rackPts = 0;
    const polys = [...document.querySelectorAll('#lane-borders [data-lane-border]')];
    for (const k of covers) for (let y = k.top + 1; y < k.bottom; y += 3) for (let x = k.left + 1; x < k.right; x += 3) {
      const p = new DOMPoint(x, y).matrixTransform(inv);
      if (polys.some((poly) => poly.isPointInFill(new DOMPoint(p.x, p.y)))) rackPts++;
    }
    const mmPoly = (id) => { const e = document.querySelector('#woodland-minimap [data-minimap-lane="' + id + '"] .minimap-poly'); const b = e.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2; const hit = document.elementFromPoint(x, y);
      return { x, y, hitMinimap: Boolean(hit && hit.closest('#woodland-minimap')) }; };
    const pane = document.getElementById('map-pane').getBoundingClientRect();
    const alertEl = document.getElementById('alert');
    return { crowns, crownsUnder, rackPts, mm: mm && [mm.left, mm.top, mm.width, mm.height].map(Math.round), lg: lg && [lg.left, lg.top, lg.width, lg.height].map(Math.round),
      pane: [pane.width, pane.height].map(Math.round), alert: Boolean(alertEl && alertEl.offsetHeight > 0 && alertEl.textContent.trim()), alertText: alertEl ? alertEl.textContent.trim().slice(0, 60) : '',
      mmA: mmPoly('MA-A'), mmB: mmPoly('MA-B'), nearCorner }; })()`;

async function clearanceChecks(cdp, label) {
  // Start from no selection, so no competitor rank buttons sit on the map.
  if (await evaluate(cdp, "Boolean(document.getElementById('inspect-close') && document.getElementById('inspect-close').offsetParent)")) {
    await click(cdp, '#inspect-close');
  }
  const c = await evaluate(cdp, CLEARANCE);
  const where = c.lg ? 'legend + alert open' : 'alert open';
  check(c.alert && c.crowns > 0 && c.crownsUnder === 0 && c.rackPts === 0 && c.mmA.hitMinimap && c.mmB.hitMinimap,
    `F2 ${label} (${where}): pane ${c.pane.join('x')}, mini-map ${JSON.stringify(c.mm)}${c.lg ? ', legend ' + JSON.stringify(c.lg) : ''}: ` +
    `${c.crownsUnder} of ${c.crowns} crown centres and ${c.rackPts} rack points under them; mini-map hit-test reaches the mini-map for Rack 1 and Rack 2 (alert "${c.alertText}")`);
  // The Rack 2 crown closest to the mini-map corner (where the mini-map used to sit over Rack 2) is selected with a real click.
  const mm = c.mm || [0, 0, 0, 0];
  const corner = [mm[0], mm[1] + mm[3]];
  const rack2 = c.nearCorner.filter((t) => t.area === 'MA-B').sort((a, b) => Math.hypot(a.x - corner[0], a.y - corner[1]) - Math.hypot(b.x - corner[0], b.y - corner[1]));
  const target = rack2[0];
  const hit = await evaluate(cdp, `(() => { const e = document.elementFromPoint(${target.x}, ${target.y}); const g = e && e.closest('#crowns g[data-tree-id]');
    return g ? g.getAttribute('data-tree-id') : (e ? e.tagName + '#' + e.id : null); })()`);
  // The page ignores map clicks while a read is in flight (state.busy), as a player's click would be: wait for it to settle.
  await waitFor(cdp, `(async () => !(${STORE}).state.busy && !document.documentElement.classList.contains('busy'))()`, 'idle before the Rack 2 click');
  await sleep(300);
  const base = { x: target.x, y: target.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.areaId === 'MA-B' && st.selectedId() === ${JSON.stringify(hit)}; })()`, 'Rack 2 selection by click', 15000).catch(() => null);
  const sel = await evaluate(cdp, `(async () => { const st = ${STORE}; return { area: st.state.areaId, id: st.selectedId(), insp: document.getElementById('insp-id')?.textContent || '',
    said: document.getElementById('announce')?.textContent || '', alert: (document.getElementById('alert')?.textContent || '').slice(0, 120) }; })()`);
  check(typeof hit === 'string' && hit.startsWith('MA-B-') && sel.area === 'MA-B' && sel.id === hit,
    `F2 ${label} (${where}): a real click on the Rack 2 crown nearest the mini-map corner (${target.id} at ${Math.round(target.x)},${Math.round(target.y)}) selects ${sel.id} in ${sel.area} (hit-test there: ${hit}; page said "${sel.said}"; alert "${sel.alert}"; viewport ${JSON.stringify(await evaluate(cdp, '[innerWidth, innerHeight, scrollY]'))})`);
  // Mini-map pointer click (Rack 1) and keyboard Enter (Rack 2) with the same overlays open.
  await click(cdp, '#woodland-minimap [data-minimap-lane="MA-A"] .minimap-poly');
  await waitFor(cdp, `(async () => (${STORE}).state.areaId === 'MA-A')()`, 'mini-map click to Rack 1', 15000).catch(() => null);
  const a1 = await evaluate(cdp, `(async () => (${STORE}).state.areaId)()`);
  await evaluate(cdp, "document.querySelector('#woodland-minimap [data-minimap-lane=\"MA-B\"]').focus()");
  await pressKey(cdp, 'Enter', 13);
  await waitFor(cdp, `(async () => (${STORE}).state.areaId === 'MA-B')()`, 'mini-map Enter to Rack 2', 15000).catch(() => null);
  const a2 = await evaluate(cdp, `(async () => ({ area: (${STORE}).state.areaId, legendOpen: !document.getElementById('legend-panel').hidden }))()`);
  check(a1 === 'MA-A' && a2.area === 'MA-B' && a2.legendOpen === Boolean(c.lg),
    `F2 ${label} (${where}): mini-map pointer click focuses Rack 1 (${a1}) and keyboard Enter focuses Rack 2 (${a2.area}); legend still ${a2.legendOpen ? 'open' : 'closed'}`);
}

async function overlayLayout(cdp) {
  // MA-1 with a Pending Fell so the Work Plan alert is open.
  await newWoodland(cdp, { choice: 'ma-1' }, 'MA-1 for the overlay layout');
  const view = await currentView(cdp);
  const tree = view.areas[0].trees.find((t) => t.isLiving && !t.isCrop);
  const add = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(view), areaId: view.areas[0].areaId, treeId: tree.treeId, reason: 'CrownUI layout check' });
  check(add.status === 200, `F2 setup: Pending Fell on ${tree.treeId} opens the Work Plan alert (HTTP ${add.status})`);
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await setViewport(cdp, w, h);
    await reread(cdp, 'overlay layout ' + w);
    await clearanceChecks(cdp, 'MA-1');
    await shot(cdp, 'ma1-alert-open');
    await click(cdp, '#legend-toggle');
    await waitFor(cdp, "!document.getElementById('legend-panel').hidden", 'full legend open');
    await sleep(300);
    await clearanceChecks(cdp, 'MA-1');
    await shot(cdp, 'ma1-legend-alert-open');
    await click(cdp, '#legend-hide');
  }
  await setViewport(cdp, 1920, 1080);
}

// F6: Sheet v2 icons on the actual action controls (with visible text and an accessible name), not only in Work Plan rows.
async function actionControlIcons(cdp, label, ids) {
  const r = await evaluate(cdp, `(() => { const want = ${JSON.stringify(ids)}; const out = [];
    for (const [sel, sym] of want) { const b = document.querySelector(sel);
      if (!b) { out.push({ sel, missing: true }); continue; }
      const icon = b.querySelector('svg.btn-icon'); const use = icon && icon.querySelector('use');
      out.push({ sel, sym, href: use ? use.getAttribute('href') : null, hidden: icon ? icon.getAttribute('aria-hidden') : null,
        text: b.textContent.trim(), aria: b.getAttribute('aria-label'), first: b.firstElementChild === icon,
        art: (document.getElementById(sym) || {}).getAttribute ? document.getElementById(sym).getAttribute('data-art-state') : null }); }
    return out; })()`);
  const bad = r.filter((x) => x.missing || x.href !== '#' + x.sym || x.hidden !== 'true' || !x.first || !(x.text || x.aria) || x.art !== 'ready');
  check(bad.length === 0, `F6 ${label}: Sheet v2 icons on ${r.length} action controls (${r.map((x) => x.sel + '=' + (x.href || '?') + ' "' + (x.text || x.aria || '') + '"').join('; ')}) bad=${JSON.stringify(bad)}`);
}

// F6: the live map status markers carry the exact words, placed below the crown, clear of the crown and of every rack label.
async function statusPillCheck(cdp, kind, word, treeId) {
  const r = await evaluate(cdp, `(() => { const p = document.querySelector('#marks [data-status-pill="${kind}"][data-tree-id="${treeId}"]');
    if (!p) return null; const b = p.querySelector('rect').getBoundingClientRect();
    const crown = document.querySelector('#crowns g[data-tree-id="${treeId}"] circle.crown').getBoundingClientRect();
    const cx = crown.left + crown.width / 2, cy = crown.top + crown.height / 2, cr = crown.width / 2;
    const nx = Math.max(b.left, Math.min(cx, b.right)), ny = Math.max(b.top, Math.min(cy, b.bottom));
    const labels = [...document.querySelectorAll('#lane-borders .lane-label-pill rect')].map((e) => e.getBoundingClientRect());
    const hitsLabel = labels.some((l) => !(l.right < b.left || l.left > b.right || l.bottom < b.top || l.top > b.bottom));
    return { text: p.querySelector('text').textContent, icon: p.querySelector('use').getAttribute('href'), stroke: getComputedStyle(p.querySelector('rect')).stroke,
      clearOfCrown: Math.hypot(nx - cx, ny - cy) >= cr - 0.5, hitsLabel, h: Math.round(b.height), w: Math.round(b.width) }; })()`);
  const icon = { pending: '#ccf-status-pending', approved: '#ccf-status-approved', completed: '#ccf-status-completed' }[kind];
  check(r && r.text === word && r.icon === icon && r.clearOfCrown && !r.hitsLabel,
    `F6 live map status pill on ${treeId}: "${r && r.text}" + ${r && r.icon} (${r && r.w}x${r && r.h}px, stroke ${r && r.stroke}), clear of the crown: ${r && r.clearOfCrown}, clear of rack labels: ${r && !r.hitsLabel}`);
}

// F6: Expired Shelter as a clearly labelled, non-interactive state. A real engine record: plant + shelter on MA-1, approve,
// execute, then nine real years until the 8-year shelter expires. The sapling is then selected in the page's own inspector.
async function expiredShelterCheck(cdp) {
  await newWoodland(cdp, { choice: 'ma-1' }, 'MA-1 for the expired shelter');
  const aid = 'MA-A';
  const queued = [];
  for (const [x, z] of [[8, 9], [12, 6.5], [20, 12]]) {
    const v = await currentView(cdp);
    const p = await fetchJson(cdp, 'api/multi/plant/add', { fence: fenceOf(v), areaId: aid, speciesId: 'sessile-oak', xM: x, zM: z });
    if (p.status !== 200) continue;
    const v2 = await currentView(cdp);
    const s = await fetchJson(cdp, 'api/multi/shelter/add', { fence: fenceOf(v2), areaId: aid, xM: x, zM: z });
    queued.push([x, z, p.status, s.status]);
  }
  await reread(cdp, 'after queuing plant + shelter');
  await actionControlIcons(cdp, 'Work Plan remove controls (Plant, Shelter)', [
    ['[data-planting-remove]', 'ccf-action-plant'],
  ]);
  const v3 = await currentView(cdp);
  const ap = await fetchJson(cdp, 'api/multi/plan/approve', { fence: fenceOf(v3) });
  const v4 = await currentView(cdp);
  const ex = await fetchJson(cdp, 'api/multi/plan/execute', { fence: fenceOf(v4), planId: ap.payload.view.approved.planId, executionKey: ap.payload.view.approved.executionKey });
  let year = 0;
  for (let i = 0; i < 9; i++) {
    const v = await currentView(cdp);
    const adv = await fetchJson(cdp, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: false });
    if (adv.status === 200) year = adv.payload.view.source.ecologicalYear;
  }
  await reread(cdp, 'after nine years');
  const sh = await evaluate(cdp, `(async () => { const st = ${STORE}; const s = (st.state.ecology.shelters || []).find((x) => !x.isEffective);
    if (!s) return null;
    st.state.selectedJuvenile = { areaId: s.areaId, juvenileId: s.juvenileId };
    st.hooks.renderAll();
    const box = document.getElementById('pj-shelter-expired'); const mapMark = document.querySelector('#planted-layer [data-shelter-id="' + s.shelterId + '"]');
    return { shelter: s.shelterId, juvenile: s.juvenileId, expiry: s.expiryYear, panel: !document.getElementById('juvenile-panel').hidden,
      visible: Boolean(box && !box.hidden && box.offsetHeight > 0), text: box ? box.textContent.replace(/\\s+/g, ' ').trim() : '',
      icon: box ? box.querySelector('use').getAttribute('href') : null, tag: box ? box.tagName : null,
      interactive: box ? Boolean(box.querySelector('button, a, input, [tabindex], [role="button"]') || box.closest('button') || box.hasAttribute('tabindex')) : null,
      addHidden: document.getElementById('pj-shelter-add').hidden, mapMark: mapMark ? mapMark.getAttribute('data-effective') : null,
      mapUse: mapMark ? mapMark.querySelector('use').getAttribute('href') : null,
      expiredAsAction: [...document.querySelectorAll('button')].some((b) => b.querySelector('use[href="#ccf-action-shelter-expired"]')) }; })()`);
  check(queued.length > 0 && ap.status === 200 && ex.status === 200 && year >= 9 && sh && sh.panel && sh.visible && sh.text.startsWith('Expired Shelter') &&
    sh.icon === '#ccf-action-shelter-expired' && sh.tag === 'P' && sh.interactive === false && !sh.expiredAsAction && sh.mapMark === 'false' && sh.mapUse === '#ccf-shelter-expired',
    `F6 Expired Shelter is a labelled non-interactive state (real engine record after ${year} years: ${JSON.stringify(sh)}; queued ${JSON.stringify(queued)})`);
  await shot(cdp, 'expired-shelter-state');
}

// F6: the actual standing snag on the map shows the Sheet v2 deadwood art (with its decay-stage cue). Advances real years in a
// dense woodland until the engine reports a natural death that stands as a snag.
async function snagArtCheck(cdp) {
  let r = null;
  for (let i = 0; i < 6 && !(r && r.n > 0); i++) {
    r = await evaluate(cdp, `(() => { const uses = [...document.querySelectorAll('#crowns g.s-NaturalDead use.crown-art')];
      const sym = document.getElementById('ccf-standing-dead'); const inner = sym ? sym.querySelector('use') : null;
      return { n: uses.length, hrefs: [...new Set(uses.map((u) => u.getAttribute('href')))], stage: uses.map((u) => u.getAttribute('class')).find((c) => /dw-stage/.test(c)) || null,
        symbolArt: inner ? inner.getAttribute('href') : null, symbolState: sym ? sym.getAttribute('data-art-state') : null,
        logs: document.querySelectorAll('#deadwood .log use[href="#ccf-log"]').length }; })()`);
    if (r.n > 0) break;
    const v = await currentView(cdp);
    await fetchJson(cdp, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: false });
    await reread(cdp, 'snag search year');
  }
  check(r && r.n > 0 && r.hrefs.length === 1 && r.hrefs[0] === '#ccf-standing-dead' && r.symbolArt === '#ccf-deadwood' && r.symbolState === 'ready',
    `F6 standing snags on the map use the Sheet v2 deadwood art: ${JSON.stringify(r)}`);
  if (r && r.n > 0) {
    await evaluate(cdp, `(() => { const g = document.querySelector('#crowns g.s-NaturalDead'); const c = g.querySelector('circle.crown').getBoundingClientRect();
      window.scrollTo(0, 0); return [c.left, c.top]; })()`);
    for (let i = 0; i < 5; i++) await click(cdp, '#zoom-in');
    await shot(cdp, 'snag-deadwood-art');
    await click(cdp, '#zoom-fit');
  }
}

// ---- F4: full-page 1- and 10-rack fixtures (test-only: the engine creates 2-8 racks; Core bounds unchanged). The real page runs
// its own focus handler, map, dock chips, tree table and mini-map; CDP Fetch interception answers its stand reads with a payload
// built from REAL engine payloads (10 racks = the live 8-rack woodland + 2 renamed, shifted copies of its last two racks; 1 rack =
// MA-1 without Rack 2). No order is sent in a fixture.
const clone = (x) => JSON.parse(JSON.stringify(x));
async function realJson(path) { const r = await fetch(new URL(path, url)); return r.json(); }
function renameLane(obj, from, to) {
  let s = JSON.stringify(obj);
  s = s.split('"' + from + '"').join('"' + to + '"').split(from + '-').join(to + '-').split('Lane ' + from.slice(-1) + '"').join('Lane ' + to.slice(-1) + '"');
  return JSON.parse(s);
}
function shiftOverviewArea(a, dz) {
  for (const p of a.polygon) p.zm += dz;
  a.extent.minZM += dz;
  for (const s of a.minimapStems || []) s.z += dz;
}
function shiftLanePayload(p, dz) {
  for (const a of p.view.areas) {
    for (const q of a.polygon) q.zm += dz;
    a.extent.minZM += dz;
    for (const t of a.trees || []) t.zm += dz;
    for (const c of a.moistureCells || []) { c.zm += dz; c.cellZ += Math.round(dz / c.sizeM); }
  }
  for (const a of p.stage4.areas) for (const row of a.groundCompact || []) row[3] += dz;
}
function laneQuery(f, lanes) {
  return 'api/multi/stand?lanes=' + encodeURIComponent(lanes.join(',')) + '&sessionId=' + encodeURIComponent(f.sessionId) +
    '&planStateRevision=' + f.planStateRevision + '&ecologicalYear=' + f.source.ecologicalYear + '&annualRevision=' + f.source.annualRevision +
    '&workRevision=' + f.source.workRevision;
}
function mergeLanes(parts, requested, fence) {
  const t = clone(parts[0]);
  t.fence = clone(fence);
  t.requestedLanes = requested.slice();
  t.view.areas = parts.flatMap((p) => p.view.areas);
  t.scenes = Object.assign({}, ...parts.map((p) => p.scenes));
  t.stage4.areas = parts.flatMap((p) => p.stage4.areas);
  t.ecology.areas = parts.flatMap((p) => p.ecology.areas);
  for (const k of ['speciesByTreeId', 'pruneStatusByTreeId']) t.ecology[k] = Object.assign({}, ...parts.map((p) => p.ecology[k] || {}));
  t.ecology.cellsCompact = parts.flatMap((p, i) => (p.ecology.cellsCompact || []).map((row) => [i, ...row.slice(1)]));
  t.view.source = clone(fence.source); t.stage4.source = clone(fence.source); t.ecology.source = clone(fence.source);
  return t;
}
async function withFixture(cdp, plan, body) {
  plan.served = [];
  cdp.on('Fetch.requestPaused', async (p) => {
    const u = new URL(p.request.url);
    let payload = null;
    try {
      if (/\/api\/multi\/stand$/.test(u.pathname) && !u.search) payload = plan.overview;
      else if (/\/api\/multi\/stand$/.test(u.pathname)) payload = await plan.lanes(u.searchParams.get('lanes').split(','));
      else if (/\/api\/multi\/view$/.test(u.pathname) && plan.view) payload = plan.view;
    } catch (error) { check(false, 'fixture build failed: ' + error.message); }
    if (!payload) { await cdp.send('Fetch.continueRequest', { requestId: p.requestId }); return; }
    plan.served.push(u.pathname.replace(/^.*\/api\//, 'api/') + (u.searchParams.get('lanes') ? '?lanes=' + u.searchParams.get('lanes') : ''));
    await cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }],
      body: Buffer.from(JSON.stringify(payload)).toString('base64') });
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/multi/stand*' }, { urlPattern: '*/api/multi/view*' }] });
  try {
    await body();
  } finally {
    await cdp.send('Fetch.disable');
    cdp.off('Fetch.requestPaused');
  }
}

const SUMMARY_HEIGHTS = `(() => { const h = (sel) => { const e = document.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().height) : null; };
  return { summary: h('.summary'), card: h('.area-card'), pane: h('#map-pane'), cards: document.querySelectorAll('.area-card').length }; })()`;
async function tenRackFixture(cdp) {
  const realOv = await realJson('api/multi/stand');
  const ids8 = realOv.areas.map((a) => a.areaId);
  const extra = [{ id: 'MA-I', from: 'MA-G' }, { id: 'MA-J', from: 'MA-H' }];
  const dz = 25;
  const fence = clone(realOv.fence);
  fence.source.areaIds = [...ids8, ...extra.map((e) => e.id)].join(',');
  const overview = clone(realOv);
  overview.fence = fence;
  for (const e of extra) {
    const a = renameLane(realOv.areas.find((x) => x.areaId === e.from), e.from, e.id);
    shiftOverviewArea(a, dz);
    overview.areas.push(a);
  }
  const cache = new Map();
  const single = async (id) => {
    if (!cache.has(id)) {
      const e = extra.find((x) => x.id === id);
      let p = await realJson(laneQuery(realOv.fence, [e ? e.from : id]));
      if (p.tablesCompacted) throw new Error('compacted lane payload not supported by the fixture');
      if (e) { p = renameLane(p, e.from, e.id); shiftLanePayload(p, dz); }
      cache.set(id, p);
    }
    return clone(cache.get(id));
  };
  const plan = { overview, lanes: async (req) => mergeLanes(await Promise.all(req.map(single)), req, fence) };
  await withFixture(cdp, plan, async () => {
    await navigate(cdp, '10-rack fixture');
    await rackLayout(cdp, 10, '10-rack fixture (full page)');
    await crownGeometry(cdp, '10-rack fixture');
    await minimapJump(cdp, 'MA-J', '10-rack fixture');
    const l10 = await rackLayout(cdp, 10, '10-rack fixture after mini-map jump to Rack 10');
    check(JSON.stringify(l10.vis) === '["MA-I","MA-J"]' && l10.focusedName === 'Rack 10' && l10.pills.includes('Rack 10 · focused'),
      `F4 10-rack fixture: Rack 10 focused with its neighbour Rack 9 drawn (${JSON.stringify(l10.vis)}, pills ${JSON.stringify(l10.pills)})`);
    await crownGeometry(cdp, '10-rack fixture Racks 9-10');
    await shot(cdp, 'ten-rack-fixture-rack10');
    await click(cdp, '#area-switch [data-area="MA-E"]');
    await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.areaId === 'MA-E' && !st.state.busy; })()`, 'chip to Rack 5');
    await waitReady(cdp, 'chip to Rack 5');
    const l5 = await rackLayout(cdp, 10, '10-rack fixture after the Rack 5 chip');
    const rows5 = await evaluate(cdp, "document.getElementById('rows-shown')?.textContent || ''");
    check(JSON.stringify(l5.vis) === '["MA-D","MA-E","MA-F"]' && rows5.includes('Rack 5') && l5.subtitle.startsWith('Rack 5 focused'),
      `F4 10-rack fixture: dock chip focuses Rack 5 with neighbours (${JSON.stringify(l5.vis)}), tree table "${rows5}", subtitle "${l5.subtitle}"`);
    await evaluate(cdp, "document.querySelector('#woodland-minimap [data-minimap-lane=\"MA-I\"]').focus()");
    await pressKey(cdp, 'Enter', 13);
    await waitFor(cdp, `(async () => { const st = ${STORE}; return st.state.areaId === 'MA-I' && !st.state.busy; })()`, 'keyboard to Rack 9');
    await waitReady(cdp, 'keyboard to Rack 9');
    const l9 = await rackLayout(cdp, 10, '10-rack fixture after keyboard Enter on Rack 9');
    check(JSON.stringify(l9.vis) === '["MA-H","MA-I","MA-J"]', `F4 10-rack fixture: keyboard Enter on mini-map R9 focuses Rack 9 with Racks 8 and 10 (${JSON.stringify(l9.vis)})`);
    await shot(cdp, 'ten-rack-fixture-rack9');
    await setViewport(cdp, 1280, 720);
    await waitReady(cdp, '10-rack 1280');
    await rackLayout(cdp, 10, '10-rack fixture at 1280x720');
    const h10 = await evaluate(cdp, SUMMARY_HEIGHTS);
    check(h10.summary <= 180 && h10.pane >= 250, `F4 10-rack fixture at 1280x720: rack strip stays compact (summary ${h10.summary}px, focused card ${h10.card}px) and the map keeps ${h10.pane}px`);
    await shot(cdp, 'ten-rack-fixture-rack9');
    await setViewport(cdp, 1920, 1080);
    await waitReady(cdp, '10-rack 1920');
  });
  check(plan.served.some((s) => /MA-[IJ]/.test(s)), `F4 10-rack fixture served ${plan.served.length} stand reads, including the synthetic racks (${[...new Set(plan.served)].slice(0, 8).join(' | ')})`);
  await navigate(cdp, 'restore after the 10-rack fixture');
}

async function oneRackFixture(cdp) {
  const realOv = await realJson('api/multi/stand');
  const realView = await realJson('api/multi/view');
  const keep = realOv.areas[0].areaId;
  const fence = clone(realOv.fence);
  fence.source.areaIds = keep;
  const overview = clone(realOv);
  overview.fence = fence;
  overview.areas = overview.areas.filter((a) => a.areaId === keep);
  const view = clone(realView);
  view.view.areas = view.view.areas.filter((a) => a.areaId === keep);
  view.view.source = clone(fence.source);
  view.scenes = { [keep]: view.scenes[keep] };
  if (view.stage4) { view.stage4.areas = view.stage4.areas.filter((a) => a.areaId === keep); view.stage4.source = clone(fence.source); }
  if (view.ecology) {
    view.ecology.areas = view.ecology.areas.filter((a) => a.areaId === keep);
    view.ecology.cellsCompact = (view.ecology.cellsCompact || []).filter((row) => row[0] === 0);
    for (const k of ['speciesByTreeId', 'pruneStatusByTreeId']) {
      view.ecology[k] = Object.fromEntries(Object.entries(view.ecology[k] || {}).filter(([id]) => id.startsWith(keep + '-')));
    }
    view.ecology.source = clone(fence.source);
  }
  const plan = { overview, view, lanes: async () => { throw new Error('a one-rack stand never asks for lanes'); } };
  await withFixture(cdp, plan, async () => {
    await navigate(cdp, '1-rack fixture');
    const l1 = await rackLayout(cdp, 1, '1-rack fixture (full page)');
    await crownGeometry(cdp, '1-rack fixture');
    await minimapJump(cdp, keep, '1-rack fixture');
    const rows = await evaluate(cdp, "document.getElementById('rows-shown')?.textContent || ''");
    check(l1.minimapLabels.join() === 'R1' && !l1.toggleVisible && rows.includes('Rack 1') && l1.subtitle.startsWith('Rack 1 focused'),
      `F4 1-rack fixture: mini-map R1, no single-rack toggle, tree table "${rows}", subtitle "${l1.subtitle}"`);
    await shot(cdp, 'one-rack-fixture');
  });
  check(plan.served.length > 0 && plan.served.every((s) => !s.includes('?lanes=')), `F4 1-rack fixture served ${plan.served.length} reads (${[...new Set(plan.served)].join(' | ')})`);
  await navigate(cdp, 'restore after the 1-rack fixture');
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
  // F7: real selected-tree competition report; F6: icons on the actual action controls (toolbar, inspector, drawers).
  await competitionGeometry(cdp, 'MA-A-001');
  await actionControlIcons(cdp, 'toolbar + inspector + drawer action controls', [
    ['#mode-plant', 'ccf-action-plant'], ['#mode-spot', 'ccf-action-spot'], ['#add-button', 'ccf-action-fell'],
    ['#prune-add', 'ccf-action-prune'], ['#prune-remove', 'ccf-action-prune'], ['#cell-clear-add', 'ccf-action-clear'],
    ['#cell-clear-remove', 'ccf-action-clear'], ['#plant-queue', 'ccf-action-plant'], ['#spot-queue', 'ccf-action-spot'],
    ['#pj-shelter-add', 'ccf-action-shelter'], ['#pj-shelter-remove', 'ccf-action-shelter']]);
  // Plant and Spot Clear are tools of the Regeneration lens.
  await click(cdp, '[data-lens-btn="regeneration"]');
  await shot(cdp, 'action-controls-toolbar');
  await click(cdp, '#mode-plant');
  await waitFor(cdp, "!document.getElementById('plant-queue').closest('[hidden]')", 'Plant drawer');
  await shot(cdp, 'action-controls-plant-mode');
  await pressKey(cdp, 'Escape', 27);
  await click(cdp, '[data-lens-btn="woodland"]');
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
  await setViewport(cdp, 1280, 720);
  await waitReady(cdp, '8-rack 1280');
  await rackLayout(cdp, 8, '8-rack custom at 1280x720');
  const h8 = await evaluate(cdp, SUMMARY_HEIGHTS);
  check(h8.summary <= 180 && h8.pane >= 250, `F4 8-rack custom at 1280x720: rack strip stays compact (summary ${h8.summary}px, focused card ${h8.card}px) and the map keeps ${h8.pane}px`);
  await shot(cdp, 'eight-racks');
  await setViewport(cdp, 1920, 1080);
  await waitReady(cdp, '8-rack 1920');
  const words8 = await evaluate(cdp, WORDING_AUDIT);
  check(words8.length === 0, `D3 wording audit (8 racks): no player-facing "lane"/"area" (${JSON.stringify(words8.slice(0, 12))})`);

  // ---- 1 and 10 racks: the engine creates 2-8 racks only, so the shared layout rule and mini-map are checked on synthetic lists,
  // and the whole page is driven on 1- and 10-rack fixtures built from real engine payloads (F4; live 1/10 engine flows NOT TESTED).
  await syntheticRackChecks(cdp);
  await tenRackFixture(cdp);

  // ---- 2,700-stem, two-rack, six-species woodland: performance, colour and greyscale ----
  await newWoodland(cdp, { choice: 'custom', builder: builder(2, 2700) }, '2,700-stem six-species woodland');
  await rackLayout(cdp, 2, '2,700-stem custom');
  const g = await crownGeometry(cdp, '2,700-stem custom');
  log('INFO 2,700-stem custom woodland crown sprites by species (engine species map): ' + JSON.stringify(g.hrefs));
  const perf = await performance(cdp);
  perf.camera = await cameraResponsiveness(cdp, '2,700-stem 1920x1080 (main run)');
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
  await waitReady(cdp, '1920 six-species');
  await snagArtCheck(cdp);

  // MA-1 at 1280x720 for the 2-rack screenshot pair.
  await newWoodland(cdp, { choice: 'ma-1' }, 'MA-1 again');
  await setViewport(cdp, 1280, 720);
  await waitReady(cdp, '1280 MA-1');
  await rackLayout(cdp, 2, 'MA-1 at 1280x720');
  await shot(cdp, 'ma1-two-racks');
  await setViewport(cdp, 1920, 1080);
  await waitReady(cdp, '1920 MA-1');
  await oneRackFixture(cdp);
  // F2: mini-map / legend clearance with the Work Plan alert open, at 1280x720 and 1920x1080.
  await overlayLayout(cdp);
  // F6: Expired Shelter state from a real engine record.
  await expiredShelterCheck(cdp);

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
    if (mode === 'main') await mainPhase(cdp); else if (mode === 'perf') await perfPhase(cdp); else await loadPhase(cdp);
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
