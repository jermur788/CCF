// Shared real-browser setup, rack reads and fresh-process Save v3 restart for the two species journeys.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from './tutorial-opening.mjs';
import { dismissIntroOpening } from './intro-opening.mjs';
import { enterDefaultWoodland, revealFor } from './start-menu.mjs';
import { defaultChromiumExecutable, chromiumLaunchArgs, withFreshServer } from './chromium-boot.mjs';


const DIAG = "(await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics()";
const STORE = "(await import(new URL('multi/store.js', location.href)))";

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
let tag = opt('tag', 'vp');
let mode = opt('mode', null); // 'main' | 'load' | null (standalone main+restart+load)
let width = Number(opt('width', '1280'));
let height = Number(opt('height', '720'));
const explicitViewport = opt('width') !== null || opt('height') !== null;
export const saveSlot = name => opt('slot', name);
let url = opt('url');
const out = opt('out', '.');
mkdirSync(out, { recursive: true });
const shots = opt('shots', '0') === '1';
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
  const profile = join(tmpdir(), 'ccf-species-chromium-' + process.pid + '-' + Date.now());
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

async function evaluate(cdp, expression, commandLineApi = false) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, includeCommandLineAPI: commandLineApi });
  if (result.exceptionDetails) throw new Error('page error: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
  return result.result.value;
}

async function waitFor(cdp, expression, what, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(cdp, '(async () => Boolean(await (' + expression + ')))()').catch(() => false)) return true;
    await sleep(100);
  }
  const diag = await evaluate(cdp, `(() => ({
    busy: document.documentElement.classList.contains('busy'),
    year: document.getElementById('year-value')?.textContent,
    alert: document.getElementById('alert')?.textContent?.slice(0, 300) || '',
    plant: document.getElementById('plant-result')?.textContent?.slice(0, 300) || '',
  }))()`).catch(() => null);
  throw new Error('timed out waiting for ' + what + ' | diag=' + JSON.stringify(diag));
}

async function rectOf(cdp, selector) {
  return evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height,
    visible: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }; })()`);
}

async function mouseClickAt(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base });
  await sleep(160);
}

async function click(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'page idle before clicking ' + selector, 15000);
  await revealFor(cdp, selector);
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center', inline: 'nearest' }); })()`);
  await sleep(80);
  const rect = await rectOf(cdp, selector);
  if (!rect || !rect.visible) throw new Error('cannot click ' + selector + ' (not visible)');
  await mouseClickAt(cdp, rect.x, rect.y);
}

async function rereadAndClose(cdp) {
  await click(cdp, '#reread');
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle after reread', 30000);
  if (await evaluate(cdp, "Boolean(document.getElementById('details-dialog')?.open)")) {
    await click(cdp, '#details-close');
    await waitFor(cdp, "!document.getElementById('details-dialog')?.open", 'details closed');
  }
  await sleep(200);
}

async function leaveStartMenu(cdp) {
  if (await evaluate(cdp, "!document.getElementById('start-menu').hidden")) {
    await pressKey(cdp, 'Escape');
    await waitFor(cdp, "document.getElementById('start-menu').hidden", 'Starting Menu closed');
  }
}

const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });

