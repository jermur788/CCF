// CCF Multi 2D — Map-First Menu & Lenses Upgrade real-browser acceptance driver (Chromium over CDP).
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { enterDefaultWoodland, revealFor } from '../shared/start-menu.mjs';
import { expectedConflicts, defaultChromiumExecutable, chromiumLaunchArgs, withFreshServer, noOverflowExpr } from '../shared/chromium-boot.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const STAND_CAMERA = "(await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics().camera";
const DIAG = "(await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics()";
const STORE = "(await import(new URL('multi/store.js', location.href)))";

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
let tag = opt('tag', 'vp');
let mode = opt('mode', null); // 'main' | 'load' | null (standalone main+load)
let width = Number(opt('width', '1280'));
let height = Number(opt('height', '720'));
const explicitViewport = opt('width') !== null || opt('height') !== null;
const slotName = opt('slot', 'mlui-v3');
let url = opt('url');
const out = opt('out', '.');
mkdirSync(out, { recursive: true });
let vpLabel = `[${width}x${height}]`;
const EDGE = defaultChromiumExecutable();
let expectedPath = join(out, `${tag}-expected.json`);

let failures = 0, passes = 0;
const log = (line) => console.log(line);
function check(ok, title) {
  if (ok) { passes++; log(`PASS ${vpLabel} ${tag}/${mode || 'standalone'}: ${title}`); }
  else { failures++; log(`FAIL ${vpLabel} ${tag}/${mode || 'standalone'}: ${title}`); }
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
  const profile = join(tmpdir(), 'ccf-mlui-chromium-' + process.pid + '-' + Date.now());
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
    if (await evaluate(cdp, '(async () => Boolean(await (' + expression + ')))()').catch(() => false)) return true;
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

async function click(cdp, selector, direct = false) {
  if (!direct) await revealFor(cdp, selector);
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

async function rereadAndClose(cdp) {
  await click(cdp, '#reread');
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle after reread');
  if (await evaluate(cdp, "Boolean(document.getElementById('details-dialog')?.open)")) {
    await click(cdp, '#details-close', true);
    await waitFor(cdp, "!document.getElementById('details-dialog')?.open", 'details closed');
  }
  await sleep(200);
}

async function pressKey(cdp, key, opts = {}) {
  const vkMap = { Escape: 27, Enter: 13, '[': 219, ']': 221, '?': 191, '!': 49, '@': 50, '#': 51 };
  const shift = Boolean(opts.shift || key === '?' || key === '!' || key === '@' || key === '#');
  const vk = opts.vk || vkMap[key] || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
  const modifiers = shift ? 8 : 0;
  const params = {
    key,
    code: opts.code || (key === 'Enter' ? 'Enter' : (key === 'Escape' ? 'Escape' : undefined)),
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

function makeAuditor(cdp, routes = {}) {
  const deliberateRefusal = expectedConflicts(routes);
  const badNetwork = [];
  const consoleIssues = [];
  const cspViolations = [];
  let initialAssetOkCount = 0;

  const collect = (isInitial = false) => {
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
  return { collect, badNetwork, consoleIssues, cspViolations, getInitialOk: () => initialAssetOkCount };
}

async function runMainPhase(cdp) {
  const audit = makeAuditor(cdp, { 'year/skip': 1 });
  audit.collect(true);
  check(audit.getInitialOk() >= 18 && audit.badNetwork.length === 0 && audit.consoleIssues.length === 0 && audit.cspViolations.length === 0,
    `MLUI-12 Initial page load clean (${audit.getInitialOk()} HTTP 200 assets, console=${audit.consoleIssues.length}, csp=${audit.cspViolations.length}, net=${audit.badNetwork.length})`);

  await setViewport(cdp, width, height);

  // 1. MLUI-02 & MLUI-09: full-screen map-first layout, compact legend + floating Map Key card, zero h-scroll
  const layout0 = await evaluate(cdp, `(() => {
    const ws = document.getElementById('workspace');
    const isFullscreen = ws.classList.contains('fullscreen');
    const mapW = Math.round(document.getElementById('map-pane').getBoundingClientRect().width);
    const noHScroll = ${noOverflowExpr('window.innerWidth')}.ok;
    const legendHidden = document.getElementById('legend-panel').hidden;
    const compactChips = document.querySelectorAll('#legend-compact-items .legend-chip').length;
    const legendLabel = document.getElementById('legend-context-label').textContent.trim();
    return { isFullscreen, mapW, noHScroll, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
      legendHidden, compactChips, legendLabel };
  })()`);
  check(layout0.isFullscreen && layout0.noHScroll && layout0.legendHidden && layout0.compactChips >= 4 &&
    layout0.mapW >= width - 2,
    `MLUI-02 Full-screen map-first layout fills viewport width (${layout0.mapW}px/${width}px, chips=${layout0.compactChips}, noHScroll=${layout0.noHScroll})`);

  // Expand full legend inside Map Key card without changing map width -> Esc dismisses Map Key card cleanly
  await click(cdp, '#legend-toggle');
  await waitFor(cdp, "!document.getElementById('legend-panel').hidden", 'Full legend expanded');
  const legendExp = await evaluate(cdp, `({
    mapW: Math.round(document.getElementById('map-pane').getBoundingClientRect().width),
    items: document.querySelectorAll('#legend > li').length,
    ariaExp: document.getElementById('legend-toggle').getAttribute('aria-expanded'),
  })`);
  check(legendExp.mapW === layout0.mapW && legendExp.items >= 14 && legendExp.ariaExp === 'true',
    `MLUI-02 Expand full legend opens ${legendExp.items}-symbol floating card without reducing map width (${legendExp.mapW}px)`);
  await pressKey(cdp, 'Escape');
  await waitFor(cdp, "document.getElementById('map-key-panel').hidden", 'Esc dismissed Map Key floating card');
  check(await evaluate(cdp, "document.getElementById('map-key-toggle').getAttribute('aria-expanded') === 'false'"), 'MLUI-02 Esc dismisses Map Key floating card cleanly');

  // 2. MLUI-09: Select a living tree -> verify player-facing title + Crop Gate + 5 competitors + Add fit cleanly
  const initView = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const firstLiving = initView.areas[0].trees.find((t) => t.isLiving);
  await typeInto(cdp, '#quick-id', firstLiving.treeId);
  await pressKey(cdp, 'Enter');
  await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${JSON.stringify(firstLiving.treeId)} && document.querySelectorAll('.comp-row').length === 5)()`,
    'Reference tree and 5 competitors loaded');
  await sleep(160);

  const selCheck0 = await evaluate(cdp, `(async () => {
    const st = ${STORE};
    const pane = document.getElementById('pane-tree');
    const hRect = document.getElementById('inspector-heading').getBoundingClientRect();
    const addRect = document.getElementById('add-button').getBoundingClientRect();
    const title = document.getElementById('insp-id')?.textContent.trim() || '';
    const gated = [...document.querySelectorAll('.comp-row input[type="checkbox"]')].every((c) => c.disabled);
    return {
      title, expectedTitle: st.treeTitle(${JSON.stringify(firstLiving.treeId)}),
      noRawId: !/MA-[A-Z]-\d+/.test(title), gated,
      scrollTop: pane.scrollTop, headingTop: Math.round(hRect.top), addBottom: Math.round(addRect.bottom),
      vh: window.innerHeight, rowCount: document.querySelectorAll('.comp-row').length,
    };
  })()`);
  check(selCheck0.title === selCheck0.expectedTitle && selCheck0.noRawId && selCheck0.gated && selCheck0.rowCount === 5,
    `MLUI-09 Reference tree inspector shows player-facing "${selCheck0.title}", 5 competitors, and Crop Gate before marking`);

  // Mark Crop Tree first (Crop Gate), then tick competitor #1 into Fell draft, and zoom in once
  await click(cdp, '#crop-button');
  await waitFor(cdp, "document.getElementById('crop-button').textContent.toLowerCase().includes('remove')", 'Crop Tree marked');
  await waitFor(cdp, "!document.querySelector('.comp-row input[type=\"checkbox\"]')?.disabled", 'Competitor checkboxes unlocked by Crop Gate');
  await click(cdp, '.comp-row input[type="checkbox"]');
  await waitFor(cdp, "document.querySelectorAll('.comp-row.chosen').length === 1", 'Draft competitor #1 ticked');
  await click(cdp, '#zoom-in');
  await waitFor(cdp, `(async () => ${STAND_CAMERA}.zoom > 1)()`, 'Stand zoomed in');
  await shot(cdp, 'woodland-lens-selected-fold');

  // 3. MLUI-01 & MLUI-10: Demo 1 lens scope boundary + Woodland <-> Regeneration switch (safe Select Tree default, zero mutation, state preserved)
  const beforeLensState = await evaluate(cdp, `(async () => ({
    selected: (${STORE}).selectedId(),
    chosen: document.querySelectorAll('.comp-row.chosen').length,
    camera: ${STAND_CAMERA},
  }))()`);
  const fenceBeforeLenses = fenceOf((await fetchJson(cdp, 'api/multi/view')).payload.view);

  const scopeBoundary = await evaluate(cdp, `(() => {
    const hidden = (sel) => { const e = document.querySelector(sel); return !e || getComputedStyle(e).display === 'none'; };
    return {
      scope: document.body.getAttribute('data-scope'),
      treesAbsent: !document.querySelector('[data-lens-btn="trees"]'),
      harvestingHidden: hidden('[data-lens-btn="harvesting"]'),
      habitatHidden: hidden('[data-lens-btn="habitat"]'),
      economyToggleHidden: hidden('#economy-toggle'),
      economyStripHidden: hidden('#economy-strip'),
      quoteDetailsHidden: hidden('#plan-quote-details'),
      slotsCount: document.querySelectorAll('#lens-slots-list [data-extension-slot]').length,
    };
  })()`);
  check(scopeBoundary.scope === 'demo1' && scopeBoundary.treesAbsent && scopeBoundary.harvestingHidden &&
    scopeBoundary.habitatHidden && scopeBoundary.economyToggleHidden && scopeBoundary.economyStripHidden &&
    scopeBoundary.quoteDetailsHidden && scopeBoundary.slotsCount === 0,
    `MLUI-01/10 Demo 1 scope boundary: unified Woodland View (no separate Trees lens), Harvesting/Habitat/Economy chrome hidden, 0 leaked later-scenario slots`);

  // Switch to Regeneration (2) -> leave light overlay off, show Plant & Spot Clear, and NEVER auto-activate Plant!
  await click(cdp, '[data-lens-btn="regeneration"]');
  const regenState = await evaluate(cdp, `(async () => ({
    lens: document.querySelector('[data-lens-btn][aria-pressed=true]')?.getAttribute('data-lens-btn'),
    tool: (${STORE}).state.mapMode,
    pressed: Boolean(document.querySelector('[data-map-mode][aria-pressed=true]')),
    overlay: document.getElementById('overlay-select').value,
    plantHidden: document.getElementById('mode-plant').hidden,
    spotHidden: document.getElementById('mode-spot').hidden,
    legendCtx: document.getElementById('legend-context-label').textContent.trim(),
  }))()`);
  check(regenState.lens === 'regeneration' && regenState.tool === 'tree' && !regenState.pressed && regenState.overlay === 'off' &&
    !regenState.plantHidden && !regenState.spotHidden && regenState.legendCtx === 'Every symbol on the map',
    `MLUI-01/10 Regeneration lens: defaults to safe Select Tree (never auto-Plant), Light Guide initially off, Plant/Spot available ${JSON.stringify(regenState)}`);
  await click(cdp, '#overlays-toggle');
  await click(cdp, '[data-overlay-choice="light"]');
  await waitFor(cdp, `document.querySelector('[data-overlay-choice="light"]').getAttribute('aria-checked') === 'true' &&
    document.getElementById('overlay-select').value === 'light'`, 'explicit Light Guide selection');
  await pressKey(cdp, 'Escape');
  await shot(cdp, 'regeneration-lens');

  // Explicitly activate Plant tool in Regeneration, then return to Woodland (1) -> resets Plant to safe Select Tree, hides Plant, preserves selection/draft/camera & ZERO mutation
  await click(cdp, '#mode-plant');
  await waitFor(cdp, "document.getElementById('mode-plant').getAttribute('aria-pressed') === 'true'", 'Plant tool explicitly activated');
  await click(cdp, '[data-lens-btn="woodland"]');
  const afterLensState = await evaluate(cdp, `(async () => ({
    lens: document.querySelector('[data-lens-btn][aria-pressed=true]')?.getAttribute('data-lens-btn'),
    tool: (${STORE}).state.mapMode,
    pressed: Boolean(document.querySelector('[data-map-mode][aria-pressed=true]')),
    plantHidden: document.getElementById('mode-plant').hidden,
    selected: (${STORE}).selectedId(),
    chosen: document.querySelectorAll('.comp-row.chosen').length,
    camera: ${STAND_CAMERA},
  }))()`);
  const fenceAfterLenses = fenceOf((await fetchJson(cdp, 'api/multi/view')).payload.view);
  check(afterLensState.lens === 'woodland' && afterLensState.tool === 'tree' && !afterLensState.pressed && afterLensState.plantHidden &&
    afterLensState.selected === beforeLensState.selected && afterLensState.chosen === beforeLensState.chosen &&
    JSON.stringify(afterLensState.camera) === JSON.stringify(beforeLensState.camera) &&
    JSON.stringify(fenceBeforeLenses) === JSON.stringify(fenceAfterLenses),
    `MLUI-01 Lens round-trip reset Plant -> Select Tree, mutated ZERO server state, preserved selection, Fell draft (${afterLensState.chosen}) and camera (zoom=${afterLensState.camera.zoom})`);

  // 4. MLUI-06: Single-level accessible pinned explanations (WCAG 2.2 SC 1.4.13: hover, hover-onto-popover, focus, pin, Esc dismiss, zero nested triggers)
  await revealFor(cdp, '[data-explain="lenses-tools"]'); // Slice 2: the trigger lives in the Overlays pop-up
  const expTriggerRect = await rectOf(cdp, '[data-explain="lenses-tools"]');
  await moveMouse(cdp, expTriggerRect.x, expTriggerRect.y);
  await waitFor(cdp, "!document.getElementById('explain-popover').hidden", 'Explanation revealed on hover');
  const popRect = await rectOf(cdp, '#explain-popover');
  await moveMouse(cdp, popRect.x, popRect.y);
  await sleep(250);
  const hoverableOk = await evaluate(cdp, "!document.getElementById('explain-popover').hidden && document.getElementById('explain-popover').getAttribute('data-pinned') === 'false'");
  await moveMouse(cdp, 10, 10);
  await sleep(280);
  const unhoverClosed = await evaluate(cdp, "document.getElementById('explain-popover').hidden");
  await pressKey(cdp, 'Escape'); // close Overlays pop-up before focusing tree-pane explanation

  // Keyboard focus reveal + click pin + zero nested links + Esc dismiss preserves selection & drafts
  await evaluate(cdp, "document.querySelector('[data-explain=\"hegyi-ci\"]').focus()");
  await waitFor(cdp, "!document.getElementById('explain-popover').hidden && document.getElementById('explain-popover').getAttribute('data-explain-key') === 'hegyi-ci'",
    'Explanation revealed on keyboard focus');
  await click(cdp, '[data-explain="hegyi-ci"]');
  await moveMouse(cdp, 10, 10);
  await sleep(260);
  const pinnedState = await evaluate(cdp, `(() => {
    const p = document.getElementById('explain-popover');
    return {
      open: !p.hidden,
      pinned: p.getAttribute('data-pinned'),
      nestedTriggers: p.querySelectorAll('[data-explain], a[href]').length,
      bodyLen: document.getElementById('explain-body').textContent.trim().length,
    };
  })()`);
  await pressKey(cdp, 'Escape');
  await waitFor(cdp, "document.getElementById('explain-popover').hidden", 'Esc dismissed pinned explanation');
  const selAfterExplainEsc = await evaluate(cdp, `(async () => ({
    selected: (${STORE}).selectedId(),
    chosen: document.querySelectorAll('.comp-row.chosen').length,
  }))()`);
  check(hoverableOk && unhoverClosed && pinnedState.open && pinnedState.pinned === 'true' && pinnedState.nestedTriggers === 0 && pinnedState.bodyLen > 20 &&
    selAfterExplainEsc.selected === firstLiving.treeId && selAfterExplainEsc.chosen === 1,
    `MLUI-06 WCAG 2.2 SC 1.4.13 explanation: hoverable=${hoverableOk}, focus+pin=${pinnedState.pinned}, nested=${pinnedState.nestedTriggers}, Esc dismiss preserved selection & draft`);

  // 5. MLUI-08: Scroll-ownership isolation (wheel scrolling over #side does not move the stand camera)
  const mapBeforeWheel = await evaluate(cdp, `(async () => ${STAND_CAMERA})()`);
  const sideRect = await rectOf(cdp, '#pane-tree');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: sideRect.x, y: sideRect.y, deltaX: 0, deltaY: 240 });
  await sleep(160);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: sideRect.x, y: sideRect.y, deltaX: 0, deltaY: -240 });
  await sleep(160);
  const mapAfterWheel = await evaluate(cdp, `(async () => ${STAND_CAMERA})()`);
  check(JSON.stringify(mapBeforeWheel) === JSON.stringify(mapAfterWheel),
    `MLUI-08 Scroll-ownership isolation: wheel over #side left camera pose and zoom (${mapAfterWheel.zoom}) untouched`);

  // 6. MLUI-07 & MLUI-09: Safe hotkeys strictly guarded inside text input; locked left-hand key map works cleanly outside
  await evaluate(cdp, "document.getElementById('quick-id').focus()");
  await pressKey(cdp, '@', { code: 'Digit2', shift: true, vk: 50 });
  await pressKey(cdp, 'R', { code: 'KeyR', shift: true, vk: 82 });
  await pressKey(cdp, '?');
  const guardedState = await evaluate(cdp, `({
    lens: document.querySelector('[data-lens-btn][aria-pressed=true]')?.getAttribute('data-lens-btn'),
    pane: document.getElementById('side').getAttribute('data-pane'),
    shortcutsOpen: document.getElementById('shortcuts-dialog').open,
  })`);
  check(guardedState.lens === 'woodland' && guardedState.pane === 'tree' && !guardedState.shortcutsOpen,
    `MLUI-07 Text-input hotkey guard blocked Shift+2 / Shift+R / ? while #quick-id had focus`);

  // Blur input -> test locked left-hand hotkeys outside text input: Shift+2 (Regeneration), Shift+1 (Woodland), Shift+R (Work Plan), ? (Shortcuts help + Esc close)
  await evaluate(cdp, "document.getElementById('quick-id').value = ''; document.getElementById('quick-id').blur(); document.body.focus();");
  await pressKey(cdp, '@', { code: 'Digit2', shift: true, vk: 50 });
  const hkLens2 = await evaluate(cdp, "document.querySelector('[data-lens-btn][aria-pressed=true]')?.getAttribute('data-lens-btn')");
  await pressKey(cdp, '!', { code: 'Digit1', shift: true, vk: 49 });
  await click(cdp, '#history-open');
  await waitFor(cdp, "!document.getElementById('history-drawer').hidden", 'History drawer opened');
  await pressKey(cdp, 'Escape');
  await waitFor(cdp, "document.getElementById('history-drawer').hidden", 'Esc closed History drawer');
  await click(cdp, '[data-pane-button="details"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'details'", 'Details tab opened');
  await pressKey(cdp, 'R', { code: 'KeyR', shift: true, vk: 82 });
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'plan'", 'Shift+R hotkey opened Work Plan tab');
  await pressKey(cdp, '?');
  await waitFor(cdp, "document.getElementById('shortcuts-dialog').open", '? hotkey opened Shortcuts dialog');
  const shortcutsText = await evaluate(cdp, "document.getElementById('shortcuts-dialog').textContent");
  await pressKey(cdp, 'Escape');
  await waitFor(cdp, "!document.getElementById('shortcuts-dialog').open", 'Esc closed Shortcuts dialog');

  // Verify selection & draft preserved after History + Details + Work Plan + Shortcuts
  await click(cdp, '[data-pane-button="tree"]');
  const preservedAfterNav = await evaluate(cdp, `(async () => ({
    selected: (${STORE}).selectedId(),
    chosen: document.querySelectorAll('.comp-row.chosen').length,
  }))()`);
  check(hkLens2 === 'regeneration' && shortcutsText.includes('zero unguarded keyboard shortcuts') &&
    preservedAfterNav.selected === firstLiving.treeId && preservedAfterNav.chosen === 1,
    `MLUI-07/09 Hotkeys (Shift+2/Shift+1/Shift+R/?/Esc) work outside inputs; zero unguarded approve/execute/reset; selection & draft preserved across History & Details ${JSON.stringify({hkLens2, preservedAfterNav})}`);

  // 7. MLUI-03 & MLUI-04: Load 5-rack 0.64 ha Forest Maker woodland with Money On via supported API fixture -> verify all-racks Wave 2 view, 1-rack precision toggle (M), mini-map sync, Woodland Navigator
  const vBefore5 = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const made5 = await fetchJson(cdp, 'api/multi/woodland/new', {
    choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1', economyEnabled: true,
    fence: fenceOf(vBefore5), confirmDiscardUnsaved: true,
  });
  check(made5.status === 200 && made5.payload?.economyEnabled === true,
    `MLUI-03 5-rack Forest Maker woodland fixture loaded with Money On (HTTP ${made5.status})`);
  await rereadAndClose(cdp);
  await waitFor(cdp, `(async () => (${STORE}).allAreas().length === 5 && ${DIAG}.counts.groundAreas === 5)()`,
    '5-rack Forest Maker woodland rendered in 2.5D');
  await sleep(250);

  // Switch to interior Rack 3 (MA-C) via mini-map -> Wave 2 draws all 5 racks by default; mini-map tracks active rack
  await click(cdp, '[data-minimap-lane="MA-C"] .minimap-poly');
  await waitFor(cdp, `(async () => (${STORE}).state.areaId === 'MA-C' && !(${STORE}).state.busy)()`, 'Interior Rack 3 (MA-C) focused');
  const mmSync = await evaluate(cdp, `(async () => ({
    drawn: ${DIAG}.counts.groundAreas,
    active: document.querySelector('.minimap-lane.active')?.getAttribute('data-minimap-lane') || '',
    scope: document.querySelector('.minimap-mode')?.getAttribute('data-minimap-scope') || '',
    modeText: document.querySelector('.minimap-mode')?.textContent.trim() || '',
  }))()`);
  check(mmSync.drawn === 5 && mmSync.active === 'MA-C' && mmSync.scope.split(',').length === 5,
    `MLUI-03 Wave 2 all-racks default & mini-map sync at ${width}x${height}: drawn=${mmSync.drawn}, active=${mmSync.active} (${mmSync.modeText})`);
  await shot(cdp, 'multilane-adjacent-minimap');

  // Toggle 1-rack precision mode via 'M' hotkey -> 1 rack (MA-C), mini-map reflects single-rack focus -> toggle back via M
  await evaluate(cdp, "document.activeElement && document.activeElement.blur()");
  await pressKey(cdp, 'm');
  await waitFor(cdp, `(async () => ${DIAG}.counts.groundAreas === 1)()`, 'M hotkey enabled single-rack precision view');
  const oneLaneSync = await evaluate(cdp, `({
    scope: document.querySelector('.minimap-mode')?.getAttribute('data-minimap-scope') || '',
    modeText: document.querySelector('.minimap-mode')?.textContent.trim() || '',
    active: document.querySelector('.minimap-lane.active')?.getAttribute('data-minimap-lane'),
    retiredToggle: Boolean(document.getElementById('lane-mode-toggle')),
  })`);
  check(oneLaneSync.scope === 'MA-C' && oneLaneSync.modeText.includes('single-rack') && oneLaneSync.active === 'MA-C' && !oneLaneSync.retiredToggle,
    `MLUI-03 1-rack precision toggle (M) isolates MA-C and syncs mini-map (${JSON.stringify(oneLaneSync)})`);
  await pressKey(cdp, 'm');
  await waitFor(cdp, `(async () => ${DIAG}.counts.groundAreas === 5)()`, '1-rack toggle off restored all 5 racks');
  check(await evaluate(cdp, `(async () => { const m = ${STORE}; return !m.state.singleLaneMode &&
    m.state.areaId === 'MA-C' && document.querySelector('.minimap-mode').dataset.minimapScope.split(',').length === 5; })()`),
    'MLUI-03 M returns to all five racks while keeping Rack 3 active');

  // Mark a tree in MA-C as Crop Tree -> test Collapsible Woodland Navigator + Prev/Next cycling + count scope
  const laneCData = (await fetchJson(cdp, 'api/multi/stand?lanes=MA-C')).payload;
  const cropTarget = laneCData.view.areas[0].trees.find((t) => t.isLiving);
  await fetchJson(cdp, 'api/multi/crop/mark', { fence: fenceOf(laneCData.view), areaId: 'MA-C', treeId: cropTarget.treeId });
  await rereadAndClose(cdp);
  await click(cdp, '[data-pane-button="navigator"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'navigator' && document.getElementById('nav-crops-count').textContent.trim() === '1'",
    'Woodland Navigator tab loaded with marked crop tree');
  const navCheck = await evaluate(cdp, `({
    lanesCount: document.getElementById('nav-lanes-count').textContent.trim(),
    cropsCount: document.getElementById('nav-crops-count').textContent.trim(),
    cropsScopeKind: document.getElementById('nav-crops-scope').getAttribute('data-scope-kind'),
    cropsScopeText: document.getElementById('nav-crops-scope').textContent.trim(),
    hasStormSlot: Boolean(document.querySelector('[data-extension-slot="nav-storm-felled"]')),
    hasInspSlot: Boolean(document.querySelector('[data-extension-slot="nav-inspection-blockers"]')),
  })`);
  check(navCheck.lanesCount === '5' && navCheck.cropsCount === '1' &&
    (navCheck.cropsScopeKind === 'visible' || navCheck.cropsScopeKind === 'whole') &&
    navCheck.hasStormSlot && navCheck.hasInspSlot,
    `MLUI-04 Woodland Navigator shows 5 whole-woodland racks, 1 marked crop (${navCheck.cropsScopeText}), and Part 2 storm/inspection slots`);
  await shot(cdp, 'woodland-navigator');

  // Cycle next crop via Navigator Next button + cycle next rack via ']' hotkey
  await click(cdp, '[data-nav-cycle="crops"][data-nav-dir="1"]');
  await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${JSON.stringify(cropTarget.treeId)})()`, 'Navigator Next crop selected crop tree');
  await evaluate(cdp, "document.activeElement && document.activeElement.blur()");
  await pressKey(cdp, ']');
  await waitFor(cdp, "document.querySelector('.minimap-lane.active')?.getAttribute('data-minimap-lane') === 'MA-D'", '] hotkey cycled to next rack MA-D');
  await pressKey(cdp, '[');
  await waitFor(cdp, "document.querySelector('.minimap-lane.active')?.getAttribute('data-minimap-lane') === 'MA-C'", '[ hotkey cycled back to MA-C');
  check(await evaluate(cdp, `(async () => (${STORE}).state.areaId === 'MA-C')()`), 'MLUI-04/07 Navigator Next crop cycling and [ / ] prev/next rack cycling work cleanly');

  // 8. MLUI-05 & MLUI-11: Queue 3 Fell stems (Sell/Keep/Leave) + 1 Clear (Landowner) -> Priority-Ranked Grouped Alerts -> Work Plan -> Approve -> Execute -> Advance -> Save v3
  const laneA0 = (await fetchJson(cdp, 'api/multi/stand?lanes=MA-A')).payload;
  const liveTrees = laneA0.view.areas[0].trees.filter((t) => t.isLiving);
  const tSell = liveTrees[0].treeId;
  const tKeep = liveTrees[1].treeId;
  const tLeave = liveTrees[2].treeId;
  const cell0 = laneA0.stage4.areas[0].groundCompact[0];
  let curV = laneA0.view;
  for (const [tid, why] of [[tSell, 'sell stem'], [tKeep, 'keep for own use'], [tLeave, 'leave as deadwood']]) {
    const r = await fetchJson(cdp, 'api/multi/pending/add', { fence: fenceOf(curV), areaId: 'MA-A', treeId: tid, reason: why });
    curV = r.payload.view;
  }
  curV = (await fetchJson(cdp, 'api/multi/clear/add', { fence: fenceOf(curV), areaId: 'MA-A', column: cell0[0], row: cell0[1] })).payload.view;
  curV = (await fetchJson(cdp, 'api/multi/economy/executor', {
    fence: fenceOf(curV), kind: 'ClearUndergrowth', areaId: 'MA-A', targetKey: `${cell0[0]},${cell0[1]}`, executor: 'Landowner',
  })).payload.view;

  await rereadAndClose(cdp);
  await waitFor(cdp, "document.getElementById('alert').classList.contains('shown') && document.getElementById('alert').getAttribute('data-top-tier') === 'attention'",
    'Attention Required alert displayed for unfinished work');

  // Verify benign search miss is Information tier (ranks BELOW Attention Required), then trigger a REAL Blocking
  // refusal via Skip to Review with unfinished work (WorkPlanOpen, shown as plain text since Tutorial Part 1 Guardrail 7).
  await click(cdp, '[data-pane-button="tree"]');
  await typeInto(cdp, '#quick-id', 'NO-SUCH-TREE');
  await pressKey(cdp, 'Enter');
  await waitFor(cdp, "document.getElementById('alert').getAttribute('data-top-tier') === 'attention' && document.getElementById('alerts-expand') !== null",
    'Search miss ranked below Attention Required as info tier');
  await click(cdp, '#skip-review');
  await waitFor(cdp, `document.getElementById('alert').getAttribute('data-top-tier') === 'blocking' && (() => {
      const parts = document.querySelector('#alert [data-alert-tier="blocking"] .alert-custom-parts');
      return Boolean(parts) && parts.children[0]?.textContent === 'Could not skip to review' &&
        parts.children[1]?.textContent === 'The Work Plan is still open. Execute, cancel or remove pending or approved work before skipping ahead.';
    })() && document.getElementById('alerts-expand') !== null`,
    'Blocking Work Plan refusal ("Could not skip to review / The Work Plan is still open.") ranks above Attention Required with grouped alert expand button');
  await sleep(80);
  // Keyboard Enter on #alerts-expand must expand AND keep focus on #alerts-expand (never drop to <body>).
  await evaluate(cdp, "document.getElementById('alerts-expand').focus()");
  await pressKey(cdp, 'Enter');
  await waitFor(cdp, "document.getElementById('alerts-expand')?.getAttribute('aria-expanded') === 'true'", 'Enter expanded grouped alerts');
  const alertRankCheck = await evaluate(cdp, `({
    topTier: document.getElementById('alert').getAttribute('data-top-tier'),
    tiersInOrder: Array.from(document.querySelectorAll('#alert [data-alert-tier]')).map((n) => n.getAttribute('data-alert-tier')),
    blockingRole: document.querySelector('#alert [data-alert-tier="blocking"]')?.getAttribute('role') || '',
    announced: document.getElementById('announce')?.textContent || '',
    expandFocusId: document.activeElement?.id || '',
    hasOpenModal: Boolean(document.querySelector('dialog[open]')),
    // Time-advance safety: a refused Skip to Review (Work Plan open) never offers the skip confirmation.
    skipDialogOpen: Boolean(document.getElementById('skip-dialog')?.open),
    hasHistoryLink: Boolean(document.querySelector('#alert [data-alert-action="history"]')),
  })`);
  await shot(cdp, 'priority-ranked-alerts');

  // Verify caller-supplied button listener inside .alert-custom-parts works (M-1: live node, never cloned).
  await click(cdp, '#alert .alert-custom-parts button');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'plan' && document.querySelectorAll('[data-disposition-value]').length === 9",
    'Live caller Open Work Plan button in Skip refusal opened Work Plan');

  // Switch back to Tree tab, dismiss blocking alert -> Attention Required surfaces & focus stays sensible -> click its direct 'Open Work Plan' link.
  await click(cdp, '[data-pane-button="tree"]');
  await click(cdp, '#alert [data-alert-action="dismiss"]');
  await waitFor(cdp, "document.getElementById('alert').getAttribute('data-top-tier') === 'attention'", 'Attention Required surfaced after dismissing blocking notice');
  const postDismissFocusTag = await evaluate(cdp, "document.activeElement ? (document.activeElement.tagName + '#' + (document.activeElement.id || '')) : ''");
  await click(cdp, '#alert [data-alert-action="plan"]');
  await waitFor(cdp, "document.getElementById('side').getAttribute('data-pane') === 'plan' && document.querySelectorAll('[data-disposition-value]').length === 9",
    'Attention Required direct Open Work Plan link opened Work Plan with 3-way felling controls');
  check(alertRankCheck.topTier === 'blocking' && alertRankCheck.tiersInOrder[0] === 'blocking' &&
    alertRankCheck.tiersInOrder.includes('attention') && alertRankCheck.blockingRole === 'alert' &&
    alertRankCheck.announced === 'Could not skip to review. The Work Plan is still open. Nothing changed.' && alertRankCheck.expandFocusId === 'alerts-expand' &&
    !alertRankCheck.hasOpenModal && !alertRankCheck.skipDialogOpen && alertRankCheck.hasHistoryLink && !postDismissFocusTag.startsWith('BODY'),
    `MLUI-05 Priority-ranked alerts + live caller button + role=alert + focus preserved: order=[${alertRankCheck.tiersInOrder.join(' -> ')}], expandFocus=${alertRankCheck.expandFocusId}, dismissFocus=${postDismissFocusTag}`);

  // Expand collapsed pending orders, then apply 3-way felling dispositions (KeepForUse + LeaveAsDeadwood) -> Approve -> Execute -> Advance 1 Year
  if (await evaluate(cdp, `(() => { const s = document.getElementById('pending-orders-summary'); const d = s?.closest('details'); return Boolean(s && d && !d.open && s.getBoundingClientRect().height > 0); })()`)) {
    await click(cdp, '#pending-orders-summary');
  }
  const keepSel = `[data-disposition-area="MA-A"][data-disposition-tree="${tKeep}"][data-disposition-value="KeepForUse"]`;
  const leaveSel = `[data-disposition-area="MA-A"][data-disposition-tree="${tLeave}"][data-disposition-value="LeaveAsDeadwood"]`;
  await click(cdp, keepSel);
  await waitFor(cdp, `document.querySelector('${keepSel}')?.getAttribute('aria-pressed') === 'true' && !document.documentElement.classList.contains('busy')`, 'KeepForUse applied');
  await click(cdp, leaveSel);
  await waitFor(cdp, `document.querySelector('${leaveSel}')?.getAttribute('aria-pressed') === 'true' && !document.documentElement.classList.contains('busy') && !document.getElementById('approve').disabled`, 'LeaveAsDeadwood applied and Approve ready');
  await sleep(120);

  await click(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('approved-box').hidden && document.getElementById('economy-quote-badge').textContent.includes('Frozen')",
    'Work Plan approved with frozen quote');
  await click(cdp, '#execute');
  // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, "document.getElementById('approved-box').hidden && document.getElementById('receipt').textContent.includes('Retained timber added')",
    'Execute committed with retained timber and fallen deadwood');
  await sleep(220);

  const econAfterExec = (await fetchJson(cdp, 'api/multi/economy/view')).payload.economy;
  const laneAAfterExec = (await fetchJson(cdp, 'api/multi/stand?lanes=MA-A')).payload;
  const addedDw = laneAAfterExec.stage4.areas[0].canopy.fallenDeadwood.find((d) => d.treeId === tLeave);
  check(econAfterExec.retainedTimber.retainedTimberCm3 > 0 && Boolean(addedDw) && addedDw.cause === 'fell',
    `MLUI-11 3-way felling executed: retained=${econAfterExec.retainedTimber.volumeDisplay}, deadwood=${addedDw?.deadwoodId}`);

  // Advance 1 Year -> Year 0 -> 1
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '1'", 'Advanced to Year 1');

  // Save v3 slot via UI
  await click(cdp, '#saves-open');
  await waitFor(cdp, "document.getElementById('saves-dialog').open", 'Saved games dialog opened');
  await typeInto(cdp, '#save-slot', slotName);
  await click(cdp, '#save-do');
  await waitFor(cdp, `document.getElementById('saves-status').textContent.includes(${JSON.stringify('Saved "' + slotName + '"')})`,
    `Save v3 slot ${slotName} committed`);
  await click(cdp, '#saves-close');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open", 'Saved games dialog closed');
  if (await evaluate(cdp, "!document.getElementById('start-menu').hidden")) {
    await pressKey(cdp, 'Escape');
    await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Returned from Starting Menu');
  }

  writeFileSync(expectedPath, JSON.stringify({
    cashBalanceCents: econAfterExec.cashBalanceCents,
    cashBalanceDisplay: econAfterExec.cashBalanceDisplay,
    retainedTimberCm3: econAfterExec.retainedTimber.retainedTimberCm3,
    retainedTimberDisplay: econAfterExec.retainedTimber.volumeDisplay,
    deadwoodCount: laneAAfterExec.stage4.areas[0].canopy.fallenDeadwoodCount,
    deadwoodId: addedDw.deadwoodId,
    deadwoodTreeId: tLeave,
  }, null, 2));

  // Final layout check: zero horizontal scroll, fullscreen layout intact
  const endLayout = await evaluate(cdp, `({
    noHScroll: ${noOverflowExpr('window.innerWidth')}.ok,
    isFullscreen: document.getElementById('workspace').classList.contains('fullscreen'),
  })`);
  check(endLayout.noHScroll && endLayout.isFullscreen, `MLUI-09 Final layout clean (noHScroll=${endLayout.noHScroll}, fullscreen=${endLayout.isFullscreen})`);

  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.cspViolations.length === 0 && audit.badNetwork.length === 0,
    `MLUI-12 Main phase zero console/CSP/404/5xx (console=${audit.consoleIssues.length}, csp=${audit.cspViolations.length}, net=${audit.badNetwork.length})`);
}

async function runLoadPhase(cdp) {
  const expected = JSON.parse(readFileSync(expectedPath, 'utf8'));
  const audit = makeAuditor(cdp);
  audit.collect(true);
  await setViewport(cdp, width, height);

  await click(cdp, '#saves-open');
  await waitFor(cdp, `document.getElementById('saves-dialog').open && document.querySelector('[data-load="${slotName}"]') !== null`,
    `Fresh server lists Save v3 slot ${slotName}`);
  await click(cdp, `[data-load="${slotName}"]`);
  await waitFor(cdp, "!document.getElementById('load-confirm').hidden", 'Load confirmation shown');
  await click(cdp, '#load-do');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open && document.getElementById('year-value').textContent.trim() === '1' && document.getElementById('economy-toggle-label').textContent.trim() === 'Money: On'",
    'Save v3 restored after server restart');
  await sleep(250);

  const restoredEcon = (await fetchJson(cdp, 'api/multi/economy/view')).payload.economy;
  const restoredLaneA = (await fetchJson(cdp, 'api/multi/stand?lanes=MA-A')).payload;
  const restoredDw = restoredLaneA.stage4.areas[0].canopy.fallenDeadwood.find((d) => d.treeId === expected.deadwoodTreeId);
  const infoTier = await evaluate(cdp, "document.getElementById('alert').getAttribute('data-top-tier') || ''");
  const noOverflow = await evaluate(cdp, noOverflowExpr('window.innerWidth') + '.ok');
  check(restoredEcon.cashBalanceCents === expected.cashBalanceCents &&
    restoredEcon.retainedTimber.retainedTimberCm3 === expected.retainedTimberCm3 &&
    Boolean(restoredDw) && restoredDw.deadwoodId === expected.deadwoodId &&
    (infoTier === 'info' || infoTier === 'event') && noOverflow,
    `MLUI-11/05 Save v3 round-trip intact after restart (cash=${restoredEcon.cashBalanceDisplay}, retained=${restoredEcon.retainedTimber.volumeDisplay}, dw=${restoredDw?.deadwoodId}, topAlertTier=${infoTier}, noOverflow=${noOverflow})`);

  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.cspViolations.length === 0 && audit.badNetwork.length === 0,
    `MLUI-12 Load phase zero console/CSP/404/5xx (console=${audit.consoleIssues.length}, csp=${audit.cspViolations.length}, net=${audit.badNetwork.length})`);
}

async function runPhase(phaseName, targetUrl) {
  mode = phaseName;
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
    await assertTutorialOpeningClosed(cdp, 'map-first-lenses first load');
    await enterDefaultWoodland(cdp);
    await waitFor(cdp, "document.getElementById('year-value') && document.getElementById('year-value').textContent.trim() !== '–'",
      'the /multi page to render', 30000);
    await sleep(280);
    if (phaseName === 'load') await runLoadPhase(cdp);
    else await runMainPhase(cdp);
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

async function main() {
  if (url) {
    await runPhase(mode || 'main', url);
  } else {
    const viewports = explicitViewport ? [[width, height]] : [[1920, 1080], [1280, 720]];
    for (const [w, h] of viewports) {
      width = w; height = h;
      vpLabel = `[${w}x${h}]`;
      tag = `${w}x${h}`;
      expectedPath = join(out, `${tag}-expected.json`);
      const sharedXdg = mkdtempSync(join(tmpdir(), `ccf-mlui-xdg-${w}x${h}-`));
      try {
        await withFreshServer(async ({ url: multiUrl }) => {
          await runPhase('main', multiUrl);
        }, { env: { XDG_DATA_HOME: sharedXdg }, label: `mlui-main-${w}x${h}` });
        if (failures === 0) {
          await withFreshServer(async ({ url: multiUrl }) => {
            await runPhase('load', multiUrl);
          }, { env: { XDG_DATA_HOME: sharedXdg }, label: `mlui-load-${w}x${h}` });
        }
      } finally {
        try { rmSync(sharedXdg, { recursive: true, force: true }); } catch { /* ignore */ }
      }
    }
  }
  log(`SUMMARY ${vpLabel} ${tag}/${mode || 'standalone'}: ${passes} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('FATAL', err);
  process.exit(1);
});
