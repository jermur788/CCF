// CCF-2D-UI-REDESIGN-20261202 (spec multi-2d-ui-redesign-v1): targeted real-server browser checks.
// Drives Playwright Chromium against a running /multi server (real engine, disposable state) at one viewport and prints
// "PASS [id] ..." / "FAIL [id] ..." gate lines plus a JSON summary. Screenshots go to --out (must be outside the repository).
// Usage: node drive-ui-redesign.mjs --url <server>/multi --out <dir> --viewport 1920x1080 [--phases plan,history,tutorial,deadwood]
// Environment: PLAYWRIGHT_MODULE (path to playwright's index.mjs), CHROMIUM (browser executable).
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? acc.concat([[a.slice(2), all[i + 1]]]) : acc), []));
const url = args.url;
const out = args.out;
const [W, H] = (args.viewport || '1920x1080').split('x').map(Number);
const phases = (args.phases || 'plan,history,tutorial,deadwood').split(',');
if (!url || !out) { console.error('usage: --url <multi url> --out <dir>'); process.exit(64); }
mkdirSync(out, { recursive: true });
const tag = W + 'x' + H;
// Repair 1 (F-003): every console entry and every HTTP error is recorded verbatim with its time. Deliberate negative probes
// (stale / foreign fences) open an "expected 409" window; only a 409 inside such a window is classified EXPECTED.
const summary = { viewport: tag, startedUtc: new Date().toISOString(), gates: [], notes: [], console: [], network: [], screenshots: [], expected409Windows: [], requests: [] };
const expectWindows = summary.expected409Windows;
// kind '409': a deliberate stale/foreign-fence refusal; kind 'abort': a request the harness aborts on purpose (F-005 retry tests).
async function expectedWindow(name, kind, fn) {
  const w = { name, kind, start: Date.now(), end: null };
  expectWindows.push(w);
  try { return await fn(); } finally { await new Promise((r) => setTimeout(r, 400)); w.end = Date.now(); }
}
const expected409 = (name, fn) => expectedWindow(name, '409', fn);
const inWindow = (t) => expectWindows.find((w) => t >= w.start && t <= (w.end || Date.now()) + 600) || null;
const consoleExpected = (w, text) => Boolean(w) && (w.kind === '409' ? /status of 409/.test(text) : /net::ERR_FAILED/.test(text));
let failures = 0;
const gate = (id, name, ok, detail) => {
  summary.gates.push({ id, name, ok: Boolean(ok), detail });
  if (!ok) failures++;
  console.log((ok ? 'PASS' : 'FAIL') + ' [' + tag + ' ' + id + '] ' + name + (detail ? ' — ' + detail : ''));
};
const note = (text) => { summary.notes.push(text); console.log('INFO [' + tag + '] ' + text); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Built-in Edge/Chromium CDP compatibility adapter used when PLAYWRIGHT_MODULE is not set, so this driver can also run
// directly via Edge CDP without external packages.
async function launchCdpBrowser(exe) {
  const net = await import('node:net');
  const port = await new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
  const profile = join(tmpdir(), 'ccf-ui-redesign-cdp-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const browserArgs = [
    '--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${W},${H}`, '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank',
  ];
  const child = spawn(exe, browserArgs, { stdio: 'ignore' });
  let baseVersion = null;
  for (let i = 0; i < 200 && !baseVersion; i++) {
    await sleep(100);
    try { baseVersion = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); } catch { /* wait */ }
  }
  if (!baseVersion) throw new Error('CDP browser did not open debugging port');
  const connectWs = async (wsUrl) => {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP websocket failed')), { once: true });
    });
    let seq = 0;
    const pending = new Map();
    const listeners = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of listeners) fn(msg);
      }
    });
    return {
      send: (method, params = {}) => new Promise((resolve, reject) => {
        const id = ++seq; pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      }),
      on: (fn) => listeners.push(fn),
      close: () => { try { ws.close(); } catch { /* ignore */ } },
    };
  };
  return {
    async newContext({ viewport = { width: W, height: H }, deviceScaleFactor = 1 } = {}) {
      const initScripts = [];
      const pages = [];
      return {
        async addInitScript(src) { initScripts.push(src); },
        async newPage() {
          const created = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
          const cdp = await connectWs(created.webSocketDebuggerUrl);
          await cdp.send('Page.enable');
          await cdp.send('Runtime.enable');
          await cdp.send('Log.enable');
          await cdp.send('Network.enable');
          await cdp.send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, deviceScaleFactor, mobile: false });
          for (const src of initScripts) await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
          const handlers = { console: [], pageerror: [], request: [], requestfailed: [], response: [] };
          const routes = [];
          let currentUrl = 'about:blank';
          const reqUrlById = new Map();
          const syncFetch = async () => {
            if (!routes.length) { await cdp.send('Fetch.disable').catch(() => {}); return; }
            const patterns = routes.map((r) => ({ urlPattern: r.pattern.replace(/^\*\*/, '*'), requestStage: r.stage || 'Request' }));
            await cdp.send('Fetch.enable', { patterns });
          };
          cdp.on((msg) => {
            if (msg.method === 'Runtime.consoleAPICalled') {
              const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
              for (const fn of handlers.console) fn({ type: () => msg.params.type, text: () => txt });
            } else if (msg.method === 'Runtime.exceptionThrown') {
              const txt = msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || 'exception';
              for (const fn of handlers.pageerror) fn({ message: txt });
            } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
              const txt = msg.params.entry.text || '';
              for (const fn of handlers.console) fn({ type: () => 'error', text: () => txt });
            } else if (msg.method === 'Network.requestWillBeSent') {
              reqUrlById.set(msg.params.requestId, msg.params.request.url);
              for (const fn of handlers.request) fn({ url: () => msg.params.request.url });
            } else if (msg.method === 'Network.responseReceived') {
              const r = msg.params.response;
              for (const fn of handlers.response) fn({ url: () => r.url, status: () => r.status });
            } else if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) {
              const u = reqUrlById.get(msg.params.requestId) || '';
              for (const fn of handlers.requestfailed) fn({ url: () => u, failure: () => ({ errorText: msg.params.errorText || 'failed' }) });
            } else if (msg.method === 'Fetch.requestPaused') {
              const { requestId, request, responseStatusCode, responseHeaders } = msg.params;
              const match = routes.find((r) => r.regex.test(request.url));
              if (!match) { cdp.send('Fetch.continueRequest', { requestId }).catch(() => {}); return; }
              Promise.resolve(match.handler({
                request: () => ({ url: () => request.url }),
                abort: () => cdp.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {}),
                continue: () => cdp.send(responseStatusCode ? 'Fetch.continueResponse' : 'Fetch.continueRequest', { requestId }).catch(() => {}),
                fulfill: ({ status = responseStatusCode || 200, headers = responseHeaders || [], body = '' }) =>
                  cdp.send('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: headers, body: Buffer.from(body, 'utf8').toString('base64') }).catch(() => {}),
                responseBody: async () => {
                  const res = await cdp.send('Fetch.getResponseBody', { requestId });
                  return res.base64Encoded ? Buffer.from(res.body, 'base64').toString('utf8') : res.body;
                },
                responseHeaders: () => responseHeaders || [],
                responseStatus: () => responseStatusCode || 200,
              })).catch(() => cdp.send('Fetch.continueRequest', { requestId }).catch(() => {}));
            }
          });
          const evalExpr = async (expression) => {
            const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
            if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
            return r.result ? r.result.value : undefined;
          };
          const evalFn = async (fn, arg) => {
            const src = typeof fn === 'function' ? fn.toString() : String(fn);
            const expr = typeof fn === 'function'
              ? `(${src})(${arg === undefined ? '' : JSON.stringify(arg)})`
              : src;
            return evalExpr(expr);
          };
          const page = {
            on: (ev, fn) => { if (handlers[ev]) handlers[ev].push(fn); },
            url: () => currentUrl,
            async goto(targetUrl) {
              currentUrl = targetUrl;
              await cdp.send('Page.navigate', { url: targetUrl });
              const deadline = Date.now() + 30000;
              while (Date.now() < deadline) {
                if (await evalExpr(`document.readyState === 'complete'`).catch(() => false)) break;
                await sleep(100);
              }
              await sleep(300);
            },
            async waitForLoadState() { await sleep(400); },
            evaluate: evalFn,
            async $eval(selector, fn, arg) {
              const expr = `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('missing ' + ${JSON.stringify(selector)}); return (${fn.toString()})(el${arg === undefined ? '' : ', ' + JSON.stringify(arg)}); })()`;
              return evalExpr(expr);
            },
            async waitForFunction(fn, arg, opts = {}) {
              const timeout = opts.timeout ?? 15000;
              const deadline = Date.now() + timeout;
              while (Date.now() < deadline) {
                const v = await evalFn(fn, arg).catch(() => false);
                if (v) return v;
                await sleep(100);
              }
              throw new Error('waitForFunction timed out after ' + timeout + ' ms');
            },
            async click(selector) {
              const deadline = Date.now() + 15000;
              let pt = null;
              while (Date.now() < deadline && !pt) {
                pt = await evalExpr(`(() => {
                  const el = document.querySelector(${JSON.stringify(selector)});
                  if (!el || el.disabled) return null;
                  el.scrollIntoView({ block: 'center', inline: 'nearest' });
                  const r = el.getBoundingClientRect();
                  return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
                })()`).catch(() => null);
                if (!pt) await sleep(100);
              }
              if (!pt) throw new Error('cannot click ' + selector);
              const base = { x: pt.x, y: pt.y, button: 'left', clickCount: 1, pointerType: 'mouse' };
              await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...base, button: 'none' });
              await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
              await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
              await sleep(120);
            },
            keyboard: {
              async press(k) {
                const map = { Tab: { code: 'Tab', vk: 9 }, Escape: { code: 'Escape', vk: 27 }, Enter: { code: 'Enter', vk: 13 } };
                const info = map[k] || { code: k.length === 1 ? 'Key' + k.toUpperCase() : k, vk: k.length === 1 ? k.toUpperCase().charCodeAt(0) : 0 };
                const text = k.length === 1 ? k : undefined;
                const base = { key: k, code: info.code, windowsVirtualKeyCode: info.vk, nativeVirtualKeyCode: info.vk };
                await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text });
                await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
                await sleep(60);
              },
            },
            async screenshot({ path, clip } = {}) {
              const params = { format: 'png', captureBeyondViewport: false };
              if (clip) params.clip = { ...clip, scale: 1 };
              const res = await cdp.send('Page.captureScreenshot', params);
              if (path) writeFileSync(path, Buffer.from(res.data, 'base64'));
            },
            async route(pattern, handler, stage = 'Request') {
              const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*');
              routes.push({ pattern, regex: new RegExp(escaped), handler, stage });
              await syncFetch();
            },
            async unroute(pattern) {
              for (let i = routes.length - 1; i >= 0; i--) if (routes[i].pattern === pattern) routes.splice(i, 1);
              await syncFetch();
            },
            _close: async () => { cdp.close(); await fetch('http://127.0.0.1:' + port + '/json/close/' + created.id).catch(() => {}); },
          };
          pages.push(page);
          return page;
        },
        async close() { for (const p of pages) await p._close(); },
      };
    },
    async close() {
      try { child.kill('SIGTERM'); } catch { /* ignore */ }
      await sleep(300);
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
    },
  };
}

