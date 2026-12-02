// CCF Multi 2D — Softer Crop-Tree gold ring (map-ring-polish, 2026-12-02): targeted headless-Chromium check at one viewport.
// Gates (each printed PASS/FAIL with measured numbers; a JSON summary goes to --out, outside the repository):
//   R1 Fresh session page load: zero console errors, zero CSP violations, zero 404/5xx (checked again at the end of the run).
//   R2 A built-in starter woodland is created through the New woodland dialog and 3-4 Crop Trees are marked through the real UI
//      (click a living crown, click #crop-button).
//   R3 With no Crop Tree selected, the number of rendered `use.crop-ring` nodes equals the number of marked Crop Trees and each
//      ring's computed stroke-opacity lies in [0.42, 0.55]. A pixel probe (two copies of the real #ccf-crop-ring symbol on a white
//      card, one plain and one carrying the rendered ring's stroke-opacity) proves the value really reaches the symbol's strokes
//      (ring ink drops) while the C badge fill stays identical.
//   R4 With one Crop Tree actively selected its ring is crisp (computed stroke-opacity >= 0.85) and the others stay in the soft
//      band; Close inspection afterwards returns every ring to the soft band (no stale strength).
//   R5 Screenshot at the run viewport, Fit zoom, no Crop Tree selected, no dialog open.
//   CAL (Repair R1, reported, not a gate) Fit-zoom readability calibration: with nothing selected the rings are re-measured in
//      memory at stroke-opacity 0, 1, the shipped value and each --calibrate level (attributes restored afterwards). Per level it
//      prints mean RGB / luminance per ring and whether >= 3/4 rings keep a warm gold hue (R > G) while being >= 25% softer than
//      full strength, then the lowest level meeting that rule. Writes crop-ring-calibration-crops-<viewport>.png. --calibrate ''
//      skips it.
// --phase baseline records the pre-change values only (expected computed stroke-opacity 1): R3/R4 report BASELINE, not PASS/FAIL.
// Needs a FRESH server session (the runner starts one per phase). The capability URL is never printed.
// Usage: EDGE=/usr/bin/chromium node drive-crop-ring.mjs --url <capability>/multi --out <dir> [--viewport 1920x1080] [--phase after|baseline]
//        [--calibrate 0.50,0.52,0.54]
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const url = opt('url');
const out = opt('out', '.');
const [VW, VH] = opt('viewport', '1920x1080').split('x').map(Number);
const PHASE = opt('phase', 'after');
const BASELINE = PHASE === 'baseline';
const BROWSER = process.env.EDGE || '/usr/bin/chromium';
const vp = `${VW}x${VH}`;
const SOFT_MIN = 0.42, SOFT_MAX = 0.55, CRISP_MIN = 0.85;
const WANT_CROPS = 4, MIN_CROPS = 3;
const SPREAD = [[0.2, 0.35], [0.42, 0.7], [0.64, 0.3], [0.84, 0.66]];
// Extra in-memory stroke-opacity levels measured by CAL (the shipped value, 0 and 1 are always added).
const CALIBRATE = String(opt('calibrate', '0.50,0.52,0.54')).split(',').filter((v) => v.trim() !== '').map(Number).filter((v) => Number.isFinite(v) && v >= 0 && v <= 1);

let failures = 0;
const summary = { task: 'CCF-2D-MAP-RING-POLISH-20261202', phase: PHASE, viewport: vp, browser: BROWSER, startedUtc: new Date().toISOString(),
  bands: { softMin: SOFT_MIN, softMax: SOFT_MAX, crispMin: CRISP_MIN }, gates: {}, info: {} };
const log = (line) => console.log(line);
function gate(id, name, ok, detail, data) {
  log(`${ok ? 'PASS' : 'FAIL'} [${vp}/${PHASE}] ${id} ${name}: ${detail}`);
  if (!ok) failures++;
  summary.gates[id] = { name, pass: ok, detail, ...(data ? { data } : {}) };
}
function baseline(id, name, detail, data) {
  log(`BASELINE [${vp}] ${id} ${name}: ${detail}`);
  summary.gates[id] = { name, baseline: true, detail, ...(data ? { data } : {}) };
}
const info = (key, line, data) => { log(`INFO [${vp}/${PHASE}] ${line}`); summary.info[key] = data === undefined ? line : data; };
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
  const profile = join(tmpdir(), 'ccf-crop-ring-' + process.pid + '-' + Date.now());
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
  await sleep(500);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(join(out, name), Buffer.from(data.data, 'base64'));
  log('SHOT ' + name);
  summary.screenshots = (summary.screenshots || []).concat(name);
}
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
        if (st === 404 || st >= 500) bad.push(st + ' ' + u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/').replace(/127\.0\.0\.1:\d+/, '127.0.0.1:<port>'));
      }
      if (e.method === 'Network.loadingFailed' && !e.params.canceled) bad.push('LOAD_FAIL ' + (e.params.errorText || ''));
    }
    cdp.events.length = 0;
  };
  return { collect, issues, csp, bad };
}

