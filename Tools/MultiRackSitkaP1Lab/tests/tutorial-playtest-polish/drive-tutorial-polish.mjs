// CCF Multi 2D — tutorial content, opening and smooth start (TUTORIAL-POLISH-20261202; INTRO-LAUNCH-FIX-20261204): headless
// Chromium/Edge check for one viewport. Gates (each printed PASS/FAIL with measured numbers; a JSON summary goes to --out,
// outside the repository):
//   G0 Painted introduction dismissal — the page opens on the painted three-page #intro-screen; page 2 shows its painting with
//      NO dotted loop line or return arrow (zero svg/path/polygon in it); the page 2 painting must actually decode within 15 s
//      (img.complete at its natural 2560x1440, the runtime WebP), a reserved but empty image box fails;
//      Continue (opening title), Next, Next, Begin (real hit-tested clicks) close it;
//      afterwards no dialog is open, the alert strip is empty, the page is not busy, New, Saves and Learn are each the
//      top element at their centre and enabled, Saves and New really open their dialogs and close again, and there are zero
//      console/page errors, CSP violations or 404/5xx responses.
//   G1 Start choice — (UI Redesign Slice 2: the #tutorial-opening dialog is retired) Begin opens the Starting Menu directly:
//      the title "Where would you like to begin?", Start Guided Tutorial and the four tiles in order, no page counter
//      ("Page N of M"), no Back or Next, the panel inside the viewport with zero overflow, and zero errors.
//   G2 Smooth start — from the choice page, "Start Guided Tutorial" (a real hit-tested click): sampled on every animation frame (and on
//      every change of its open attribute) until the starter woodland is drawn, #woodland-dialog is never open-and-visible; the
//      step card appears, the woodland has crowns, it IS the lesson's starter woodland (2 racks, seed 20261130), the Step 1
//      card offers no retry, and there are zero console errors / CSP violations / 404 / 5xx responses.
//   G3 Copy — Step 1 read from the rendered step card; the marking and comparison steps read from the served lesson module (dynamic import).
//   G6 Still responsive — after the tutorial launch, Saves and New each open their dialog and close again (real clicks).
// --phase slowboot (INTRO-LAUNCH-FIX-20261204) runs instead:
//   G5 Start during a slow start-up read — CDP Fetch holds the page's first GET api/multi/stand; while it is held the player
//      dismisses the painted introduction, opens Learn and chooses "Start Guided Tutorial" (the page has no woodland read yet).
//      Two sub-cases on two page loads, in this order (both must pass):
//      SUB-CASE 1, in-time release (load 1, fresh session; restored after the second independent review): pending as below;
//        then the read is released about 2 s after the choice and NOTHING else is clicked. The original click alone must
//        create the starter woodland exactly once, drawn before the 30 s deadline at Step 1 (2 racks, seed 20261130), the
//        loading note gone, and on no sampled frame a retry button or a wait note. The no-second-create window (both
//        sub-cases, review repair 3) starts only once the lesson's starter itself is observed (seed 20261130, 2 racks, visible
//        crowns, step card, not busy) and lasts a full >= 2000 ms from that moment, with the POST count sampled at exactly 1.
//      Between them the page itself replaces the starter with the same recipe under seed 20261131 (a start-up read that
//        returns the starter would make the tutorial keep it), clears the browser-local tutorial progress, goes to
//        about:blank, and the read hold is re-armed before the second navigation.
//      SUB-CASE 2, timeout and recovery (load 2): three states, all with the read still held until the last one:
//      pending — the tutorial dock shows "Setting up the tutorial woodland…" (visible, top element at its centre) and ZERO
//        woodland/new POSTs have been sent;
//      timeout — the REAL 30 s wait in tutorial/runner.js runs out (the read is held for longer; no test seam): no earlier
//        than 30 s after the click the dock shows the honest "page was still loading" note and a usable "Create the starter
//        woodland" button (shown, enabled, top element), the pending note is gone and still ZERO POSTs were sent;
//      success — that button (a real click, read still held) shows the pending note again, still with zero POSTs; once the
//        read is released the lesson's starter woodland is created exactly once (a further 2 s brings no second POST) and
//        drawn at Step 1 (2 racks, seed 20261130, no retry button, no wait note, no New Woodland dialog), with zero errors.
//      Before the fix the choice was dropped silently; before the review repair the wait showed nothing and ran out silently.
//      AUDIT (review repair 3): one cumulative audit from before the first navigation to the end of sub-case 2. Console
//      errors, uncaught exceptions, CSP violations, 404/5xx, failed loads, every other HTTP 4xx and the 400/409 network
//      console lines are never removed; load 1, between and load 2 are reported by attribution, and the whole must be empty.
// --phase recovery (Repair 1) runs instead:
//   G4 Start failure recovery — CDP Fetch interception of api/multi/woodland/new: (a) "Start Guided Tutorial" answered by an
//      injected page-server guard refusal (HTTP 409) leaves the alert, Step 1 (a read step) offers "Create the starter
//      woodland" and no New Woodland dialog appears; (b) that retry answered by a dropped connection shows the in-card
//      transport status, is NOT re-sent automatically and opens no dialog; (c) the retry with the server reachable creates the
//      starter woodland and the retry/status disappear.
// Each phase needs a FRESH server session (the runner starts one per viewport and phase). The capability URL is never printed.
// Usage: EDGE=/usr/bin/chromium node drive-tutorial-polish.mjs --url <capability>/multi --out <dir> --viewport 1280x720 [--phase recovery|slowboot]
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const url = opt('url');
const out = opt('out', '.');
const [VW, VH] = opt('viewport', '1920x1080').split('x').map(Number);
const BROWSER = process.env.EDGE || '/usr/bin/chromium';
// Optional reviewer captures (page 3 and the first tutorial screen) into <out>/review/; off by default.
const REVIEW_SHOTS = args.includes('--review-shots');
const PHASE = opt('phase', 'main');
const vp = `${VW}x${VH}`;
const STARTER_RACKS = 2;
const STARTER_SEED = 20261130;
const FIRST_STEP_ID = 'camera';
const STEP1_HEADLINE = 'Observe Your Woodland & Read Stand Numbers';
// UI Redesign Slice 2 + Demo 1 Woodland Builder: the Starting Menu (shown after the painted introduction's Begin).
const OPENING_TITLE = 'Where would you like to begin?';
const START_TILES = ['Woodland Builder', 'Load Saved Woodland', 'Just Show Me the Controls', 'Encyclopedia'];
const UNLOCK_STORAGE_KEY = 'ccf.multi.demo1.builder-unlock.v1';
const UNLOCK_STORAGE_VALUE = 'scenario-1-complete';
const MAX_START_MS = 8000;
const PAGE2_NATURAL = '2560x1440'; // the runtime WebP multi/intro/art/ccf-intro-page-2-2560x1440.webp
// INTRO-LAUNCH-FIX-20261204 review repair: STARTER_WAIT_MS in tutorial/runner.js (asserted by check-intro-contract.mjs).
const STARTER_WAIT_MS = 30000;
const STARTER_LOADING_TEXT = 'Setting up the tutorial woodland…';
const STARTER_WAIT_TEXT = 'The page was still loading, so the tutorial woodland was not created.';