const DEFAULT_BROWSER = process.env.CHROMIUM || process.env.EDGE ||
  (process.platform === 'win32' ? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' : '/usr/bin/chromium');
const browser = process.env.PLAYWRIGHT_MODULE
  ? await (await import(process.env.PLAYWRIGHT_MODULE)).chromium.launch({ executablePath: process.env.CHROMIUM, headless: true })
  : await launchCdpBrowser(DEFAULT_BROWSER);
const SEED_NONE = `(() => { try {
  if (localStorage.getItem('ccf.multi.tutorial.v1') === null) localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify({ schemaVersion: 1, opening: 'none', activeLessonId: null, lessons: {}, simplifyOverride: false }));
  localStorage.setItem('ccf.multi.demo1.builder-unlock.v1', 'scenario-1-complete');
} catch {} })();`;

async function newPage(seedNone, { scenario2 = true } = {}) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  if (seedNone) await context.addInitScript(SEED_NONE);
  const page = await context.newPage();
  const red = (u) => u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/');
  page.on('console', (m) => { if (m.type() === 'error') { const t = Date.now(); const w = inWindow(t); summary.console.push({ t, text: m.text(), at: red(page.url()), window: consoleExpected(w, m.text()) ? w.name : null }); } });
  page.on('pageerror', (e) => summary.console.push({ t: Date.now(), text: 'pageerror: ' + e.message, window: null }));
  page.on('request', (r) => summary.requests.push(red(r.url())));
  page.on('requestfailed', (r) => { const t = Date.now(); const w = inWindow(t); summary.network.push({ t, url: red(r.url()), failure: r.failure() && r.failure().errorText, window: w && w.kind === 'abort' ? w.name : null }); });
  page.on('response', (r) => { if (r.status() >= 400) { const t = Date.now(); const w = inWindow(t); summary.network.push({ t, url: red(r.url()), status: r.status(), window: w && w.kind === '409' && r.status() === 409 ? w.name : null }); } });
  // Work Plan economy, dispositions, executors and Scenario 2+ lenses belong to Scenario 2 scope; patch store.js in-flight
  // for this test only so the product stays in Demo 1 scope unchanged.
  if (scenario2) {
    if (process.env.PLAYWRIGHT_MODULE) {
      await page.route('**/multi/store.js', async (route) => {
        const res = await route.fetch();
        const body = (await res.text()).replace("export const ACTIVE_SCENARIO_SCOPE = 'demo1';", "export const ACTIVE_SCENARIO_SCOPE = 'scenario-2';");
        await route.fulfill({ response: res, body });
      });
    } else {
      await page.route('**/multi/store.js', async (route) => {
        const raw = await route.responseBody();
        const body = raw.replace("export const ACTIVE_SCENARIO_SCOPE = 'demo1';", "export const ACTIVE_SCENARIO_SCOPE = 'scenario-2';");
        const headers = route.responseHeaders().filter((h) => h.name.toLowerCase() !== 'content-length');
        await route.fulfill({ status: route.responseStatus(), headers, body });
      }, 'Response');
    }
  }
  return { context, page };
}
const shot = async (page, name) => {
  const file = join(out, tag + '-' + name + '.png');
  await page.screenshot({ path: file });
  summary.screenshots.push(file);
  return file;
};
// Same-origin fetch from inside the page (the server's Origin guard needs the page origin).
const api = (page, path, body) => page.evaluate(async ([p, b]) => {
  const r = await fetch(p, b == null ? { cache: 'no-store' } : { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  let payload = null; try { payload = await r.json(); } catch {}
  return { status: r.status, payload };
}, [path, body]);
const view = async (page) => (await api(page, 'api/multi/view')).payload.view;
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
const STORE = `(await import(new URL('multi/store.js', location.href).href))`;
const storeEval = (page, body) => page.evaluate(new Function('return (async () => { const st = ' + STORE + '; ' + body + ' })();'));
async function dismissIntroAndMenu(page) {
  for (let i = 0; i < 10; i++) {
    const done = await page.evaluate(() => {
      const d = document.getElementById('intro-screen');
      if (!d || !d.open) return true;
      const b = [...d.querySelectorAll('[data-intro-next], [data-intro-begin]')].filter((x) => !x.closest('[hidden]'));
      if (b[0]) b[0].click();
      return false;
    }).catch(() => true);
    if (done) break;
    await sleep(350);
  }
  await page.evaluate(() => {
    const m = document.getElementById('start-menu');
    const r = document.getElementById('start-resume');
    if (m && !m.hidden && r && !r.hidden) r.click();
  }).catch(() => {});
  await sleep(250);
}
async function waitReady(page, what) {
  await dismissIntroAndMenu(page);
  await page.waitForFunction(() => Boolean(document.querySelector('#view25d-host canvas') || document.querySelectorAll('#crowns g[data-tree-id]').length > 0) && !document.documentElement.classList.contains('busy'), null, { timeout: 45000 })
    .catch(() => { throw new Error(what + ': map not drawn'); });
  await sleep(400);
}
async function newWoodland(page, body) {
  const v = await view(page);
  const made = await api(page, 'api/multi/woodland/new', { ...body, fence: fenceOf(v), confirmDiscardUnsaved: true });
  if (made.status !== 200) throw new Error('woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 200));
  await page.goto(url);
  await waitReady(page, 'new woodland');
  return made.payload.view;
}
const STARTER_RECIPE = { widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 };
async function queueFells(page, perArea, reason) {
  let v = await view(page);
  const queued = [];
  for (const area of v.areas) {
    const crops = new Set(area.cropTreeIds || []);
    // Never re-propose a tree that is already pending or approved (that would be a deliberate refusal, not setup).
    const planned = new Set([...v.pending, ...(v.approved ? v.approved.orders : [])].map((o) => o.areaId + '/' + o.treeId));
    const candidates = area.trees.filter((t) => t.isLiving && !crops.has(t.treeId) && !planned.has(area.areaId + '/' + t.treeId)).sort((a, b) => b.dbhCm - a.dbhCm);
    let n = 0;
    for (const t of candidates) {
      if (n >= perArea) break;
      const r = await api(page, 'api/multi/pending/add', { fence: fenceOf(v), areaId: area.areaId, treeId: t.treeId, reason });
      v = r.payload && r.payload.view ? r.payload.view : await view(page);
      if (r.status === 200) { n++; queued.push({ areaId: area.areaId, treeId: t.treeId }); }
    }
  }
  return queued;
}
async function planSnapshot(page) {
  const v = await view(page);
  const econ = (await api(page, 'api/multi/economy/view')).payload;
  return JSON.stringify({ rev: v.planStateRevision, src: v.source, pending: v.pending.map((o) => o.areaId + '/' + o.treeId), approved: v.approved ? v.approved.planId : null,
    cash: econ && econ.economy ? econ.economy.cashBalanceDisplay : (econ ? econ.cashBalanceDisplay : null) });
}
async function openPlan(page) {
  await page.click('[data-pane-button="plan"]');
  await page.waitForFunction(() => document.body.getAttribute('data-plan-overlay') === 'open', null, { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]') !== null, null, { timeout: 10000 });
  const collapsed = await page.evaluate(() => { const d = document.querySelector('.work-plan-orders-collapse'); return Boolean(d && !d.open); });
  if (collapsed) await page.click('#pending-orders-summary');
  await sleep(600);
}

// ---------------------------------------------------------------- Work Plan (R1–R6) ----------------------------------------
async function phasePlan() {
  const { context, page } = await newPage(true);
  try {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: true });
    const queued = await queueFells(page, 7, 'ui-redesign check: fourteen-tree plan');
    note('queued ' + queued.length + ' pending Fell orders across ' + new Set(queued.map((q) => q.areaId)).size + ' racks');
    await page.goto(url);
    await waitReady(page, 'woodland with 14 pending');
    const before = await planSnapshot(page);
    await openPlan(page);
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 10000 }).catch(() => {});
    const geo = await page.evaluate(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right }; };
      const pane = document.getElementById('pane-plan');
      const body = document.getElementById('plan-sheet-body');
      const rows = [...document.querySelectorAll('#pending-areas tr[data-plan-row]')];
      const bodyBox = body.getBoundingClientRect();
      const rowsInView = rows.filter((row) => { const b = row.getBoundingClientRect(); return b.top >= bodyBox.top - 1 && b.bottom <= bodyBox.bottom + 1; }).length;
      const bar = document.querySelector('.plan-commit-bar');
      const metrics = document.querySelectorAll('#plan-metrics .plan-metric').length;
      const tutorialActive = document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true';
      const ids = ['pane-plan', 'plan-heading', 'pending-areas', 'approved-box', 'approved-areas', 'approve', 'execute', 'cancel-approved', 'economy-quote-panel', 'economy-quote-body']
        .map((id) => [id, document.querySelectorAll('#' + id).length]);
      // UI Redesign Slice 2: the Work Plan is a tab of the floating right-hand panel; the old backdrop element is gone.
      const backdrop = document.getElementById('plan-backdrop') ? getComputedStyle(document.getElementById('plan-backdrop')).display : 'absent';
      const side = r(document.getElementById('side'));
      const centre = document.elementFromPoint(10, Math.round(innerHeight / 2));
      return { side, pane: r(pane), body: r(body), bar: r(bar), rows: rows.length, rowsInView, bodyScrolls: body.scrollHeight > body.clientHeight + 1, metrics,
        tutorialActive, ids, backdrop, leftEdgeHit: centre ? (centre.id || centre.className) : null, racks: document.querySelectorAll('#pending-areas .plan-area').length,
        approveVisible: !document.getElementById('approve').hidden && document.getElementById('approve').getBoundingClientRect().bottom <= innerHeight,
        executeHidden: document.getElementById('execute').hidden };
    });
    const panelW = W >= 1600 ? 400 : 320;
    gate('R1-a', 'Work Plan is a tab inside the floating right-hand panel (' + panelW + ' px), no backdrop over the map',
      Math.abs(geo.side.w - panelW) <= 2 && geo.pane.x >= geo.side.x - 0.5 && geo.pane.right <= geo.side.right + 0.5 && geo.backdrop === 'absent',
      'panel ' + geo.side.w.toFixed(0) + ' px at ' + geo.side.x.toFixed(0) + ', tab ' + geo.pane.x.toFixed(0) + '–' + geo.pane.right.toFixed(0) + ', backdrop ' + geo.backdrop);
    const clipped = await page.evaluate(() => [...document.querySelectorAll('#pending-areas tr[data-plan-row] button[data-remove]')].filter((b) => {
      const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(hit && b.contains(hit)); }).length);
    // Repair 1 (F-001): no horizontal overflow in any rack card, every header cell and every Remove button fully inside its
    // card, and every Remove button keeps a full accessible name.
    const fit = await page.evaluate(() => [...document.querySelectorAll('#pending-areas .plan-area')].map((area) => {
      const a = area.getBoundingClientRect();
      const table = area.querySelector('table.plan-table');
      const inside = (n) => { const r = n.getBoundingClientRect(); return r.left >= a.left - 0.5 && r.right <= a.right + 0.5; };
      const removes = [...area.querySelectorAll('[data-remove]')];
      return { rack: area.getAttribute('aria-label'), clientWidth: area.clientWidth, scrollWidth: area.scrollWidth,
        tableScroll: table ? table.scrollWidth : 0, tableClient: table ? table.clientWidth : 0,
        headersInside: [...area.querySelectorAll('thead th')].filter((th) => th.getBoundingClientRect().width > 0).every(inside), removesInside: removes.every(inside), removes: removes.length,
        names: removes.every((b) => /^Remove from Work Plan: R\d+-\d+$/.test(b.getAttribute('aria-label') || '')) };
    }));
    gate('F001', 'Rack tables fit their cards: no horizontal overflow, headers and Remove inside, Remove names intact',
      fit.length === 2 && fit.every((f) => f.scrollWidth <= f.clientWidth && f.tableScroll <= f.clientWidth && f.headersInside && f.removesInside && f.removes === 7 && f.names),
      JSON.stringify(fit));
    // In the narrower tab the 14 rows scroll inside the plan body; every Remove must be reachable once scrolled into view.
    const reach = await page.evaluate(() => [...document.querySelectorAll('#pending-areas tr[data-plan-row] button[data-remove]')].filter((b) => {
      b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(hit && b.contains(hit)); }).length);
    gate('R1-b', '14 Fell rows across 2 racks in the Work Plan tab; every Remove reachable (the plan body scrolls, the foot stays)', geo.rows === 14 && geo.racks === 2 && reach === 0,
      geo.rows + ' rows, ' + geo.rowsInView + ' in view before scrolling, unreachable Remove buttons ' + reach + ', rack sections ' + geo.racks + (geo.bodyScrolls ? ', body scrolls' : ', body does not scroll'));
    gate('R1-c', 'Summary (6 metrics) and commitment bar on screen', geo.metrics === 6 && geo.bar.bottom <= H && geo.pane.bottom <= H && geo.approveVisible,
      'metrics ' + geo.metrics + ', bar bottom ' + geo.bar.bottom.toFixed(0) + '/' + H + ', Approve visible ' + geo.approveVisible);
    gate('R1-d', 'Existing Work Plan IDs present exactly once', geo.ids.every(([, n]) => n === 1), JSON.stringify(geo.ids.filter(([, n]) => n !== 1)));
    gate('R1-e', 'The map stays live beside the Work Plan tab (no backdrop at the left edge)', geo.leftEdgeHit !== 'plan-backdrop' && geo.backdrop === 'absent', 'element at left edge: ' + geo.leftEdgeHit);
    gate('R5-a', 'Execute not available before approval', geo.executeHidden, '');
    await shot(page, 'plan-overlay-14-pending');
    // R2: metrics equal the engine display strings.
    const m = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#plan-metrics [data-metric]')].map((n) => [n.getAttribute('data-metric'), n.querySelector('.plan-metric-value').textContent + ' | ' + ((n.querySelector('.plan-metric-note') || {}).textContent || '')])));
    const econ = (await api(page, 'api/multi/economy/view')).payload;
    const q = econ && (econ.economy || econ).activeQuote;
    const e2 = econ && (econ.economy || econ);
    const h = q && q.harvestJob;
    const expectContractor = q ? q.contractorHarvestCostDisplay : null;
    gate('R2-a', 'Metrics reuse engine quote displays', q && m.contractor.startsWith(expectContractor) && m.income.startsWith(q.timberSaleRevenueDisplay) && m.net.startsWith(q.netCashDeltaDisplay) &&
      (!h || m.volume.startsWith(h.totalStemVolumeDisplay)) && m.fells.startsWith('14'),
      JSON.stringify(m).slice(0, 400));
    gate('R2-b', 'Minimum fee note follows engine flag/value', !h || (h.minimumJobFloorApplied ? m.contractor.includes(e2.minimumHarvestFloorDisplay) : m.contractor.includes('not applied')),
      h ? 'floorApplied=' + h.minimumJobFloorApplied + ' floor=' + e2.minimumHarvestFloorDisplay : 'no harvest job in quote');
    // R3: projection equals an independent API read.
    const v1 = await view(page);
    const proj = await api(page, 'api/multi/plan/projection', { fence: fenceOf(v1) });
    const expectBa = proj.payload ? proj.payload.before.basalAreaM2PerHa.toFixed(1) + ' → ' + proj.payload.after.basalAreaM2PerHa.toFixed(1) : null;
    gate('R3-a', 'Projected basal area equals the server projection for the pending set', proj.status === 200 && m.basal.startsWith(expectBa) && proj.payload.fellCount === 14 && proj.payload.fellSet === 'Pending',
      'page "' + m.basal + '" vs api "' + expectBa + '" (fellCount ' + (proj.payload && proj.payload.fellCount) + ')');
    const v1b = await view(page);
    gate('R3-b', 'Projection read changes nothing', v1b.planStateRevision === v1.planStateRevision && JSON.stringify(v1b.source) === JSON.stringify(v1.source), '');
    const stale = await expected409('R3-c stale projection fence', () => api(page, 'api/multi/plan/projection', { fence: { ...fenceOf(v1), planStateRevision: v1.planStateRevision - 1 } }));
    gate('R3-c', 'Stale fence refused (409)', stale.status === 409 && stale.payload.refusal && stale.payload.refusal.code === 'PlayerPlanStateStale', 'HTTP ' + stale.status);
    // R4: disposition change refreshes the quote from the server.
    const firstRow = await page.$eval('#pending-areas tr[data-plan-row]', (r) => ({ tree: r.getAttribute('data-plan-row'), area: r.getAttribute('data-area') }));
    const incomeBefore = m.income;
    await page.click(`#pending-areas button[data-disposition-tree="${firstRow.tree}"][data-disposition-value="LeaveAsDeadwood"]`);
    await page.waitForFunction((t) => { const b = document.querySelector(`button[data-disposition-tree="${t}"][data-disposition-value="LeaveAsDeadwood"]`); return b && b.getAttribute('aria-pressed') === 'true'; }, firstRow.tree, { timeout: 10000 }).catch(() => {});
    await sleep(500);
    const econ2 = (await api(page, 'api/multi/economy/view')).payload;
    const pendDisp = ((econ2.economy || econ2).pendingFellDispositions || []).find((d) => d.treeId === firstRow.tree);
    const incomeAfter = await page.$eval('#plan-metrics [data-metric="income"] .plan-metric-value', (n) => n.textContent);
    gate('R4-a', 'Disposition change goes through the server and refreshes the quote', pendDisp && pendDisp.disposition === 'LeaveAsDeadwood' && incomeAfter === (econ2.economy || econ2).activeQuote.timberSaleRevenueDisplay,
      'server disposition ' + (pendDisp && pendDisp.disposition) + '; income ' + incomeBefore.split(' |')[0] + ' → ' + incomeAfter);
    const rowCells = await page.$eval('#pending-areas tr[data-plan-row]', (r) => [...r.children].map((c) => c.textContent.trim()));
    gate('R4-b', 'Compact row: label, species, DBH, disposition, executor, Remove', rowCells.length === 6 && /^R\d+-/.test(rowCells[0]) && /Sitka/.test(rowCells[1]) && /^\d+\.\d$/.test(rowCells[2]) && /Contractor/.test(rowCells[4]) && /Remove/.test(rowCells[5]),
      JSON.stringify(rowCells));
    // R4: Remove one tree -> order and quote change, projection updates.
    const revBefore = (await view(page)).planStateRevision;
    const contractorBefore = await page.$eval('#plan-metrics [data-metric="contractor"] .plan-metric-value', (n) => n.textContent);
    await page.click(`#pending-areas button[data-remove="${firstRow.tree}"]`);
    await page.waitForFunction((n) => document.querySelectorAll('#pending-areas tr[data-plan-row]').length === n, 13, { timeout: 10000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 10000 }).catch(() => {});
    await sleep(400);
    const v2 = await view(page);
    const proj2 = await api(page, 'api/multi/plan/projection', { fence: fenceOf(v2) });
    const after = await page.evaluate(() => ({ rows: document.querySelectorAll('#pending-areas tr[data-plan-row]').length,
      basal: document.querySelector('#plan-metrics [data-metric="basal"] .plan-metric-value').textContent,
      fells: document.querySelector('#plan-metrics [data-metric="fells"] .plan-metric-value').textContent,
      contractor: document.querySelector('#plan-metrics [data-metric="contractor"] .plan-metric-value').textContent }));
    gate('R4-c', 'Remove changes orders, quote and projection', after.rows === 13 && v2.pending.length === 13 && v2.planStateRevision !== revBefore && after.fells === '13' &&
      after.basal.startsWith(proj2.payload.after ? proj2.payload.before.basalAreaM2PerHa.toFixed(1) + ' → ' + proj2.payload.after.basalAreaM2PerHa.toFixed(1) : '?'),
      'rows ' + after.rows + ', contractor ' + contractorBefore + ' → ' + after.contractor + ', basal ' + after.basal);
    // UI Redesign Slice 2 (replaces R6-a/R6-b and F-002): the Work Plan is a tab, not a modal sheet. Switching to the Tree tab
    // and back never changes the plan, and keyboard focus is not trapped in the panel.
    const s0 = await planSnapshot(page);
    await page.click('[data-pane-button="tree"]');
    const closed1 = await page.evaluate(() => document.body.getAttribute('data-plan-overlay'));
    await page.click('#workplan-open');
    const reopened = await page.evaluate(() => ({ overlay: document.body.getAttribute('data-plan-overlay'), pane: document.getElementById('side').dataset.pane }));
    const s1 = await planSnapshot(page);
    gate('R6-a', 'Tree tab / Work Plan button switch the panel without changing the plan', closed1 === 'closed' && reopened.overlay === 'open' && reopened.pane === 'plan' && s0 === s1,
      'after Tree ' + closed1 + ', after Work Plan ' + JSON.stringify(reopened) + '; plan unchanged ' + (s0 === s1));
    const walkOut = [];
    for (let i = 0; i < 80; i++) { await page.keyboard.press('Tab'); walkOut.push(await page.evaluate(() => Boolean(document.activeElement && !document.activeElement.closest('#side')))); }
    gate('F002', 'Work Plan tab is not modal: Tab can move focus out of the panel', walkOut.some(Boolean), 'focus left the panel at least once in 80 Tab presses: ' + walkOut.some(Boolean));
    await page.click('#workplan-open');
    // Repair 1 (F-005): a failed projection read is retried when the overlay is closed and reopened (no state change needed).
    const failedText = await expectedWindow('F005-a aborted projection', 'abort', async () => {
      // A new plan revision (one more pending Fell, added out of band and re-read) needs a new projection; that read fails.
      await page.route('**/api/multi/plan/projection', (route) => route.abort());
      await queueFells(page, 1, 'ui-redesign check: projection retry');
      await storeEval(page, 'await st.hooks.reread(false); return true;');
      await page.click('[data-pane-button="plan"]');
      await page.waitForFunction(() => /Not current/.test(document.querySelector('#plan-metrics [data-metric="basal"]').textContent), null, { timeout: 8000 }).catch(() => {});
      const text = await page.$eval('#plan-metrics [data-metric="basal"]', (n) => n.textContent);
      await page.click('[data-pane-button="tree"]');
      await page.unroute('**/api/multi/plan/projection');
      return text;
    });
    await page.click('[data-pane-button="plan"]');
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 8000 }).catch(() => {});
    const retried = await page.$eval('#plan-metrics [data-metric="basal"]', (n) => n.getAttribute('data-projection'));
    await page.click('[data-pane-button="tree"]');
    const abortedProjection = summary.network.filter((n) => n.window === 'F005-a aborted projection').length;
    gate('F005-a', 'Failed projection read retries when the Work Plan tab is shown again (once, no retry storm)', /Projection unavailable/.test(failedText) && retried === 'current' && abortedProjection <= 2,
      'after abort "' + failedText.replace(/\s+/g, ' ') + '"; aborted requests ' + abortedProjection + '; after reopen ' + retried);
    note('initial 14-order plan snapshot ' + (before.length > 0 ? 'captured' : 'missing') + '; open/close compared per action in R6-a');
    // Keyboard shortcut W opens; before approving, set both a non-default felling disposition (LeaveAsDeadwood) and a
    // non-Fell Prune order with a non-default worker choice (Landowner), so both approved-to-draft paths below verify
    // that every order, felling disposition and worker choice returns intact with zero work executed.
    let vPre = await view(page);
    const livingCountOf = (vw) => vw.areas.reduce((sum, a) => sum + a.trees.filter((t) => t.isLiving !== false).length, 0);
    const plannedSet = new Set(vPre.pending.map((o) => o.areaId + '/' + o.treeId));
    let editPruneTree = null;
    for (const t of vPre.areas[0].trees.filter((x) => x.isLiving && !plannedSet.has(vPre.areas[0].areaId + '/' + x.treeId)).slice(0, 80)) {
      const r = await api(page, 'api/multi/prune/add', { fence: fenceOf(vPre), areaId: vPre.areas[0].areaId, treeId: t.treeId });
      vPre = await view(page);
      if (r.status === 200) { editPruneTree = { areaId: vPre.areas[0].areaId, treeId: t.treeId }; break; }
    }
    const cropArea = vPre.areas[0];
    let cropId = (cropArea.cropTreeIds || []).find((id) => !plannedSet.has(cropArea.areaId + '/' + id) && (!editPruneTree || id !== editPruneTree.treeId)) || null;
    if (!cropId) {
      const candidate = cropArea.trees.find((t) => t.isLiving && !plannedSet.has(cropArea.areaId + '/' + t.treeId) && (!editPruneTree || t.treeId !== editPruneTree.treeId));
      if (candidate) {
        const res = await api(page, 'api/multi/crop/mark', { fence: fenceOf(vPre), areaId: cropArea.areaId, treeId: candidate.treeId });
        vPre = await view(page);
        if (res.status === 200) cropId = candidate.treeId;
      }
    }
    await storeEval(page, 'await st.hooks.reread(false); return true;');
    await page.waitForFunction(() => !document.documentElement.classList.contains('busy'), null, { timeout: 15000 });
    await openPlan(page);
    await sleep(300);
    const dispRow = await page.$eval('#pending-areas tr[data-plan-row]', (r) => ({ tree: r.getAttribute('data-plan-row'), area: r.getAttribute('data-area') }));
    await page.click(`#pending-areas button[data-disposition-tree="${dispRow.tree}"][data-disposition-value="LeaveAsDeadwood"]`);
    await page.waitForFunction((t) => { const b = document.querySelector(`button[data-disposition-tree="${t}"][data-disposition-value="LeaveAsDeadwood"]`); return b && b.getAttribute('aria-pressed') === 'true'; }, dispRow.tree, { timeout: 10000 });
    if (editPruneTree) {
      await page.click(`#pending-areas button[data-executor-kind="Prune"][data-executor-target="${editPruneTree.treeId}"][data-executor-value="Landowner"]`);
      await page.waitForFunction((t) => { const b = document.querySelector(`button[data-executor-kind="Prune"][data-executor-target="${t}"][data-executor-value="Landowner"]`); return b && b.getAttribute('aria-pressed') === 'true'; }, editPruneTree.treeId, { timeout: 10000 });
    }
    await sleep(300);
    const readDraftChoices = async () => {
      const vw = await view(page);
      const ecPayload = (await api(page, 'api/multi/economy/view')).payload;
      const ec = ecPayload && (ecPayload.economy || ecPayload);
      const stPrunes = await storeEval(page, 'return (st.state.stage4 && Array.isArray(st.state.stage4.pendingPrunes) ? st.state.stage4.pendingPrunes : []).map((o) => o.areaId + "/" + o.treeId).sort();');
      const disp = (ec && Array.isArray(ec.pendingFellDispositions) ? ec.pendingFellDispositions : []).find((d) => d.areaId === dispRow.area && d.treeId === dispRow.tree);
      const execLine = editPruneTree && ec && ec.activeQuote && Array.isArray(ec.activeQuote.nonHarvestLines)
        ? ec.activeQuote.nonHarvestLines.find((l) => l.kind === 'Prune' && l.areaId === editPruneTree.areaId && l.targetKey === editPruneTree.treeId)
        : null;
      const execPending = editPruneTree && ec && Array.isArray(ec.pendingOrderExecutors)
        ? ec.pendingOrderExecutors.find((e) => e.kind === 'Prune' && e.areaId === editPruneTree.areaId && e.targetKey === editPruneTree.treeId)
        : null;
      return {
        approved: vw.approved,
        fells: vw.pending.map((o) => o.areaId + '/' + o.treeId).sort(),
        prunes: stPrunes,
        disposition: disp ? disp.disposition : null,
        executor: (execLine && execLine.executor) || (execPending && execPending.executor) || null,
        events: vw.events.length,
        workRevision: vw.source.workRevision,
        year: vw.source.ecologicalYear,
        living: livingCountOf(vw),
      };
    };
    const draftSnap = await readDraftChoices();
    await page.click('#approve');
    await page.waitForFunction(() => !document.getElementById('execute').hidden, null, { timeout: 15000 }).catch(() => {});
    await sleep(500);
    const ap = await page.evaluate(() => ({ removes: document.querySelectorAll('#pane-plan [data-remove]').length, dispButtons: document.querySelectorAll('#pane-plan [data-disposition-value]').length,
      execute: !document.getElementById('execute').hidden, edit: !document.getElementById('edit-approved').hidden, cancel: !document.getElementById('cancel-approved').hidden, approveHidden: document.getElementById('approve').hidden,
      status: document.getElementById('plan-commit-status').textContent, rows: document.querySelectorAll('#approved-areas tr[data-plan-row]').length }));
    const v3 = await view(page);
    gate('R5-b', 'Approve locks editing; Execute, Edit plan and Cancel appear; quote frozen', v3.approved && ap.removes === 0 && ap.dispButtons === 0 && ap.execute && ap.edit && ap.cancel && ap.approveHidden && ap.rows === v3.approved.orders.length && /frozen/.test(ap.status),
      JSON.stringify(ap));
    await shot(page, 'plan-overlay-approved');

    // Approved-to-draft path 1: Edit plan (#edit-approved) returns the exact same orders with felling dispositions and
    // worker choices intact, and executes no work.
    await page.click('#edit-approved');
    await page.waitForFunction(() => !document.documentElement.classList.contains('busy') && !document.getElementById('approve').hidden && document.getElementById('execute').hidden, null, { timeout: 30000 });
    await sleep(400);
    const afterEdit = await readDraftChoices();
    const editOk = !afterEdit.approved &&
      JSON.stringify(afterEdit.fells) === JSON.stringify(draftSnap.fells) &&
      JSON.stringify(afterEdit.prunes) === JSON.stringify(draftSnap.prunes) &&
      afterEdit.disposition === 'LeaveAsDeadwood' &&
      (!editPruneTree || afterEdit.executor === 'Landowner') &&
      afterEdit.events === draftSnap.events && afterEdit.workRevision === draftSnap.workRevision &&
      afterEdit.year === draftSnap.year && afterEdit.living === draftSnap.living;
    gate('R5-edit', 'Edit plan returns approved orders to draft with dispositions and worker choices intact, zero work executed', editOk,
      JSON.stringify({ fells: afterEdit.fells.length + '/' + draftSnap.fells.length, prunes: afterEdit.prunes, disposition: afterEdit.disposition, executor: afterEdit.executor, events: afterEdit.events + '/' + draftSnap.events, workRev: afterEdit.workRevision + '/' + draftSnap.workRevision }));

    // Approved-to-draft path 2: re-approve, then click a competitor checkbox on a Crop Tree -> returns the same approved
    // orders to draft with dispositions and worker choices intact, checks the competitor in draft, and executes no work.
    await page.click('#approve');
    await page.waitForFunction(() => !document.getElementById('execute').hidden && !document.documentElement.classList.contains('busy'), null, { timeout: 15000 });
    await sleep(300);
    await page.click('[data-pane-button="tree"]');
    await storeEval(page, `st.state.areaId = ${JSON.stringify(cropArea.areaId)}; st.state.selected[${JSON.stringify(cropArea.areaId)}] = ${JSON.stringify(cropId)}; st.state.competitionTarget = { areaId: ${JSON.stringify(cropArea.areaId)}, treeId: ${JSON.stringify(cropId)} }; await st.hooks.refreshCompetition(); st.hooks.renderAll(); return true;`);
    await page.waitForFunction(() => Boolean(document.getElementById('competitor-plan-locked') && document.querySelector('#competition-content input[data-draft]:not(:disabled)')), null, { timeout: 20000 });
    const tickId = await page.$eval('#competition-content input[data-draft]:not(:disabled)', (el) => el.dataset.draft);
    await page.click(`#competition-content input[data-draft="${tickId}"]`);
    await page.waitForFunction((id) => {
      const box = document.querySelector(`#competition-content input[data-draft="${id}"]`);
      return !document.documentElement.classList.contains('busy') && !document.getElementById('competitor-plan-locked') && box && box.checked;
    }, tickId, { timeout: 30000 });
    await sleep(400);
    const afterTick = await readDraftChoices();
    const tickBanner = await page.evaluate(() => Boolean(document.getElementById('competitor-plan-draft')));
    const tickOk = !afterTick.approved && tickBanner &&
      JSON.stringify(afterTick.fells) === JSON.stringify(draftSnap.fells) &&
      JSON.stringify(afterTick.prunes) === JSON.stringify(draftSnap.prunes) &&
      afterTick.disposition === 'LeaveAsDeadwood' &&
      (!editPruneTree || afterTick.executor === 'Landowner') &&
      afterTick.events === draftSnap.events && afterTick.workRevision === draftSnap.workRevision &&
      afterTick.year === draftSnap.year && afterTick.living === draftSnap.living;
    gate('R5-tick', 'Competitor checkbox from an approved plan returns orders to draft with dispositions and worker choices intact, zero work executed', tickOk,
      JSON.stringify({ tickId, tickBanner, fells: afterTick.fells.length + '/' + draftSnap.fells.length, prunes: afterTick.prunes, disposition: afterTick.disposition, executor: afterTick.executor, events: afterTick.events + '/' + draftSnap.events, workRev: afterTick.workRevision + '/' + draftSnap.workRevision }));

    // Re-approve so the Execute confirmation checks below run on an approved plan.
    await openPlan(page);
    await page.click('#approve');
    await page.waitForFunction(() => !document.getElementById('execute').hidden && !document.documentElement.classList.contains('busy'), null, { timeout: 15000 });
    await sleep(400);
    const v3Exec = await view(page);
    // R5 (Wave 4: direct Execute): Approve is the confirmation, so Execute carries out the approved plan at once with no
    // second dialog. A double click executes exactly once, and Execute never advances the year.
    const yearBefore = v3Exec.source.ecologicalYear;
    const noDialogBefore = Boolean(await page.evaluate(NO_EXECUTE_MODAL));
    const execBox = await page.locator('#execute').boundingBox();
    await page.mouse.click(execBox.x + execBox.width / 2, execBox.y + execBox.height / 2);
    await page.mouse.click(execBox.x + execBox.width / 2, execBox.y + execBox.height / 2);
    const noModal = Boolean(await page.evaluate(NO_EXECUTE_MODAL));
    await shot(page, 'plan-execute-direct');
    let v4 = null;
    for (let i = 0; i < 40; i++) { v4 = await view(page); if (v4.events.length > v3Exec.events.length && !v4.approved) break; await sleep(250); }
    await sleep(800);
    v4 = await view(page);
    gate('R5-c', 'Execute runs directly (no confirmation dialog), executes once on a double click and does not advance the year',
      noDialogBefore && noModal && v4.events.length === v3Exec.events.length + 1 && v4.source.ecologicalYear === yearBefore && !v4.approved,
      'no dialog ' + noDialogBefore + '/' + noModal + '; events ' + v3Exec.events.length + ' → ' + v4.events.length + '; year ' + yearBefore + ' → ' + v4.source.ecologicalYear);
    // Cancel approved keeps server semantics (orders are not restored to pending).
    await page.goto(url); await waitReady(page, 'after execute');
    const queued2 = await queueFells(page, 1, 'ui-redesign check: cancel semantics');
    let v5 = await view(page);
    await api(page, 'api/multi/plan/approve', { fence: fenceOf(v5) });
    await page.goto(url); await waitReady(page, 'approved for cancel');
    await openPlan(page);
    await page.click('#cancel-approved');
    for (let i = 0; i < 20; i++) { v5 = await view(page); if (!v5.approved) break; await sleep(250); }
    gate('R5-d', 'Cancel approved withdraws the plan with existing server semantics', !v5.approved && queued2.length === 2, 'approved ' + Boolean(v5.approved) + ', pending after cancel ' + v5.pending.length);
    // Mixed-work plan: Prune + Fell rows both kept.
    await page.goto(url); await waitReady(page, 'mixed');
    let v6 = await view(page);
    let pruned = null;
    for (const t of v6.areas[0].trees.filter((x) => x.isLiving && (!editPruneTree || x.treeId !== editPruneTree.treeId)).slice(0, 80)) {
      const r = await api(page, 'api/multi/prune/add', { fence: fenceOf(v6), areaId: v6.areas[0].areaId, treeId: t.treeId });
      v6 = await view(page);
      if (r.status === 200) { pruned = t.treeId; break; }
    }
    await queueFells(page, 1, 'ui-redesign check: mixed plan');
    await page.goto(url); await waitReady(page, 'mixed plan');
    await openPlan(page);
    const mixed = await page.evaluate(() => ({ prune: document.querySelectorAll('#pending-areas .prune-orders li').length, fell: document.querySelectorAll('#pending-areas tr[data-plan-row]').length }));
    gate('R4-d', 'Mixed-work plan keeps non-Fell work beside Fell rows', pruned && mixed.prune >= 1 && mixed.fell >= 1, 'prune rows ' + mixed.prune + ', fell rows ' + mixed.fell);
    await shot(page, 'plan-overlay-mixed');
    // Economy Off: no invented zero money.
    await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: false });
    await queueFells(page, 2, 'ui-redesign check: Money Off');
    await page.goto(url); await waitReady(page, 'money off');
    await openPlan(page);
    const off = await page.evaluate(() => ({ text: document.getElementById('plan-metrics').innerText, quoteHidden: document.getElementById('plan-quote-details').hidden }));
    gate('R2-c', 'Money Off shows "Not quoted", never €0', /Not quoted/.test(off.text) && !/€\s?0([.,]00)?\b/.test(off.text) && off.quoteHidden, off.text.replace(/\s+/g, ' ').slice(0, 300));
    await shot(page, 'plan-overlay-money-off');
  } finally { await context.close(); }
}

