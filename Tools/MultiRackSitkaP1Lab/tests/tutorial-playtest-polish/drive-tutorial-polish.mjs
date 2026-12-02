// CCF Multi 2D — tutorial content, three-page intro and smooth start (TUTORIAL-POLISH-20261202): headless-Chromium check
// for one viewport. Gates (each printed PASS/FAIL with measured numbers; a JSON summary goes to --out, outside the repository):
//   G1 Intro pages — each of the 3 pages is the original FULL-PANEL composition (CCF-2D-UI-REDESIGN amendment 2): the authentic
//      onboarding picture is the dialog background (a loaded <img data-intro-art>, natural size at least 1000 x 500, src a
//      data:image/png;base64 URL whose decoded size equals that page's PNG, the expected page-N.png route fetched once with HTTP
//      200, object-fit fill/cover, aria-hidden, filling the dialog box exactly), and the dialog keeps the picture's 1672:941
//      aspect ratio at min(96vw, (100vh - 2rem) * 1672/941) inside the viewport. Every overlay text line, icon and button is
//      visible, inside the dialog, clear of every [data-band="art"] box and of every other block's text; no overlay block
//      overflows its band; the smallest overlay font is at least 10 px; all approved INTRO_PAGES copy (read from the served
//      module) is present; page 1 has exactly 4 icon cards, page 2 exactly 5 numbered cards, page 3 exactly 3 choice cards;
//      the overlay has line icons (svg) while the illustration figure has no svg/canvas/shape at all; zero dialog/page
//      scrolling; zero console errors / CSP violations / 404 / 5xx during the intro; the counter reads Page 1/2/3 of 3; Next
//      (keyboard Enter and mouse) and Back work; focus stays inside the dialog.
//   G2 Smooth start — from page 3, "Start Guided Tutorial" (a real hit-tested click): sampled on every animation frame (and on
//      every change of its open attribute) until the starter woodland is drawn, #woodland-dialog is never open-and-visible; the
//      step card appears, the woodland has crowns, it IS the lesson's starter woodland (2 racks, seed 20261130), the Step 1
//      card offers no retry, and there are zero console errors / CSP violations / 404 / 5xx responses.
//   G3 Copy — Step 1 read from the rendered step card; Steps 5 and 9 read from the served lesson module (dynamic import).
// --phase recovery (Repair 1) runs instead:
//   G4 Start failure recovery — CDP Fetch interception of api/multi/woodland/new: (a) "Start Guided Tutorial" answered by an
//      injected page-server guard refusal (HTTP 409) leaves the alert, Step 1 (a read step) offers "Create the starter
//      woodland" and no New Woodland dialog appears; (b) that retry answered by a dropped connection shows the in-card
//      transport status, is NOT re-sent automatically and opens no dialog; (c) the retry with the server reachable creates the
//      starter woodland and the retry/status disappear.
// Each phase needs a FRESH server session (the runner starts one per viewport and phase). The capability URL is never printed.
// Usage: EDGE=/usr/bin/chromium node drive-tutorial-polish.mjs --url <capability>/multi --out <dir> --viewport 1280x720 [--phase recovery]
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
const STEP1_PROMPT = 'Check the stand numbers and select a tree.';
// CCF-2D-UI-REDESIGN amendment: authentic intro pictures replaced the drawn SVG; the shape count gave way to image checks.
// Amendment 2: the picture is the whole panel and the text is laid over it.
const ART_RATIO = 1672 / 941;
const MIN_FONT_PX = 10;
// Per page: art boxes marked data-band="art", icon cards, numbered cards and choice cards the composition must show.
const EXPECT = [{ bands: 1, cards: 4, steps: 0, choices: 0 }, { bands: 5, cards: 0, steps: 5, choices: 0 }, { bands: 2, cards: 3, steps: 0, choices: 3 }];
const MIN_NATURAL_W = 1000;
const MIN_NATURAL_H = 500;
const INTRO_SRC = { progression: 'page-1.png', cycle: 'page-2.png', transformation: 'page-3.png' };
// Byte sizes of the authentic runtime PNGs (origin/main Assets/ForestPrototype/UI/Resources/Onboarding/page-N.png). The page
// shows each picture as a data: URL (the CSP allows only img-src data:); its decoded size identifies which file it is.
const INTRO_BYTES = { progression: 1100061, cycle: 1052980, transformation: 869128 };
const ART_WAIT_MS = 15000;
const MAX_START_MS = 8000;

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
  const child = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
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
async function pressEnter(cdp) {
  const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, text: '\r' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  await sleep(250);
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
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') issues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') issues.push(JSON.stringify(e.params.args).slice(0, 300));
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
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
    const wd = document.getElementById('woodland-dialog');
    const open = Boolean(wd && wd.open);
    const vis = open && shown(wd);
    if (vis) { const r = wd.getBoundingClientRect(); rec.maxBox = { w: Math.round(r.width), h: Math.round(r.height) }; }
    if (fromMutation) { if (open) rec.openMutations++; if (vis) rec.openVisibleMutations++; }
    else { if (open) rec.openFrames++; if (vis) rec.openVisibleFrames++; }
  };
  window.__ccfArm = () => { rec.armed = true; rec.armedAt = performance.now(); };
  window.__ccfStop = () => { rec.stopped = true; };
  const loop = () => {
    if (rec.armed && !rec.stopped) {
      rec.frames++;
      check(false);
      if (document.querySelector('[data-tutorial-starter-loading]')) rec.loadingSeenFrames++;
      if (rec.firstCrownFrame === null && [...document.querySelectorAll('#crowns g[data-tree-id]')].some(shown)) {
        rec.firstCrownFrame = rec.frames; rec.firstCrownMs = Math.round(performance.now() - rec.armedAt);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const watch = () => {
    const wd = document.getElementById('woodland-dialog');
    if (!wd) return false;
    new MutationObserver(() => { if (rec.armed && !rec.stopped) check(true); }).observe(wd, { attributes: true, attributeFilter: ['open'] });
    return true;
  };
  if (!watch()) document.addEventListener('DOMContentLoaded', watch, { once: true });
})();`;

// One introduction page: panel picture, composition, overflow, copy, counter and focus. Waits (bounded) for the picture to load.
async function introPage(cdp) {
  return evaluate(cdp, `(async () => {
    // Bounded wait for the data: URL picture to be decoded at its natural size (or for a failure note to appear).
    const deadline = performance.now() + ${ART_WAIT_MS};
    for (;;) {
      const im = document.querySelector('#tutorial-opening [data-intro-figure] img[data-intro-art]');
      const failed = document.querySelector('#tutorial-opening [data-intro-unavailable]');
      if (failed || (im && im.complete && im.naturalWidth >= ${MIN_NATURAL_W} && im.naturalHeight >= ${MIN_NATURAL_H}) || performance.now() > deadline) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
      return true; };
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; };
    const raw = (r) => ({ x: r.left, y: r.top, r: r.right, b: r.bottom });
    const overlap = (a, b, tol) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > tol && Math.min(a.b, b.b) - Math.max(a.y, b.y) > tol;
    const d = document.getElementById('tutorial-opening');
    const fig = d.querySelector('[data-intro-figure]');
    const art = fig ? fig.querySelector('img[data-intro-art]') : null;
    const src = art ? art.getAttribute('src') || '' : '';
    const kind = art ? art.getAttribute('data-intro-art') : null;
    const file = { progression: 'page-1.png', cycle: 'page-2.png', transformation: 'page-3.png' }[kind] || '';
    const routeEntries = file ? performance.getEntriesByType('resource').filter((e) => e.name.endsWith('/multi/tutorial/assets/intro/' + file)) : [];
    const route = routeEntries.slice(-1)[0] || null;
    const b64 = src.startsWith('data:image/png;base64,') ? src.slice('data:image/png;base64,'.length) : '';
    const decodedBytes = b64 ? Math.floor(b64.length * 3 / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0) : 0;
    const se = document.scrollingElement;
    const dr = d.getBoundingClientRect();
    const a = art ? box(art) : null, db = box(d);

    // Every overlay text line (Range rects per text node), icon and button outside the figure, tagged with its block.
    const bands = fig ? [...fig.querySelectorAll('[data-band="art"]')].map((n) => raw(n.getBoundingClientRect())) : [];
    const blockOf = (n) => { const b = n.closest('[data-intro-block]'); return b ? b.getAttribute('data-intro-block') : (n.closest('.intro-choices') ? 'choices' : n.closest('.intro-nav') ? 'nav' : 'other'); };
    const items = [];
    const walker = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const host = t.parentElement;
      if (!t.textContent.trim() || (fig && fig.contains(t)) || !shown(host)) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      for (const r of range.getClientRects()) if (r.width > 0.5 && r.height > 0.5) items.push({ kind: 'text', block: blockOf(host), text: t.textContent.trim().slice(0, 40), rect: raw(r), font: parseFloat(getComputedStyle(host).fontSize) });
    }
    const icons = [...d.querySelectorAll('svg')].filter((s) => !(fig && fig.contains(s)));
    for (const s of icons) if (shown(s)) items.push({ kind: 'icon', block: blockOf(s), text: s.getAttribute('data-intro-icon') || 'svg', rect: raw(s.getBoundingClientRect()) });
    for (const b of d.querySelectorAll('button')) if (shown(b)) items.push({ kind: 'button', block: blockOf(b), text: b.textContent.trim(), rect: raw(b.getBoundingClientRect()) });
    const onArt = items.filter((it) => bands.some((band) => overlap(it.rect, band, 0.5))).map((it) => it.kind + ':' + it.text);
    const outside = items.filter((it) => it.rect.x < dr.left - 0.5 || it.rect.y < dr.top - 0.5 || it.rect.r > dr.right + 0.5 || it.rect.b > dr.bottom + 0.5).map((it) => it.kind + ':' + it.text);
    // Text or controls of two different blocks overlapping (for example footer text running under the buttons).
    const clashes = [];
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const p = items[i], q = items[j];
      if (p.block !== q.block && overlap(p.rect, q.rect, 1)) clashes.push(p.kind + ':' + p.text + ' x ' + q.kind + ':' + q.text);
    }
    const overflowingBlocks = [...d.querySelectorAll('[data-intro-block], .intro-nav, .intro-choices')].filter((n) => n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1)
      .map((n) => (n.getAttribute('data-intro-block') || n.className) + ' ' + n.scrollWidth + '/' + n.clientWidth + 'x' + n.scrollHeight + '/' + n.clientHeight);
    const fonts = items.filter((it) => it.kind === 'text').map((it) => it.font);

    // Approved copy (served module) that must be present on this page.
    const m = await import(new URL('multi/tutorial/curriculum.js', location.href).href);
    const page = m.INTRO_PAGES[[...m.INTRO_PAGES].findIndex((pg) => pg.illustration === kind)];
    const required = page ? [page.title, page.lead, page.listHeading, ...page.points.flatMap((pt) => pt.includes(' — ') ? pt.split(' — ') : [pt])]
      .concat(page.footer ? [page.footer] : [])
      .concat(kind === 'transformation' ? page.caption.replace(/^From left to right: /, '').replace(/\\.$/, '').split('; ').map((c) => c.replace(/^and /, '')) : [page.caption])
      .concat(kind === 'transformation' ? [m.CHROME.openingTitle] : []) : [];
    // Whitespace-free comparison: adjacent elements (for example a heading and its line) join without a space in textContent.
    const norm = (s) => s.toLowerCase().replace(/\\s+/g, '');
    const allText = norm(d.textContent);
    const missingCopy = required.filter((s) => !allText.includes(norm(s)));
    const captionEl = d.querySelector('[data-intro-caption]');

    return {
      open: d.open, title: document.getElementById('tutorial-opening-title').textContent,
      titleShown: shown(document.getElementById('tutorial-opening-title')),
      counter: document.getElementById('tutorial-intro-page')?.textContent || '',
      art: kind, artShown: shown(art), artBox: a, dialogBox: db,
      img: art ? { complete: art.complete, naturalWidth: art.naturalWidth, naturalHeight: art.naturalHeight, objectFit: getComputedStyle(art).objectFit,
        dataUrl: src.startsWith('data:image/png;base64,'), srcHead: src.slice(0, 30), decodedBytes, state: art.getAttribute('data-intro-state'),
        routeFetches: routeEntries.length, routeStatus: route && typeof route.responseStatus === 'number' ? route.responseStatus : null,
        routeInitiator: route ? route.initiatorType : null } : null,
      fillsDialog: Boolean(a && Math.abs(a.x - db.x) <= 1 && Math.abs(a.y - db.y) <= 1 && Math.abs(a.w - db.w) <= 1 && Math.abs(a.h - db.h) <= 1),
      ratio: dr.width / dr.height, expectedW: Math.min(innerWidth * 0.96, (innerHeight - 32) * ${ART_RATIO}),
      unavailable: Boolean(fig && fig.querySelector('[data-intro-unavailable]')),
      figureShapes: fig ? fig.querySelectorAll('svg, rect, polygon, path, canvas').length : -1,
      ariaHidden: art ? art.getAttribute('aria-hidden') : null, alt: art ? art.getAttribute('alt') : null,
      bands: bands.length, items: items.length, textLines: fonts.length, overlayIcons: icons.filter(shown).length, iconsTotal: icons.length,
      onArt, outside, clashes: clashes.slice(0, 12), clashCount: clashes.length, overflowingBlocks,
      minFont: fonts.length ? Math.min(...fonts) : 0, missingCopy,
      caption: captionEl ? captionEl.textContent.trim() : '', captionShown: shown(captionEl),
      cards: d.querySelectorAll('[data-intro-card]').length, cardsShown: [...d.querySelectorAll('[data-intro-card]')].every(shown),
      cardIcons: [...d.querySelectorAll('[data-intro-card] svg, [data-intro-step] svg')].filter(shown).length,
      steps: d.querySelectorAll('[data-intro-step]').length, stepsShown: [...d.querySelectorAll('[data-intro-step]')].every(shown),
      dialogInViewport: db.x >= 0 && db.y >= 0 && db.r <= innerWidth && db.b <= innerHeight,
      dlg: { sw: d.scrollWidth, cw: d.clientWidth, sh: d.scrollHeight, ch: d.clientHeight },
      doc: { sw: se.scrollWidth, cw: se.clientWidth, sh: se.scrollHeight, ch: se.clientHeight },
      body: { sw: document.body.scrollWidth, cw: document.body.clientWidth, sh: document.body.scrollHeight, ch: document.body.clientHeight },
      focusInside: Boolean(document.activeElement && d.contains(document.activeElement)),
      focusId: document.activeElement ? (document.activeElement.id || document.activeElement.getAttribute('data-tutorial-opening') || document.activeElement.tagName) : null,
      back: Boolean(document.getElementById('tutorial-intro-back')), next: Boolean(document.getElementById('tutorial-intro-next')),
      choices: [...d.querySelectorAll('[data-tutorial-opening]')].map((b) => ({ key: b.getAttribute('data-tutorial-opening'), shown: shown(b), text: b.textContent.trim(), tag: b.tagName })),
    };
  })()`);
}
const imgOk = (p) => Boolean(p.img && p.img.complete && p.img.naturalWidth >= MIN_NATURAL_W && p.img.naturalHeight >= MIN_NATURAL_H &&
  (p.img.objectFit === 'fill' || p.img.objectFit === 'cover') && p.img.dataUrl && INTRO_BYTES[p.art] && p.img.decodedBytes === INTRO_BYTES[p.art] &&
  p.img.routeFetches === 1 && p.img.routeStatus === 200 && p.img.state === 'ready') && !p.unavailable && p.figureShapes === 0;
const compositionOk = (p, n) => {
  const e = EXPECT[n - 1];
  return p.fillsDialog && Math.abs(p.ratio - ART_RATIO) < 0.01 && Math.abs(p.dialogBox.w - p.expectedW) <= 2 && p.bands === e.bands &&
    p.textLines > 10 && p.onArt.length === 0 && p.outside.length === 0 && p.clashCount === 0 && p.overflowingBlocks.length === 0 &&
    p.minFont >= MIN_FONT_PX && p.missingCopy.length === 0 && p.overlayIcons > 0 && p.overlayIcons === p.iconsTotal &&
    p.cards === e.cards && p.cardsShown && p.steps === e.steps && p.stepsShown && p.cardIcons === e.cards + e.steps &&
    p.choices.length === e.choices && p.choices.every((c) => c.shown && c.tag === 'BUTTON') && (n === 3 || (p.caption.length > 20 && p.captionShown));
};
const pageOk = (p, n) => p.open && p.titleShown && p.counter === `Page ${n} of 3` && p.artShown && imgOk(p) && p.ariaHidden === 'true' && p.alt === '' &&
  compositionOk(p, n) && p.dialogInViewport && p.dlg.sw <= p.dlg.cw + 1 && p.dlg.sh <= p.dlg.ch + 1 && p.doc.sw <= p.doc.cw + 1 &&
  p.doc.sh <= p.doc.ch + 1 && p.body.sw <= p.body.cw + 1 && p.body.sh <= p.body.ch + 1 && p.focusInside;
const pageText = (p) => `"${p.counter}" ${p.art} ` +
  `img=${p.img ? `${p.img.srcHead}… ${p.img.decodedBytes}B (want ${INTRO_BYTES[p.art]}) ${p.img.naturalWidth}x${p.img.naturalHeight} complete=${p.img.complete} ` +
    `fit=${p.img.objectFit} state=${p.img.state} route ${INTRO_SRC[p.art]} fetched ${p.img.routeFetches}x HTTP ${p.img.routeStatus} (${p.img.routeInitiator})` : 'NONE'} ` +
  `unavailable=${p.unavailable} figure svg/shape/canvas=${p.figureShapes} aria-hidden=${p.ariaHidden} ` +
  `dialog ${p.dialogBox.w}x${p.dialogBox.h} (ratio ${p.ratio.toFixed(4)}, want ${ART_RATIO.toFixed(4)}; width want ${p.expectedW.toFixed(1)}) img fills dialog=${p.fillsDialog} ` +
  `art bands=${p.bands} lines=${p.textLines} items=${p.items} on-art=${p.onArt.length}${p.onArt.length ? ' ' + JSON.stringify(p.onArt.slice(0, 6)) : ''} ` +
  `outside=${p.outside.length}${p.outside.length ? ' ' + JSON.stringify(p.outside.slice(0, 6)) : ''} clashes=${p.clashCount}${p.clashCount ? ' ' + JSON.stringify(p.clashes) : ''} ` +
  `block overflow=${p.overflowingBlocks.length}${p.overflowingBlocks.length ? ' ' + JSON.stringify(p.overflowingBlocks) : ''} min font=${p.minFont}px ` +
  `missing copy=${p.missingCopy.length}${p.missingCopy.length ? ' ' + JSON.stringify(p.missingCopy) : ''} overlay icons=${p.overlayIcons}/${p.iconsTotal} ` +
  `cards=${p.cards} steps=${p.steps} card icons=${p.cardIcons} choices=${p.choices.length} caption=${p.caption.length}ch ` +
  `scroll ${p.dlg.sw}/${p.dlg.cw}x${p.dlg.sh}/${p.dlg.ch} ` +
  `doc ${p.doc.sw}/${p.doc.cw}x${p.doc.sh}/${p.doc.ch} body ${p.body.sw}/${p.body.cw}x${p.body.sh}/${p.body.ch} focus=${p.focusId}`;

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
  const card = document.querySelector('#learn-step [data-tutorial-step]');
  const retry = document.getElementById('tutorial-create-starter');
  const err = document.querySelector('[data-tutorial-starter-error]');
  return { step: card ? card.getAttribute('data-tutorial-step') : null, kind: card ? card.getAttribute('data-tutorial-kind') : null,
    retry: Boolean(retry), retryInCard: Boolean(retry && card && card.contains(retry)), retryText: retry ? retry.textContent.trim() : '',
    transportNote: err ? err.getAttribute('data-tutorial-starter-error') : null, transportNoteShown: shown(err),
    woodlandDialogOpen: document.getElementById('woodland-dialog').open,
    alert: document.getElementById('alert')?.textContent?.trim().slice(0, 200) || '',
    crowns: [...document.querySelectorAll('#crowns g[data-tree-id]')].filter(shown).length,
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
  await click(cdp, '#tutorial-intro-next');
  await click(cdp, '#tutorial-intro-next');
  audit.collect();
  await evaluate(cdp, 'window.__ccfArm()');

  // (a) guard refusal on the first, quiet create from page 3
  await click(cdp, '[data-tutorial-opening="guided"]', 0);
  await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-step="observe"]') && document.getElementById('tutorial-create-starter') &&
    !document.documentElement.classList.contains('busy')`, 'Step 1 retry after an injected guard refusal', 20000);
  await sleep(800);
  const a = await evaluate(cdp, recoveryState);
  const aRequests = intercepted.length;
  if (REVIEW_SHOTS) { mkdirSync(join(out, 'review'), { recursive: true }); await shot(cdp, join('review', `recovery-guard-refusal-${vp}.png`)); }
  const aOk = aRequests === 1 && a.step === 'observe' && a.kind === 'read' && a.retryInCard && a.retryText === 'Create the starter woodland' &&
    /Refused by the local page server/.test(a.alert) && /InjectedGuardRefusal/.test(a.alert) && !a.woodlandDialogOpen && a.seed !== STARTER_SEED;

  // (b) the in-card retry answered by a dropped connection: status shown, no automatic re-send, no dialog
  mode = 'transport';
  await click(cdp, '#tutorial-create-starter', 0);
  await waitFor(cdp, `document.querySelector('[data-tutorial-starter-error="transport"]') && document.getElementById('tutorial-create-starter') &&
    !document.documentElement.classList.contains('busy')`, 'transport status after a dropped connection', 20000);
  await sleep(2000); // long enough for any automatic retry (the old fallback re-opened the dialog and re-posted) to show up
  const b = await evaluate(cdp, recoveryState);
  const bRequests = intercepted.length;
  if (REVIEW_SHOTS) await shot(cdp, join('review', `recovery-transport-${vp}.png`));
  const bOk = bRequests === 2 && b.step === 'observe' && b.retryInCard && b.transportNote === 'transport' && b.transportNoteShown &&
    !b.woodlandDialogOpen && b.seed !== STARTER_SEED;

  // (c) the retry with the server reachable creates the starter woodland quietly
  mode = 'pass';
  await click(cdp, '#tutorial-create-starter', 0);
  await waitFor(cdp, `document.querySelectorAll('#crowns g[data-tree-id]').length > 0 && !document.getElementById('tutorial-create-starter') &&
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
  const cOk = intercepted.length === 3 && c.step === 'observe' && !c.retry && c.transportNote === null && c.crowns > 0 &&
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
    await cdp.send('Page.navigate', { url });
    await waitFor(cdp, `document.getElementById('tutorial-opening')?.open === true && document.querySelector('[data-intro-figure]')`, 'introduction dialog', 30000);
    await sleep(1500); // settle: start-up read and follow-up renders

    phases: { // a labelled block, so the recovery phase still reaches the summary write after finally
    if (PHASE === 'recovery') { await recoveryPhase(cdp, audit); break phases; }

    // ---- G1: the three introduction pages --------------------------------------------------------------------------
    const pages = [];
    const p1 = await introPage(cdp);
    pages.push(p1);
    if (vp === '1920x1080') await shot(cdp, 'intro-page1-with-illustration-1920x1080.png');
    if (REVIEW_SHOTS) { mkdirSync(join(out, 'review'), { recursive: true }); await shot(cdp, join('review', `intro-page1-${vp}.png`)); }
    await pressEnter(cdp); // focus starts on Next: keyboard navigation to page 2
    const p2 = await introPage(cdp);
    pages.push(p2);
    if (vp === '1920x1080') await shot(cdp, 'intro-page2-with-illustration-1920x1080.png');
    if (REVIEW_SHOTS) await shot(cdp, join('review', `intro-page2-${vp}.png`));
    await click(cdp, '#tutorial-intro-next');
    const p3 = await introPage(cdp);
    pages.push(p3);
    if (REVIEW_SHOTS) await shot(cdp, join('review', `intro-page3-${vp}.png`));
    await click(cdp, '#tutorial-intro-back');
    const back = await introPage(cdp);
    await click(cdp, '#tutorial-intro-next');
    const p3again = await introPage(cdp);
    const navOk = !p1.back && p1.next && p2.back && p2.next && p3.back && !p3.next && back.counter === 'Page 2 of 3' && p3again.counter === 'Page 3 of 3' &&
      p3.choices.length === 3 && p3.choices.every((c) => c.shown) && p3.choices.some((c) => c.key === 'guided' && c.text === 'Start Guided Tutorial');
    const titles = pages.map((p) => p.title);
    const artKinds = pages.map((p) => p.art).join(',');
    // The intro pictures must load cleanly: no console/page error, CSP violation, 404/5xx or failed load so far.
    audit.collect();
    const introAudit = { issues: audit.issues.slice(), csp: audit.csp.slice(), bad: audit.bad.slice() };
    const introClean = introAudit.issues.length === 0 && introAudit.csp.length === 0 && introAudit.bad.length === 0;
    const g1ok = pageOk(p1, 1) && pageOk(p2, 2) && pageOk(p3, 3) && pageOk(back, 2) && pageOk(p3again, 3) && navOk && artKinds === 'progression,cycle,transformation' && introClean;
    gate('G1', 'Intro pages as full-panel compositions', g1ok,
      pages.map((p, i) => `P${i + 1} ${pageText(p)}`).join(' | ') + ` | nav: Enter 1->2, click 2->3, Back -> "${back.counter}", Next -> "${p3again.counter}"; ` +
      `choices ${p3.choices.map((c) => c.key + (c.shown ? '' : '(hidden)')).join('/')}; titles ${JSON.stringify(titles)}; ` +
      `intro console/page errors=${introAudit.issues.length}, CSP=${introAudit.csp.length}, 404/5xx/failed=${introAudit.bad.length}`,
      { pages, back, p3again, introAudit });

    // ---- G3 part 1: Steps 5 and 9 from the served lesson module -----------------------------------------------------
    const lesson = await evaluate(cdp, `(async () => { const m = await import(new URL('multi/tutorial/lessons/01-reading-releasing.js', location.href).href);
      const s = (id) => { const x = m.LESSON.steps.find((st) => st.id === id); return { prompt: x.prompt, note: x.note || '', how: x.how, why: x.why }; };
      return { observe: s('observe'), mark: s('mark'), compare1: s('compare1') }; })()`);

    // ---- G2: smooth start ---------------------------------------------------------------------------------------------
    audit.collect();
    await evaluate(cdp, 'window.__ccfArm()');
    await click(cdp, '[data-tutorial-opening="guided"]', 0);
    await waitFor(cdp, `document.querySelectorAll('#crowns g[data-tree-id]').length > 0 && document.querySelector('#learn-step [data-tutorial-step]') &&
      !document.documentElement.classList.contains('busy')`, 'starter woodland drawn with the step card', 60000);
    await sleep(600); // a few more frames after the woodland is drawn
    await evaluate(cdp, 'window.__ccfStop()');
    if (REVIEW_SHOTS) await shot(cdp, join('review', `tutorial-start-${vp}.png`));
    const rec = await evaluate(cdp, '({ ...window.__ccfStart })');
    const after = await evaluate(cdp, `(async () => {
      const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
        for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
        return true; };
      const store = await import(new URL('multi/store.js', location.href).href);
      const v = store.state.view; const sum = v && v.woodlandSummary;
      const card = document.querySelector('#learn-step [data-tutorial-step]');
      return { crowns: [...document.querySelectorAll('#crowns g[data-tree-id]')].filter(shown).length,
        step: card ? card.getAttribute('data-tutorial-step') : null, cardShown: shown(card),
        woodlandDialogOpen: document.getElementById('woodland-dialog').open, anyDialogOpen: Boolean(document.querySelector('dialog[open]')),
        blank: document.getElementById('workspace').getAttribute('data-blank-start'),
        racks: v ? v.areas.length : 0, recipe: store.state.recipe || null,
        retry: Boolean(document.getElementById('tutorial-create-starter')),
        averageDbhCm: sum ? sum.averageDbhCm : null, basalAreaM2PerHa: sum ? sum.basalAreaM2PerHa : null, livingCount: sum ? sum.livingCount : null,
        alert: document.getElementById('alert')?.textContent?.trim().slice(0, 200) || '',
        prompt: card ? card.querySelector('.tutorial-step-prompt')?.textContent.trim() : '',
        note: card ? card.querySelector('.tutorial-step-note')?.textContent.trim() : '',
        how: card ? card.querySelector('#tutorial-how')?.textContent.trim() : '',
        why: card ? card.querySelector('.tutorial-why p')?.textContent.trim() : '',
        floating: document.getElementById('tutorial-prompt')?.textContent.trim() || '' }; })()`);
    audit.collect();
    const g2ok = rec.frames > 0 && rec.openVisibleFrames === 0 && rec.openVisibleMutations === 0 && rec.firstCrownFrame !== null &&
      rec.firstCrownMs <= MAX_START_MS && after.crowns > 0 && after.step === 'observe' && after.cardShown && !after.anyDialogOpen && after.blank === null &&
      after.racks === STARTER_RACKS && after.recipe?.seed === STARTER_SEED && !after.retry &&
      audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0;
    gate('G2', 'Smooth start (no Woodland Builder frame)', g2ok,
      `sampled ${rec.frames} frames from click to settle: woodland-dialog open frames=${rec.openFrames}, open AND visible frames=${rec.openVisibleFrames}, ` +
      `open-attribute changes while open=${rec.openMutations} (visible ${rec.openVisibleMutations}); first crown at frame ${rec.firstCrownFrame} (${rec.firstCrownMs} ms after the click, limit ${MAX_START_MS}); ` +
      `loading note seen on ${rec.loadingSeenFrames} frames; after: crowns=${after.crowns}, racks=${after.racks} (want ${STARTER_RACKS}), recipe seed=${after.recipe?.seed} ` +
      `(want ${STARTER_SEED}), retry offered=${after.retry}, step card=${after.step} shown=${after.cardShown}, ` +
      `any dialog open=${after.anyDialogOpen}, blank attr=${after.blank}; console/page errors=${audit.issues.length}, CSP=${audit.csp.length}, 404/5xx=${audit.bad.length}` +
      (after.alert ? `; alert="${after.alert}"` : ''),
      { rec, after: { ...after, note: undefined, how: undefined, why: undefined }, issues: audit.issues, csp: audit.csp, bad: audit.bad });
    info('engine', `starter woodland engine figures: Average DBH ${after.averageDbhCm} cm, Basal Area ${after.basalAreaM2PerHa} m²/ha, living ${after.livingCount}`,
      { averageDbhCm: after.averageDbhCm, basalAreaM2PerHa: after.basalAreaM2PerHa, livingCount: after.livingCount });

    // ---- G3: copy -----------------------------------------------------------------------------------------------------
    const step1All = [after.prompt, after.note, after.how, after.why].join(' ');
    const s1Note = after.note + ' ' + after.why;
    const c1 = {
      promptExact: after.prompt === STEP1_PROMPT,
      floatingExact: after.floating === STEP1_PROMPT,
      noLivingTree: !/living tree/i.test(step1All),
      dbh: /average dbh/i.test(s1Note) && /trunk width/i.test(s1Note) && /chest height/i.test(s1Note) && /climbs|rise/i.test(s1Note),
      basal: /basal area/i.test(s1Note) && /tightly packed/i.test(s1Note) && /per hectare|one hectare/i.test(s1Note),
      range: /40\s*[–-]\s*55\s*m(²|2)\/ha/.test(s1Note) && /unthinned sitka/i.test(s1Note) && /steps? down/i.test(s1Note),
      ruler: /border ruler/i.test(after.note),
    };
    const m = lesson.mark;
    const mAll = [m.note, m.how, m.why].join(' ');
    const c5 = {
      mainCanopy: /main-canopy/i.test(mAll) && /larger, closer/i.test(mAll) && /upper crown/i.test(mAll),
      notUnderstorey: /suppressed/i.test(mAll) && /understorey/i.test(mAll),
      crowdingClue: /crowding share/i.test(mAll) && /clue/i.test(mAll) && /size|big/i.test(mAll) && /clos/i.test(mAll) && /not an order to cut #1/i.test(mAll),
      windShelter: /wind shelter/i.test(mAll) && /every side/i.test(mAll),
      valuable: /valuable neighbours/i.test(mAll) && /strong/i.test(mAll) && /rare species/i.test(mAll) && /habitat trees/i.test(mAll),
      noSingleRight: /no single right tree/i.test(mAll),
    };
    const c9s = lesson.compare1;
    const sim = jaccard(c9s.prompt, c9s.how);
    const c9 = {
      differ: c9s.prompt !== c9s.how && !c9s.how.includes(c9s.prompt) && !c9s.prompt.includes(c9s.how),
      notNearDuplicate: sim < 0.35,
      noLearnTab: ![c9s.prompt, c9s.note, c9s.how, c9s.why].some((t) => /learn tab/i.test(t)),
      thenNowKept: /then vs\. now/i.test(c9s.how),
    };
    const lessonObserveMatchesCard = lesson.observe.prompt === after.prompt;
    const g3ok = Object.values(c1).every(Boolean) && Object.values(c5).every(Boolean) && Object.values(c9).every(Boolean) && lessonObserveMatchesCard;
    const flags = (o) => Object.entries(o).map(([k, v]) => k + '=' + (v ? 'ok' : 'NO')).join(' ');
    gate('G3', 'Tutorial 1 copy', g3ok,
      `Step 1 (rendered card) prompt="${after.prompt}"; ${flags(c1)} | Step 5 (module) ${flags(c5)} | Step 9 (module) prompt="${c9s.prompt}" ` +
      `how/prompt word overlap=${sim.toFixed(2)} (limit 0.35); ${flags(c9)}; module observe prompt matches card=${lessonObserveMatchesCard}`,
      { step1: { prompt: after.prompt, note: after.note, how: after.how, why: after.why }, step5: m, step9: c9s, c1, c5, c9, sim });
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
