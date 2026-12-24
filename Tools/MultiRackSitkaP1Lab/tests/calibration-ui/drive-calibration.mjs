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
// --shots receives only the Phase 2 hand-off screenshots (What-If on Scenario 1, the mixed stand's inspector and Compare, the
// Crop → Habitat replacement banner) at every size; --out receives every step screenshot.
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
  '#map-key', '.inspector-tabs', '#chat-model', '#chat-badge', '#live-context', '#chat-input', '#chat-send', '#copy-bundle', '#clear-chat',
  '#whatif-toggle', '#whatif-reset', '#species-key'];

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
        check(counts.crowns === 246 && counts.racks === 2 && counts.strips >= 1 && counts.crop === 56 && counts.habitat === 0 && counts.key === 7,
          'map: 246 crowns, 2 racks, the extraction rack, 56 Crop candidate rings, a seven-entry key', counts);
        const keyText = await text('#map-key');
        check(['Retained Crop', 'Retained Habitat', 'Pending Fell', 'Crop Candidates', 'Habitat Candidates', 'Extend Proposals', 'What-If entered'].every((k) => keyText.includes(k)),
          'key names all seven ring types', keyText);
        check(/Species:\s*Sitka spruce \(246\)/.test(await text('#species-key')) && (await evaluate(`document.getElementById('sandbox-banner').hidden`)),
          'species legend: Sitka spruce (246); no sandbox banner at the live rules');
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
        await shot('compare');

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
        await shot('crop-mark-delta');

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
        await shot('extend-chat');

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

        await phaseTwo({ evaluate, waitFor, click, clickTree, text, shot, fits, mouse, cdp, type, errors });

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

