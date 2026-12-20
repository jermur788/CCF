// CCF Multi-2D — Angled 2.5D management graphics (spec multi-2d-view25d-management-graphics-v1): shared CDP helpers for
// the MG driver and the MG performance comparison. Carried over from tests/view25d-assets/drive-view25d-assets.mjs (Cdp,
// Chromium launch flags, auditor, fetch helpers) so both scripts can import them without running that driver.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { defaultAngleBackend } from '../shared/chromium-boot.mjs';
import { boundedCdpCall } from '../shared/cdp-evaluate-timeout.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland, enterDefaultWoodland, startMenuState } from '../shared/start-menu.mjs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const median = (arr) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
export const pct = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

export class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP WebSocket failed')), { once: true });
    });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && cdp.pending.has(msg.id)) {
        const { resolve, reject } = cdp.pending.get(msg.id);
        cdp.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
      } else if (msg.method) {
        cdp.events.push(msg);
      }
    });
    return cdp;
  }
  // Page evaluations get a per-call time limit (tests/shared/cdp-evaluate-timeout.mjs); options.timeoutMs overrides it.
  send(method, params = {}, options = {}) {
    const id = ++this.id;
    const reply = new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
    return boundedCdpCall(method, params, reply, { timeoutMs: options.timeoutMs, onTimeout: () => this.pending.delete(id) });
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve) => { const srv = net.createServer(); srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); }); });
}

// WebGL2 ANGLE backend (honors CCF_ANGLE / VIEW25D_ANGLE, default gl); nowebgl = WebGL disabled (unavailable notice check).
export function chromeFlags(gpu, w, h) {
  const common = ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${w},${h}`, '--headless=new'];
  if (gpu === 'nowebgl') return [...common, '--disable-webgl', '--disable-webgl2', '--disable-3d-apis', '--disable-gpu'];
  const angle = process.env.CCF_ANGLE || process.env.VIEW25D_ANGLE || (gpu && gpu !== 'default' ? gpu : defaultAngleBackend());
  return [...common, '--use-gl=angle', `--use-angle=${angle}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
}

export async function launchChrome(chrome, gpu, w, h) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-mg-' + process.pid + '-' + Date.now() + '-' + Math.floor(Math.random() * 1e6));
  mkdirSync(profile, { recursive: true });
  const child = spawn(chrome, [...chromeFlags(gpu, w, h), '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(100);
    try { target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page'); } catch { /* retry */ }
  }
  if (!target) { try { child.kill('SIGKILL'); } catch { /* ignore */ } throw new Error('Chromium did not expose a CDP page target'); }
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  return {
    cdp, child, profile,
    async close() {
      // Bounded: if Chromium drops the socket before replying, the send never settles; with no other handle left Node
      // would then exit 0 silently and skip whatever the caller does after close() (e.g. writing its JSON).
      try { await Promise.race([cdp.send('Browser.close'), sleep(2000)]); } catch { /* ignore */ }
      cdp.close();
      await sleep(400);
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
    },
  };
}

export async function evaluate(cdp, expression, { timeoutMs } = {}) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, { timeoutMs });
  if (res.exceptionDetails) throw new Error('page error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  return res.result.value;
}

export async function waitFor(cdp, expr, what, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    // One poll may not outlive the wait itself, so a hung evaluation ends with this wait's own message.
    const pollLimitMs = Math.max(1000, deadline - Date.now());
    if (await evaluate(cdp, '(async () => Boolean(await (' + expr + ')))()', { timeoutMs: pollLimitMs }).catch(() => false)) return true;
    await sleep(100);
  }
  const alert = await evaluate(cdp, "document.getElementById('alert')?.textContent?.slice(0, 200) || ''", { timeoutMs: 5000 }).catch(() => '');
  throw new Error('timed out waiting for ' + what + ' | alert=' + alert);
}

