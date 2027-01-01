// Phase 1 Step 2 real-browser acceptance driver (Chromium over CDP).
// Exercises Time Pacing (Skip to Review), Decision -> Outcome History drawer, Woodland Structure (M_i & T_i),
// bounded multi-decade view payloads (Year 0, Year 5, Year 15+, and truncation proof), NB-2 Plant-drawer fold
// polish at BOTH 1280x720 and 1920x1080, 4-cell resolution x experiment matrix (1920x1080 & 1280x720 x MA-1 & MA-1-MIXED),
// and Save -> quit server -> restart -> Load continuity.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { enterDefaultWoodland, revealFor } from '../shared/start-menu.mjs';
import { expectedConflicts, defaultChromiumExecutable, chromiumLaunchArgs, withFreshServer, noOverflowExpr } from '../shared/chromium-boot.mjs';
import { CURRENT_PLAN_READS, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const DIAG = "(await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics()";
const STORE = "(await import(new URL('multi/store.js', location.href)))";

const args = process.argv.slice(2);
let command = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
let url = opt('url');
const out = opt('out', '.');
const slot = opt('slot', 'step2-e2e');
let snapFile = opt('snap', null);
const EDGE = defaultChromiumExecutable();
const EXACT_NON_CAUSAL = 'Observed changes reflect ongoing natural growth, competition, seeding, and light alongside recorded management — not a single-cause effect.';
const EXACT_STRUCTURE_DISCLAIMER = 'Spatial structure descriptor (up to k=3 nearest living trees) — not measured biodiversity, habitat quality, or an Irish forecast.';

let failures = 0, passes = 0;
const log = (line) => console.log(line);
function check(ok, title) {
  if (ok) { passes++; log('PASS ' + title); } else { failures++; log('FAIL ' + title); }
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', (e) => reject(new Error('websocket failed: ' + (e.message || 'error'))), { once: true });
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

async function launch() {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-step2-chromium-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, [
    ...chromiumLaunchArgs(1280, 720),
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: 'ignore', detached: false });
  let target = null;
  for (let attempt = 0; attempt < 200 && !target; attempt++) {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* wait */ }
  }
  if (!target) throw new Error('Chromium did not expose a page target');
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  return { cdp, child, profile };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function viewport(cdp, width, height) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(160);
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error('page error: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
  return result.result.value;
}

async function waitFor(cdp, expression, what, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(cdp, '(async () => Boolean(await (' + expression + ')))()').catch(() => false)) return true;
    await sleep(100);
  }
  const diag = await evaluate(cdp, `({ pane: document.querySelector('#side')?.dataset.pane, alert: document.querySelector('#alert')?.textContent.slice(0,200), result: document.querySelector('#plant-result')?.textContent.slice(0,300) })`);
  throw new Error('timed out waiting for ' + what + ': ' + JSON.stringify(diag));
}

async function rectOf(cdp, selector) {
  return evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2,
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height,
    visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }; })()`);
}

async function click(cdp, selector) {
  // UI Redesign Slice 2: open the container (More, Advance Year menu, Overlays, Map Key, Starting Menu) that holds the target.
  await revealFor(cdp, selector);
  await evaluate(cdp, `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await sleep(60);
  const rect = await rectOf(cdp, selector);
  if (!rect || !rect.visible) throw new Error('cannot click ' + selector + ' (not visible)');
  const base = { x: rect.x, y: rect.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await sleep(120);
}

async function rereadAndClose(cdp) {
  await click(cdp, '#reread');
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle after reread');
  if (await evaluate(cdp, "Boolean(document.getElementById('details-dialog')?.open)")) {
    await click(cdp, '#details-close');
    await waitFor(cdp, "!document.getElementById('details-dialog')?.open", 'details closed');
  }
  await sleep(180);
}

async function leaveStartMenu(cdp) {
  if (await evaluate(cdp, "!document.getElementById('start-menu').hidden")) {
    await press(cdp, 'Escape');
    await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  }
}

// Time-advance safety (2026-12-10): Skip to Review asks first. One click opens #skip-dialog with focus on #skip-cancel; only
// #skip-confirm sends the skip. clickSkipAndConfirm() is the player's two-step path; it asserts the confirmation really opened
// on Cancel before confirming.
async function clickSkipAndConfirm(cdp, what) {
  await click(cdp, '#skip-review');
  await waitFor(cdp, "document.getElementById('skip-dialog').open", what + ': skip confirmation opened');
  const opened = await evaluate(cdp, "({ focus: document.activeElement ? document.activeElement.id : '', title: document.getElementById('skip-title').textContent })");
  check(opened.focus === 'skip-cancel', `${what}: one click opens the skip confirmation on Cancel (${JSON.stringify(opened)})`);
  await click(cdp, '#skip-confirm');
}

// A refused Skip to Review (Work Plan open) must never offer the confirmation.
async function checkNoSkipDialog(cdp, what) {
  check(!(await evaluate(cdp, "document.getElementById('skip-dialog').open")), `${what}: no skip confirmation is offered`);
}

async function clickPoint(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await sleep(140);
}

async function press(cdp, key) {
  const map = { Enter: ['Enter', 13, '\r'], Space: ['Space', 32, ' '], Tab: ['Tab', 9, undefined], Escape: ['Escape', 27, undefined] };
  const [code, vk, text] = map[key] || [key, 0, undefined];
  for (const type of ['keyDown', 'keyUp']) {
    await cdp.send('Input.dispatchKeyEvent', {
      type, key: key === 'Space' ? ' ' : key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk,
      text: type === 'keyDown' ? text : undefined,
    });
  }
  await sleep(140);
}