let failures = 0;
const summary = { task: 'TUTORIAL-POLISH-20261202', phase: PHASE, viewport: vp, browser: BROWSER, startedUtc: new Date().toISOString(), gates: {}, info: {} };
const log = (line) => console.log(line);
function gate(id, name, ok, detail, data) {
  log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${id} ${name}: ${detail}`);
  if (!ok) failures++;
  summary.gates[id] = { name, pass: ok, detail, ...(data ? { data } : {}) };
}
const info = (key, line, data) => { log(`INFO [${vp}] ${line}`); summary.info[key] = data === undefined ? line : data; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
      } else if (message.method) { cdp.events.push(message); for (const listener of cdp.listeners) listener(message); }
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
  const profile = join(tmpdir(), 'ccf-tutorial-polish-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(BROWSER, ['--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${VW},${VH}`, '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', detached: false });
  let target = null;
  for (let attempt = 0; attempt < 200 && !target; attempt++) {
    await sleep(100);
    try { target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page'); } catch { /* wait */ }
  }
  if (!target) { try { child.kill('SIGKILL'); } catch { /* ignore */ } throw new Error('browser did not expose a page target'); }
  const version = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json().catch(() => ({}));
  return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), child, profile, version: version.Browser || 'unknown' };
}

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
  throw new Error('timed out waiting for ' + what + (alert ? ' | alert=' + alert : ''));
}
async function mouseAt(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
}
// A real hit-tested click: the element at the click point must be the target (or inside it), so a covered control fails.
async function click(cdp, selector, settleMs = 250) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 20000);
  const rect = await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const top = document.elementFromPoint(x, y);
    return { x, y, ok: r.width > 0 && r.height > 0, hit: Boolean(top && (top === e || e.contains(top))) }; })()`);
  if (!rect || !rect.ok) throw new Error('cannot click ' + selector + ' (not rendered)');
  if (!rect.hit) throw new Error('cannot click ' + selector + ' (covered at its centre)');
  await mouseAt(cdp, rect.x, rect.y);
  if (settleMs) await sleep(settleMs);
}
async function shot(cdp, name) {
  await sleep(400);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(join(out, name), Buffer.from(data.data, 'base64'));
  log('SHOT ' + name);
  summary.screenshots = (summary.screenshots || []).concat(name);
}

function makeAuditor(cdp) {
  const issues = [], csp = [], bad = [];
  // Review repair 3: also kept, for the slow-boot phase only (no other phase asserts on them): every other HTTP 4xx response,
  // and the network console lines for HTTP 400/409 that `issues` deliberately skips (the recovery phase injects a 409).
  const http4xx = [], netExempt = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') issues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') issues.push(JSON.stringify(e.params.args).slice(0, 300));
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
        else if (!(e.params.entry.source === 'network' && /status of (400|409)/.test(txt))) issues.push(txt);
        else netExempt.push(txt.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
      }
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status, u = e.params.response?.url || '';
        if (st === 404 || st >= 500) bad.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
        else if (st >= 400) http4xx.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
    }
    cdp.events.length = 0;
  };
  return { collect, issues, csp, bad, http4xx, netExempt };
}

// Installed before any page script: once armed (__ccfArm, just before the Start click), samples every animation frame and
// every change of #woodland-dialog's open attribute, recording any moment the New Woodland dialog is open AND visible.
const START_PROBE = `(() => {
  const rec = { armed: false, armedAt: 0, frames: 0, openFrames: 0, openVisibleFrames: 0, openMutations: 0, openVisibleMutations: 0,
    firstCrownFrame: null, firstCrownMs: null, loadingSeenFrames: 0, stopped: false, maxBox: null };
  window.__ccfStart = rec;
  const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
    return true; };
  const check = (fromMutation) => {
    const dialogs = ['woodland-dialog', 'demo1-builder'].map((id) => document.getElementById(id)).filter(Boolean);
    const openDialog = dialogs.find((d) => d.open) || null;
    const open = Boolean(openDialog);
    const vis = open && shown(openDialog);
    if (vis) { const r = openDialog.getBoundingClientRect(); rec.maxBox = { w: Math.round(r.width), h: Math.round(r.height) }; }
    if (fromMutation) { if (open) rec.openMutations++; if (vis) rec.openVisibleMutations++; }
    else { if (open) rec.openFrames++; if (vis) rec.openVisibleFrames++; }
  };
  window.__ccfArm = () => { rec.armed = true; rec.armedAt = performance.now(); };
  window.__ccfStop = () => { rec.stopped = true; };
  rec.retrySeenFrames = 0; rec.waitNoteFrames = 0;
  const loop = () => {
    if (rec.armed && !rec.stopped) {
      rec.frames++;
      check(false);
      if (document.querySelector('[data-tutorial-starter-loading]')) rec.loadingSeenFrames++;
      if (document.getElementById('tutorial-create-starter')) rec.retrySeenFrames++;
      if (document.querySelector('[data-tutorial-starter-error="wait"]')) rec.waitNoteFrames++;
      if (rec.firstCrownFrame === null && shown(document.querySelector('#view25d-host canvas'))) {
        rec.firstCrownFrame = rec.frames; rec.firstCrownMs = Math.round(performance.now() - rec.armedAt);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const watch = () => {
    const dialogs = ['woodland-dialog', 'demo1-builder'].map((id) => document.getElementById(id)).filter(Boolean);
    if (!dialogs.length) return false;
    for (const wd of dialogs) new MutationObserver(() => { if (rec.armed && !rec.stopped) check(true); }).observe(wd, { attributes: true, attributeFilter: ['open'] });
    return true;
  };
  if (!watch()) document.addEventListener('DOMContentLoaded', watch, { once: true });
})();`;

// INTRO-LAUNCH-FIX-20261204: the painted introduction, its dismissal, and Learn's single start-choice page.
const SHOWN_JS = `const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
  return true; };`;

// Page 2 of the painted introduction: its painting is there and the dotted loop line / return arrow overlay is not.
const introPage2 = `(() => { ${SHOWN_JS}
  const page = document.querySelector('#intro-screen [data-intro-page="2"]');
  const art = page ? page.querySelector('img.art[data-intro-art="2"]') : null;
  return { found: Boolean(page), shown: shown(page), artShown: shown(art), artComplete: Boolean(art && art.complete),
    artNatural: art ? art.naturalWidth + 'x' + art.naturalHeight : null, artSrc: art ? art.currentSrc.slice(0, 22) : null,
    svg: page ? page.querySelectorAll('svg').length : -1,
    path: page ? page.querySelectorAll('path').length : -1, polygon: page ? page.querySelectorAll('polygon').length : -1,
    over: document.querySelectorAll('#intro-screen .over').length,
    steps: page ? page.querySelectorAll('ol.steps > li').length : 0 }; })()`;

// The page right after the painted introduction closed (and before anything else is chosen).
const afterIntroState = `(() => { ${SHOWN_JS}
  const top = (id) => { const e = document.getElementById(id); if (!shown(e)) return { id, shown: false, top: false, disabled: null };
    const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { id, shown: true, top: Boolean(t && (t === e || e.contains(t))), disabled: e.disabled }; };
  return { introOpen: document.getElementById('intro-screen').open, openDialogs: [...document.querySelectorAll('dialog')].filter((d) => d.open).map((d) => d.id),
    alert: (document.getElementById('alert')?.textContent || '').trim().slice(0, 200), busy: document.documentElement.classList.contains('busy'),
    blank: document.getElementById('workspace').getAttribute('data-blank-start'),
    startMenu: shown(document.getElementById('start-menu')),
    // Focus right after Begin (G1); G0 then opens and closes Saves and New, which returns focus to the tile that opened them.
    focus: document.activeElement ? document.activeElement.id || document.activeElement.tagName : null,
    buttons: ['woodland-open', 'saves-open', 'start-guided'].map(top) }; })()`;

// The Starting Menu: Start Guided Tutorial, four tiles, Settings & Controls, no pagination.
const openingState = `(() => { ${SHOWN_JS}
  const d = document.getElementById('start-menu'); const panel = d.querySelector('.start-menu-panel');
  const r = panel.getBoundingClientRect(); const se = document.scrollingElement;
  return { open: shown(d), title: document.getElementById('start-menu-title').textContent.trim(),
    guided: shown(document.getElementById('start-guided')), tiles: [...d.querySelectorAll('.start-tile .btn-title')].map((b) => b.textContent.trim()),
    counter: Boolean(document.getElementById('tutorial-intro-page')), next: Boolean(document.getElementById('tutorial-intro-next')),
    back: Boolean(document.getElementById('tutorial-intro-back')), pageText: /Page \\d+ of \\d+/.test(d.textContent),
    focus: document.activeElement ? document.activeElement.id || document.activeElement.tagName : null,
    inViewport: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    overflow: se.scrollWidth > se.clientWidth + 1 || se.scrollHeight > se.clientHeight + 1 }; })()`;

// Continue, Next, Next, Begin on the painted introduction (real hit-tested clicks). Returns the page 2 probe.
async function dismissIntro(cdp) {
  await waitFor(cdp, `document.getElementById('intro-screen')?.open === true`, 'painted introduction', 30000);
  await click(cdp, '#intro-screen [data-intro-page="0"] [data-intro-next]'); // Continue on the opening title
  await click(cdp, '#intro-screen [data-intro-page="1"] [data-intro-next]');
  // The decode result is part of the probe (review Finding 2): a timeout is recorded as decoded=false, and G0 fails on it.
  const decoded = await waitFor(cdp, `(() => { const i = document.querySelector('#intro-screen [data-intro-page="2"] img.art'); return i && i.complete && i.naturalWidth > 0; })()`,
    'page 2 painting', 15000).then(() => true, () => false);
  const page2 = { ...(await evaluate(cdp, introPage2)), decoded };
  if (vp === '1920x1080') await shot(cdp, 'intro-page2-no-loop-arrow-1920x1080.png');
  await click(cdp, '#intro-screen [data-intro-page="2"] [data-intro-begin]');
  await waitFor(cdp, `document.getElementById('intro-screen').open === false`, 'painted introduction closed', 5000);
  return page2;
}

// Opens one dialog with a real click, runs an optional open-state probe, and closes it with its own close button.
async function opensAndCloses(cdp, openSelector, dialogId, closeSelector, openCheckExpr = null) {
  await click(cdp, openSelector);
  const opened = await waitFor(cdp, `document.getElementById(${JSON.stringify(dialogId)}).open === true`, dialogId + ' open', 10000).catch(() => false);
  let checkOk = true;
  if (opened && openCheckExpr) checkOk = await waitFor(cdp, openCheckExpr, dialogId + ' ready', 10000).catch(() => false);
  if (opened) await click(cdp, closeSelector);
  const closed = opened && await waitFor(cdp, `document.getElementById(${JSON.stringify(dialogId)}).open === false`, dialogId + ' closed', 10000).catch(() => false);
  return { opened, checkOk, closed: Boolean(closed) };
}

const words = (s) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2));
function jaccard(a, b) {
  const A = words(a), B = words(b);
  const inter = [...A].filter((w) => B.has(w)).length;
  return inter / Math.max(1, new Set([...A, ...B]).size);
}

// Step-card and page state used by the recovery phase.
const recoveryState = `(async () => {
  const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
    return true; };
  const store = await import(new URL('multi/store.js', location.href).href);
  const v = store.state.view;
  const card = document.querySelector('#learn-step [data-tutorial-step-id]');
  const retry = document.getElementById('tutorial-create-starter');
  const err = document.querySelector('[data-tutorial-starter-error]');
  return { step: card ? card.getAttribute('data-tutorial-step-id') : null, kind: card ? card.getAttribute('data-tutorial-kind') : null,
    retry: Boolean(retry), retryInCard: Boolean(retry && card && card.contains(retry)), retryText: retry ? retry.textContent.trim() : '',
    transportNote: err ? err.getAttribute('data-tutorial-starter-error') : null, transportNoteShown: shown(err),
    woodlandDialogOpen: Boolean(document.getElementById('woodland-dialog').open || document.getElementById('demo1-builder').open),
    alert: document.getElementById('alert')?.textContent?.trim().slice(0, 200) || '',
    crowns: shown(document.querySelector('#view25d-host canvas')) && v && v.woodlandSummary ? v.woodlandSummary.livingCount : 0,
    racks: v ? v.areas.length : 0, seed: store.state.recipe ? store.state.recipe.seed : null,
    busy: document.documentElement.classList.contains('busy') };
})()`;

// Repair 1: exercise the silent-start failure branches with injected answers to api/multi/woodland/new.
async function recoveryPhase(cdp, audit) {
  const intercepted = [];
  let mode = 'guard';
  cdp.listeners.push((message) => {
    if (message.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = message.params;
    if (request.method !== 'POST') { cdp.send('Fetch.continueRequest', { requestId }).catch(() => {}); return; }
    intercepted.push(mode);
    if (mode === 'guard') {
      const body = JSON.stringify({ error: { code: 'InjectedGuardRefusal', message: 'injected by the tutorial-polish recovery test' } });
      cdp.send('Fetch.fulfillRequest', { requestId, responseCode: 409, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
        body: Buffer.from(body).toString('base64') }).catch(() => {});
    } else if (mode === 'transport') {
      cdp.send('Fetch.failRequest', { requestId, errorReason: 'ConnectionRefused' }).catch(() => {});
    } else {
      cdp.send('Fetch.continueRequest', { requestId }).catch(() => {});
    }
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*api/multi/woodland/new*', requestStage: 'Request' }] });
  // INTRO-LAUNCH-FIX-20261204: the start choice is reached from the painted introduction and Learn (one page, no Next).
  await dismissIntro(cdp);
  await waitFor(cdp, `!document.getElementById('start-menu').hidden`, 'Starting Menu', 10000);
  audit.collect();
  await evaluate(cdp, 'window.__ccfArm()');

  // (a) guard refusal on the first, quiet create from the start choice
  await click(cdp, '#start-guided', 0);
  await click(cdp, '[data-briefing-begin]', 0);
  await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-step-id="${FIRST_STEP_ID}"]') && document.getElementById('tutorial-create-starter') &&
    !document.documentElement.classList.contains('busy')`, 'Step 1 retry after an injected guard refusal', 20000);
  await sleep(800);
  const a = await evaluate(cdp, recoveryState);
  const aRequests = intercepted.length;
  if (REVIEW_SHOTS) { mkdirSync(join(out, 'review'), { recursive: true }); await shot(cdp, join('review', `recovery-guard-refusal-${vp}.png`)); }
  const aOk = aRequests === 1 && a.step === FIRST_STEP_ID && a.kind === 'read' && a.retryInCard && a.retryText === 'Create the starter woodland' &&
    /Refused by the local page server/.test(a.alert) && /injected by the tutorial-polish recovery test \(HTTP 409\)/.test(a.alert) && /The request did not reach the engine\./.test(a.alert) && !a.woodlandDialogOpen && a.seed !== STARTER_SEED;

  // (b) the in-card retry answered by a dropped connection: status shown, no automatic re-send, no dialog
  mode = 'transport';
  await click(cdp, '#tutorial-create-starter', 0);
  await waitFor(cdp, `document.querySelector('[data-tutorial-starter-error="transport"]') && document.getElementById('tutorial-create-starter') &&
    !document.documentElement.classList.contains('busy')`, 'transport status after a dropped connection', 20000);
  await sleep(2000); // long enough for any automatic retry (the old fallback re-opened the dialog and re-posted) to show up
  const b = await evaluate(cdp, recoveryState);
  const bRequests = intercepted.length;
  if (REVIEW_SHOTS) await shot(cdp, join('review', `recovery-transport-${vp}.png`));
  const bOk = bRequests === 2 && b.step === FIRST_STEP_ID && b.retryInCard && b.transportNote === 'transport' && b.transportNoteShown &&
    !b.woodlandDialogOpen && b.seed !== STARTER_SEED;

  // (c) the retry with the server reachable creates the starter woodland quietly
  mode = 'pass';
  await click(cdp, '#tutorial-create-starter', 0);
  await waitFor(cdp, `Boolean(document.querySelector('#view25d-host canvas')) && !document.getElementById('tutorial-create-starter') &&
    !document.documentElement.classList.contains('busy')`, 'starter woodland after the retry', 60000);
  await sleep(600);
  await evaluate(cdp, 'window.__ccfStop()');
  const c = await evaluate(cdp, recoveryState);
  const rec = await evaluate(cdp, '({ ...window.__ccfStart })');
  await cdp.send('Fetch.disable');
  audit.collect();
  // The dropped connection itself is logged by Chromium as a failed load; anything else is a real error.
  const injected = (t) => /ERR_CONNECTION_REFUSED/.test(t);
  const issues = audit.issues.filter((t) => !injected(t));
  const bad = audit.bad.filter((t) => !injected(t));
  const cOk = intercepted.length === 3 && c.step === FIRST_STEP_ID && !c.retry && c.transportNote === null && c.crowns > 0 &&
    c.racks === STARTER_RACKS && c.seed === STARTER_SEED && !c.woodlandDialogOpen;
  const ok = aOk && bOk && cOk && rec.frames > 0 && rec.openFrames === 0 && rec.openMutations === 0 && issues.length === 0 &&
    audit.csp.length === 0 && bad.length === 0;
  gate('G4', 'Start failure recovery (injected answers)', ok,
    `(a) guard 409 on Start: requests=${aRequests}, step=${a.step}/${a.kind}, in-card retry="${a.retryText}", alert guard=${/Refused by the local page server/.test(a.alert)}, ` +
    `dialog open=${a.woodlandDialogOpen}, seed=${a.seed} -> ${aOk ? 'ok' : 'NO'} | (b) dropped connection on retry: requests after 2 s=${bRequests} (no auto re-send), ` +
    `transport note=${b.transportNote} shown=${b.transportNoteShown}, retry=${b.retryInCard}, dialog open=${b.woodlandDialogOpen} -> ${bOk ? 'ok' : 'NO'} | ` +
    `(c) retry reachable: requests=${intercepted.length}, crowns=${c.crowns}, racks=${c.racks}, seed=${c.seed}, retry=${c.retry}, note=${c.transportNote} -> ${cOk ? 'ok' : 'NO'} | ` +
    `woodland-dialog open frames=${rec.openFrames}/${rec.frames}, open changes=${rec.openMutations}; errors=${issues.length} (injected ${audit.issues.length - issues.length} ignored), ` +
    `CSP=${audit.csp.length}, 404/5xx=${bad.length} (injected ${audit.bad.length - bad.length} ignored)`,
    { a, b, c, rec, intercepted, issues, csp: audit.csp, bad, ignoredInjected: { issues: audit.issues.filter(injected), bad: audit.bad.filter(injected) } });
}

