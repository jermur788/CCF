// CCF Multi 2D — Playable Milestone 10 Part 1 (guided tutorial) real-browser acceptance driver (Microsoft Edge over CDP).
// Groups (plan §6.1): 1 opening/controls/starter, 2 ruler/ring/numbers, 3 Chapter 1 loop + layout, 4 wording.
// Test code may compute oracles (spec R17); the product UI may not. The CDP harness is adapted from
// tests/map-first-lenses-ui/drive-map-first-lenses.mjs.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const tag = opt('tag', 'vp');
const mode = opt('mode', 'group1');
const width = Number(opt('width', '1280'));
const height = Number(opt('height', '720'));
const url = opt('url');
const out = opt('out', '.');
const vpLabel = `[${width}x${height}]`;
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

let failures = 0, passes = 0;
const log = (line) => console.log(line);
function check(ok, title, detail) {
  if (ok) { passes++; log(`PASS ${vpLabel} ${tag}/${mode}: ${title}`); }
  else { failures++; log(`FAIL ${vpLabel} ${tag}/${mode}: ${title}` + (detail !== undefined ? ' | ' + JSON.stringify(detail).slice(0, 600) : '')); }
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
  const profile = join(tmpdir(), 'ccf-tut1-edge-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${height}`,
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
    throw new Error('Edge did not expose a page target');
  }
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  return { cdp, child, profile };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function setViewport(cdp, w, h) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await sleep(180);
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error('page error: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
  return result.result.value;
}

async function waitFor(cdp, expression, what, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(cdp, 'Boolean(' + expression + ')').catch(() => false)) return true;
    await sleep(100);
  }
  const diag = await evaluate(cdp, `(() => ({
    busy: document.documentElement.classList.contains('busy'),
    pane: document.getElementById('side')?.getAttribute('data-pane'),
    alert: document.getElementById('alert')?.textContent?.slice(0, 220) || '',
    verdict: document.getElementById('economy-verdict')?.textContent?.slice(0, 180) || '',
    approveDisabled: document.getElementById('approve')?.disabled,
    approveHidden: document.getElementById('approve')?.hidden,
    approvedHidden: document.getElementById('approved-box')?.hidden,
    quoteBadge: document.getElementById('economy-quote-badge')?.textContent || '',
    explainOpen: !document.getElementById('explain-popover')?.hidden,
  }))()`).catch(() => null);
  throw new Error('timed out waiting for ' + what + ' | diag=' + JSON.stringify(diag));
}

async function rectOf(cdp, selector) {
  return evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2,
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height,
    visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }; })()`);
}

async function moveMouse(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' });
  await sleep(120);
}

async function click(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'page idle before clicking ' + selector, 10000);
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center', inline: 'nearest' }); })()`);
  await sleep(80);
  const rect = await rectOf(cdp, selector);
  if (!rect || !rect.visible) throw new Error('cannot click ' + selector + ' (not visible)');
  const base = { x: rect.x, y: rect.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await sleep(150);
}

async function pressKey(cdp, key) {
  const vkMap = { Escape: 27, Enter: 13, '[': 219, ']': 221, '?': 191 };
  const vk = vkMap[key] || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
  const modifiers = key === '?' ? 8 : 0; // Shift for '?'
  const params = {
    key,
    code: key === 'Enter' ? 'Enter' : (key === 'Escape' ? 'Escape' : undefined),
    text: key === 'Enter' ? '\r' : (key.length === 1 ? key : undefined),
    windowsVirtualKeyCode: vk,
    nativeVirtualKeyCode: vk,
    modifiers,
  };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
  await sleep(160);
}

async function typeInto(cdp, selector, text) {
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.focus(); e.value = ${JSON.stringify(text)}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(80);
}

async function shot(cdp, name) {
  await sleep(140);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = join(out, `${tag}-${mode}-${name}-${width}x${height}.png`);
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

// Deliberate 400/409 refusals are expected protocol answers, not page errors.
const deliberateRefusal = (entry) => entry.source === 'network' && /status of (400|409)/.test(entry.text || '');

function makeAuditor(cdp) {
  const badNetwork = [];
  const consoleIssues = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') consoleIssues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') consoleIssues.push(JSON.stringify(e.params.args));
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !deliberateRefusal(e.params.entry)) consoleIssues.push(e.params.entry.text || '');
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        if (st === 404 || st >= 500) badNetwork.push(`${st} ${e.params.response?.url}`);
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) badNetwork.push(`LOAD_FAIL ${e.params.errorText || 'unknown'}`);
    }
    cdp.events.length = 0;
  };
  return { collect, badNetwork, consoleIssues };
}

const S = (selector) => JSON.stringify(selector);
const textOf = (cdp, selector) => evaluate(cdp, `(document.querySelector(${S(selector)})?.textContent || '').trim()`);
const paneOf = (cdp) => evaluate(cdp, `document.getElementById('side').getAttribute('data-pane')`);
const progressOf = (cdp) => evaluate(cdp, `(() => { try { return JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); } catch { return 'ERR'; } })()`);

async function openPage(cdp) {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Log.enable');
  await setViewport(cdp, width, height);
  await cdp.send('Page.navigate', { url });
  await waitFor(cdp, PAGE_READY, 'first view');
}

// A fresh server starts blank (no woodland until the player chooses one) and every load opens the painted introduction,
// so "ready" is the introduction or the Starting Menu being up, not a Year reading.
const PAGE_READY = `document.readyState === 'complete' && document.getElementById('start-menu') &&
  (document.getElementById('intro-screen').open || !document.getElementById('start-menu').hidden ||
   (document.getElementById('year-value') && document.getElementById('year-value').textContent !== '–'))`;

async function reload(cdp) {
  await cdp.send('Page.navigate', { url });
  await sleep(300);
  await waitFor(cdp, PAGE_READY, 'view after reload');
  await sleep(250);
}

// ---- smoke (T-06) ----------------------------------------------------------------------------------------------------
async function groupSmoke(cdp, audit) {
  // UI Redesign Slice 2: the Starting Menu (after the painted introduction) replaced the three-choice opening dialog.
  await openStartMenu(cdp);
  const labels = await menuChoices(cdp);
  check(JSON.stringify(labels) === JSON.stringify(MENU_CHOICES), 'Starting Menu shows the guided tutorial and four tiles', labels);
  await click(cdp, '#start-controls');
  await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  check(true, 'Just Show Me the Controls closes the Starting Menu');
  await click(cdp, '#learn-open');
  check((await paneOf(cdp)) === 'learn', 'Learn tab opens the Learn pane');
  const lessons = await evaluate(cdp, `[...document.querySelectorAll('[data-tutorial-lesson]')].map((li) => li.getAttribute('data-tutorial-lesson') + ':' + li.getAttribute('data-availability'))`);
  check(lessons.length === 5, 'Curriculum Menu lists five lessons', lessons);
  await shot(cdp, 'smoke-learn');
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0, 'no console errors or failed requests', [audit.consoleIssues, audit.badNetwork]);
}

const viewOf = (cdp) => fetchJson(cdp, 'api/multi/view').then((r) => r.payload);

async function waitIdle(cdp) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy') && !document.getElementById('woodland-dialog').open", 'page idle', 30000);
}

// Guide me: starter woodland created through the real dialog path (T-07/T-08 check).
async function groupGuidedSmoke(cdp, audit) {
  await openStartMenu(cdp);
  await click(cdp, '#start-guided');
  await waitFor(cdp, `(() => { const v = window.__ccfLastView; return true; })() && document.getElementById('year-value').textContent === '0'`, 'year 0');
  await waitFor(cdp, `document.getElementById('page-title').textContent !== '' && !document.getElementById('woodland-dialog').open`, 'dialog closed', 30000);
  const p = await viewOf(cdp);
  const v = p.view;
  check(v.woodlandSummary && v.woodlandSummary.livingCount === 288, 'starter has 288 living trees', v.woodlandSummary);
  check(v.areas.length === 2 && v.areas.every((a) => a.stand.livingCount === 144), 'two racks of 144', v.areas.map((a) => a.stand.livingCount));
  check(p.economyEnabled === true && v.source.ecologicalYear === 0, 'Money On, Year 0', [p.economyEnabled, v.source.ecologicalYear]);
  check(JSON.stringify(v.areas.map((a) => a.displayLabel)) === '["Rack 1","Rack 2"]', 'racks labelled Rack 1 / Rack 2', v.areas.map((a) => a.displayLabel));
  log('RECIPE ' + JSON.stringify(p.recipe));
  const prompt = await textOf(cdp, '#tutorial-prompt');
  check(prompt === 'Check the stand numbers and select a living tree.', 'prompt line shows step 1', prompt);
  await shot(cdp, 'guided-start');
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0, 'no console errors or failed requests', [audit.consoleIssues, audit.badNetwork]);
}

// ---- shared steps ------------------------------------------------------------------------------------------------------
// UI Redesign Slice 2: the Starting Menu's choices (the main guided button, then the four tiles).
const MENU_CHOICES = ['Start Guided Tutorial', 'New Woodland', 'Load Saved Woodland', 'Just Show Me the Controls', 'Encyclopedia'];
const menuChoices = (cdp) => evaluate(cdp, `['start-guided', 'woodland-open', 'saves-open', 'start-controls', 'start-encyclopedia']
  .map((id) => (document.getElementById(id)?.querySelector('.start-primary-title, .btn-title')?.textContent || document.getElementById(id)?.textContent || '').trim())`);

// The painted introduction (if it is showing) is walked to its Begin, which opens the Starting Menu.
async function openStartMenu(cdp) {
  await waitFor(cdp, "document.getElementById('intro-screen').open || !document.getElementById('start-menu').hidden", 'introduction or Starting Menu');
  for (const [page, btn] of [[0, 'next'], [1, 'next'], [2, 'next'], [3, 'begin']]) { // Continue on the opening title first
    if (!(await evaluate(cdp, "document.getElementById('intro-screen').open"))) break;
    await click(cdp, '#intro-screen [data-intro-page="' + page + '"] [data-intro-' + btn + ']');
    await sleep(300);
  }
  await waitFor(cdp, "!document.getElementById('start-menu').hidden", 'Starting Menu');
}