// ---------------------------------------------------------------- History (R7–R10) -----------------------------------------
async function phaseHistory() {
  const { context, page } = await newPage(true);
  try {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: true });
    // Empty / new woodland.
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelector('#history-detail-pane [data-history-empty], #history-detail-pane .tl-overview'), null, { timeout: 15000 });
    const empty = await page.evaluate(() => ({ empty: Boolean(document.querySelector('[data-history-empty]')), mode: document.getElementById('history-detail-pane').getAttribute('data-history-mode') }));
    gate('R7-a', 'New woodland: History opens on the overview and says only the start is recorded', empty.empty && empty.mode === 'overview', JSON.stringify(empty));
    await shot(page, 'history-empty');
    await page.click('#history-close');
    // Real run: thin in Year 0 and Year 6, advance to Year 16.
    const thin = async () => {
      await queueFells(page, 3, 'ui-redesign check: thinning');
      let v = await view(page);
      const ap = await api(page, 'api/multi/plan/approve', { fence: fenceOf(v) });
      if (ap.status !== 200) { note('approve refused: ' + JSON.stringify(ap.payload && ap.payload.refusal)); v = await view(page); await api(page, 'api/multi/plan/cancel', { fence: fenceOf(v) }); return false; }
      v = ap.payload.view;
      const ex = await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey });
      return ex.status === 200;
    };
    const thin0 = await thin();
    let v = await view(page);
    const thinYears = thin0 ? [0] : [];
    while (v.source.ecologicalYear < 16) {
      if (v.source.ecologicalYear === 6) { if (await thin()) thinYears.push(6); v = await view(page); }
      const adv = await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true });
      if (adv.status !== 200) throw new Error('advance HTTP ' + adv.status);
      v = adv.payload.view;
    }
    note('recorded run to Year ' + v.source.ecologicalYear + ' with executed thinning in years ' + JSON.stringify(thinYears));
    await page.goto(url); await waitReady(page, 'Year 16');
    const before = JSON.stringify([(await view(page)).source, (await view(page)).planStateRevision]);
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelectorAll('#history-detail-pane .tl-chart').length >= 5, null, { timeout: 20000 });
    await sleep(400);
    const ov = await page.evaluate(() => ({ charts: [...document.querySelectorAll('#history-detail-pane .tl-chart')].map((c) => c.getAttribute('data-chart')),
      thinMarks: document.querySelectorAll('#history-detail-pane .tl-chart[data-chart="basal"] .tl-thin').length,
      qmdTitle: document.querySelector('.tl-chart[data-chart="qmd"] figcaption').textContent,
      avgDbhInCharts: /average DBH/i.test([...document.querySelectorAll('.tl-chart figcaption, .tl-key')].map((n) => n.textContent).join(' ')),
      regen: document.querySelector('.tl-chart[data-chart="regen"]').textContent.slice(0, 120),
      hits: document.querySelectorAll('.tl-chart[data-chart="basal"] .tl-hit').length,
      ticks: [...document.querySelectorAll('.tl-chart[data-chart="basal"] .tl-tick')].map((t) => t.textContent) }));
    const tl = await api(page, 'api/multi/history/timeline', { fence: fenceOf(await view(page)) });
    gate('R7-b', 'Overview charts over the recorded extent (≥ Year 15) with executed thinning marked', ov.charts.length >= 5 && ov.hits === 17 && ov.thinMarks === thinYears.length && tl.payload.endYear === 16,
      'charts ' + ov.charts.join(',') + '; year columns ' + ov.hits + '; thinning marks ' + ov.thinMarks + ' for ' + JSON.stringify(thinYears));
    gate('R9-a', 'Diameter labelled Quadratic mean DBH, never average DBH', /Quadratic mean DBH/.test(ov.qmdTitle) && !ov.avgDbhInCharts, ov.qmdTitle);
    await shot(page, 'history-overview');
    // R8: timeline values against recorded per-year engine responses.
    const years = tl.payload.years;
    const areaHa = Object.fromEntries((await view(page)).areas.map((a) => [a.areaId, a.areaHa]));
    const checks = [];
    for (const y of [3, 9, 16]) {
      const d = await api(page, 'api/multi/history/year', { fence: fenceOf(await view(page)), year: y - 1 });
      const out = d.payload.annualOutcomeNextYear;
      const living = out.areas.reduce((s, a) => s + a.after.livingCount, 0);
      const ha = out.areas.reduce((s, a) => s + areaHa[a.areaId], 0);
      const ba = out.areas.reduce((s, a) => s + a.after.basalAreaM2PerHa * areaHa[a.areaId], 0) / ha;
      const t = years.find((r) => r.year === y);
      checks.push({ y, living, tlLiving: t.start.livingCount, ba: ba.toFixed(4), tlBa: t.start.basalAreaM2PerHa.toFixed(4), prov: t.start.provenance });
    }
    const ev0 = (await view(page)).events.find((e) => e.ecologicalYear === 0);
    const y0 = years.find((r) => r.year === 0);
    const workOk = !ev0 || (y0.afterWork && y0.afterWork.livingCount === ev0.areas.reduce((s, a) => s + a.after.livingCount, 0) && y0.start.livingCount === ev0.areas.reduce((s, a) => s + a.before.livingCount, 0));
    gate('R8-a', 'Timeline equals recorded engine values (living stems, area-weighted BA) and Year 0 work receipt', checks.every((c) => c.living === c.tlLiving && c.ba === c.tlBa && c.prov === 'RECORDED') && workOk,
      JSON.stringify(checks) + ' work0 ' + workOk);
    const foreignFence = { ...fenceOf(await view(page)), sessionId: '0'.repeat(32) };
    const staleTl = await expected409('R8-b foreign timeline fence', () => api(page, 'api/multi/history/timeline', { fence: foreignFence }));
    gate('R8-b', 'Timeline refuses a foreign session fence (409)', staleTl.status === 409, 'HTTP ' + staleTl.status);
    gate('R9-b', 'Money series come from recorded settlements; regeneration labelled as abundance', tl.payload.economyActive && years.some((r) => r.economy && r.economy.cumulativeSoldVolumeM3 >= 0) && /abundance/i.test(tl.payload.regenerationLabel),
      'economyActive ' + tl.payload.economyActive + ', regen "' + ov.regen.replace(/\s+/g, ' ').slice(0, 80) + '"');
    // R10: thinning year and quiet year.
    const pick = async (y) => {
      await page.click(`#history-year-list [data-history-year="${y}"]`).catch(async () => {
        await page.click('#history-load-older').catch(() => {});
        await sleep(600);
        await page.click(`#history-year-list [data-history-year="${y}"]`);
      });
      await page.waitForFunction((yy) => { const s = document.querySelector('[data-history-section="year-graph"] h3'); return s && s.textContent.includes('Year ' + yy); }, y, { timeout: 15000 });
      await sleep(400);
      return page.evaluate(() => ({ text: document.querySelector('[data-history-section="year-graph"]').innerText, bars: document.querySelectorAll('.yr-bar').length,
        details: Boolean(document.querySelector('details.history-full-detail')), back: Boolean(document.querySelector('[data-history-overview]')), mode: document.getElementById('history-detail-pane').getAttribute('data-history-mode') }));
    };
    const ty = thinYears.includes(6) ? 6 : 0;
    const thinView = await pick(ty);
    gate('R10-a', 'Thinning year: paired bars, Work Year Y vs Observed Year Y+1, detail kept', thinView.mode === 'year' && thinView.bars >= 9 && /Work Executed in Year/.test(thinView.text) && /Observed Year/.test(thinView.text) && thinView.details && thinView.back,
      'bars ' + thinView.bars + '; ' + thinView.text.replace(/\s+/g, ' ').slice(0, 220));
    await shot(page, 'history-year-thinning');
    const quiet = await pick(10);
    gate('R10-b', 'Quiet year says no Fell work was executed', /No Fell work was executed in Year 10/.test(quiet.text) && quiet.bars >= 6, 'bars ' + quiet.bars);
    const last = await pick(16);
    gate('R10-c', 'Latest year states the observed year has not happened yet', /Observed Year 17 has not happened yet/.test(last.text), '');
    await page.click('[data-history-overview]');
    const back = await page.evaluate(() => document.getElementById('history-detail-pane').getAttribute('data-history-mode'));
    gate('R10-d', 'Overview is one action away', back === 'overview', back);
    const after = JSON.stringify([(await view(page)).source, (await view(page)).planStateRevision]);
    gate('R8-c', 'History never mutates the session', before === after, '');
    // Repair 1 (F-003): a genuine out-of-order race. A fresh page has no cached series, so opening History sends request A
    // (Year 16), which the route holds for 3 s. Meanwhile the year really advances and the page re-reads, sending request B
    // (Year 17), which is not held. B resolves first; A resolves last. The stale A must be discarded.
    await page.click('#history-close');
    await page.goto(url);
    await waitReady(page, 'fresh page for the stale race');
    const raceLog = [];
    let raceIndex = 0;
    await page.route('**/api/multi/history/timeline', async (route) => {
      const i = ++raceIndex;
      const body = JSON.parse(route.request().postData() || '{}');
      const year = body.fence && body.fence.source ? body.fence.source.ecologicalYear : null;
      raceLog.push({ i, year, phase: 'sent', t: Date.now() });
      // The server answers at once (a genuine HTTP 200 for the fence of that moment); only the delivery of A is held back.
      const response = await route.fetch();
      const json = await response.json();
      if (i === 1) await sleep(3000);
      raceLog.push({ i, year, phase: 'resolved', status: response.status(), endYear: json.endYear, t: Date.now() });
      await route.fulfill({ response, json });
    });
    await page.click('#history-open');
    await page.waitForFunction(() => true);
    for (let i = 0; i < 40 && raceLog.length === 0; i++) await sleep(50);
    const vRace = await view(page);
    await api(page, 'api/multi/year/advance', { fence: fenceOf(vRace), consentToCancelWork: true });
    await storeEval(page, 'await st.hooks.reread(false); return true;');
    await page.waitForFunction(() => { const h = document.querySelector('#history-detail-pane .history-card-head h3'); return h && /Year 17/.test(h.textContent); }, null, { timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 100 && raceLog.filter((r) => r.phase === 'resolved').length < 2; i++) await sleep(100);
    await sleep(600);
    const shown = await page.evaluate(() => (document.querySelector('#history-detail-pane .history-card-head h3') || {}).textContent);
    const stateKey = await storeEval(page, 'return { end: st.state.historyTimeline && st.state.historyTimeline.endYear, year: st.state.view.source.ecologicalYear };');
    await page.unroute('**/api/multi/history/timeline');
    const resolved = raceLog.filter((r) => r.phase === 'resolved');
    const order = resolved.map((r) => r.i);
    const stale = resolved.find((r) => r.i === 1);
    gate('R8-d', 'Genuine out-of-order race: older timeline response resolves last and is discarded',
      raceIndex >= 2 && resolved.length >= 2 && order[0] !== 1 && order[order.length - 1] === 1 && stale && stale.status === 200 && stale.endYear === 16 &&
      /Year 0 to Year 17/.test(shown || '') && stateKey.end === 17 && stateKey.year === 17,
      'requests ' + raceIndex + ', resolve order ' + JSON.stringify(order) + ', stale response HTTP ' + (stale && stale.status) + ' endYear ' + (stale && stale.endYear) +
      '; heading after stale arrival "' + shown + '"; state ' + JSON.stringify(stateKey));
    // Repair 1 (F-005): a failed timeline read is retried on close/reopen without any state change.
    await page.click('#history-close');
    await page.goto(url);
    await waitReady(page, 'fresh page for the timeline retry');
    const tlFail = await expectedWindow('F005-b aborted timeline', 'abort', async () => {
      await page.route('**/api/multi/history/timeline', (route) => route.abort());
      await page.click('#history-open');
      await page.waitForFunction(() => /Charts unavailable/.test(document.getElementById('history-detail-pane').textContent), null, { timeout: 8000 }).catch(() => {});
      const text = await page.evaluate(() => document.getElementById('history-detail-pane').textContent.slice(0, 80));
      await page.click('#history-close');
      await page.unroute('**/api/multi/history/timeline');
      return text;
    });
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelectorAll('#history-detail-pane .tl-chart').length >= 5, null, { timeout: 15000 }).catch(() => {});
    const tlRetry = await page.evaluate(() => document.querySelectorAll('#history-detail-pane .tl-chart').length);
    const abortedTimeline = summary.network.filter((n) => n.window === 'F005-b aborted timeline').length;
    gate('F005-b', 'Failed timeline read retries on close/reopen (once, no retry storm)', /Charts unavailable/.test(tlFail) && tlRetry >= 5 && abortedTimeline <= 2,
      'after abort "' + tlFail.replace(/\s+/g, ' ') + '"; aborted requests ' + abortedTimeline + '; charts after reopen ' + tlRetry);
  } finally { await context.close(); }
}

