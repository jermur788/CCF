// CCF Multi 2D — Playable Milestone 10 Part 1 (guided tutorial) real-browser acceptance driver (Microsoft Edge over CDP).
// Groups (plan §6.1): 1 opening/controls/starter, 2 ruler/ring/numbers, 3 Chapter 1 loop + layout, 4 wording.
// Test code may compute oracles (spec R17); the product UI may not. The CDP harness is adapted from
// tests/map-first-lenses-ui/drive-map-first-lenses.mjs.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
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
  await waitFor(cdp, `document.getElementById('year-value') && document.getElementById('year-value').textContent !== '–'`, 'first view');
}

async function reload(cdp) {
  await cdp.send('Page.navigate', { url });
  await waitFor(cdp, `document.getElementById('year-value') && document.getElementById('year-value').textContent !== '–'`, 'view after reload');
  await sleep(250);
}

// ---- smoke (T-06) ----------------------------------------------------------------------------------------------------
async function groupSmoke(cdp, audit) {
  await waitFor(cdp, `document.getElementById('tutorial-opening').open`, 'opening modal');
  const labels = await evaluate(cdp, `[...document.querySelectorAll('[data-tutorial-opening]')].map((b) => b.textContent.trim())`);
  check(labels.length === 3, 'opening modal shows three choices', labels);
  await click(cdp, '[data-tutorial-opening="none"]');
  check(!(await evaluate(cdp, `document.getElementById('tutorial-opening').open`)), 'Start without guidance closes the modal');
  await click(cdp, '[data-pane-button="learn"]');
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
  await waitFor(cdp, `document.getElementById('tutorial-opening').open`, 'opening modal');
  await click(cdp, '[data-tutorial-opening="guided"]');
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
const OPENING_LABELS = ['Guide me through transforming a small woodland', 'Just show me the controls', 'Start without guidance'];
const stepIdOf = (cdp) => evaluate(cdp, `document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null`);
const selectedTree = (cdp) => textOf(cdp, '#insp-id');

async function waitStep(cdp, stepId, timeoutMs = 30000) {
  await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') === ${S(stepId)}`, 'tutorial step ' + stepId, timeoutMs);
}

async function openLearn(cdp) {
  if ((await paneOf(cdp)) !== 'learn') await click(cdp, '[data-pane-button="learn"]');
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
    const header = document.querySelector('.topbar').getBoundingClientRect();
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
  return selectedTree(cdp);
}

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
  await waitFor(cdp, `document.getElementById('tutorial-opening').open`, 'opening modal');
  const labels = await evaluate(cdp, `[...document.querySelectorAll('[data-tutorial-opening]')].map((b) => b.textContent.trim())`);
  check(JSON.stringify(labels) === JSON.stringify(OPENING_LABELS), 'R08 opening shows the three exact choices', labels);
  const dialogText = await textOf(cdp, '#tutorial-opening');
  check(!/beginner|expert/i.test(dialogText), 'R08 no Beginner/Expert wording', dialogText);
  await click(cdp, '[data-tutorial-opening="none"]');
  check(!(await evaluate(cdp, `document.getElementById('tutorial-opening').open`)) && (await progressOf(cdp)).opening === 'none',
    'R08 Start without guidance closes the modal and records it');
  check((await progressOf(cdp)).activeLessonId === null, 'R08 Start without guidance starts nothing');
  await reload(cdp);
  await sleep(500);
  check(!(await evaluate(cdp, `document.getElementById('tutorial-opening').open`)), 'R08 modal stays closed after reload');

  await openLearn(cdp);
  await click(cdp, '#tutorial-reset');
  await click(cdp, '#tutorial-reset-do');
  check((await evaluate(cdp, `localStorage.getItem('ccf.multi.tutorial.v1')`)) === null, 'R06 Reset removes the tutorial key');
  await reload(cdp);
  await waitFor(cdp, `document.getElementById('tutorial-opening').open`, 'opening modal after reset', 10000);
  check(true, 'R08 Reset makes the opening reappear on the next load');

  // Controls path on the default woodland.
  const before = (await viewOf(cdp)).view;
  await click(cdp, '[data-tutorial-opening="controls"]');
  await continueStep(cdp, 'select-rack');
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
  await waitFor(cdp, `document.getElementById('tutorial-opening').open`, 'opening modal');
  await click(cdp, '[data-tutorial-opening="guided"]');
  await waitFor(cdp, `document.getElementById('woodland-dialog').open && !document.getElementById('woodland-confirm-box').hidden`, 'discard confirmation', 20000);
  check(true, 'R08 Guide me with unsaved progress shows the existing discard confirmation');
  await click(cdp, '#woodland-confirm-cancel');
  await click(cdp, '#woodland-cancel');
  const declined = (await viewOf(cdp)).view;
  check(declined.sessionId === after.sessionId && declined.source.ecologicalYear === after.source.ecologicalYear,
    'R08 declining the discard leaves the active woodland untouched');
  check((await progressOf(cdp)).activeLessonId === '01-reading-releasing', 'R08 the lesson waits (Chapter 1 active)');
  await openLearn(cdp);
  await waitFor(cdp, `document.getElementById('tutorial-create-starter') === null || true`, 'learn');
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
    p.recipe.speciesMix === 'PureSitka', 'R18 server echoes the starter recipe', p.recipe);
  log('RECIPE ' + JSON.stringify(p.recipe));
  const eco = p.stage4 && p.stage4.jayWindstorms ? p.stage4.jayWindstorms.options : null;
  log('NATURAL ' + JSON.stringify(eco) + ' deadwood=' + JSON.stringify(Boolean(p.stage4 && p.stage4.deadwoodLifecycle)));
  check(!p.stage4 || !p.stage4.deadwoodLifecycle, 'R18 standing deadwood off');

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
  await waitFor(cdp, `document.getElementById('tutorial-opening').open`, 'opening modal');
  await click(cdp, '[data-tutorial-opening="guided"]');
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
  await click(cdp, `[data-area=${S(rack2.areaId)}]`);
  await sleep(300);
  const xs2 = await rulerLabels(cdp, 'x');
  check(JSON.stringify(xs2) === '["20 m","30 m","40 m"]', 'R15 Rack 2 north ruler reads 20/30/40 m (world coordinates)', xs2);
  await click(cdp, `[data-area=${S(rack1.areaId)}]`);
  await sleep(300);

  // Header numbers vs the engine summary and an independent oracle from the trees list.
  const s = p.view.woodlandSummary;
  const chip = await textOf(cdp, '#stand-chip');
  const expected = 'Avg DBH ' + s.averageDbhCm.toFixed(1) + ' cm · BA ' + s.basalAreaM2PerHa.toFixed(1) + ' m²/ha';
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
  check(second !== first && second !== '', 'R16 a click inside the ring selects the clicked tree', [first, second, near.id]);
  await click(cdp, '[data-pane-button="tree"]');
  await click(cdp, '#crop-button');
  await waitStep(cdp, 'competitors');
  await sleep(300);
  check((await ringCount()) === 1, 'R16 ring present for a selected Crop Tree');
  const third = trees.find((t) => t.id !== second && t.id !== first && Math.hypot(t.x - near.x, t.z - near.z) > 9);
  await clickCrown(cdp, third.id);
  check((await ringCount()) === 0, 'R16 ring absent for a non-Crop selection outside Crop selection steps');
  const m = await layoutMetrics(cdp);
  check(m.scrollWidth <= m.innerWidth && m.tabRows === 1, 'R14 no horizontal scroll and one tab row', m);
  await shot(cdp, 'group2-ring');

  // 5-rack preset: the multi-lane renderer also draws the ruler.
  await click(cdp, '#woodland-open');
  await waitFor(cdp, `document.getElementById('woodland-dialog').open && document.querySelector('input[name="woodland-choice"]:checked') !== null`, 'dialog');
  await click(cdp, 'input[name="woodland-choice"][value="preset:fm-064-sitka-edge-broadleaves-v1"]');
  await waitFor(cdp, `!document.getElementById('woodland-create').disabled`, 'create enabled', 20000);
  await click(cdp, '#woodland-create');
  if (await evaluate(cdp, `!document.getElementById('woodland-confirm-box').hidden`)) await click(cdp, '#woodland-confirm-discard');
  await waitIdle(cdp);
  await waitFor(cdp, `document.querySelectorAll('#lane-borders [data-lane-border]').length >= 2`, 'multi-lane map', 30000);
  const multi = await evaluate(cdp, `({ ticks: document.querySelectorAll('#ruler line').length, labels: [...document.querySelectorAll('#ruler text')].map((t) => t.textContent) })`);
  check(multi.ticks > 0 && multi.labels.length > 0, 'R15 ruler present on a 5-rack preset (multi-lane renderer)', multi);
  await shot(cdp, 'group2-multilane');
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
