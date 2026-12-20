// Full Custom Woodland Builder Part 2 — headless Edge acceptance driver (CDP).
// Proves the New Woodland builder at 1920x1080 and 1280x720: four field shapes, corner inputs, moisture pattern and
// 2.5 m paint, four plain-English deer presets, six-species preview/create, non-rectangular lane and moisture-cell
// rendering, unsaved-work confirmation, Save v3 and a real server-restart Load. Repair Cycles 3 to 5 add corrupt-reply
// controls (the last good frame must survive) and a Money-switch caller-refusal control.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { enterDefaultWoodland, revealFor } from '../shared/start-menu.mjs';
import { boundedCdpCall } from '../shared/cdp-evaluate-timeout.mjs';

const UNLOCK_STORAGE_KEY = 'ccf.multi.demo1.builder-unlock.v1';
const UNLOCK_STORAGE_VALUE = 'scenario-1-complete';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const mode = opt('mode', 'full');
const tag = opt('tag', mode);
const width = Number(opt('width', '1920'));
const height = Number(opt('height', '1080'));
const url = opt('url');
const out = opt('out', '.');
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const vp = `[${width}x${height}]`;

let failures = 0;
let passes = 0;
const log = (line) => console.log(line);
function check(ok, title) {
  if (ok) { passes++; log(`PASS ${vp} ${tag}: ${title}`); }
  else { failures++; log(`FAIL ${vp} ${tag}: ${title}`); }
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; this.listeners = []; }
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
      } else if (message.method) {
        cdp.events.push(message);
        for (const listener of cdp.listeners) listener(message);
      }
    });
    return cdp;
  }
  // Page evaluations get a per-call time limit (tests/shared/cdp-evaluate-timeout.mjs); a timed-out call leaves no pending
  // entry behind. Other methods are unchanged.
  send(method, params = {}, options = {}) {
    const id = ++this.id;
    const reply = new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
    return boundedCdpCall(method, params, reply, { timeoutMs: options.timeoutMs, onTimeout: () => this.pending.delete(id) });
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function launch() {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-cwb-edge-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  // A Linux Chromium (for example chrome-headless-shell under WSL) cannot use its setuid sandbox here.
  const linuxSandbox = process.platform === 'linux' ? ['--no-sandbox'] : [];
  const child = spawn(EDGE, [
    '--headless=new', ...linuxSandbox, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${height}`,
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: 'ignore' });
  let target = null;
  for (let attempt = 0; attempt < 250 && !target; attempt++) {
    await sleep(100);
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* wait */ }
  }
  if (!target) throw new Error('Edge did not expose a page target');
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  return { cdp, child, profile };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function setViewport(cdp, w, h) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await sleep(180);
}

async function evaluate(cdp, expression, { timeoutMs } = {}) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, { timeoutMs });
  if (result.exceptionDetails) throw new Error('page error: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
  return result.result.value;
}

async function waitFor(cdp, expression, what, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    // Each poll is bounded by what is left of the wait, so a lost reply cannot outlive the deadline.
    const left = Math.max(1000, deadline - Date.now());
    if (await evaluate(cdp, 'Boolean(' + expression + ')', { timeoutMs: left }).catch(() => false)) return true;
    await sleep(100);
  }
  throw new Error('timed out waiting for ' + what);
}

async function rectOf(cdp, selector) {
  return evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2,
    visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }; })()`);
}

async function click(cdp, selector) {
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center', inline: 'nearest' }); })()`);
  await sleep(80);
  const rect = await rectOf(cdp, selector);
  if (!rect || !rect.visible) throw new Error('cannot click ' + selector);
  const base = { x: rect.x, y: rect.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await sleep(180);
}

async function shot(cdp, name) {
  await setViewport(cdp, width, height);
  await sleep(120);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = join(out, `${tag}-${name}-${width}x${height}.png`);
  writeFileSync(file, Buffer.from(data.data, 'base64'));
  log('SHOT ' + file);
}

async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => {
    const r = await fetch(${JSON.stringify(path)}, ${body === undefined
      ? `{ method: 'GET', cache: 'no-store', credentials: 'omit' }`
      : `{ method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text(); let p = null; try { p = JSON.parse(raw); } catch {}
    return { status: r.status, payload: p, bytes: new TextEncoder().encode(raw).length };
  })()`);
}

function setInput(id, value) {
  return `(() => { const e = document.getElementById(${JSON.stringify(id)});
    if (!e) throw new Error('missing field ${id}'); e.value = ${JSON.stringify(String(value))};
    e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`;
}

// Full Custom Woodland Builder Part 2 belongs to Scenario 2+ scope (store.js ACTIVE_SCENARIO_SCOPE = 'scenario-2',
// which opens #woodland-dialog with irregular shapes, 6 species, deer presets, soil moisture painting and the Money switch).
// Intercept the served store.js response in this test only so the product stays in Demo 1 scope unchanged.
async function enableScenario2Scope(cdp) {
  cdp.listeners.push((message) => {
    if (message.method !== 'Fetch.requestPaused') return;
    const { requestId, responseStatusCode, responseHeaders } = message.params;
    (async () => {
      try {
        const bodyRes = await cdp.send('Fetch.getResponseBody', { requestId });
        const raw = bodyRes.base64Encoded ? Buffer.from(bodyRes.body, 'base64').toString('utf8') : bodyRes.body;
        const patched = raw.replace("export const ACTIVE_SCENARIO_SCOPE = 'demo1';", "export const ACTIVE_SCENARIO_SCOPE = 'scenario-2';");
        const headers = (responseHeaders || []).filter((h) => h.name.toLowerCase() !== 'content-length');
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: responseStatusCode || 200,
          responseHeaders: headers,
          body: Buffer.from(patched, 'utf8').toString('base64'),
        });
      } catch {
        await cdp.send('Fetch.continueResponse', { requestId }).catch(() => {});
      }
    })();
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*multi/store.js*', requestStage: 'Response' }] });
}

async function openBuilder(cdp) {
  await revealFor(cdp, '#woodland-open');
  await evaluate(cdp, `document.getElementById('woodland-choices').replaceChildren()`);
  await evaluate(cdp, `document.getElementById('woodland-open').click()`);
  await waitFor(cdp, `document.getElementById('woodland-dialog').open`, 'New Woodland dialog');
  await waitFor(cdp, `document.querySelector('input[name="woodland-choice"][value="custom"]') &&
    document.getElementById('woodland-create').disabled === false`, 'woodland options and first preview loaded');
  await evaluate(cdp, `(() => { const input = document.querySelector('input[name="woodland-choice"][value="custom"]');
    input.click(); input.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await waitFor(cdp, `document.getElementById('woodland-create').disabled === false`, 'custom preview loaded');
  await sleep(250);
  const dbg = await evaluate(cdp, `({ checked: (document.querySelector('input[name="woodland-choice"]:checked') || {}).value,
    hidden: document.getElementById('woodland-custom-fields').hidden,
    exists: Boolean(document.getElementById('woodland-custom-fields')),
    options: document.querySelectorAll('#woodland-choices input').length,
    errors: window.__ccfErrors })`).catch((error) => ({ error: String(error) }));
  if (dbg.hidden) log('BUILDER DEBUG ' + JSON.stringify(dbg));
  await waitFor(cdp, `!document.getElementById('woodland-custom-fields').hidden`, 'custom builder visible');
}

async function fillBuilder(cdp, stocking = 1200, edgeTrees = 8) {
  await evaluate(cdp, `(() => { const s = document.getElementById('cwb-template'); s.value = 'LShape';
    s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(150);
  await evaluate(cdp, setInput('cwb-shape-widthM', 100));
  await evaluate(cdp, setInput('cwb-shape-depthM', 100));
  await evaluate(cdp, setInput('cwb-shape-armWidthM', 40));
  await evaluate(cdp, setInput('cwb-shape-armDepthM', 30));
  await evaluate(cdp, setInput('cwb-corner-sw', 6));
  await evaluate(cdp, setInput('cwb-corner-se', 4));
  await evaluate(cdp, setInput('cwb-lanes', 5));
  await evaluate(cdp, setInput('cwb-age', 25));
  await evaluate(cdp, setInput('cwb-stocking', stocking));
  await evaluate(cdp, setInput('cwb-edge', edgeTrees));
  await evaluate(cdp, setInput('cwb-seed', 20261128));
  await evaluate(cdp, `(() => { const s = document.getElementById('cwb-pattern'); s.value = 'WetHollowBogPocket';
    s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await evaluate(cdp, setInput('cwb-hollow', 10));
  await evaluate(cdp, `document.querySelector('input[name="cwb-deer"][value="Heavy"]').click()`);
  await evaluate(cdp, setInput('cwb-mix-sitka-spruce', 40));
  await evaluate(cdp, setInput('cwb-mix-sessile-oak', 20));
  await evaluate(cdp, setInput('cwb-mix-european-beech', 10));
  await evaluate(cdp, setInput('cwb-mix-scots-pine', 10));
  await evaluate(cdp, setInput('cwb-mix-downy-birch', 10));
  await evaluate(cdp, setInput('cwb-mix-common-alder', 10));
}

// Repair Cycle 3, finding C: after a real HTTP 200 lane read, one reply at a time is corrupted in the page (keeping its
// fence) and the normal Re-read button is clicked. The last good frame must stay byte-identical and the same objects,
// the rendered map unchanged, the ordinary read-error alert shown and state.busy cleared, with no page error.
const CORRUPT_INSTALL = `(() => {
  if (window.__cwbFetchWrapped) return;
  window.__cwbFetchWrapped = true;
  window.__cwbCorrupt = null;
  const original = window.fetch.bind(window);
  // The server only switches to column tables under payload-budget pressure, so a small woodland's reply is plain.
  // Re-encode the first lane's trees losslessly in the server's version-1 table format (explicit columns, string
  // columns as $strings indexes) so the corruption below targets the real compact decoder.
  const toTable = (body) => {
    if (body.tablesCompacted === true) return true;
    const areas = body.view && Array.isArray(body.view.areas) ? body.view.areas : [];
    const area = areas.find((a) => a && Array.isArray(a.trees) && a.trees.length >= 8);
    if (!area) return false;
    const rows = area.trees;
    const cols = [];
    for (const row of rows) for (const key of Object.keys(row)) if (!cols.includes(key)) cols.push(key);
    const strings = [];
    const indexOf = (s) => { let i = strings.indexOf(s); if (i < 0) { i = strings.length; strings.push(s); } return i; };
    const stringCols = cols.map((c, i) => (rows.every((r) => r[c] === undefined || typeof r[c] === 'string') ? i : -1)).filter((i) => i >= 0);
    const data = cols.map((c, i) => rows.map((r) => (r[c] === undefined ? null : (stringCols.includes(i) ? indexOf(r[c]) : r[c]))));
    area.trees = { $t: 1, $cols: cols, $n: rows.length, $s: stringCols, $data: data };
    body.$strings = strings;
    body.tablesCompacted = true;
    return true;
  };
  const corrupt = (kind, body) => {
    const compactWord = body.tablesCompacted === true ? 'server-compacted' : 'plain (not re-encoded)';
    if (kind === 'native-deadwood-null') {
      // Repair Cycle 4: only a reply the server itself compacted counts; it is never re-encoded in the page.
      if (body.tablesCompacted !== true || !body.stage4 || !Array.isArray(body.stage4.areas)) return null;
      for (const area of body.stage4.areas) area.canopy.fallenDeadwood = null;
      return 'stage4.areas[].canopy.fallenDeadwood = null on ' + body.stage4.areas.length + ' lanes of a server-compacted reply';
    }
    // Repair Cycle 5: the two renderer inputs the Cycle 4 schema omitted, applied to the server reply as received.
    if (kind === 'birch-species-null') {
      if (!body.ecology || !body.ecology.birchAlder || body.ecology.birchAlder.species == null) return null;
      body.ecology.birchAlder.species = null;
      return 'ecology.birchAlder.species = null on a ' + compactWord + ' reply';
    }
    if (kind === 'events-null') {
      if (!body.view || body.view.events == null) return null;
      body.view.events = [null];
      return 'view.events = [null] on a ' + compactWord + ' reply';
    }
    // The Money switch's replacement lane read (a fresh Year-0 session): Stage 4 deadwood lists set to null.
    if (kind === 'money-deadwood-null') {
      if (!body.stage4 || !Array.isArray(body.stage4.areas) || body.stage4.areas.length === 0) return null;
      for (const area of body.stage4.areas) area.canopy.fallenDeadwood = null;
      return 'stage4.areas[].canopy.fallenDeadwood = null on ' + body.stage4.areas.length + ' lanes of the Money switch ' + compactWord + ' reply';
    }
    if (kind === 'unknown-version') {
      body.view.areas = { $t: 2, $cols: ['areaId'], $n: 1, $data: [[0]] };
      return 'view.areas replaced by a version-2 table';
    }
    const wasCompact = body.tablesCompacted === true;
    if (!toTable(body)) return null;
    const areas = body && body.view && Array.isArray(body.view.areas) ? body.view.areas : [];
    const area = areas.find((a) => a && a.trees && typeof a.trees === 'object' && a.trees.$t === 1);
    if (!area || !Array.isArray(body.$strings)) return null;
    const table = area.trees;
    if (kind === 'valid-table') {
      return 'lane ' + area.areaId + ' trees as a valid version-1 table of ' + table.$n + ' rows' + (wasCompact ? ' (server-compacted)' : ' (re-encoded in page)');
    }
    if (kind === 'invalid-run') {
      let c = table.$data.findIndex((column) => !Array.isArray(column));
      if (c < 0) c = 0;
      table.$data[c] = { x: [1, table.$n] };
      return 'lane ' + area.areaId + ' trees column ' + table.$cols[c] + ' has an invalid run descriptor';
    }
    if (kind === 'nested-dictionary') {
      table.$keys = Array.from({ length: table.$n }, (_, i) => i % body.$strings.length);
      return 'lane ' + area.areaId + ' trees is a valid version-1 table that decodes to a dictionary of ' + table.$n + ' entries';
    }
    return null;
  };
  window.fetch = async (input, init) => {
    const response = await original(input, init);
    const target = typeof input === 'string' ? input : input.url;
    if (!window.__cwbCorrupt || !target.includes('api/multi/stand?') || response.status !== 200) return response;
    const raw = await response.text();
    const body = JSON.parse(raw);
    // What the real server sent, recorded before anything is changed.
    window.__cwbServerReply = { status: response.status, tablesCompacted: body.tablesCompacted === true,
      lanes: Array.isArray(body.requestedLanes) ? body.requestedLanes.slice()
        : (body.view && Array.isArray(body.view.areas) ? body.view.areas.map((a) => a && a.areaId) : []),
      bytes: new TextEncoder().encode(raw).length };
    window.__cwbCorruptApplied = corrupt(window.__cwbCorrupt, body);
    window.__cwbCorruptCount = (window.__cwbCorruptCount || 0) + 1;
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
})()`;

const FRAME_SNAPSHOT = `(async () => {
  const s = window.__cwbStore || (window.__cwbStore = await import(new URL('multi/store.js', document.baseURI).href));
  const a = window.__cwbAdapter || (window.__cwbAdapter = await import(new URL('multi/map/view25d/adapter.js', document.baseURI).href));
  const st = s.state;
  const d = a.getActiveView25dDiagnostics ? a.getActiveView25dDiagnostics() : null;
  return { o: st.standOverview, v: st.view, sc: st.scenes, g: st.stage4, e: st.ecology,
    json: JSON.stringify({ o: st.standOverview, v: st.view, sc: st.scenes, g: st.stage4, e: st.ecology, a: st.areaId }),
    map: JSON.stringify(d ? { mounted: d.mounted, counts: d.counts, areaId: st.areaId } : null) };
})()`;

// Positive control for the injection path: a valid reply re-encoded as a version-1 table is decoded and published.
async function validTableControl(cdp) {
  await evaluate(cdp, CORRUPT_INSTALL);
  await evaluate(cdp, `(async () => { window.__cwbBefore = await ${FRAME_SNAPSHOT}; window.__cwbCorruptApplied = null;
    window.__cwbCorruptCount = 0; window.__cwbErrorsBefore = window.__ccfErrors.length; window.__cwbCorrupt = 'valid-table'; })()`);
  await revealFor(cdp, '#reread');
  await click(cdp, '#reread');
  let settled = true;
  try {
    await waitFor(cdp, `window.__cwbCorruptCount > 0 && window.__cwbStore.state.busy === false &&
      window.__cwbStore.state.view !== window.__cwbBefore.v`, 'valid table frame published', 10000);
  } catch { settled = false; }
  await evaluate(cdp, `window.__cwbCorrupt = null`);
  const r = await evaluate(cdp, `(() => { const st = window.__cwbStore.state; const b = window.__cwbBefore;
    const sameTrees = JSON.stringify(st.view.areas.map((a) => a.trees.length)) === JSON.stringify(b.v.areas.map((a) => a.trees.length));
    return { applied: window.__cwbCorruptApplied, busy: st.busy, sameTrees,
      alert: document.getElementById('alert').textContent.includes('did not answer the read'),
      newErrors: window.__ccfErrors.slice(window.__cwbErrorsBefore) }; })()`);
  log('CONTROL valid-table ' + JSON.stringify({ settled, ...r }));
  check(settled && Boolean(r.applied) && r.sameTrees && r.busy === false && !r.alert && r.newErrors.length === 0,
    'a valid reply in the version-1 table format is decoded and published normally (' + (r.applied || 'not applied') + ')');
}

// The read-failure alert changes the alert strip's height, and the #map-pane ResizeObserver then re-frames the map,
// which rescales view furniture such as the lane label pills. That is layout, not publication. To make "unchanged map
// markup" mean "nothing was re-drawn from data", each control pins the map pane to its exact current pixel size first
// and restores it afterwards.
const PIN_MAP_PANE = `(() => { const p = document.getElementById('map-pane'); const r = p.getBoundingClientRect();
  window.__cwbPin = { height: p.style.height, width: p.style.width, flex: p.style.flex };
  p.style.height = r.height + 'px'; p.style.width = r.width + 'px'; p.style.flex = 'none'; })()`;
const UNPIN_MAP_PANE = `(() => { const p = document.getElementById('map-pane'); const s = window.__cwbPin || {};
  p.style.height = s.height || ''; p.style.width = s.width || ''; p.style.flex = s.flex || ''; })()`;

async function corruptReplyControl(cdp, kind, title, requireNative = false) {
  await evaluate(cdp, CORRUPT_INSTALL);
  await evaluate(cdp, PIN_MAP_PANE);
  await sleep(400);
  await evaluate(cdp, `(async () => { window.__cwbBefore = await ${FRAME_SNAPSHOT}; window.__cwbCorruptApplied = null;
    window.__cwbServerReply = null;
    window.__cwbCorruptCount = 0; window.__cwbErrorsBefore = window.__ccfErrors.length; window.__cwbCorrupt = ${JSON.stringify(kind)}; })()`);
  const eventsBefore = cdp.events.length;
  await revealFor(cdp, '#reread');
  await click(cdp, '#reread');
  let settled = true;
  try {
    await waitFor(cdp, `window.__cwbCorruptCount > 0 && window.__cwbStore.state.busy === false &&
      document.getElementById('alert').textContent.includes('did not answer the read')`, 'read-error alert after ' + kind, 10000);
  } catch { settled = false; }
  await evaluate(cdp, `window.__cwbCorrupt = null`);
  const r = await evaluate(cdp, `(async () => {
    const b = window.__cwbBefore; const a = await ${FRAME_SNAPSHOT}; const st = window.__cwbStore.state;
    // When the map markup differs, report where, so a failure explains itself.
    let mapDiff = null;
    if (a.map !== b.map) {
      let i = 0;
      while (i < a.map.length && i < b.map.length && a.map[i] === b.map[i]) i++;
      mapDiff = { at: i, beforeLength: b.map.length, afterLength: a.map.length,
        before: b.map.slice(Math.max(0, i - 120), i + 120), after: a.map.slice(Math.max(0, i - 120), i + 120) };
    }
    return { applied: window.__cwbCorruptApplied, server: window.__cwbServerReply, mapDiff,
      sameObjects: a.o === b.o && a.v === b.v && a.sc === b.sc && a.g === b.g && a.e === b.e,
      sameBytes: a.json === b.json, sameMap: a.map === b.map, busy: st.busy,
      alert: document.getElementById('alert').classList.contains('shown') &&
        document.getElementById('alert').textContent.includes('did not answer the read'),
      newErrors: window.__ccfErrors.slice(window.__cwbErrorsBefore) };
  })()`);
  await evaluate(cdp, UNPIN_MAP_PANE);
  // Console, runtime and network errors recorded by CDP during this control only.
  const during = errorTally({ events: cdp.events.slice(eventsBefore) }, []);
  const native = Boolean(r.server && r.server.status === 200 && r.server.tablesCompacted);
  log('CORRUPT ' + kind + ' ' + JSON.stringify({ settled, ...r, cdpUnexpected: during.unexpected, cdpExpected409: during.expected409 }));
  if (requireNative) {
    log('NATIVE ' + kind + ' ' + (native ? 'yes' : 'NO') + ': server reply status ' + (r.server && r.server.status) +
      ', tablesCompacted ' + (r.server && r.server.tablesCompacted) + ', lanes ' + JSON.stringify(r.server && r.server.lanes) +
      ', body bytes ' + (r.server && r.server.bytes) + ' (not re-encoded in the page)');
    check(native, kind + ': the real HTTP 200 lane reply was compacted by the server itself (tablesCompacted true before corruption)');
  }
  check(settled && Boolean(r.applied) && r.sameObjects && r.sameBytes && r.sameMap && r.busy === false && r.alert &&
    r.newErrors.length === 0 && during.unexpected.length === 0, title + ' (' + (r.applied || 'corruption not applied') + ')');
  // A clean Re-read restores the normal page before the next control.
  await revealFor(cdp, '#reread');
  await click(cdp, '#reread');
  let cleared = true;
  try {
    await waitFor(cdp, `window.__cwbStore.state.busy === false &&
      !document.getElementById('alert').textContent.includes('did not answer the read')`, 'clean re-read after ' + kind, 15000);
  } catch { cleared = false; }
  check(cleared, kind + ': a clean Re-read clears the read-failure alert');
}

// Repair Cycle 4 native compact control: a woodland heavy enough that the real server compacts its lane reads (the
// review's recipe: 120 x 120 m rectangle, five lanes, Heavy deer, 2,083 stems/ha, no edge seed trees), advanced one
// year so every lane has fallen-deadwood records, then a three-lane read around lane C.
async function nativeCompactControl(cdp) {
  const options = await fetchJson(cdp, 'api/multi/woodland/options');
  const recipe = { ...options.payload.builder.defaultRecipe, template: 'Rectangle', widthM: 120, depthM: 120,
    southWest: 0, southEast: 0, northWest: 0, northEast: 0, laneCount: 5, deerBrowsing: 'Heavy',
    stockingStemsPerHectare: 2083, edgeSeedTreeCount: 0 };
  const view = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
  const created = await fetchJson(cdp, 'api/multi/woodland/new', { choice: 'custom', economyEnabled: false, builder: recipe,
    fence: fenceOf(view), confirmDiscardUnsaved: true });
  check(created.status === 200, 'native control: the heavy five-lane custom woodland is created (HTTP ' + created.status + ')');
  const fresh = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const advanced = await fetchJson(cdp, 'api/multi/year/advance', { fence: fenceOf(fresh), consentToCancelWork: false });
  check(advanced.status === 200, 'native control: one real year is advanced (HTTP ' + advanced.status + ')');
  await revealFor(cdp, '#reread');
  await click(cdp, '#reread');
  await waitFor(cdp, `document.getElementById('year-value').textContent === '1' && window.__cwbStore &&
    window.__cwbStore.state.busy === false && window.__cwbStore.state.view.areas.length >= 2`, 'heavy woodland Year 1 loaded', 30000);
  await revealFor(cdp, '[data-strip-lane="MA-C"]');
  await waitFor(cdp, `Boolean(document.querySelector('[data-strip-lane="MA-C"]'))`, 'rack MA-C pill in Woodland details', 15000);
  await click(cdp, '[data-strip-lane="MA-C"]');
  await waitFor(cdp, `window.__cwbStore.state.busy === false && window.__cwbStore.state.areaId === 'MA-C' &&
    window.__cwbStore.state.view.areas.length >= 3`, 'multi-rack read around rack C', 30000);
  const census = await evaluate(cdp, `(() => { const st = window.__cwbStore.state;
    return { lanes: st.view.areas.map((a) => a.areaId), deadwood: st.stage4 ? st.stage4.areas.map((a) => a.canopy.fallenDeadwood.length) : null }; })()`);
  log('NATIVE heavy woodland loaded ' + JSON.stringify(census));
  await corruptReplyControl(cdp, 'native-deadwood-null',
    'a natively compacted reply with stage4.areas[].canopy.fallenDeadwood = null keeps the last good frame, shows the ordinary read error and clears busy',
    true);
  // Repair Cycle 5: the same heavy woodland's natively compacted replies, with the two residual renderer inputs broken.
  await corruptReplyControl(cdp, 'birch-species-null',
    'a natively compacted reply with ecology.birchAlder.species = null keeps the last good frame, shows the ordinary read error and clears busy',
    true);
  await corruptReplyControl(cdp, 'events-null',
    'a natively compacted reply with view.events = [null] keeps the last good frame, shows the ordinary read error and clears busy',
    true);
}

// Repair Cycle 5, residual 2: the Money switch must not reset local state or announce success when its replacement
// frame is refused. A local planting draft is seeded, Money is switched On through the real dialog and server, and the
// replacement lane read (HTTP 200) has its Stage 4 deadwood lists set to null before the page decodes it.
async function moneySwitchRefusalControl(cdp) {
  await evaluate(cdp, CORRUPT_INSTALL);
  await evaluate(cdp, PIN_MAP_PANE);
  await sleep(400);
  await evaluate(cdp, `(async () => {
    const st = window.__cwbStore.state;
    window.__cwbBefore = await ${FRAME_SNAPSHOT};
    st.plantDraft = { areaId: st.areaId, xM: 12.5, zM: 12.5 };
    window.__cwbDraft = st.plantDraft;
    window.__cwbDraftJson = JSON.stringify(st.plantDraft);
    window.__cwbMoneyBefore = { economyEnabled: st.economyEnabled, label: document.getElementById('economy-toggle-label').textContent };
    window.__cwbAnnounced = [];
    const region = document.getElementById('announce');
    window.__cwbAnnounceObserver = new MutationObserver(() => { if (region.textContent) window.__cwbAnnounced.push(region.textContent); });
    window.__cwbAnnounceObserver.observe(region, { childList: true, characterData: true, subtree: true });
    window.__cwbCorruptApplied = null; window.__cwbServerReply = null; window.__cwbCorruptCount = 0;
    window.__cwbErrorsBefore = window.__ccfErrors.length; window.__cwbCorrupt = 'money-deadwood-null'; })()`);
  const eventsBefore = cdp.events.length;
  await revealFor(cdp, '#economy-toggle');
  await click(cdp, '#economy-toggle');
  await waitFor(cdp, `document.getElementById('economy-toggle-dialog').open`, 'Money switch dialog');
  await click(cdp, '#economy-toggle-confirm');
  let settled = true;
  try {
    await waitFor(cdp, `window.__cwbCorruptCount > 0 && window.__cwbStore.state.busy === false &&
      document.getElementById('alert').textContent.includes('did not answer the read')`, 'read-error alert after the Money switch', 15000);
  } catch { settled = false; }
  await sleep(300);
  await evaluate(cdp, `window.__cwbCorrupt = null`);
  const r = await evaluate(cdp, `(async () => {
    const b = window.__cwbBefore; const a = await ${FRAME_SNAPSHOT}; const st = window.__cwbStore.state;
    window.__cwbAnnounceObserver.disconnect();
    return { applied: window.__cwbCorruptApplied, server: window.__cwbServerReply,
      sameObjects: a.o === b.o && a.v === b.v && a.sc === b.sc && a.g === b.g && a.e === b.e,
      sameBytes: a.json === b.json, sameMap: a.map === b.map, busy: st.busy,
      draftKept: st.plantDraft === window.__cwbDraft && JSON.stringify(st.plantDraft) === window.__cwbDraftJson,
      announced: window.__cwbAnnounced.slice(),
      successAnnounced: window.__cwbAnnounced.some((t) => t.includes('Started fresh Year-0 session')),
      moneyBefore: window.__cwbMoneyBefore,
      moneyAfter: { economyEnabled: st.economyEnabled, label: document.getElementById('economy-toggle-label').textContent },
      alert: document.getElementById('alert').classList.contains('shown') &&
        document.getElementById('alert').textContent.includes('did not answer the read'),
      newErrors: window.__ccfErrors.slice(window.__cwbErrorsBefore) };
  })()`);
  await evaluate(cdp, UNPIN_MAP_PANE);
  const during = errorTally({ events: cdp.events.slice(eventsBefore) }, []);
  log('MONEY caller-refusal ' + JSON.stringify({ settled, ...r, cdpUnexpected: during.unexpected, cdpExpected409: during.expected409 }));
  check(settled && Boolean(r.applied) && r.server && r.server.status === 200 && r.draftKept && !r.successAnnounced &&
    r.sameObjects && r.sameBytes && r.sameMap && r.busy === false && r.alert && r.newErrors.length === 0 && during.unexpected.length === 0,
    'Money switch with a refused replacement frame keeps the planting draft and the last good frame, announces no success, ' +
    'shows the ordinary read error and clears busy (' + (r.applied || 'corruption not applied') + ')');
  // The server did switch: a clean Re-read now shows the fresh Money On session and clears the alert.
  // Budget 150 s: under this driver's software WebGL (ANGLE SwiftShader) the page's main thread stalls after this Re-read
  // (measured 2026-12-20: the wait ended about 108 s after the click). The former 15 s limit was never enforced, because an
  // unbounded page evaluation simply waited out the stall; with bounded evaluations the real budget has to be stated.
  await revealFor(cdp, '#reread');
  await click(cdp, '#reread');
  let cleared = true;
  try {
    await waitFor(cdp, `window.__cwbStore.state.busy === false &&
      !document.getElementById('alert').textContent.includes('did not answer the read') &&
      window.__cwbStore.state.economyEnabled === true`, 'clean re-read after the Money switch', 150000);
  } catch { cleared = false; }
  check(cleared, "money-deadwood-null: a clean Re-read clears the alert and shows the server's Money On session");
}

// CDP-level console, runtime and network tally. Deliberate builder-preview validation refusals (HTTP 409 from
// api/multi/woodland/preview) are expected and counted separately; Chrome's matching "Failed to load resource" network
// log lines are covered by the network tally.
function errorTally(cdp, pageErrors) {
  const unexpected = [];
  let expected409 = 0;
  for (const e of cdp.events) {
    if (e.method === 'Runtime.exceptionThrown') unexpected.push('exception: ' + (e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text));
    else if (e.method === 'Runtime.consoleAPICalled' && (e.params.type === 'error' || e.params.type === 'assert')) {
      unexpected.push('console.' + e.params.type + ': ' + e.params.args.map((x) => x.value ?? x.description).join(' '));
    } else if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && e.params.entry.source !== 'network') {
      unexpected.push('log: ' + e.params.entry.text);
    } else if (e.method === 'Network.responseReceived' && e.params.response.status >= 400) {
      const r = e.params.response;
      if (r.status === 409 && r.url.includes('api/multi/woodland/preview')) expected409++;
      else unexpected.push('HTTP ' + r.status + ' ' + r.url.replace(/\/s\/[0-9a-f]{64}\//, '/s/<capability>/'));
    } else if (e.method === 'Network.loadingFailed' && !e.params.canceled) {
      unexpected.push('network failure: ' + e.params.errorText);
    }
  }
  for (const p of pageErrors || []) unexpected.push(p);
  return { unexpected, expected409 };
}

async function main() {
  if (!url) throw new Error('missing --url');
  const { cdp, child, profile } = await launch();
  try {
    await setViewport(cdp, width, height);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await seedTutorialOpeningNone(cdp);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => { try { localStorage.setItem(${JSON.stringify(UNLOCK_STORAGE_KEY)}, ${JSON.stringify(UNLOCK_STORAGE_VALUE)}); } catch {} })();`,
    });
    await enableScenario2Scope(cdp);
    // A Windows browser reaching a WSL loopback server can be refused for a moment after the port opens: retry.
    for (let attempt = 0; attempt < 10; attempt++) {
      await cdp.send('Page.navigate', { url });
      try { await waitFor(cdp, `document.getElementById('woodland-open')`, 'page shell', 4000); break; } catch { /* retry */ }
    }
    await dismissIntroOpening(cdp);
    await assertTutorialOpeningClosed(cdp, 'custom-woodland page load');
    await enterDefaultWoodland(cdp);
    cdp.events.length = 0;
    await waitFor(cdp, `document.getElementById('woodland-open') && !document.getElementById('woodland-open').disabled &&
      document.getElementById('experiment-badge') && document.getElementById('experiment-badge').textContent !== 'Loading experiment…' &&
      Boolean(document.querySelector('#view25d-host canvas'))`,
      'page shell and initial view');
    await evaluate(cdp, `(() => { window.__ccfErrors = [];
      window.addEventListener('error', (event) => window.__ccfErrors.push('error: ' + (event.error && event.error.stack || event.message || event.type)));
      window.addEventListener('unhandledrejection', (event) => window.__ccfErrors.push('rejection: ' + (event.reason && event.reason.stack || String(event.reason)))); })()`);

    const layout = await evaluate(cdp, `({ noHScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
      scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })`);
    check(layout.noHScroll, `zero horizontal page scroll at load (${layout.scrollWidth} <= ${layout.innerWidth})`);

    if (mode === 'restart-load') {
      await revealFor(cdp, '#saves-open');
      await evaluate(cdp, `document.getElementById('saves-open').click()`);
      await waitFor(cdp, `document.getElementById('saves-dialog').open`, 'Saved games dialog');
      await waitFor(cdp, `document.querySelector('[data-load-slot="cwb-edge"]') || Array.from(document.querySelectorAll('#saves-rows button')).some(b => b.textContent.includes('Load'))`, 'saved rows');
      const loaded = await evaluate(cdp, `(() => {
        const rows = Array.from(document.querySelectorAll('#saves-rows tr, #saves-rows .save-row'));
        const row = rows.find(r => r.textContent.includes('cwb-edge'));
        const button = row && Array.from(row.querySelectorAll('button')).find(b => b.textContent.trim() === 'Load');
        if (button) { button.click(); return true; } return false; })()`);
      check(loaded, 'the saved custom woodland slot is listed and Load is offered');
      await waitFor(cdp, `!document.getElementById('load-confirm').hidden`, 'load confirmation');
      await evaluate(cdp, `document.getElementById('load-do').click()`);
      await waitFor(cdp, `document.getElementById('saves-dialog').open === false`, 'load closes the dialog');
      await waitFor(cdp, `!document.documentElement.classList.contains('busy') && Boolean(document.querySelector('#view25d-host canvas'))`, 'reloaded 2.5D stand');
      const view = await fetchJson(cdp, 'api/multi/view');
      const v = view.payload.view;
      check(v.areas.length === 5 && v.areas.every(a => (a.moistureCells || []).length > 0),
        'V3 reload restores five lanes and every 2.5 m cell list');
      check(v.areas.some(a => a.polygon.length > 4), 'V3 reload keeps at least one non-rectangular clipped lane');
      await shot(cdp, 'reloaded-custom');
      reportErrors(cdp, await evaluate(cdp, 'window.__ccfErrors'));
      return;
    }

    await openBuilder(cdp);
    check(await evaluate(cdp, `!document.getElementById('cwb-preview-map').hidden`), 'custom builder and server preview map are visible');
    const templateCount = await evaluate(cdp, `document.getElementById('cwb-template').options.length`);
    check(templateCount === 4, 'four Irish field-shape templates are offered by the server');

    await fillBuilder(cdp);
    await waitFor(cdp, `document.querySelectorAll('#cwb-preview-map polygon.cwb-lane').length === 5`, 'five clipped preview lanes');
    await waitFor(cdp, `document.querySelectorAll('#cwb-preview-map rect.cwb-cell').length > 0`, 'preview 2.5 m cells');
    await waitFor(cdp, "document.querySelector('#woodland-preview.ok')?.textContent.includes('5 racks')", 'accepted five-rack preview');
    const summary = await evaluate(cdp, `document.getElementById('woodland-preview').textContent`);
    check(summary.includes('5 racks') && summary.includes('living stems') && summary.includes('ground cells'),
      'server preview reports five racks, living stems and ground cells');
    check(!summary.includes('[E]') && !summary.includes('GAMEPLAY CALIBRATION'),
      'live preview copy carries no [E] or GAMEPLAY CALIBRATION tag');
    check(summary.includes('with square corners and a deeper field or fewer racks to include them.'), 'narrow-field hint explains the extraction rack spacing');
    check(summary.includes('Habitat protection caution'),
      'the wetland hollow pattern raises the habitat-protection caution');
    const deer = await evaluate(cdp, `Array.from(document.querySelectorAll('input[name="cwb-deer"]')).map(i => i.value)`);
    check(deer.join(',') === 'None,Low,Standard,Heavy', 'four plain-English deer presets are offered');

    // Switch to one uniform fresh class, then paint one cell as bog. The caution must appear only after the paint.
    await evaluate(cdp, `(() => { const s = document.getElementById('cwb-pattern'); s.value = 'Uniform';
      s.dispatchEvent(new Event('change', { bubbles: true })); const u = document.getElementById('cwb-uniform');
      u.value = 'FreshMoistMineral'; u.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await waitFor(cdp, `document.getElementById('woodland-preview').textContent.includes('No bog caution')`, 'uniform fresh grid has no bog caution');
    check(true, 'the uniform fresh pattern reports no bog caution');

    await evaluate(cdp, `(() => { const c = document.getElementById('cwb-paint-on'); c.checked = true;
      c.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await evaluate(cdp, `(() => { const s = document.getElementById('cwb-paint-class'); s.value = 'StagnantPoorBog';
      s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await evaluate(cdp, `document.getElementById('cwb-preview-map').scrollIntoView({ block: 'center', inline: 'nearest' })`);
    await sleep(200);
    const cell = await evaluate(cdp, `(() => { const r = document.querySelector('#cwb-preview-map rect.cwb-cell');
      if (!r) return null; const b = r.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; })()`);
    if (cell) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cell.x, y: cell.y, button: 'none', pointerType: 'mouse' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cell.x, y: cell.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cell.x, y: cell.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
    }
    await waitFor(cdp, `document.getElementById('woodland-preview').textContent.includes('Habitat protection caution')`, 'painted bog caution');
    check(true, 'a 2.5 m paint override updates the server preview and shows the bog caution');
    await shot(cdp, 'builder-preview');

    await evaluate(cdp, `document.getElementById('woodland-create').click()`);
    await waitFor(cdp, `document.getElementById('woodland-dialog').open === false`, 'custom woodland created');
    await waitFor(cdp, `!document.documentElement.classList.contains('busy') && Boolean(document.querySelector('#view25d-host canvas'))`, 'live 2.5D stand canvas');
    const live = await fetchJson(cdp, 'api/multi/view');
    const liveView = live.payload.view;
    check(liveView.areas.length === 5 && liveView.areas.every(a => (a.moistureCells || []).length > 0),
      'the created woodland renders every lane with its authoritative 2.5 m cells');
    check(liveView.areas.some(a => a.polygon.length > 4), 'the created woodland keeps a non-rectangular clipped lane');
    await shot(cdp, 'created-custom');

    // Make one real annual advance so the session genuinely has unsaved progress, then try a second create.
    const currentView = (await fetchJson(cdp, 'api/multi/view')).payload.view;
    const advance = await fetchJson(cdp, 'api/multi/year/advance', {
      fence: { sessionId: currentView.sessionId, source: currentView.source, planStateRevision: currentView.planStateRevision },
      consentToCancelWork: false,
    });
    check(advance.status === 200, 'one real year is advanced so the woodland has unsaved progress');
    await revealFor(cdp, '#reread');
    await evaluate(cdp, `document.getElementById('reread').click()`);
    await waitFor(cdp, `document.getElementById('year-value').textContent === '1'`, 'page re-read shows Year 1');

    await openBuilder(cdp);
    await evaluate(cdp, setInput('cwb-stocking', 1500));
    await waitFor(cdp, `document.getElementById('woodland-create').disabled === false`, 'valid second preview');
    await evaluate(cdp, `document.getElementById('woodland-create').click()`);
    await waitFor(cdp, `!document.getElementById('woodland-confirm-box').hidden`, 'unsaved-work confirmation');
    check(true, 'a second create asks for confirmation before replacing the active woodland');
    await evaluate(cdp, `document.getElementById('woodland-confirm-cancel').click()`);
    await evaluate(cdp, `document.getElementById('woodland-cancel').click()`);
    await waitFor(cdp, `document.getElementById('woodland-dialog').open === false`, 'builder dialog closed');
    await evaluate(cdp, `(() => { const m = document.getElementById('start-menu'); const r = document.getElementById('start-resume'); if (m && !m.hidden && r && !r.hidden) r.click(); })()`);

    // Save the custom woodland through the normal Saved games dialog.
    await revealFor(cdp, '#saves-open');
    await evaluate(cdp, `document.getElementById('saves-open').click()`);
    await waitFor(cdp, `document.getElementById('saves-dialog').open`, 'Saved games dialog');
    await evaluate(cdp, setInput('save-slot', 'cwb-edge'));
    await waitFor(cdp, `document.getElementById('save-do').disabled === false`, 'save button enabled');
    await evaluate(cdp, `document.getElementById('save-do').click()`);
    await waitFor(cdp, `document.getElementById('saves-status').textContent.length > 0`, 'save status');
    const saveStatus = await evaluate(cdp, `document.getElementById('saves-status').textContent`);
    check(saveStatus.startsWith('Saved') || saveStatus.includes('Saved and durably'),
      'the custom woodland is saved to a named slot');
    await shot(cdp, 'saved-custom');
    await evaluate(cdp, `document.getElementById('saves-dialog').open && document.getElementById('saves-dialog').close()`);
    await evaluate(cdp, `(() => { const m = document.getElementById('start-menu'); const r = document.getElementById('start-resume'); if (m && !m.hidden && r && !r.hidden) r.click(); })()`);

    // Finding C controls on the live five-lane custom woodland (a three-lane read at this width).
    await validTableControl(cdp);
    await corruptReplyControl(cdp, 'invalid-run', 'a corrupt run descriptor keeps the last good frame, shows the ordinary read error and clears busy');
    await corruptReplyControl(cdp, 'unknown-version', 'an unknown table version keeps the last good frame, shows the ordinary read error and clears busy');
    await corruptReplyControl(cdp, 'nested-dictionary', 'trees decoded as a dictionary keeps the last good frame, shows the ordinary read error and clears busy');
    await nativeCompactControl(cdp);
    await moneySwitchRefusalControl(cdp);
    await shot(cdp, 'after-corrupt-controls');
    reportErrors(cdp, await evaluate(cdp, 'window.__ccfErrors'));
  } finally {
    cdp.close();
    // SIGTERM first so a launcher wrapper (EDGE=<relay script>) can stop its own Edge and delete its profile.
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      try { child.kill('SIGTERM'); } catch { /* ignore */ }
      await Promise.race([exited, sleep(30000)]);
      if (child.exitCode === null && child.signalCode === null) { try { child.kill('SIGKILL'); } catch { /* ignore */ } }
    }
    // The throwaway browser profile (about 100 MB) used to be left in the temp folder after every run.
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch { /* best effort */ }
  }
}

function reportErrors(cdp, pageErrors) {
  const { unexpected, expected409 } = errorTally(cdp, pageErrors);
  log('ERRORS expected preview HTTP 409: ' + expected409 + '; unexpected: ' + unexpected.length);
  for (const line of unexpected) log('  UNEXPECTED ' + line);
  check(unexpected.length === 0, 'zero unexpected console, runtime or network errors (' + expected409 + ' expected preview HTTP 409 counted separately)');
}

main().then(() => {
  log(`TOTAL ${vp} ${tag}: ${passes} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}).catch((error) => {
  console.error('FAIL ' + vp + ' ' + tag + ': ' + (error && error.stack || error));
  process.exit(1);
});