// ---- minimal PNG decoder (Chromium screenshots: 8-bit RGB or RGBA, non-interlaced) -----------------------------------------
function decodePng(buffer) {
  let offset = 8, width = 0, height = 0, colorType = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4); colorType = data[9];
      if (data[8] !== 8 || data[12] !== 0 || (colorType !== 2 && colorType !== 6)) throw new Error('unsupported PNG layout');
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    offset += 12 + length;
  }
  const bpp = colorType === 6 ? 4 : 3, stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  const pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? pixels[y * stride + x - bpp] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? pixels[(y - 1) * stride + x - bpp] : 0;
      let v = row[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      pixels[y * stride + x] = v & 0xff;
    }
  }
  return { width, height, at: (x, y) => { const i = y * stride + x * bpp; return [pixels[i], pixels[i + 1], pixels[i + 2]]; } };
}

// ---- minimal PNG encoder (8-bit RGB, filter 0) for the calibration crop montage ------------------------------------------------
function encodePng(width, height, rgb) {
  const stride = width * 3, raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// ---- Fit-zoom readability calibration (Repair R1) -----------------------------------------------------------------------------
// With nothing selected, every rendered use.crop-ring gets the same stroke-opacity in memory (this is exactly what the
// CROP_RING_SOFT_OPACITY constant writes), the viewport is captured, and the attribute is restored. Pixel sets per ring, fixed for
// all levels and taken from level 1 (full strength) vs level 0 (strokes gone, badge fills still drawn):
//   footprint = every pixel the ring strokes change (max channel difference > 3); same idea as the R1 review's "all changed px"
//               RGB set (which compared 1 with 0.46), so it no longer depends on the level under test;
//   gold      = pixels the gold strokes brighten (lum(1) > lum(0) + 10); same idea as the review's gold-stroke set (lum(1) > lum(0.46) + 10).
// Readability rule (R1 review): warm gold hue (footprint mean R > G) on >= 3 of 4 rings AND gold-set mean luminance >= 25% below
// the full-strength value on those rings.
const lumOf = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const READ_SOFTER_MIN = 0.25;
function readable(rings) {
  const ok = rings.filter((r) => r.warm && r.softerPct >= READ_SOFTER_MIN * 100).length;
  return { ok, need: Math.ceil(rings.length * 0.75), pass: ok >= Math.ceil(rings.length * 0.75) };
}
async function setRingOpacity(cdp, value) {
  await evaluate(cdp, `(() => { for (const u of document.querySelectorAll('#marks use.crop-ring')) {
    if (!u.hasAttribute('data-calib-orig')) u.setAttribute('data-calib-orig', u.getAttribute('stroke-opacity') ?? '');
    if (${JSON.stringify(value)} === null) { const o = u.getAttribute('data-calib-orig'); if (o === '') u.removeAttribute('stroke-opacity'); else u.setAttribute('stroke-opacity', o); u.removeAttribute('data-calib-orig'); }
    else u.setAttribute('stroke-opacity', ${JSON.stringify(value === null ? null : String(value))}); } })()`);
  await sleep(350);
}
async function captureViewport(cdp) {
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  return decodePng(Buffer.from(data.data, 'base64'));
}
async function calibrate(cdp, crops, candidates) {
  const levels = [...new Set([0, ...candidates, 1])].sort((a, b) => a - b);
  const asRendered = await captureViewport(cdp);
  const shots = {};
  for (const level of levels) { await setRingOpacity(cdp, level); shots[level] = await captureViewport(cdp); }
  await setRingOpacity(cdp, null);
  const afterRestore = await captureViewport(cdp);
  const restored = await evaluate(cdp, `[...document.querySelectorAll('#marks use.crop-ring')].map((u) => u.getAttribute('stroke-opacity'))`);
  const W = asRendered.width, H = asRendered.height;
  const rings = crops.filter((c) => c.ring).map((c) => {
    const half = Math.ceil(c.ring.w / 2) + 3;
    const x0 = Math.max(0, Math.floor(c.ring.x) - half), y0 = Math.max(0, Math.floor(c.ring.y) - half);
    const x1 = Math.min(W - 1, Math.floor(c.ring.x) + half), y1 = Math.min(H - 1, Math.floor(c.ring.y) + half);
    const foot = [], gold = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const a = shots[1].at(x, y), z = shots[0].at(x, y);
      if (Math.max(Math.abs(a[0] - z[0]), Math.abs(a[1] - z[1]), Math.abs(a[2] - z[2])) > 3) foot.push([x, y]);
      if (lumOf(a) > lumOf(z) + 10) gold.push([x, y]);
    }
    const mean = (png, set) => { const s = [0, 0, 0]; for (const [x, y] of set) { const p = png.at(x, y); s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; } return s.map((v) => Number((v / Math.max(1, set.length)).toFixed(1))); };
    const perLevel = {};
    for (const level of levels) {
      const footRgb = mean(shots[level], foot), goldRgb = mean(shots[level], gold);
      perLevel[level] = { footRgb, footLum: Number(lumOf(footRgb).toFixed(1)), goldRgb, goldLum: Number(lumOf(goldRgb).toFixed(1)) };
    }
    for (const level of levels) {
      const p = perLevel[level];
      p.warm = p.footRgb[0] > p.footRgb[1];
      p.softerPct = Number((100 * (1 - p.goldLum / perLevel[1].goldLum)).toFixed(1));
    }
    return { label: c.label, areaId: c.areaId, widthPx: Math.round(c.ring.w), box: { x0, y0, x1, y1 }, footprintPx: foot.length, goldPx: gold.length, perLevel };
  });
  // Is the in-memory override the same picture as the shipped constant? Compare the untouched frame with the level it equals.
  const renderedAttr = crops.find((c) => c.ring)?.ring.attr ?? null;
  const renderedLevel = renderedAttr === null ? 1 : Number(renderedAttr);
  // Pixel noise floor: the untouched frame vs (a) the in-memory override at the shipped level and (b) the frame after restoring.
  const compare = (p, q) => {
    let px = 0, sum = 0, max = 0;
    for (const r of rings) for (let y = r.box.y0; y <= r.box.y1; y++) for (let x = r.box.x0; x <= r.box.x1; x++) {
      const a = p.at(x, y), b = q.at(x, y); const d = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
      if (d > 0) { px++; sum += d; max = Math.max(max, d); }
    }
    return { px, meanDiff: Number((sum / Math.max(1, px)).toFixed(2)), maxDiff: max };
  };
  const noise = { overrideVsRendered: shots[renderedLevel] ? compare(asRendered, shots[renderedLevel]) : null, restoredVsRendered: compare(asRendered, afterRestore) };
  const sameAsRendered = noise.overrideVsRendered ? noise.overrideVsRendered.px : null;
  const verdicts = {};
  for (const level of levels) verdicts[level] = readable(rings.map((r) => r.perLevel[level]));
  // Crop montage: rows = levels (ascending, 0 first), columns = rings in crop order, each cell enlarged 3x, 4 px white gutters.
  const SCALE = 3, GUT = 4;
  const cell = Math.max(...rings.map((r) => Math.max(r.box.x1 - r.box.x0 + 1, r.box.y1 - r.box.y0 + 1))) * SCALE;
  const mw = rings.length * (cell + GUT) + GUT, mh = levels.length * (cell + GUT) + GUT;
  const img = Buffer.alloc(mw * mh * 3, 255);
  levels.forEach((level, row) => rings.forEach((r, col) => {
    for (let y = r.box.y0; y <= r.box.y1; y++) for (let x = r.box.x0; x <= r.box.x1; x++) {
      const p = shots[level].at(x, y);
      for (let dy = 0; dy < SCALE; dy++) for (let dx = 0; dx < SCALE; dx++) {
        const ox = GUT + col * (cell + GUT) + (x - r.box.x0) * SCALE + dx, oy = GUT + row * (cell + GUT) + (y - r.box.y0) * SCALE + dy;
        const i = (oy * mw + ox) * 3; img[i] = p[0]; img[i + 1] = p[1]; img[i + 2] = p[2];
      }
    }
  }));
  const montage = `crop-ring-calibration-crops-${vp}.png`;
  writeFileSync(join(out, montage), encodePng(mw, mh, img));
  return { levels, rings, verdicts, renderedAttr, sameAsRenderedDiffPx: sameAsRendered, noise, restoredAttrs: restored, montage,
    montageLayout: `rows top-to-bottom = stroke-opacity ${levels.join(', ')}; columns left-to-right = ${rings.map((r) => r.label).join(', ')}; 3x nearest-neighbour` };
}