async function typeInto(cdp, selector, text) {
  await click(cdp, selector);
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.select(); })()`);
  await cdp.send('Input.insertText', { text });
  await sleep(60);
}

async function shot(cdp, name, width, height) {
  await viewport(cdp, width, height);
  await sleep(220);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = join(out, name + '-' + width + 'x' + height + '.png');
  writeFileSync(file, Buffer.from(data.data, 'base64'));
  log('SHOT ' + file);
}

async function fetchJson(cdp, path, body) {
  const expression = `(async () => { const r = await fetch(${JSON.stringify(path)}, ${body === undefined
    ? `{ method: 'GET', cache: 'no-store', credentials: 'omit' }`
    : `{ method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text();
    let p = null; try { p = JSON.parse(raw); } catch {}
    const bytes = new TextEncoder().encode(raw).length;
    let ecoBytes = null;
    if (p && p.ecology !== undefined) ecoBytes = new TextEncoder().encode(JSON.stringify(p.ecology)).length;
    return { status: r.status, bytes, ecoBytes, payload: p }; })()`;
  return evaluate(cdp, expression);
}

async function measureViewBudget(cdp, label) {
  const res = await fetchJson(cdp, 'api/multi/view');
  const ok = res.status === 200 && res.bytes <= 524288 && res.ecoBytes !== null && res.ecoBytes <= 153600;
  log(`BUDGET ${label}: year=${res.payload.view.source.ecologicalYear} raw=${res.bytes} B (<=524288) ecology=${res.ecoBytes} B (<=153600) historyTruncated=${res.payload.historyTruncated} totalRecordedYears=${res.payload.totalRecordedYears}`);
  check(ok, `payload budget ${label}: view=${res.bytes} B <= 524288 and ecology=${res.ecoBytes} B <= 153600`);
  return res;
}

function fenceOf(view) { return { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision }; }
async function currentView(cdp) { return (await fetchJson(cdp, 'api/multi/view')).payload.view; }

function watchConsole(cdp, routes = {}) {
  const deliberateRefusal = expectedConflicts(routes);
  return () => cdp.events.filter((e) => {
    if (e.method === 'Network.responseReceived' && e.params.response.status >= 400) return !deliberateRefusal(e);
    if (e.method === 'Network.loadingFailed' && !e.params.canceled) return true;
    if (e.method === 'Runtime.exceptionThrown') return true;
    if (e.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(e.params.type)) return true;
    if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') return !deliberateRefusal(e);
    return false;
  });
}

async function withPage(fn) {
  const { cdp, child, profile } = await launch();
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Log.enable');
    await seedTutorialOpeningNone(cdp);
    await viewport(cdp, 1280, 720);
    await cdp.send('Page.navigate', { url });
    // UI Redesign Slice 2: every load opens the painted introduction, then the Starting Menu; a fresh server starts blank.
    await waitFor(cdp, "document.getElementById('intro-screen')?.open", 'opening title', 60000);
    await dismissIntroOpening(cdp);
    await assertTutorialOpeningClosed(cdp, 'time-history page load');
    await enterDefaultWoodland(cdp, { timeoutMs: 60000 });
    await waitFor(cdp, "document.getElementById('year-value') && document.getElementById('year-value').textContent.trim() !== '–'",
      'the /multi page to render', 60000);
    await sleep(350);
    await fn(cdp);
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

// Checks zero horizontal scroll, single-row topbar (no wrapping), and R3 5-competitor above-the-fold gate.
async function checkLayoutAndR3Fold(cdp, tag) {
  for (const [w, h] of [[1920, 1080], [1280, 720]]) {
    await viewport(cdp, w, h);
    await sleep(200);
    const geom = await evaluate(cdp, `(() => {
      const noHScroll = document.documentElement.scrollWidth <= window.innerWidth + 1;
      // UI Redesign Slice 2: the retired .topbar row is now the floating status pill, panel buttons and Advance Year pill.
      const topbar = document.querySelector('.ov-status');
      const actions = Array.from(document.querySelectorAll('.ov-status, .ov-panels, .advance-pill'));
      const rects = actions.map((b) => { const r = b.getBoundingClientRect(); return { id: b.id, top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), h: Math.round(r.height) }; });
      const maxTopDelta = rects.length ? Math.max(...rects.map((r) => r.top)) - Math.min(...rects.map((r) => r.top)) : 0;
      const allInWidth = rects.every((r) => r.right <= window.innerWidth + 1);
      return { noHScroll, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, topbarH: Math.round(topbar.getBoundingClientRect().height), maxTopDelta, allInWidth, rects };
    })()`);
    check(geom.noHScroll && geom.maxTopDelta <= 10 && geom.allInWidth,
      `${tag} ${w}x${h}: zero horizontal scroll (${geom.scrollW}<=${geom.innerW}) and single-row topbar (h=${geom.topbarH}px, delta=${geom.maxTopDelta}px)`);
  }

  // Select a living MA-A tree with 5 competitors and prove R3 5-competitor above-the-fold at 1280x720.
  await viewport(cdp, 1280, 720);
  const compTree = await evaluate(cdp, `(() => {
    const rows = Array.from(document.querySelectorAll('#tree-rows [data-select]'));
    return rows.length > 60 ? rows[60].getAttribute('data-select') : (rows[0] ? rows[0].getAttribute('data-select') : null);
  })()`);
  await click(cdp, '[data-pane-button="trees"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'trees'", 'Trees pane');
  await evaluate(cdp, `document.querySelector('#tree-rows [data-select="${compTree}"]').scrollIntoView({ block: 'center' })`);
  await sleep(100);
  await click(cdp, `#tree-rows [data-select="${compTree}"]`);
  await waitFor(cdp, "document.querySelectorAll('#competition-content li').length === 5 && !document.getElementById('inspector-body').hidden",
    '5 competitors loaded in Tree inspector');
  await sleep(150);
  // A non-Crop tree has a blocking explanation in place of the active Fell controls.
  await click(cdp, '#crop-button');
  await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]:enabled').length === 5 && !document.documentElement.classList.contains('busy')", 'five editable competitor rows after Crop mark');
  const fold = await evaluate(cdp, `(() => {
    const pane = document.getElementById('pane-tree');
    const pr = pane.getBoundingClientRect();
    const refCard = document.querySelector('#inspector-body .ref-card').getBoundingClientRect();
    const rows = Array.from(document.querySelectorAll('#competition-content li')).map((li) => li.getBoundingClientRect());
    const addBtn = document.getElementById('add-button').getBoundingClientRect();
    const maxBottom = Math.max(refCard.bottom, ...rows.map((r) => r.bottom), addBtn.bottom);
    return {
      scrollTop: Math.round(pane.scrollTop),
      rowCount: rows.length,
      refTop: Math.round(refCard.top), paneTop: pr.top, maxBottom, rowBottoms: rows.map(r => r.bottom),
      addBottom: Math.round(addBtn.bottom),
      paneBottom: Math.round(pr.bottom),
      vh: window.innerHeight,
      fits: pane.scrollTop === 0 && rows.length === 5 && refCard.top >= pr.top - 1 && maxBottom <= Math.min(pr.bottom, window.innerHeight) + 1
    };
  })()`);
  check(fold.fits, `${tag} 1280x720 R3 fold preserved (5 competitors + Add visible without scroll: ${JSON.stringify(fold)})`);
  await shot(cdp, `${tag}-r3-fold`, 1280, 720);
  await shot(cdp, `${tag}-desktop`, 1920, 1080);
  await click(cdp, '#crop-button');
  await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]:enabled').length === 0 && !document.documentElement.classList.contains('busy')", 'Crop mark removed');
  await click(cdp, '#inspect-close');
  await waitFor(cdp, "document.getElementById('inspector-body').hidden", 'inspector closed');
}

async function screenOf(cdp, x, z, y = 0) {
  return evaluate(cdp, `(async () => {
    const d = ${DIAG};
    const p = d.projectWorldToClient(${x}, ${y}, ${z});
    return p ? { sx: p.clientX, sy: p.clientY } : null;
  })()`);
}

// Find a valid open planting point in the active area and return its screen coordinates on the 2.5D canvas.
async function findOpenMapPoint(cdp, areaId) {
  const res = await fetchJson(cdp, 'api/multi/view');
  const area = res.payload.view.areas.find((a) => a.areaId === areaId);
  const s4 = res.payload.stage4.areas.find((a) => a.areaId === areaId);
  const ext = area.extent;
  const allLiving = res.payload.view.areas.flatMap((a) => a.trees).filter((t) => t.isLiving);
  const candidates = [];
  for (const cell of s4.ground) {
    const x = ext.minXM + cell.centreU;
    const z = ext.minZM + ext.sideM - cell.centreV;
    if (allLiving.every((t) => Math.hypot(t.xm - x, t.zm - z) >= 1.45)) {
      candidates.push({ u: cell.centreU, v: cell.centreV, x, z, y: cell.elevationM || 0, column: cell.column, row: cell.row });
    }
  }
  const picked = await evaluate(cdp, `(async () => {
    const d = ${DIAG};
    const canvas = document.querySelector('#view25d-host canvas');
    const living = ${JSON.stringify(allLiving.map((t) => [t.xm, t.zm]))};
    const cands = ${JSON.stringify(candidates)};
    for (const c of cands) {
      const p = d.projectWorldToClient(c.x, c.y, c.z);
      if (!p) continue;
      if (p.clientX < 40 || p.clientY < 80 || p.clientX > window.innerWidth - 40 || p.clientY > window.innerHeight - 80) continue;
      if (document.elementFromPoint(p.clientX, p.clientY) !== canvas) continue;
      const hit = d.hitTestClientPoint(p.clientX, p.clientY);
      if (!hit || hit.hitKind !== 'ground' || hit.areaId !== ${JSON.stringify(areaId)}) continue;
      if (living.every(([tx, tz]) => Math.hypot(tx - hit.xM, tz - hit.zM) >= 1.35)) {
        return { ...c, sx: p.clientX, sy: p.clientY };
      }
    }
    return null;
  })()`);
  if (!picked) throw new Error('no valid unoccluded 2.5D open planting point found in ' + areaId);
  return picked;
}

// NB-2 proof: partial refusal on Plant -> Shelter -> SpotClear (pre-queued SpotClear causes step-3 409 Phase2DuplicateOrder)
// at BOTH 1280x720 and 1920x1080: refusal code AND "Already queued" list + working Remove buttons strictly visible without scroll!
async function checkNb2AtResolution(cdp, width, height) {
  await viewport(cdp, width, height);
  await sleep(180);

  // Keep the non-blocking Attention Required alert strip already open across both map clicks so 2.5D projection stays identical.
  const initRes = await fetchJson(cdp, 'api/multi/view');
  const holdCell = initRes.payload.stage4.areas.find((a) => a.areaId === 'MA-A').ground[0];
  await fetchJson(cdp, 'api/multi/clear/add', { fence: fenceOf(initRes.payload.view), areaId: 'MA-A', column: holdCell.column, row: holdCell.row });
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('alert').classList.contains('shown')", 'Attention strip open before NB-2 clicks');

  // Switch to Regeneration lens (unlocks Plant & Spot Clear while defaulting safely to Select Tree).
  await click(cdp, '[data-lens-btn="regeneration"]');
  await waitFor(cdp, "!document.getElementById('mode-spot').hidden && !document.getElementById('mode-plant').hidden", 'Regeneration lens tools visible');

  // Pre-queue SpotClear at pt so step 3 of Plant+Shelter+SpotClear hits 409 Phase2DuplicateOrder.
  await click(cdp, '#mode-spot');
  await waitFor(cdp, "!document.getElementById('spot-panel').hidden", 'Spot Clear panel');
  const pt = await findOpenMapPoint(cdp, 'MA-A');
  await clickPoint(cdp, pt.sx, pt.sy);
  await waitFor(cdp, "!document.getElementById('spot-queue').disabled", 'Spot Clear Queue enabled');
  await click(cdp, '#spot-queue');
  await waitFor(cdp, `(async () => ${DIAG}.management.spot.orders.length === 1)()`, 'pre-queued SpotClear');
  const preSpotId = (await fetchJson(cdp, 'api/multi/view')).payload.ecology.pendingPlanting.find((o) => o.kind === 'SpotClear').orderId;

  // Switch to Plant mode, click same point, check Shelter + SpotClear, click Queue.
  await click(cdp, '#mode-plant');
  await waitFor(cdp, "!document.getElementById('plant-panel').hidden", 'Plant panel');
  const ptPlant = await screenOf(cdp, pt.x, pt.z, pt.y);
  await clickPoint(cdp, ptPlant.sx, ptPlant.sy);
  await evaluate(cdp, `(() => {
    const sh = document.getElementById('plant-opt-shelter');
    const sp = document.getElementById('plant-opt-spot');
    if (!sh.checked) sh.click();
    if (!sp.checked) sp.click();
  })()`);
  await sleep(80);
  await click(cdp, '#plant-queue');
  await waitFor(cdp, "!document.getElementById('plant-result').hidden && document.querySelector('#plant-result [data-refusal-code=Phase2DuplicateOrder]')",
    'NB-2 partial refusal Phase2DuplicateOrder');
  await sleep(150);

  const nb2 = await evaluate(cdp, `(() => {
    const pane = document.getElementById('pane-tree');
    const pr = pane.getBoundingClientRect();
    const box = document.getElementById('plant-result');
    const br = box.getBoundingClientRect();
    const codeEl = box.querySelector('[data-refusal-code]');
    const cr = codeEl ? codeEl.getBoundingClientRect() : null;
    const btns = Array.from(box.querySelectorAll('[data-planting-remove]'));
    const btnRects = btns.map((b) => {
      const r = b.getBoundingClientRect();
      return { id: b.getAttribute('data-planting-remove'), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right),
        visibleInPane: r.top >= pr.top - 1 && r.bottom <= pr.bottom + 1,
        visibleInViewport: r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1 };
    });
    const text = box.textContent;
    return {
      scrollTop: Math.round(pane.scrollTop),
      hasCode: codeEl?.dataset.refusalCode === 'Phase2DuplicateOrder' && codeEl.textContent.trim().length > 0,
      hasAlreadyQueued: text.includes('Already queued'),
      btnCount: btns.length,
      boxTop: Math.round(br.top), boxBottom: Math.round(br.bottom),
      paneTop: Math.round(pr.top), paneBottom: Math.round(pr.bottom),
      vh: window.innerHeight,
      codeVisible: Boolean(cr) && cr.top >= Math.max(0, pr.top) - 1 && cr.bottom <= Math.min(window.innerHeight, pr.bottom) + 1,
      allBtnsVisible: btnRects.length === 2 && btnRects.every((b) => b.visibleInPane && b.visibleInViewport),
      btnRects
    };
  })()`);

  check(nb2.scrollTop === 0 && nb2.hasCode && nb2.hasAlreadyQueued && nb2.codeVisible && nb2.allBtnsVisible,
    `NB-2 ${width}x${height}: Phase2DuplicateOrder + Already queued + both Remove buttons visible without scrolling (${JSON.stringify(nb2)})`);
  await shot(cdp, 'nb2-plant-partial-refusal', width, height);

  // Click BOTH working Remove buttons directly from #plant-result without scrolling!
  await click(cdp, '#plant-result [data-planting-remove]');
  await waitFor(cdp, "document.querySelectorAll('#plant-result [data-planting-remove]').length === 1", 'first NB-2 Remove click');
  await click(cdp, '#plant-result [data-planting-remove]');
  await waitFor(cdp, "document.querySelectorAll('#plant-result [data-planting-remove]').length === 0", 'second NB-2 Remove click');

  // Remove the pre-existing SpotClear and temporary hold-cell Clear so the plan is completely clean for subsequent checks.
  let v = await currentView(cdp);
  const rm = await fetchJson(cdp, 'api/multi/planting/remove', { fence: fenceOf(v), orderId: preSpotId });
  v = await currentView(cdp);
  await fetchJson(cdp, 'api/multi/clear/remove', { fence: fenceOf(v), areaId: 'MA-A', column: holdCell.column, row: holdCell.row });
  check(rm.status === 200, `NB-2 order 3 ${width}x${height}: Remove buttons cleared partial orders and pre-SpotClear cleaned`);
  await click(cdp, '#mode-plant[aria-pressed=true]');
  await waitFor(cdp, "document.querySelector('#mode-plant[aria-pressed=false]') && !document.getElementById('tree-panel').hidden", 'Plant toggled off');
  await click(cdp, '[data-lens-btn="woodland"]');
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('pending-total').textContent === 'No pending orders'", 'clean plan after NB-2 order 3');
}

// NB-2 order 2 (Shelter) proof at BOTH 1280x720 and 1920x1080 (F-5):
// Pre-queue Plant+Shelter via clickPoint(pt) so coordinates match exact 2.5D projection, then remove Plant
// leaving a pending Shelter at that exact point; pre-scroll #pane-tree; re-queue Plant+Shelter+SpotClear at pt ->
// stops at order 2 (Shelter) with 409 Phase2DuplicateOrder, 1 queued Plant, and SpotClear unattempted.
async function checkNb2Order2AtResolution(cdp, width, height) {
  await viewport(cdp, width, height);
  await sleep(180);

  // Keep the non-blocking Attention Required strip open across both clicks so 2.5D projection is identical.
  const initRes = await fetchJson(cdp, 'api/multi/view');
  const holdCell = initRes.payload.stage4.areas.find((a) => a.areaId === 'MA-A').ground[0];
  await fetchJson(cdp, 'api/multi/clear/add', { fence: fenceOf(initRes.payload.view), areaId: 'MA-A', column: holdCell.column, row: holdCell.row });
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('alert').classList.contains('shown')", 'Attention strip open before NB-2 order 2 clicks');

  // Switch to Regeneration lens (unlocks Plant tool while defaulting safely to Select Tree).
  await click(cdp, '[data-lens-btn="regeneration"]');
  await waitFor(cdp, "!document.getElementById('mode-plant').hidden", 'Regeneration lens Plant tool visible');

  // Pre-queue Plant + Shelter via the exact same map click so world coordinates match identically.
  await click(cdp, '#mode-plant');
  await waitFor(cdp, "!document.getElementById('plant-panel').hidden", 'Plant panel for NB-2 order 2 setup');
  const pt = await findOpenMapPoint(cdp, 'MA-A');
  await clickPoint(cdp, pt.sx, pt.sy);
  await evaluate(cdp, `(() => {
    const shEl = document.getElementById('plant-opt-shelter');
    const spEl = document.getElementById('plant-opt-spot');
    if (!shEl.checked) shEl.click();
    if (spEl.checked) spEl.click();
  })()`);
  await waitFor(cdp, "!document.getElementById('plant-queue').disabled", 'Plant Queue enabled for NB-2 order 2 setup');
  await click(cdp, '#plant-queue');
  await waitFor(cdp, "document.querySelectorAll('#plant-result [data-planting-remove]').length === 2", 'NB-2 order 2 setup Plant+Shelter queued');

  const vSetup = await fetchJson(cdp, 'api/multi/view');
  const plOrder = vSetup.payload.ecology.pendingPlanting.find((o) => o.kind === 'Plant');
  const shOrder = vSetup.payload.ecology.pendingPlanting.find((o) => o.kind === 'Shelter');
  const rmPl = await fetchJson(cdp, 'api/multi/planting/remove', { fence: fenceOf(vSetup.payload.view), orderId: plOrder.orderId });
  const preShelterId = shOrder.orderId;
  check(Boolean(plOrder && shOrder) && rmPl.status === 200 && rmPl.payload.ecology.pendingPlanting.length === 1,
    `NB-2 order 2 ${width}x${height}: setup left pending Shelter (${preShelterId}) at exact clicked point`);

  await click(cdp, '#mode-plant[aria-pressed=true]');
  await waitFor(cdp, "document.querySelector('#mode-plant[aria-pressed=false]') && !document.getElementById('tree-panel').hidden", 'Plant toggled off');
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('pending-total').textContent.includes('1 Shelter')", 'reread after removing setup Plant');

  await click(cdp, '#mode-plant');
  await waitFor(cdp, "!document.getElementById('plant-panel').hidden", 'Plant panel for NB-2 order 2');
  const ptOrder2 = await screenOf(cdp, pt.x, pt.z, pt.y);
  await clickPoint(cdp, ptOrder2.sx, ptOrder2.sy);
  await evaluate(cdp, `(() => {
    const shEl = document.getElementById('plant-opt-shelter');
    const spEl = document.getElementById('plant-opt-spot');
    if (!shEl.checked) shEl.click();
    if (!spEl.checked) spEl.click();
    const pane = document.getElementById('pane-tree');
    pane.scrollTop = pane.scrollHeight;
  })()`);
  await waitFor(cdp, "!document.getElementById('plant-queue').disabled", 'Plant Queue enabled for NB-2 order 2');
  await sleep(80);
  await click(cdp, '#plant-queue');
  await waitFor(cdp, "!document.getElementById('plant-result').hidden && document.querySelector('#plant-result [data-refusal-code=Phase2DuplicateOrder]') && document.getElementById('plant-result').textContent.includes('Stopped at Shelter')",
    'NB-2 order 2 partial refusal at Shelter');
  await sleep(150);

  const nb2 = await evaluate(cdp, `(() => {
    const pane = document.getElementById('pane-tree');
    const pr = pane.getBoundingClientRect();
    const box = document.getElementById('plant-result');
    const br = box.getBoundingClientRect();
    const codeEl = box.querySelector('[data-refusal-code]');
    const cr = codeEl ? codeEl.getBoundingClientRect() : null;
    const btns = Array.from(box.querySelectorAll('[data-planting-remove]'));
    const btnRects = btns.map((b) => {
      const r = b.getBoundingClientRect();
      return { id: b.getAttribute('data-planting-remove'), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right),
        visibleInPane: r.top >= pr.top - 1 && r.bottom <= pr.bottom + 1,
        visibleInViewport: r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1 };
    });
    const text = box.textContent;
    return {
      scrollTop: Math.round(pane.scrollTop),
      stoppedAtShelter: text.includes('Stopped at Shelter'),
      hasCode: codeEl?.dataset.refusalCode === 'Phase2DuplicateOrder' && codeEl.textContent.trim().length > 0,
      hasAlreadyQueued: text.includes('Already queued'),
      hasUnattemptedSpot: text.includes('Not attempted: SpotClear'),
      btnCount: btns.length,
      boxTop: Math.round(br.top), boxBottom: Math.round(br.bottom),
      codeVisible: Boolean(cr) && cr.top >= Math.max(0, pr.top) - 1 && cr.bottom <= Math.min(window.innerHeight, pr.bottom) + 1,
      allBtnsVisible: btnRects.length === 1 && btnRects.every((b) => b.visibleInPane && b.visibleInViewport),
      btnRects
    };
  })()`);

  check(nb2.scrollTop === 0 && nb2.stoppedAtShelter && nb2.hasCode && nb2.hasAlreadyQueued && nb2.hasUnattemptedSpot && nb2.codeVisible && nb2.allBtnsVisible,
    `NB-2 order 2 ${width}x${height}: Shelter Phase2DuplicateOrder + Already queued + Remove button + Not attempted SpotClear visible without scrolling (${JSON.stringify(nb2)})`);
  await shot(cdp, 'nb2-order2-partial-refusal', width, height);

  await click(cdp, '#plant-result [data-planting-remove]');
  await waitFor(cdp, "document.querySelectorAll('#plant-result [data-planting-remove]').length === 0", 'NB-2 order 2 Remove click');
  let vAfter = await currentView(cdp);
  const rmSh = await fetchJson(cdp, 'api/multi/planting/remove', { fence: fenceOf(vAfter), orderId: preShelterId });
  vAfter = await currentView(cdp);
  await fetchJson(cdp, 'api/multi/clear/remove', { fence: fenceOf(vAfter), areaId: 'MA-A', column: holdCell.column, row: holdCell.row });
  check(rmSh.status === 200, `NB-2 order 2 ${width}x${height}: Remove button cleared queued Plant and pre-Shelter cleaned`);
  await click(cdp, '#mode-plant[aria-pressed=true]');
  await waitFor(cdp, "document.querySelector('#mode-plant[aria-pressed=false]') && !document.getElementById('tree-panel').hidden", 'Plant toggled off');
  await click(cdp, '[data-lens-btn="woodland"]');
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('pending-total').textContent === 'No pending orders'", 'clean plan after NB-2 order 2');
}

// Inspect a named tree in the Tree inspector after syncing with #reread, returning exact rendered facts.
async function inspectTreeFactsInUi(cdp, areaId, treeId) {
  await rereadAndClose(cdp);
  // The retired area switch: racks are focused from the mini-map; the focused rack is read from the page store.
  const focusedArea = `import(new URL('multi/store.js', location.href)).then((m) => m.state.areaId)`;
  const activeArea = await evaluate(cdp, focusedArea);
  if (activeArea !== areaId) {
    await click(cdp, `#woodland-minimap [data-minimap-lane="${areaId}"] .minimap-poly`);
    await waitFor(cdp, `${focusedArea}.then((id) => id === ${JSON.stringify(areaId)})`, 'switched to ' + areaId);
  }
  await click(cdp, '[data-pane-button="trees"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'trees'", 'Trees pane for ' + treeId);
  await evaluate(cdp, `(() => {
    const inp = document.getElementById('tree-search');
    if (inp && inp.value !== '') { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    const btn = document.querySelector('#tree-rows [data-select="${treeId}"]');
    if (btn) btn.scrollIntoView({ block: 'center' });
  })()`);
  await sleep(80);
  await click(cdp, `#tree-rows [data-select="${treeId}"]`);
  await waitFor(cdp, `!document.getElementById('inspector-body').hidden && (await (${STORE}).selectedId()) === ${JSON.stringify(treeId)}`,
    'inspector opened for ' + treeId);
  return await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const dts = Array.from(document.querySelectorAll('#insp-facts dt'));
    const dds = Array.from(document.querySelectorAll('#insp-facts dd'));
    const map = {};
    for (let i = 0; i < dts.length; i++) map[dts[i].textContent.trim()] = (dds[i]?.textContent || '').trim();
    return {
      treeId: st.selectedId(),
      displayTitle: document.getElementById('insp-id').textContent.trim(),
      chip: document.getElementById('insp-chip').textContent.trim(),
      summary: document.getElementById('insp-summary').textContent.trim(),
      lifeState: map['Life state'] || null,
      hasPruningLifts: Object.prototype.hasOwnProperty.call(map, 'Pruning lifts'),
      pruneBoxHidden: document.getElementById('prune-box').hidden,
      deathYear: map['Death year'] || null,
      cause: map['Cause'] || null,
      species: map['Species'] || null,
      age: map['Age'] || null,
      deadwoodId: map['Fallen deadwood'] ? map['Fallen deadwood'].split(' · ')[0] : null,
      recordedReason: map['Recorded reason'] || null,
    };
  })()`);
}

// ------------------------------------------------------------------------------------------------ command 1: ma1-full
async function runMa1Full(cdp) {
  const errors = watchConsole(cdp, { 'shelter/add': 2, 'spot-clear/add': 2, 'year/preview-review': 1, 'year/skip': 1 });

  await measureViewBudget(cdp, 'MA-1 Year 0');
  await checkLayoutAndR3Fold(cdp, 'ma1');

  // NB-2 order 3 (SpotClear) AND order 2 (Shelter) proofs at BOTH 1280x720 and 1920x1080!
  await checkNb2AtResolution(cdp, 1280, 720);
  await checkNb2AtResolution(cdp, 1920, 1080);
  await checkNb2Order2AtResolution(cdp, 1280, 720);
  await checkNb2Order2AtResolution(cdp, 1920, 1080);

  // P1-UI-01: Year-0 observation skip label + GAMEPLAY CALIBRATION + WorkPlanOpen refusal without cancelling Pending or Approved work
  await viewport(cdp, 1280, 720);
  const skip0 = await evaluate(cdp, `({ label: document.getElementById('skip-review-label').textContent, sub: document.getElementById('skip-review-sub').textContent })`);
  check(skip0.label === 'Skip to Review · Year 4 (observation)' && skip0.sub === 'Quiet observation',
    `MA-1 Year 0 Skip control shows Obs. + Quiet observation (${JSON.stringify(skip0)})`);

  // Queue a Pending Fell -> click Skip -> inline WorkPlanOpen refusal, Pending intact; Approve -> click Skip -> WorkPlanOpen, Approved intact
  const v0 = await currentView(cdp);
  const fellTree = v0.areas[0].trees.find((t) => t.isLiving).treeId;
  const q1 = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(v0), areaId: 'MA-A', treeId: fellTree, reason: 'Step 2 open work test' });
  check(q1.status === 200, 'queued Pending Fell before Skip refusal test');
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('skip-review-sub').textContent.includes('Work plan open')", 'Skip button blocked for Pending work');
  await click(cdp, '#skip-review');
  await waitFor(cdp, "document.getElementById('alert').textContent.includes('The Work Plan is still open.')", 'Skip WorkPlanOpen inline refusal (Pending)');
  await checkNoSkipDialog(cdp, 'Skip WorkPlanOpen refusal (Pending)');
  check((await currentView(cdp)).pending.length === 1, 'Pending Fell preserved intact after Skip WorkPlanOpen refusal');
  await shot(cdp, 'ma1-skip-workplan-open', 1280, 720);

  // Approve -> click Skip -> still refused WorkPlanOpen and Approved intact
  await click(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "!document.getElementById('approve').hidden", 'Approve button');
  await waitFor(cdp, CURRENT_PLAN_READS, 'current plan and pruning quote before approve', 45000);
  await click(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('approved-box').hidden", 'Approved box');
  await click(cdp, '#skip-review');
  await waitFor(cdp, "document.getElementById('alert').textContent.includes('The Work Plan is still open.')", 'Skip WorkPlanOpen inline refusal (Approved)');
  await checkNoSkipDialog(cdp, 'Skip WorkPlanOpen refusal (Approved)');
  check((await currentView(cdp)).approved !== null, 'Approved plan preserved intact after Skip WorkPlanOpen refusal');

  // Cancel Approved plan -> perform real Year-0 observation Skip (Year 0 -> Year 4) via button click!
  const vApp = await currentView(cdp);
  const cancelled = await fetchJson(cdp, 'api/multi/plan/cancel', { fence: fenceOf(vApp) });
  check(cancelled.status === 200, 'cancelled test plan before Year-0 observation Skip');
  await rereadAndClose(cdp);
  await waitFor(cdp, "!document.getElementById('skip-review').classList.contains('blocked')", 'Skip unblocked');
  // Safe path first: Esc and Cancel both close the confirmation and leave the woodland at Year 0.
  await click(cdp, '#skip-review');
  await waitFor(cdp, "document.getElementById('skip-dialog').open", 'Year-0 skip confirmation opened (Esc check)');
  await press(cdp, 'Escape');
  await waitFor(cdp, "!document.getElementById('skip-dialog').open", 'Esc closed the skip confirmation');
  await sleep(400);
  check((await evaluate(cdp, "document.getElementById('year-value').textContent.trim()")) === '0' && (await currentView(cdp)).source.ecologicalYear === 0,
    'Esc on the skip confirmation leaves the woodland at Year 0');
  await click(cdp, '#skip-review');
  await waitFor(cdp, "document.getElementById('skip-dialog').open", 'Year-0 skip confirmation opened (Cancel check)');
  await click(cdp, '#skip-cancel');
  await waitFor(cdp, "!document.getElementById('skip-dialog').open", 'Cancel closed the skip confirmation');
  await sleep(400);
  check((await evaluate(cdp, "document.getElementById('year-value').textContent.trim()")) === '0' && (await currentView(cdp)).source.ecologicalYear === 0,
    'Cancel on the skip confirmation leaves the woodland at Year 0');
  await clickSkipAndConfirm(cdp, 'Year-0 observation Skip');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '4' && !document.getElementById('skip-summary').hidden",
    'Year-0 observation Skip to Year 4', 30000);
  const sum4 = await evaluate(cdp, "document.getElementById('skip-summary').textContent");
  check(sum4.includes('Year 0 → Year 4') && sum4.includes('The review year was reached.') && !sum4.includes('null') && sum4.includes('Quiet observation') && sum4.includes('The review interval is a game setting.'),
    'Year-0 observation Skip summary displays stepped years, the reached review year, Quiet observation, and the interval note');
  await shot(cdp, 'ma1-skip-yr4-obs', 1280, 720);

  // Execute a Fell at Year 4 -> post-Fell anchor Skip button updates to Skip -> Yr 8 (NOT Obs.) -> advance 1 yr -> Year 5 budget
  const v4 = await currentView(cdp);
  const f4Tree = v4.areas[0].trees.find((t) => t.isLiving).treeId;
  let r = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(v4), areaId: 'MA-A', treeId: f4Tree, reason: 'Year 4 anchor fell' });
  r = await fetchJson(cdp, 'api/multi/plan/approve', { fence: fenceOf(r.payload.view) });
  r = await fetchJson(cdp, 'api/multi/plan/execute', { fence: fenceOf(r.payload.view), planId: r.payload.view.approved.planId, executionKey: r.payload.view.approved.executionKey });
  check(r.status === 200, 'executed Year-4 Fell to anchor review spacing');
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('skip-review-label').textContent === 'Skip to Review · Year 8'", 'Skip label updated to anchored Yr 8');
  const skip8 = await evaluate(cdp, `({ label: document.getElementById('skip-review-label').textContent, sub: document.getElementById('skip-review-sub').textContent })`);
  check(skip8.label === 'Skip to Review · Year 8' && skip8.sub === 'Review (Fell Yr 4)',
    `post-Fell anchor Skip shows Yr 8 (Fell Yr 4) (${JSON.stringify(skip8)})`);

  // Step to Year 5 and measure Year 5 budget
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '5'", 'Year 5 advance', 25000);
  await measureViewBudget(cdp, 'MA-1 Year 5');

  // Click Skip from Year 5 -> reaches anchored Year 8 (3 steps), then verify overdue fallback at Year 8 -> Year 12!
  await clickSkipAndConfirm(cdp, 'post-Fell Skip from Year 5');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '8'", 'post-Fell Skip to Year 8', 30000);
  await waitFor(cdp, "document.getElementById('skip-review-label').textContent === 'Skip to Review · Year 12'", 'overdue fallback Yr 12');
  const skip12 = await evaluate(cdp, `({ label: document.getElementById('skip-review-label').textContent, sub: document.getElementById('skip-review-sub').textContent })`);
  check(skip12.label === 'Skip to Review · Year 12' && skip12.sub === 'Review (overdue)',
    `overdue fallback at Year 8 (anchor 4) shows Skip -> Yr 12 (${JSON.stringify(skip12)})`);

  // Stale fence 409 check on preview-review and skip
  const stalePrev = await fetchJson(cdp, 'api/multi/year/preview-review', { fence: fenceOf(v0) });
  const staleSkip = await fetchJson(cdp, 'api/multi/year/skip', { fence: fenceOf(v0), targetYear: 12 });
  check(stalePrev.status === 409 && staleSkip.status === 409 && staleSkip.payload.view.source.ecologicalYear === 8,
    'stale fence returns 409 + fresh view on both preview-review and skip');

  // MA-1 Structure panel on-demand load
  await click(cdp, '[data-pane-button="details"]');
  await waitFor(cdp, "document.getElementById('structure-content').textContent.includes('Whole woodland')", 'MA-1 Structure panel loaded');
  const stText = await evaluate(cdp, `({ disc: document.getElementById('structure-disclaimer').textContent, body: document.getElementById('structure-content').textContent })`);
  const stApi = (await fetchJson(cdp, 'api/multi/structure')).payload;
  check(stApi.meanMingling === 0 && stApi.provenance === 'DERIVED' && stText.disc === EXACT_STRUCTURE_DISCLAIMER &&
    stText.body.includes('0.00') && stText.body.includes('Calculated comparison') && stText.body.includes(stApi.meanDiameterDifferentiation.toFixed(2)),
    `MA-1 Structure shows M_i=0.00, T_i=${stApi.meanDiameterDifferentiation.toFixed(2)}, DERIVED, exact disclaimer`);
  await shot(cdp, 'ma1-structure', 1280, 720);

  // Advance MA-1 year-by-year from Year 8 through Year 30 (G5 horizon), executing Fells at Years 10, 20, 30 and
  // verifying EVERY year <= 524,288 B raw, ecology <= 153,600 B, payloadBudgetExceeded=false, >=1 event & >=1 annual record!
  // Also perform the R2-2 cross-tier dead-tree Edge check across MA-1's Tier 0 -> Tier 1 boundary (Years 28-29).
  let cur = await currentView(cdp);
  let ma1MaxRaw = 0, ma1MaxEco = 0, ma1SweepFail = 0;
  let ma1NatDeadId = null, ma1PreProjYear = null, ma1PreNat = null, ma1PreFell = null;
  let ma1PostProjYear = null, ma1PostNat = null, ma1PostFell = null;
  for (let yr = 9; yr <= 30; yr++) {
    const adv = await fetchJson(cdp, 'api/multi/year/advance', { fence: fenceOf(cur), consentToCancelWork: false });
    if (adv.status !== 200) { ma1SweepFail++; break; }
    cur = adv.payload.view;
    if (yr === 10 || yr === 20 || yr === 30) {
      const tId = cur.areas[0].trees.find((t) => t.isLiving)?.treeId;
      if (tId) {
        let w = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(cur), areaId: 'MA-A', treeId: tId, reason: 'decade thin yr ' + yr });
        w = await fetchJson(cdp, 'api/multi/plan/approve', { fence: fenceOf(w.payload.view) });
        w = await fetchJson(cdp, 'api/multi/plan/execute', { fence: fenceOf(w.payload.view), planId: w.payload.view.approved.planId, executionKey: w.payload.view.approved.executionKey });
        cur = w.payload.view;
      }
    }
    const res = await fetchJson(cdp, 'api/multi/view');
    ma1MaxRaw = Math.max(ma1MaxRaw, res.bytes);
    ma1MaxEco = Math.max(ma1MaxEco, res.ecoBytes);
    const evC = res.payload.view.events.length;
    const anC = res.payload.view.annualHistory.length;
    if (res.bytes > 524288 || res.ecoBytes > 153600 || res.payload.payloadBudgetExceeded || evC < 1 || anC < 1) ma1SweepFail++;
    if (yr === 15 || yr === 26 || yr === 30) {
      log(`BUDGET MA-1 Year ${yr}: raw=${res.bytes} B (<=524288) ecology=${res.ecoBytes} B (<=153600) ev=${evC} an=${anC} trunc=${res.payload.historyTruncated} proj=${res.payload.projectionCompacted} s4c=${res.payload.stage4Compacted} over=${res.payload.payloadBudgetExceeded}`);
    }
    // Capture unprojected (Tier 0) dead-tree inspector state at the first available year before projection activates, then compare at first projected year.
    if (!ma1PreNat && !res.payload.projectionCompacted) {
      if (!ma1NatDeadId) {
        const natScene = (res.payload.scenes['MA-A'] || []).find((s) => s.status === 'NaturalDead');
        ma1NatDeadId = natScene ? natScene.treeId : null;
      }
      if (ma1NatDeadId) {
        ma1PreProjYear = yr;
        ma1PreNat = await inspectTreeFactsInUi(cdp, 'MA-A', ma1NatDeadId);
        ma1PreFell = await inspectTreeFactsInUi(cdp, 'MA-A', f4Tree);
      }
    } else if (ma1PreNat && !ma1PostNat && res.payload.projectionCompacted) {
      ma1PostProjYear = yr;
      ma1PostFell = await inspectTreeFactsInUi(cdp, 'MA-A', f4Tree);
      ma1PostNat = await inspectTreeFactsInUi(cdp, 'MA-A', ma1NatDeadId);
      await shot(cdp, 'ma1-dead-tree-projected', 1280, 720);
    }
  }
  const ma1DeadConsistent = Boolean(ma1PreNat && ma1PostNat && ma1PreFell && ma1PostFell) &&
    ma1PreNat.lifeState === ma1PostNat.lifeState &&
    ma1PostNat.lifeState.startsWith('BiologicallyDead · ') &&
    !ma1PostNat.lifeState.includes('DeadFallen') && !ma1PostNat.lifeState.includes('DeadStanding') &&
    ma1PreFell.lifeState === 'FelledStump' && ma1PostFell.lifeState === 'FelledStump' &&
    !ma1PreNat.hasPruningLifts && !ma1PostNat.hasPruningLifts &&
    !ma1PreFell.hasPruningLifts && !ma1PostFell.hasPruningLifts &&
    ma1PreNat.deathYear === ma1PostNat.deathYear && ma1PreNat.cause === ma1PostNat.cause &&
    ma1PreNat.species === ma1PostNat.species && ma1PreNat.age === ma1PostNat.age &&
    ma1PreNat.deadwoodId === ma1PostNat.deadwoodId && ma1PreFell.recordedReason === ma1PostFell.recordedReason;
  check(ma1DeadConsistent,
    `R2-2 MA-1 cross-tier dead-tree inspector identical across Tier 0 (Yr ${ma1PreProjYear}) -> Tier 1 (Yr ${ma1PostProjYear}): ` +
    `natural ${ma1NatDeadId} (${ma1PostNat?.lifeState}), stump ${f4Tree} (${ma1PostFell?.lifeState}), Pruning lifts absent in both tiers`);
  const idxY30 = (await fetchJson(cdp, 'api/multi/history/index?pageSize=50')).payload;
  const detOldest = await fetchJson(cdp, 'api/multi/history/year', { fence: fenceOf(cur), year: 4 });
  check(ma1SweepFail === 0 && cur.source.ecologicalYear === 30 && idxY30.totalRecordedYears === 31 && detOldest.status === 200 && detOldest.payload.workYear === 4,
    `MA-1 Year 9..30 per-year budget & retention verified: max_raw=${ma1MaxRaw} B <= 524288, max_eco=${ma1MaxEco} B <= 153600, >=1 event & >=1 annual record at every year, full history intact (totalRecordedYears=${idxY30.totalRecordedYears})`);

  const errs = errors();
  check(errs.length === 0, 'MA-1: zero console error, uncaught exception, CSP violation or 5xx' + (errs.length ? ': ' + JSON.stringify(errs[0]).slice(0, 220) : ''));
}

// ------------------------------------------------------------------------------------------------ command 2: mixed-play-save
async function runMixedPlaySave(cdp) {
  const errors = watchConsole(cdp);

  await measureViewBudget(cdp, 'MA-1-MIXED Year 0');
  await checkLayoutAndR3Fold(cdp, 'mixed');

  // Year 0 mixed work: Fell (MA-A), Prune (MA-B), ClearUndergrowth (MA-B), Plant (Oak) + Shelter + SpotClear (MA-B) -> Approve -> Execute
  await viewport(cdp, 1280, 720);
  let v = await currentView(cdp);
  const full0 = (await fetchJson(cdp, 'api/multi/view')).payload;
  const aFell = v.areas[0].trees.find((t) => t.isLiving).treeId;
  const bPrune = v.areas[1].trees.find((t) => t.isLiving).treeId;
  const bCell = full0.stage4.areas[1].ground[0];
  const allLiving = v.areas.flatMap((a) => a.trees).filter((t) => t.isLiving);
  const extB = v.areas[1].extent;
  let openB = null;
  for (const c of full0.stage4.areas[1].ground) {
    const x = extB.minXM + c.centreU;
    const z = extB.minZM + extB.sideM - c.centreV;
    if (allLiving.every((t) => Math.hypot(t.xm - x, t.zm - z) >= 1.35)) { openB = { x, z }; break; }
  }
  check(openB !== null, 'found valid open planting point in MA-B for mixed workflow');

  let r = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(v), areaId: 'MA-A', treeId: aFell, reason: 'Step 2 mixed release fell' });
  r = await fetchJson(cdp, 'api/multi/prune/add', { fence: fenceOf(r.payload.view), areaId: 'MA-B', treeId: bPrune });
  r = await fetchJson(cdp, 'api/multi/clear/add', { fence: fenceOf(r.payload.view), areaId: 'MA-B', column: bCell.column, row: bCell.row });
  r = await fetchJson(cdp, 'api/multi/plant/add', { fence: fenceOf(r.payload.view), areaId: 'MA-B', speciesId: 'sessile-oak', xM: openB.x, zM: openB.z });
  r = await fetchJson(cdp, 'api/multi/shelter/add', { fence: fenceOf(r.payload.view), areaId: 'MA-B', xM: openB.x, zM: openB.z });
  r = await fetchJson(cdp, 'api/multi/spot-clear/add', { fence: fenceOf(r.payload.view), areaId: 'MA-B', xM: openB.x, zM: openB.z });
  check(r.status === 200, 'queued all 6 action families (Fell, Prune, Clear, Plant, Shelter, SpotClear) at Year 0');

  // Re-read, then Approve and Execute via real page buttons!
  const aFellLabel = await evaluate(cdp, `(async () => (${STORE}).treeLabel(${JSON.stringify(aFell)}))()`);
  await rereadAndClose(cdp);
  await click(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "!document.getElementById('approve').hidden && !document.getElementById('approve').disabled", 'Approve button');
  await waitFor(cdp, CURRENT_PLAN_READS, 'current plan and pruning quote before approve', 45000);
  await click(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('execute').hidden", 'Execute button');
  await waitFor(cdp, CURRENT_PLAN_READS, 'current plan and pruning quote before execute', 45000);
  await click(cdp, '#execute');
  // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, NO_EXECUTE_MODAL + ` && (document.getElementById('receipt').textContent.includes(${JSON.stringify(aFellLabel)}) || document.getElementById('receipt').textContent.includes(${JSON.stringify(aFell)}))`,
    'Execute commit', 30000);

  // R2-1: at Year 0 immediately after Execute (totalRecordedYears=1, annualHistory=[], historyTruncated=false),
  // Results pane MUST NOT falsely claim budget omission and shows rack recovery cards cleanly.
  await rereadAndClose(cdp);
  await click(cdp, '[data-pane-button="history"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'history'", 'Results pane at Year 0 after Execute');
  const y0ExecView = (await fetchJson(cdp, 'api/multi/view')).payload;
  const y0ResultsUi = await evaluate(cdp, `({
    latest: document.getElementById('year-latest').textContent.trim(),
    truncHidden: document.getElementById('history-truncated-note').hidden,
    historyCards: document.getElementById('history').children.length,
    historyText: document.getElementById('history').textContent.trim(),
  })`);
  check(y0ExecView.view.source.ecologicalYear === 0 && y0ExecView.totalRecordedYears === 1 &&
    y0ExecView.historyTruncated === false && y0ExecView.view.annualHistory.length === 0 &&
    !y0ResultsUi.latest.includes('Compact view omits') && !y0ResultsUi.latest.includes('payload budget') &&
    y0ResultsUi.truncHidden === true && y0ResultsUi.historyCards >= 2,
    `R2-1 Year-0-after-Execute Results pane truthful (no false truncation notice): ${JSON.stringify(y0ResultsUi)}`);

  // Skip to Review via real page button (anchored Year 0 Fell -> Year 4), then Advance 1 year -> Year 5 budget
  await waitFor(cdp, "document.getElementById('skip-review-label').textContent === 'Skip to Review · Year 4'", 'Skip label Yr 4');
  await clickSkipAndConfirm(cdp, 'MA-1-MIXED Skip');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '4'", 'MA-1-MIXED Skip to Year 4', 30000);
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '5'", 'MA-1-MIXED Advance to Year 5', 30000);
  await measureViewBudget(cdp, 'MA-1-MIXED Year 5');

  // Compare the same two dead trees across the real payload compaction boundary, which moves as the DTO evolves.
  let mixNatDeadId = null, mixPreProjYear = null, mixPreNat = null, mixPreFell = null;
  async function captureBeforeProjection(frame) {
    if (mixPreNat || frame.projectionCompacted) return;
    const natural = frame.scenes['MA-A'].find(t => t.status === 'NaturalDead');
    if (!natural) return;
    mixNatDeadId = natural.treeId;
    mixPreProjYear = frame.view.source.ecologicalYear;
    mixPreNat = await inspectTreeFactsInUi(cdp, 'MA-A', mixNatDeadId);
    mixPreFell = await inspectTreeFactsInUi(cdp, 'MA-A', aFell);
  }
  await captureBeforeProjection((await fetchJson(cdp, 'api/multi/view')).payload);
  // Advance to Year 15 via bounded skip calls (+5, +5), then measure Year 15 budget
  let cur = await currentView(cdp);
  for (const yr of [10, 15]) {
    const sk = await fetchJson(cdp, 'api/multi/year/skip', { fence: fenceOf(cur), targetYear: yr });
    check(sk.status === 200, `MA-1-MIXED skip to Year ${yr}`);
    cur = sk.payload.view;
    await captureBeforeProjection((await fetchJson(cdp, 'api/multi/view')).payload);
  }
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '15'", 'UI synced at Year 15');
  await measureViewBudget(cdp, 'MA-1-MIXED Year 15');

  // Tick 1 draft Fell choice on a LIVING MA-A tree (mark Crop Tree first for Crop Gate) BEFORE opening History drawer so we can prove Escape closes History without clearing it!
  await click(cdp, '[data-pane-button="trees"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'trees'", 'Trees pane');
  const liveTreeIds = cur.areas[0].trees.filter((t) => t.isLiving).map((t) => t.treeId);
  const draftRef = liveTreeIds[Math.min(20, liveTreeIds.length - 1)];
  await evaluate(cdp, `document.querySelector('#tree-rows [data-select="${draftRef}"]').scrollIntoView({ block: 'center' })`);
  await sleep(80);
  await click(cdp, `#tree-rows [data-select="${draftRef}"]`);
  await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]').length > 0", 'competitor checkboxes');
  await click(cdp, '#crop-button');
  await waitFor(cdp, "document.querySelectorAll('#competition-content [data-draft]:not(:disabled)').length > 0 && !document.documentElement.classList.contains('busy')", 'Crop Gate unlocked competitor checkboxes');
  await click(cdp, '#competition-content [data-draft]:not(:disabled)');
  await waitFor(cdp, "document.getElementById('add-button').textContent === 'Add 1 to Fell plan'", '1 draft Fell tick armed');

  // P1-UI-02: Open History drawer -> verify newest-first paging (10 items of 16) -> Load older years -> click Year 0
  await click(cdp, '#history-open');
  await waitFor(cdp, "!document.getElementById('history-drawer').hidden && document.querySelectorAll('#history-year-list [data-history-year]').length === 10",
    'History drawer first page (10 years)');
  const firstPageYears = await evaluate(cdp, "Array.from(document.querySelectorAll('#history-year-list [data-history-year]')).map((b) => Number(b.getAttribute('data-history-year')))");
  check(JSON.stringify(firstPageYears) === JSON.stringify([15, 14, 13, 12, 11, 10, 9, 8, 7, 6]),
    'History drawer first page lists Years 15..6 newest-first (' + firstPageYears.join(',') + ')');

  await click(cdp, '#history-load-older');
  await waitFor(cdp, "document.querySelectorAll('#history-year-list [data-history-year]').length === 16 && document.getElementById('history-load-older').hidden",
    'Load older years to append Years 5..0');
  const allYears = await evaluate(cdp, "Array.from(document.querySelectorAll('#history-year-list [data-history-year]')).map((b) => Number(b.getAttribute('data-history-year')))");
  check(JSON.stringify(allYears) === JSON.stringify([15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]),
    'Load older years appended Years 5..0 cleanly without gaps or duplicates');

  await evaluate(cdp, "document.querySelector('[data-history-year=\"0\"]').scrollIntoView({ block: 'center' })");
  await sleep(80);
  await click(cdp, '[data-history-year="0"]');
  await waitFor(cdp, "document.getElementById('history-detail-pane').textContent.includes('Work Executed — Year 0') && document.getElementById('history-detail-pane').textContent.includes('Observed Outcome — Year 0 → Year 1')",
    'History Year 0 Decision -> Outcome detail rendered');

  const histAudit = await evaluate(cdp, `(() => {
    const pane = document.getElementById('history-detail-pane');
    const drawer = document.getElementById('history-drawer');
    const workSec = pane.querySelector('[data-history-section="work-executed"]');
    const outSec = pane.querySelector('[data-history-section="observed-outcome"]');
    const cmpSec = pane.querySelector('[data-history-section="later-comparison"]');
    const discSec = pane.querySelector('[data-history-section="not-recorded"]');
    const nonCausal = pane.querySelector('[data-non-causal]')?.textContent || '';
    const pills = Array.from(drawer.querySelectorAll('.prov-pill')).map((p) => p.textContent.trim());
    const text = pane.textContent;
    return {
      separated: Boolean(workSec && outSec && workSec !== outSec),
      hasWorkYr0: Boolean(workSec && workSec.textContent.includes('Work Executed — Year 0') && workSec.textContent.includes('Planted juvenile follow-up')),
      hasOutcomeYr1: Boolean(outSec && outSec.textContent.includes('Observed Outcome — Year 0 → Year 1')),
      hasComparison: Boolean(cmpSec && cmpSec.textContent.includes('Later Observed Comparison')),
      hasDisclosures: Boolean(discSec && discSec.textContent.includes('Not recorded')),
      nonCausal,
      pills: [...new Set(pills)],
      hasWeather: /weather/i.test(text),
      hasEconomy: /€|\beuro\b|\brevenue\b|\bprice\b|\bcash\b|\bbudget\b/i.test(text),
    };
  })()`);
  const requiredPills = ['Recorded at the time', 'Current reading', 'Calculated comparison', 'Pieced together from records', 'This session only', 'Not recorded'];
  check(histAudit.separated && histAudit.hasWorkYr0 && histAudit.hasOutcomeYr1 && histAudit.hasComparison && histAudit.hasDisclosures &&
    histAudit.nonCausal === EXACT_NON_CAUSAL && !histAudit.hasWeather && !histAudit.hasEconomy &&
    requiredPills.every((p) => histAudit.pills.includes(p)),
    'History Year 0 detail passes all P1-UI-02 honesty/provenance/timing/zero-economy checks (' + JSON.stringify({ pills: histAudit.pills, weather: histAudit.hasWeather, econ: histAudit.hasEconomy }) + ')');
  await shot(cdp, 'mixed-history-drawer-yr0', 1280, 720);
  await shot(cdp, 'mixed-history-drawer-yr0', 1920, 1080);

  // Escape closes History drawer WITHOUT clearing draft Fell tick!
  await viewport(cdp, 1280, 720);
  await press(cdp, 'Escape');
  await waitFor(cdp, "document.getElementById('history-drawer').hidden", 'History drawer closed by Escape');
  const draftAfterEsc = await evaluate(cdp, `({ btn: document.getElementById('add-button').textContent, active: document.activeElement?.id })`);
  check(draftAfterEsc.btn === 'Add 1 to Fell plan' && draftAfterEsc.active === 'history-open',
    'Escape closed History drawer, focused #history-open, and preserved draft Fell tick (' + JSON.stringify(draftAfterEsc) + ')');

  // P1-UI-03: Open Details -> Structure panel on MA-1-MIXED (M_i > 0, DERIVED, exact disclaimer)
  await click(cdp, '[data-pane-button="details"]');
  await waitFor(cdp, "document.getElementById('structure-content').textContent.includes('Whole woodland')", 'MA-1-MIXED Structure loaded');
  const stMixed = (await fetchJson(cdp, 'api/multi/structure')).payload;
  const stUi = await evaluate(cdp, `(() => {
    const sec = document.getElementById('structure-section').getBoundingClientRect();
    const tbl = document.querySelector('#structure-content table');
    const tr = tbl ? tbl.getBoundingClientRect() : null;
    return {
      disc: document.getElementById('structure-disclaimer').textContent,
      body: document.getElementById('structure-content').textContent,
      tableFits: Boolean(tr) && tr.right <= sec.right + 1 && tr.right <= window.innerWidth + 1,
      tableW: tr ? Math.round(tr.width) : 0, secW: Math.round(sec.width)
    };
  })()`);
  const areaBMi = stMixed.areas.find((a) => a.areaId === 'MA-B').meanMingling;
  const areaAMi = stMixed.areas.find((a) => a.areaId === 'MA-A').meanMingling;
  check(stMixed.meanMingling > 0 && areaAMi >= 0 && areaBMi > areaAMi && areaBMi > 0 && stMixed.provenance === 'DERIVED' &&
    stUi.disc === EXACT_STRUCTURE_DISCLAIMER && stUi.body.includes(stMixed.meanMingling.toFixed(2)) &&
    stUi.body.includes(stMixed.meanDiameterDifferentiation.toFixed(2)) && stUi.tableFits,
    `MA-1-MIXED Structure verified: whole M_i=${stMixed.meanMingling.toFixed(4)} (>0), T_i=${stMixed.meanDiameterDifferentiation.toFixed(4)}, Area A=${areaAMi.toFixed(4)}, Area B=${areaBMi.toFixed(4)}, DERIVED, table fits (${stUi.tableW}<=${stUi.secW}px)`);
  await shot(cdp, 'mixed-structure', 1280, 720);

  // Capture pre-save snapshot of Preview, History index + Year 0 detail, and Structure
  const preView = await currentView(cdp);
  const prePreview = (await fetchJson(cdp, 'api/multi/year/preview-review', { fence: fenceOf(preView) })).payload;
  const preIdx = (await fetchJson(cdp, 'api/multi/history/index?pageSize=50')).payload;
  const preDet0 = (await fetchJson(cdp, 'api/multi/history/year', { fence: fenceOf(preView), year: 0 })).payload;
  if (snapFile) {
    writeFileSync(snapFile, JSON.stringify({
      year: preView.source.ecologicalYear,
      sessionId: preView.sessionId,
      preview: {
        currentYear: prePreview.currentYear, eligible: prePreview.eligible,
        suggestedTargetYear: prePreview.suggestedTargetYear, anchorFellYear: prePreview.anchorFellYear,
        isObservationPeriod: prePreview.isObservationPeriod, stopReason: prePreview.stopReason,
      },
      historyTotal: preIdx.totalRecordedYears,
      historyYears: preIdx.items.map((i) => i.year),
      det0WorkCounts: preDet0.totalWorkCounts,
      det0OutcomeStems: preDet0.annualOutcomeNextYear.areas.map((a) => [a.areaId, a.before.livingCount, a.after.livingCount]),
      structure: {
        meanMingling: stMixed.meanMingling,
        meanDiameterDifferentiation: stMixed.meanDiameterDifferentiation,
        focalLivingTreeCount: stMixed.focalLivingTreeCount,
        areas: stMixed.areas.map((a) => ({ areaId: a.areaId, m: a.meanMingling, t: a.meanDiameterDifferentiation, n: a.focalLivingTreeCount })),
      },
    }, null, 2));
  }

  // Save slot via real Saved games dialog
  await click(cdp, '#saves-open');
  await waitFor(cdp, "document.getElementById('saves-dialog').open && document.querySelectorAll('#saves-rows tr').length > 0", 'Saved games dialog');
  await typeInto(cdp, '#save-slot', slot);
  await click(cdp, '#save-do');
  await waitFor(cdp, "document.getElementById('saves-status').textContent.includes('durably committed')", 'durable save commit', 30000);
  await waitFor(cdp, `document.querySelector('[data-load="${slot}"]')`, 'saved slot list refresh');
  check(await evaluate(cdp, `document.querySelector('[data-load="${slot}"]').closest('tr').querySelector('.num').textContent.trim() === '15'`), `saved MA-1-MIXED Year 15 session to slot '${slot}' durably`);
  await click(cdp, '#saves-close');
  await leaveStartMenu(cdp);

  // Continue MA-1-MIXED year-by-year from Year 16 through Year 30 (G5 horizon, executing work at Years 20 and 30)
  // asserting raw <= 524,288 B, ecology <= 153,600 B, payloadBudgetExceeded=false, >=1 event & >=1 annual record at EVERY year!
  // Also perform the R2-2 cross-tier dead-tree Edge check across MA-1-MIXED Year 16 (Tier 0) -> Year 17 (Tier 1).
  let mixCur = preView;
  let mixMaxRaw = 0, mixMaxEco = 0, mixSweepFail = 0, sawMixTrunc = false;
  let mixPostProjYear = null, mixPostNat = null, mixPostFell = null;
  for (let yr = 16; yr <= 30; yr++) {
    const adv = await fetchJson(cdp, 'api/multi/year/advance', { fence: fenceOf(mixCur), consentToCancelWork: false });
    if (adv.status !== 200) { mixSweepFail++; break; }
    mixCur = adv.payload.view;
    if (yr === 20 || yr === 30) {
      const aLive = mixCur.areas[0].trees.find((t) => t.isLiving)?.treeId;
      if (aLive) {
        let w = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(mixCur), areaId: 'MA-A', treeId: aLive, reason: 'mixed decade fell yr ' + yr });
        w = await fetchJson(cdp, 'api/multi/plan/approve', { fence: fenceOf(w.payload.view) });
        w = await fetchJson(cdp, 'api/multi/plan/execute', { fence: fenceOf(w.payload.view), planId: w.payload.view.approved.planId, executionKey: w.payload.view.approved.executionKey });
        mixCur = w.payload.view;
      }
    }
    const res = await fetchJson(cdp, 'api/multi/view');
    mixMaxRaw = Math.max(mixMaxRaw, res.bytes);
    mixMaxEco = Math.max(mixMaxEco, res.ecoBytes);
    const evC = res.payload.view.events.length;
    const anC = res.payload.view.annualHistory.length;
    if (res.payload.historyTruncated) sawMixTrunc = true;
    if (res.bytes > 524288 || res.ecoBytes > 153600 || res.payload.payloadBudgetExceeded || evC < 1 || anC < 1) mixSweepFail++;
    if (yr === 20 || yr === 24 || yr === 30) {
      log(`BUDGET MA-1-MIXED Year ${yr}: raw=${res.bytes} B (<=524288) ecology=${res.ecoBytes} B (<=153600) ev=${evC} an=${anC} trunc=${res.payload.historyTruncated} proj=${res.payload.projectionCompacted} s4c=${res.payload.stage4Compacted} over=${res.payload.payloadBudgetExceeded}`);
    }
    await captureBeforeProjection(res.payload);
    if (mixPreNat && !mixPostNat && res.payload.projectionCompacted) {
      mixPostProjYear = yr;
      mixPostFell = await inspectTreeFactsInUi(cdp, 'MA-A', aFell);
      mixPostNat = await inspectTreeFactsInUi(cdp, 'MA-A', mixNatDeadId);
      await shot(cdp, 'mixed-dead-tree-projected-yr17', 1280, 720);
    }
  }
  const mixDeadConsistent = Boolean(mixPreNat && mixPostNat && mixPreFell && mixPostFell) &&
    mixPreNat.lifeState === mixPostNat.lifeState &&
    mixPostNat.lifeState.startsWith('BiologicallyDead · ') &&
    !mixPostNat.lifeState.includes('DeadFallen') && !mixPostNat.lifeState.includes('DeadStanding') &&
    mixPreFell.lifeState === 'FelledStump' && mixPostFell.lifeState === 'FelledStump' &&
    !mixPreNat.hasPruningLifts && !mixPostNat.hasPruningLifts &&
    !mixPreFell.hasPruningLifts && !mixPostFell.hasPruningLifts &&
    mixPreNat.deathYear === mixPostNat.deathYear && mixPreNat.cause === mixPostNat.cause &&
    mixPreNat.species === mixPostNat.species && mixPreNat.age === mixPostNat.age &&
    mixPreNat.deadwoodId === mixPostNat.deadwoodId && mixPreFell.recordedReason === mixPostFell.recordedReason;
  check(mixDeadConsistent,
    `R2-2 MA-1-MIXED cross-tier dead-tree inspector identical across Tier 0 (Yr ${mixPreProjYear}) -> Tier 1 (Yr ${mixPostProjYear}): ` +
    `natural ${mixNatDeadId} (${mixPostNat?.lifeState}), stump ${aFell} (${mixPostFell?.lifeState}), Pruning lifts absent in both tiers`);
  const mixIdx30 = (await fetchJson(cdp, 'api/multi/history/index?pageSize=50')).payload;
  const mixDet0At30 = await fetchJson(cdp, 'api/multi/history/year', { fence: fenceOf(mixCur), year: 0 });
  check(mixSweepFail === 0 && mixCur.source.ecologicalYear === 30 && sawMixTrunc &&
    mixIdx30.totalRecordedYears === 31 && mixDet0At30.status === 200 && mixDet0At30.payload.workYear === 0,
    `MA-1-MIXED Year 16..30 per-year budget & tail-retention verified: max_raw=${mixMaxRaw} B <= 524288, max_eco=${mixMaxEco} B <= 153600, historyTruncated=true with >=1 event & >=1 annual record at every year, Year 0 detail intact at Year 30`);

  const errs = errors();
  check(errs.length === 0, 'MA-1-MIXED play/save: zero console error, uncaught exception, CSP violation or 5xx' + (errs.length ? ': ' + JSON.stringify(errs[0]).slice(0, 220) : ''));
}

