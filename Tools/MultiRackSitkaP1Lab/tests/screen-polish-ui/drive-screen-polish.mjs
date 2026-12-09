// CCF Multi 2D — Screen & layout polish (CCF-2D-SCREENPOLISH-20261201): targeted headless-Chromium check for one viewport.
// Gates (each printed PASS/FAIL with measured numbers; a JSON summary goes to --out, outside the repository):
//   G1 Blank start — zero crowns / racks / stand metrics drawn before an explicit choice, sampled on every animation frame from
//      document start (first paint) through settle, after a reload too; the quiet prompt and New / Saves / Learn stay usable.
//   G2 Always-visible tutorial — after "Guide me…" the step card stays rendered through a tree click (Tree inspector), Crop Tree
//      marking, Work Plan and Close Inspection, never overlapping inspector controls; a collapsed inspector re-expands when the
//      next step starts; the tutorial's own "Pause this lesson" still hides it.
//   G3 Tidy-ups — zero literal "null" text nodes, no overlap/clipping in the status pill (Money On), quick-search hint in the short
//      R<n>-<num> form with zero "MA-", and zero console errors / CSP violations / 404s. Repair 1 (F1) adds the whole defect
//      class: every DOM insert that is handed a null child (replaceChildren / append / prepend, recorded from document start)
//      must land in a container the main.js safety net watches; each watched container must really drop a "null" text node;
//      and the windthrow salvage box (panels/inspector.js) is rendered with Money On / not approved and must pass no null child.
//   --flow learn (repair 1, F2/F3), on its own fresh session:
//   G4 Learn -> Lesson 1 — dismiss the opening dialog (still blank), open Learn, Start "Transforming a Small Plantation": the
//      lesson's starter woodland is drawn (crowns, racks, stand metrics, lens bar incl. Trees) with the running step card (step 1)
//      visible in the dock, and a tree click keeps it visible. Nothing is drawn before the Start click.
//   G5 Learn folds away — on the blank start, the open Learn column can be collapsed back to the empty canvas and re-expanded.
// Needs a FRESH server session per flow (the runner starts one per flow and viewport). The capability URL is never printed.
// Usage: EDGE=/usr/bin/chromium node drive-screen-polish.mjs --url <capability>/multi --out <dir> --viewport 1280x720 [--flow main|learn]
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
const FLOW = opt('flow', 'main');
const BROWSER = process.env.EDGE || '/usr/bin/chromium';
// UI Redesign Slice 2: the Starting Menu's heading replaced the blank-start prompt.
const PROMPT_TEXT = 'Where would you like to begin?';
const vp = `${VW}x${VH}`;

