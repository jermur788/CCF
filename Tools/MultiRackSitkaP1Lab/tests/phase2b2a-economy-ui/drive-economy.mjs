// CCF Multi 2D — Phase 2B-2a Economy UI real-browser acceptance driver (Chromium over CDP).
// Exercises the Phase 2B-2a contract + Demo 1 scope boundary at 1920x1080 and 1280x720 with
// PID-scoped Chromium lifecycle, scratch user-data-dir, and strict console/CSP/404/5xx auditing.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { enterDefaultWoodland, revealFor } from '../shared/start-menu.mjs';
import { expectedConflicts, defaultChromiumExecutable, chromiumLaunchArgs, withFreshServer, noOverflowExpr } from '../shared/chromium-boot.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
let tag = opt('tag', 'vp');
let width = Number(opt('width', '1280'));
let height = Number(opt('height', '720'));
const explicitViewport = opt('width') !== null || opt('height') !== null;
const experiment = opt('experiment', 'ma-1-mixed');
let url = opt('url');
const out = opt('out', '.');
mkdirSync(out, { recursive: true });
let vpLabel = `[${width}x${height}]`;
const EDGE = defaultChromiumExecutable();

let failures = 0, passes = 0;
const log = (line) => console.log(line);
function check(ok, title) {
  if (ok) { passes++; log(`PASS ${vpLabel} ${tag}: ${title}`); }
  else { failures++; log(`FAIL ${vpLabel} ${tag}: ${title}`); }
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
  const profile = join(tmpdir(), 'ccf-econ-chromium-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, [
    ...chromiumLaunchArgs(width, height),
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
  if (!target) {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    throw new Error('Chromium did not expose a page target');
  }
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  return { cdp, child, profile };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function setViewport(cdp, w, h) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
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
  throw new Error('timed out waiting for ' + what);
}

async function rectOf(cdp, selector) {
  return evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2,
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height,
    visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }; })()`);
}

async function click(cdp, selector) {
  await revealFor(cdp, selector);
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center', inline: 'nearest' }); })()`);
  await sleep(60);
  const rect = await rectOf(cdp, selector);
  if (!rect || !rect.visible) throw new Error('cannot click ' + selector + ' (not visible)');
  const base = { x: rect.x, y: rect.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await sleep(140);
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
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  }
}

async function expandPendingOrders(cdp) {
  if (await evaluate(cdp, `(() => { const s = document.getElementById('pending-orders-summary'); const d = s?.closest('details'); return Boolean(s && d && !d.open && s.getBoundingClientRect().height > 0); })()`)) {
    await click(cdp, '#pending-orders-summary');
  }
}

async function shot(cdp, name, w = width, h = height) {
  await setViewport(cdp, w, h);
  await sleep(180);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = join(out, `${tag}-${name}-${w}x${h}.png`);
  writeFileSync(file, Buffer.from(data.data, 'base64'));
  log('SHOT ' + file);
}

