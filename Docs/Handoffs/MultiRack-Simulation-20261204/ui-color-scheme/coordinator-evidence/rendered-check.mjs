// Coordinator-side rendered check for the UI colour theme selector.
// Serves a static fixture of multi.html + multi.css + multi/store.js (no server app needed; layout and theme
// bootstrap are the changed surface) and measures the status pill at 1280x720 and 1920x1080 over CDP.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const SRC = '/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIColorScheme-20261204/Tools/MultiRackSitkaP1Lab/src/Ui/multi';
const FIX = '/tmp/uicheck';
const PROFILE = '/tmp/uicheck-profile';
const CHROME = '/home/jer/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const PORT = Number(process.env.FIX_PORT || 8124);
const CDP_PORT = Number(process.env.CDP_PORT || 9223);

rmSync(FIX, { recursive: true, force: true });
rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(FIX + '/multi', { recursive: true });
copyFileSync(SRC + '/multi.html', FIX + '/multi.html');
copyFileSync(SRC + '/multi.css', FIX + '/multi.css');
copyFileSync(SRC + '/store.js', FIX + '/multi/store.js');
writeFileSync(FIX + '/multi/main.js', "import './store.js';\n");

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', FIX], { stdio: 'ignore' });
const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--remote-debugging-port=' + CDP_PORT, '--user-data-dir=' + PROFILE, '--no-first-run', '--hide-scrollbars',
  'http://127.0.0.1:' + PORT + '/multi.html'], { stdio: 'ignore' });

const wait = async (fn, timeoutMs = 20000) => {
  const start = Date.now();
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    if (Date.now() - start > timeoutMs) throw new Error('timeout');
    await delay(200);
  }
};

const list = await wait(async () => {
  const r = await fetch('http://127.0.0.1:' + CDP_PORT + '/json/list');
  const j = await r.json();
  const page = j.find((t) => t.type === 'page' && t.url.includes('multi.html'));
  return page ? page : null;
});

const ws = new WebSocket(list.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const myId = ++id;
  pending.set(myId, (m) => (m.error ? rej(new Error(method + ': ' + JSON.stringify(m.error))) : res(m.result)));
  ws.send(JSON.stringify({ id: myId, method, params }));
});

await send('Page.enable');
await send('Runtime.enable');
await delay(1200); // let store.js bootstrap run and layout settle
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};

// The real page hides the header chrome while no woodland exists (main.js toggles data-blank-start). Measure the
// ready-state layout the player actually sees once a woodland is loaded.
await evaluate(`(() => { const ws = document.querySelector('#workspace'); if (ws) ws.removeAttribute('data-blank-start'); })()`);
await delay(300);

const measure = `(() => {
  const sel = document.querySelector('#theme-select');
  const pill = document.querySelector('.ov-status');
  const panel = document.querySelector('.map-panel');
  const r = (el) => { const b = el.getBoundingClientRect(); return { left: +b.left.toFixed(1), right: +b.right.toFixed(1), top: +b.top.toFixed(1), bottom: +b.bottom.toFixed(1), width: +b.width.toFixed(1), height: +b.height.toFixed(1) }; };
  return {
    theme: document.documentElement.dataset.theme || null,
    stored: localStorage.getItem('ccf-theme'),
    innerWidth, innerHeight,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    panelBg: getComputedStyle(document.body).color,
    select: sel ? { ...r(sel), value: sel.value } : null,
    pill: pill ? r(pill) : null,
    pillBg: pill ? getComputedStyle(pill).backgroundColor : null,
    mapPanel: panel ? r(panel) : null,
    pillInsideMap: pill && panel ? (pill.getBoundingClientRect().left >= panel.getBoundingClientRect().left - 0.5 && pill.getBoundingClientRect().right <= panel.getBoundingClientRect().right + 0.5) : null,
    selectBg: sel ? getComputedStyle(sel).backgroundColor : null,
    selectColor: sel ? getComputedStyle(sel).color : null,
    overflowsRight: pill ? pill.getBoundingClientRect().right > innerWidth : null,
    anyHorizontalOverflow: document.documentElement.scrollWidth > innerWidth,
  };
})()`;

const results = {};
for (const vp of [{ w: 1280, h: 720 }, { w: 1920, h: 1080 }]) {
  await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: false });
  await delay(300);
  const key = vp.w + 'x' + vp.h;
  const graphite = await evaluate(measure);
  await evaluate(`(() => { const s = document.querySelector('#theme-select'); s.value = 'spruce-forest'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await delay(250);
  const spruce = await evaluate(measure);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/tmp/uicheck-' + key + '-spruce.png', Buffer.from(shot.data, 'base64'));
  await evaluate(`(() => { const s = document.querySelector('#theme-select'); s.value = 'dark-graphite'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await delay(250);
  results[key] = { graphite, spruce };
}

// reload persistence: set spruce, reload, expect spruce before interaction
await evaluate(`(() => { const s = document.querySelector('#theme-select'); s.value = 'spruce-forest'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await delay(200);
await send('Page.reload', { ignoreCache: true });
await delay(1500);
results.reload = await evaluate(measure);

console.log(JSON.stringify(results, null, 2));
writeFileSync('/tmp/uicheck-result.json', JSON.stringify(results, null, 2));

ws.close();
chrome.kill('SIGKILL');
server.kill('SIGKILL');
spawnSync('sleep', ['0.3']);
process.exit(0);