// INTRO-LAUNCH-FIX-20261204: "Start Guided Tutorial" chosen while the page's start-up read is still in flight. Fetch holds the
// first GET api/multi/stand (armed before navigation); everything up to the choice happens while it is held.
// What the player sees of the starter wait in the tutorial dock (and the page state behind it) while the read is held.
const starterWaitState = `(async () => { ${SHOWN_JS}
  const top = (e) => { if (!shown(e)) return false; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return Boolean(t && (t === e || e.contains(t))); };
  const store = await import(new URL('multi/store.js', location.href).href);
  const dock = document.getElementById('tutorial-dock');
  const loading = document.querySelector('#learn-step [data-tutorial-starter-loading]');
  const note = document.querySelector('#learn-step [data-tutorial-starter-error="wait"]');
  const button = document.getElementById('tutorial-create-starter');
  const card = document.querySelector('#learn-step [data-tutorial-starter-wait]');
  const veil = document.getElementById('opening-veil-status');
  return { hasView: Boolean(store.state.view), busy: store.state.busy, dialogOpen: !document.getElementById('start-menu').hidden,
    dockActive: dock ? dock.getAttribute('data-tutorial-active') : null, card: card ? card.getAttribute('data-tutorial-starter-wait') : null,
    veilTop: top(veil) && veil.textContent === 'Setting up the woodland…',
    loadingShown: shown(loading), loadingTop: top(loading), loadingText: loading ? loading.textContent.trim() : '',
    loadingRole: loading ? loading.getAttribute('role') : null,
    noteShown: shown(note), noteText: note ? note.textContent.trim() : '', noteRole: note ? note.getAttribute('role') : null,
    buttonShown: shown(button), buttonTop: top(button), buttonEnabled: Boolean(button && !button.disabled),
    buttonText: button ? button.textContent.trim() : '',
    // UI Redesign Slice 2: the blank-start prompt is retired; the Starting Menu is what would cover the page instead.
    blankPrompt: shown(document.getElementById('start-menu')),
    crowns: shown(document.querySelector('#view25d-host canvas')) && store.state.view && store.state.view.woodlandSummary ? store.state.view.woodlandSummary.livingCount : 0,
    woodlandDialogOpen: Boolean(document.getElementById('woodland-dialog').open || document.getElementById('demo1-builder').open) }; })()`;