let failures = 0;
const summary = { task: 'CCF-2D-SCREENPOLISH-20261201', viewport: vp, flow: FLOW, browser: BROWSER, startedUtc: new Date().toISOString(), gates: {}, info: {} };
const log = (line) => console.log(line);
function gate(id, name, ok, detail, data) {
  log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${id} ${name}: ${detail}`);
  if (!ok) failures++;
  summary.gates[id] = { name, pass: ok, detail, ...(data ? { data } : {}) };
}
const info = (key, line, data) => { log(`INFO [${vp}] ${line}`); summary.info[key] = data === undefined ? line : data; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
async function launch() {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-screen-polish-' + process.pid + '-' + Date.now());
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
async function click(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 20000);
  const rect = await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const top = document.elementFromPoint(x, y);
    return { x, y, ok: r.width > 0 && r.height > 0, hit: Boolean(top && (top === e || e.contains(top))) }; })()`);
  if (!rect || !rect.ok) throw new Error('cannot click ' + selector + ' (not rendered)');
  if (!rect.hit) throw new Error('cannot click ' + selector + ' (covered at its centre)');
  await mouseAt(cdp, rect.x, rect.y);
  await sleep(250);
}
async function shot(cdp, name) {
  await sleep(400);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(join(out, name), Buffer.from(data.data, 'base64'));
  log('SHOT ' + name);
  summary.screenshots = (summary.screenshots || []).concat(name);
}
async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => { const r = await fetch(${JSON.stringify(path)}, ${body === undefined
    ? `{ method: 'GET', cache: 'no-store' }`
    : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text(); let p = null; try { p = JSON.parse(raw); } catch {} return { status: r.status, payload: p }; })()`);
}
// Containers whose stray "null" text main.js removes (NULL_TEXT_CONTAINERS there); a null child handed to any other element fails G3.
const GUARDED = ['learn-step', 'learn-then-now', 'woodland-preview', 'inspection-tree', 'salvage-inspector'];
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
const STORE = "(await import(new URL('multi/store.js', location.href).href))";

function makeAuditor(cdp) {
  const issues = [], csp = [], bad = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') issues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') issues.push(JSON.stringify(e.params.args).slice(0, 300));
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
        // A deliberate server refusal (400/409) is logged by Chromium as a failed resource; it is not a page error.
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

// Installed before any page script on every navigation: samples the page on every animation frame (and on every DOM mutation
// of the map layers) and keeps the maximum of what was drawn, until the driver marks the explicit choice with __ccfChoice().
const BLANK_PROBE = `(() => {
  // F1 defect class: a null/undefined child passed to replaceChildren / append / prepend becomes a literal "null" text node.
  // Record every such call (whatever renderer made it), with whether its target sits in a watched container at call time.
  const nullInserts = []; window.__ccfNullInserts = nullInserts; window.__ccfSynthetic = false;
  const guarded = ${JSON.stringify(GUARDED)};
  for (const name of ['replaceChildren', 'append', 'prepend']) {
    const original = Element.prototype[name];
    Element.prototype[name] = function (...nodes) {
      if (!window.__ccfSynthetic && nodes.some((n) => n === null || n === undefined)) {
        const host = this.id ? this : (this.parentElement && this.parentElement.closest('[id]'));
        const inGuard = guarded.some((id) => { const g = document.getElementById(id); return Boolean(g && (g === this || g.contains(this))); });
        nullInserts.push({ method: name, where: host ? host.id : '(no id)', connected: this.isConnected, guarded: inGuard,
          stack: (new Error().stack || '').split('\\n').slice(2, 4).map((l) => l.trim().replace(/\\/s\\/[0-9a-f]{64}\\//, '/s/<cap>/')).join(' | ') });
      }
      return original.apply(this, nodes);
    };
  }
  const rec = { frames: 0, maxCrowns: 0, maxRackParts: 0, maxMetrics: 0, maxNull: 0, firstFrame: null, mutationsWithTrees: 0, stopped: false, metricNames: [] };
  window.__ccfBlank = rec;
  window.__ccfChoice = () => { rec.stopped = true; };
  const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
    return true; };
  const METRICS = ['.ov-status', '#stand-chip', '#year-value', '#status-cash', '#status-hours', '#woodland-minimap', '#lens-bar', '#legend-bar', '#map-nav', '#area-cards .lane-strip-pill', '#area-cards .area-card', '#rank-layer'];
  const nullCount = () => { let n = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (t.nodeValue.trim() === 'null') n++; return n; };
  const sample = () => {
    if (rec.stopped || !document.body) return;
    const crowns = [...document.querySelectorAll('#crowns g[data-tree-id]')].filter(shown).length;
    const rackParts = [...document.querySelectorAll('#lane-borders > *, #lane-labels > *, #ground > *, #woodland-minimap [data-minimap-lane]')].filter(shown).length;
    const metricHits = METRICS.filter((s) => [...document.querySelectorAll(s)].some(shown));
    rec.frames++;
    if (rec.firstFrame === null) rec.firstFrame = { t: Math.round(performance.now()), crowns, rackParts, metrics: metricHits.length, readyState: document.readyState };
    rec.maxCrowns = Math.max(rec.maxCrowns, crowns);
    rec.maxRackParts = Math.max(rec.maxRackParts, rackParts);
    if (metricHits.length > rec.maxMetrics) { rec.maxMetrics = metricHits.length; rec.metricNames = metricHits; }
    if (rec.frames % 3 === 0) rec.maxNull = Math.max(rec.maxNull, nullCount());
  };
  const loop = () => { sample(); if (!rec.stopped) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  new MutationObserver((records) => {
    if (rec.stopped) return;
    for (const r of records) for (const n of r.addedNodes) {
      if (n.nodeType === 1 && (n.matches?.('g[data-tree-id]') || n.querySelector?.('g[data-tree-id]')) && n.closest?.('#crowns')) rec.mutationsWithTrees++;
    }
  }).observe(document, { childList: true, subtree: true });
})();`;

const SHOWN_JS = `const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; }
  return true; };
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; };
  const meet = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y));`;

// The dock state: visible box, the step text, hit-test at its centre, and overlap with the given inspector controls.
async function dockState(cdp, controls) {
  return evaluate(cdp, `(() => { ${SHOWN_JS}
    const dock = document.getElementById('tutorial-dock');
    const promptEl = document.querySelector('#learn-step .tutorial-step-prompt') || document.querySelector('#learn-step .tutorial-complete');
    const side = document.getElementById('side'), map = document.querySelector('.map-panel');
    const vis = shown(dock);
    const d = vis ? box(dock) : null;
    let hit = false;
    if (vis) { const t = document.elementFromPoint(d.x + d.w / 2, d.y + Math.min(d.h / 2, 20)); hit = Boolean(t && dock.contains(t)); }
    const ctl = ${JSON.stringify(controls || [])}.map((s) => { const e = document.querySelector(s); if (!shown(e)) return { s, shown: false };
      const b = box(e); return { s, shown: true, overlap: d ? meet(d, b) : 0 }; });
    const mapBox = map ? box(map) : null;
    return { visible: vis, box: d, text: promptEl ? promptEl.textContent.trim() : '', hit, controls: ctl,
      overlapsMap: Boolean(d && mapBox && meet(d, mapBox) > 0), insideViewport: Boolean(d && d.x >= 0 && d.y >= 0 && d.r <= innerWidth && d.b <= innerHeight),
      pane: side.getAttribute('data-pane'), inspector: document.getElementById('workspace').getAttribute('data-inspector'),
      step: document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null,
      active: dock.getAttribute('data-tutorial-active') }; })()`);
}
const dockOk = (s) => s.visible && s.box && s.box.w > 0 && s.box.h > 0 && s.text.length > 0 && s.hit && !s.overlapsMap && s.insideViewport &&
  s.controls.every((c) => !c.shown || c.overlap === 0);
const dockText = (s) => `dock ${s.visible ? `${s.box.w}x${s.box.h}@${s.box.x},${s.box.y}` : 'NOT visible'}, step=${s.step}, text="${s.text.slice(0, 60)}", ` +
  `hit=${s.hit}, overMap=${s.overlapsMap}, controls ${s.controls.filter((c) => c.shown).map((c) => c.s + ':' + c.overlap).join(' ') || 'none shown'}, pane=${s.pane}, inspector=${s.inspector}`;

const INTRO_TO_MENU = async (cdp) => {
  await waitFor(cdp, `document.getElementById('intro-screen')?.open === true`, 'painted introduction', 30000);
  for (const [page, btn] of [[0, 'next'], [1, 'next'], [2, 'next'], [3, 'begin']]) { // Continue on the opening title first
    await click(cdp, `#intro-screen [data-intro-page="${page}"] [data-intro-${btn}]`);
    await sleep(300);
  }
  await waitFor(cdp, `!document.getElementById('start-menu').hidden`, 'Starting Menu', 10000);
};