// Back to the woodland from the Starting Menu (offered when a woodland is open).
async function resumeFromMenu(cdp) {
  await openStartMenu(cdp);
  await waitFor(cdp, "!document.getElementById('start-resume').hidden", 'Back to the woodland offered');
  await click(cdp, '#start-resume');
  await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
}

// Zoom level read from the page store (the retired #zoom-state readout is gone; the map is the only zoom display).
const zoomedIn = (cdp) => evaluate(cdp, `import(new URL('multi/map/view25d/adapter.js', location.href)).then((m) => m.getActiveView25dDiagnostics()?.camera.zoom > 1)`);

// UI Redesign Slice 2 moved several controls into containers. These helpers open the container the way a player does.
// New Woodland and Load Saved Woodland live in the Starting Menu (status bar Menu).
async function fromMenu(cdp, selector) {
  if (await evaluate(cdp, "document.getElementById('start-menu').hidden")) {
    await click(cdp, '#menu-open');
    await waitFor(cdp, "!document.getElementById('start-menu').hidden", 'Starting Menu from Menu');
  }
  await click(cdp, selector);
}
// Returns to the woodland when the Starting Menu is still covering it (after a cancelled New Woodland or closed Saves).
async function leaveMenu(cdp) {
  if (await evaluate(cdp, "!document.getElementById('start-menu').hidden && !document.getElementById('start-resume').hidden")) {
    await click(cdp, '#start-resume');
    await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  }
}
// Navigator, Trees, Results, Details and Learn views sit behind the right-hand panel's More tab.
async function openPane(cdp, pane) {
  if (pane === 'tree' || pane === 'plan') { await click(cdp, '[data-pane-button=' + S(pane) + ']'); return; }
  if (await evaluate(cdp, "document.getElementById('side-more-menu').hidden")) await click(cdp, '#side-more');
  await click(cdp, '[data-pane-button=' + S(pane) + ']');
}
// The full-legend button sits in the Map Key pop-up above the lens bar.
async function toggleLegend(cdp) {
  if (await evaluate(cdp, "document.getElementById('map-key-panel').hidden")) await click(cdp, '#map-key-toggle');
  await click(cdp, '#legend-toggle');
}
// The Money toggle sits in the Woodland details dialog (More → Woodland details…).
async function openDetailsDialog(cdp) {
  if (await evaluate(cdp, "document.getElementById('side-more-menu').hidden")) await click(cdp, '#side-more');
  await click(cdp, '#details-open');
  await waitFor(cdp, "document.getElementById('details-dialog').open", 'Woodland details dialog');
}
const stepIdOf = (cdp) => evaluate(cdp, `document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null`);
const selectedTree = (cdp) => evaluate(cdp, `import(new URL('multi/store.js', location.href)).then((m) => m.selectedId())`);

async function waitStep(cdp, stepId, timeoutMs = 30000) {
  await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') === ${S(stepId)}`, 'tutorial step ' + stepId, timeoutMs);
}

// UI Redesign Slice 2: Learn is the top-bar button (the panel's Learn view sits behind its More tab).
async function openLearn(cdp) {
  if ((await paneOf(cdp)) !== 'learn') await click(cdp, '#learn-open');
}

async function continueStep(cdp, stepId) {
  await openLearn(cdp);
  await waitStep(cdp, stepId);
  await click(cdp, '#tutorial-continue');
}

async function layoutMetrics(cdp) {
  return evaluate(cdp, `(() => {
    const tabs = [...document.querySelectorAll('.view-tabs .view-tab')].filter((t) => t.offsetParent !== null);
    const tops = new Set(tabs.map((t) => Math.round(t.getBoundingClientRect().top)));
    const tabBar = document.querySelector('.view-tabs').getBoundingClientRect();
    const tabsFit = tabs.every((t) => { const r = t.getBoundingClientRect(); return r.left >= tabBar.left - 1 && r.right <= tabBar.right + 1; });
    // UI Redesign Slice 2: the retired .topbar is now the floating status pill.
    const header = document.querySelector('.ov-status').getBoundingClientRect();
    const notice = document.querySelector('.notice').getBoundingClientRect();
    return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, tabRows: tops.size, tabsFit,
      headerH: Math.round(header.height), noticeH: Math.round(notice.height), noticeBottom: Math.round(notice.bottom) };
  })()`);
}

// Picks living trees of an area near its middle from the engine view (test code may compute).
async function pickTrees(cdp, areaId) {
  const p = await viewOf(cdp);
  const area = p.view.areas.find((a) => a.areaId === areaId);
  const xs = area.polygon.map((q) => q.xm), zs = area.polygon.map((q) => q.zm);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  return area.trees.filter((t) => t.isLiving)
    .map((t) => ({ id: t.treeId, x: t.xm, z: t.zm, dbh: t.dbhCm, d: Math.hypot(t.xm - cx, t.zm - cz) }))
    .sort((a, b) => a.d - b.d);
}

// Clicks the centre of a tree's crown on the map (a real map click: POST api/multi/hit picks the crown).
async function clickCrown(cdp, treeId) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before crown click', 15000);
  const r = await evaluate(cdp, `(() => { const g = document.querySelector('#crowns [data-tree-id=${S(treeId)}]'); if (!g) return null;
    const c = g.querySelector('circle.crown').getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 }; })()`);
  if (!r) throw new Error('crown not drawn: ' + treeId);
  const base = { x: r.x, y: r.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await waitFor(cdp, `document.getElementById('insp-id').textContent.trim() !== '' && !document.documentElement.classList.contains('busy')`, 'tree selected', 15000);
  await sleep(250);
  // #insp-id shows the player-facing title ("Rack 1 · Tree 65"), so the engine tree ID is read from the page store.
  return selectedId(cdp);
}
const selectedId = (cdp) => evaluate(cdp, `import(new URL('multi/store.js', location.href)).then((m) => m.selectedId())`);

async function markCropAndAddCompetitors(cdp, treeId, howMany) {
  const picked = await clickCrown(cdp, treeId);
  await click(cdp, '#crop-button');
  await waitFor(cdp, `(document.getElementById('crop-button').textContent || '').length > 0 && !document.documentElement.classList.contains('busy')`, 'crop marked');
  await waitFor(cdp, `document.querySelectorAll('#competition-content input[data-draft]:not([disabled])').length > 0`, 'competitors listed', 20000);
  const boxes = await evaluate(cdp, `[...document.querySelectorAll('#competition-content input[data-draft]:not([disabled])')].map((b) => b.getAttribute('data-draft'))`);
  for (const id of boxes.slice(0, howMany)) await click(cdp, `#competition-content input[data-draft=${S(id)}]`);
  await click(cdp, '#add-button');
  await waitFor(cdp, `!document.documentElement.classList.contains('busy')`, 'add finished', 30000);
  await sleep(300);
  return picked;
}

async function approveAndExecute(cdp) {
  await click(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, `!document.getElementById('approve').hidden && !document.getElementById('approve').disabled`, 'Approve available', 20000);
  await click(cdp, '#approve');
  await waitFor(cdp, `!document.getElementById('execute').hidden && !document.getElementById('execute').disabled`, 'Execute available', 20000);
  await click(cdp, '#execute');
  await waitFor(cdp, `document.getElementById('execute-dialog').open`, 'execute dialog');
  await click(cdp, '#execute-confirm');
  await waitFor(cdp, `!document.getElementById('execute-dialog').open && !document.documentElement.classList.contains('busy')`, 'execute done', 30000);
  await sleep(300);
}

