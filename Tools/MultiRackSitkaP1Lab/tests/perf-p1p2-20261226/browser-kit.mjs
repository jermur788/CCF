// Shared browser helpers of this folder's real-browser checks (browser-acceptance.mjs, late-replies.mjs).
// Import this only after process.env.UI_DLL is set: chromium-boot.mjs reads it when it loads.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on('error', reject);
  });
}

export async function launchBrowser(vpW, vpH) {
  const port = await freePort();
  const profile = join(tmpdir(), `ccf-accept-${process.pid}-${Date.now()}`);
  mkdirSync(profile, { recursive: true });
  const exe = defaultChromiumExecutable();
  const flags = chromiumLaunchArgs(vpW, vpH, {
    extra: ['--no-sandbox', '--remote-debugging-port=' + port, '--user-data-dir=' + profile],
  });
  const child = spawn(exe, [...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d.toString().slice(0, 400); });
  let target = null;
  for (let i = 0; i < 150 && !target; i++) {
    await sleep(100);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch { /* wait */ }
  }
  if (!target) {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    throw new Error('Chromium CDP failed to open: ' + stderr);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let seq = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    } else if (msg.method) {
      const set = listeners.get(msg.method);
      if (set) for (const fn of set) fn(msg.params);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(fn);
  };
  const close = async () => {
    try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* ignore */ } // it may exit without a reply
    try { ws.close(); } catch { /* ignore */ }
    await sleep(250);
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  };
  return { send, on, close };
}

export async function evalJs(send, expr) {
  const r = await send('Runtime.evaluate', { expression: `(${expr})`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('Page eval error: ' + JSON.stringify(r.exceptionDetails));
  return r.result?.value;
}

export async function waitFor(send, expr, label, timeoutMs = 45000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await evalJs(send, expr);
    if (v) return v;
    await sleep(60);
  }
  throw new Error('Timeout waiting for ' + label);
}

export async function clickAt(send, x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
}

export async function clickEl(send, selector) {
  const ok = await evalJs(send, `(() => {
    const n = document.querySelector(${JSON.stringify(selector)});
    if (!n || n.disabled) return false;
    n.click();
    return true;
  })()`);
  assert.equal(ok, true, 'Could not click ' + selector);
}

export async function waitIdle(send) {
  await waitFor(send, `(() => !document.documentElement.classList.contains('busy'))()`, 'not busy', 20000);
  await evalJs(send, `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`);
}

// The open pane and the mini-map must already hold what a full redraw from scratch would draw. Emptying the mini-map first
// makes its memo miss, so the second drawing is a fresh one.
export async function assertPaneFresh(send, pane, label) {
  await waitIdle(send);
  await sleep(150);
  const r = await evalJs(send, `(async () => {
    const s = await import(new URL('multi/store.js', location.href));
    const side = document.getElementById('side');
    const read = () => [document.getElementById('pane-${pane}').innerHTML, document.getElementById('woodland-minimap').innerHTML];
    const open = side.getAttribute('data-pane') === '${pane}' && document.getElementById('workspace').getAttribute('data-inspector') === 'open';
    const shown = read();
    document.getElementById('woodland-minimap').replaceChildren();
    s.hooks.renderAll();
    const fresh = read();
    const at = [...shown[0]].findIndex((c, i) => c !== fresh[0][i]);
    return { open, size: shown[0].length, pane: shown[0] === fresh[0], map: shown[1] === fresh[1], shown: shown[0].slice(at - 80, at + 160), fresh: fresh[0].slice(at - 80, at + 160) };
  })()`);
  assert.equal(r.open, true, label + ': pane is open');
  assert.ok(r.size > 20, label + ': pane has content');
  assert.ok(r.pane, `${label}: pane was stale\n  shown: ${r.shown}\n  fresh: ${r.fresh}`);
  assert.ok(r.map, label + ': mini-map was stale');
}

export async function pressKey(send, key, code, modifiers = 0) {
  const text = key.length === 1 ? key : undefined;
  const windowsVirtualKeyCode = { Tab: 9, Escape: 27, F6: 117 }[key] || key.toUpperCase().charCodeAt(0);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers, text, windowsVirtualKeyCode });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers, windowsVirtualKeyCode });
}

export const selectedTree = (send) => evalJs(send, `(async () => (await import(new URL('multi/store.js', location.href))).selectedId())()`);