// Review repair 3 (round-3 Finding 2): the lesson's starter itself is on screen: its rack count and seed are in the store,
// the 2.5D stand canvas is visible, a step card is shown and the page is not busy. Any other woodland (such as the reset
// woodland, seed 20261131, rendered by a released start-up read) does not satisfy this.
const STARTER_DRAWN_JS = `(async () => { ${SHOWN_JS}
  const store = await import(new URL('multi/store.js', location.href).href);
  const v = store.state.view;
  return Boolean(v && v.areas.length === ${STARTER_RACKS} && store.state.recipe && store.state.recipe.seed === ${STARTER_SEED} &&
    shown(document.querySelector('#view25d-host canvas')) && document.querySelector('#learn-step [data-tutorial-step-id]') &&
    !document.documentElement.classList.contains('busy')); })()`;

// Review repair 3 (round-3 Finding 2): waits for the starter, and only then starts the duplicate-create observation. The
// woodland/new POST counter is sampled every 100 ms for a full DUP_WINDOW_MS measured from the moment the starter was first
// observed; every sample (including the first and the last) must be exactly 1.
const DUP_WINDOW_MS = 2000;
async function starterThenNoSecondCreate(cdp, held, what, timeoutMs) {
  const drawn = await waitFor(cdp, STARTER_DRAWN_JS, what, timeoutMs).then(() => true, () => false);
  if (!drawn) return { drawn: false, drawnAt: null, windowMs: 0, samples: 0, atDrawn: held.woodlandPosts, min: null, max: null, final: held.woodlandPosts, ok: false };
  const drawnAt = Date.now();
  const atDrawn = held.woodlandPosts;
  let min = atDrawn, max = atDrawn, samples = 1;
  while (Date.now() - drawnAt < DUP_WINDOW_MS) {
    await sleep(100);
    const n = held.woodlandPosts;
    samples++; min = Math.min(min, n); max = Math.max(max, n);
  }
  const windowMs = Date.now() - drawnAt;
  const final = held.woodlandPosts;
  min = Math.min(min, final); max = Math.max(max, final);
  return { drawn, drawnAt, windowMs, samples, atDrawn, min, max, final, ok: windowMs >= DUP_WINDOW_MS && min === 1 && max === 1 };
}
const windowText = (w) => `starter observed=${w.drawn}; no-second-create window ${w.windowMs} ms from that moment (want >= ${DUP_WINDOW_MS}), ` +
  `POST count at observation=${w.atDrawn}, min/max over ${w.samples} samples=${w.min}/${w.max} (want 1/1) -> ${w.ok ? 'ok' : 'NO'}`;

// The pending state 1.5 s after the choice, read still held: the wait is visible and nothing has been posted.
const pendingOkOf = (s, posts) => !s.hasView && !s.dialogOpen && s.dockActive === 'true' && s.card === 'pending' &&
  s.loadingShown && s.veilTop && !s.loadingTop && s.loadingText === STARTER_LOADING_TEXT && s.loadingRole === 'status' &&
  !s.noteShown && !s.buttonShown && posts === 0;

// One held-read start on the current page load: painted introduction, Learn, "Start Guided Tutorial", then the pending sample.
async function slowBootStart(cdp, held, shotName) {
  const page2 = await dismissIntro(cdp);
  await waitFor(cdp, `!document.getElementById('start-menu').hidden`, 'Starting Menu while the start-up read is held', 10000);
  await evaluate(cdp, 'window.__ccfArm()');
  const clickedAt = Date.now();
  await click(cdp, '#start-guided', 0);
  await click(cdp, '[data-briefing-begin]', 0);
  await sleep(1500);
  const during = await evaluate(cdp, starterWaitState);
  const postsPending = held.woodlandPosts;
  await shot(cdp, shotName);
  return { page2, clickedAt, during, postsPending };
}

// Review repair 3 (round-3 Finding 1): the slow-boot audit is CUMULATIVE. Nothing collected on either page load, or between
// them, is ever removed from the auditor. Windows are reported by attribution only (a slice from a mark), and G5 requires
// the whole run, from before the first navigation to the end of sub-case 2, to be clean.
const AUDIT_KINDS = ['issues', 'csp', 'bad', 'http4xx', 'netExempt'];
const AUDIT_START = Object.freeze(Object.fromEntries(AUDIT_KINDS.map((k) => [k, 0])));
function auditMark(audit) { audit.collect(); return Object.fromEntries(AUDIT_KINDS.map((k) => [k, audit[k].length])); }
function auditSince(audit, mark) { audit.collect(); return Object.fromEntries(AUDIT_KINDS.map((k) => [k, audit[k].slice(mark[k])])); }
const auditClean = (a) => AUDIT_KINDS.every((k) => a[k].length === 0);
const auditText = (a) => `errors=${a.issues.length}, CSP=${a.csp.length}, 404/5xx=${a.bad.length}, other 4xx=${a.http4xx.length}, 400/409 console=${a.netExempt.length}`;