// ---- group 1: opening, controls path, starter, fail-closed probe ------------------------------------------------------
async function group1(cdp, audit) {
  // UI Redesign Slice 2: the Starting Menu replaced the three-choice opening dialog (R08). A fresh profile sees the painted
  // introduction, then the menu; nothing is recorded until the player chooses.
  await openStartMenu(cdp);
  const labels = await menuChoices(cdp);
  check(JSON.stringify(labels) === JSON.stringify(MENU_CHOICES), 'R08 Starting Menu shows the guided tutorial and the four tiles', labels);
  const menuText = await textOf(cdp, '#start-menu');
  check(!/beginner|expert/i.test(menuText), 'R08 no Beginner/Expert wording', menuText);
  check(((await progressOf(cdp)) || {}).opening == null && !(await visible(cdp, '#start-resume')),
    'R08 a fresh start records no choice and offers no woodland to return to');
  await click(cdp, '#start-controls');
  await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  check((await progressOf(cdp)).opening === 'controls' && (await progressOf(cdp)).activeLessonId === 'controls' &&
    !(await evaluate(cdp, "document.body.hasAttribute('data-tutorial-simplify')")), 'R08 Just Show Me the Controls records the choice and keeps all controls');
  // An untouched Year-0 default woodland is not "chosen" again after a reload (blank start), so the menu reopens without
  // Back to the woodland; the recorded choice is kept and choosing the controls again resumes that lesson.
  await reload(cdp);
  await openStartMenu(cdp);
  check((await progressOf(cdp)).opening === 'controls' && (await progressOf(cdp)).activeLessonId === 'controls',
    'R08 the recorded choice and the running controls lesson survive a reload');
  await click(cdp, '#start-controls');
  await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');

  await openLearn(cdp);
  await click(cdp, '#tutorial-reset');
  await click(cdp, '#tutorial-reset-do');
  check((await evaluate(cdp, `localStorage.getItem('ccf.multi.tutorial.v1')`)) === null, 'R06 Reset removes the tutorial key');
  await reload(cdp);
  await openStartMenu(cdp);
  check(true, 'R08 after Reset the Starting Menu opens on the next load');

  // Controls path on the default woodland. Rack navigation is the mini-map (the area switch is retired).
  const before = (await viewOf(cdp)).view;
  await click(cdp, '#start-controls');
  await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  await click(cdp, '[data-minimap-lane=' + S(before.areas[1].areaId) + ']');
  await click(cdp, '#zoom-in');
  check(await zoomedIn(cdp) &&
    !(await evaluate(cdp, "document.body.hasAttribute('data-tutorial-simplify')")), 'R21 rack navigation and zoom work with all controls available');
  await click(cdp, '#zoom-fit');
  await click(cdp, '[data-minimap-lane=' + S(before.areas[0].areaId) + ']');
  await continueStep(cdp, 'select-rack');
  await click(cdp, '[data-lens-btn="trees"]');
  check(await visible(cdp, '[data-lens-btn="trees"][aria-pressed=true]') && await visible(cdp, '#mode-tree[aria-pressed=true]'),
    'R21 Trees lens and Select Tree tool are separate controls');
  await continueStep(cdp, 'lenses-tools');
  await waitStep(cdp, 'crop-and-competitors');
  const trees = await pickTrees(cdp, before.areas[0].areaId);
  await markCropAndAddCompetitors(cdp, trees[0].id, 1);
  await waitStep(cdp, 'review-approve');
  check(true, 'R21 controls step 3 completed by a real Crop mark and Add');
  await click(cdp, '[data-pane-button="plan"]');
  await waitFor(cdp, `!document.getElementById('approve').hidden && !document.getElementById('approve').disabled`, 'Approve available', 20000);
  await click(cdp, '#approve');
  await waitStep(cdp, 'execute');
  await waitFor(cdp, `!document.getElementById('execute').hidden && !document.getElementById('execute').disabled`, 'Execute available', 20000);
  await click(cdp, '#execute');
  await waitFor(cdp, `document.getElementById('execute-dialog').open`, 'execute dialog');
  await click(cdp, '#execute-confirm');
  await waitStep(cdp, 'advance-history');
  await click(cdp, '#advance');
  await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-state="complete"]') !== null`, 'controls lesson complete', 30000);
  const after = (await viewOf(cdp)).view;
  check(after.sessionId === before.sessionId && after.experiment.experimentId === before.experiment.experimentId,
    'R21 controls path completed on the default woodland without replacing it', [before.sessionId, after.sessionId]);
  const prog = await progressOf(cdp);
  check(prog.lessons.controls && prog.lessons.controls.completed === true && prog.lessons.controls.completedStepIds.length === 6,
    'R06 controls lesson recorded complete (6 steps)', prog.lessons.controls);

  // Guide me with unsaved progress: decline the discard, then accept it.
  await openLearn(cdp);
  await click(cdp, '#tutorial-reset');
  await click(cdp, '#tutorial-reset-do');
  await reload(cdp);
  await openStartMenu(cdp);
  await click(cdp, '#start-guided');
  await waitFor(cdp, `document.getElementById('woodland-dialog').open && !document.getElementById('woodland-confirm-box').hidden`, 'discard confirmation', 20000);
  check(true, 'R08 Guide me with unsaved progress shows the existing discard confirmation');
  await click(cdp, '#woodland-confirm-cancel');
  await click(cdp, '#woodland-cancel');
  await leaveMenu(cdp);
  const declined = (await viewOf(cdp)).view;
  check(declined.sessionId === after.sessionId && declined.source.ecologicalYear === after.source.ecologicalYear,
    'R08 declining the discard leaves the active woodland untouched');
  check((await progressOf(cdp)).activeLessonId === '01-reading-releasing', 'R08 the lesson waits (Chapter 1 active)');
  await openLearn(cdp);
  await continueStep(cdp, 'observe');
  await continueStep(cdp, 'trees');
  await waitStep(cdp, 'crop');
  await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-check="starter"]') !== null`, 'starter needed status');
  check(true, 'R20 Chapter 1 check blocked while the woodland is not the starter');
  await click(cdp, '#tutorial-create-starter');
  await waitFor(cdp, `document.getElementById('woodland-dialog').open && !document.getElementById('woodland-confirm-box').hidden`, 'discard confirmation 2', 20000);
  await click(cdp, '#woodland-confirm-discard');
  await waitIdle(cdp);
  const p = await viewOf(cdp);
  const v = p.view;
  check(v.woodlandSummary && v.woodlandSummary.livingCount === 288, 'R18 engine reports 288 living trees', v.woodlandSummary);
  check(v.areas.length === 2 && v.areas.every((a) => a.stand.livingCount === 144), 'R18 two racks of 144', v.areas.map((a) => a.stand.livingCount));
  check(v.woodlandSummary.areaHa.toFixed(2) === '0.16', 'R18 0.16 ha', v.woodlandSummary.areaHa);
  check(v.source.ecologicalYear === 0 && p.economyEnabled === true, 'R18 Year 0 and Money On', [v.source.ecologicalYear, p.economyEnabled]);
  check(p.recipe && p.recipe.widthM === 40 && p.recipe.lengthM === 40 && p.recipe.laneCount === 2 && p.recipe.seed === 20261130 &&
    p.recipe.startAgeYears === 25 && p.recipe.stemsPerHa === 1800 && p.recipe.oakPercent === 0 && p.recipe.beechPercent === 0 &&
    p.recipe.speciesMix === 'PureSitka', 'R18 server echoes the starter recipe', p.recipe);
  log('RECIPE ' + JSON.stringify(p.recipe));
  const eco = p.stage4 && p.stage4.jayWindstorms ? p.stage4.jayWindstorms.options : null;
  log('NATURAL ' + JSON.stringify(eco) + ' deadwood=' + JSON.stringify(Boolean(p.stage4 && p.stage4.deadwoodLifecycle)));
  const creation = cdp.events.filter((event) => event.method === 'Network.requestWillBeSent' &&
    event.params.request.url.endsWith('/api/multi/woodland/new')).at(-1)?.params.request.postData;
  const request = creation ? JSON.parse(creation) : null;
  check(request?.choice === 'custom' && request.economyEnabled === true && request.confirmDiscardUnsaved === true &&
    request.jayAcornDispersal === false && request.nearbyOakWoodland === false && request.stormModel === 0 &&
    request.standingDeadwood === false && request.siteMoisture === 'NeutralLegacy',
    'R18 new woodland request uses Money On, NeutralLegacy and all natural process toggles off', request);
  check(!eco && !p.stage4?.deadwoodLifecycle, 'R18 no storms, jay dispersal or standing deadwood are active');
  if (request) log('STARTER REQUEST ' + JSON.stringify({ ...request, fence: undefined }));

  // Fail-closed probe: import the shipped checks module inside the page (test-only dynamic import).
  const probe = await evaluate(cdp, `(async () => {
    const m = await import(new URL('multi/tutorial/checks.js', document.baseURI).href);
    const out = [];
    for (const [spec, snap] of [[{ id: 'no-such-check' }, { view: {} }], [{}, { view: {} }], [{ id: 'cropTreeCountAtLeast' }, { view: null }],
      [{ id: 'cropTreeCountAtLeast', params: { min: 1 } }, null], [{ all: [] }, { view: {} }]]) {
      try { out.push(m.evaluateCheck(spec, snap, {})); } catch (e) { out.push('threw ' + e.message); }
    }
    return out; })()`);
  check(JSON.stringify(probe) === '[false,false,false,false,false]', 'R04 unknown id, malformed spec and missing data all fail closed', probe);
  await shot(cdp, 'group1-end');
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0, 'no console errors or failed requests', [audit.consoleIssues, audit.badNetwork]);
}

// ---- group 2: ruler, ring and numbers ---------------------------------------------------------------------------------
async function rulerLabels(cdp, axis) {
  return evaluate(cdp, `[...document.querySelectorAll('#ruler [data-ruler-label=${S(axis)}]')].map((t) => t.textContent)`);
}