// ---------------------------------------------------------------- Tutorial preservation + Then vs. Now (R11/R12) ------------
async function phaseTutorial() {
  const { context, page } = await newPage(false);
  try {
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('intro-screen') && document.getElementById('intro-screen').open, null, { timeout: 20000 });
    // Earlier phases leave unsaved progress on this disposable server; start from a clean session so the starter woodland is
    // created without the "discard unsaved progress?" confirmation (test isolation only; the opening dialog is unaffected).
    const v0 = await view(page);
    await api(page, 'api/multi/woodland/new', { choice: 'ma-1', economyEnabled: false, fence: fenceOf(v0), confirmDiscardUnsaved: true });
    await page.reload();
    await page.waitForFunction(() => document.getElementById('intro-screen') && document.getElementById('intro-screen').open, null, { timeout: 20000 });
    const pages = [];
    await page.click('#intro-screen [data-intro-page="0"] [data-intro-next]'); // Continue on the opening title
    for (let i = 1; i <= 3; i++) {
      pages.push(await page.$eval('#intro-screen [data-intro-page="' + i + '"] .title', (n) => n.textContent).catch(() => null));
      await page.click('#intro-screen [data-intro-page="' + i + '"] ' + (i < 3 ? '[data-intro-next]' : '[data-intro-begin]'));
    }
    await page.waitForFunction(() => !document.getElementById('start-menu').hidden, null, { timeout: 10000 });
    gate('P4', 'Painted introduction (opening title + three pages) intact; Begin opens the Starting Menu', pages.every(Boolean) && pages.length === 3, pages.join('|'));
    await page.click('#start-guided');
    await waitReady(page, 'starter woodland');
    await page.waitForFunction(() => document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true', null, { timeout: 15000 });
    const dock = await page.evaluate(() => { const b = document.getElementById('tutorial-dock').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width }; });
    await page.click('#tutorial-dock-toggle');
    const collapsed = await page.evaluate(() => document.getElementById('tutorial-dock').getAttribute('data-collapsed'));
    await page.click('#tutorial-dock-toggle');
    const restored = await page.evaluate(() => document.getElementById('tutorial-dock').getAttribute('data-collapsed'));
    gate('P2', 'Floating tutorial card beside the tools rail over the map; minimise and restore', dock.x < 140 && dock.y < 200 && collapsed === 'true' && restored === 'false', JSON.stringify({ dock, collapsed, restored }));
    const gold = await page.evaluate(() => { const n = document.querySelector('[data-next-action]'); return n ? getComputedStyle(n).outlineColor : null; });
    gate('P3', 'Yellow-gold next-action highlight present', Boolean(gold) && /241, 213, 142/.test(gold), 'outline ' + gold);
    // Read steps -> crop step.
    for (let i = 0; i < 2; i++) { await page.click('#tutorial-continue').catch(() => {}); await sleep(400); }
    // Select the largest living tree in Rack 1 by a store call (presentation selection), then mark it as Crop Tree via the UI button.
    // Pick the largest living Rack 1 tree whose crown centre is really on screen (not under the floating card), then click it.
    const target = await page.evaluate(async () => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const a = st.state.view.areas[0];
      for (const t of a.trees.filter((x) => x.isLiving).sort((p, q) => q.dbhCm - p.dbhCm)) {
        const c = document.querySelector(`#crowns g[data-tree-id="${t.treeId}"] circle.crown`);
        if (!c) continue;
        const r = c.getBoundingClientRect();
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (hit && hit.closest('#map') && hit.closest(`g[data-tree-id="${t.treeId}"]`)) return { areaId: a.areaId, treeId: t.treeId, x, y };
      }
      return null;
    });
    if (!target) throw new Error('no clickable Rack 1 tree');
    await page.mouse.click(target.x, target.y);
    await page.waitForFunction(() => !document.getElementById('inspector-body').hidden, null, { timeout: 10000 }).catch(() => {});
    await sleep(800);
    const gate1 = await page.evaluate(() => ({ gated: Boolean(document.querySelector('.comp-rows.crop-gated')) || Boolean(document.querySelector('.comp-gate-note')),
      fellSelf: !document.getElementById('add-reference-wrap').hidden, crop: document.getElementById('crop-button').textContent }));
    gate('P5/P6', 'Crop-Tree competitor gate before marking; separate "Fell this tree" button', gate1.gated && gate1.fellSelf, JSON.stringify(gate1));
    await page.click('#crop-button');
    await page.waitForFunction(() => document.querySelector('.comp-rows') && !document.querySelector('.comp-rows.crop-gated'), null, { timeout: 15000 }).catch(() => {});
    await sleep(1200);
    const ring = await page.evaluate(() => { const r = document.querySelector('use.crop-ring'); return r ? r.getAttribute('stroke-opacity') : null; });
    await page.click('#inspect-close').catch(() => {});
    await sleep(500);
    const ringSoft = await page.evaluate(() => { const r = document.querySelector('use.crop-ring'); return r ? r.getAttribute('stroke-opacity') : null; });
    gate('P8', 'Crop-Tree ring 46% when not selected, emphasised when selected', ringSoft === '0.46' && ring !== '0.46', 'selected ' + ring + ', ordinary ' + ringSoft);
    const snap = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); const e = p.lessons['01-reading-releasing']; return e && e.thenSnapshot; });
    note('Then snapshot: tree ' + (snap && snap.treeId) + ', year ' + (snap && snap.then.year) + ', competition ' + JSON.stringify(snap && snap.then.competition) + ', stand ' + JSON.stringify(snap && snap.then.stand));
    // Thin around it, execute, advance 3 years (API), then read Then vs. Now in Learn.
    let v = await view(page);
    const comp = await api(page, 'api/multi/competition', { fence: fenceOf(v), areaId: target.areaId, treeId: target.treeId });
    const competitors = comp.payload && comp.payload.competition ? comp.payload.competition.topFive.map((n) => n.treeId) : [];
    for (const id of competitors.slice(0, 3)) { const r = await api(page, 'api/multi/pending/add', { fence: fenceOf(v), areaId: target.areaId, treeId: id, reason: 'release' }); v = r.payload.view || await view(page); }
    // R6: with a lesson running, the Work Plan overlay sits beside the floating card and the gold highlight lands on the real Approve.
    await page.goto(url);
    await waitReady(page, 'tutorial with pending release');
    await page.click('[data-pane-button="plan"]');
    await page.waitForFunction(() => document.body.getAttribute('data-plan-overlay') === 'open', null, { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('approve').hasAttribute('data-next-action'), null, { timeout: 10000 }).catch(() => {});
    const tut = await page.evaluate(() => {
      const dock = document.getElementById('tutorial-dock').getBoundingClientRect();
      const pane = document.getElementById('pane-plan').getBoundingClientRect();
      const hit = document.elementFromPoint(dock.x + dock.width / 2, dock.y + 12);
      return { approveHighlighted: document.getElementById('approve').hasAttribute('data-next-action'), step: (document.querySelector('#learn-step [data-tutorial-step]') || {}).getAttribute?.('data-tutorial-step'),
        cardOnTop: Boolean(hit && hit.closest('#tutorial-dock')), overlap: dock.right > pane.left, paneLeft: Math.round(pane.left), dockRight: Math.round(dock.right) };
    });
    gate('R6-c', 'Tutorial: Work Plan tab clear of the floating card; gold highlight on the real Approve', tut.approveHighlighted && tut.cardOnTop && !tut.overlap, JSON.stringify(tut));
    await shot(page, 'tutorial-plan-tab');
    await page.click('[data-pane-button="tree"]');
    v = await view(page);
    const ap = await api(page, 'api/multi/plan/approve', { fence: fenceOf(v) });
    if (ap.status === 200) { v = ap.payload.view; await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey }); }
    for (let i = 0; i < 3; i++) { v = await view(page); await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true }); }
    await page.goto(url);
    await waitReady(page, 'after 3 years');
    await page.click('#learn-open');
    await page.waitForFunction(() => document.querySelector('#learn-then-now [data-then-now="graph"]'), null, { timeout: 15000 }).catch(() => {});
    // Read the focal tree's current competition so the Now bar can be shown when a genuine Then reading exists.
    await storeEval(page, `st.state.areaId = ${JSON.stringify(target.areaId)}; return true;`);
    const tn = await page.evaluate(() => {
      const box = document.getElementById('learn-then-now');
      const val = (metric, cls) => { const n = box.querySelector(`[data-tn-metric="${metric}"] [data-tn-value="${cls}"]`); return n ? n.textContent : null; };
      return { graph: Boolean(box.querySelector('[data-then-now="graph"]')), table: Boolean(box.querySelector('[data-then-now="table"]')),
        dbhThen: val('dbh', 'tn-then'), dbhNow: val('dbh', 'tn-now'), baThen: val('basal', 'tn-then'), baNow: val('basal', 'tn-now'),
        comp: box.querySelector('[data-tn-metric="competition"]').textContent, head: box.querySelector('.tn-head').textContent,
        labels: [...box.querySelectorAll('.tn-label')].map((n) => n.textContent).slice(0, 2) };
    });
    const vNow = await view(page);
    const treeNow = vNow.areas.find((a) => a.areaId === target.areaId).trees.find((t) => t.treeId === target.treeId);
    gate('R11-a', 'Then vs. Now bars for the captured focal tree and actual years', tn.graph && tn.table && snap && snap.treeId === target.treeId && tn.dbhThen === snap.then.tree.dbhCm.toFixed(1) + ' cm' && tn.dbhNow === treeNow.dbhCm.toFixed(1) + ' cm' &&
      tn.labels[0] === 'Then · Yr ' + snap.then.year && tn.labels[1] === 'Now · Yr ' + vNow.source.ecologicalYear,
      JSON.stringify(tn).slice(0, 400));
    gate('R12-a', 'Competition: two genuine readings or an honest "not recorded"', snap && (snap.then.competition ? /crowding|Select/.test(tn.comp) : /Earlier competition not recorded/.test(tn.comp)), tn.comp.slice(0, 160));
    // Select the focal Crop Tree on the map so its CURRENT competition is read, then compare in Learn (two genuine readings).
    const focalPoint = await page.evaluate((id) => { const c = document.querySelector(`#crowns g[data-tree-id="${id}"] circle.crown`); if (!c) return null;
      const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, target.treeId);
    if (focalPoint) await page.mouse.click(focalPoint.x, focalPoint.y);
    await page.waitForFunction(async (id) => { const st = await import(new URL('multi/store.js', location.href).href); return st.state.competition && st.state.competition.report && st.state.competition.report.targetTreeId === id; }, target.treeId, { timeout: 15000 }).catch(() => {});
    await page.click('#learn-open');
    await page.waitForFunction(() => document.querySelector('#learn-then-now [data-tn-metric="competition"] [data-tn-value="tn-now"]'), null, { timeout: 10000 }).catch(() => {});
    const two = await page.evaluate(async (t) => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const box = document.getElementById('learn-then-now');
      const v = (cls) => { const n = box.querySelector(`[data-tn-metric="competition"] [data-tn-value="${cls}"]`); return n ? n.textContent : null; };
      return { then: v('tn-then'), now: v('tn-now'), engineNow: st.state.competition && st.state.competition.report ? st.state.competition.report.currentTotal : null,
        hypothetical: st.state.competition && st.state.competition.report ? st.state.competition.report.hypotheticalTotal : null };
    }, target);
    gate('R12-c', 'With the focal tree read now, two genuine current-total readings are compared', snap && snap.then.competition && two.then === snap.then.competition.currentTotal.toFixed(3) && two.now === (two.engineNow !== null ? two.engineNow.toFixed(3) : 'x'),
      JSON.stringify(two));
    await shot(page, 'tutorial-then-now');
    // Older snapshot without competition (existing progress) still works and is honest.
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); const e = p.lessons['01-reading-releasing']; delete e.thenSnapshot.then.competition; delete e.thenSnapshot.then.stand; localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify(p)); });
    await page.goto(url);
    await waitReady(page, 'legacy snapshot');
    await page.click('#learn-open');
    await page.waitForFunction(() => document.querySelector('#learn-then-now [data-tn-metric="competition"]'), null, { timeout: 15000 }).catch(() => {});
    const legacy = await page.evaluate(() => { const n = document.querySelector('#learn-then-now [data-tn-metric="competition"]'); return n ? n.textContent : null; });
    const legacyStored = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); return p.schemaVersion; });
    gate('R12-b', 'Snapshot without a competition baseline shows "Earlier competition not recorded"', /Earlier competition not recorded/.test(legacy || '') && legacyStored === 1, legacy);
  } finally { await context.close(); }
}