async function pressKey(cdp, key) {
  const vk = key === 'Escape' ? 27 : 13;
  const params = { key, code: key,
    windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
  await sleep(160);
}

async function typeInto(cdp, selector, text) {
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.focus(); e.value = ${JSON.stringify(text)}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(80);
}

async function shot(cdp, name) {
  if (!shots) return;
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
    return { status: r.status, payload: p }; })()`;
  return evaluate(cdp, expression);
}

function makeAuditor(cdp) {
  const badNetwork = [];
  const consoleIssues = [];
  let initialOk = 0;
  const collect = (isInitial = false) => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') consoleIssues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') consoleIssues.push(JSON.stringify(e.params.args).slice(0, 300));
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') consoleIssues.push(e.params.entry.text);
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        if (st >= 400) badNetwork.push(`${st} ${e.params.response?.url}`);
        else if (isInitial && st === 200) initialOk++;
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) badNetwork.push(`LOAD_FAIL ${e.params.errorText || 'unknown'}`);
    }
    cdp.events.length = 0;
  };
  return { collect, badNetwork, consoleIssues, initialOk: () => initialOk };
}

async function listenerCount(cdp) {
  return evaluate(cdp, `(() => {
    const nodes = [window, document, document.querySelector('#view25d-host canvas'), document.getElementById('lens-bar'),
      document.getElementById('plant-species'), document.getElementById('lens-slots-list'),
      document.getElementById('insp-facts'), document.getElementById('legend')].filter(Boolean);
    return nodes.reduce((sum, n) => sum + Object.values(getEventListeners(n)).reduce((s, list) => s + list.length, 0), 0);
  })()`, true);
}

async function standLane(cdp, laneId) {
  return (await fetchJson(cdp, 'api/multi/stand?lanes=' + laneId)).payload;
}

async function setLens(cdp, lens) {
  await click(cdp, `[data-lens-btn="${lens}"]`);
  await waitFor(cdp, `document.querySelector('[data-lens-btn="${lens}"]').getAttribute('aria-pressed') === 'true'`, 'lens ' + lens);
  await sleep(150);
}

// Selects a living tree of the requested species in the active rack via #quick-id + Enter (works across 2.5D stand view).
async function selectSpecies(cdp, laneId, speciesId, label) {
  const lane = await standLane(cdp, laneId);
  const spMap = lane.ecology?.speciesByTreeId || {};
  const trees = lane.view.areas[0].trees.filter((t) => t.isLiving && spMap[t.treeId] === speciesId);
  if (trees.length === 0) throw new Error('no living ' + speciesId + ' in ' + laneId);
  const pick = trees[Math.floor(trees.length / 2)].treeId;
  await click(cdp, '[data-pane-button="trees"]');
  await click(cdp, '#tree-search');
  await typeInto(cdp, '#tree-search', pick);
  await pressKey(cdp, 'Enter');
  await waitFor(cdp, `!document.getElementById('inspector-body').hidden && document.getElementById('insp-role').textContent.includes(${JSON.stringify(label)})`, label + ' selected');
  return pick;
}

// A valid open planting point in the brightest full interior ground cell of the lane, >= 1.35 m from every living stem.
async function brightPlantingPoint(cdp, laneId, avoid = []) {
  return evaluate(cdp, `(async () => {
    const p = await (await fetch('api/multi/stand?lanes=${laneId}', { cache: 'no-store', credentials: 'omit' })).json();
    const area = p.stage4.areas[0];
    const living = p.view.areas[0].trees.filter((t) => t.isLiving);
    const rows = area.groundCompact || (area.ground || []).map((g) => [g.column, g.row, g.centreXM, g.centreZM, g.centreU, g.centreV, g.clippedAreaM2, g.lightIndex]);
    const reservedRows = ${JSON.stringify(avoid.map((q) => q.row))};
    const cells = rows.filter((r) => r[6] >= 6.2 && reservedRows.every((row) => Math.abs(row - r[1]) >= 2)).sort((a, b) => b[7] - a[7]);
    for (const r of cells) {
      for (const dy of [0, -0.6, 0.6, -0.9, 0.9]) for (const dx of [0, -0.6, 0.6, -0.9, 0.9]) {
        const xm = r[2] + dx, zm = r[3] + dy;
        if (living.every((t) => Math.hypot(t.xm - xm, t.zm - zm) >= 1.35)) {
          return { xM: xm, zM: zm, light: r[7], row: r[1], cell: r[0] + ',' + r[1] };
        }
      }
    }
    return null; })()`);
}

async function runPhase(phaseName, targetUrl, test) {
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
    await assertTutorialOpeningClosed(cdp, 'species first load');
    await enterDefaultWoodland(cdp);
    await waitFor(cdp, "document.getElementById('year-value') && document.getElementById('year-value').textContent.trim() !== '–'", 'the /multi page to render', 40000);
    await sleep(300);
    await test(cdp);
  } catch (err) {
    failures++;
    log(`FAIL ${vpLabel} ${tag}/${mode}: FATAL ${String(err && err.message || err).slice(0, 600)}`);
    try { await shot(cdp, 'fatal'); } catch { /* ignore */ }
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

export async function runSpeciesTests(runMainPhase, runLoadPhase) {
  if (url) {
    await runPhase(mode || 'main', url, mode === 'load' ? runLoadPhase : runMainPhase);
  } else {
    const viewports = explicitViewport ? [[width, height]] : [[1920, 1080], [1280, 720]];
    for (const [w, h] of viewports) {
      width = w; height = h;
      vpLabel = `[${w}x${h}]`;
      tag = `${w}x${h}`;
      expectedPath = join(out, `${tag}-expected.json`);
      const failedBefore = failures, passedBefore = passes;
      const sharedXdg = mkdtempSync(join(tmpdir(), `ccf-species-xdg-${w}x${h}-`));
      try {
        await withFreshServer(async ({ url: multiUrl }) => {
          await runPhase('main', multiUrl, runMainPhase);
        }, { env: { XDG_DATA_HOME: sharedXdg }, label: `species-main-${w}x${h}` });
        if (existsSync(expectedPath)) {
          await withFreshServer(async ({ url: multiUrl }) => {
            await runPhase('load', multiUrl, runLoadPhase);
          }, { env: { XDG_DATA_HOME: sharedXdg }, label: `species-load-${w}x${h}` });
        } else {
          check(false, 'no save evidence for a fresh-process load');
        }
        log(`SUMMARY ${vpLabel}: ${passes - passedBefore} passed, ${failures - failedBefore} failed`);
      } finally {
        try { rmSync(sharedXdg, { recursive: true, force: true }); } catch { /* ignore */ }
      }
    }
  }
  log(`TOTAL: ${passes} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

export { check, evaluate, waitFor, click, shot, sleep, fetchJson, fenceOf, makeAuditor, listenerCount, standLane, setLens, selectSpecies, brightPlantingPoint, pressKey, typeInto, leaveStartMenu, rereadAndClose, DIAG, STORE, expectedPath, width };