async function group2(cdp, audit) {
  await openStartMenu(cdp);
  await click(cdp, '#start-guided');
  await waitIdle(cdp);
  await waitFor(cdp, `document.querySelectorAll('#ruler line').length > 0`, 'ruler drawn');
  let p = await viewOf(cdp);
  const [rack1, rack2] = p.view.areas;
  const xs1 = await rulerLabels(cdp, 'x');
  const minor1 = await evaluate(cdp, `[...document.querySelectorAll('#ruler line[data-ruler-axis="x"]:not(.major)')].map((l) => l.getAttribute('data-ruler-m'))`);
  check(JSON.stringify(xs1) === '["0 m","10 m","20 m"]' && JSON.stringify(minor1) === '["5","15"]', 'R15 Rack 1 north ruler: 0/10/20 m labels, 5 and 15 m halfway ticks', [xs1, minor1]);
  const outside = await evaluate(cdp, `(() => { const o = document.getElementById('area-outline').getBoundingClientRect();
    const xt = [...document.querySelectorAll('#ruler line[data-ruler-axis="x"]')].every((l) => l.getBoundingClientRect().bottom <= o.top + 0.5);
    const zt = [...document.querySelectorAll('#ruler line[data-ruler-axis="z"]')].every((l) => l.getBoundingClientRect().right <= o.left + 0.5);
    return xt && zt; })()`);
  check(outside, 'R15 ruler ticks sit in the margin outside the woodland outline');
  const sizeAt = () => evaluate(cdp, `(() => { const t = document.querySelector('#ruler [data-ruler-label="x"]').getBoundingClientRect();
    const l = document.querySelector('#ruler line.major'); return { h: Math.round(t.height * 10) / 10, ve: getComputedStyle(l).vectorEffect }; })()`);
  const fitSize = await sizeAt();
  for (let i = 0; i < 12; i++) {
    if (await evaluate(cdp, `document.getElementById('zoom-in').disabled`)) break;
    await click(cdp, '#zoom-in');
  }
  const zoomSize = await sizeAt();
  check(Math.abs(fitSize.h - zoomSize.h) <= 1 && fitSize.ve === 'non-scaling-stroke', 'R15 ruler label and stroke keep their on-screen size at Fit and maximum zoom', [fitSize, zoomSize]);
  await click(cdp, '#zoom-fit');
  await click(cdp, `[data-minimap-lane=${S(rack2.areaId)}]`);
  await sleep(300);
  const xs2 = await rulerLabels(cdp, 'x');
  check(JSON.stringify(xs2) === '["20 m","30 m","40 m"]', 'R15 Rack 2 north ruler reads 20/30/40 m (world coordinates)', xs2);
  await click(cdp, `[data-minimap-lane=${S(rack1.areaId)}]`);
  await sleep(300);

  // Header numbers vs the engine summary and an independent oracle from the trees list.
  const s = p.view.woodlandSummary;
  const chip = await textOf(cdp, '#stand-chip');
  // UI Redesign Slice 2: plain words in the status bar ("Avg diameter", "Basal area").
  const expected = 'Avg diameter ' + s.averageDbhCm.toFixed(1) + ' cm · Basal area ' + s.basalAreaM2PerHa.toFixed(1) + ' m²/ha';
  check(chip === expected, 'R17 header chip equals the formatted woodlandSummary', [chip, expected]);
  const living = p.view.areas.flatMap((a) => a.trees.filter((t) => t.isLiving));
  const totalHa = p.view.areas.reduce((sum, a) => sum + a.areaHa, 0);
  const oracleMean = living.reduce((sum, t) => sum + t.dbhCm, 0) / living.length;
  const oracleBa = living.reduce((sum, t) => sum + t.dbhCm * t.dbhCm, 0) * Math.PI / 40000 / totalHa;
  check(oracleMean.toFixed(1) === s.averageDbhCm.toFixed(1) && oracleBa.toFixed(1) === s.basalAreaM2PerHa.toFixed(1),
    'R17 independent oracle matches within display rounding', [oracleMean, oracleBa, s]);
  const chipBox = await rectOf(cdp, '#stand-chip');
  check(chipBox && chipBox.visible && chipBox.right <= width && chipBox.top >= 0, 'R17 header chip visible', chipBox);

  // Spacing ring.
  const trees = await pickTrees(cdp, rack1.areaId);
  const first = await clickCrown(cdp, trees[0].id);
  const ringCount = () => evaluate(cdp, `document.querySelectorAll('#spacing-ring circle.spacing-ring').length`);
  check((await ringCount()) === 0, 'R16 no ring for a non-Crop selection outside Crop selection steps');
  await continueStep(cdp, 'observe');
  await continueStep(cdp, 'trees');
  await waitStep(cdp, 'crop');
  await sleep(300);
  check((await ringCount()) === 1, 'R16 ring present during a Crop Tree selection step');
  const r = await evaluate(cdp, `document.querySelector('#spacing-ring circle.spacing-ring').getAttribute('r')`);
  check(r === '10', 'R16 ring radius is 10 map metres', r);
  const near = trees.find((t) => t.id !== first && Math.hypot(t.x - trees[0].x, t.z - trees[0].z) > 3 && Math.hypot(t.x - trees[0].x, t.z - trees[0].z) < 8);
  const second = await clickCrown(cdp, near.id);
  check(second === near.id && second !== first, 'R16 a click inside the ring selects the clicked tree', [first, second, near.id]);
  await click(cdp, '[data-pane-button="tree"]');
  await click(cdp, '#crop-button');
  await waitStep(cdp, 'mark');
  check((await chapter(cdp)).completedStepIds.includes('competitors'), 'R20 competitor step completed from the real report');
  check((await ringCount()) === 1, 'R16 ring present for a selected Crop Tree');
  const third = trees.find((t) => t.id !== second && t.id !== first && Math.hypot(t.x - near.x, t.z - near.z) > 9);
  await clickCrown(cdp, third.id);
  check((await ringCount()) === 0, 'R16 ring absent for a non-Crop selection outside Crop selection steps');
  const m = await layoutMetrics(cdp);
  check(m.scrollWidth <= m.innerWidth && m.tabRows === 1, 'R14 no horizontal scroll and one tab row', m);
  await shot(cdp, 'group2-ring');

  // 5-rack preset: the multi-lane renderer also draws the ruler.
  await fromMenu(cdp, '#woodland-open');
  await waitFor(cdp, `document.getElementById('woodland-dialog').open && document.querySelector('input[name="woodland-choice"]:checked') !== null`, 'dialog');
  await click(cdp, 'input[name="woodland-choice"][value="preset:fm-064-sitka-edge-broadleaves-v1"]');
  await waitFor(cdp, `!document.getElementById('woodland-create').disabled`, 'create enabled', 20000);
  await click(cdp, '#woodland-create');
  if (await evaluate(cdp, `!document.getElementById('woodland-confirm-box').hidden`)) await click(cdp, '#woodland-confirm-discard');
  await waitIdle(cdp);
  await waitFor(cdp, `document.querySelectorAll('#lane-borders [data-lane-border]').length >= 2`, 'multi-lane map', 30000);
  const multi = await evaluate(cdp, `({ ticks: document.querySelectorAll('#ruler line').length, labels: [...document.querySelectorAll('#ruler text')].map((t) => t.textContent) })`);
  check(multi.ticks > 0 && multi.labels.length > 0, 'R15 ruler present on a 5-rack preset (multi-lane renderer)', multi);
  // Known gap (review F5, recorded in the handoff): in the multi-lane renderer the rack pills fill the north label row, so
  // drawRuler suppresses every north (x) label. Logged as evidence only; not an assertion.
  const northAxis = await evaluate(cdp, `({ xTicks: document.querySelectorAll('#ruler line[data-ruler-axis="x"]').length,
    xLabels: [...document.querySelectorAll('#ruler [data-ruler-label="x"]')].map((t) => t.textContent),
    zLabels: [...document.querySelectorAll('#ruler [data-ruler-label="z"]')].map((t) => t.textContent) })`);
  log('R15 KNOWN GAP F5 multi-lane ruler ' + JSON.stringify(northAxis));
  await shot(cdp, 'group2-multilane');
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0, 'no console errors or failed requests', [audit.consoleIssues, audit.badNetwork]);
}

const escapeLayers = (cdp) => evaluate(cdp, `({
  dialog: document.querySelector('dialog[open]')?.id || null,
  explanation: !document.getElementById('explain-popover').hidden,
  spotlight: Boolean(document.querySelector('.tutorial-spotlight, .tutorial-halo')),
  legend: !document.getElementById('legend-panel').hidden,
  history: !document.getElementById('history-drawer').hidden,
  focus: document.activeElement?.id || document.activeElement?.outerHTML.slice(0, 100),
})`);

const CHAPTER = '01-reading-releasing';
const CHAPTER_STEPS = ['observe', 'trees', 'crop', 'competitors', 'mark', 'wave1', 'execute1',
  'advance1', 'compare1', 'wave2', 'advance2', 'wave3', 'finalReview'];

const chapter = (cdp) => progressOf(cdp).then((p) => p?.lessons?.[CHAPTER]);
const storedStep = (cdp) => chapter(cdp).then((entry) => entry?.activeStepId);
const visible = (cdp, selector) => evaluate(cdp, `Boolean(document.querySelector(${S(selector)})?.checkVisibility({ visibilityProperty: true }))`);
const currentPlay = (cdp) => evaluate(cdp, `(async () => {
  const { state, selectedId } = await import(new URL('multi/store.js', location.href));
  return { sessionId: state.view.sessionId, source: state.view.source, areaId: state.areaId,
    selection: selectedId(), pending: state.view.pending, approved: state.view.approved };
})()`);

async function showHow(cdp, stepId) {
  await openLearn(cdp);
  await waitStep(cdp, stepId);
  const before = await currentPlay(cdp);
  await click(cdp, '#tutorial-show-how');
  const after = await currentPlay(cdp);
  check(JSON.stringify(before) === JSON.stringify(after), 'R10 Show me how preserves engine and selection at ' + stepId, { before, after });
  await flexFit(cdp, stepId);
}

async function flexFit(cdp, label) {
  const layout = await layoutMetrics(cdp);
  check(layout.scrollWidth <= layout.innerWidth && layout.tabRows === 1 && layout.tabsFit,
    'R14 no horizontal scroll and one fitting tab row at ' + label, layout);
  return layout;
}

async function treeFold(cdp) {
  return evaluate(cdp, `(() => {
    const pane = document.getElementById('pane-tree');
    const vp = pane.getBoundingClientRect();
    const crop = document.getElementById('crop-button');
    const ranks = [...document.querySelectorAll('#competition-content .comp-row label')];
    const add = document.getElementById('add-button');
    const list = [crop, ...ranks, add];
    const dock = document.getElementById('add-dock').getBoundingClientRect();
    const rects = list.map((item) => { const r = item.getBoundingClientRect(); return [r.top, r.bottom]; });
    const inFold = (item) => {
      const r = item.getBoundingClientRect();
      return item.checkVisibility() && r.height > 0 && r.top >= Math.max(0, vp.top) - 0.5 &&
        r.bottom <= Math.min(innerHeight, vp.bottom, ranks.includes(item) ? dock.top : Infinity) + 0.5;
    };
    return { ok: ranks.length === 5 && pane.scrollTop === 0 && list.every(inFold), scroll: pane.scrollTop, rects, dock: dock.top };
  })()`);
}

// UI Redesign Slice 2: the painted introduction's Begin opens the Starting Menu, whose main button starts the guided tutorial.
async function openGuided(cdp) {
  await waitFor(cdp, "document.getElementById('intro-screen').open || !document.getElementById('start-menu').hidden", 'introduction or Starting Menu');
  for (const [page, btn] of [[0, 'next'], [1, 'next'], [2, 'next'], [3, 'begin']]) { // Continue on the opening title first
    if (!(await evaluate(cdp, "document.getElementById('intro-screen').open"))) break;
    await click(cdp, '#intro-screen [data-intro-page="' + page + '"] [data-intro-' + btn + ']');
    await sleep(300);
  }
  await waitFor(cdp, "!document.getElementById('start-menu').hidden", 'Starting Menu');
  await click(cdp, '#start-guided');
  await waitIdle(cdp);
  await waitStep(cdp, 'observe');
}