async function blankSnapshot(cdp) {
  return evaluate(cdp, `(() => { ${SHOWN_JS}
    const rec = window.__ccfBlank || null;
    const prompt = document.getElementById('start-menu');
    const buttons = ['woodland-open', 'saves-open', 'start-guided'].map((id) => { const e = document.getElementById(id); if (!shown(e)) return { id, ok: false };
      const b = box(e); const t = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); return { id, ok: Boolean(t && e.contains(t)) }; });
    return { rec: rec ? { ...rec } : null, crownsNow: document.querySelectorAll('#crowns g[data-tree-id]').length,
      lanesNow: document.querySelectorAll('#lane-borders > *, #lane-labels > *').length,
      blankAttr: document.getElementById('workspace').getAttribute('data-blank-start'),
      prompt: { shown: shown(prompt), text: document.getElementById('start-menu-title') ? document.getElementById('start-menu-title').textContent : null }, buttons,
      dialogOpen: Boolean(document.querySelector('dialog[open]')), legacyOpeningPresent: Boolean(document.getElementById('tutorial-opening')) }; })()`);
}

async function nullScan(cdp) {
  return evaluate(cdp, `(() => { ${SHOWN_JS}
    const found = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) { if (/(^|[^A-Za-z0-9_])null([^A-Za-z0-9_]|$)/.test(t.nodeValue)) { const p = t.parentElement;
      found.push({ where: (p.closest('[id]') || p).id, text: t.nodeValue.trim().slice(0, 60), visible: shown(p) }); } }
    return found; })()`);
}