// ------------------------------------------------------------------------------------------------ command 3: mixed-restart-load
async function runMixedRestartLoad(cdp) {
  const errors = watchConsole(cdp);
  const pre = JSON.parse(readFileSync(snapFile, 'utf8'));
  const fresh = await currentView(cdp);
  check(fresh.source.ecologicalYear === 0 && fresh.sessionId !== pre.sessionId,
    'fresh restarted server starts at Year 0 with a new sessionId');

  // Load slot through Saved games dialog
  await viewport(cdp, 1280, 720);
  await click(cdp, '#saves-open');
  await waitFor(cdp, "document.getElementById('saves-dialog').open && document.querySelector('[data-load=\"" + slot + "\"]')",
    'saved slot listed in restarted server');
  await click(cdp, `[data-load="${slot}"]`);
  await waitFor(cdp, "!document.getElementById('load-confirm').hidden", 'load confirmation');
  await click(cdp, '#load-do');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open && document.getElementById('year-value').textContent.trim() === '" + pre.year + "'",
    'restored Year 15 after Load', 30000);
  await sleep(450);

  const postView = await currentView(cdp);
  const postPreview = (await fetchJson(cdp, 'api/multi/year/preview-review', { fence: fenceOf(postView) })).payload;
  const postIdx = (await fetchJson(cdp, 'api/multi/history/index?pageSize=50')).payload;
  const postDet0 = (await fetchJson(cdp, 'api/multi/history/year', { fence: fenceOf(postView), year: 0 })).payload;
  const postSt = (await fetchJson(cdp, 'api/multi/structure')).payload;

  const previewMatches = postPreview.currentYear === pre.preview.currentYear &&
    postPreview.eligible === pre.preview.eligible &&
    postPreview.suggestedTargetYear === pre.preview.suggestedTargetYear &&
    postPreview.anchorFellYear === pre.preview.anchorFellYear &&
    postPreview.isObservationPeriod === pre.preview.isObservationPeriod &&
    postPreview.stopReason === pre.preview.stopReason;
  check(previewMatches, `Save/Restart/Load: restored Preview matches pre-save exactly (target Yr ${postPreview.suggestedTargetYear}, anchor ${postPreview.anchorFellYear})`);

  const historyMatches = postIdx.totalRecordedYears === pre.historyTotal &&
    JSON.stringify(postIdx.items.map((i) => i.year)) === JSON.stringify(pre.historyYears) &&
    JSON.stringify(postDet0.totalWorkCounts) === JSON.stringify(pre.det0WorkCounts) &&
    JSON.stringify(postDet0.annualOutcomeNextYear.areas.map((a) => [a.areaId, a.before.livingCount, a.after.livingCount])) === JSON.stringify(pre.det0OutcomeStems);
  check(historyMatches, `Save/Restart/Load: restored History index (${postIdx.totalRecordedYears} years) and Year 0 Work/Outcome match pre-save exactly`);

  const structureMatches = Math.abs(postSt.meanMingling - pre.structure.meanMingling) < 1e-12 &&
    Math.abs(postSt.meanDiameterDifferentiation - pre.structure.meanDiameterDifferentiation) < 1e-12 &&
    postSt.focalLivingTreeCount === pre.structure.focalLivingTreeCount &&
    JSON.stringify(postSt.areas.map((a) => ({ areaId: a.areaId, m: a.meanMingling, t: a.meanDiameterDifferentiation, n: a.focalLivingTreeCount }))) === JSON.stringify(pre.structure.areas);
  check(structureMatches, `Save/Restart/Load: restored Structure (M_i=${postSt.meanMingling.toFixed(4)}, T_i=${postSt.meanDiameterDifferentiation.toFixed(4)}, n=${postSt.focalLivingTreeCount}) matches pre-save exactly`);

  // Verify live UI panels render the restored History & Structure cleanly after Load
  await click(cdp, '[data-pane-button="details"]');
  await waitFor(cdp, "document.getElementById('structure-content').textContent.includes('" + postSt.meanMingling.toFixed(2) + "')", 'restored Structure UI');
  await shot(cdp, 'restored-structure', 1280, 720);
  await click(cdp, '#history-open');
  await waitFor(cdp, "!document.getElementById('history-drawer').hidden && document.querySelectorAll('#history-year-list [data-history-year]').length === 10",
    'restored History drawer UI');
  await click(cdp, '#history-load-older');
  await waitFor(cdp, "document.querySelector('[data-history-year=\"0\"]')", 'Year 0 button in restored History drawer');
  await evaluate(cdp, "document.querySelector('[data-history-year=\"0\"]').scrollIntoView({ block: 'center' })");
  await click(cdp, '[data-history-year="0"]');
  await waitFor(cdp, "document.getElementById('history-detail-pane').textContent.includes('Work Executed — Year 0')", 'restored Year 0 detail UI');
  await shot(cdp, 'restored-history', 1280, 720);
  await shot(cdp, 'restored-history', 1920, 1080);

  // F-5: Load over a live session with History drawer AND Structure panel simultaneously open!
  await viewport(cdp, 1280, 720);
  await press(cdp, 'Escape');
  await waitFor(cdp, "document.getElementById('history-drawer').hidden", 'History drawer closed before live-session Skip');
  await clickSkipAndConfirm(cdp, 'live-session Skip');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '19' && !document.getElementById('skip-summary').hidden",
    'live session skipped to Year 19 with skip summary visible', 30000);
  await click(cdp, '[data-pane-button="details"]');
  await waitFor(cdp, "document.getElementById('structure-content').textContent.includes('Whole woodland')", 'Year 19 Structure loaded in Details');
  const yr19Struct = (await fetchJson(cdp, 'api/multi/structure')).payload;
  await click(cdp, '#history-open');
  await waitFor(cdp, "!document.getElementById('history-drawer').hidden && document.getElementById('history-drawer-count').textContent.includes('20 recorded years')",
    'History drawer open at Year 19 (20 recorded years)');
  await click(cdp, '[data-history-year="15"]');
  await waitFor(cdp, "document.getElementById('history-detail-pane').textContent.includes('Work Executed — Year 15')",
    'Year 15 detail selected in open History drawer before live Load');

  // Open Saved games dialog over the open History drawer & Structure panel and load Year 15 slot!
  await evaluate(cdp, "document.getElementById('saves-open').click()");
  await waitFor(cdp, "document.getElementById('saves-dialog').open && document.querySelector('[data-load=\"" + slot + "\"]')",
    'Saved games dialog opened over live session');
  await click(cdp, `[data-load="${slot}"]`);
  await waitFor(cdp, "!document.getElementById('load-confirm').hidden", 'live-load confirmation');
  await click(cdp, '#load-do');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open && document.getElementById('year-value').textContent.trim() === '15'",
    'live Load restored Year 15 while History & Structure open', 30000);
  const restoredOverview = `document.querySelector('#history-detail-pane[data-history-mode="overview"] h3')?.textContent === 'Whole woodland · Year 0 to Year 15' &&
    document.querySelectorAll('#history-detail-pane .tl-chart').length >= 5 &&
    !document.querySelector('#history-detail-pane [data-history-section="year-graph"]')`;
  await waitFor(cdp, "document.getElementById('history-drawer-count').textContent.includes('16 recorded years') && " + restoredOverview,
    'History drawer refreshed to 16 years and cleared stale detail on live Load');
  await waitFor(cdp, "document.getElementById('structure-content').textContent.includes('" + pre.structure.focalLivingTreeCount + "')",
    'Structure refreshed back to Year 15 stand on live Load');
  const liveLoadState = await evaluate(cdp, `({
    drawerOpen: !document.getElementById('history-drawer').hidden,
    drawerCount: document.getElementById('history-drawer-count').textContent,
    detailReset: ${restoredOverview},
    skipSummaryHidden: document.getElementById('skip-summary').hidden,
    structText: document.getElementById('structure-content').textContent,
    skipLabel: document.getElementById('skip-review-label').textContent
  })`);
  check(liveLoadState.drawerOpen && liveLoadState.drawerCount.includes('16 recorded years') && liveLoadState.detailReset &&
    liveLoadState.skipSummaryHidden && liveLoadState.skipLabel === 'Skip to Review · Year 19' &&
    liveLoadState.structText.includes(String(pre.structure.focalLivingTreeCount)) &&
    yr19Struct.focalLivingTreeCount !== pre.structure.focalLivingTreeCount,
    'F-5 Load over live session (History + Structure open): refreshed History (20->16), cleared stale detail & Skip summary, refreshed Structure (' +
    yr19Struct.focalLivingTreeCount + '->' + pre.structure.focalLivingTreeCount + ')');
  await press(cdp, 'Escape');
  await waitFor(cdp, "document.getElementById('history-drawer').hidden", 'Escape closed live-refreshed History drawer');

  const errs = errors();
  check(errs.length === 0, 'Save/Restart/Load: zero console error, uncaught exception, CSP violation or 5xx' + (errs.length ? ': ' + JSON.stringify(errs[0]).slice(0, 220) : ''));
}