async function slowBootPhase(cdp, audit, held) {
  // ======== Sub-case 1 (page load 1, fresh session): the read is released BEFORE the 30 s deadline ===================
  // Restored after the second independent review: the player's ORIGINAL click must create the starter woodland by itself
  // once a slow (but in-time) read arrives. No retry is clicked.
  const s1 = await slowBootStart(cdp, held, `slowboot-intime-pending-${vp}.png`);
  const intimePendingOk = pendingOkOf(s1.during, s1.postsPending);
  const intimeHeldCount = held.ids.length;
  const intimePostsWhileHeld = held.woodlandPosts;
  const releasedAfterMs = Date.now() - s1.clickedAt;
  held.release();
  // No further input. The create must land well inside the deadline (20 s wait, then settledAfterMs < 30000 is required).
  // The duplicate-create window starts when the starter is observed and lasts a full 2 s (review repair 3).
  const intimeWin = await starterThenNoSecondCreate(cdp, held, 'the lesson starter drawn after the in-time release (no further click)', 20000);
  const intimeSettled = intimeWin.drawn;
  const settledAfterMs = intimeSettled ? intimeWin.drawnAt - s1.clickedAt : null;
  await evaluate(cdp, 'window.__ccfStop()');
  const intimeAfter = await evaluate(cdp, recoveryState);
  const intimeAfterWait = await evaluate(cdp, starterWaitState);
  const intimeRec = await evaluate(cdp, '({ ...window.__ccfStart })');
  const intimePosts = held.woodlandPosts;
  await shot(cdp, `slowboot-intime-step1-${vp}.png`);
  const intimeAudit = auditSince(audit, AUDIT_START); // load 1 from before its navigation; kept in the auditor
  const markReset = auditMark(audit);
  const intimeOk = intimeHeldCount === 1 && intimePendingOk && intimePostsWhileHeld === 0 && releasedAfterMs < STARTER_WAIT_MS &&
    intimeSettled && settledAfterMs < STARTER_WAIT_MS && intimePosts === 1 && intimeWin.ok &&
    intimeRec.retrySeenFrames === 0 && intimeRec.waitNoteFrames === 0 && intimeRec.loadingSeenFrames > 0 && intimeRec.openVisibleFrames === 0 &&
    intimeAfter.step === FIRST_STEP_ID && intimeAfter.crowns > 0 && intimeAfter.racks === STARTER_RACKS && intimeAfter.seed === STARTER_SEED &&
    !intimeAfter.retry && intimeAfter.transportNote === null && !intimeAfterWait.loadingShown && !intimeAfterWait.noteShown &&
    !intimeAfter.woodlandDialogOpen && s1.page2.svg === 0 && auditClean(intimeAudit);

  // ======== Between the sub-cases: a fresh page load on a woodland that is NOT the starter ===========================
  // The session now holds the starter woodland, and a start-up read that returns it makes the tutorial keep it (no create).
  // So, from the page itself (same origin, the page's own fence), replace it with the same recipe under another seed,
  // forget the browser-local tutorial progress (so Learn offers the start choice again), go to about:blank, re-arm the
  // read hold and navigate again. These setup POSTs are not counted (rearm zeroes the counter).
  const reset = await evaluate(cdp, `(async () => {
    const store = await import(new URL('multi/store.js', location.href).href);
    const lessons = await import(new URL('multi/tutorial/lessons/01-reading-releasing.js', location.href).href);
    const v = store.state.view; const s = lessons.LESSON.starter;
    if (!v || !v.source) return { ok: false, why: 'no view' };
    const body = { fence: { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision }, choice: 'custom', presetId: null,
      recipe: { widthM: s.widthM, lengthM: s.lengthM, laneCount: s.laneCount, startAgeYears: s.startAgeYears, stemsPerHa: s.stemsPerHa,
        seed: s.seed + 1, speciesMix: s.speciesMix, oakPercent: s.oakPercent, beechPercent: s.beechPercent },
      builder: null, economyEnabled: Boolean(s.economyEnabled), confirmDiscardUnsaved: true, jayAcornDispersal: false,
      nearbyOakWoodland: false, stormModel: 0, standingDeadwood: false, siteMoisture: s.siteMoisture };
    const r = await fetch('api/multi/woodland/new', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      cache: 'no-store', credentials: 'omit', redirect: 'error' });
    const j = await r.json().catch(() => null);
    try { localStorage.removeItem('ccf.multi.tutorial.v1'); } catch { /* storage blocked */ }
    const seed = j && j.recipe ? j.recipe.seed : (j && j.view && j.view.recipe ? j.view.recipe.seed : null);
    return { ok: r.ok, status: r.status, seed, tutorialStorage: (() => { try { return localStorage.getItem('ccf.multi.tutorial.v1'); } catch { return 'blocked'; } })() };
  })()`);
  await cdp.send('Page.navigate', { url: 'about:blank' });
  await waitFor(cdp, `location.href === 'about:blank'`, 'about:blank between the slow-boot sub-cases', 10000);
  // The setup POST and the unload of load 1 are attributed to "between", but kept and asserted like everything else.
  const betweenAudit = auditSince(audit, markReset);
  const markLoad2 = auditMark(audit);
  held.rearm();
  await cdp.send('Page.navigate', { url });
  await waitFor(cdp, `document.getElementById('intro-screen')?.open === true`, 'painted introduction (second page load)', 30000);
  // No audit entry is taken out here (round-3 Finding 1): load 2's start-up errors stay in the auditor.

  // ======== Sub-case 2 (page load 2): the read is held PAST the real 30 s deadline, then recovery ======================
  const s2 = await slowBootStart(cdp, held, `slowboot-pending-${vp}.png`);
  const page2 = s2.page2;
  const clickedAt = s2.clickedAt;
  const during = s2.during;
  const postsPending = s2.postsPending;
  const pendingOk = pendingOkOf(during, postsPending);

  // ---- timeout: the real 30 s wait runs out with the read still held ---------------------------------------------------
  let expiredAfterMs = null;
  const expired = await waitFor(cdp, `(() => { const n = document.querySelector('#learn-step [data-tutorial-starter-error="wait"]'); return n && n.getClientRects().length > 0; })()`,
    'the starter wait to run out', STARTER_WAIT_MS + 15000).then(() => true, () => false);
  if (expired) expiredAfterMs = Date.now() - clickedAt;
  await sleep(500);
  const timeout = await evaluate(cdp, starterWaitState);
  const postsTimeout = held.woodlandPosts;
  await shot(cdp, `slowboot-timeout-${vp}.png`);
  const timeoutOk = expired && expiredAfterMs >= STARTER_WAIT_MS && !timeout.hasView && timeout.dockActive === 'true' && timeout.card === 'expired' &&
    timeout.noteShown && timeout.noteText.startsWith(STARTER_WAIT_TEXT) && timeout.noteRole === 'alert' && !timeout.loadingShown &&
    timeout.buttonShown && timeout.buttonTop && timeout.buttonEnabled && timeout.buttonText === 'Create the starter woodland' &&
    !timeout.woodlandDialogOpen && postsTimeout === 0;

  // ---- success: the recovery button (read still held) waits again, then the release creates the starter exactly once ---
  let recovery = null;
  let postsRecovery = -1;
  if (timeout.buttonShown && timeout.buttonTop) {
    await click(cdp, '#tutorial-create-starter', 0);
    await sleep(800);
    recovery = await evaluate(cdp, starterWaitState);
    postsRecovery = held.woodlandPosts;
  }
  const recoveryOk = Boolean(recovery) && !recovery.hasView && recovery.card === 'pending' && recovery.loadingShown && recovery.loadingTop &&
    !recovery.noteShown && !recovery.buttonShown && postsRecovery === 0;
  const heldCount = held.ids.length;
  const postsWhileHeld = held.woodlandPosts;
  held.release();
  // Keep the timeout hit test mandatory. If blocked, also measure whether a late read exposes a usable retry.
  if (timeout.buttonShown && !timeout.buttonTop) {
    await waitFor(cdp, "document.getElementById('opening-veil').hidden && !document.documentElement.classList.contains('busy')", 'late read released', 15000);
    const late = await evaluate(cdp, starterWaitState);
    if (late.buttonShown && late.buttonEnabled) await click(cdp, '#tutorial-create-starter', 0);
  }
  // A timeout here is recorded (settled=false, a G5 failure) so the pending and timeout results above are still reported.
  // The released read may first render the reset woodland (seed 20261131); the duplicate-create window starts only when the
  // lesson's starter itself is observed and lasts a full 2 s from then (review repair 3, round-3 Finding 2).
  const win = await starterThenNoSecondCreate(cdp, held, 'the lesson starter drawn after the held start-up read', 60000);
  const settled = win.drawn;
  await evaluate(cdp, 'window.__ccfStop()');
  const after = await evaluate(cdp, recoveryState);
  const afterWait = await evaluate(cdp, starterWaitState);
  const rec = await evaluate(cdp, '({ ...window.__ccfStart })');
  const load2Audit = auditSince(audit, markLoad2);
  const allAudit = auditSince(audit, AUDIT_START); // cumulative: load 1 + between + load 2, nothing removed
  const successOk = settled && win.ok && held.woodlandPosts === 1 && after.step === FIRST_STEP_ID && after.crowns > 0 && after.racks === STARTER_RACKS &&
    after.seed === STARTER_SEED && !after.retry && after.transportNote === null && !afterWait.noteShown && !afterWait.loadingShown &&
    !after.woodlandDialogOpen;
  const resetOk = reset.ok === true && reset.seed === STARTER_SEED + 1 && reset.tutorialStorage === null;
  const ok = intimeOk && resetOk &&
    heldCount === 1 && !during.hasView && !during.dialogOpen && postsWhileHeld === 0 && held.woodlandPosts === 1 &&
    after.step === FIRST_STEP_ID && after.crowns > 0 && after.racks === STARTER_RACKS && after.seed === STARTER_SEED && !after.retry &&
    !after.woodlandDialogOpen && rec.openVisibleFrames === 0 && rec.loadingSeenFrames > 0 && page2.svg === 0 &&
    pendingOk && timeoutOk && recoveryOk && successOk &&
    audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0 && auditClean(allAudit);
  if (vp === '1280x720') await shot(cdp, 'slowboot-tutorial-start-1280x720.png');
  gate('G5', 'Start Guided Tutorial chosen during a slow start-up read (in-time release creates it from the first click; 30 s timeout, recovery, one create)', ok,
    `SUB-CASE 1 in-time release (load 1, fresh session): reads held=${intimeHeldCount} | pending 1.5 s after the choice: woodland read=${s1.during.hasView}, ` +
    `dock active=${s1.during.dockActive}, card=${s1.during.card}, loading note shown/top=${s1.during.loadingShown}/${s1.during.loadingTop} "${s1.during.loadingText}" ` +
    `(${s1.during.loadingRole}), retry shown=${s1.during.buttonShown}, POSTs=${s1.postsPending} -> ${intimePendingOk ? 'ok' : 'NO'} | ` +
    `released ${releasedAfterMs} ms after the choice (want < ${STARTER_WAIT_MS}), no further click; starter drawn=${intimeSettled} at ${settledAfterMs} ms ` +
    `(want < ${STARTER_WAIT_MS}); woodland/new POSTs while held=${intimePostsWhileHeld}, after release (+2 s)=${intimePosts} (want 1); ` +
    `retry-button frames=${intimeRec.retrySeenFrames}, wait-note frames=${intimeRec.waitNoteFrames}, loading-note frames=${intimeRec.loadingSeenFrames}, ` +
    `woodland dialog visible frames=${intimeRec.openVisibleFrames}; after: step=${intimeAfter.step}, crowns=${intimeAfter.crowns}, racks=${intimeAfter.racks}, ` +
    `seed=${intimeAfter.seed}, retry=${intimeAfter.retry}, loading note=${intimeAfterWait.loadingShown}, wait note=${intimeAfterWait.noteShown}; ` +
    `${windowText(intimeWin)}; load 1 audit: ${auditText(intimeAudit)}` +
    (intimeAfter.alert ? `; alert="${intimeAfter.alert}"` : '') + ` -> ${intimeOk ? 'ok' : 'NO'} || ` +
    `between: non-starter woodland (HTTP ${reset.status}, seed ${reset.seed}), tutorial progress cleared=${reset.tutorialStorage === null}, about:blank, ` +
    `second page load; between audit (kept): ${auditText(betweenAudit)} -> ${resetOk ? 'ok' : 'NO'} || ` +
    `SUB-CASE 2 timeout + recovery (load 2): start-up reads held=${heldCount} | pending 1.5 s after the choice: woodland read=${during.hasView}, busy=${during.busy}, dialog still open=${during.dialogOpen}, ` +
    `dock active=${during.dockActive}, card=${during.card}, loading note shown/top=${during.loadingShown}/${during.loadingTop} "${during.loadingText}" (${during.loadingRole}), ` +
    `retry shown=${during.buttonShown}, POSTs=${postsPending} -> ${pendingOk ? 'ok' : 'NO'} | ` +
    `timeout: wait note after ${expiredAfterMs} ms (want >= ${STARTER_WAIT_MS}), read still held (woodland read=${timeout.hasView}), card=${timeout.card}, ` +
    `note shown=${timeout.noteShown} (${timeout.noteRole}), loading note gone=${!timeout.loadingShown}, button "${timeout.buttonText}" shown/top/enabled=` +
    `${timeout.buttonShown}/${timeout.buttonTop}/${timeout.buttonEnabled}, POSTs=${postsTimeout} -> ${timeoutOk ? 'ok' : 'NO'} | ` +
    `recovery click (read still held): card=${recovery ? recovery.card : null}, loading shown=${recovery ? recovery.loadingShown : null}, POSTs=${postsRecovery} -> ${recoveryOk ? 'ok' : 'NO'} | ` +
    `woodland/new POSTs while held=${postsWhileHeld}, after release (+2 s from the starter)=${held.woodlandPosts}; starter drawn within 60 s=${settled}; ` +
    `${windowText(win)}; after: step=${after.step}, crowns=${after.crowns}, racks=${after.racks}, ` +
    `seed=${after.seed}, retry=${after.retry}, wait note=${afterWait.noteShown} -> ${successOk ? 'ok' : 'NO'} | loading-note frames=${rec.loadingSeenFrames}, ` +
    `woodland dialog visible frames=${rec.openVisibleFrames}; load 2 audit: ${auditText(load2Audit)} || ` +
    `CUMULATIVE audit, both page loads, nothing discarded: ${auditText(allAudit)} -> ${auditClean(allAudit) ? 'ok' : 'NO'}` +
    (after.alert ? `; alert="${after.alert}"` : ''), {
      intime: { ok: intimeOk, pendingOk: intimePendingOk, during: s1.during, heldCount: intimeHeldCount, releasedAfterMs, settled: intimeSettled, settledAfterMs,
        window: intimeWin, posts: { pending: s1.postsPending, held: intimePostsWhileHeld, final: intimePosts }, after: intimeAfter, afterWait: intimeAfterWait,
        rec: intimeRec, audit: intimeAudit },
      reset: { ...reset, ok: resetOk },
      during, timeout, recovery, settled, window: win, after, afterWait, expiredAfterMs, posts: { pending: postsPending, timeout: postsTimeout,
      recovery: postsRecovery, held: postsWhileHeld, final: held.woodlandPosts }, rec,
      audits: { load1: intimeAudit, between: betweenAudit, load2: load2Audit, cumulative: allAudit },
      issues: audit.issues, csp: audit.csp, bad: audit.bad });
}