async function fetchJson(cdp, path, body) {
  const expression = `(async () => { const r = await fetch(${JSON.stringify(path)}, ${body === undefined
    ? `{ method: 'GET', cache: 'no-store', credentials: 'omit' }`
    : `{ method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text();
    let p = null; try { p = JSON.parse(raw); } catch {}
    return { status: r.status, bytes: new TextEncoder().encode(raw).length, payload: p }; })()`;
  return evaluate(cdp, expression);
}

function fenceOf(view) {
  return { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision };
}

async function checkLayout(cdp, label) {
  const geom = await evaluate(cdp, `(() => {
    const noHScroll = ${noOverflowExpr('window.innerWidth')}.ok;
    const isFullscreen = document.getElementById('workspace').classList.contains('fullscreen');
    const histBtns = document.querySelectorAll('#history-open').length;
    const planPane = document.getElementById('pane-plan');
    const planNoHScroll = !planPane || planPane.scrollWidth <= planPane.clientWidth + 2;
    return { noHScroll, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, isFullscreen, histBtns, planNoHScroll };
  })()`);
  check(geom.noHScroll && geom.isFullscreen && geom.histBtns === 1 && geom.planNoHScroll,
    `layout (${label}): zero h-scroll (${geom.scrollW}<=${geom.innerW}), fullscreen=${geom.isFullscreen}, 1 History button, planNoHScroll=${geom.planNoHScroll}`);
}

async function runSuite(cdp) {
  const deliberateRefusal = expectedConflicts({ 'economy/view': 1, 'economy/session': 1, 'economy/quote': 1, 'economy/executor': 2, 'plan/approve': 1 });
  const badNetwork = [];
  const consoleIssues = [];
  const cspViolations = [];
  let initialAssetOkCount = 0;

  const collectEvents = (isInitial = false) => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') consoleIssues.push(e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(e.params.type)) consoleIssues.push(JSON.stringify(e.params.args));
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) cspViolations.push(txt);
        else if (!deliberateRefusal(e)) consoleIssues.push(txt);
      }
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        if (st >= 400 && !deliberateRefusal(e)) badNetwork.push(`${st} ${e.params.response.url.split('/api/').pop()}`);
        else if (isInitial && st === 200) initialAssetOkCount++;
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) {
        badNetwork.push(`LOAD_FAIL ${e.params.errorText || 'unknown'}`);
      }
    }
    cdp.events.length = 0;
  };

  // Capture initial page-load network/console events recorded since BEFORE Page.navigate
  collectEvents(true);
  check(initialAssetOkCount >= 16 && badNetwork.length === 0 && consoleIssues.length === 0 && cspViolations.length === 0,
    `Initial page load captured before navigation (${initialAssetOkCount} HTTP 200 assets/modules, console=${consoleIssues.length}, csp=${cspViolations.length}, net=${badNetwork.length})`);

  // ---- 1. Demo 1 scope boundary + Money Off default: economy omitted, History drawer FinancialLedger: NOT RECORDED ----
  await setViewport(cdp, width, height);
  await checkLayout(cdp, 'Money Off');

  const demo1Boundary = await evaluate(cdp, `(() => {
    const hidden = (sel) => { const e = document.querySelector(sel); return !e || getComputedStyle(e).display === 'none'; };
    return {
      scope: document.body.getAttribute('data-scope'),
      toggleHidden: hidden('#economy-toggle'),
      stripHidden: hidden('#economy-strip'),
      statusCashHidden: hidden('#status-cash'),
      quoteDetailsHidden: hidden('#plan-quote-details'),
    };
  })()`);
  check(demo1Boundary.scope === 'demo1' && demo1Boundary.toggleHidden && demo1Boundary.stripHidden &&
    demo1Boundary.statusCashHidden && demo1Boundary.quoteDetailsHidden,
    `Demo 1 scope boundary explicitly hides Money chrome (${JSON.stringify(demo1Boundary)})`);

  const offState = await evaluate(cdp, `({
    toggleLabel: document.getElementById('economy-toggle-label').textContent.trim(),
    togglePressed: document.getElementById('economy-toggle').getAttribute('aria-pressed'),
    stripHidden: document.getElementById('economy-strip').hidden,
    quoteHidden: document.getElementById('economy-quote-panel').hidden,
  })`);
  check(offState.toggleLabel === 'Money: Off' && offState.togglePressed === 'false' && offState.stripHidden && offState.quoteHidden,
    `Money defaults to Off (strip & quote hidden: ${JSON.stringify(offState)})`);

  const offViewRes = await fetchJson(cdp, 'api/multi/view');
  check(offViewRes.status === 200 && offViewRes.payload?.economyEnabled === false && !('economy' in offViewRes.payload),
    'GET api/multi/view emits explicit economyEnabled=false and omits "economy" when Money is Off');

  const offEconViewRes = await fetchJson(cdp, 'api/multi/economy/view');
  check(offEconViewRes.status === 409 && offEconViewRes.payload?.refusal?.code === 'EconomyModelRequired',
    'GET api/multi/economy/view refuses with 409 EconomyModelRequired when Money is Off');

  // Advance 1 Year while Off so Year 0 is recorded, then verify History drawer shows FinancialLedger: NOT RECORDED + zero currency text
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '1'", 'Advance to Year 1 while Off');
  await click(cdp, '#history-open');
  await waitFor(cdp, "document.querySelector('[data-history-year=\"0\"]') !== null", 'Year 0 in History index (Off)');
  await click(cdp, '[data-history-year="0"]');
  await waitFor(cdp, "document.querySelector('#history-detail-pane [data-history-section=\"not-recorded\"] h3')?.textContent === 'What History does not record'",
    'Year 0 detail loaded while Off');
  // Demo 1 filters the FinancialLedger disclosure, but the history endpoint still records its provenance.
  const historyView = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const yearZero = await fetchJson(cdp, 'api/multi/history/year', { fence: fenceOf(historyView), year: 0 });
  const disclosure = yearZero.payload.notRecordedDisclosures.find(d => d.fieldKey === 'FinancialLedger');
  const offHist = await evaluate(cdp, `(() => {
    const pane = document.getElementById('history-detail-pane');
    return { ledger: Boolean(pane.querySelector('[data-history-section="financial-ledger"]')),
      finance: /Financial records|€/.test(pane.textContent),
      otherDisclosures: pane.querySelectorAll('[data-history-section="not-recorded"] li .prov-not-recorded').length };
  })()`);
  check(yearZero.status === 200 && disclosure && !offHist.ledger && !offHist.finance && offHist.otherDisclosures > 0,
    `Money Off keeps the server FinancialLedger disclosure and hides finance in Demo 1 History (${JSON.stringify({ disclosure, offHist })})`);
  await click(cdp, '#history-close');
  await waitFor(cdp, "document.getElementById('history-drawer').hidden", 'History drawer closed');

  // ---- 2. Launch-time Money On toggle with dirty-progress confirmation (Year 1 -> fresh Year 0 via supported API) ----
  const dirtyView = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const dirtyFence = fenceOf(dirtyView);
  const unconfirmedToggle = await fetchJson(cdp, 'api/multi/economy/session', {
    fence: dirtyFence, enabled: true, confirmReset: false,
  });
  check(unconfirmedToggle.status === 409 && unconfirmedToggle.payload?.refusal?.code === 'EconomyResetConfirmationRequired',
    'Server refuses dirty Money toggle without confirmReset=true (409 EconomyResetConfirmationRequired)');

  // Confirm Money On swap via supported API (UI toggle is gated by Demo 1 scope) and sync UI via Re-read
  const confirmedToggle = await fetchJson(cdp, 'api/multi/economy/session', {
    fence: dirtyFence, enabled: true, confirmReset: true,
  });
  check(confirmedToggle.status === 200 && confirmedToggle.payload?.economyEnabled === true &&
    confirmedToggle.payload?.view?.source?.ecologicalYear === 0,
    'Confirmed Money On session swap resets cleanly to Year 0 with economyEnabled=true');
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('economy-toggle-label').textContent.trim() === 'Money: On' && document.getElementById('year-value').textContent.trim() === '0'",
    'Fresh Year-0 session synced in UI with Money On');
  await sleep(200);

  // Stale fence from prior Off session must be refused
  const staleCheck = await fetchJson(cdp, 'api/multi/economy/quote', { fence: dirtyFence });
  check(staleCheck.status === 409 && staleCheck.payload?.refusal?.code === 'PlayerSessionMismatch',
    'Stale pre-toggle fence is refused with 409 PlayerSessionMismatch after Money On swap');

  await checkLayout(cdp, 'Money On Year 0');
  const onStrip = await evaluate(cdp, `({
    cash: document.getElementById('economy-cash').textContent.trim(),
    hours: document.getElementById('economy-hours').textContent.trim(),
    stage: document.getElementById('economy-stage').textContent.trim(),
  })`);
  check(onStrip.cash === '€12,000.00' && onStrip.hours === '40 / 40 hrs' && /€21(\.00)?\/t/.test(onStrip.stage),
    `Economy strip bindings hold server Cash & Landowner hours (${JSON.stringify(onStrip)})`);

  // Saved games dialog surfaces Save v3 deferral cleanly on built-in experiment (zero 500s)
  await click(cdp, '#saves-open');
  await waitFor(cdp, "document.getElementById('saves-dialog').open && document.querySelector('#saves-rows .save-empty')", 'Saved games empty list');
  // The dialog presents the server message. The machine-readable code stays in the slot-list response.
  const slots = await fetchJson(cdp, 'api/multi/saves');
  const warning = await evaluate(cdp, "document.querySelector('#saves-status.warn')?.textContent");
  check(slots.status === 200 && slots.payload?.refusal?.code === 'SaveEconomyRequiresV3' &&
    warning === slots.payload.refusal.message && warning?.includes('Save v3'),
    `Built-in Money On slot list returns SaveEconomyRequiresV3 and the dialog shows its message (${JSON.stringify({ refusal: slots.payload?.refusal, warning })})`);
  await click(cdp, '#save-slot');
  await cdp.send('Input.insertText', { text: 'built-in-money' });
  const saveDlg = await evaluate(cdp, `({
    message: document.querySelector('#saves-rows .save-empty').textContent,
    name: document.getElementById('save-slot').value,
    saveDisabled: document.getElementById('save-do').disabled,
  })`);
  check(saveDlg.name === 'built-in-money' && saveDlg.message.includes('Built-in stands cannot save while Money is On') &&
    saveDlg.message.includes('Forest Maker woodland for Save v3') && saveDlg.saveDisabled,
    `Built-in session refuses a valid slot and explains Save v3 eligibility (${JSON.stringify(saveDlg)})`);
  await click(cdp, '#saves-close');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open", 'Saved games dialog closed');
  await leaveStartMenu(cdp);

  // ---- 3. Queue Fell + non-harvest orders, verify quote, €2,500 floor, Contractor-only Fell, Landowner toggle ----
  const v0Res = await fetchJson(cdp, 'api/multi/view');
  const v0 = v0Res.payload.view;
  check(v0Res.payload?.economyEnabled === true && v0.source.areaModelVersion.includes('+economy-v1'),
    `Server emits economyEnabled=true and AreaModelVersion carries +economy-v1 (${v0.source.areaModelVersion})`);

  // Queue 1 living tree in MA-A for Fell + 1 ClearUndergrowth cell (and on ma-1-mixed, a Plant + Shelter!)
  const livingA = v0.areas[0].trees.filter((t) => t.isLiving);
  let curV = (await fetchJson(cdp, 'api/multi/pending/add', {
    fence: fenceOf(v0), areaId: 'MA-A', treeId: livingA[0].treeId, reason: 'Phase 2B-2a economy UI test fell',
  })).payload.view;

  // Test server refusal for Fell -> Landowner (EconomyFellContractorOnly)
  const fellLandowner = await fetchJson(cdp, 'api/multi/economy/executor', {
    fence: fenceOf(curV), kind: 'Fell', areaId: 'MA-A', targetKey: livingA[0].treeId, executor: 'Landowner',
  });
  check(fellLandowner.status === 409 && fellLandowner.payload?.refusal?.code === 'EconomyFellContractorOnly',
    'Server refuses assigning Fell to Landowner with 409 EconomyFellContractorOnly');

  // Queue one ClearUndergrowth cell in MA-A (12 min = 0.2 hrs)
  const cell0 = v0Res.payload.stage4.areas[0].ground[0];
  curV = (await fetchJson(cdp, 'api/multi/clear/add', {
    fence: fenceOf(curV), areaId: 'MA-A', column: cell0.column, row: cell0.row,
  })).payload.view;

  // On ma-1-mixed, also queue an Oak Plant + Shelter to verify on-demand materials (€5.50 + €5.00 = €10.50)
  let plantedOrder = false;
  if (experiment === 'ma-1-mixed') {
    const extB = curV.areas[1].extent;
    const liveAll = curV.areas.flatMap((a) => a.trees.filter((t) => t.isLiving));
    for (const c of v0Res.payload.stage4.areas[1].ground) {
      const x = extB.minXM + c.centreU;
      const z = extB.minZM + extB.sideM - c.centreV;
      if (liveAll.every((t) => (t.xm - x) ** 2 + (t.zm - z) ** 2 >= 2.0)) {
        const pr = await fetchJson(cdp, 'api/multi/plant/add', {
          fence: fenceOf(curV), areaId: 'MA-B', speciesId: 'sessile-oak', xM: x, zM: z,
        });
        if (pr.status === 200) {
          curV = pr.payload.view;
          const sr = await fetchJson(cdp, 'api/multi/shelter/add', {
            fence: fenceOf(curV), areaId: 'MA-B', xM: x, zM: z,
          });
          if (sr.status === 200) curV = sr.payload.view;
          plantedOrder = true;
          break;
        }
      }
    }
  }
  void plantedOrder;

  // Re-read in the page and open the Work Plan tab + expand collapsed pending orders
  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('economy-quote-body').textContent.includes('Contractor harvest fee')",
    'Work Plan quote populated');
  await click(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'plan'", 'Work Plan tab active');
  await expandPendingOrders(cdp);

  // Verify quote data, €2,500 floor highlight, Contractor-only Fell badge + tooltip, calm disclaimer, no clearfell/override
  const quoteAudit = await evaluate(cdp, `(() => {
    const panel = document.getElementById('economy-quote-panel');
    const txt = panel.textContent;
    const floorEl = panel.querySelector('[data-floor-applied="true"]');
    const fellLock = document.querySelector('#pending-areas .exec-locked');
    const disc = document.getElementById('economy-disclaimer').textContent;
    const hasClearfellOrOverride = /clearfell|stage override/i.test(txt);
    const approveDisabled = document.getElementById('approve').disabled;
    return {
      hasFloorHighlight: Boolean(floorEl && floorEl.textContent.includes('€2,500')),
      hasFellLock: Boolean(fellLock && fellLock.textContent.trim() === 'Contractor' && fellLock.getAttribute('aria-label') === 'Contractor only' && (fellLock.getAttribute('title') || '').includes('contractor-only')),
      hasDisclaimer: disc.includes('Calibrated teaching estimates') && disc.includes('net a loss') && disc.includes('No automatic grants'),
      hasMaterials: txt.includes('Materials & saplings'),
      hasTimberIncome: txt.includes('Expected timber income'),
      hasClearfellOrOverride,
      approveDisabled,
    };
  })()`);
  check(quoteAudit.hasFloorHighlight && quoteAudit.hasFellLock && quoteAudit.hasDisclaimer &&
    quoteAudit.hasMaterials && quoteAudit.hasTimberIncome && !quoteAudit.hasClearfellOrOverride && !quoteAudit.approveDisabled,
    `Quote verified (€2,500 floor, contractor-only Fell tooltip, disclaimer, no clearfell: ${JSON.stringify(quoteAudit)})`);

  // Assign ClearUndergrowth to Landowner via real UI button click!
  const clearTarget = `${cell0.column},${cell0.row}`;
  const landownerBtnSel = `[data-executor-kind="ClearUndergrowth"][data-executor-target="${clearTarget}"][data-executor-value="Landowner"]`;
  await click(cdp, landownerBtnSel);
  await waitFor(cdp, `document.querySelector('${landownerBtnSel}')?.getAttribute('aria-pressed') === 'true' && document.getElementById('economy-quote-body').textContent.includes('12 min')`,
    'ClearUndergrowth assigned to Landowner (12 min)');
  await shot(cdp, 'work-plan-orders-executors');
  await evaluate(cdp, "document.getElementById('pane-plan').scrollTop = 0");
  await sleep(100);
  await shot(cdp, 'work-plan-quote-pending');

  // For ma1-check we stop after verifying layout at 1920x1080 too
  if (tag === 'ma1-check') {
    await setViewport(cdp, 1920, 1080);
    await checkLayout(cdp, 'MA-1 Money On 1920x1080');
    await setViewport(cdp, 1280, 720);
    await checkLayout(cdp, 'MA-1 Money On 1280x720');
    collectEvents();
    check(consoleIssues.length === 0 && cspViolations.length === 0 && badNetwork.length === 0,
      `Zero console/CSP/404/5xx issues (console=${consoleIssues.length}, csp=${cspViolations.length}, net=${badNetwork.length})`);
    return;
  }

  // ---- 4. Approve -> verify frozen quote + executor locked -> Execute -> verify atomic settlement + hours deduction + replay ----
  await click(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('approved-box').hidden && document.getElementById('economy-quote-badge').textContent.includes('Frozen')",
    'Work Plan approved with frozen quote');

  const approvedView = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const approvedFence = fenceOf(approvedView);
  const approvedPlanId = approvedView.approved.planId;
  const approvedExecKey = approvedView.approved.executionKey;

  // Editing executor while approved must be refused (WorkPlanAlreadyApproved)
  const editWhileApproved = await fetchJson(cdp, 'api/multi/economy/executor', {
    fence: approvedFence, kind: 'ClearUndergrowth', areaId: 'MA-A', targetKey: clearTarget, executor: 'Contractor',
  });
  check(editWhileApproved.status === 409 && editWhileApproved.payload?.refusal?.code === 'WorkPlanAlreadyApproved',
    'Executor edit while approved refused with 409 WorkPlanAlreadyApproved');

  check(await evaluate(cdp, "document.getElementById('economy-quote-badge').textContent.includes('Frozen') && document.getElementById('economy-quote-body').textContent.trim() !== ''"),
    'Frozen Work Plan quote bound before Execute');
  await click(cdp, '#execute');
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, "document.getElementById('approved-box').hidden && document.getElementById('receipt').textContent.includes('Financial settlement')",
    'Execute committed with atomic financial settlement');
  await sleep(180);

  const afterExec = await evaluate(cdp, `({
    cash: document.getElementById('economy-cash').textContent.trim(),
    hours: document.getElementById('economy-hours').textContent.trim(),
    stage: document.getElementById('economy-stage').textContent.trim(),
    receipt: document.getElementById('receipt').textContent,
  })`);
  check(afterExec.cash !== '€12,000.00' && afterExec.hours === '39.8 / 40 hrs' && afterExec.stage.includes('Second thinning'),
    `Atomic settlement updated Cash (${afterExec.cash}), deducted Landowner hours (${afterExec.hours}), and advanced thinning stage (${afterExec.stage})`);
  await shot(cdp, 'after-execute-settlement');

  // Replay exact Execute request -> must return stored receipt with ZERO double charge!
  const beforeReplay = (await fetchJson(cdp, 'api/multi/economy/view')).payload.economy;
  const replayRes = await fetchJson(cdp, 'api/multi/plan/execute', {
    fence: approvedFence, planId: approvedPlanId, executionKey: approvedExecKey,
  });
  const afterReplay = (await fetchJson(cdp, 'api/multi/economy/view')).payload.economy;
  check(replayRes.status === 200 && replayRes.payload?.execution?.replayed === true &&
    afterReplay.cashBalanceCents === beforeReplay.cashBalanceCents &&
    afterReplay.remainingLandownerMinutes === beforeReplay.remainingLandownerMinutes,
    `Execute replay returned stored receipt with zero double charge (cash=${afterReplay.cashBalanceDisplay}, hours=${afterReplay.landownerHoursDisplay})`);

  // ---- 5. Advance 1 Year -> verify 40 / 40 hrs reset + History drawer Financial Ledger rows ----
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '1' && document.getElementById('economy-hours').textContent.trim() === '40 / 40 hrs'",
    'Advance 1 Year reset Landowner hours to 40 / 40 hrs');
  const afterAdv = await evaluate(cdp, `({
    year: document.getElementById('year-value').textContent.trim(),
    hours: document.getElementById('economy-hours').textContent.trim(),
  })`);
  const afterAdvEcon = (await fetchJson(cdp, 'api/multi/economy/view')).payload?.economy;
  check(afterAdv.year === '1' && afterAdv.hours === '40 / 40 hrs' &&
    afterAdvEcon?.remainingLandownerMinutes === afterAdvEcon?.annualLandownerAllowanceMinutes &&
    afterAdvEcon?.usedLandownerMinutesThisYear === 0,
    `Advance 1 Year reset Landowner allowance back to 40 / 40 hrs (ui=${afterAdv.hours}, server=${afterAdvEcon?.remainingLandownerMinutes}/${afterAdvEcon?.annualLandownerAllowanceMinutes} min)`);

  // Open single History drawer -> Year 0 -> verify Financial Ledger card + rows
  await click(cdp, '#history-open');
  await waitFor(cdp, "document.querySelector('[data-history-year=\"0\"]') !== null", 'Year 0 in History drawer (On)');
  await click(cdp, '[data-history-year="0"]');
  await waitFor(cdp, "document.querySelector('[data-history-section=\"financial-ledger\"]') !== null",
    'Financial Ledger section rendered inside existing History drawer');
  const onHistAudit = await evaluate(cdp, `(() => {
    const fin = document.querySelector('[data-history-section="financial-ledger"]');
    const txt = fin ? fin.textContent : '';
    const rows = fin ? fin.querySelectorAll('tbody tr').length : 0;
    return {
      hasTitle: txt.includes('Financial Ledger — Year 0'),
      hasRecordedPill: fin?.querySelector('.history-pills .prov-pill')?.textContent === 'Recorded at the time',
      hasFloorEntry: txt.includes('Minimum job floor'),
      hasCashDelta: txt.includes('€'),
      rowCount: rows,
    };
  })()`);
  check(onHistAudit.hasTitle && onHistAudit.hasRecordedPill && onHistAudit.hasFloorEntry && onHistAudit.hasCashDelta && onHistAudit.rowCount >= 2,
    `History drawer shows recorded Financial Ledger rows while Money is On (${JSON.stringify(onHistAudit)})`);
  await evaluate(cdp, "document.querySelector('[data-history-section=\"financial-ledger\"]')?.scrollIntoView({ block: 'start' })");
  await sleep(100);
  await shot(cdp, 'history-drawer-money-on');
  await click(cdp, '#history-close');
  await waitFor(cdp, "document.getElementById('history-drawer').hidden", 'History drawer closed (On)');

  // ---- 6. Upfront-cash block (drain cash below €2,500 via separate small 1-tree felling plans) ----
  let drainRes = await fetchJson(cdp, 'api/multi/view');
  let drainV = drainRes.payload.view;
  let drainEcon = drainRes.payload.economy;
  let drainIdx = 1;
  while (drainEcon.cashBalanceCents >= 250000 && drainIdx < 12) {
    const liveTrees = drainV.areas[0].trees.filter((t) => t.isLiving);
    const pick = liveTrees[drainIdx % liveTrees.length];
    drainIdx++;
    const addR = await fetchJson(cdp, 'api/multi/pending/add', {
      fence: fenceOf(drainV), areaId: 'MA-A', treeId: pick.treeId, reason: 'drain floor plan ' + drainIdx,
    });
    if (addR.status !== 200) continue;
    drainV = addR.payload.view;
    const appR = await fetchJson(cdp, 'api/multi/plan/approve', { fence: fenceOf(drainV) });
    if (appR.status !== 200) break;
    drainV = appR.payload.view;
    const exR = await fetchJson(cdp, 'api/multi/plan/execute', {
      fence: fenceOf(drainV), planId: drainV.approved.planId, executionKey: drainV.approved.executionKey,
    });
    if (exR.status !== 200) break;
    drainV = exR.payload.view;
    drainEcon = exR.payload.economy;
  }
  check(drainEcon.cashBalanceCents < 250000 && drainEcon.cashBalanceCents >= 0,
    `Cash reduced below €2,500 floor without ever going negative (${drainEcon.cashBalanceDisplay})`);

  // Queue another Fell tree -> upfront cash €2,500 > available -> UI blocks Approve + plain-English explanation + server 409 EconomyInsufficientCash
  const blockedTree = drainV.areas[0].trees.find((t) => t.isLiving);
  const blockedAdd = await fetchJson(cdp, 'api/multi/pending/add', {
    fence: fenceOf(drainV), areaId: 'MA-A', treeId: blockedTree.treeId, reason: 'upfront cash block probe',
  });
  drainV = blockedAdd.payload.view;

  // Server must refuse Approve with 409 EconomyInsufficientCash
  const blockedApprove = await fetchJson(cdp, 'api/multi/plan/approve', { fence: fenceOf(drainV) });
  check(blockedApprove.status === 409 && blockedApprove.payload?.refusal?.code === 'EconomyInsufficientCash',
    'Server refuses Approve with 409 EconomyInsufficientCash when upfront cash < required');

  // Re-read in UI and verify Approve is disabled + plain-English explanation bound in verdict
  await rereadAndClose(cdp);
  await click(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, "document.getElementById('economy-verdict').textContent.includes('Insufficient upfront cash')",
    'Upfront-cash block verdict populated in Work Plan');
  const blockUi = await evaluate(cdp, `({
    approveDisabled: document.getElementById('approve').disabled,
    verdictClass: document.getElementById('economy-verdict').className,
    verdictText: document.getElementById('economy-verdict').textContent,
  })`);
  check(blockUi.approveDisabled && blockUi.verdictClass.includes('econ-verdict-blocked') &&
    blockUi.verdictText.includes('cannot pre-pay') && blockUi.verdictText.includes('no borrowing'),
    `UI blocks Approve with plain-English upfront-cash explanation (${blockUi.verdictText})`);
  await evaluate(cdp, "document.getElementById('pane-plan').scrollTop = 0");
  await sleep(100);
  await shot(cdp, 'upfront-cash-blocked');
  await checkLayout(cdp, 'Money On Blocked Quote');

  // ---- 7. Console, CSP, 404, 5xx audit ----
  collectEvents();
  check(consoleIssues.length === 0 && cspViolations.length === 0 && badNetwork.length === 0,
    `Zero console errors, CSP violations, 404s, or 5xx responses (console=${consoleIssues.length}, csp=${cspViolations.length}, net=${badNetwork.length})`);
}

async function runForUrl(targetUrl) {
  url = targetUrl;
  const { cdp, child, profile } = await launch();
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await seedTutorialOpeningNone(cdp);
    await setViewport(cdp, width, height);
    await cdp.send('Page.navigate', { url });
    await dismissIntroOpening(cdp);
    await assertTutorialOpeningClosed(cdp, 'economy first load');
    await enterDefaultWoodland(cdp);
    await waitFor(cdp, "document.getElementById('year-value') && document.getElementById('year-value').textContent.trim() !== '–'",
      'the /multi page to render', 30000);
    await sleep(300);
    await runSuite(cdp);
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

async function main() {
  if (url) {
    await runForUrl(url);
  } else {
    const viewports = explicitViewport ? [[width, height]] : [[1920, 1080], [1280, 720]];
    for (const [w, h] of viewports) {
      width = w; height = h;
      vpLabel = `[${w}x${h}]`;
      tag = `${w}x${h}`;
      await withFreshServer(async ({ url: multiUrl }) => {
        await runForUrl(multiUrl);
      }, { extraArgs: ['--multi-experiment=' + experiment], label: `econ-${w}x${h}` });
    }
  }
  log(`SUMMARY ${vpLabel} ${tag}: ${passes} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('FATAL', err);
  process.exit(1);
});