async function pickCrown(cdp, avoidId) {
  return evaluate(cdp, `(() => {
    for (const g of document.querySelectorAll('#crowns g[data-tree-id]')) {
      if (g.getAttribute('data-tree-id') === ${JSON.stringify(avoidId || '')}) continue;
      const c = g.querySelector('circle.crown') || g; const r = c.getBoundingClientRect();
      if (r.width < 12) continue;
      const x = r.left + r.width / 2, y = r.top + r.height / 2; const top = document.elementFromPoint(x, y);
      if (top && top.closest('g[data-tree-id]') === g) return { id: g.getAttribute('data-tree-id'), x, y };
    }
    return null; })()`);
}
async function selectCrown(cdp, avoidId) {
  const pick = await pickCrown(cdp, avoidId);
  if (!pick) throw new Error('no hit-testable crown on the map');
  await mouseAt(cdp, pick.x, pick.y);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() !== null && !st.state.busy; })()`, 'tree selection');
  await waitFor(cdp, `!document.getElementById('inspector-body').hidden && document.getElementById('side').getAttribute('data-pane') === 'tree'`, 'tree inspector');
  await sleep(300);
  return evaluate(cdp, `(async () => { const st = ${STORE}; return { id: st.selectedId(), label: st.treeLabel(st.selectedId()) }; })()`);
}
const stepIdOf = (cdp) => evaluate(cdp, `document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null`);

const TREE_CONTROLS = ['#inspect-close', '#crop-button', '#insp-id', '#insp-key', '#inspector-heading', '#quick-id'];
const PLAN_CONTROLS = ['#plan-heading', '#approve', '#execute', '#plan-card-eyebrow'];

// ---- Learn flow (repair 1, F2/F3): its own fresh session -----------------------------------------------------------------
// The player dismisses the opening dialog, follows the blank-start prompt to Learn and starts Lesson 1 from the lesson list.
const LESSON_1 = '01-reading-releasing';
async function learnFlow(cdp, audit) {
  await cdp.send('Page.navigate', { url });
  await waitFor(cdp, `window.__ccfBlank && window.__ccfBlank.frames > 0`, 'first frame', 15000);
  await INTRO_TO_MENU(cdp);
  await sleep(1500);
  const dismissed = await blankSnapshot(cdp);
  // UI Redesign Slice 2: Learn is behind the Starting Menu until a choice is made, so this flow is not reachable as written.
  // Its fold check (G5) belonged to the old blank canvas; the Starting Menu replaced that canvas.
  await click(cdp, '#learn-open');
  await waitFor(cdp, `document.getElementById('side').getAttribute('data-pane') === 'learn' && document.querySelector('[data-tutorial-start="${LESSON_1}"]') !== null`, 'Learn lesson list');
  await sleep(400);
  // G5 (F3): the open Learn column folds away to the empty canvas and comes back, all on the blank start.
  const sideState = () => evaluate(cdp, `(() => { ${SHOWN_JS}
    const t = document.getElementById('inspector-toggle'); const tv = shown(t); let hit = false;
    if (tv) { const b = box(t); const top = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); hit = Boolean(top && t.contains(top)); }
    return { side: shown(document.getElementById('side')), pane: document.getElementById('side').getAttribute('data-pane'), toggle: tv, hit,
      inspector: document.getElementById('workspace').getAttribute('data-inspector'), blank: document.getElementById('workspace').getAttribute('data-blank-start'),
      prompt: shown(document.getElementById('start-menu')), crowns: document.querySelectorAll('#crowns g[data-tree-id]').length }; })()`);
  const learnOpen = await sideState();
  let folded = null, unfolded = null, foldError = null;
  try {
    await click(cdp, '#inspector-toggle');
    await waitFor(cdp, `document.getElementById('workspace').getAttribute('data-inspector') === 'collapsed'`, 'Learn column collapsed', 5000);
    await sleep(300);
    folded = await sideState();
    await click(cdp, '#inspector-toggle');
    await waitFor(cdp, `document.getElementById('workspace').getAttribute('data-inspector') === 'open'`, 'Learn column expanded', 5000);
    await sleep(300);
    unfolded = await sideState();
  } catch (error) { foldError = error.message; }
  const g5ok = learnOpen.side && learnOpen.pane === 'learn' && learnOpen.toggle && learnOpen.hit && !foldError &&
    folded && !folded.side && folded.toggle && folded.hit && folded.blank === 'true' && folded.prompt && folded.crowns === 0 &&
    unfolded && unfolded.side && unfolded.pane === 'learn' && unfolded.blank === 'true';
  const sideText = (s) => s ? `side=${s.side} pane=${s.pane} toggle=${s.toggle}/hit=${s.hit} inspector=${s.inspector} blank=${s.blank} prompt=${s.prompt} crowns=${s.crowns}` : 'n/a';
  gate('G5', 'Learn folds away on the blank start', g5ok,
    `Learn open: ${sideText(learnOpen)} | collapsed: ${sideText(folded)} | expanded again: ${sideText(unfolded)}${foldError ? ' | ERROR ' + foldError : ''}`,
    { learnOpen, folded, unfolded, foldError });
  // G4 (F2): Start Lesson 1 from the lesson list. Nothing may be drawn before this click.
  const preStart = await blankSnapshot(cdp);
  await evaluate(cdp, `window.__ccfChoice()`);
  await click(cdp, `[data-tutorial-start="${LESSON_1}"]`);
  let drawn = true;
  try {
    await waitFor(cdp, `document.querySelectorAll('#crowns g[data-tree-id]').length > 0 && !document.querySelector('dialog[open]') && !document.documentElement.classList.contains('busy')`, 'lesson woodland drawn', 60000);
    await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-step]') !== null`, 'tutorial step card');
  } catch (error) { drawn = false; info('learnWait', 'wait failed: ' + error.message); }
  await sleep(800);
  const started = await evaluate(cdp, `(async () => { ${SHOWN_JS} const st = ${STORE};
    const crowns = [...document.querySelectorAll('#crowns g[data-tree-id]')].filter(shown).length;
    const racks = [...document.querySelectorAll('#lane-borders > *, #lane-labels > *')].filter(shown).length;
    const v = st.state.view;
    return { crowns, racks, blank: document.getElementById('workspace').getAttribute('data-blank-start'),
      stand: shown(document.getElementById('stand-chip')), standText: (document.getElementById('stand-chip')?.textContent || '').replace(/\s+/g, ' ').trim(),
      lensBar: shown(document.getElementById('lens-bar')), treesLens: shown(document.querySelector('[data-lens-btn="trees"]')),
      starter: Boolean(st.state.recipe), areas: v ? v.areas.length : 0, dialogOpen: Boolean(document.querySelector('dialog[open]')),
      createStarterButton: Boolean(document.getElementById('tutorial-create-starter')) }; })()`);
  const s1 = await dockState(cdp, []);
  await shot(cdp, `learn-lesson1-start-${vp}.png`);
  let treeStep = null, treeErr = null;
  try {
    const t = await selectCrown(cdp);
    treeStep = { label: t.label, dock: await dockState(cdp, TREE_CONTROLS) };
  } catch (error) { treeErr = error.message; }
  audit.collect();
  const pre = preStart.rec;
  const g4ok = dismissed.blankAttr === 'true' && dismissed.prompt.shown && dismissed.crownsNow === 0 &&
    pre.maxCrowns === 0 && pre.maxRackParts === 0 && pre.maxMetrics === 0 && pre.mutationsWithTrees === 0 && preStart.crownsNow === 0 &&
    drawn && started.blank === null && started.crowns > 0 && started.racks > 0 && started.stand && started.lensBar && started.treesLens &&
    started.starter && !started.dialogOpen && s1.step === 'observe' && dockOk(s1) &&
    !treeErr && treeStep && dockOk(treeStep.dock) && treeStep.dock.pane === 'tree' &&
    audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0;
  gate('G4', 'Learn -> Lesson 1 starts on a drawn woodland', g4ok,
    `after dismiss blank=${dismissed.blankAttr} prompt=${dismissed.prompt.shown} crowns=${dismissed.crownsNow}; before Start over ${pre.frames} frames max crowns=${pre.maxCrowns} rackParts=${pre.maxRackParts} metrics=${pre.maxMetrics} treeMutations=${pre.mutationsWithTrees}; ` +
    `after Start: blank attr=${started.blank}, crowns=${started.crowns}, rack parts=${started.racks}, racks in view=${started.areas}, starter recipe=${started.starter}, stand chip=${started.stand} "${started.standText.slice(0, 50)}", lens bar=${started.lensBar} Trees lens=${started.treesLens}, ` +
    `create-starter button=${started.createStarterButton}; step card: ${dockText(s1)} | tree click ${treeStep ? treeStep.label + ': ' + dockText(treeStep.dock) : 'FAILED ' + treeErr}; ` +
    `console errors ${audit.issues.length}, CSP ${audit.csp.length}, 404/5xx ${audit.bad.length}`,
    { dismissed: { blankAttr: dismissed.blankAttr, prompt: dismissed.prompt }, preStart: pre, started, step1: s1, treeStep, issues: audit.issues.slice(0, 5), bad: audit.bad.slice(0, 5) });
}

