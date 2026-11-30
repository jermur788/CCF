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