// Every rendered Crop-Tree ring, matched to the crown it frames (ring centre == crown centre), with its computed stroke-opacity.
async function ringState(cdp) {
  return evaluate(cdp, `(async () => {
    const st = ${STORE};
    const view = st.state.view;
    const crops = [];
    for (const a of view.areas) for (const id of a.cropTreeIds || []) crops.push({ areaId: a.areaId, treeId: id, label: st.treeLabel(id) });
    const centre = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const rings = [...document.querySelectorAll('#marks use.crop-ring')].map((use) => {
      const r = use.getBoundingClientRect(); const c = centre(r);
      const lane = use.closest('[data-lane-marks]');
      return { x: c.x, y: c.y, w: r.width, laneAreaId: lane ? lane.getAttribute('data-lane-marks') : null,
        strokeOpacity: Number(getComputedStyle(use).strokeOpacity), attr: use.getAttribute('stroke-opacity'), inlineStyle: use.getAttribute('style') };
    });
    for (const c of crops) {
      const g = document.querySelector('#crowns g[data-tree-id="' + c.treeId + '"][data-area-id="' + c.areaId + '"]') ||
        document.querySelector('#crowns g[data-tree-id="' + c.treeId + '"]');
      const crown = g && (g.querySelector('circle.crown') || g);
      if (!crown) continue;
      const k = centre(crown.getBoundingClientRect());
      let best = null, bestD = Infinity;
      for (const ring of rings) { const d = Math.hypot(ring.x - k.x, ring.y - k.y); if (d < bestD) { bestD = d; best = ring; } }
      if (best && bestD <= Math.max(2, best.w * 0.1)) { c.ring = best; best.treeId = c.treeId; best.areaId = c.areaId; }
      c.crown = { x: k.x, y: k.y };
    }
    const sel = st.selectedId();
    return { crops, rings, selected: sel ? { areaId: st.state.areaId, treeId: sel, label: st.treeLabel(sel) } : null,
      mapMode: st.state.mapMode, multiLane: Boolean(document.querySelector('#marks [data-lane-marks]')),
      dialogOpen: Boolean(document.querySelector('dialog[open]')) };
  })()`);
}