// ---------------------------------------------------------------------------------------------------------- Phase 2
async function phaseTwo({ evaluate, waitFor, click, clickTree, text, shot, fits, cdp, type, errors }) {
  const visible = (sel) => evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return Boolean(e) && !e.hidden && e.getClientRects().length > 0; })()`);
  const count = (sel) => evaluate(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  const inspected = (labelText) => waitFor(`/^${labelText} — /.test((document.getElementById('inspect-title') || {}).textContent || '')`, labelText + ' inspected');
  const serverContext = () => evaluate(`fetch('api/calibration/context', { headers: { Accept: 'application/json' } }).then((r) => r.json())`);

  // Parked limit 1: Habitat replacing a Crop mark is said in the status, the change banner and What changed.
  await click('#mode-crop');
  await clickTree('MA-A-0085');
  await inspected('R1-85');
  await click('[data-mark="crop"]');
  await waitFor(`/Marked R1-85 as a Crop Tree/.test(document.getElementById('banner-title').textContent)`, 'Crop mark banner');
  await click('[data-mark="habitat"]');
  const replaced = 'Marked R1-85 as a Habitat Tree (replaced its Crop Tree mark)';
  await waitFor(`document.getElementById('banner-title').textContent.includes(${JSON.stringify(replaced)})`, 'replacement banner');
  await click('.inspector-tab[data-panel="log"]');
  check((await text('#status')).includes(replaced) && (await text('#log-latest')).includes(replaced) &&
    (await count('#map .ring-crop-mark')) === 0 && (await count('#map .ring-habitat-mark')) === 1,
  'replace: status, change banner and What changed all say Habitat replaced the Crop mark', await text('#status'));
  await fits('Crop → Habitat replacement banner');
  await shot('p2-crop-to-habitat-banner', true);
  await click('[data-mark="crop"]');
  await waitFor(`document.getElementById('banner-title').textContent.includes('Marked R1-85 as a Crop Tree (replaced its Habitat Tree mark)')`, 'reverse replacement banner');
  check(true, 'replace: Crop replacing a Habitat mark is said too');
  await click('[data-mark="fell"]');
  await waitFor(`document.getElementById('status').classList.contains('error')`, 'Fell on a Crop Tree refused');
  check(/retained|Crop Tree/i.test(await text('#status')) && (await count('#map .fell-cross')) === 0,
    'replace: Pending Fell on a retained Crop Tree is refused with a message, no silent replacement', await text('#status'));
  // That refusal is the one expected HTTP 409 of this run (its network log lines); any other error still fails the run.
  const expected = errors.filter((e) => /^http 409 .*\/api\/calibration\/mark$/.test(e) || /^log network Failed to load resource: the server responded with a status of 409/.test(e));
  check(expected.length === 2, 'replace: exactly one refused request (409) was logged for it', expected);
  for (const e of expected) errors.splice(errors.indexOf(e), 1);
  await click('#reset-stand');
  await waitFor(`/Reset Stand/.test(document.getElementById('banner-headline').textContent)`, 'reset before reload');

  // Parked limit 2: after a reload the page, the toolbar and the chat context name the same selected tree.
  await clickTree('MA-A-0078');
  await inspected('R1-78');
  await clickTree('MA-A-0085', 8);
  await waitFor(`(document.getElementById('compare-title') || {}).textContent === 'R1-78 vs R1-85'`, 'pair before reload');
  await cdp.send('Page.reload', { ignoreCache: true });
  await waitFor(`document.body.getAttribute('data-ready') === 'true'`, 'page ready after reload');
  await waitFor(`(document.getElementById('toolbar-tree') || {}).textContent === 'R1-78'`, 'selection restored after reload');
  const ctxAfterReload = await serverContext();
  check((await text('#inspect-title')).startsWith('R1-78') && /selected R1-78/.test(await text('#live-text')) &&
    /comparing R1-78 vs R1-85/.test(await text('#live-text')) && (await text('#compare-title')) === 'R1-78 vs R1-85' &&
    ctxAfterReload.context.includes('## Selected tree R1-78'),
  'reload: inspector, toolbar, live indicator and the server chat context all name R1-78 (pair kept)');
  await clickTree('MA-A-0079');
  await inspected('R1-79');
  await type('#chat-input', 'Which tree am I looking at?');
  await click('#chat-send');
  await waitFor(`/MOCK REPLY/.test(document.getElementById('chat-thread').textContent)`, 'mock reply after reload');
  check(/## Selected tree R1-79/.test(await text('#chat-thread')) && !/## Selected tree R1-78/.test(await text('#chat-thread')),
    'reload: the chat context follows the selection made after the reload (no stale tree)');
  await click('#clear-chat');

  // What-If sliders: server-defined, debounced, out-of-order replies discarded, map/counts/explanations/vs-live updated.
  await click('#whatif-toggle');
  await waitFor(`!document.getElementById('panel-whatif').hidden`, 'What-If tab open');
  const sliders = await evaluate(`[...document.querySelectorAll('#whatif-sliders input[type=range]')].map((e) => [e.dataset.key, e.min, e.max, e.step, e.value])`);
  check(sliders.length === 4 && JSON.stringify(sliders[0]) === JSON.stringify(['coverageRadiusM', '4', '10', '0.5', '7']),
    'what-if: four sliders with the server ranges, steps and live values', sliders);
  const requests = [];
  cdp.on((m) => { if (m.method === 'Network.requestWillBeSent' && /api\/calibration\/tuning/.test(m.params.request.url)) requests.push(m.params.request.postData); });
  // A drag: six quick input events inside the debounce window → one request.
  await evaluate(`(async () => { const e = document.getElementById('whatif-coverageRadiusM');
    for (const v of [6.5, 6, 5.5, 5, 4.5, 4]) { e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 25)); } })()`);
  await waitFor(`/Crop candidates 66 vs 56/.test((document.getElementById('whatif-vs-headline') || {}).textContent || '')`, 'vs-live headline for 4 m');
  check(requests.length === 1 && JSON.parse(requests[0]).values.coverageRadiusM === 4, 'what-if: a quick drag sends one debounced request', requests);
  check((await visible('#sandbox-banner')) && (await text('#sandbox-banner')) === 'What-If Sandbox active — live game rules are unchanged' &&
    (await count('#map .ring-crop-cand')) === 66 && (await count('#map [data-whatif="entered"]')) === 16 && (await count('#map [data-whatif="left"]')) === 6 &&
    (await text('#whatif-coverageRadiusM-value')) === '4.0 m' && /Live rule: 7\.0 m/.test(await text('#whatif-coverageRadiusM-live')),
  'what-if: banner, 66 Crop candidate rings, 16 entered and 6 left rings, active and live values shown',
    { rings: await count('#map .ring-crop-cand'), in: await count('#map [data-whatif="entered"]'), out: await count('#map [data-whatif="left"]') });
  check(/R1-79/.test(await text('#inspect-title')) && /fallback radius 4\.0 m \(live rule 7\.0 m\)/.test(await text('#panel-tree [data-gate="what-if"]')),
    'what-if: the open explanation was re-read under the active values');
  // Click the first tree in the "entered" list: its explanation states the active radius.
  await evaluate(`(() => { const d = document.querySelector('.vs-in'); d.open = true; d.querySelector('button.link').click(); })()`);
  await waitFor(`Boolean(document.querySelector('#panel-tree [data-gate="radial"]'))`, 'entered tree inspected');
  const radial = await text('#panel-tree [data-gate="radial"]');
  check(/4 m/.test(radial) && !/within 7 m/.test(radial), 'what-if: an entered tree’s radial gate cites the 4 m radius, never 7 m', radial);
  const ctxTuned = await serverContext();
  check(ctxTuned.context.includes('radial fallback radius 4.0 m (live rule 7.0 m)') && ctxTuned.live.whatIf === true,
    'what-if: the chat context carries the active value and its live value');
  // Out of order: the first reply is held back by the page's fetch, the second answers first; the late reply is discarded.
  await evaluate(`(() => { const real = window.fetch; let held = false; window.fetch = (url, init) => {
    const p = real(url, init); if (!held && String(url).includes('api/calibration/tuning')) { held = true; return p.then((r) => new Promise((ok) => setTimeout(() => ok(r), 1500))); }
    return p; }; })()`);
  await evaluate(`(() => { const e = document.getElementById('whatif-coverageRadiusM'); e.value = '5'; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await new Promise((r) => setTimeout(r, 450));
  await evaluate(`(() => { const e = document.getElementById('whatif-coverageRadiusM'); e.value = '9'; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await new Promise((r) => setTimeout(r, 2500));
  const finalVs = await serverContext();
  check((await text('#whatif-coverageRadiusM-value')) === '9.0 m' && (await evaluate(`document.getElementById('whatif-coverageRadiusM').value`)) === '9' &&
    finalVs.context.includes('fallback radius 9.0 m (live rule 7.0 m)'),
  'what-if: a late reply for 5 m arriving after the 9 m reply is discarded; page and server agree on 9 m', await text('#whatif-coverageRadiusM-value'));
  await evaluate(`(() => { const e = document.getElementById('whatif-coverageRadiusM'); e.value = '4'; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await waitFor(`/Crop candidates 66 vs 56/.test((document.getElementById('whatif-vs-headline') || {}).textContent || '')`, 'back to 4 m');
  await click('.inspector-tab[data-panel="whatif"]');
  await evaluate(`(() => { for (const d of document.querySelectorAll('.vs-list')) d.open = true; })()`);
  check((await visible('#whatif-sliders')) && (await text('#whatif-state')).includes('vs live: Crop 66 vs 56 (+16 −6)'),
    'what-if: the What-If tab shows the sliders; the header above the map shows the vs-live counts', await text('#whatif-state'));
  await fits('What-If active on Scenario 1');
  await shot('p2-whatif-scenario1', true);
  await click('#whatif-reset');
  await waitFor(`document.getElementById('sandbox-banner').hidden`, 'Reset to Live Rules');
  check((await count('#map .ring-crop-cand')) === 56 && (await count('#map [data-whatif]')) === 0 &&
    (await evaluate(`document.getElementById('whatif-coverageRadiusM').value`)) === '7' && (await evaluate(`document.getElementById('whatif-reset').disabled`)),
  'what-if: Reset to Live Rules restores 56 rings, removes the vs-live rings and the banner, slider back at 7 m');

  // Stand switch (Scenario 2) with a slider moved: marks/selection/compare reset, What-If values kept, species shown.
  await evaluate(`(() => { const e = document.getElementById('whatif-habitatMaxPerRack'); e.value = '2'; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await waitFor(`!document.getElementById('sandbox-banner').hidden`, 'habitat cap moved');
  await evaluate(`(() => { const s = document.getElementById('stand-select'); s.value = 'scenario2-working-mixed-forest'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await waitFor(`document.querySelectorAll('circle.crown').length === 720`, 'Scenario 2 drawn');
  const species = await evaluate(`[...document.querySelectorAll('#species-key .species-item')].map((e) => e.textContent)`);
  const crownSpecies = await evaluate(`[...new Set([...document.querySelectorAll('circle.crown')].map((c) => c.getAttribute('data-species')))].sort()`);
  const fills = await evaluate(`[...new Set(['sitka-spruce','scots-pine','sessile-oak','beech'].map((s) => getComputedStyle(document.querySelector('circle.crown[data-species="' + s + '"]')).fill))].length`);
  check(species.join('|') === 'Sitka spruce (356)|Scots pine (139)|European beech (113)|Sessile oak (112)' &&
    crownSpecies.join() === 'beech,scots-pine,sessile-oak,sitka-spruce' && fills === 4 && (await count('.rack-shape')) === 3,
  'stand switch: 720 crowns in 3 racks, four species in four distinct crown colours with a counted legend', { species, crownSpecies, fills });
  check((await text('#toolbar-tree')) === 'No tree selected' && /Compare two trees/.test(await text('#panel-compare')) &&
    (await visible('#sandbox-banner')) && /Live context: Scenario 2/.test(await text('#live-text')) && /no tree selected/.test(await text('#live-text')),
  'stand switch: selection and comparison reset, What-If values kept (banner), live context follows the stand');
  const pickable = (speciesId) => evaluate(`(() => {
    for (const c of document.querySelectorAll('circle.crown[data-species="${speciesId}"]')) {
      const r = c.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (document.elementFromPoint(x, y) === c) return c.getAttribute('data-tree');
    } return null; })()`);
  const oak = await pickable('sessile-oak');
  const pine = await pickable('scots-pine');
  await clickTree(oak);
  await waitFor(`/Sessile oak/.test((document.querySelector('#panel-tree table.facts') || {}).textContent || '')`, 'oak inspected');
  check(/Sessile oak: /.test(await text('#panel-tree [data-gate="form"]')),
  'mixed stand: the inspector shows the species in the facts and the form gate', await text('#panel-tree [data-gate="form"]'));
  await fits('Scenario 2 with the inspector');
  await shot('p2-mixed-stand-inspector', true);
  await clickTree(pine, 8);
  await waitFor(`/ vs /.test((document.getElementById('compare-title') || {}).textContent || '')`, 'oak vs pine compared');
  const speciesRow = await evaluate(`[...document.querySelectorAll('#panel-compare tr')].map((r) => r.textContent).find((t) => t.startsWith('Species')) || ''`);
  check(speciesRow === 'SpeciesSessile oakScots pine', 'mixed stand: Compare shows both species', speciesRow);
  const ctx2 = await serverContext();
  const oakLabel = (await text('#compare-title')).split(' vs ')[0];
  check(ctx2.context.includes('Stand: scenario2-working-mixed-forest') && ctx2.context.includes('## Selected tree ' + oakLabel) &&
    ctx2.context.includes('species Sessile oak') && ctx2.context.includes('Habitat strictness: per-rack cap 2 trees (live rule 3 trees)'),
  'mixed stand: the chat context names the stand, the selected oak and the kept What-If value');
  await fits('Scenario 2 with Compare');
  await shot('p2-mixed-stand-compare', true);
  await click('#whatif-reset');
  await waitFor(`document.getElementById('sandbox-banner').hidden`, 'Reset to Live Rules on Scenario 2');

  // Repair 1 (review N1): one reply of each kind is held back past a newer request of another kind. The page must end on the
  // server's state: the same stand in the selector and on the map, the same slider value, candidate rings and mark rings.
  const hold = (part) => evaluate(`(() => { const real = window.fetch; let held = false; window.fetch = (url, init) => {
    const p = real(url, init); if (!held && String(url).includes(${JSON.stringify(part)})) { held = true; return p.then((r) => new Promise((ok) => setTimeout(() => ok(r), 1500))); }
    return p; }; })()`);
  const slide = (key, v) => evaluate(`(() => { const e = document.getElementById('whatif-${key}'); e.value = '${v}'; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const switchStand = (id) => evaluate(`(() => { const s = document.getElementById('stand-select'); s.value = '${id}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const agrees = async (what, stand, coverage, marks) => {
    const s = await evaluate(`fetch('api/calibration/state', { headers: { Accept: 'application/json' } }).then((r) => r.json())`);
    const serverCoverage = String(s.tuning.sliders.find((x) => x.key === 'coverageRadiusM').value);
    const page = await evaluate(`({ stand: document.getElementById('stand-select').value, crowns: document.querySelectorAll('circle.crown').length,
      coverage: document.getElementById('whatif-coverageRadiusM').value, rings: document.querySelectorAll('#map .ring-crop-cand').length,
      marks: document.querySelectorAll('#map .ring-crop-mark').length })`);
    const server = { stand: s.snapshot.standId, crowns: s.snapshot.trees.length, coverage: serverCoverage, rings: s.snapshot.cropCandidateCount, marks: s.snapshot.cropMarkCount };
    check(JSON.stringify(page) === JSON.stringify(server) && server.stand === stand && server.coverage === coverage && server.marks === marks,
      'out of order (' + what + '): page and server agree on the stand, slider value, candidate and mark rings', { page, server });
  };
  // A slider reply held past a stand switch.
  await hold('api/calibration/tuning');
  await slide('coverageRadiusM', 5);
  await sleep(450);
  await switchStand('scenario1-two-rack');
  await sleep(3000);
  await agrees('slider reply held past a stand switch', 'scenario1-two-rack', '5', 0);
  // A stand-switch reply held past a slider.
  await hold('api/calibration/session');
  await switchStand('scenario2-working-mixed-forest');
  await sleep(300);
  await slide('coverageRadiusM', 9);
  await sleep(3000);
  await agrees('stand switch reply held past a slider', 'scenario2-working-mixed-forest', '9', 0);
  // A mark reply held past a slider.
  await clickTree(await pickable('sitka-spruce'));
  await waitFor(`/Sitka spruce/.test((document.querySelector('#panel-tree table.facts') || {}).textContent || '')`, 'Sitka inspected');
  await hold('api/calibration/mark');
  await click('[data-mark="crop"]');
  await sleep(300);
  await slide('coverageRadiusM', 6);
  await sleep(3000);
  await agrees('mark reply held past a slider', 'scenario2-working-mixed-forest', '6', 1);
  // A Reset to Live Rules reply held past a Reset Stand.
  await hold('api/calibration/tuning');
  await click('#whatif-reset');
  await sleep(300);
  await click('#reset-stand');
  await sleep(3000);
  await agrees('Reset to Live Rules reply held past Reset Stand', 'scenario2-working-mixed-forest', '7', 0);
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