// ---------------------------------------------------------------- Deadwood icons (R13–R15) -----------------------------------
async function phaseDeadwood() {
  const { context, page } = await newPage(true);
  try {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await newWoodland(page, { choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1', economyEnabled: true, standingDeadwood: true, stormModel: 1 });
    // Fell three trees in the focused rack with one left as deadwood (stumps + a felled log), then advance to Year 20 (snags + windthrow).
    let v = await view(page);
    const area = v.areas[0];
    const fellIds = area.trees.filter((t) => t.isLiving).sort((a, b) => b.dbhCm - a.dbhCm).slice(0, 3).map((t) => t.treeId);
    for (const id of fellIds) { const r = await api(page, 'api/multi/pending/add', { fence: fenceOf(v), areaId: area.areaId, treeId: id, reason: 'deadwood check' }); v = r.payload.view || await view(page); }
    await api(page, 'api/multi/economy/disposition', { fence: fenceOf(v), areaId: area.areaId, treeId: fellIds[0], disposition: 'LeaveAsDeadwood' });
    v = await view(page);
    const ap = await api(page, 'api/multi/plan/approve', { fence: fenceOf(v) });
    if (ap.status === 200) { v = ap.payload.view; await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey }); }
    v = await view(page);
    while (v.source.ecologicalYear < 20) { const adv = await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true }); v = adv.payload.view; }
    await page.goto(url);
    await waitReady(page, 'deadwood Year 20');
    await sleep(2500); // async art loads (crowns, icons, the old deadwood picture) settle
    const d = await page.evaluate(() => {
      const snagUses = [...document.querySelectorAll('#crowns use.snag-branches')];
      const stems = [...document.querySelectorAll('#crowns use.snag-stem')];
      const stumps = [...document.querySelectorAll('#crowns path.dw-stump-cut')];
      const logs = [...document.querySelectorAll('#deadwood g.log')];
      const sym = document.getElementById('ccf-standing-dead');
      const snagSmaller = snagUses.every((u) => Number(u.getAttribute('data-snag-reach-m')) < Number(u.getAttribute('data-crown-radius-m')) || Number(u.getAttribute('data-crown-radius-m')) < 0.5);
      const deadGroups = [...document.querySelectorAll('#crowns g.s-NaturalDead')];
      const deadShadows = deadGroups.filter((g) => g.querySelector('circle[fill="url(#canopy-shadow)"]')).length;
      const crossMarks = document.querySelectorAll('.stump-x').length;
      const logDims = logs.slice(0, 5).map((g) => ({ d: g.getAttribute('data-stem-diameter-m'), l: g.getAttribute('data-length-m'), src: g.getAttribute('data-length-source'), bearing: g.getAttribute('data-wind-bearing') }));
      const ids = logs.map((g) => g.getAttribute('data-deadwood-id'));
      return { snags: snagUses.length, stems: stems.length, stumps: stumps.length, logs: logs.length, symbolHasImage: Boolean(sym.querySelector('image, use[href="#ccf-deadwood"]')), artSource: sym.getAttribute('data-art-source'),
        snagSmaller, deadShadows, crossMarks, logDims, dupLogs: ids.length - new Set(ids).size,
        stumpD: stumps.slice(0, 3).map((s) => s.getAttribute('data-stem-diameter-m')), stemD: stems.slice(0, 3).map((s) => s.getAttribute('data-stem-diameter-m')),
        reach: snagUses.slice(0, 3).map((s) => [s.getAttribute('data-snag-reach-m'), s.getAttribute('data-crown-radius-m')]),
        windLogs: logs.filter((g) => g.hasAttribute('data-wind-bearing')).length, decayStaged: logs.filter((g) => /dw-stage-/.test(g.getAttribute('class'))).length,
        dimsUnavailable: document.querySelectorAll('[data-stem-dims="unavailable"]').length,
        ringOpacity: [...document.querySelectorAll('use.crop-ring')].map((r) => r.getAttribute('stroke-opacity')) };
    });
    const st4 = await storeEval(page, `const s = st.state.stage4; const a = s.areas.find((x) => x.areaId === st.state.areaId); const tr = st.state.view.areas.find((x) => x.areaId === st.state.areaId).trees;
      const byId = new Map(tr.map((t) => [t.treeId, t]));
      const felled = st.state.scenes[st.state.areaId].filter((i) => i.status === 'Felled').map((i) => [i.treeId, byId.get(i.treeId).dbhCm]);
      const dead = a.canopy.fallenDeadwood.map((r) => r.life ? r.life.posture + ':' + r.life.stage : 'none');
      return { felled, standing: dead.filter((x) => x.startsWith('Standing')).length, fallen: dead.filter((x) => x.startsWith('Fallen')).length, broken: dead.filter((x) => x.endsWith('CompleteBreakdown')).length };`);
    note('engine deadwood in focused rack: ' + JSON.stringify(st4));
    gate('R13-a', 'Option E snag stays vector after async art load (no deadwood picture substitution)', !d.symbolHasImage && d.artSource === null && d.snags > 0, 'snags ' + d.snags + ', image in symbol ' + d.symbolHasImage);
    // Repair 1 (F-004): the snag silhouette is measurably irregular (no near-equal angular spacing or limb lengths).
    const limbs = await page.evaluate(() => [...document.querySelectorAll('#ccf-standing-dead path.snag-limb')].map((p) => {
      const nums = p.getAttribute('d').match(/-?\d+(\.\d+)?/g).map(Number); const x = nums[nums.length - 2], y = nums[nums.length - 1];
      return { angle: Math.atan2(y, x) * 180 / Math.PI, length: Math.hypot(x, y) }; }));
    const stubs = await page.evaluate(() => document.querySelectorAll('#ccf-standing-dead path.snag-stub').length);
    const angles = limbs.map((l) => l.angle).sort((a, b) => a - b);
    const gaps = angles.map((a, i) => (i === angles.length - 1 ? angles[0] + 360 - a : angles[i + 1] - a));
    const lens = limbs.map((l) => l.length);
    const irregular = limbs.length >= 3 && limbs.length <= 6 && stubs >= 2 && Math.max(...gaps) - Math.min(...gaps) >= 25 &&
      Math.max(...lens) / Math.min(...lens) >= 1.8 && Math.max(...lens) <= 100;
    gate('F004', 'Snag branches irregular: unequal gaps (spread ≥ 25°) and lengths (max/min ≥ 1.8), broken stubs, compact', irregular,
      'limbs ' + limbs.length + ', gaps ' + JSON.stringify(gaps.map((g) => Math.round(g))) + ', lengths ' + JSON.stringify(lens.map((l) => Math.round(l))) + ', stubs ' + stubs);
    // Repair 1 (F-006): the unused deadwood picture is no longer fetched and no legacy #ccf-log reference remains.
    const legacy = await page.evaluate(() => ({ ccfLog: Boolean(document.getElementById('ccf-log')) || document.querySelectorAll('use[href="#ccf-log"]').length,
      deadwoodSymbol: Boolean(document.getElementById('ccf-deadwood')) }));
    const pngFetches = summary.requests.filter((u) => /icons\/deadwood\.png/.test(u)).length;
    gate('F006', 'No icons/deadwood.png fetch and no #ccf-log reference', pngFetches === 0 && !legacy.ccfLog && !legacy.deadwoodSymbol, 'deadwood.png requests ' + pngFetches + ', ' + JSON.stringify(legacy));
    gate('R14-a', 'Snag footprint smaller than the former crown, no snag shadow, no stump cross', d.snagSmaller && d.deadShadows === 0 && d.crossMarks === 0, 'reach/crown ' + JSON.stringify(d.reach) + ', shadows ' + d.deadShadows + ', crosses ' + d.crossMarks);
    const stumpOk = st4.felled.length > 0 && d.stumps >= st4.felled.length && d.stumpD.length > 0;
    const sample = st4.felled.length ? (st4.felled[0][1] / 100).toFixed(3) : null;
    gate('R14-b', 'Stump width = recorded stem diameter (dbhCm/100)', stumpOk && d.stumpD.includes(sample), 'stumps ' + d.stumps + ', first felled dbh→m ' + sample + ', drawn ' + JSON.stringify(d.stumpD));
    gate('R14-c', 'Fallen stems use recorded diameter and the disclosed height proxy; wind direction kept; no duplicates', d.logs > 0 && d.logDims.every((x) => x.d && x.l && x.src === 'height-proxy') && d.dupLogs === 0 && d.windLogs > 0,
      'logs ' + d.logs + ', wind-rotated ' + d.windLogs + ', decay-staged ' + d.decayStaged + ', sample ' + JSON.stringify(d.logDims.slice(0, 2)));
    // Exact set comparison over every rack drawn on the map: drawn snag tree IDs = active Standing records, drawn log IDs =
    // active Fallen records (CompleteBreakdown excluded), each exactly once.
    const ghost = await page.evaluate(async () => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const drawnAreas = new Set([...document.querySelectorAll('#crowns g[data-tree-id]')].map((g) => g.getAttribute('data-area-id') || st.state.areaId));
      const standing = new Set(); const fallen = new Set(); let broken = 0;
      for (const a of st.state.stage4.areas) {
        if (!drawnAreas.has(a.areaId)) continue;
        for (const r of a.canopy.fallenDeadwood) {
          if (!r.life) continue;
          if (r.life.stage === 'CompleteBreakdown') { broken++; continue; }
          if (r.life.posture === 'Standing') standing.add(r.treeId);
          if (r.life.posture === 'Fallen') fallen.add(r.deadwoodId);
        }
      }
      const snagIds = [...document.querySelectorAll('#crowns use.snag-branches')].map((u) => u.closest('g[data-tree-id]').getAttribute('data-tree-id'));
      const logIds = [...document.querySelectorAll('#deadwood g.log')].map((g) => g.getAttribute('data-deadwood-id'));
      const same = (arr, set) => arr.length === set.size && new Set(arr).size === arr.length && arr.every((x) => set.has(x));
      return { racks: drawnAreas.size, standing: standing.size, fallen: fallen.size, broken, snags: snagIds.length, logs: logIds.length, snagsMatch: same(snagIds, standing), logsMatch: same(logIds, fallen) };
    });
    gate('R14-d', 'Snags/logs drawn exactly once per active record; fully decayed records draw nothing', ghost.snagsMatch && ghost.logsMatch && d.dimsUnavailable === 0,
      JSON.stringify(ghost) + ', unavailable dims ' + d.dimsUnavailable);
    await shot(page, 'deadwood-map-fit');
    // Zoom: world geometry scales with the map (screen length of a log grows), and zoom controls work.
    const measure = () => page.evaluate(() => { const g = document.querySelector('#deadwood g.log path.dw-log-stem'); const s = document.querySelector('#crowns use.snag-stem');
      return { log: g ? Math.max(g.getBoundingClientRect().width, g.getBoundingClientRect().height) : null, stem: s ? s.getBoundingClientRect().width : null }; });
    const m0 = await measure();
    for (let i = 0; i < 3; i++) { await page.click('#zoom-in'); await sleep(250); }
    const m1 = await measure();
    gate('R14-e', 'Deadwood scales with zoom (zoom controls work)', m0.log && m1.log > m0.log * 1.5 && m1.stem > m0.stem * 1.5, 'log px ' + (m0.log || 0).toFixed(1) + ' → ' + (m1.log || 0).toFixed(1) + ', stem px ' + (m0.stem || 0).toFixed(1) + ' → ' + (m1.stem || 0).toFixed(1));
    // Zoomed inspection screenshot centred on a snag.
    await page.evaluate(() => { const s = document.querySelector('#crowns use.snag-stem'); if (s) s.scrollIntoView(); });
    await shot(page, 'deadwood-map-zoomed');
    // Repair 1 (F-004 evidence): maximum zoom, then a 260 × 260 px crop centred on an on-screen snag.
    for (let i = 0; i < 6; i++) { await page.click('#zoom-in').catch(() => {}); await sleep(200); }
    const snagBox = await page.evaluate(() => {
      for (const s of document.querySelectorAll('#crowns use.snag-branches')) {
        const r = s.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        if (cx > 150 && cy > 200 && cx < innerWidth - 450 && cy < innerHeight - 200) return { cx, cy, w: r.width };
      }
      return null;
    });
    if (snagBox) {
      const file = join(out, tag + '-deadwood-snag-detail.png');
      await page.screenshot({ path: file, clip: { x: Math.max(0, snagBox.cx - 130), y: Math.max(0, snagBox.cy - 130), width: 260, height: 260 } });
      summary.screenshots.push(file);
      note('snag detail crop: branch footprint ' + snagBox.w.toFixed(0) + ' px wide at maximum zoom');
    } else note('snag detail crop: no snag fully on screen at maximum zoom');
    // Habitat lens still works.
    await page.click('[data-lens-btn="habitat"]');
    await sleep(500);
    const habitat = await page.evaluate(() => ({ lens: document.getElementById('workspace').getAttribute('data-lens'), snags: document.querySelectorAll('#crowns use.snag-branches').length, logs: document.querySelectorAll('#deadwood g.log').length }));
    gate('R14-f', 'Habitat lens keeps deadwood symbols', habitat.lens === 'habitat' && habitat.snags > 0 && habitat.logs > 0, JSON.stringify(habitat));
    await shot(page, 'deadwood-habitat-lens');
    await page.click('#zoom-fit');
    await page.click('[data-lens-btn="woodland"]');
    // Single-rack focus and legend.
    await page.keyboard.press('m');
    await sleep(1500);
    const single = await page.evaluate(() => ({ snags: document.querySelectorAll('#crowns use.snag-branches').length, stumps: document.querySelectorAll('#crowns path.dw-stump-cut').length, mode: document.getElementById('lane-mode-toggle').getAttribute('aria-pressed') }));
    gate('R15-a', 'Single-rack and multi-rack maps both draw the new symbols', single.snags > 0 && d.snags > 0, 'multi-rack snags ' + d.snags + ', single-rack ' + JSON.stringify(single));
    await page.keyboard.press('m');
    await sleep(1200);
    await page.click('#legend-toggle');
    await sleep(400);
    const legend = await page.evaluate(() => ({ snag: Boolean(document.querySelector('#legend use.snag-branches')), stump: Boolean(document.querySelector('#legend path.dw-stump-cut')), log: Boolean(document.querySelector('#legend path.dw-log-stem')) }));
    gate('R15-b', 'Legend shows the new snag, stump and fallen-stem samples', legend.snag && legend.stump && legend.log, JSON.stringify(legend));
    await shot(page, 'deadwood-legend');
  } finally { await context.close(); }
}