// Crowns that are hit-testable at their centre (not covered), excluding the given ids; prefers trees spread across the canopy.
async function crownCandidates(cdp, avoid) {
  return evaluate(cdp, `(async () => {
    const st = ${STORE};
    const avoid = new Set(${JSON.stringify(avoid)});
    const living = new Set();
    for (const a of st.state.view.areas) for (const t of a.trees || []) if (t.isLiving !== false) living.add(t.treeId);
    const list = [];
    for (const g of document.querySelectorAll('#crowns g[data-tree-id]')) {
      const id = g.getAttribute('data-tree-id');
      if (avoid.has(id) || (living.size && !living.has(id))) continue;
      if (g.classList.contains('neighbour-tree')) continue;
      const c = g.querySelector('circle.crown') || g; const r = c.getBoundingClientRect();
      if (r.width < 10) continue;
      const x = r.left + r.width / 2, y = r.top + r.height / 2; const top = document.elementFromPoint(x, y);
      if (top && top.closest('g[data-tree-id]') === g) list.push({ id, x, y, w: r.width });
    }
    return list; })()`);
}
async function selectAt(cdp, pick) {
  await mouseAt(cdp, pick.x, pick.y);
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === ${JSON.stringify(pick.id)} && !st.state.busy; })()`, 'tree selection ' + pick.id);
  await waitFor(cdp, `!document.getElementById('inspector-body').hidden && document.getElementById('side').getAttribute('data-pane') === 'tree'`, 'tree inspector');
  await sleep(350);
}

async function closeInspection(cdp) {
  await click(cdp, '#inspect-close');
  await waitFor(cdp, `(async () => { const st = ${STORE}; return st.selectedId() === null && !st.state.busy; })()`, 'tree selection cleared');
  await sleep(350);
}

async function inheritanceProbe(cdp, softAttr, crispAttr) {
  // Two (or three) copies of the real #ccf-crop-ring symbol at 1 unit = 1 px on a white card; only stroke-opacity differs.
  const S = 256, GAP = 16;
  const variants = [{ key: 'plain', attr: null }, { key: 'soft', attr: softAttr }, { key: 'crisp', attr: crispAttr }];
  await evaluate(cdp, `(() => {
    const NS = 'http://www.w3.org/2000/svg';
    const host = document.createElementNS(NS, 'svg');
    host.id = '__ccf-ring-probe';
    host.setAttribute('width', ${S * 3 + GAP * 4}); host.setAttribute('height', ${S + GAP * 2});
    host.style.position = 'fixed'; host.style.left = '0px'; host.style.top = '0px'; host.style.zIndex = '2147483647'; host.style.pointerEvents = 'none';
    const card = document.createElementNS(NS, 'rect');
    card.setAttribute('width', '100%'); card.setAttribute('height', '100%'); card.setAttribute('fill', '#ffffff');
    host.append(card);
    ${JSON.stringify(variants)}.forEach((v, i) => {
      const use = document.createElementNS(NS, 'use');
      use.setAttribute('href', '#ccf-crop-ring');
      use.setAttribute('x', String(${GAP} + i * (${S} + ${GAP}))); use.setAttribute('y', '${GAP}');
      use.setAttribute('width', '${S}'); use.setAttribute('height', '${S}');
      if (v.attr !== null) use.setAttribute('stroke-opacity', v.attr);
      host.append(use);
    });
    document.body.append(host);
  })()`);
  await sleep(300);
  const data = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: S * 3 + GAP * 4, height: S + GAP * 2, scale: 1 } });
  await evaluate(cdp, `document.getElementById('__ccf-ring-probe')?.remove()`);
  const png = decodePng(Buffer.from(data.data, 'base64'));
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const result = {};
  variants.forEach((v, i) => {
    const ox = GAP + i * (S + GAP) + S / 2, oy = GAP + S / 2;
    // Ring ink: mean darkening vs white over the ring band (r 96..116), excluding the badge region near (0, +104).
    let ink = 0, n = 0;
    for (let a = 0; a < 360; a += 2) {
      const rad = a * Math.PI / 180;
      if (Math.abs(a - 90) < 22) continue; // the C badge sits straight below the centre
      for (let r = 96; r <= 116; r += 1) {
        const x = Math.round(ox + r * Math.cos(rad)), y = Math.round(oy + r * Math.sin(rad));
        ink += 255 - lum(png.at(x, y)); n++;
      }
    }
    // Badge: dark disc fill (inside the disc, beside the glyph) and the white glyph stroke centre.
    const disc = png.at(Math.round(ox + 14), Math.round(oy + 104));
    let glyphMax = 0; for (let dx = -9; dx <= 9; dx++) for (let dy = -10; dy <= 10; dy++) glyphMax = Math.max(glyphMax, lum(png.at(Math.round(ox + dx), Math.round(oy + 105 + dy))));
    result[v.key] = { attr: v.attr, ringInk: Number((ink / n).toFixed(2)), discFill: disc, glyphPeakLum: Number(glyphMax.toFixed(1)) };
  });
  return result;
}

async function main() {
  if (!url) throw new Error('--url is required');
  mkdirSync(out, { recursive: true });
  const { cdp, child, profile, version } = await launch();
  summary.browserVersion = version;
  info('browser', `browser ${BROWSER} (${version})`, version);
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    const audit = makeAuditor(cdp);

    // ---- R1 page load ---------------------------------------------------------------------------------------------------------
    await cdp.send('Page.navigate', { url });
    await waitFor(cdp, `document.getElementById('woodland-open') && !document.getElementById('woodland-open').disabled &&
      document.getElementById('map') && document.getElementById('map').childElementCount > 0`, 'page shell', 45000);
    await assertTutorialOpeningClosed(cdp, 'crop-ring page load');
    await sleep(1200);
    audit.collect();
    const loadCounts = { errors: audit.issues.length, csp: audit.csp.length, bad: audit.bad.length };

    // ---- R2 starter woodland + 3-4 Crop Trees marked through the UI -----------------------------------------------------------
    await click(cdp, '#woodland-open');
    await waitFor(cdp, `document.getElementById('woodland-dialog').open && document.querySelector('input[name="woodland-choice"]:checked') &&
      document.getElementById('woodland-create').disabled === false`, 'New woodland dialog with a preview');
    const choice = await evaluate(cdp, `document.querySelector('input[name="woodland-choice"]:checked').value`);
    await click(cdp, '#woodland-create');
    await waitFor(cdp, `document.getElementById('woodland-dialog').open === false && document.querySelectorAll('#crowns g[data-tree-id]').length > 0 &&
      !document.documentElement.classList.contains('busy')`, 'woodland created and drawn', 60000);
    await sleep(800);
    await click(cdp, '#zoom-fit');
    await sleep(600);
    const marked = [];
    const tried = [];
    for (let guard = 0; guard < 16 && marked.length < WANT_CROPS; guard++) {
      const list = await crownCandidates(cdp, [...marked.map((m) => m.id), ...tried]);
      if (list.length === 0) break;
      // Spread the picks over the canopy: the candidate nearest each of four target points inside the active rack's crown box.
      const xs = list.map((c) => c.x), ys = list.map((c) => c.y);
      const box = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
      const [fx, fy] = SPREAD[marked.length % SPREAD.length];
      const tx = box.l + fx * (box.r - box.l), ty = box.t + fy * (box.b - box.t);
      let pick = list[0], bestD = Infinity;
      for (const c of list) { const d = Math.hypot(c.x - tx, c.y - ty); if (d < bestD) { bestD = d; pick = c; } }
      tried.push(pick.id);
      await selectAt(cdp, pick);
      const can = await evaluate(cdp, `(() => { const b = document.getElementById('crop-button'); return Boolean(b && !b.disabled && !b.hidden && b.getClientRects().length > 0); })()`);
      if (!can) continue;
      await click(cdp, '#crop-button');
      await waitFor(cdp, `(async () => { const st = ${STORE}; return !st.state.busy && st.state.view.areas.some((a) => (a.cropTreeIds || []).includes(${JSON.stringify(pick.id)})); })()`, 'Crop Tree marked ' + pick.id);
      await sleep(400);
      marked.push(pick);
    }
    // Deselect: Close inspection clears the tree selection, so no Crop Tree (and no competitor overlay) is active; then Fit zoom.
    await closeInspection(cdp);
    await click(cdp, '#zoom-fit');
    await sleep(800);
    const s0 = await ringState(cdp);
    const labels = s0.crops.map((c) => c.label + '@' + c.areaId);
    gate('R2', 'Starter woodland on screen with 3-4 Crop Trees marked via the UI',
      s0.crops.length >= MIN_CROPS && s0.crops.length <= WANT_CROPS && marked.length === s0.crops.length && !s0.dialogOpen,
      `woodland choice "${choice}", crowns drawn, Crop Trees marked via #crop-button ${marked.length}, view cropTreeIds ${s0.crops.length} [${labels.join(', ')}], ` +
      `multi-lane render path=${s0.multiLane}, dialog open=${s0.dialogOpen}`, { choice, crops: s0.crops.map(({ ring, ...c }) => c), multiLane: s0.multiLane });

    // ---- R3 unselected rings soft --------------------------------------------------------------------------------------------
    const unsel = s0.crops.map((c) => ({ label: c.label, areaId: c.areaId, strokeOpacity: c.ring ? c.ring.strokeOpacity : null, attr: c.ring ? c.ring.attr : null }));
    const softRing = s0.crops.find((c) => c.ring);
    const r3Detail = `selected=${s0.selected ? s0.selected.label + (s0.crops.some((c) => c.treeId === s0.selected.treeId) ? ' (a Crop Tree!)' : ' (not a Crop Tree)') : 'none'}, ` +
      `rendered use.crop-ring ${s0.rings.length} vs marked ${s0.crops.length}, matched ${s0.crops.filter((c) => c.ring).length}; ` +
      `computed stroke-opacity ${unsel.map((u) => u.label + '=' + u.strokeOpacity).join(', ')}`;
    if (BASELINE) {
      baseline('R3', 'Unselected Crop-Tree ring stroke-opacity (before)', r3Detail, { unselected: unsel, ringCount: s0.rings.length });
    } else {
      const probe = await inheritanceProbe(cdp, softRing ? softRing.ring.attr : null, '1');
      const inkRatio = probe.plain.ringInk > 0 ? probe.soft.ringInk / probe.plain.ringInk : 1;
      const crispRatio = probe.plain.ringInk > 0 ? probe.crisp.ringInk / probe.plain.ringInk : 0;
      const badgeSame = probe.plain.discFill.every((v, i) => Math.abs(v - probe.soft.discFill[i]) <= 2) && Math.abs(probe.plain.glyphPeakLum - probe.soft.glyphPeakLum) <= 2;
      const notSelectedCrop = !s0.selected || !s0.crops.some((c) => c.treeId === s0.selected.treeId);
      const r3ok = notSelectedCrop && s0.rings.length === s0.crops.length && s0.crops.every((c) => c.ring) &&
        unsel.every((u) => u.strokeOpacity !== null && u.strokeOpacity >= SOFT_MIN && u.strokeOpacity <= SOFT_MAX) &&
        inkRatio < 0.75 && crispRatio > 0.97 && badgeSame;
      gate('R3', 'Unselected Crop-Tree rings in the soft band and the symbol really inherits it', r3ok,
        r3Detail + ` (band [${SOFT_MIN}, ${SOFT_MAX}]); pixel probe ring ink plain ${probe.plain.ringInk} / soft ${probe.soft.ringInk} / crisp ${probe.crisp.ringInk} ` +
        `(soft ratio ${inkRatio.toFixed(3)} < 0.75, crisp ratio ${crispRatio.toFixed(3)} > 0.97), badge disc fill plain ${probe.plain.discFill} vs soft ${probe.soft.discFill}, ` +
        `C glyph peak luminance plain ${probe.plain.glyphPeakLum} vs soft ${probe.soft.glyphPeakLum} (unchanged=${badgeSame})`,
        { unselected: unsel, ringCount: s0.rings.length, probe, inkRatio, crispRatio });
    }

    // ---- R5 screenshot (Fit zoom, unselected, no dialog) --------------------------------------------------------------------
    await shot(cdp, BASELINE ? `baseline-crop-ring-${vp}.png` : `softer-crop-ring-${vp}.png`);
    if (!BASELINE) {
      const visible = await evaluate(cdp, `(() => { const map = document.getElementById('map').getBoundingClientRect();
        return [...document.querySelectorAll('#marks use.crop-ring')].map((u) => { const r = u.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
          return { inMap: x >= map.left && x <= map.right && y >= map.top && y <= map.bottom, w: Math.round(r.width) }; }); })()`);
      const dialog = await evaluate(cdp, `Boolean(document.querySelector('dialog[open]'))`);
      gate('R5', 'Screenshot at Fit zoom with the marked Crop Trees visible', visible.length === s0.crops.length && visible.every((v) => v.inMap && v.w >= 12) && !dialog,
        `softer-crop-ring-${vp}.png written; rings in map ${visible.filter((v) => v.inMap).length}/${visible.length}, ring sizes ${visible.map((v) => v.w + 'px').join(' ')}, dialog open=${dialog}`,
        { visible });
    }

    // ---- CAL Fit-zoom readability calibration (Repair R1; reported, not gated) -------------------------------------------------
    if (!BASELINE && CALIBRATE.length > 0) {
      const shipped = softRing ? Number(softRing.ring.attr) : NaN;
      const cal = await calibrate(cdp, s0.crops, [...CALIBRATE, ...(Number.isFinite(shipped) ? [shipped] : [])]);
      summary.calibration = cal;
      for (const level of cal.levels) {
        const v = cal.verdicts[level];
        log(`CAL [${vp}] stroke-opacity ${level}: ` + cal.rings.map((r) => { const p = r.perLevel[level];
          return `${r.label}(${r.widthPx}px) rgb ${p.footRgb.join(',')} ${p.warm ? 'R>G' : 'G>=R'} (gold-stroke rgb ${p.goldRgb.join(',')}) goldLum ${p.goldLum} softer ${p.softerPct}%`; }).join(' | ') +
          ` => readable ${v.ok}/${cal.rings.length} (need ${v.need}) ${v.pass ? 'MEETS' : 'misses'}`);
      }
      const meeting = CALIBRATE.filter((l) => cal.verdicts[l] && cal.verdicts[l].pass).sort((x, y) => x - y);
      const restoredOk = cal.restoredAttrs.length === s0.crops.length && cal.restoredAttrs.every((v) => v !== null && Number(v) === shipped);
      const n = cal.noise;
      log(`CAL [${vp}] verdict: lowest --calibrate level meeting the rule (>= ${cal.verdicts[1].need}/${cal.rings.length} rings warm R>G and >= ${READ_SOFTER_MIN * 100}% softer) = ` +
        `${meeting.length ? meeting[0] : 'NONE'}; shipped ${shipped} ${cal.verdicts[shipped] && cal.verdicts[shipped].pass ? 'meets' : 'misses'}; attributes restored=${restoredOk}; ` +
        `noise floor override-vs-rendered ${n.overrideVsRendered ? n.overrideVsRendered.px + ' px, max ' + n.overrideVsRendered.maxDiff : 'n/a'}, ` +
        `restored-vs-rendered ${n.restoredVsRendered.px} px, max ${n.restoredVsRendered.maxDiff}; crops ${cal.montage} (${cal.montageLayout})`);
      summary.calibrationVerdict = { lowestMeeting: meeting.length ? meeting[0] : null, shipped, restoredOk };
      if (!restoredOk) gate('CAL', 'calibration restored the rendered ring attributes', false, `restored ${cal.restoredAttrs.join(',')} vs shipped ${shipped}`);
    }

    // ---- R4 one Crop Tree actively selected --------------------------------------------------------------------------------
    const target = s0.crops.find((c) => c.crown) || null;
    let r4 = null;
    if (target) {
      await selectAt(cdp, { id: target.treeId, x: target.crown.x, y: target.crown.y });
      const s1 = await ringState(cdp);
      await shot(cdp, BASELINE ? `baseline-crop-ring-selected-${vp}.png` : `softer-crop-ring-selected-${vp}.png`);
      const sel = s1.crops.find((c) => c.treeId === target.treeId && c.areaId === target.areaId);
      const others = s1.crops.filter((c) => c !== sel);
      // Close inspection: the previously crisp ring must return to the soft band (no stale strength).
      await closeInspection(cdp);
      const s2 = await ringState(cdp);
      r4 = { target: target.label + '@' + target.areaId, selected: s1.selected,
        selectedOpacity: sel && sel.ring ? sel.ring.strokeOpacity : null,
        others: others.map((c) => ({ label: c.label, areaId: c.areaId, strokeOpacity: c.ring ? c.ring.strokeOpacity : null })),
        afterDeselect: s2.crops.map((c) => ({ label: c.label, areaId: c.areaId, strokeOpacity: c.ring ? c.ring.strokeOpacity : null })),
        ringCountSelected: s1.rings.length, ringCountAfter: s2.rings.length, mapMode: s1.mapMode };
    }
    const r4Detail = r4 ? `selected ${r4.target} (store selection ${r4.selected ? r4.selected.label : 'none'}, mapMode ${r4.mapMode}) ring stroke-opacity ${r4.selectedOpacity}; ` +
      `others ${r4.others.map((o) => o.label + '=' + o.strokeOpacity).join(', ')}; after Close inspection ${r4.afterDeselect.map((o) => o.label + '=' + o.strokeOpacity).join(', ')}; ` +
      `ring count ${r4.ringCountSelected}/${r4.ringCountAfter}` : 'no Crop Tree available to select';
    if (BASELINE) baseline('R4', 'Selected Crop-Tree ring stroke-opacity (before)', r4Detail, r4);
    else {
      const inSoft = (v) => v !== null && v >= SOFT_MIN && v <= SOFT_MAX;
      const r4ok = Boolean(r4) && r4.selected && r4.selected.treeId === target.treeId && r4.selectedOpacity !== null && r4.selectedOpacity >= CRISP_MIN &&
        r4.others.every((o) => inSoft(o.strokeOpacity)) && r4.afterDeselect.every((o) => inSoft(o.strokeOpacity)) &&
        r4.ringCountSelected === s0.crops.length && r4.ringCountAfter === s0.crops.length;
      gate('R4', 'Selected Crop Tree crisp, others soft, no stale strength after Close inspection', r4ok, r4Detail + ` (crisp >= ${CRISP_MIN})`, r4);
    }

    // ---- R1 verdict (load + whole run) ---------------------------------------------------------------------------------------
    audit.collect();
    gate('R1', 'Fresh session load and run: zero console errors / CSP / 404-5xx',
      loadCounts.errors === 0 && loadCounts.csp === 0 && loadCounts.bad === 0 && audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0,
      `at load: console errors ${loadCounts.errors}, CSP ${loadCounts.csp}, 404/5xx ${loadCounts.bad}; whole run: console errors ${audit.issues.length}, CSP ${audit.csp.length}, 404/5xx ${audit.bad.length}`,
      { loadCounts, issues: audit.issues.slice(0, 5), csp: audit.csp.slice(0, 5), bad: audit.bad.slice(0, 5) });
  } catch (error) {
    const where = await evaluate(cdp, `JSON.stringify({ dialogs: [...document.querySelectorAll('dialog[open]')].map((d) => d.id),
      crowns: document.querySelectorAll('#crowns g[data-tree-id]').length, busy: document.documentElement.classList.contains('busy'),
      blank: document.getElementById('workspace')?.getAttribute('data-blank-start'),
      status: (document.getElementById('woodland-status') || document.getElementById('alert'))?.textContent?.slice(0, 200) || '' })`).catch(() => 'unavailable');
    gate('FATAL', 'driver', false, error.message + ' | page ' + where);
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  summary.finishedUtc = new Date().toISOString();
  summary.failures = failures;
  summary.passCount = Object.values(summary.gates).filter((g) => g.pass === true).length;
  summary.gateCount = Object.values(summary.gates).filter((g) => !g.baseline).length;
  writeFileSync(join(out, BASELINE ? `crop-ring-summary-baseline-${vp}.json` : `crop-ring-summary-${vp}.json`),
    JSON.stringify(summary, null, 2).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>'));
  log(`RESULT [${vp}] phase ${PHASE}: ${summary.passCount}/${summary.gateCount} gates passed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => { console.error('FATAL ' + error.message); process.exit(2); });