// Real mouse click in the middle of a control (unlike element.click(), this moves focus the way a player's click does).
export async function mouseClickEl(send, selector) {
  const at = await evalJs(send, `(() => { const n = document.querySelector(${JSON.stringify(selector)}); if (!n) return null;
    n.scrollIntoView({ block: 'center' }); const b = n.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
  assert.ok(at, 'missing ' + selector);
  await clickAt(send, at.x, at.y);
}

export async function switchWoodlandApi(cdp, baseUrl, body) {
  const { send } = cdp;
  const res = await evalJs(send, `(async () => {
    const v = await (await fetch('api/multi/view', { cache: 'no-store' })).json();
    const fence = { sessionId: v.view.sessionId, source: v.view.source, planStateRevision: v.view.planStateRevision };
    const r = await fetch('api/multi/woodland/new', {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...${JSON.stringify(body)}, fence }),
    });
    return { status: r.status };
  })()`);
  assert.equal(res.status, 200, 'woodland/new failed');
  await send('Page.navigate', { url: baseUrl + 'multi' });
  await sleep(300);
  await waitFor(send, `(() => document.readyState === 'complete')()`, 'navigate complete');
  await waitFor(send, `(() => {
    const host = document.querySelector('#view25d-host');
    const c = host && host.querySelector('canvas.view25d-canvas');
    const v = host && host.querySelector('.view25d-veil');
    return Boolean(c) && !v;
  })()`, '2.5D stand ready after woodland switch', 60000);
  await dismissIntroOpening(cdp, { appearMs: 400 }).catch(() => {});
  await closeStartMenuToWoodland(cdp, { timeoutMs: 10000 }).catch(() => {});
  await waitIdle(send);
}

// Rewrites page scripts on their way to the browser: edits = { 'multi/main.js': (source) => source }. Throws if an edit
// changes nothing, so a renamed function cannot silently switch a check off.
export async function interceptScripts({ send, on }, edits) {
  const failures = [];
  await send('Fetch.enable', { patterns: Object.keys(edits).map((path) => ({ urlPattern: '*/' + path, requestStage: 'Response' })) });
  on('Fetch.requestPaused', async (ev) => {
    const got = await send('Fetch.getResponseBody', { requestId: ev.requestId });
    const source = got.base64Encoded ? Buffer.from(got.body, 'base64').toString('utf8') : got.body;
    const path = Object.keys(edits).find((p) => new URL(ev.request.url).pathname.endsWith('/' + p));
    const edited = edits[path](source);
    if (edited === source) failures.push('nothing to rewrite in ' + path);
    await send('Fetch.fulfillRequest', { requestId: ev.requestId, responseCode: 200, body: Buffer.from(edited, 'utf8').toString('base64'),
      responseHeaders: ev.responseHeaders.filter((h) => h.name.toLowerCase() !== 'content-length') });
  });
  return failures;
}

// Page counters (window.__count) and a handle on the live 3D objects (window.__standRoot, set by getDiagnostics()).
export const COUNTING_EDITS = {
  'multi/main.js': (s) => s.replace('function renderAll() {', 'function renderAll() { (globalThis.__count ??= {}).renderAll = (globalThis.__count.renderAll || 0) + 1;'),
  'multi/map/view25d/adapter.js': (s) => s
    .replace('function getDiagnostics() {', 'function getDiagnostics() { globalThis.__standRoot = currentBuild && currentBuild.rootGroup;')
    .replace('currentBuild = buildStandScene(frame, primitives);', '$& (globalThis.__count ??= {}).rebuilds = (globalThis.__count.rebuilds || 0) + 1;')
    .replace('renderer.render(scene, camera);', 'if (renderer.shadowMap.needsUpdate) (globalThis.__count ??= {}).shadows = (globalThis.__count.shadows || 0) + 1; $&'),
};

// Runs in the page before its own scripts. window.__net[path] = { delay: ms } makes a reply late; { hold: true } lets its
// headers arrive but keeps the body back until window.__release(path). A hold may also say how the reply ends:
// { hold: true, as: { status, body } } swaps the reply (body null: it cannot be read).
export const NET_CONTROL = `(() => {
  const real = window.fetch; const gates = {};
  window.__net = {}; window.__sent = [];
  window.__release = (path) => { delete window.__net[path]; (gates[path] || []).forEach((open) => open()); gates[path] = []; };
  window.fetch = async (url, init) => {
    const path = String(url).split('?')[0].replace(/^.*\\/api\\//, 'api/') + (/[?&]lanes=/.test(url) ? '?lanes' : '');
    window.__sent.push(path);
    const rule = window.__net[path];
    const response = await real(url, init);
    if (rule && rule.delay) await new Promise((r) => setTimeout(r, rule.delay));
    if (rule && rule.hold) {
      const gate = new Promise((open) => (gates[path] ||= []).push(open));
      const json = response.json.bind(response);
      if (!rule.as) response.json = () => gate.then(json);
      else return { status: rule.as.status, json: () => gate.then(() => { if (!rule.as.body) throw new Error('lost'); return rule.as.body; }) };
    }
    return response;
  };
})()`;

// Every ring, bracket and link object that is in the live 3D scene now: { meshName: [[x, z], ...] } in engine metres, read
// from the drawn instances themselves (not from the records they were made from). Hidden objects are left out.
export const liveRings = (send) => evalJs(send, `(async () => {
  (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics();
  const out = {};
  window.__standRoot.traverseVisible((o) => {
    if (!o.isInstancedMesh || !/^mg-/.test(o.name) || !o.material.visible || o.material.opacity === 0) return;
    const m = o.instanceMatrix.array;
    out[o.name] = Array.from({ length: o.count }, (_, i) => [m[i * 16 + 12], -m[i * 16 + 14]]);
  });
  return out;
})()`);