async function newWoodland(cdp, value) {
  await fromMenu(cdp, '#woodland-open');
  await waitFor(cdp, "document.getElementById('woodland-dialog').open && document.querySelector('input[name=woodland-choice]:checked')", 'woodland options');
  const selector = 'input[name="woodland-choice"][value=' + S(value) + ']';
  if (!(await evaluate(cdp, `document.querySelector(${S(selector)})?.checked`))) await click(cdp, selector);
  await waitFor(cdp, "!document.getElementById('woodland-create').disabled", 'enabled woodland creation');
  await click(cdp, '#woodland-create');
  if (await visible(cdp, '#woodland-confirm-discard')) await click(cdp, '#woodland-confirm-discard');
  await waitIdle(cdp);
}

async function chooseNear(cdp, areaId, x, z) {
  const before = await currentPlay(cdp);
  if (before.areaId !== areaId) await click(cdp, '[data-minimap-lane=' + S(areaId) + ']');
  const p = await viewOf(cdp);
  const area = p.view.areas.find((rack) => rack.areaId === areaId);
  const eligible = area.trees.filter((tree) => tree.isLiving && !area.cropTreeIds.includes(tree.treeId) &&
    !p.view.pending.some((order) => order.treeId === tree.treeId));
  eligible.sort((a, b) => Math.hypot(a.xm - x, a.zm - z) - Math.hypot(b.xm - x, b.zm - z));
  for (const tree of eligible.slice(0, 10)) {
    const picked = await clickCrown(cdp, tree.treeId);
    if (eligible.some((candidate) => candidate.treeId === picked)) {
      check((await paneOf(cdp)) === 'tree', 'R11 map click opens Tree for ' + picked);
      await waitFor(cdp, "document.querySelectorAll('#competition-content .comp-row').length === 5", 'five real competitor ranks');
      return picked;
    }
  }
  throw new Error('No eligible tree could be picked near ' + JSON.stringify({ areaId, x, z }));
}

async function holdCompetition(cdp) {
  await evaluate(cdp, `(() => {
    const fetchNow = window.fetch;
    window.fetch = async (...args) => {
      const response = await fetchNow(...args);
      if (String(args[0]) === 'api/multi/competition') await new Promise((resolve) => {
        window.releaseTutorialCompetition = () => { window.fetch = fetchNow; resolve(); };
      });
      return response;
    };
  })()`);
}

async function queueCompetitors(cdp, count) {
  await waitFor(cdp, "document.querySelector('#competition-content input[data-draft]:not(:disabled)')", 'available competitors');
  const ids = await evaluate(cdp, `[...document.querySelectorAll('#competition-content input[data-draft]:not(:disabled)')].map((n) => n.dataset.draft)`);
  if (ids.length < count) throw new Error('Cannot add ' + count + ' competitors from ' + ids.length + ' eligible ranks');
  for (const id of ids.slice(0, count)) await click(cdp, '#competition-content input[data-draft=' + S(id) + ']');
  const before = (await viewOf(cdp)).view.pending.length;
  await click(cdp, '#add-button');
  const after = (await viewOf(cdp)).view.pending.length;
  check(after === before + count, 'R20 Add queued ' + count + ' real Fell orders', { before, after });
}

async function executeWave(cdp, wave, lowerBound, nextStep) {
  await click(cdp, '[data-pane-button="plan"]');
  const before = await viewOf(cdp);
  const quote = before.economy?.activeQuote;
  const evidence = { wave, year: before.view.source.ecologicalYear, cropTrees: before.view.woodlandSummary.cropTreeCount,
    orders: before.view.pending.length, cashBefore: before.economy?.cashBalanceCents,
    minutesBefore: before.economy?.remainingLandownerMinutes, eligible: quote?.isEligible,
    upfrontCashVerdict: quote?.upfrontCashVerdict, upfrontCashBlocked: quote?.upfrontCashBlocked };
  check(before.economyEnabled === true && evidence.cropTrees >= lowerBound && evidence.orders > 0 && Boolean(quote),
    'R20 wave ' + wave + ' has required Crop Trees, Fell orders and Money On quote', evidence);
  try {
    await approveAndExecute(cdp);
  } catch (error) {
    log('MONEY PATH ' + JSON.stringify(evidence));
    throw error;
  }
  const after = await viewOf(cdp);
  const event = after.view.events.find((item) => item.workRevision > before.view.source.workRevision &&
    item.areas.some((area) => area.fells.length > 0));
  const settlement = after.economy?.latestSettlement;
  log('MONEY PATH ' + JSON.stringify({ ...evidence,
    contractorCostCents: settlement?.harvestJob?.totalHarvestContractorCostCents,
    timberSaleRevenueCents: settlement?.timberSaleRevenueCents,
    floorApplied: settlement?.harvestJob?.minimumJobFloorApplied,
    cashAfter: after.economy?.cashBalanceCents, minutesAfter: after.economy?.remainingLandownerMinutes,
    eventWorkRevision: event?.workRevision }));
  check(Boolean(event) && after.view.approved === null && after.view.pending.length === 0,
    'R20 wave ' + wave + ' commits a Fell event and consumes the plan', { workRevision: after.view.source.workRevision, event });
  await waitStep(cdp, nextStep);
  check((await paneOf(cdp)) === 'plan', 'R11 the wave ' + wave + ' transition leaves Work Plan active');
}

async function advanceToReview(cdp, stepId, nextStep) {
  await showHow(cdp, stepId);
  await waitFor(cdp, `JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1'))?.lessons[${S(CHAPTER)}]?.baselines[${S(stepId)}]?.reviewTargetYear > 0`, 'captured engine review target');
  const target = (await chapter(cdp)).baselines[stepId].reviewTargetYear;
  await openPane(cdp, 'history');
  // Advance one year remains available in the simplified workspace.
  let current = (await viewOf(cdp)).view.source.ecologicalYear;
  for (let n = 0; current < target && n < 6; n++) {
    await click(cdp, '#advance');
    await waitFor(cdp, `Number(document.getElementById('year-value').textContent) > ${current}`, 'next ecological year');
    current = (await viewOf(cdp)).view.source.ecologicalYear;
  }
  check(current === target && (await paneOf(cdp)) === 'history', 'R11/R20 reached engine review Year ' + target + ' with Results active', { target, current });
  if (nextStep) await waitStep(cdp, nextStep);
}

const saveRoot = opt('saves');
function slotHashes(directory = saveRoot) {
  const entries = readdirSync(directory, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return slotHashes(path);
    if (!entry.name.endsWith('.ccf2d.json') && !entry.name.endsWith('.ccf2d.json.bak')) return [];
    return [[entry.name, createHash('sha256').update(readFileSync(path)).digest('hex')]];
  }).sort((a, b) => a[0].localeCompare(b[0]));
}

async function saveAndReload(cdp, stepId) {
  const slot = 'tutorial-mid-lesson';
  await fromMenu(cdp, '#saves-open');
  await typeInto(cdp, '#save-slot', slot);
  await click(cdp, '#save-do');
  await waitFor(cdp, `document.querySelector('[data-load="${slot}"]')`, 'mid-lesson save row');
  const hashes = slotHashes();
  check(hashes.some(([name]) => name === slot + '.ccf2d.json'), 'R07 named save file hashed before more progress', hashes);
  log('SAVE HASHES ' + JSON.stringify(hashes));
  await click(cdp, '#saves-close');
  await leaveMenu(cdp);
  const progress = await chapter(cdp);
  await reload(cdp);
  await resumeFromMenu(cdp);
  await waitStep(cdp, stepId);
  check(JSON.stringify(await chapter(cdp)) === JSON.stringify(progress), 'R06 reload resumes the current step and historical progress');
  const before = (await viewOf(cdp)).view;
  await fromMenu(cdp, '#saves-open');
  await click(cdp, '[data-load=' + S(slot) + ']');
  await click(cdp, '#load-do');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open", 'saved woodland loaded');
  const after = (await viewOf(cdp)).view;
  check(after.sessionId !== before.sessionId && after.source.ecologicalYear === before.source.ecologicalYear &&
    after.experiment.manifestContentHash === before.experiment.manifestContentHash && (await storedStep(cdp)) === stepId,
    'R07 loaded the mid-lesson save under a fresh session and kept the active step');
  return hashes;
}

function treePicture(payload, areaId, treeId) {
  const tree = payload.view.areas.find((area) => area.areaId === areaId).trees.find((item) => item.treeId === treeId);
  const scene = payload.scenes[areaId].find((item) => item.treeId === treeId);
  const amount = payload.view.woodlandSummary;
  return { year: payload.view.source.ecologicalYear, tree: { status: scene.status, dbhCm: tree.dbhCm,
    heightM: tree.heightM, crownRadiusM: tree.crownRadiusM }, summary: {
    averageDbhCm: amount.averageDbhCm, basalAreaM2PerHa: amount.basalAreaM2PerHa,
    livingCount: amount.livingCount, cropTreeCount: amount.cropTreeCount } };
}

async function compareThenNow(cdp, then, current) {
  await openLearn(cdp);
  const columns = await evaluate(cdp, `[...document.querySelectorAll('#learn-then-now tbody tr')].map((row) =>
    [...row.querySelectorAll('td')].map((cell) => cell.textContent.trim()))`);
  const statuses = { Living: 'Living', NaturalDead: 'Died naturally', Felled: 'Felled' };
  const formatted = (picture) => [String(picture.year), statuses[picture.tree.status], picture.tree.dbhCm.toFixed(1) + ' cm',
    picture.tree.heightM.toFixed(1) + ' m', picture.tree.crownRadiusM.toFixed(1) + ' m',
    picture.summary.averageDbhCm.toFixed(1) + ' cm', picture.summary.basalAreaM2PerHa.toFixed(1) + ' m²/ha',
    String(picture.summary.livingCount), String(picture.summary.cropTreeCount)];
  const plain = await textOf(cdp, '#learn-then-now');
  check(JSON.stringify(columns.map((row) => row[0])) === JSON.stringify(formatted(then)) &&
    JSON.stringify(columns.map((row) => row[1])) === JSON.stringify(formatted(current)) &&
    !/[→↑↓]|grew by|change of|\bdelta\b/i.test(plain), 'R22 Then and Now match both engine pictures with no delta text', columns);
}