mkdirSync(out, { recursive: true });
try {
  if (url) {
    if (command === 'ma1-full') await withPage(runMa1Full);
    else if (command === 'mixed-play-save') await withPage(runMixedPlaySave);
    else if (command === 'mixed-restart-load') await withPage(runMixedRestartLoad);
    else throw new Error('unknown command: ' + command);
  } else {
    const sharedXdg = mkdtempSync(join(tmpdir(), 'ccf-step2-xdg-'));
    snapFile = snapFile || join(out, 'step2-snap.json');
    try {
      if (command === 'all' || command === 'ma1-full') {
        await withFreshServer(async ({ url: multiUrl }) => {
          url = multiUrl;
          await withPage(runMa1Full);
        }, { extraArgs: ['--multi-experiment=ma-1'], env: { XDG_DATA_HOME: sharedXdg }, label: 'step2-ma1' });
      }
      if (command === 'all' || command === 'mixed-play-save') {
        await withFreshServer(async ({ url: multiUrl }) => {
          url = multiUrl;
          await withPage(runMixedPlaySave);
        }, { extraArgs: ['--multi-experiment=ma-1-mixed'], env: { XDG_DATA_HOME: sharedXdg }, label: 'step2-mixed-save' });
      }
      if (command === 'all' || command === 'mixed-restart-load') {
        await withFreshServer(async ({ url: multiUrl }) => {
          url = multiUrl;
          await withPage(runMixedRestartLoad);
        }, { extraArgs: ['--multi-experiment=ma-1-mixed'], env: { XDG_DATA_HOME: sharedXdg }, label: 'step2-mixed-load' });
      }
    } finally {
      try { rmSync(sharedXdg, { recursive: true, force: true }); } catch { /* ignore */ }
    }
  }
} catch (error) {
  failures++;
  log('FAIL driver error: ' + (error?.stack || error));
}
log('RESULT ' + (failures === 0 ? 'PASS' : 'FAIL') + ' (' + passes + ' passed, ' + failures + ' failed)');
process.exit(failures === 0 ? 0 : 1);
