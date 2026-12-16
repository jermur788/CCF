// CCF Multi 2D — Downy Birch & Common Alder Part 2 real-browser acceptance driver (Microsoft Edge over CDP).
// Modelled on tests/scots-pine-part2-ui/drive-scots-pine-part2.mjs. Phases:
//   main: New Woodland wet-valley preset (1,344 stems, locked picker, Wet Valley & Slope label), Year 0 birch and alder with
//         their crown sprites, the y-midpoint zone tint, the five lenses (no fourth column), the Downy birch inspector with its
//         bulk grade, mixed pine/birch/alder planting, Execute + Advance, then Save v3 through the UI.
//   load: a new server process loads the slot and verifies all three species, the shared wet-valley site and the lens readouts.
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertTutorialOpeningClosed, seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const tag = opt('tag', 'vp');
const mode = opt('mode', 'main'); // 'main' | 'load'
const width = Number(opt('width', '1280'));
const height = Number(opt('height', '720'));
const slotName = opt('slot', 'birch-alder-v3');
const url = opt('url');
const out = opt('out', '.');
const shots = opt('shots', '0') === '1';
const vpLabel = `[${width}x${height}]`;
const EDGE = process.env.EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const expectedPath = join(out, `${tag}-expected.json`);
const WET_VALLEY = 'Two-Zone (Wet Valley & Slope)';
const PRESET = 'fm-064-wet-valley-birch-alder-v1';

