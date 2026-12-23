#!/usr/bin/env node
// Silviculture Calibration Workbench in headless Chromium (2026-12-23).
//
// Real parts: a fresh sitkap1-ui server per screen size (tests/shared/chromium-boot.mjs withFreshServer) in test mode
// (the mock chat provider; no key, no CLI, no network model), a temp casebook folder, and the /calibration page driven
// over the DevTools protocol with real mouse clicks (Shift+Click included), wheel, drag and typed text. Every number the
// page shows comes from the server; this driver checks the page shows it, fits, and logs no console/CSP/404/5xx error.
//
// Usage (after `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`):
//   TMPDIR=<short dir> node tests/calibration-ui/drive-calibration.mjs [--out <dir>] [--shots <dir>] [--sizes 1920x1080,1280x720]
// --shots receives only the three hand-off screenshots; --out receives every step screenshot.
'use strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, noOverflowExpr, withFreshServer } from '../shared/chromium-boot.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const OUT = opt('out', join(tmpdir(), 'ccf-calibration-verify'));
const SHOTS = opt('shots', '');
const SIZES = opt('sizes', '1920x1080,1280x720').split(',').map((s) => s.split('x').map(Number));
const PROTECTED_PORTS = ['34567', '33767', '43649', '46593'];
mkdirSync(OUT, { recursive: true });
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passes = 0;
const failures = [];
let label = '';
function check(ok, title, detail) {
  if (ok) { passes++; console.log(`PASS [${label}] ${title}`); }
  else { failures.push(`[${label}] ${title}`); console.log(`FAIL [${label}] ${title}${detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 600)}`); }
  return Boolean(ok);
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = []; }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', () => reject(new Error('websocket failed')), { once: true }); });
    const cdp = new Cdp(ws);
    ws.addEventListener('message', (event) => {
      const m = JSON.parse(event.data);
      if (m.id && cdp.pending.has(m.id)) {
        const { resolve, reject } = cdp.pending.get(m.id);
        cdp.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      } else if (m.method) for (const l of cdp.listeners) l(m);
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  on(fn) { this.listeners.push(fn); }
  close() { try { this.ws.close(); } catch { /* closed */ } }
}

async function freePort() {
  const net = await import('node:net');
  for (;;) {
    const port = await new Promise((resolve) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
    if (!PROTECTED_PORTS.includes(String(port))) return port;
  }
}

// CHROMIUM (or CHROME / EDGE) wins when set; otherwise the shared default, else the usual Linux install paths, so the driver
// runs without a hand-set variable on machines where Chromium is installed as chromium-browser.
function chromiumExecutable() {
  const preferred = defaultChromiumExecutable();
  if (process.env.CHROMIUM || process.env.CHROME || process.env.EDGE || existsSync(preferred)) return preferred;
  return ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/snap/bin/chromium'].find((path) => existsSync(path)) || preferred;
}

async function launchChromium(width, height) {
  const port = await freePort();
  const profile = join(tmpdir(), 'ccf-calib-chromium-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(chromiumExecutable(), [...chromiumLaunchArgs(width, height, { noWebgl: true }), '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(100);
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ }
  }
  if (!target) { child.kill('SIGKILL'); throw new Error('Chromium exposed no page target'); }
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  const stop = async () => {
    cdp.close();
    child.kill('SIGTERM');
    await new Promise((r) => { const t = setTimeout(() => { child.kill('SIGKILL'); r(); }, 5000); child.once('exit', () => { clearTimeout(t); r(); }); });
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Chromium's last writes */ }
  };
  return { cdp, stop };
}

// Every control that must be fully on screen and not clipped at this size.
const MUST_FIT = ['#stand-select', '#mode-crop', '#mode-habitat', '#mode-extend', '#reset-stand', '#save-casebook', '#map',
  '#zoom-in', '#zoom-out', '#zoom-fit', '[data-mark="crop"]', '[data-mark="habitat"]', '[data-mark="fell"]', '[data-mark="clear"]',
  '#compare-with', '[data-tag="should-be-crop"]', '[data-tag="should-not-be-crop"]', '[data-tag="should-be-habitat"]', '#tag-note',
  '#map-key', '.inspector-tabs', '#chat-model', '#chat-badge', '#live-context', '#chat-input', '#chat-send', '#copy-bundle', '#clear-chat'];

async function runSize(width, height) {
  label = `${width}x${height}`;
  const casebook = await mkdtemp(join(tmpdir(), 'ccf-calib-cb-'));
  const emptyBin = await mkdtemp(join(tmpdir(), 'ccf-calib-bin-'));
  try {
    await withFreshServer(async ({ baseUrl }) => {
      const { cdp, stop } = await launchChromium(width, height);
      const errors = [];
      try {
        await cdp.send('Runtime.enable');
        await cdp.send('Log.enable');
        await cdp.send('Page.enable');
        await cdp.send('Network.enable');
        cdp.on((m) => {
          if (m.method === 'Runtime.exceptionThrown') errors.push('exception ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
          if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
            errors.push('console ' + m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
          }
          if (m.method === 'Log.entryAdded' && (m.params.entry.level === 'error' || /Content Security Policy/i.test(m.params.entry.text))) {
            errors.push('log ' + m.params.entry.source + ' ' + m.params.entry.text);
          }
          if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) {
            errors.push('http ' + m.params.response.status + ' ' + m.params.response.url.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
          }
          if (m.method === 'Network.loadingFailed' && !m.params.canceled) errors.push('network failed ' + m.params.errorText);
        });
        const evaluate = async (expression) => {
          const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
          if (r.exceptionDetails) throw new Error('page error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
          return r.result.value;
        };
        const waitFor = async (expression, what, timeoutMs = 20000) => {
          const deadline = Date.now() + timeoutMs;
          while (Date.now() < deadline) {
            if (await evaluate(expression).catch(() => false)) return true;
            await sleep(100);
          }
          check(false, 'waited for ' + what, errors.slice(0, 5));
          throw new Error('stopped at: ' + what); // later steps depend on this one
        };
        const mouse = async (x, y, modifiers = 0) => {
          const base = { x, y, button: 'left', clickCount: 1, pointerType: 'mouse', modifiers };
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse', modifiers });
          await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...base, buttons: 1 });
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...base, buttons: 0 });
        };
        const click = async (selector) => {
          const box = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
            const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
          if (!box) { check(false, 'clickable ' + selector); return false; }
          await mouse(box.x, box.y);
          return true;
        };
        // A point inside the tree's crown where that crown is the topmost element (crowns may overlap).
        const treePoint = (treeId) => evaluate(`(() => {
          const c = document.querySelector('circle.crown[data-tree="${treeId}"]'); if (!c) return null;
          const r = c.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
          for (let k = 0; k <= 4; k++) for (let a = 0; a < 8; a++) {
            const x = cx + Math.cos(a * Math.PI / 4) * r.width * 0.1 * k, y = cy + Math.sin(a * Math.PI / 4) * r.height * 0.1 * k;
            if (document.elementFromPoint(x, y) === c) return { x, y };
          }
          return null; })()`);
        const clickTree = async (treeId, modifiers = 0) => {
          const p = await treePoint(treeId);
          if (!p) { check(false, 'tree ' + treeId + ' is clickable on the map'); return false; }
          await mouse(p.x, p.y, modifiers);
          return true;
        };
        const type = async (selector, text) => {
          await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.focus(); e.value = ''; })()`);
          await cdp.send('Input.insertText', { text });
        };
        const text = (selector) => evaluate(`(document.querySelector(${JSON.stringify(selector)}) || {}).textContent || ''`);
        const shot = async (name, keep) => {
          const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
          const bytes = Buffer.from(r.data, 'base64');
          await writeFile(join(OUT, `${label}-${name}.png`), bytes);
          if (keep && SHOTS) await writeFile(join(SHOTS, `${label}-${name}.png`), bytes);
        };
        const fits = async (what) => {
          const overflow = await evaluate(noOverflowExpr(width));
          const clipped = await evaluate(`(() => {
            const bad = [];
            for (const sel of ${JSON.stringify(MUST_FIT)}) {
              const e = document.querySelector(sel);
              if (!e) { bad.push(sel + ' missing'); continue; }
              const r = e.getBoundingClientRect();
              if (r.width < 4 || r.height < 4 || r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(sel + ' off-screen');
              else if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) bad.push(sel + ' text clipped');
            }
            if (document.documentElement.scrollHeight > innerHeight) bad.push('page scrolls vertically');
            return bad; })()`);
          check(overflow.ok && clipped.length === 0, 'fits with nothing cut off: ' + what, { overflow, clipped });
        };

        await cdp.send('Page.navigate', { url: baseUrl + 'calibration' });
        await waitFor(`document.body.getAttribute('data-ready') === 'true'`, 'page ready');
        const stand = await evaluate(`document.getElementById('stand-select').selectedOptions[0].textContent`);
        check(stand === 'Scenario 1 — Two-Rack Sitka Plantation (246 living stems)', 'stand selector shows the Scenario 1 stand', stand);
        const counts = await evaluate(`({ crowns: document.querySelectorAll('circle.crown').length, racks: document.querySelectorAll('.rack-shape').length,
          strips: document.querySelectorAll('.strip-shape').length, crop: document.querySelectorAll('#map .ring-crop-cand').length,
          habitat: document.querySelectorAll('#map .ring-habitat-cand').length, key: document.querySelectorAll('#map-key .key-item').length })`);
        check(counts.crowns === 246 && counts.racks === 2 && counts.strips >= 1 && counts.crop === 56 && counts.habitat === 0 && counts.key === 6,
          'map: 246 crowns, 2 racks, the extraction rack, 56 Crop candidate rings, a six-entry key', counts);
        const keyText = await text('#map-key');
        check(['Retained Crop', 'Retained Habitat', 'Pending Fell', 'Crop Candidates', 'Habitat Candidates', 'Extend Proposals'].every((k) => keyText.includes(k)),
          'key names all six ring types', keyText);
        const badge = await text('#chat-badge');
        check(badge === 'MOCK' && (await evaluate(`[...document.querySelectorAll('#chat-model option:not([disabled])')].map((o) => o.value).join()`)) === 'mock|mock-echo',
          'chat: only the server allow-list is offered (test mock here)', badge);
        await fits('first load');

        // Inspect R1-78 by click.
        await clickTree('MA-A-0078');
        await waitFor(`(document.getElementById('inspect-title') || {}).textContent === 'R1-78 — Rack 1'`, 'R1-78 inspected');
        const dbhGate = await evaluate(`(() => { const g = document.querySelector('#panel-tree [data-gate="dbh"]'); return g ? g.className + ' ' + g.textContent : ''; })()`);
        check(/fail/.test(dbhGate) && /20\.1/.test(dbhGate), 'inspector: R1-78 DBH gate fails (20.1 cm)', dbhGate);
        check((await text('#crop-verdict')).length > 20, 'inspector: Crop verdict sentence shown');
        check(/selected R1-78/.test(await text('#live-text')), 'live context names R1-78');

        // Shift+Click R1-85 → compare.
        await clickTree('MA-A-0085', 8);
        await waitFor(`(document.getElementById('compare-title') || {}).textContent === 'R1-78 vs R1-85'`, 'R1-78 vs R1-85 compared');
        const cropVerdict = await text('#panel-compare [data-mode="Crop"]');
        check(/No winner \(main difference: dbh\)/.test(cropVerdict) && /2\.33 m apart/.test(await text('#panel-compare')),
          'compare: fresh R1-78 vs R1-85 — no winner, main difference dbh, 2.33 m apart', cropVerdict);
        await shot('compare', width === 1280);

        // Select R1-85 and Mark Crop → What just changed.
        await clickTree('MA-A-0085');
        await waitFor(`(document.getElementById('inspect-title') || {}).textContent === 'R1-85 — Rack 1'`, 'R1-85 inspected');
        await click('[data-mark="crop"]');
        await waitFor(`!document.getElementById('change-banner').hidden`, 'change banner');
        const banner = await text('#change-banner');
        check(/Marked R1-85 as a Crop Tree/.test(banner) && /R1-79/.test(banner) && /R1-92/.test(banner) && /R1-82/.test(banner) && !/R1-78\b/.test(banner),
          'banner: R1-85 marked; R1-79/R1-92 leave, R1-82 enters; R1-78 absent', banner);
        check((await evaluate(`document.querySelectorAll('#map .ring-crop-mark').length`)) === 1 && (await evaluate(`document.querySelectorAll('#map .ring-crop-cand').length`)) === 55,
          'map: one Retained Crop ring, 55 Crop candidate rings');
        await fits('after Mark Crop (banner open)');
        await shot('crop-mark-delta', width === 1920);

        // Compare with… R1-78 (button flow) → floor.
        await clickTree('MA-A-0078');
        await waitFor(`(document.getElementById('inspect-title') || {}).textContent === 'R1-78 — Rack 1'`, 'R1-78 re-inspected');
        await click('#compare-with');
        await waitFor(`document.getElementById('map-hint').classList.contains('picking')`, 'compare picking mode');
        await clickTree('MA-A-0085');
        await waitFor(`/deciding: floor/.test((document.querySelector('#panel-compare [data-mode="Crop"]') || {}).textContent || '')`, 'R1-85 wins on floor');
        check(/R1-85/.test(await text('#panel-compare [data-mode="Crop"]')), 'compare: after the mark R1-85 wins on the spacing floor');

        // Tag R1-78 with a note that looks like HTML: rendered as text.
        await type('#tag-note', '<img src=x onerror=alert(1)> DBH rule too strict?');
        await click('[data-tag="should-be-crop"]');
        await click('.inspector-tab[data-panel="tags"]');
        await waitFor(`/Should be Crop/.test((document.getElementById('tags-list') || {}).textContent || '')`, 'tag listed');
        check((await text('#tags-list')).includes('<img src=x onerror=alert(1)>') && (await evaluate(`document.querySelectorAll('img').length`)) === 0,
          'tags: the note is shown as literal text, no element is created from it');

        // Habitat mode.
        await click('#mode-habitat');
        check((await evaluate(`document.querySelectorAll('#map .ring-habitat-cand').length`)) === 6 && (await evaluate(`document.querySelectorAll('#map .ring-crop-cand').length`)) === 0,
          'habitat mode: 6 Habitat candidate rings, Crop candidate rings hidden');
        await click('#map-key [data-layer="cropCand"]');
        check((await evaluate(`document.querySelectorAll('#map .ring-crop-cand').length`)) === 55, 'key toggles a ring layer back on');

        // Extend mode: Pending Fell R1-84 → Ready with proposals.
        await click('#mode-extend');
        await clickTree('MA-A-0084');
        await waitFor(`(document.getElementById('toolbar-tree') || {}).textContent === 'R1-84'`, 'R1-84 selected');
        await click('[data-mark="fell"]');
        await waitFor(`/^Ready/.test((document.getElementById('extend-status') || {}).textContent || '')`, 'Extend preview Ready');
        const proposals = await evaluate(`document.querySelectorAll('#extend-proposals li').length`);
        const extendRings = await evaluate(`document.querySelectorAll('#map .ring-extend').length`);
        check(proposals > 0 && extendRings > 0 && (await evaluate(`document.querySelectorAll('#map .fell-cross').length`)) === 1,
          'extend: Ready recipe card with proposals, Extend Proposal rings and the Pending Fell cross on the map', { proposals, extendRings });

        // Zoom and pan.
        const vb0 = await evaluate(`document.getElementById('map').getAttribute('viewBox')`);
        await click('#zoom-in');
        await click('#zoom-in');
        const vb1 = await evaluate(`document.getElementById('map').getAttribute('viewBox')`);
        const frame = await evaluate(`(() => { const r = document.getElementById('map').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: frame.x, y: frame.y, deltaX: 0, deltaY: -240 });
        await sleep(50);
        const vb2 = await evaluate(`document.getElementById('map').getAttribute('viewBox')`);
        // Drag from an empty corner of the frame.
        const corner = { x: frame.x - 5, y: frame.y - 5 };
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: corner.x, y: corner.y, button: 'left', buttons: 1, clickCount: 1 });
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: corner.x + 60, y: corner.y + 30, button: 'left', buttons: 1 });
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: corner.x + 60, y: corner.y + 30, button: 'left', buttons: 0, clickCount: 1 });
        const vb3 = await evaluate(`document.getElementById('map').getAttribute('viewBox')`);
        const w = (vb) => Number(vb.split(' ')[2]);
        check(w(vb1) < w(vb0) && w(vb2) < w(vb1) && vb3.split(' ')[0] !== vb2.split(' ')[0] && w(vb3) === w(vb2),
          'map: zoom button, wheel zoom and drag pan all move the view', [vb0, vb1, vb2, vb3]);
        check(await evaluate(`document.getElementById('map').classList.contains('show-labels')`), 'map: tree labels appear when zoomed in');
        await click('#zoom-fit');
        check((await evaluate(`document.getElementById('map').getAttribute('viewBox')`)) === vb0, 'map: Fit restores the whole stand');

        // Chat through the mock.
        await type('#chat-input', 'Why did R1-85 beat R1-78?');
        await click('#chat-send');
        await waitFor(`/MOCK REPLY/.test(document.getElementById('chat-thread').textContent)`, 'mock reply');
        const thread = await text('#chat-thread');
        check(/Selected tree R1-84/.test(thread) && /Instructions mention honesty: True/.test(thread) && /\[redacted\]/.test(thread),
          'chat: the reply proves the live context (selected R1-84) and the honesty instruction arrived; secret scrubbed', thread.slice(0, 300));
        check(/selected R1-84/.test(await text('#live-text')) && /comparing R1-78 vs R1-85/.test(await text('#live-text')), 'live context indicator current');
        await fits('extend mode with a chat reply');
        await shot('extend-chat', width === 1920);

        // Copy Context Bundle (clipboard or the copy dialog), then Clear Chat.
        await cdp.send('Browser.grantPermissions', { origin: new URL(baseUrl).origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
        await click('#copy-bundle');
        await waitFor(`/[Cc]ontext bundle/.test(document.getElementById('status').textContent)`, 'bundle status');
        const status = await text('#status');
        const dialogOpen = await evaluate(`document.getElementById('bundle-dialog').open`);
        const bundleText = dialogOpen ? await evaluate(`document.getElementById('bundle-text').value`) : await evaluate(`navigator.clipboard.readText().catch(() => '')`);
        check(/## Stand/.test(bundleText) && /never invent numbers/.test(bundleText), 'Copy Context Bundle delivers the full bundle (' + (dialogOpen ? 'copy dialog' : 'clipboard') + ')', status);
        if (dialogOpen) await click('#bundle-close');
        await click('#clear-chat');
        await waitFor(`!/MOCK REPLY/.test(document.getElementById('chat-thread').textContent)`, 'chat cleared');
        check(true, 'Clear Chat empties the thread');

        // Save to Casebook.
        await click('#save-casebook');
        await waitFor(`document.getElementById('casebook-dialog').open`, 'casebook dialog');
        const where = await text('#casebook-where');
        check(!where.includes(casebook) && !where.includes(process.env.HOME || '\u0000'), 'casebook dialog shows no absolute path', where);
        await type('#casebook-note', 'Driver check');
        await click('#casebook-confirm');
        await waitFor(`/^Saved casebook-/.test(document.getElementById('status').textContent)`, 'casebook saved');
        const files = (await readdir(casebook)).sort();
        check(files.length === 2 && files[0].endsWith('.json') && files[1].endsWith('.md'), 'casebook: one JSON and one Markdown file written', files);

        // Reset Stand.
        await click('#reset-stand');
        await waitFor(`/Reset Stand/.test(document.getElementById('banner-headline').textContent)`, 'reset banner');
        const leftover = await evaluate(`[...document.querySelectorAll('#map .ring-crop-mark, #map .ring-habitat-mark, #map .ring-fell, #map .fell-cross')].map((e) => e.getAttribute('class'))`);
        check(leftover.length === 0, 'Reset Stand clears every mark on the map', { leftover, banner: await text('#banner-headline') });
        await fits('after reset');

        check(errors.length === 0, 'zero console / CSP / 404 / 5xx / network errors', errors);
      } finally {
        await stop();
      }
    }, {
      label: 'calib-drive-' + width,
      env: {
        SITKAP1_CALIBRATION_TEST_MODE: 'mock-chat-provider',
        SITKAP1_CALIBRATION_TEST_PLANTED_SECRET: 'PLANTED-DRIVER-SECRET-123456',
        SITKAP1_CALIBRATION_TEST_CLI_PATH: emptyBin,
        ANTHROPIC_API_KEY: '',
        OPENAI_API_KEY: '',
        CCF_CALIBRATION_CASEBOOK_DIR: casebook,
      },
    });
    check(true, 'server exit 0 with empty stderr');
  } finally {
    rmSync(casebook, { recursive: true, force: true });
    rmSync(emptyBin, { recursive: true, force: true });
  }
}

const started = Date.now();
for (const [w, h] of SIZES) {
  try {
    await runSize(w, h);
  } catch (error) {
    check(false, 'run completed', String(error && error.stack ? error.stack : error));
  }
}
console.log(`CALIBRATION-UI passed=${passes} failed=${failures.length} seconds=${((Date.now() - started) / 1000).toFixed(1)}`);
process.exit(failures.length === 0 ? 0 : 1);