async function main() {
  if (!url) throw new Error('--url is required');
  mkdirSync(out, { recursive: true });
  const { cdp, child, profile, version } = await launch();
  summary.browserVersion = version;
  const audit = makeAuditor(cdp);
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: START_PROBE });
    // Demo 1 free-play checks: persist the Scenario 1 completion unlock so Woodland Builder opens unlocked in #demo1-builder
    // (without touching ccf.multi.tutorial.v1, so guided Scenario 1 still starts fresh).
    if (PHASE === 'main') {
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `(() => { try { localStorage.setItem(${JSON.stringify(UNLOCK_STORAGE_KEY)}, ${JSON.stringify(UNLOCK_STORAGE_VALUE)}); } catch {} })();`,
      });
    }
    // --phase slowboot: hold the page's first start-up read (GET api/multi/stand) until slowBootPhase releases it, and count
    // the woodland/new POSTs. Armed before navigation so the very first read is caught.
    const held = { ids: [], woodlandPosts: 0, released: false, release() {
      this.released = true;
      for (const requestId of this.ids) cdp.send('Fetch.continueRequest', { requestId }).catch(() => {});
    }, rearm() { // before the slow-boot phase's second page load: hold its first read again and count its POSTs from zero
      this.ids = []; this.woodlandPosts = 0; this.released = false;
    } };
    if (PHASE === 'slowboot') {
      cdp.listeners.push((message) => {
        if (message.method !== 'Fetch.requestPaused') return;
        const { requestId, request } = message.params;
        if (/api\/multi\/woodland\/new/.test(request.url)) { held.woodlandPosts += 1; cdp.send('Fetch.continueRequest', { requestId }).catch(() => {}); return; }
        if (!held.released && held.ids.length === 0 && request.method === 'GET') { held.ids.push(requestId); return; }
        cdp.send('Fetch.continueRequest', { requestId }).catch(() => {});
      });
      await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*api/multi/stand*', requestStage: 'Request' },
        { urlPattern: '*api/multi/woodland/new*', requestStage: 'Request' }] });
    }
    await cdp.send('Page.navigate', { url });
    await waitFor(cdp, `document.getElementById('intro-screen')?.open === true`, 'painted introduction', 30000);
    // settle: start-up read and follow-up renders (the slow-boot phase deliberately does not wait for its held read)
    if (PHASE !== 'slowboot') await sleep(1500);

    phases: { // a labelled block, so the recovery phase still reaches the summary write after finally
    if (PHASE === 'recovery') { await recoveryPhase(cdp, audit); break phases; }
    if (PHASE === 'slowboot') { await slowBootPhase(cdp, audit, held); break phases; }

    // ---- G0: the painted introduction, its page 2 without the loop arrow, and a clean, usable page after Begin ----------
    const page2 = await dismissIntro(cdp);
    await sleep(800); // any error banner or late render after Begin would appear here
    const afterIntro = await evaluate(cdp, afterIntroState);
    audit.collect();
    const introAudit = { issues: audit.issues.slice(), csp: audit.csp.slice(), bad: audit.bad.slice() };
    if (vp === '1920x1080') await shot(cdp, 'after-intro-dismissal-1920x1080.png');
    const saves = await opensAndCloses(cdp, '#saves-open', 'saves-dialog', '#saves-close');
    const newWoodland = await opensAndCloses(cdp, '#woodland-open', 'demo1-builder', '#demo1-cancel',
      `!document.getElementById('demo1-body').hidden && document.getElementById('demo1-locked').hidden`);
    audit.collect();
    const page2Ok = page2.found && page2.shown && page2.artShown && page2.decoded && page2.artComplete && page2.artNatural === PAGE2_NATURAL &&
      page2.svg === 0 && page2.path === 0 && page2.polygon === 0 && page2.over === 0 && page2.steps === 5;
    const buttonsOk = afterIntro.buttons.every((b) => b.shown && b.top && b.disabled === false);
    const g0ok = page2Ok && !afterIntro.introOpen && afterIntro.openDialogs.length === 0 && afterIntro.alert === '' && !afterIntro.busy &&
      afterIntro.startMenu && buttonsOk && saves.opened && saves.closed && newWoodland.opened && newWoodland.checkOk && newWoodland.closed &&
      introAudit.issues.length === 0 && introAudit.csp.length === 0 && introAudit.bad.length === 0 &&
      audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0;
    gate('G0', 'Painted introduction: page 2 without the loop arrow, clean dismissal, controls usable', g0ok,
      `page 2: shown=${page2.shown}, painting box=${page2.artShown}, decoded=${page2.decoded}, complete=${page2.artComplete}, natural=${page2.artNatural} (want ${PAGE2_NATURAL}), ` +
      `src=${page2.artSrc}…, svg=${page2.svg}, path=${page2.path}, polygon=${page2.polygon}, .over=${page2.over}, steps=${page2.steps} | ` +
      `after Begin: intro open=${afterIntro.introOpen}, open dialogs=[${afterIntro.openDialogs}], alert="${afterIntro.alert}", busy=${afterIntro.busy}, ` +
      `blank start=${afterIntro.blank}, buttons ${afterIntro.buttons.map((b) => `${b.id}:${b.shown && b.top && b.disabled === false ? 'ok' : 'NO'}`).join(' ')} | ` +
      `Saves opened/closed=${saves.opened}/${saves.closed}, New opened/closed=${newWoodland.opened}/${newWoodland.closed} | ` +
      `errors=${introAudit.issues.length}+${audit.issues.length}, CSP=${introAudit.csp.length}+${audit.csp.length}, 404/5xx=${introAudit.bad.length}+${audit.bad.length}`,
      { page2, afterIntro, saves, newWoodland, introAudit, later: { issues: audit.issues, csp: audit.csp, bad: audit.bad } });

    // ---- G1: Learn opens straight on the single start-choice page ---------------------------------------------------
    audit.collect();
    await waitFor(cdp, `!document.getElementById('start-menu').hidden`, 'Starting Menu', 10000);
    await sleep(300);
    const opening = await evaluate(cdp, openingState);
    if (REVIEW_SHOTS) { mkdirSync(join(out, 'review'), { recursive: true }); await shot(cdp, join('review', `learn-start-choice-${vp}.png`)); }
    if (vp === '1920x1080') await shot(cdp, 'learn-start-choice-1920x1080.png');
    audit.collect();
    const choicesOk = opening.guided && opening.tiles.join('|') === START_TILES.join('|');
    const g1ok = opening.open && opening.title === OPENING_TITLE && choicesOk && !opening.counter && !opening.next && !opening.back && !opening.pageText &&
      afterIntro.focus === 'start-guided' && opening.inViewport && !opening.overflow &&
      audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0;
    gate('G1', 'Begin opens the Starting Menu directly (no pagination)', g1ok,
      `open=${opening.open}, title="${opening.title}", guided=${opening.guided}, tiles=${opening.tiles.join(' / ')}, ` +
      `page counter=${opening.counter}, Next=${opening.next}, Back=${opening.back}, "Page N of M" text=${opening.pageText}, ` +
      `focus after Begin=${afterIntro.focus} (now ${opening.focus}), in viewport=${opening.inViewport}, overflow=${opening.overflow}; errors=${audit.issues.length}, CSP=${audit.csp.length}, 404/5xx=${audit.bad.length}`,
      { opening, issues: audit.issues, csp: audit.csp, bad: audit.bad });

    // ---- G3 part 1: Steps from the served lesson module ---------------------------------------------------------------
    const lesson = await evaluate(cdp, `(async () => { const m = await import(new URL('multi/tutorial/lessons/01-reading-releasing.js', location.href).href);
      const s = (steps, id) => { const x = steps.find((st) => st.id === id); return { title: x.title || null, prompt: x.prompt, note: x.note || '', how: x.how, why: x.why }; };
      const planting = await import(new URL('multi/tutorial/lessons/02-next-generation.js', location.href).href);
      return { observe: s(m.LESSON.steps, 'observe'), mark: s(m.LESSON.steps, 'mark'), compare1: s(planting.LESSON.steps, 'compare1') }; })()`);

    // ---- G2: smooth start ---------------------------------------------------------------------------------------------
    audit.collect();
    await evaluate(cdp, 'window.__ccfArm()');
    await click(cdp, '#start-guided', 0);
    await click(cdp, '[data-briefing-begin]', 0);
    await waitFor(cdp, `Boolean(document.querySelector('#view25d-host canvas')) && document.querySelector('#learn-step [data-tutorial-step-id]') &&
      !document.documentElement.classList.contains('busy')`, 'starter woodland drawn with the step card', 60000);
    await sleep(600); // a few more frames after the woodland is drawn
    await evaluate(cdp, 'window.__ccfStop()');
    if (REVIEW_SHOTS) await shot(cdp, join('review', `tutorial-start-${vp}.png`));
    const rec = await evaluate(cdp, '({ ...window.__ccfStart })');
    const readCardState = `(async () => {
      const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
        for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
        return true; };
      const store = await import(new URL('multi/store.js', location.href).href);
      const v = store.state.view; const sum = v && v.woodlandSummary;
      const card = document.querySelector('#learn-step [data-tutorial-step-id]');
      return { crowns: shown(document.querySelector('#view25d-host canvas')) && sum ? sum.livingCount : 0,
        step: card ? card.getAttribute('data-tutorial-step-id') : null, cardShown: shown(card),
        woodlandDialogOpen: Boolean(document.getElementById('woodland-dialog').open || document.getElementById('demo1-builder').open),
        anyDialogOpen: Boolean(document.querySelector('dialog[open]')),
        blank: document.getElementById('workspace').getAttribute('data-blank-start'),
        racks: v ? v.areas.length : 0, recipe: store.state.recipe || null,
        retry: Boolean(document.getElementById('tutorial-create-starter')),
        averageDbhCm: sum ? sum.averageDbhCm : null, basalAreaM2PerHa: sum ? sum.basalAreaM2PerHa : null, livingCount: sum ? sum.livingCount : null,
        alert: document.getElementById('alert')?.textContent?.trim().slice(0, 200) || '',
        prompt: card ? card.querySelector('.tutorial-step-prompt')?.textContent.trim() : '',
        note: card ? [...card.querySelectorAll('.tutorial-step-note')].map((n) => n.textContent.trim()).join(' ') : '',
        how: card ? card.querySelector('#tutorial-how')?.textContent.trim() : '',
        why: card ? [...card.querySelectorAll('.tutorial-why p')].map((n) => n.textContent.trim()).join(' ') : '',
        floating: document.getElementById('tutorial-prompt')?.textContent.trim() || '' }; })()`;
    const afterStart = await evaluate(cdp, readCardState);
    audit.collect();
    const g2ok = rec.frames > 0 && rec.openVisibleFrames === 0 && rec.openVisibleMutations === 0 && rec.firstCrownFrame !== null &&
      rec.firstCrownMs <= MAX_START_MS && afterStart.crowns > 0 && afterStart.step === FIRST_STEP_ID && afterStart.cardShown && !afterStart.anyDialogOpen && afterStart.blank === null &&
      afterStart.racks === STARTER_RACKS && afterStart.recipe?.seed === STARTER_SEED && !afterStart.retry &&
      audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0;
    gate('G2', 'Smooth start (no Woodland Builder frame)', g2ok,
      `sampled ${rec.frames} frames from click to settle: woodland-dialog open frames=${rec.openFrames}, open AND visible frames=${rec.openVisibleFrames}, ` +
      `open-attribute changes while open=${rec.openMutations} (visible ${rec.openVisibleMutations}); first crown at frame ${rec.firstCrownFrame} (${rec.firstCrownMs} ms after the click, limit ${MAX_START_MS}); ` +
      `loading note seen on ${rec.loadingSeenFrames} frames; after: crowns=${afterStart.crowns}, racks=${afterStart.racks} (want ${STARTER_RACKS}), recipe seed=${afterStart.recipe?.seed} ` +
      `(want ${STARTER_SEED}), retry offered=${afterStart.retry}, step card=${afterStart.step} shown=${afterStart.cardShown}, ` +
      `any dialog open=${afterStart.anyDialogOpen}, blank attr=${afterStart.blank}; console/page errors=${audit.issues.length}, CSP=${audit.csp.length}, 404/5xx=${audit.bad.length}` +
      (afterStart.alert ? `; alert="${afterStart.alert}"` : ''),
      { rec, after: { ...afterStart, note: undefined, how: undefined, why: undefined }, issues: audit.issues, csp: audit.csp, bad: audit.bad });
    info('engine', `starter woodland engine figures: Average DBH ${afterStart.averageDbhCm} cm, Basal Area ${afterStart.basalAreaM2PerHa} m²/ha, living ${afterStart.livingCount}`,
      { averageDbhCm: afterStart.averageDbhCm, basalAreaM2PerHa: afterStart.basalAreaM2PerHa, livingCount: afterStart.livingCount });

    // Advance from Step 1 (camera) to Step 2 (observe) so G3 inspects the rendered observe card.
    await waitFor(cdp, `!document.querySelector('.view25d-veil') && document.getElementById('opening-veil').hidden`, 'uncovered starter', 60000);
    await click(cdp, '#tutorial-continue');
    await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-step-id="observe"]')`, 'observe step card', 15000);
    const after = await evaluate(cdp, readCardState);

    // ---- G3: copy -----------------------------------------------------------------------------------------------------
    const step1All = [after.prompt, after.note, after.how, after.why].join(' ');
    const s1Note = after.note + ' ' + after.why;
    const c1 = {
      promptExact: after.prompt === STEP1_HEADLINE,
      noLivingTree: !/living tree/i.test(step1All),
      dbh: /average dbh|avg diameter/i.test(s1Note) && /trunk width/i.test(s1Note) && /chest height/i.test(s1Note) && /climbs|rise/i.test(s1Note),
      basal: /basal area/i.test(s1Note) && /tightly packed/i.test(s1Note) && /per hectare|one hectare/i.test(s1Note),
      range: /40\s*[–-]\s*55\s*m(²|2)\/ha/.test(s1Note) && /unthinned sitka/i.test(s1Note) && /steps? down/i.test(s1Note),
      ruler: /border ruler/i.test(after.note),
    };
    const m = lesson.mark;
    const c5 = {
      wolf: /wolf tree/.test(m.note) && /poor stem/.test(m.note) && /broad crown/.test(m.note),
      smaller: /close to its size or a little smaller/.test(m.note) && /slightly shorter rival/.test(m.note),
      crowns: /crowds your Crop Tree’s crown the most/.test(m.note) && /highest rank alone does not tell/.test(m.why),
      shields: /Check shields and stem form/.test(m.note) && /Spare shielded Crop and Habitat candidates and suppressed stems/.test(m.note),
      shelter: /valuable neighbours and wind shelter/.test(m.why),
      choice: /one rival for a lighter release or two for a stronger one/.test(m.how) && /Add 1 to Fell plan/.test(m.note),
    };
    const c9s = lesson.compare1;
    const sim = jaccard(c9s.prompt, c9s.how);
    const c9 = {
      differ: c9s.prompt !== c9s.how && !c9s.how.includes(c9s.prompt) && !c9s.prompt.includes(c9s.how),
      notNearDuplicate: sim < 0.35,
      noLearnTab: ![c9s.prompt, c9s.note, c9s.how, c9s.why].some((t) => /learn tab/i.test(t)),
      history: /History/.test(c9s.how) && /both thinnings/.test(c9s.how) && /third thinning before planting/.test(c9s.prompt),
    };
    const lessonObserveMatchesCard = (lesson.observe.title || lesson.observe.prompt) === after.prompt;
    const g3ok = Object.values(c1).every(Boolean) && Object.values(c5).every(Boolean) && Object.values(c9).every(Boolean) && lessonObserveMatchesCard;
    const flags = (o) => Object.entries(o).map(([k, v]) => k + '=' + (v ? 'ok' : 'NO')).join(' ');
    gate('G3', 'Tutorial 1 copy', g3ok,
      `Step 2 observe (rendered card) prompt="${after.prompt}"; ${flags(c1)} | Step mark (module) ${flags(c5)} | Stage 3 compare1 (module) prompt="${c9s.prompt}" ` +
      `how/prompt word overlap=${sim.toFixed(2)} (limit 0.35); ${flags(c9)}; module observe prompt matches card=${lessonObserveMatchesCard}`,
      { step1: { prompt: after.prompt, note: after.note, how: after.how, why: after.why }, step5: m, step9: c9s, c1, c5, c9, sim });

    // ---- G6: Woodland Builder and Saves still respond after the tutorial launch ------------------------------------------
    audit.collect();
    // UI Redesign Slice 2: Woodland Builder and Saves live in the Starting Menu; the status bar's Menu opens it and Back to the woodland
    // closes it again.
    await click(cdp, '#menu-open');
    await waitFor(cdp, `!document.getElementById('start-menu').hidden`, 'Starting Menu from Menu', 10000);
    const savesAfter = await opensAndCloses(cdp, '#saves-open', 'saves-dialog', '#saves-close');
    const newAfter = await opensAndCloses(cdp, '#woodland-open', 'demo1-builder', '#demo1-cancel',
      `!document.getElementById('demo1-body').hidden && document.getElementById('demo1-locked').hidden`);
    await click(cdp, '#start-resume');
    await waitFor(cdp, `document.getElementById('start-menu').hidden`, 'Starting Menu closed', 10000);
    const stillStarter = await evaluate(cdp, recoveryState);
    audit.collect();
    const g6ok = savesAfter.opened && savesAfter.closed && newAfter.opened && newAfter.checkOk && newAfter.closed && stillStarter.step === 'observe' &&
      stillStarter.crowns > 0 && stillStarter.seed === STARTER_SEED && !stillStarter.busy &&
      audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0;
    gate('G6', 'New and Saves stay responsive in the tutorial woodland', g6ok,
      `Saves opened/closed=${savesAfter.opened}/${savesAfter.closed}, New opened/closed=${newAfter.opened}/${newAfter.closed}; afterwards step=${stillStarter.step}, ` +
      `crowns=${stillStarter.crowns}, seed=${stillStarter.seed}, busy=${stillStarter.busy}; errors=${audit.issues.length}, CSP=${audit.csp.length}, 404/5xx=${audit.bad.length}`,
      { savesAfter, newAfter, stillStarter, issues: audit.issues, csp: audit.csp, bad: audit.bad });
    } // phases
  } catch (error) {
    gate('RUN', 'driver completed', false, String(error && error.message || error));
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  summary.finishedUtc = new Date().toISOString();
  summary.failures = failures;
  writeFileSync(join(out, PHASE === 'main' ? `tutorial-polish-summary-${vp}.json` : `tutorial-polish-${PHASE}-${vp}.json`), JSON.stringify(summary, null, 2));
  log(`${failures === 0 ? 'PASS' : 'FAIL'} [${vp}] tutorial polish (${PHASE}): ${Object.values(summary.gates).filter((g) => g.pass).length}/${Object.keys(summary.gates).length} gates`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => { console.error('FAIL driver crashed: ' + (error && error.stack || error)); process.exit(1); });