const PHASES = { plan: phasePlan, history: phaseHistory, tutorial: phaseTutorial, deadwood: phaseDeadwood };
for (const p of phases) {
  try { await PHASES[p](); } catch (error) { gate(p + '-FATAL', 'phase ' + p + ' completed', false, String(error && error.stack || error).split('\n').slice(0, 3).join(' | ')); }
}
await browser.close();
// Repair 1 (F-003): nothing is filtered away. Entries are classified; only unexpected ones fail the gate.
const expectedConsole = summary.console.filter((c) => c.window);
const unexpectedConsole = summary.console.filter((c) => !c.window);
const expectedNet = summary.network.filter((n) => n.window);
const unexpectedNet = summary.network.filter((n) => !n.window);
const kindOf = (name) => (expectWindows.find((w) => w.name === name) || {}).kind;
const exp409 = expectedConsole.filter((c) => kindOf(c.window) === '409').length;
const expAbort = expectedConsole.filter((c) => kindOf(c.window) === 'abort').length;
summary.consoleClassification = { total: summary.console.length, expected409: exp409, expectedTestAbort: expAbort, unexpected: unexpectedConsole.length };
gate('CONSOLE', 'No unexpected console/page errors (deliberate stale/foreign-fence 409s and test aborts reported separately)', unexpectedConsole.length === 0,
  'total ' + summary.console.length + ' · EXPECTED 409 ' + exp409 + ' · EXPECTED test-abort ' + expAbort + ' ' + JSON.stringify(expectedConsole.map((c) => c.window + ': ' + c.text)) +
  ' · UNEXPECTED ' + unexpectedConsole.length + ' ' + JSON.stringify(unexpectedConsole.map((c) => c.text).slice(0, 5)));
gate('NETWORK', 'No unexpected failed requests or HTTP errors (deliberate 409s / test aborts reported separately)', unexpectedNet.length === 0,
  'total ' + summary.network.length + ' · EXPECTED ' + expectedNet.length + ' ' + JSON.stringify(expectedNet.map((n) => n.window + ': ' + (n.status || n.failure))) +
  ' · UNEXPECTED ' + unexpectedNet.length + ' ' + JSON.stringify(unexpectedNet.slice(0, 5)));
summary.finishedUtc = new Date().toISOString();
summary.failures = failures;
summary.overall = failures === 0 ? 'PASS' : 'FAIL';
writeFileSync(join(out, 'summary-' + tag + '.json'), JSON.stringify(summary, null, 2));
process.stdout.write('OVERALL ' + tag + ' ' + summary.overall + ' (' + failures + ' failed)\n', () => process.exit(failures === 0 ? 0 : 1));