let failures = 0, passes = 0;
const log = (line) => console.log(line);
function check(ok, title) {
  if (ok) { passes++; log(`PASS ${vpLabel} ${tag}/${mode}: ${title}`); }
  else { failures++; log(`FAIL ${vpLabel} ${tag}/${mode}: ${title}`); }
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
  const profile = join(tmpdir(), 'ccf-birch-alder-edge-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const child = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${height}`,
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
    throw new Error('Edge did not expose a page target');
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
    if (await evaluate(cdp, 'Boolean(' + expression + ')').catch(() => false)) return true;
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
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center', inline: 'nearest' }); })()`);
  await sleep(80);
  const rect = await rectOf(cdp, selector);
  if (!rect || !rect.visible) throw new Error('cannot click ' + selector + ' (not visible)');
  await mouseClickAt(cdp, rect.x, rect.y);
}

async function pressKey(cdp, key) {
  const vk = key === 'Escape' ? 27 : key.toUpperCase().charCodeAt(0);
  const params = { key, code: key === 'Escape' ? 'Escape' : undefined, text: key.length === 1 ? key : undefined,
    windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
  await sleep(160);
}

async function setValue(cdp, selector, value, eventName = 'change') {
  await evaluate(cdp, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.value = ${JSON.stringify(value)};
    e.dispatchEvent(new Event(${JSON.stringify(eventName)}, { bubbles: true })); })()`);
  await sleep(120);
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
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !(e.params.entry.source === 'network' && /status of (400|409)/.test(e.params.entry.text || ''))) consoleIssues.push(e.params.entry.text);
      if (e.method === 'Network.responseReceived') {
        const st = e.params.response?.status;
        if (st === 404 || st >= 500) badNetwork.push(`${st} ${e.params.response?.url}`);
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
    const nodes = [window, document, document.getElementById('map'), document.getElementById('lens-bar'),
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

async function slotText(cdp, slotId) {
  return evaluate(cdp, `(() => { const e = document.querySelector('[data-extension-slot="${slotId}"]');
    return e ? { live: e.getAttribute('data-slot-live'), text: e.textContent } : null; })()`);
}

// Clicks a visible living crown (or a crown in the pick list) until the inspector names the requested species.
async function selectSpecies(cdp, laneId, speciesId, label) {
  const target = await evaluate(cdp, `(() => {
    const crowns = [...document.querySelectorAll('use.crown-art[data-species="${speciesId}"]')];
    const sized = crowns.map((c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; })
      .filter((c) => c.w > 6 && c.x > 40 && c.y > 140 && c.x < window.innerWidth - 40 && c.y < window.innerHeight - 40);
    return sized.length > 0 ? sized[Math.floor(sized.length / 2)] : null; })()`);
  if (!target) throw new Error('no visible ' + speciesId + ' crown in ' + laneId);
  await mouseClickAt(cdp, target.x, target.y);
  await waitFor(cdp, "!document.getElementById('inspector-body').hidden || !document.getElementById('overlap').hidden", 'a tree selected');
  const role = await evaluate(cdp, "document.getElementById('insp-role').textContent");
  if (!role.includes(label)) {
    const pick = await evaluate(cdp, `(() => { const li = [...document.querySelectorAll('#overlap-list li')].find((l) => l.textContent.includes(${JSON.stringify(label)}));
      return li ? li.querySelector('[data-pick]').getAttribute('data-pick') : null; })()`);
    if (!pick) throw new Error('clicked crown did not select a ' + label + ': ' + role);
    await click(cdp, `[data-pick="${pick}"]`);
  }
  await waitFor(cdp, `document.getElementById('insp-role').textContent.includes(${JSON.stringify(label)})`, label + ' selected');
  return evaluate(cdp, "document.getElementById('insp-id').textContent.trim()");
}

// A planting point in the brightest full interior ground cell of the lane, in screen pixels, >= 1.3 m from every living stem.
async function brightPlantingPoint(cdp, laneId, avoid = []) {
  return evaluate(cdp, `(async () => {
    const p = await (await fetch('api/multi/stand?lanes=${laneId}', { cache: 'no-store', credentials: 'omit' })).json();
    const area = p.stage4.areas[0];
    const rows = area.groundCompact || (area.ground || []).map((g) => [g.column, g.row, g.centreXM, g.centreZM, g.centreU, g.centreV, g.clippedAreaM2, g.lightIndex]);
    const map = document.getElementById('map');
    const ctm = map.getScreenCTM();
    const scale = ctm.a;
    const g = document.querySelector('g[data-lane-crowns="${laneId}"]');
    const m = g ? /translate\\(([-\\d.]+)[ ,]+([-\\d.]+)\\)/.exec(g.getAttribute('transform') || '') : null;
    const offX = m ? Number(m[1]) : 0, offY = m ? Number(m[2]) : 0;
    const stems = [...document.querySelectorAll('use.crown-art')].map((c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const reservedRows = ${JSON.stringify(avoid.map((p) => p.row))};
    const need = 1.3 * scale;
    const cells = rows.filter((r) => r[6] >= 6.2 && reservedRows.every((row) => Math.abs(row - r[1]) >= 2)).sort((a, b) => b[7] - a[7]);
    for (const r of cells) {
      for (const dy of [0, -0.6, 0.6, -0.9, 0.9]) for (const dx of [0, -0.6, 0.6, -0.9, 0.9]) {
        const pt = map.createSVGPoint();
        pt.x = r[4] + offX + dx; pt.y = r[5] + offY + dy;
        const s = pt.matrixTransform(ctm);
        if (s.x < 60 || s.y < 160 || s.x > window.innerWidth - 60 || s.y > window.innerHeight - 60) continue;
        if (stems.every((q) => (q.x - s.x) * (q.x - s.x) + (q.y - s.y) * (q.y - s.y) >= need * need)) return { x: s.x, y: s.y, light: r[7], row: r[1], cell: r[0] + ',' + r[1] };
      }
    }
    return null; })()`);
}

async function runMainPhase(cdp) {
  const audit = makeAuditor(cdp);
  audit.collect(true);
  check(audit.initialOk() >= 18 && audit.badNetwork.length === 0 && audit.consoleIssues.length === 0,
    `BA2-UI-01 initial /multi load clean (${audit.initialOk()} HTTP 200 assets, console=${audit.consoleIssues.length}, net=${audit.badNetwork.length})`);

  // 1. New Woodland: the wet-valley preset is offered and previews its own site, stems and species.
  await click(cdp, '#woodland-open');
  await waitFor(cdp, "document.getElementById('woodland-dialog').open && document.getElementById('wc-preset-" + PRESET + "') !== null",
    'New Woodland lists the wet-valley preset');
  const presetTitle = await evaluate(cdp, `(() => { const row = document.querySelector('#wc-preset-${PRESET}');
    return row ? row.closest('label, li, div')?.textContent || row.textContent || '' : ''; })()`);
  check(presetTitle.includes('Wet Valley & Slope') && presetTitle.includes('Downy Birch') && presetTitle.includes('Common Alder') &&
    presetTitle.includes('Sitka'),
    `BA2-UI-02 New Woodland offers the wet-valley preset and its title names the Sitka share too (${presetTitle.slice(0, 120)})`);
  await click(cdp, `#wc-preset-${PRESET}`);
  await waitFor(cdp, `document.getElementById('woodland-site-moisture').disabled &&
    document.querySelector('[data-preview-site]') !== null`, 'wet-valley preset locks the picker and previews its site');
  const preview = await evaluate(cdp, "document.getElementById('woodland-preview').textContent");
  check(/1344 living stems/.test(preview) && preview.includes(WET_VALLEY) && /\d+ Downy birch and \d+ Common alder/.test(preview) &&
    preview.includes(' Bi') && preview.includes(' Al'),
    `BA2-UI-03 wet-valley preset previews 1,344 stems, the site label, both species and their lane counts (${preview.slice(0, 260)})`);
  await click(cdp, '#woodland-economy');
  await click(cdp, '#woodland-create');
  await waitFor(cdp, "!document.getElementById('woodland-dialog').open && document.getElementById('year-value').textContent.trim() === '0'",
    'new wet-valley woodland at Year 0', 60000);
  await sleep(500);
  await shot(cdp, 'wet-valley-year0');

  // 2. Year 0: both species, the Core site label, the crown sprites and the y-midpoint zone tint.
  const laneA = await standLane(cdp, 'MA-A');
  const ba = laneA.ecology?.birchAlder;
  const speciesA = laneA.ecology?.speciesByTreeId || {};
  const treesA = laneA.view.areas[0].trees.filter((t) => t.isLiving);
  const birchA = treesA.filter((t) => speciesA[t.treeId] === 'downy-birch').length;
  const alderA = treesA.filter((t) => speciesA[t.treeId] === 'common-alder').length;
  check(Boolean(ba) && ba.site.wholeStandLabel === WET_VALLEY && ba.site.mode === 'WetValleyAndSlope' &&
    ba.species.find((s) => s.speciesId === 'downy-birch').livingAdults > 0 &&
    ba.species.find((s) => s.speciesId === 'common-alder').livingAdults > 0,
    `BA2-UI-04 Year 0 has Downy birch (${ba?.species.find((s) => s.speciesId === 'downy-birch').livingAdults} woodland) and Common alder ` +
    `(${ba?.species.find((s) => s.speciesId === 'common-alder').livingAdults}); site "${ba?.site.wholeStandLabel}"`);
  check(birchA > 0 && alderA > 0, `BA2-UI-05 lane A carries ${birchA} birch and ${alderA} alder crowns`);
  const overview = (await fetchJson(cdp, 'api/multi/stand')).payload;
  const totalStems = (overview?.areas || []).reduce((s, a) => s + (a.minimapStems ? a.minimapStems.length : 0), 0);
  const minimap = (overview?.areas || []).flatMap((a) => (a.minimapStems || []).map((s) => s.s));
  const birchCodes = minimap.filter((code) => code === 4).length;
  const alderCodes = minimap.filter((code) => code === 5).length;
  const otherCodes = minimap.filter((code) => code !== 0 && code !== 4 && code !== 5).length;
  check(totalStems === 1344 && birchCodes === ba.species.find((s) => s.speciesId === 'downy-birch').livingAdults &&
    alderCodes === ba.species.find((s) => s.speciesId === 'common-alder').livingAdults && otherCodes === 0,
    `BA2-UI-05b whole woodland ${totalStems} stems (1,344 expected); the minimap codes ${birchCodes} birch and ${alderCodes} alder stems distinctly, ${otherCodes} other`);
  await waitFor(cdp, "document.querySelectorAll('use.crown-art[data-species=\"downy-birch\"]').length > 0", 'birch crowns rendered');
  const sprites = await evaluate(cdp, `(() => {
    const pick = (id) => [...document.querySelectorAll('use.crown-art[data-species="' + id + '"]')];
    const birch = pick('downy-birch'), alder = pick('common-alder');
    const rotations = new Set([...birch, ...alder].map((u) => (u.getAttribute('transform') || '').split(' ')[0]));
    return { birch: birch.length, alder: alder.length, hrefs: [...new Set([...birch, ...alder].map((u) => u.getAttribute('href')))],
      circular: [...birch, ...alder].every((u) => u.getAttribute('width') === u.getAttribute('height')), rotations: rotations.size }; })()`);
  check(sprites.birch > 0 && sprites.alder > 0 && sprites.hrefs.includes('#ccf-birch') && sprites.hrefs.includes('#ccf-alder') &&
    sprites.circular && sprites.rotations > 5,
    `BA2-UI-06 straight-down birch/alder crown sprites (${sprites.birch} / ${sprites.alder} drawn, ${sprites.rotations} stable rotations)`);
  const woodland = await evaluate(cdp, `({ label: document.querySelector('[data-site-label]')?.textContent || '',
    zones: document.querySelectorAll('[data-moisture-zone]').length, edge: document.querySelectorAll('[data-moisture-edge]').length,
    vertical: [...document.querySelectorAll('[data-moisture-edge]')].every((l) => l.getAttribute('x1') === l.getAttribute('x2')),
    chips: [...document.querySelectorAll('#legend-compact-items [data-legend-chip]')].map((c) => c.getAttribute('data-legend-chip')),
    cols: getComputedStyle(document.getElementById('workspace')).gridTemplateColumns.split(' ').filter(Boolean).length })`);
  check(woodland.label === WET_VALLEY && woodland.zones >= 2 && woodland.edge >= 1 && !woodland.vertical,
    `BA2-UI-07 Woodland lens: the label, ${woodland.zones} zone tints and ${woodland.edge} horizontal y-midpoint edge(s)`);
  check(woodland.chips.includes('birch') && woodland.chips.includes('alder') && woodland.chips.includes('moisture-zones') && woodland.cols === 2,
    `BA2-UI-08 legend chips [${woodland.chips.join(', ')}], ${woodland.cols} columns (no fourth column)`);

  // 3. Five lenses carry the live Core native broadleaf readouts; switching them adds no listeners.
  const listenersBefore = await listenerCount(cdp);
  await setLens(cdp, 'trees');
  const treesSlot = await slotText(cdp, 'birch-alder-profiles');
  check(treesSlot?.live === 'true' && treesSlot.text.includes('Downy birch: ') && treesSlot.text.includes('Common alder: ') &&
    treesSlot.text.includes('from 30 cm DBH') && treesSlot.text.includes('heart-rot inspection from age 50') &&
    treesSlot.text.includes('Quality stem — no local specialist buyer') && treesSlot.text.includes('€42 per green tonne'),
    'BA2-UI-09 Trees lens: live birch/alder profile slot with counts, the Core quality-stem triggers and the Core timber rule');
  await setLens(cdp, 'regeneration');
  const regenSlot = await slotText(cdp, 'birch-alder-planting');
  check(regenSlot?.live === 'true' && regenSlot.text.includes('Downy birch (€0.95/tree)') && regenSlot.text.includes('Common alder (€0.95/tree)') &&
    regenSlot.text.includes(WET_VALLEY),
    'BA2-UI-10 Regeneration lens: plantable native species at EUR 0.95/tree and the site label');
  const moistureSlot = await slotText(cdp, 'soil-moisture-overlay');
  check(moistureSlot?.live === 'true' && moistureSlot.text.includes('Site: ' + WET_VALLEY) &&
    moistureSlot.text.includes('Downy birch — ') && moistureSlot.text.includes('Common alder — ') && moistureSlot.text.includes('Scots pine — '),
    'BA2-UI-11 Regeneration lens: one site overlay shows pine, birch and alder modifiers from Core');
  await setLens(cdp, 'harvesting');
  await setLens(cdp, 'habitat');
  await setLens(cdp, 'woodland');
  let slowest = 0;
  for (const lens of ['trees', 'regeneration', 'harvesting', 'habitat', 'woodland']) {
    const t0 = Date.now();
    await setLens(cdp, lens);
    slowest = Math.max(slowest, Date.now() - t0);
  }
  const listenersAfter = await listenerCount(cdp);
  const cols = await evaluate(cdp, "getComputedStyle(document.getElementById('workspace')).gridTemplateColumns.split(' ').filter(Boolean).length");
  check(listenersAfter === listenersBefore && cols === 2,
    `BA2-UI-12 no leaked listeners across lens cycles (${listenersBefore} → ${listenersAfter}); still ${cols} columns`);
  log(`INFO ${vpLabel} slowest lens switch ${slowest} ms`);

  // 4. The birch inspector: Core growth window, pruning and the one bulk figure with the honest note.
  await setLens(cdp, 'trees');
  const birchId = await selectSpecies(cdp, 'MA-A', 'downy-birch', 'Downy birch');
  await waitFor(cdp, "document.getElementById('insp-facts').textContent.includes('Timber grade now')", 'birch inspector Core detail');
  const insp = await evaluate(cdp, "document.getElementById('insp-facts').textContent");
  check(insp.includes('Site moisture') && insp.includes('Wet moving-water alluvial') && insp.includes('Downy birch growth') &&
    insp.includes('Timber grade now') && /€42\/t/.test(insp),
    `BA2-UI-13 inspector shows ${birchId} site moisture, growth window and the EUR 42/t bulk grade from Core`);
  await shot(cdp, 'birch-inspector');

  // 5. Plant menu: both native species with the EUR 0.95 sapling, then a real Work Plan quote line.
  await setLens(cdp, 'regeneration');
  await click(cdp, '#mode-plant');
  await waitFor(cdp, "!document.getElementById('plant-panel').hidden && !document.getElementById('plant-species-birch').hidden && " +
    "!document.getElementById('plant-species-alder').hidden", 'Plant menu offers both native species');
  await setValue(cdp, '#plant-species', 'downy-birch');
  const plantNote = await evaluate(cdp, "document.getElementById('plant-species-note').textContent");
  check(plantNote.includes('€0.95/tree') && plantNote.includes('8-year shelter') && plantNote.includes(WET_VALLEY),
    'BA2-UI-14 Plant menu: Downy birch with the Core EUR 0.95 sapling, 8-year shelter and site note');
  const point = await brightPlantingPoint(cdp, 'MA-A');
  if (!point) throw new Error('no free planting point in MA-A');
  log(`INFO ${vpLabel} planting in the brightest free interior cell ${point.cell} (Core light ${Number(point.light).toFixed(3)})`);
  await mouseClickAt(cdp, point.x, point.y);
  await waitFor(cdp, "document.getElementById('draft-plant-preview') !== null", 'draft planting point placed');
  await click(cdp, '#plant-opt-shelter');
  await click(cdp, '#plant-opt-spot');
  await click(cdp, '#plant-queue');
  await waitFor(cdp, "document.getElementById('plant-result').textContent.includes('Queued 3 pending orders')", 'Plant + Shelter + SpotClear queued');
  const queued = await evaluate(cdp, `(() => ({ text: document.getElementById('plant-result').textContent,
    orders: [...document.getElementById('side').querySelectorAll('[data-planting-remove]')].length }))()`);
  check(/Queued 3 pending orders/.test(queued.text) && /Downy birch/.test(queued.text) && queued.orders >= 3,
    `BA2-UI-15 Downy birch Plant + 8-year Shelter + ~1 m2 SpotClear queued through the Plant menu (${queued.orders} removable order row(s) listed)`);
  await click(cdp, '#plant-opt-shelter');
  await click(cdp, '#plant-opt-spot');
  const used = [point];
  for (const [id, label] of [['scots-pine', 'Scots pine'], ['common-alder', 'Common alder']]) {
    await setValue(cdp, '#plant-species', id);
    const next = await brightPlantingPoint(cdp, 'MA-A', used);
    if (!next) throw new Error('no free planting point for ' + label);
    used.push(next);
    log('INFO ' + vpLabel + ' planting ' + label + ' in open row ' + next.row);
    await mouseClickAt(cdp, next.x, next.y);
    await waitFor(cdp, "document.getElementById('draft-plant-preview') !== null", label + ' draft planting point placed');
    await click(cdp, '#plant-queue');
    await waitFor(cdp, "document.getElementById('plant-result').textContent.includes('Queued 1 pending order') && " +
      'document.getElementById("plant-result").textContent.includes(' + JSON.stringify(label) + ')', label + ' queued');
  }
  const mixedOrders = await evaluate(cdp, "document.getElementById('side').querySelectorAll('[data-planting-remove]').length");
  check(mixedOrders >= 5, 'BA2-UI-15b Scots pine, Downy birch and Common alder queued in the same woodland');
  await pressKey(cdp, 'Escape');
  await pressKey(cdp, 'W');
  await waitFor(cdp, "document.getElementById('side').textContent.includes('Downy birch sapling')", 'economy quote lists the birch sapling', 20000);
  const quote = await evaluate(cdp, "document.getElementById('side').textContent");
  check(['Downy birch sapling (€0.95)', 'Common alder sapling (€0.95)', 'Scots pine sapling (€0.45)'].every((line) => quote.includes(line)),
    'BA2-UI-16 Economy quote shows the three species-specific Core sapling material lines');

  // 6. Approve, Execute, Advance.
  await click(cdp, '#approve');
  await waitFor(cdp, "!document.getElementById('approved-box').hidden", 'plan approved', 30000);
  await click(cdp, '#execute');
  // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); fail if any modal opens.
  await waitFor(cdp, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL);
  await waitFor(cdp, "document.getElementById('approved-box').hidden && document.getElementById('receipt').textContent.length > 0", 'executed', 40000);
  await click(cdp, '#advance');
  await waitFor(cdp, "document.getElementById('year-value').textContent.trim() === '1'", 'advanced to Year 1', 60000);
  await sleep(500);
  const lane1 = await standLane(cdp, 'MA-A');
  const ba1 = lane1.ecology.birchAlder;
  const planted = (lane1.ecology.planted || []).find((j) => j.speciesId === 'downy-birch');
  const mixedSaplings = (lane1.ecology.planted || []).filter((j) => ['scots-pine', 'downy-birch', 'common-alder'].includes(j.speciesId));
  check(mixedSaplings.length === 3 && mixedSaplings.every((j) => j.lastAssessmentYear === 1) &&
    lane1.ecology.scotsPine.accounts.length === 1 && lane1.ecology.scotsPine.site.wholeStandLabel === ba1.site.wholeStandLabel,
    'BA2-UI-17b Year 1 assessed all three planted species and both readouts show the same site');
  const assessed = Boolean(planted) && planted.lastAssessmentYear === 1;
  const truthful = assessed && (planted.isActive ? planted.heightM > 0.6 : ['light', 'vegetation', 'establishment'].includes(planted.deathCause));
  check(truthful && ba1.accounts.length === 1 && ba1.site.wholeStandLabel === WET_VALLEY,
    `BA2-UI-17 Year 1: planted birch ${planted?.juvenileId} (cell light ${Number(point.light).toFixed(3)}) ` +
    `${planted?.isActive ? 'grew 0.60 → ' + planted.heightM.toFixed(2) + ' m' : 'died: ' + planted?.deathCause}; first native account recorded`);
  if (planted && planted.isActive) await waitFor(cdp, "document.querySelector('.planted-pj[data-species=\"downy-birch\"]') !== null", 'planted birch drawn');

  // 7. Save v3 through the UI.
  await click(cdp, '#saves-open');
  await waitFor(cdp, "document.getElementById('saves-dialog').open", 'saves dialog');
  await typeInto(cdp, '#save-slot', slotName);
  await click(cdp, '#save-do');
  await waitFor(cdp, `document.getElementById('saves-status').textContent.includes(${JSON.stringify('Saved "' + slotName + '"')})`, 'Save v3 committed', 30000);
  await click(cdp, '#saves-close');
  // The slot is listed on reopening: the save is discoverable, not just a status line.
  await click(cdp, '#saves-open');
  await waitFor(cdp, `document.getElementById('saves-dialog').open && document.querySelector('[data-load="${slotName}"]') !== null`,
    'the saved slot is listed again', 20000);
  const slotRow = await evaluate(cdp, `Boolean(document.querySelector('[data-load="${slotName}"]'))`);
  check(slotRow, `BA2-UI-18 Save v3 slot ${slotName} committed and listed by this process`);
  await click(cdp, '#saves-close');

  writeFileSync(expectedPath, JSON.stringify({
    birchAdults: ba1.species.find((s) => s.speciesId === 'downy-birch').livingAdults,
    alderAdults: ba1.species.find((s) => s.speciesId === 'common-alder').livingAdults,
    plantedBirchId: planted.juvenileId, plantedActive: planted.isActive, plantedHeightM: planted.heightM,
    plantedDeathCause: planted.deathCause || null, accounts: ba1.accounts.length, recruits: ba1.recruits.length,
    mixedSaplings: mixedSaplings.map((j) => [j.juvenileId, j.speciesId, j.lastAssessmentYear, j.isActive, j.heightM]),
  }, null, 2));

  const end = await evaluate(cdp, `({ noHScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
    cols: getComputedStyle(document.getElementById('workspace')).gridTemplateColumns.split(' ').filter(Boolean).length })`);
  audit.collect();
  check(end.noHScroll && end.cols === 2 && audit.consoleIssues.length === 0 && audit.badNetwork.length === 0,
    `BA2-UI-19 main phase: zero console errors and zero 404/5xx (console=${audit.consoleIssues.length}${audit.consoleIssues.length ? ' ' + audit.consoleIssues[0] : ''}, net=${audit.badNetwork.length}${audit.badNetwork.length ? ' ' + audit.badNetwork[0] : ''}), no horizontal scroll, ${end.cols} columns`);
}

async function runLoadPhase(cdp) {
  const expected = JSON.parse(readFileSync(expectedPath, 'utf8'));
  const audit = makeAuditor(cdp);
  audit.collect(true);
  await click(cdp, '#saves-open');
  await waitFor(cdp, `document.getElementById('saves-dialog').open && document.querySelector('[data-load="${slotName}"]') !== null`, 'fresh server lists the slot');
  await click(cdp, `[data-load="${slotName}"]`);
  await waitFor(cdp, "!document.getElementById('load-confirm').hidden", 'load confirmation');
  await click(cdp, '#load-do');
  await waitFor(cdp, "!document.getElementById('saves-dialog').open && document.getElementById('year-value').textContent.trim() === '1'", 'Save v3 restored in a new process', 60000);
  await sleep(500);
  const lane = await standLane(cdp, 'MA-A');
  const ba = lane.ecology.birchAlder;
  const planted = (lane.ecology.planted || []).find((j) => j.juvenileId === expected.plantedBirchId);
  check(Boolean(ba) && ba.site.wholeStandLabel === WET_VALLEY &&
    ba.species.find((s) => s.speciesId === 'downy-birch').livingAdults === expected.birchAdults &&
    ba.species.find((s) => s.speciesId === 'common-alder').livingAdults === expected.alderAdults,
    `BA2-UI-20 after restart: the wet-valley site and ${ba?.species.find((s) => s.speciesId === 'downy-birch').livingAdults} birch / ` +
    `${ba?.species.find((s) => s.speciesId === 'common-alder').livingAdults} alder adults persist`);
  check(Boolean(planted) && planted.speciesId === 'downy-birch' && planted.isActive === expected.plantedActive &&
    planted.heightM === expected.plantedHeightM && (planted.deathCause || null) === expected.plantedDeathCause &&
    ba.accounts.length === expected.accounts && ba.recruits.length === expected.recruits,
    `BA2-UI-21 after restart: planted birch ${planted?.juvenileId}, ${ba?.accounts.length} account(s) and ${ba?.recruits.length} recruit(s) persist`);
  const restoredSaplings = (lane.ecology.planted || []).filter((j) => ['scots-pine', 'downy-birch', 'common-alder'].includes(j.speciesId))
    .map((j) => [j.juvenileId, j.speciesId, j.lastAssessmentYear, j.isActive, j.heightM]);
  check(JSON.stringify(restoredSaplings) === JSON.stringify(expected.mixedSaplings) &&
    lane.ecology.scotsPine.site.wholeStandLabel === ba.site.wholeStandLabel && lane.ecology.scotsPine.accounts.length === 1,
    'BA2-UI-21b all three sapling outcomes and the shared site survive a fresh-process load');
  await setLens(cdp, 'regeneration');
  const regen = await slotText(cdp, 'birch-alder-planting');
  check(regen?.live === 'true' && regen.text.includes(WET_VALLEY), 'BA2-UI-22 restored Regeneration lens shows the live native readout');
  await setLens(cdp, 'trees');
  const treesSlot = await slotText(cdp, 'birch-alder-profiles');
  check(treesSlot?.live === 'true' && treesSlot.text.includes('Downy birch: '), 'BA2-UI-23 restored Trees lens shows the live native profile');
  audit.collect();
  check(audit.consoleIssues.length === 0 && audit.badNetwork.length === 0,
    `BA2-UI-24 load phase: zero console errors and zero 404/5xx (console=${audit.consoleIssues.length}, net=${audit.badNetwork.length})`);
}

async function main() {
  const { cdp, child, profile } = await launch();
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await seedTutorialOpeningNone(cdp);
    await setViewport(cdp, width, height);
    await cdp.send('Page.navigate', { url });
    await waitFor(cdp, "document.getElementById('year-value') && document.getElementById('year-value').textContent.trim() !== '–'", 'the /multi page to render', 40000);
    await sleep(300);
    await assertTutorialOpeningClosed(cdp, 'birch-alder first load');
    if (mode === 'load') await runLoadPhase(cdp);
    else await runMainPhase(cdp);
  } catch (err) {
    failures++;
    log(`FAIL ${vpLabel} ${tag}/${mode}: FATAL ${String(err && err.message || err).slice(0, 600)}`);
    try { await shot(cdp, 'fatal'); } catch { /* ignore */ }
  } finally {
    cdp.close();
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  log(`SUMMARY ${vpLabel} ${tag}/${mode}: ${passes} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