async function group3(cdp, audit) {
  await openGuided(cdp);
  await openLearn(cdp);
  await flexFit(cdp, 'opening Chapter 1');
  // UI Redesign Slice 2: New Woodland and Saves live in the Starting Menu (Menu button); Navigator, Trees, Results and Details
  // behind the panel's More tab; Skip to Review in the Advance Year menu; Learn is the top-bar button.
  // Slice 2 review R3: Inspect Cell stays in the tools rail; Skip to Review stays in the Advance Year menu (checked below with
  // that menu open).
  const keep = ['#year-value', '#stand-chip', '#menu-open', '#history-open', '#learn-open', '#advance', '#workplan-open',
    '[data-pane-button=tree]', '[data-pane-button=plan]', '#side-more', '[data-lens-btn=woodland]', '[data-lens-btn=trees]', '#mode-cell'];
  const hide = ['#inspect-open', '#mode-plant', '#mode-spot', '[data-pane-button=navigator]',
    '[data-pane-button=trees]', '[data-pane-button=history]', '[data-pane-button=details]', '[data-lens-btn=regeneration]',
    '[data-lens-btn=harvesting]', '[data-lens-btn=habitat]'];
  check((await Promise.all(keep.map((selector) => visible(cdp, selector)))).every(Boolean) &&
    !(await Promise.all(hide.map((selector) => visible(cdp, selector)))).some(Boolean), 'R12 Chapter 1 keeps the prescribed controls visible');
  await click(cdp, '#advance-more');
  check(await visible(cdp, '#skip-review'), 'R12 Skip to Review is in the Advance Year menu during Chapter 1');
  await pressKey(cdp, 'Escape');
  // UI Redesign Slice 2 locked lens rule: a number key never switches to a lens Chapter 1 keeps hidden.
  await pressKey(cdp, '3');
  check(!(await visible(cdp, '[data-lens-btn=regeneration]')) && await visible(cdp, '[data-lens-btn=woodland][aria-pressed=true]'),
    'R12 key 3 does not switch to the hidden Regeneration lens in Chapter 1');
  await pressKey(cdp, '1');
  // Show all controls / Simplify again now sit in the lessons list (Learn), beside Pause this lesson.
  await click(cdp, '#tutorial-menu-show-all');
  await flexFit(cdp, 'all controls shown');
  check((await progressOf(cdp)).simplifyOverride === true && await visible(cdp, '[data-lens-btn=habitat]'), 'R12 Show all controls reveals every lens');
  await click(cdp, '#tutorial-menu-show-all');
  check((await progressOf(cdp)).simplifyOverride === false && !(await visible(cdp, '[data-lens-btn=habitat]')), 'R12 Simplify again restores the focused workspace');
  await click(cdp, '#tutorial-menu-show-all');
  const guided = await layoutMetrics(cdp);
  await click(cdp, '#tutorial-menu-pause');
  const paused = await flexFit(cdp, 'paused');
  check(Math.abs(guided.headerH - paused.headerH) <= 1 && Math.abs(guided.noticeH - paused.noticeH) <= 1 &&
    !(await visible(cdp, '#tutorial-prompt')), 'R09 prompt changes neither header nor notice height', { guided, paused });
  await click(cdp, '[data-tutorial-start=' + S(CHAPTER) + ']');
  await click(cdp, '#tutorial-menu-show-all');
  await showHow(cdp, 'observe');
  await continueStep(cdp, 'observe');
  check((await paneOf(cdp)) === 'learn', 'R11 Continue leaves Learn active');
  await showHow(cdp, 'trees');

  await toggleLegend(cdp);
  // Open the existing layers together without an outside click dismissing the popover.
  await evaluate(cdp, `(async () => {
    const { openExplain } = await import(new URL('multi/dom.js', location.href));
    const trigger = document.querySelector('[data-explain="lenses-tools"]');
    trigger.focus();
    openExplain(trigger, true);
    document.getElementById('saves-dialog').showModal();
  })()`);
  const afterOpen = await chapter(cdp);
  const beforeEscape = await currentPlay(cdp);
  await pressKey(cdp, 'Escape');
  let layers = await escapeLayers(cdp);
  check(!layers.dialog && layers.explanation, 'R14 Escape dismisses the dialog before an explanation', layers);
  await pressKey(cdp, 'Escape');
  layers = await escapeLayers(cdp);
  check(!layers.explanation && layers.spotlight, 'R14 Escape dismisses the explanation before the spotlight', layers);
  await pressKey(cdp, 'Escape');
  layers = await escapeLayers(cdp);
  check(!layers.spotlight && layers.legend, 'R14 Escape dismisses the spotlight before the full legend', layers);
  await pressKey(cdp, 'Escape');
  layers = await escapeLayers(cdp);
  check(!layers.legend && JSON.stringify(afterOpen) === JSON.stringify(await chapter(cdp)) &&
    JSON.stringify(beforeEscape) === JSON.stringify(await currentPlay(cdp)), 'R14 Escape leaves the tutorial and Work Plan unchanged', layers);
  if (layers.explanation) await click(cdp, '#explain-close');
  if (layers.legend) await toggleLegend(cdp);

  await continueStep(cdp, 'trees');
  await showHow(cdp, 'crop');
  const starter = await viewOf(cdp);
  const [rack1, rack2] = starter.view.areas.map((area) => area.areaId);
  const focal = await chooseNear(cdp, rack1, 5, 7);
  const fold = await treeFold(cdp);
  check(fold.ok, 'R14 Crop action, ranks 1–5 and Add all fit without scrolling', fold);
  await shot(cdp, 'tree-fold');
  await click(cdp, '#history-open');
  const historyLayers = await escapeLayers(cdp);
  if (historyLayers.spotlight) await pressKey(cdp, 'Escape');
  await pressKey(cdp, 'Escape');
  layers = await escapeLayers(cdp);
  check(!layers.history && await selectedTree(cdp) === focal, 'R14 Escape dismisses History before tree selection', { before: historyLayers, after: layers });
  if (layers.history) await click(cdp, '#history-close');
  await holdCompetition(cdp);
  await click(cdp, '#crop-button');
  await waitStep(cdp, 'competitors');
  check((await paneOf(cdp)) === 'tree', 'R11 marking the first Crop Tree leaves Tree active');
  const marked = await viewOf(cdp);
  const then = treePicture(marked, rack1, focal);
  const captured = (await chapter(cdp)).thenSnapshot;
  check(captured?.treeId === focal && JSON.stringify(captured.then) === JSON.stringify(then), 'R22 Then copies the engine picture at the first Crop mark', captured);
  await showHow(cdp, 'competitors');
  await waitFor(cdp, "typeof window.releaseTutorialCompetition === 'function'", 'engine competition response is ready');
  await evaluate(cdp, 'window.releaseTutorialCompetition()');
  await waitStep(cdp, 'mark');
  check((await paneOf(cdp)) === 'tree', 'R11 competitor read does not steal the pane');
  await showHow(cdp, 'mark');
  await queueCompetitors(cdp, 2);
  await showHow(cdp, 'wave1');
  const waves = [
    [[rack2, 25, 7], [rack1, 15, 7], [rack2, 35, 7]],
    [[rack1, 5, 19], [rack2, 25, 19], [rack1, 15, 19], [rack2, 35, 19]],
    [[rack1, 5, 31], [rack2, 25, 31], [rack1, 15, 31], [rack2, 35, 31]],
  ];
  const chosenAt = [{ point: [rack1, 5, 7], id: focal }];
  async function markAndRelease(point, count) {
    const id = await chooseNear(cdp, ...point);
    await click(cdp, '#crop-button');
    await queueCompetitors(cdp, count);
    chosenAt.push({ point, id });
  }
  for (const point of waves[0]) await markAndRelease(point, 2);
  await showHow(cdp, 'execute1');
  await executeWave(cdp, 1, 4, 'advance1');
  await advanceToReview(cdp, 'advance1', 'compare1');
  await showHow(cdp, 'compare1');
  await compareThenNow(cdp, then, treePicture(await viewOf(cdp), rack1, focal));
  await shot(cdp, 'then-now-review-one');
  const hashes = await saveAndReload(cdp, 'compare1');
  await compareThenNow(cdp, then, treePicture(await viewOf(cdp), rack1, focal));
  await continueStep(cdp, 'compare1');
  for (const wave of [2, 3]) {
    await showHow(cdp, 'wave' + wave);
    const count = wave === 2 ? 2 : 1;
    const before = (await viewOf(cdp)).view;
    const replacements = new Map();
    for (const { point, id } of chosenAt) {
      const area = before.areas.find((rack) => rack.areaId === point[0]);
      replacements.set(JSON.stringify(point), { point, needed: !area.cropTreeIds.includes(id) });
    }
    for (const point of waves[wave - 1]) await markAndRelease(point, count);
    for (const replacement of replacements.values()) {
      if ((await viewOf(cdp)).view.woodlandSummary.cropTreeCount >= wave * 4) break;
      if (replacement.needed) await markAndRelease(replacement.point, 1);
    }
    const next = wave === 2 ? 'advance2' : 'finalReview';
    await executeWave(cdp, wave, wave * 4, next);
    await flexFit(cdp, next);
    await advanceToReview(cdp, next, wave === 2 ? 'wave3' : null);
  }
  const complete = await chapter(cdp);
  check(complete.completed && JSON.stringify(complete.completedStepIds) === JSON.stringify(CHAPTER_STEPS),
    'R20 completed Chapter 1 through all 13 engine-driven and explicit reading steps', complete.completedStepIds);
  await click(cdp, '#history-open');
  await waitFor(cdp, "document.querySelector('#history-year-list [data-history-year]')", 'recorded history');
  const firstYear = '#history-year-list [data-history-year="0"]';
  if (!(await visible(cdp, firstYear))) {
    await click(cdp, '#history-load-older');
    await waitFor(cdp, `document.querySelector(${S(firstYear)})`, 'older History page with Year 0');
  }
  await click(cdp, firstYear);
  await waitFor(cdp, "document.querySelector('#history-detail-pane [data-history-section=work-executed]')", 'Year 0 history');
  await shot(cdp, 'final-history');
  await click(cdp, '#history-close');
  await compareThenNow(cdp, then, treePicture(await viewOf(cdp), rack1, focal));

  await newWoodland(cdp, 'ma-1');
  await openLearn(cdp);
  check(await visible(cdp, '[data-then-now=other]') && !(await visible(cdp, '[data-then-now=table]')),
    'R22 a different woodland identity shows the mismatch message and no numbers');
  await evaluate(cdp, "localStorage.setItem('test-tutorial-sentinel', 'keep')");
  await click(cdp, '#tutorial-reset');
  await click(cdp, '#tutorial-reset-do');
  check(await progressOf(cdp) === null && await evaluate(cdp, "localStorage.getItem('test-tutorial-sentinel')") === 'keep',
    'R06 Reset removes only the tutorial key');
  const after = slotHashes();
  check(JSON.stringify(hashes) === JSON.stringify(after), 'R07 every save slot SHA-256 is unchanged after progress, load and Reset', after);
  await evaluate(cdp, "localStorage.setItem('ccf.multi.tutorial.v1', '{')");
  const blocked = await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source:
    "const writeStorage = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key === 'ccf.multi.tutorial.v1') throw new Error('blocked by Edge driver'); return writeStorage.call(this, key, value); };" });
  await reload(cdp);
  await openStartMenu(cdp);
  check(true, 'R06 the Starting Menu opens after invalid storage');
  await click(cdp, '#start-controls');
  await continueStep(cdp, 'select-rack');
  await waitStep(cdp, 'lenses-tools');
  check(await visible(cdp, '#learn-storage-note'), 'R06 corrupt and blocked storage leave a working in-memory tutorial');
  await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: blocked.identifier });
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0, 'no console errors or failed requests', [audit.consoleIssues, audit.badNetwork]);
}