// Resolves after `count` animation frames have run in the page. The stand view resolves hover in a requestAnimationFrame
// callback (adapter.js runHover), so a hover read straight after a pointer move or a camera change can see the previous
// frame's label. Waiting for two frames lets that callback run and its result reach the screen.
export async function renderedFrames(cdp, count = 2) {
  return evaluate(cdp, `new Promise((done) => { let left = ${Number(count)};
    const tick = () => { left -= 1; if (left <= 0) done(true); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick); })`, { timeoutMs: 10000 });
}

export async function mouseMove(cdp, x, y, buttons = 0) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: buttons ? 'left' : 'none', buttons, pointerType: 'mouse' });
}

export async function clickPoint(cdp, x, y) {
  const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse' };
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
  await sleep(220);
}

export async function dragPoint(cdp, x0, y0, x1, y1, steps = 8, button = 'left') {
  const buttons = button === 'right' ? 2 : 1;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0, button: 'none', pointerType: 'mouse' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button, buttons, clickCount: 1, pointerType: 'mouse' });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, button, buttons, pointerType: 'mouse' });
    await sleep(16);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button, buttons: 0, clickCount: 1, pointerType: 'mouse' });
  await sleep(200);
}

export async function clickEl(cdp, selector) {
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle before ' + selector, 20000);
  await evaluate(cdp, `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center', inline: 'nearest' })`);
  await sleep(60);
  const pt = await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, ok: r.width > 0 && r.height > 0 }; })()`);
  if (!pt || !pt.ok) throw new Error('cannot click ' + selector);
  await clickPoint(cdp, pt.x, pt.y);
}

export async function fetchJson(cdp, path, body) {
  return evaluate(cdp, `(async () => {
    const r = await fetch(${JSON.stringify(path)}, ${body === undefined
      ? `{ method: 'GET', cache: 'no-store' }`
      : `{ method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }`});
    const raw = await r.text(); let p = null; try { p = JSON.parse(raw); } catch {}
    return { status: r.status, payload: p };
  })()`);
}

export const STORE = "(await import(new URL('multi/store.js', location.href).href))";
export const COMMANDS = "(await import(new URL('multi/commands.js', location.href).href))";
export const ADAPTER = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href))";
export const CONTRACT = "(await import(new URL('multi/map/contract.js', location.href).href))";
export const DIAG = `(${ADAPTER}).getActiveView25dDiagnostics()`;
export const CANVAS = "document.querySelector('#view25d-host canvas.view25d-canvas')";

// Runs inside the page. Return a visible point that raycasts to the requested tree.
export function standTreePoint(diagnostics, areaId, tree, doc) {
  const canvas = doc.querySelector('#view25d-host canvas');
  if (!diagnostics || !canvas) return null;
  const offsets = [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]];
  for (const fraction of [0.75, 0.62, 0.86, 0.5, 0.92]) {
    const p = diagnostics.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * fraction, tree.zm);
    if (!p) continue;
    for (const [dx, dy] of offsets) {
      const x = p.clientX + dx, y = p.clientY + dy;
      if (doc.elementFromPoint(x, y) !== canvas) continue;
      const hit = diagnostics.hitTestClientPoint(x, y);
      if (hit?.hitKind === 'tree' && hit.areaId === areaId && hit.treeId === tree.treeId) return { x, y };
    }
  }
  return null;
}

export function makeAuditor(cdp) {
  const bad = [], consoleIssues = [], csp = [], view25dReqs = [];
  const collect = () => {
    for (const e of cdp.events) {
      if (e.method === 'Runtime.exceptionThrown') consoleIssues.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
      if (e.method === 'Runtime.consoleAPICalled' && (e.params.type === 'error' || e.params.type === 'warning')) {
        const txt = JSON.stringify(e.params.args).slice(0, 300);
        if (e.params.type === 'error' || /THREE/i.test(txt)) consoleIssues.push(e.params.type + ': ' + txt);
      }
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
        const txt = e.params.entry.text || '';
        if (/Content Security Policy/i.test(txt)) csp.push(txt);
        else if (!(e.params.entry.source === 'network' && /status of (400|409)/.test(txt))) consoleIssues.push(txt);
      }
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        const u = e.params.response?.url || '';
        if (st === 404 || st >= 500) bad.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:')) bad.push('EXTERNAL ' + u);
        if (!u.startsWith('data:') && /\/multi\/map\/view25d\/|three(?:\.core|\.module)?\.min\.js|OrbitControls\.js/i.test(u)) view25dReqs.push(st + ' ' + u.replace(/^.*\/multi\//, 'multi/'));
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
      if (e.method === 'Network.requestWillBeSent') {
        const u = e.params.request?.url || '';
        if (u && !/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !u.startsWith('data:') && !u.startsWith('blob:')) bad.push('EXTERNAL-REQ ' + u);
      }
    }
    cdp.events.length = 0;
  };
  return { collect, bad, consoleIssues, csp, view25dReqs };
}

export async function saveScreenshot(cdp, outDir, filename) {
  await sleep(300);
  const res = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const buf = Buffer.from(res.data, 'base64');
  const fullPath = join(outDir, filename);
  writeFileSync(fullPath, buf);
  const sha = createHash('sha256').update(buf).digest('hex');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  return { path: fullPath, size: statSync(fullPath).size, sha256: sha, width: w, height: h };
}

export const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });

export async function newWoodland(cdp, url, body) {
  const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const made = await fetchJson(cdp, 'api/multi/woodland/new', { ...body, economyEnabled: false, fence: fenceOf(v), confirmDiscardUnsaved: true });
  const refusal = made.payload && (made.payload.refusal || made.payload.notice);
  if (made.status !== 200 || (refusal && refusal.code)) throw new Error('woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 400));
  await cdp.send('Page.navigate', { url });
  await sleep(400);
  await waitWoodlandReady(cdp, 'new woodland');
  return made.payload;
}

export async function waitWoodlandReady(cdp, what) {
  await dismissIntroOpening(cdp);
  await waitFor(cdp, `(Boolean(${CANVAS}) || document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true') && !document.documentElement.classList.contains('busy')`, what + ': workspace ready', 60000);
  const blank = await evaluate(cdp, "document.getElementById('workspace')?.getAttribute('data-blank-start') === 'true'");
  if (blank) {
    await enterDefaultWoodland(cdp);
  } else if ((await startMenuState(cdp)).open) {
    await closeStartMenuToWoodland(cdp);
  }
  await waitFor(cdp, `Boolean(${CANVAS}) && !document.documentElement.classList.contains('busy')`, what + ': stand drawn', 60000);
  await sleep(250);
}

export async function wait25DReady(cdp, what) {
  await waitFor(cdp, `Boolean(${CANVAS})`, what + ': 2.5D canvas', 30000);
  await waitFor(cdp, `(async () => { const d = ${DIAG}; return d && d.mounted && d.renderCount > 0 && d.assets && d.assets.ready && d.renderPath === 'asset'; })()`, what + ': 2.5D assets ready', 60000);
  await sleep(250);
}

// Refresh the page's store from the server after a direct API command (the same Re-read the UI offers), then wait idle.
export async function reread(cdp) {
  await evaluate(cdp, `(async () => { await (${COMMANDS}).reread(false); return true; })()`);
  await waitFor(cdp, "!document.documentElement.classList.contains('busy')", 'idle after re-read', 30000);
  await sleep(250);
}

export async function apiCommand(cdp, path, body) {
  const v = (await fetchJson(cdp, 'api/multi/view')).payload.view;
  const r = await fetchJson(cdp, path, { ...body, fence: fenceOf(v) });
  const refusal = r.payload && r.payload.refusal;
  return { ok: r.status === 200 && !(refusal && refusal.code), status: r.status, payload: r.payload, refusal };
}