async function main() {
  if (!url) throw new Error('--url is required');
  mkdirSync(out, { recursive: true });
  const { cdp, child, profile, version } = await launch();
  summary.browserVersion = version;
  log(`INFO [${vp}] browser ${BROWSER} (${version})`);
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: BLANK_PROBE });
    const audit = makeAuditor(cdp);

    if (FLOW === 'learn') await learnFlow(cdp, audit);
    else {
      // ---- G1 Blank start: fresh profile, fresh server session --------------------------------------------------------------
      await cdp.send('Page.navigate', { url });
      // First paint: the earliest sample the probe took (its first animation frame).
      await waitFor(cdp, `window.__ccfBlank && window.__ccfBlank.frames > 0`, 'first frame', 15000);
      const first = await blankSnapshot(cdp);
      await INTRO_TO_MENU(cdp);
      await sleep(2500); // settle: the start-up read and any follow-up renders have all happened behind the Starting Menu
      const settled = await blankSnapshot(cdp);
      const dismissed = await blankSnapshot(cdp);
      await shot(cdp, `blank-start-${vp}.png`);
      // A reload of the same untouched session must stay blank too (the dialog returns because no opening was chosen).
      await cdp.send('Page.reload', { ignoreCache: true });
      await waitFor(cdp, `window.__ccfBlank && window.__ccfBlank.frames > 0`, 'first frame after reload', 15000);
      const reloadFirst = await blankSnapshot(cdp);
      await INTRO_TO_MENU(cdp);
      await sleep(1500);
      const reloadSettled = await blankSnapshot(cdp);
      const r1 = settled.rec, r2 = reloadSettled.rec;
      const g1ok = first.rec.firstFrame.crowns === 0 && first.rec.firstFrame.rackParts === 0 && first.rec.firstFrame.metrics === 0 &&
        r1.maxCrowns === 0 && r1.maxRackParts === 0 && r1.maxMetrics === 0 && r1.mutationsWithTrees === 0 &&
        r2.maxCrowns === 0 && r2.maxRackParts === 0 && r2.maxMetrics === 0 && r2.mutationsWithTrees === 0 &&
        reloadFirst.rec.firstFrame.crowns === 0 && settled.crownsNow === 0 && settled.lanesNow === 0 && settled.blankAttr === 'true' &&
        dismissed.prompt.shown && dismissed.prompt.text === PROMPT_TEXT && dismissed.buttons.every((b) => b.ok) && !dismissed.dialogOpen;
      gate('G1', 'Blank start (no default-stand flash)', g1ok,
        `first paint crowns=${first.rec.firstFrame.crowns} rackParts=${first.rec.firstFrame.rackParts} metrics=${first.rec.firstFrame.metrics} (readyState ${first.rec.firstFrame.readyState}); ` +
        `settle over ${r1.frames} frames max crowns=${r1.maxCrowns} rackParts=${r1.maxRackParts} metrics=${r1.maxMetrics} [${r1.metricNames.join(',')}] treeMutations=${r1.mutationsWithTrees}; ` +
        `reload over ${r2.frames} frames max crowns=${r2.maxCrowns} rackParts=${r2.maxRackParts} metrics=${r2.maxMetrics} treeMutations=${r2.mutationsWithTrees}; ` +
        `after dismiss prompt shown=${dismissed.prompt.shown} text-exact=${dismissed.prompt.text === PROMPT_TEXT}, buttons ${dismissed.buttons.map((b) => b.id + ':' + b.ok).join(' ')}`,
        { first: first.rec.firstFrame, settled: r1, reload: r2, dismissed: { prompt: dismissed.prompt, buttons: dismissed.buttons } });
      audit.collect();

      // ---- G2 Always-visible tutorial ---------------------------------------------------------------------------------------
      // "Guide me through transforming a small woodland" starts Tutorial 1 and creates its starter woodland (Money On).
      await evaluate(cdp, `window.__ccfChoice()`);
      await click(cdp, '#start-guided');
      await waitFor(cdp, `document.querySelectorAll('#crowns g[data-tree-id]').length > 0 && !document.querySelector('dialog[open]') && !document.documentElement.classList.contains('busy')`, 'starter woodland drawn', 60000);
      await waitFor(cdp, `document.querySelector('#learn-step [data-tutorial-step]') !== null`, 'tutorial step card');
      await sleep(600);
      const g2 = {};
      g2.start = await dockState(cdp, []);
      const tree1 = await selectCrown(cdp);
      g2.tree = await dockState(cdp, TREE_CONTROLS);
      await shot(cdp, `tutorial-visible-with-tree-inspector-${vp}.png`);
      // Read steps continue from the dock itself while the Tree inspector stays open.
      for (let i = 0; i < 4; i++) {
        const step = await stepIdOf(cdp);
        if (step === 'crop' || step === null) break;
        await click(cdp, '#tutorial-continue');
        await waitFor(cdp, `(document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null) !== ${JSON.stringify(step)}`, 'step after ' + step);
      }
      g2.beforeCrop = await stepIdOf(cdp);
      await click(cdp, '#crop-button');
      await waitFor(cdp, `(async () => { const st = ${STORE}; return !st.state.busy && st.state.view.areas.some((a) => a.cropTreeIds.includes(${JSON.stringify(tree1.id)})); })()`, 'Crop Tree marked');
      await sleep(800);
      g2.crop = await dockState(cdp, TREE_CONTROLS);
      await click(cdp, '[data-pane-button="plan"]');
      await sleep(400);
      g2.plan = await dockState(cdp, PLAN_CONTROLS);
      await click(cdp, '[data-pane-button="tree"]');
      await sleep(300);
      await click(cdp, '#inspect-close');
      await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === null; })()`, 'inspection closed');
      await sleep(400);
      g2.closed = await dockState(cdp, ['#inspector-empty', '#quick-id']);
      const closedNotLearn = g2.closed.pane !== 'learn';
      // G3 part 1 (taken here, while the lesson runs): the Then vs. Now box on the Learn pane is filled once the Crop Tree was
      // marked; scan the whole page there for literal "null" text, then return to the Tree pane.
      // UI Redesign Slice 2: Learn is the top-bar button (the panel's Learn view sits behind its More tab).
      await click(cdp, '#learn-open');
      await sleep(500);
      const thenNow = await evaluate(cdp, `(() => { const b = document.getElementById('learn-then-now'); return { hidden: b.hidden, table: Boolean(b.querySelector('table')), text: b.textContent.slice(0, 80) }; })()`);
      const nullLearn = await nullScan(cdp);
      g2.learn = await dockState(cdp, ['#learn-heading', '#learn-menu']);
      await click(cdp, '[data-pane-button="tree"]');
      await sleep(300);
      // Auto-expand: collapse the inspector, then let the next step start. Drive the lesson to its "mark" step first (select the
      // Crop Tree so its competitors show), collapse, queue a Fell through the server and re-read: "mark" completes, the next
      // step starts and the inspector must expand by itself.
      let autoExpand = { reached: false };
      try {
        if ((await stepIdOf(cdp)) === 'competitors') {
          const crop = await evaluate(cdp, `(() => { const g = document.querySelector('#crowns g[data-tree-id="${tree1.id}"]'); const c = g && (g.querySelector('circle.crown') || g);
            if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
          if (crop) {
            await mouseAt(cdp, crop.x, crop.y);
            await waitFor(cdp, `(document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null) !== 'competitors'`, 'competitors step done', 20000);
          }
        }
        const stepBefore = await stepIdOf(cdp);
        if (stepBefore === 'mark') {
          await click(cdp, '#inspector-toggle');
          await waitFor(cdp, `document.getElementById('workspace').getAttribute('data-inspector') === 'collapsed'`, 'inspector collapsed');
          const collapsed = await dockState(cdp, []);
          const view = (await fetchJson(cdp, 'api/multi/view')).payload.view;
          const areaId = await evaluate(cdp, `(async () => { const st = ${STORE}; return st.state.areaId; })()`);
          const trees = view.areas.find((a) => a.areaId === areaId).trees.filter((t) => t.isLiving !== false && !view.areas.find((a) => a.areaId === areaId).cropTreeIds.includes(t.treeId));
          let queued = null;
          let v = view;
          for (const t of trees.slice(0, 40)) {
            const r = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(v), areaId, treeId: t.treeId, reason: 'screen-polish gate: next tutorial step' });
            v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
            if (r.status === 200) { queued = t.treeId; break; }
          }
          await evaluate(cdp, `(async () => { const st = ${STORE}; await st.hooks.reread(false); return true; })()`);
          await waitFor(cdp, `(document.querySelector('#learn-step [data-tutorial-step]')?.getAttribute('data-tutorial-step') || null) !== 'mark'`, 'mark step done', 20000);
          await sleep(500);
          const after = await dockState(cdp, TREE_CONTROLS);
          autoExpand = { reached: true, collapsedBefore: collapsed.inspector === 'collapsed', queued: Boolean(queued), stepBefore, stepAfter: after.step,
            expanded: after.inspector === 'open', dockVisible: dockOk(after), after };
        } else {
          autoExpand = { reached: false, why: 'lesson was at step ' + stepBefore + ', not mark' };
        }
      } catch (error) { autoExpand = { reached: false, why: error.message }; }
      // The tutorial's own control still wins: "Pause this lesson" hides the dock, and a tree click does not bring it back.
      let pause = { checked: false };
      try {
        // UI Redesign Slice 2: Pause this lesson moved from the card to the Lessons List (Learn).
        await click(cdp, '#learn-open');
        await sleep(300);
        await click(cdp, '#tutorial-menu-pause');
        await sleep(500);
        const paused = await dockState(cdp, []);
        await selectCrown(cdp);
        const pausedTree = await dockState(cdp, []);
        pause = { checked: true, hiddenAfterPause: !paused.visible && paused.active === 'false', hiddenAfterTreeClick: !pausedTree.visible };
      } catch (error) { pause = { checked: false, why: error.message }; }
      const g2ok = dockOk(g2.start) && dockOk(g2.tree) && g2.tree.pane === 'tree' && dockOk(g2.crop) && dockOk(g2.plan) && g2.plan.pane === 'plan' &&
        dockOk(g2.closed) && closedNotLearn && dockOk(g2.learn) && (!autoExpand.reached || (autoExpand.collapsedBefore && autoExpand.expanded && autoExpand.dockVisible)) &&
        pause.checked && pause.hiddenAfterPause && pause.hiddenAfterTreeClick;
      gate('G2', 'Always-visible tutorial step', g2ok,
        `start: ${dockText(g2.start)} | tree click ${tree1.label}: ${dockText(g2.tree)} | crop marked (from step ${g2.beforeCrop}): ${dockText(g2.crop)} | ` +
        `Work Plan: ${dockText(g2.plan)} | Close Inspection (Learn not reopened=${closedNotLearn}): ${dockText(g2.closed)} | ` +
        `auto-expand: ${autoExpand.reached ? `collapsed=${autoExpand.collapsedBefore} → step ${autoExpand.stepBefore}→${autoExpand.stepAfter}, expanded=${autoExpand.expanded}, dock ok=${autoExpand.dockVisible}` : 'NOT REACHED (' + autoExpand.why + ')'} | ` +
        `pause: hidden=${pause.hiddenAfterPause}, stays hidden after tree click=${pause.hiddenAfterTreeClick}`,
        { ...g2, autoExpand, pause });
      audit.collect();

      // ---- G3 Tidy-ups --------------------------------------------------------------------------------------------------------
      // 1. Literal "null": the Learn-pane scan above (Then vs. Now filled), the Tree pane now, and the probe's pre-choice maximum.
      const nullTree = await nullScan(cdp);
      // 2. Status pill with Money On (the Tutorial 1 starter is a Money On woodland). A search miss raises an alert so the badge shows.
      await click(cdp, '#quick-id');
      await evaluate(cdp, `(() => { const i = document.getElementById('quick-id'); i.value = 'R9-9999'; return true; })()`);
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await sleep(600);
      await evaluate(cdp, `(() => { const i = document.getElementById('quick-id'); i.value = ''; i.blur(); return true; })()`);
      await sleep(300);
      const pill = await evaluate(cdp, `(() => { ${SHOWN_JS}
        const p = document.querySelector('.ov-status'); const pb = box(p);
        const items = [['year', '.year-chip'], ['cash', '#status-cash'], ['hours', '#status-hours'], ['stand', '#stand-chip'], ['alert', '#alert-badge']]
          .map(([k, s]) => { const e = p.querySelector(s); const vis = shown(e); return { k, vis, box: vis ? box(e) : null, sw: e ? e.scrollWidth : 0, cw: e ? e.clientWidth : 0, text: e ? e.textContent.replace(/\\s+/g, ' ').trim() : '' }; });
        const vis = items.filter((i) => i.vis);
        const overlaps = [];
        for (let a = 0; a < vis.length; a++) for (let b = a + 1; b < vis.length; b++) { const m = meet(vis[a].box, vis[b].box); if (m > 0.5) overlaps.push(vis[a].k + '/' + vis[b].k + ':' + m); }
        const clipped = vis.filter((i) => i.sw > i.cw + 1 || i.box.x < pb.x - 0.5 || i.box.r > pb.r + 0.5 || i.box.y < pb.y - 0.5 || i.box.b > pb.b + 0.5).map((i) => i.k);
        const others = [...document.querySelectorAll('.ov-top-left > *:not(.ov-status), .ov-top-right > *, .ov-left > *, #inspector-toggle, .ov-top-centre > *')].filter(shown).map((e) => ({ id: e.id || e.className, m: meet(box(e), pb) })).filter((o) => o.m > 0);
        const map = box(document.querySelector('.map-panel'));
        return { pill: pb, items, overlaps, clipped, others, inMap: pb.x >= map.x && pb.r <= map.r && pb.y >= map.y, inViewport: pb.x >= 0 && pb.r <= innerWidth,
          money: !document.getElementById('status-cash').hidden && !document.getElementById('status-hours').hidden }; })()`);
      await shot(cdp, `money-on-pill-${vp}.png`);
      const allItems = pill.items.filter((i) => i.vis).length;
      // 3. Quick-search hint in the short tree-label form, with zero raw "MA-" hints.
      const hint = await evaluate(cdp, `(() => { const q = document.getElementById('quick-id'), t = document.getElementById('tree-search');
        const lab = (id) => document.querySelector('label[for="' + id + '"]')?.textContent || '';
        const empty = document.getElementById('inspector-empty')?.textContent || '';
        return { quickPlaceholder: q.placeholder, quickLabel: lab('quick-id'), treePlaceholder: t.placeholder, treeLabel: lab('tree-search'), empty }; })()`);
      const hintTexts = [hint.quickPlaceholder, hint.quickLabel, hint.treePlaceholder, hint.treeLabel, hint.empty];
      const hintOk = /\bR\d+-\d+\b/.test(hint.quickPlaceholder) && /\bR\d+-\d+\b/.test(hint.treePlaceholder) && hintTexts.every((s) => !/MA-/.test(s));
      // The hint's format really works: typing the selected tree's short label finds it.
      await selectCrown(cdp);
      const typed = await evaluate(cdp, `(async () => { const st = ${STORE}; const id = st.selectedId(); return { id, label: st.treeLabel(id) }; })()`);
      await click(cdp, '#inspect-close');
      await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === null; })()`, 'inspection closed for typed search');
      await click(cdp, '#quick-id');
      await evaluate(cdp, `(() => { document.getElementById('quick-id').value = ${JSON.stringify(typed.label)}; return true; })()`);
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === ${JSON.stringify(typed.id)}; })()`, 'typed short label selects the tree', 10000).catch(() => false);
      const typedOk = await evaluate(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === ${JSON.stringify(typed.id)}; })()`);
      // 4. (Repair 1, F1) The windthrow salvage box with Money On and the order not approved: render the Tree inspector once with a
      // windthrown fallen stem recorded under the selected tree (a test-only stand-in for Core's Stage 4 readout, restored at
      // once) and read the box synchronously, before any observer could tidy it, so this checks the panels/inspector.js source.
      const salvage = await evaluate(cdp, `(async () => { const st = ${STORE};
        const insp = await import(new URL('multi/panels/inspector.js', location.href).href);
        const s = st.state, areaId = s.areaId, treeId = st.selectedId();
        if (!treeId) return { ran: false, why: 'no tree selected' };
        const saved = { stage4: s.stage4, lens: s.lens, economyEnabled: s.economyEnabled };
        const before = window.__ccfNullInserts.length;
        try {
          s.stage4 = { areas: [{ areaId, trees: [], canopy: { fallenDeadwood: [{ treeId, deadwoodId: 'DW-gate', cause: 'windthrow', deathYear: 0, estimatedVolumeM3: 0.5 }] } }],
            jayWindstorms: { pendingSalvage: [], approvedSalvage: [], fallenStemBearings: {} }, deadwoodLifecycle: null };
          s.lens = 'harvesting';
          s.economyEnabled = true;
          insp.renderInspector();
          const panel = document.getElementById('salvage-inspector');
          const nullChildren = [...panel.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue.trim() === 'null').length;
          return { ran: true, shown: !panel.hidden, select: Boolean(panel.querySelector('#inspect-salvage-choice')), nullChildren,
            inserts: window.__ccfNullInserts.slice(before).filter((r) => r.where === 'salvage-inspector').length, text: panel.textContent.trim().slice(0, 80) };
        } finally {
          Object.assign(s, saved);
          st.hooks.renderAll();
        } })()`);
      const salvageOk = salvage.ran && salvage.shown && salvage.select && salvage.nullChildren === 0 && salvage.inserts === 0;
      // 5. (Repair 1, F1) The safety net really covers every watched container: hand each one a null child and look two frames later.
      const net = await evaluate(cdp, `(async () => {
        const ids = ${JSON.stringify(GUARDED)}; const rows = [];
        for (const id of ids) {
          const node = document.getElementById(id);
          if (!node) { rows.push({ id, exists: false }); continue; }
          window.__ccfSynthetic = true; node.append(null); window.__ccfSynthetic = false;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const left = [...node.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue === 'null');
          left.forEach((n) => n.remove());
          rows.push({ id, exists: true, removed: left.length === 0 });
        }
        return rows; })()`);
      const netOk = net.length === GUARDED.length && net.every((r) => r.exists && r.removed);
      // 6. (Repair 1, F1) Every null child handed to the DOM this session (from document start) went into a watched container.
      const inserts = await evaluate(cdp, `window.__ccfNullInserts.slice()`);
      const unguarded = inserts.filter((r) => !r.guarded);
      const nullAfter = await nullScan(cdp);
      audit.collect();
      const probe = settled.rec;
      const nullTotal = nullLearn.length + nullTree.length + nullAfter.length + probe.maxNull + reloadSettled.rec.maxNull;
      const g3ok = nullTotal === 0 && salvageOk && netOk && unguarded.length === 0 && thenNow.table && pill.money && allItems >= 4 && pill.overlaps.length === 0 && pill.clipped.length === 0 && pill.others.length === 0 &&
        pill.inMap && pill.inViewport && hintOk && typedOk && audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0;
      gate('G3', 'Tidy-ups (null text, Money On pill, quick-search hint, clean console)', g3ok,
        `null text nodes: Learn pane ${nullLearn.length} (Then vs. Now table shown=${thenNow.table}), Tree pane ${nullTree.length}, end ${nullAfter.length}, pre-choice probe max ${probe.maxNull}/${reloadSettled.rec.maxNull}; ` +
        `null-child DOM inserts ${inserts.length} (unguarded ${unguarded.length}${unguarded.length ? ' [' + unguarded.map((r) => r.where + ' ' + r.method).join(', ') + ']' : ''}; guarded in ${[...new Set(inserts.filter((r) => r.guarded).map((r) => r.where))].join(',') || 'none'}); ` +
        `salvage box Money On/not approved: ${salvage.ran ? `shown=${salvage.shown} select=${salvage.select} null children=${salvage.nullChildren} null inserts=${salvage.inserts}` : 'NOT RUN (' + salvage.why + ')'}; ` +
        `safety net ${net.filter((r) => r.removed).length}/${GUARDED.length} [${net.map((r) => r.id + ':' + (r.exists ? r.removed : 'missing')).join(' ')}]; ` +
        `pill ${pill.pill.w}x${pill.pill.h}@${pill.pill.x} Money On=${pill.money}, items shown ${allItems}/5 (alert badge only while alerts exist) [${pill.items.map((i) => i.k + (i.vis ? ':' + i.box.w + 'px' : ':hidden')).join(' ')}], ` +
        `overlaps ${pill.overlaps.length} [${pill.overlaps.join(' ')}], clipped ${pill.clipped.length} [${pill.clipped.join(' ')}], touches other overlays ${pill.others.length}, inside map=${pill.inMap}; ` +
        `quick-search placeholder "${hint.quickPlaceholder}", label "${hint.quickLabel}", tree filter "${hint.treePlaceholder}", MA- hits ${hintTexts.filter((s) => /MA-/.test(s)).length}, typed ${typed.label} selects it=${typedOk}; ` +
        `console errors ${audit.issues.length}, CSP ${audit.csp.length}, 404/5xx ${audit.bad.length}`,
        { nullLearn, nullTree, nullAfter, inserts, salvage, net, thenNow, pill, hint, typed: { ...typed, ok: typedOk }, issues: audit.issues.slice(0, 5), csp: audit.csp.slice(0, 5), bad: audit.bad.slice(0, 5) });
    }
  } catch (error) {
    gate('FATAL', 'driver', false, error.message);
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  summary.finishedUtc = new Date().toISOString();
  summary.failures = failures;
  summary.passCount = Object.values(summary.gates).filter((g) => g.pass).length;
  summary.gateCount = Object.keys(summary.gates).length;
  writeFileSync(join(out, `screen-polish-summary-${vp}${FLOW === 'main' ? '' : '-' + FLOW}.json`), JSON.stringify(summary, null, 2));
  log(`RESULT [${vp}] flow ${FLOW}: ${summary.passCount}/${summary.gateCount} gates passed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => { console.error('FATAL ' + error.message); process.exit(2); });