const WORDING_RULE = /\b(?:gameplay calibration|engine read[ -]?out|Hegyi(?: competition(?: index)?| CI)|(?:not (?:calibrated )?PAR)|Part 2 (?:feature )?slots?|(?:Storm|Adult|Crown|Mortality|Regeneration)Model\s+[0-9]|model(?:s:?| tuple)\s+[0-9](?:\/[0-9])+|unity-k10a10(?:-decoupled-v1)?|WorkPlanOpen|StandCannotAdvance|ReachedReviewYear|InvalidTargetYear|CancelledBetweenYears|AnnualStepRefused)\b/i;
const RAW_PROVENANCE = /\b(?:RECORDED|CURRENT|DERIVED|RECONSTRUCTED|SESSION-ONLY|NOT RECORDED)\b/;
// R19 (repair F1/F6): no live "lane"/"lanes" wording in any scanned stage, at any woodland size. Allow-list: none.
const LANE_WORD = /\blanes?\b/i;

async function auditText(cdp, stage, isStarter) {
  const values = await evaluate(cdp, `(() => {
    const rows = [];
    const live = (node) => !node.closest('script, style, template, [hidden], dialog:not([open])') &&
      !node.closest('[data-history-section="not-recorded"] details') &&
      node.checkVisibility({ checkVisibilityCSS: true });
    const describe = (node) => node.id ? '#' + node.id : node.localName + (node.className.baseVal || typeof node.className === 'string' && node.className ? '.' + (node.className.baseVal || node.className) : '');
    for (const node of document.querySelectorAll('body *')) {
      const descriptiveSvg = (node.localName === 'title' || node.localName === 'desc') && Boolean(node.ownerSVGElement);
      if (!live(descriptiveSvg ? node.parentElement : node)) continue;
      for (const attr of ['title', 'aria-label']) if (node.hasAttribute(attr)) rows.push([describe(node) + '@' + attr, node.getAttribute(attr)]);
      for (const child of node.childNodes) if (child.nodeType === Node.TEXT_NODE && child.data.trim()) rows.push([describe(node), child.data.trim()]);
    }
    return rows;
  })()`);
  const forbidden = values.filter(([, word]) => WORDING_RULE.test(word) || RAW_PROVENANCE.test(word) ||
    (isStarter && /\bLane [AB]\b/.test(word)) || LANE_WORD.test(word));
  check(forbidden.length === 0, 'R23 clean text, title, aria-label and SVG wording in ' + stage, forbidden);
  if (forbidden.length) log('WORDING ' + JSON.stringify({ stage, forbidden }));
}

async function auditExplanations(cdp, opened, stage, starter) {
  const ids = await evaluate(cdp, `[...new Set([...document.querySelectorAll('[data-explain]')]
    .filter((node) => node.checkVisibility() && !node.closest('details:not([open])')).map((node) => node.dataset.explain))]`);
  for (const id of ids.filter((id) => !opened.has(id))) {
    const found = await evaluate(cdp, `(() => {
      const button = [...document.querySelectorAll('[data-explain]')].find((node) => node.dataset.explain === ${S(id)} &&
        node.checkVisibility() && !node.closest('details:not([open])'));
      if (!button) return false;
      button.dataset.tutorialTestExplanation = 'yes';
      return true;
    })()`);
    if (!found) throw new Error('No visible explanation trigger for ' + id);
    await click(cdp, '[data-tutorial-test-explanation=yes]');
    await waitFor(cdp, "!document.getElementById('explain-popover').hidden", 'explanation ' + id);
    await auditText(cdp, stage + ' explanation ' + id, starter);
    await pressKey(cdp, 'Escape');
    await evaluate(cdp, `document.querySelector('[data-tutorial-test-explanation]')?.removeAttribute('data-tutorial-test-explanation')`);
    opened.add(id);
  }
}

async function auditWoodland(cdp, stage, starter) {
  const opened = new Set();
  await auditText(cdp, stage + ' initial map', starter);
  const p = await viewOf(cdp);
  const area = p.view.areas[0];
  const trees = await pickTrees(cdp, area.areaId);
  await clickCrown(cdp, trees[0].id);
  await toggleLegend(cdp);
  await auditText(cdp, stage + ' full legend and Tree pane', starter);
  await pressKey(cdp, 'Escape');
  if (await visible(cdp, '#legend-panel')) await toggleLegend(cdp);
  for (const lens of ['woodland', 'trees', 'regeneration', 'harvesting', 'habitat']) {
    await click(cdp, '[data-lens-btn=' + S(lens) + ']');
    const slots = '#lens-slots-details';
    if (await visible(cdp, slots) && !(await evaluate(cdp, `document.querySelector(${S(slots)}).open`))) {
      await click(cdp, '#lens-slots-summary');
    }
    // UI Redesign Slice 2: the lenses-vs-tools explanation and the overlay legend sit in the Overlays and Map Key pop-ups.
    // Slice 3: the two cards open one at a time, so each is opened and audited in turn.
    for (const [panel, toggle] of [['overlays-panel', '#overlays-toggle'], ['map-key-panel', '#map-key-toggle']]) {
      if (await evaluate(cdp, `document.getElementById(${S(panel)}).hidden`)) await click(cdp, toggle);
      await auditText(cdp, stage + ' ' + lens + ' lens · ' + panel, starter);
      await auditExplanations(cdp, opened, stage, starter);
    }
  }
  for (const pane of ['navigator', 'trees', 'history', 'details', 'learn', 'plan']) {
    await openPane(cdp, pane);
    if (pane === 'details') await waitFor(cdp, "document.getElementById('structure-content').textContent.includes('Whole woodland')", 'Details readings');
    await auditText(cdp, stage + ' ' + pane + ' pane', starter);
    await auditExplanations(cdp, opened, stage, starter);
  }
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent === '1'", 'history event for wording scan');
  await click(cdp, '#history-open');
  await waitFor(cdp, "document.querySelector('[data-history-year=\"0\"]')", 'Year 0 History row');
  await click(cdp, '[data-history-year="0"]');
  await waitFor(cdp, "document.querySelector('[data-history-section=not-recorded]')", 'History disclosures');
  await auditText(cdp, stage + ' History drawer and year detail', starter);
  await click(cdp, '#history-close');
  await fromMenu(cdp, '#woodland-open');
  await waitFor(cdp, "document.querySelector('input[name=woodland-choice]:checked')", 'woodland options');
  await auditText(cdp, stage + ' New Woodland presets', starter);
  // Custom Woodland Builder Part 2 names its radios woodland-choice-<value>.
  await click(cdp, '#woodland-choice-custom');
  await waitFor(cdp, "document.querySelector('#woodland-preview .woodland-preview-title')", 'custom woodland preview');
  await auditText(cdp, stage + ' New Woodland custom preview', starter);
  await click(cdp, '#woodland-cancel');
  await leaveMenu(cdp);
  const expected = ['lenses-tools', 'hegyi-ci', 'work-plan-gate', 'modelled-light', 'navigator-scope'];
  if (starter) expected.push('harvest-floor', 'felling-choices');
  check(expected.every((id) => opened.has(id)), 'R23 each available explanation opened in ' + stage, [...opened]);
}

// Repair F1/F6 (R19): a 5-rack Forest Maker woodland. Every surface that names racks says "Rack N"/"racks": the New
// Woodland preset titles and preview, the map subtitle on an outer and an interior rack, the mini-map, the announcement
// banner, the panes and the Saved-games load receipt.
async function auditFiveRacks(cdp) {
  await fromMenu(cdp, '#woodland-open');
  await waitFor(cdp, "document.getElementById('woodland-dialog').open && document.querySelector('input[name=woodland-choice]:checked')", 'woodland options');
  await click(cdp, 'input[name="woodland-choice"][value="preset:fm-064-sitka-edge-broadleaves-v1"]');
  await waitFor(cdp, "document.querySelector('#woodland-preview .woodland-preview-title')?.textContent.includes('5 racks')", '5-rack preset preview');
  const presetTitles = await evaluate(cdp, `[...document.querySelectorAll('#woodland-choices .woodland-choice strong')].map((n) => n.textContent)`);
  check(presetTitles.includes('0.64 ha Sitka + edge broadleaves (5 racks)') && presetTitles.includes('0.64 ha pure Sitka control (5 racks)') &&
    !presetTitles.some((t) => LANE_WORD.test(t)), 'R19 New Woodland preset titles say racks', presetTitles);
  const preview = await textOf(cdp, '#woodland-preview');
  check(preview.includes('USE ALL RACKS') && preview.includes('STAY PER RACK') && preview.includes('NOT A SURVEYED IRISH FOREST') &&
    !LANE_WORD.test(preview), 'R19 5-rack preview keeps the Forest Maker disclosure with rack wording', preview);
  await auditText(cdp, 'New Woodland 5-rack preset', false);
  await click(cdp, '#woodland-create');
  if (await visible(cdp, '#woodland-confirm-discard')) await click(cdp, '#woodland-confirm-discard');
  await waitIdle(cdp);
  await waitFor(cdp, `document.querySelectorAll('#lane-borders [data-lane-border]').length >= 2`, 'multi-lane map', 30000);
  await waitFor(cdp, "(document.getElementById('announce').textContent || '').startsWith('Started new woodland')", 'new-woodland announcement');
  const announced = await textOf(cdp, '#announce');
  check(announced.includes('5 racks') && !LANE_WORD.test(announced), 'R19 new-woodland announcement says racks', announced);
  const subtitle1 = await textOf(cdp, '#map-subtitle');
  // Unified rack screen (CCF-2D-CROWNUI) subtitle: "Rack N focused · K of M racks shown · …".
  check(/^Rack 1 focused · [0-9] of 5 racks shown · /.test(subtitle1), 'R19 5-rack map subtitle names Rack 1 (outer rack)', subtitle1);
  const mini = await evaluate(cdp, `({ title: document.querySelector('.minimap-title')?.textContent || '',
    aria: document.querySelector('.minimap-svg')?.getAttribute('aria-label') || '',
    pills: [...document.querySelectorAll('.minimap-label')].map((n) => n.textContent) })`);
  check(mini.title === 'Woodland (5 racks)' && mini.aria.startsWith('Whole woodland mini-map (5 racks; showing ') &&
    JSON.stringify(mini.pills) === '["R1","R2","R3","R4","R5"]', 'R19 mini-map title, label and pills use racks', mini);
  const third = (await viewOf(cdp)).view.areas[2].areaId;
  await click(cdp, `[data-minimap-lane=${S(third)}]`);
  await waitFor(cdp, `(document.getElementById('map-subtitle').textContent || '').startsWith('Rack 3 focused · ')`, 'Rack 3 subtitle', 30000);
  const subtitle3 = await textOf(cdp, '#map-subtitle');
  check(/^Rack 3 focused · [0-9] of 5 racks shown · /.test(subtitle3), 'R19 5-rack map subtitle names Rack 3 (interior rack)', subtitle3);
  await auditText(cdp, '5-rack woodland map', false);
  for (const pane of ['navigator', 'plan', 'details', 'learn']) {
    await openPane(cdp, pane);
    await auditText(cdp, '5-rack woodland ' + pane + ' pane', false);
  }
  const slot = 'repair-five-racks';
  await fromMenu(cdp, '#saves-open');
  await typeInto(cdp, '#save-slot', slot);
  await click(cdp, '#save-do');
  await waitFor(cdp, `document.querySelector('[data-load="${slot}"]')`, '5-rack save row');
  await click(cdp, '[data-load=' + S(slot) + ']');
  await click(cdp, '#load-do');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open && document.getElementById('alert').textContent.includes('Loaded')", '5-rack woodland loaded', 30000);
  const receipt = await textOf(cdp, '#alert');
  check(receipt.includes('all 5 racks restored') && !LANE_WORD.test(receipt), 'R19 Saved-games load receipt says racks', receipt);
  await auditText(cdp, '5-rack load receipt', false);
}

// Repair F2 (R23): both directions of the Money confirmation dialog show plain wording, with no provenance token.
async function auditMoneyDialog(cdp) {
  const readDialog = () => evaluate(cdp, `['economy-toggle-title', 'economy-toggle-text', 'economy-toggle-warning', 'economy-toggle-note', 'economy-toggle-confirm']
    .map((id) => document.getElementById(id).textContent).join(' | ')`);
  await waitFor(cdp, "document.getElementById('economy-toggle-label').textContent.trim() === 'Money: On'", 'Money On before the toggle');
  await openDetailsDialog(cdp);
  await click(cdp, '#economy-toggle');
  await waitFor(cdp, "document.getElementById('economy-toggle-dialog').open", 'Money Off confirmation');
  const offText = await readDialog();
  check(offText.includes('This session will have no cash figures: cash, costs and timber income are not recorded.') &&
    !RAW_PROVENANCE.test(offText) && !WORDING_RULE.test(offText), 'R23 Money Off confirmation uses plain wording', offText);
  await auditText(cdp, 'Money Off confirmation', false);
  await click(cdp, '#economy-toggle-confirm');
  await waitFor(cdp, "!document.documentElement.classList.contains('busy') && !document.getElementById('economy-toggle-dialog').open && document.getElementById('economy-toggle-label').textContent.trim() === 'Money: Off'", 'Money Off session', 30000);
  await openDetailsDialog(cdp);
  await click(cdp, '#economy-toggle');
  await waitFor(cdp, "document.getElementById('economy-toggle-dialog').open", 'Money On confirmation');
  const onText = await readDialog();
  check(onText.includes('Turn Money On') && !RAW_PROVENANCE.test(onText) && !WORDING_RULE.test(onText),
    'R23 Money On confirmation uses plain wording', onText);
  await auditText(cdp, 'Money On confirmation', false);
  await click(cdp, '#economy-toggle-cancel');
  await waitFor(cdp, "!document.getElementById('economy-toggle-dialog').open", 'Money dialog closed');
}

async function group4(cdp, audit) {
  await openStartMenu(cdp);
  await auditText(cdp, 'Starting Menu choices', false);
  // The default woodland behind the menu: Just Show Me the Controls opens it with every control (the old "Start without
  // guidance" choice is retired); the controls lesson is then paused so the audit sees the plain workspace.
  await click(cdp, '#start-controls');
  await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  await openLearn(cdp);
  if (await visible(cdp, '#tutorial-menu-pause')) await click(cdp, '#tutorial-menu-pause');
  const served = await evaluate(cdp, `(async () => {
    const root = new URL('multi/tutorial/', location.href);
    const files = ['runner.js', 'checks.js', 'curriculum.js', 'persistence.js', 'lessons/controls.js',
      'lessons/01-reading-releasing.js', 'lessons/02-next-generation.js', 'lessons/03-timber-habitat.js',
      'lessons/04-whole-woodland.js'];
    return await Promise.all(files.map(async (file) => {
      const response = await fetch(new URL(file, root));
      return [file, response.status, response.headers.get('content-type')];
    }));
  })()`);
  check(served.every(([, status, type]) => status === 200 && type.startsWith('text/javascript')), 'R02 all nine files serve 200 text/javascript', served);
  await auditWoodland(cdp, 'default woodland', false);
  await openLearn(cdp);
  await click(cdp, '#tutorial-reset');
  await click(cdp, '#tutorial-reset-do');
  await reload(cdp);
  await openStartMenu(cdp);
  await click(cdp, '#start-guided');
  await waitFor(cdp, "document.getElementById('woodland-dialog').open && !document.getElementById('woodland-confirm-box').hidden", 'guided discard');
  await click(cdp, '#woodland-confirm-discard');
  await waitIdle(cdp);
  await openLearn(cdp);
  await click(cdp, '#tutorial-menu-show-all');
  // The retired area switch's rack names now live on the map's rack pills and the mini-map.
  const labels = await evaluate(cdp, `[...document.querySelectorAll('.minimap-label')].map((node) => node.textContent)`);
  check(JSON.stringify(labels) === '["R1","R2"]', 'R19 starter mini-map names Rack 1 and Rack 2 (R1, R2)', labels);
  await auditWoodland(cdp, 'starter woodland', true);
  await continueStep(cdp, 'observe');
  await continueStep(cdp, 'trees');
  await waitStep(cdp, 'crop');
  await click(cdp, '#learn-step .tutorial-why summary');
  const teaching = new Set();
  await auditExplanations(cdp, teaching, 'Crop step', true);
  check(teaching.has('crop-tree'), 'R23 Crop Tree explanation opened from Learn', [...teaching]);
  await shot(cdp, 'wording-reviewed');
  await auditFiveRacks(cdp);
  await shot(cdp, 'wording-five-racks');
  await auditMoneyDialog(cdp);
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0, 'no console errors or failed requests', [audit.consoleIssues, audit.badNetwork]);
}

async function main() {
  if (!url) throw new Error('--url is required');
  mkdirSync(out, { recursive: true });
  const { cdp, child, profile } = await launch();
  try {
    await openPage(cdp);
    const audit = makeAuditor(cdp);
    audit.collect(true);
    if (mode === 'smoke') await groupSmoke(cdp, audit);
    else if (mode === 'guided-smoke') await groupGuidedSmoke(cdp, audit);
    else if (mode === 'group1') await group1(cdp, audit);
    else if (mode === 'group2') await group2(cdp, audit);
    else if (mode === 'group3') await group3(cdp, audit);
    else if (mode === 'group4') await group4(cdp, audit);
    else throw new Error('unknown mode ' + mode);
  } catch (error) {
    failures++;
    log(`FAIL ${vpLabel} ${tag}/${mode}: driver error: ${error.message}`);
    try { await shot(cdp, 'error'); } catch { /* ignore */ }
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  log(`SUMMARY ${vpLabel} ${tag}/${mode}: ${passes} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
