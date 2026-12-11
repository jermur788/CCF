// Universal multirack 14 m / entrance packet: real-browser check through the Woodland Builder (headless Microsoft Edge over
// CDP, Windows node, against a running WSL build of the simulator; it starts no server itself).
//   node edge-umr14-check.mjs <http://127.0.0.1:PORT/s/<capability>/multi> <screenshot folder> [WxH] [log file]
// Per stand (2-rack 40x40, 3-Rack Mixed Showcase 60x80, custom 4-rack 60x80, 5-Rack Sitka Plantation 80x80):
//   - builder: Racks slider max follows Core's cap for the width (40->2, 60->4, 80->5, 120->8) and a narrower width steps the
//     rack count down with the quiet note; the bird's-eye SVG draws N-1 corridor strips and the entrance path on the gateway one;
//   - API: stage4.extractionCorridors has N-1 entries equal to recipe.surroundAnchors.extractionCorridors;
//   - 2.5D: the surround draws N-1 cleared rack strips at those corridors, the hedge opening, gate and access track sit on the
//     gateway corridor centre line (<= 1e-6 m), no hedge plant in the opening and no living tree inside the gateway span;
//   - whole run: zero console errors / exceptions and zero HTTP 404 / 5xx responses.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2];
const shots = process.argv[3];
const [vw, vh] = (process.argv[4] || '1920x1080').split('x').map(Number);
const logFile = process.argv[5] || null;
const lines = [];
const log = (line) => { const s = String(line).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/'); lines.push(s); process.stdout.write(s + '\n'); };
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = mkdtempSync(join(tmpdir(), 'ccf-umr14-edge-'));
const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
  '--disable-extensions', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let port = null;
for (let i = 0; i < 100 && !port; i++) { await sleep(200); const f = join(profile, 'DevToolsActivePort'); if (existsSync(f)) port = Number(readFileSync(f, 'utf8').split('\n')[0]); }
const page = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map();
const consoleErrors = [], httpBad = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'assert'))
    consoleErrors.push('console.' + m.params.type + ': ' + (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') consoleErrors.push('log: ' + m.params.entry.text.slice(0, 300) + ' ' + (m.params.entry.url || ''));
  if (m.method === 'Network.responseReceived' && (m.params.response.status === 404 || m.params.response.status >= 500))
    httpBad.push(m.params.response.status + ' ' + m.params.response.url);
});
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result && r.result.result ? r.result.result.value : undefined;
};
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64')); log('screenshot ' + name); };
const waitFor = async (expr, ms = 20000) => { for (let t = 0; t < ms; t += 250) { if (await evaluate(expr).catch(() => false)) return true; await sleep(250); } return false; };
let failed = 0, passed = 0;
const ok = (cond, label) => { log((cond ? 'PASS ' : 'FAIL ') + label); if (cond) passed += 1; else failed += 1; };
const tag = vw + 'x' + vh;
const ADAPTER = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href))";

const dismissIntro = async () => {
  for (let i = 0; i < 10; i++) {
    const done = await evaluate("(() => { const d = document.getElementById('intro-screen'); if (!d || !d.open) return true; const b = [...d.querySelectorAll('[data-intro-next], [data-intro-begin]')].filter(x => !x.closest('[hidden]')); if (b[0]) b[0].click(); return false; })()");
    if (done) return;
    await sleep(700);
  }
};
const set = (id, v) => evaluate("(() => { const n = document.getElementById('" + id + "'); n.value = " + JSON.stringify(String(v)) + "; n.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");
const builderReady = "document.getElementById('demo1-builder').open && !document.getElementById('demo1-create').disabled";
const openBuilder = async () => {
  await evaluate("document.getElementById('woodland-open').click()");
  return waitFor(builderReady, 20000);
};

const CASES = [
  { name: '2-rack 40x40 (2-Rack Practice Wood)', preset: 'practice-wood-2', W: 40, L: 40, n: 2, cap: 2 },
  { name: '3-Rack Mixed Showcase 60x80', preset: 'mixed-showcase-3', W: 60, L: 80, n: 3, cap: 4 },
  { name: '4-rack custom 60x80', preset: 'mixed-showcase-3', W: 60, L: 80, n: 4, cap: 4, racks: 4 },
  { name: '5-Rack Sitka Plantation 80x80', preset: 'sitka-plantation-5', W: 80, L: 80, n: 5, cap: 5 },
];

try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await waitFor("Boolean(document.getElementById('woodland-open'))");
  await sleep(2500);
  await dismissIntro();
  await sleep(500);

  // ---- Builder: dynamic Racks cap --------------------------------------------------------------------------------------------
  ok(await openBuilder(), tag + ' builder open with Preset 1 previewed');
  const capRead = () => evaluate("({ max: document.getElementById('demo1-racks-range').max, boxMax: document.getElementById('demo1-racks').max, racks: document.getElementById('demo1-racks').value, note: (document.getElementById('demo1-racks-note') || {}).textContent || '', noteShown: Boolean(document.getElementById('demo1-racks-note') && !document.getElementById('demo1-racks-note').hidden) })");
  for (const [w, cap] of [[40, 2], [60, 4], [80, 5], [120, 8]]) {
    await set('demo1-width-range', w);
    await sleep(150);
    const c = await capRead();
    ok(c.max === String(cap) && c.boxMax === String(cap), tag + ' width ' + w + ' m: Racks slider max ' + c.max + ' (box ' + c.boxMax + '), want ' + cap);
  }
  await set('demo1-racks-range', 8);
  await sleep(150);
  await set('demo1-width-range', 60);
  await sleep(200);
  const stepped = await capRead();
  ok(stepped.racks === '4' && stepped.max === '4' && stepped.noteShown && /Racks reduced from 8 to 4: at 60 m wide, each management rack needs at least 14 m\./.test(stepped.note),
    tag + ' 120 m / 8 racks -> 60 m: racks stepped to ' + stepped.racks + ', note "' + stepped.note + '"');
  ok(await waitFor(builderReady, 15000), tag + ' stepped-down 60 m / 4 racks previews and Create is enabled');
  await set('demo1-racks-range', 3);
  await sleep(150);
  ok(!(await capRead()).noteShown, tag + ' the note clears on the next rack change');

  for (const [ci, C] of CASES.entries()) {
    const T = tag + ' [' + C.name + ']';
    if (ci > 0) ok(await openBuilder(), T + ' builder reopened');
    await evaluate("document.querySelector('[data-d1-preset=\"" + C.preset + "\"]').click()");
    await sleep(200);
    if (C.racks) await set('demo1-racks-range', C.racks);
    ok(await waitFor(builderReady + " && document.getElementById('demo1-racks').value === '" + C.n + "' && document.querySelectorAll('#demo1-plan [data-d1-corridor]').length === " + (C.n - 1), 20000),
      T + ' previewed: ' + C.n + ' racks, ' + (C.n - 1) + ' corridor strips on the plan');
    const plan = await evaluate(`(() => {
      const strips = [...document.querySelectorAll('#demo1-plan [data-d1-corridor]')];
      const gate = document.querySelector('#demo1-plan [data-d1-entrance="true"]');
      const line = gate ? document.querySelector('#demo1-plan [data-d1-corridor-line="' + gate.getAttribute('data-d1-corridor') + '"]') : null;
      const path = document.querySelector('#demo1-plan [data-d1="entrance-path"]');
      const posts = [...document.querySelectorAll('#demo1-plan [data-d1="gateway-post"]')].map((p) => Number(p.getAttribute('cx')));
      return { strips: strips.length, entrances: document.querySelectorAll('#demo1-plan [data-d1-entrance="true"]').length,
        lineX: line ? Number(line.getAttribute('x1')) : null, pathMid: path ? Number(path.getAttribute('x')) + Number(path.getAttribute('width')) / 2 : null,
        postMid: posts.length === 2 ? (posts[0] + posts[1]) / 2 : null, max: document.getElementById('demo1-racks-range').max,
        rackCentreLines: document.querySelectorAll('#demo1-plan .d1-plan-rackline').length };
    })()`);
    ok(plan.strips === C.n - 1 && plan.entrances === 1 && Math.abs(plan.lineX - plan.pathMid) <= 0.011 && Math.abs(plan.postMid - plan.lineX) <= 0.011 && plan.max === String(C.cap) && plan.rackCentreLines === C.n - 1,
      T + ' plan: ' + plan.strips + ' strips, entrance corridor line x ' + plan.lineX + ' = path ' + plan.pathMid + ' = posts ' + plan.postMid + ', slider max ' + plan.max);
    if (vw === 1920) {
      await evaluate("document.getElementById('demo1-plan').scrollIntoView({ block: 'center' })");
      await shot('umr14-plan-' + C.W + 'x' + C.L + '-' + C.n + '-' + tag + '.png');
    }

    await evaluate("document.getElementById('demo1-create').click()");
    await sleep(800);
    if (await evaluate("!document.getElementById('demo1-unsaved').hidden")) await evaluate("document.getElementById('demo1-replace').click()");
    ok(await waitFor("!document.getElementById('demo1-builder').open", 30000), T + ' woodland created');
    const ready = await waitFor(`(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics(); return Boolean(d && d.surround && d.surround.rackStrips && d.surround.rackStrips.drawn && d.surround.footprint && Math.abs(d.surround.footprint.maxXM - ${C.W}) < 0.01 && d.surround.rackStrips.strips === ${C.n - 1}); })()`, 90000);
    const api = await evaluate("fetch('api/multi/view').then(r => r.json()).then(p => ({ corr: p.stage4 && p.stage4.extractionCorridors, anchors: p.recipe && p.recipe.surroundAnchors, areas: p.view.areas.map(a => ({ id: a.areaId, trees: a.trees.filter(t => t.isLiving).map(t => t.xm) })) }))");
    const d = await evaluate(`(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics(); const s = d.surround;
      return { rackStrips: s.rackStrips, entryGate: s.entryGate ? { xM: s.entryGate.xM, zM: s.entryGate.zM } : null, trackRuts: s.trackRuts ? { runsOnto: s.trackRuts.runsOnto } : null,
        entrance: s.perimeterHedge.entrance, roadLine: s.accessRoad ? s.accessRoad.line : null, roadWidth: s.accessRoad ? s.accessRoad.widthM : null,
        groundCorridor: d.ground && d.ground.corridor ? { available: d.ground.corridor.available, centreXM: d.ground.corridor.centreXM, drawnModules: d.ground.corridor.drawnModules, reason: d.ground.corridor.reason } : null }; })()`);
    const corr = api.corr || [];
    const anc = api.anchors;
    const want = (corr.length - 1) >> 1;
    const gc = corr[want] || {};
    ok(ready && corr.length === C.n - 1 && JSON.stringify(anc.extractionCorridors) === JSON.stringify(corr),
      T + ' API stage4.extractionCorridors.length = ' + corr.length + ' (= anchors); 2.5D rack strips drawn: ' + JSON.stringify(d.rackStrips && { strips: d.rackStrips.strips, corridors: d.rackStrips.corridors, entranceCorridor: d.rackStrips.entranceCorridor }));
    ok(d.rackStrips && d.rackStrips.strips === C.n - 1 && JSON.stringify(d.rackStrips.corridors) === JSON.stringify(corr.map((c) => c.corridorId)) && d.rackStrips.entranceCorridor === gc.corridorId,
      T + ' 2.5D renders ' + (d.rackStrips && d.rackStrips.strips) + ' strips, one per corridor, entrance strip ' + (d.rackStrips && d.rackStrips.entranceCorridor));
    const roadXs = (d.roadLine || []).map((p) => p[0]);
    ok(anc.gateway.corridorIndex === want && Math.abs(anc.gateway.centre.x - gc.centreXM) <= 1e-6 && d.entryGate && Math.abs(d.entryGate.xM - gc.centreXM) <= 1e-6 &&
      d.entrance && Math.abs(d.entrance.centre.xM - gc.centreXM) <= 1e-6 && roadXs.length > 1 && roadXs.every((x) => Math.abs(x - gc.centreXM) <= 1e-6) && d.trackRuts && d.trackRuts.runsOnto === gc.corridorId,
    T + ' entrance on corridor ' + gc.corridorId + ' (index ' + anc.gateway.corridorIndex + ' of ' + corr.length + '): gateway x ' + anc.gateway.centre.x + ', gate x ' + (d.entryGate && d.entryGate.xM) + ', hedge opening x ' + (d.entrance && d.entrance.centre && d.entrance.centre.xM) + ', track x ' + JSON.stringify([...new Set(roadXs)]) + ', corridor x ' + gc.centreXM);
    const half = anc.gateway.widthM / 2;
    const living = api.areas.flatMap((a) => a.trees);
    const inGate = living.filter((x) => x >= anc.gateway.centre.x - half && x <= anc.gateway.centre.x + half).length;
    const inAny = living.filter((x) => corr.some((c) => x >= c.westXM && x <= c.eastXM)).length;
    ok(d.entrance && d.entrance.stemsInside === 0 && inGate === 0 && inAny === 0 && living.length > 0,
      T + ' no blocking trees: hedge plants in the opening ' + (d.entrance && d.entrance.stemsInside) + ', living trees in the gateway span ' + inGate + ', in any corridor ' + inAny + ' of ' + living.length);
    log('INFO ' + T + ' geometry.js Rack 1/2 floor strip: ' + JSON.stringify(d.groundCorridor));
    // The 2.5D frame shows the focused rack with its neighbours (store.js visibleLaneIds, main.js buildMapFrame), so with 3+
    // racks one view holds 2-3 racks. Focus every rack in turn (minimap) and record which corridors the surround draws: each
    // strip is a Core corridor, and together the focus windows must cover every corridor.
    const union = new Set();
    const perFocus = [];
    for (const lane of api.areas.map((a) => a.id)) {
      await evaluate("(() => { const n = document.querySelector('[data-minimap-lane=\"" + lane + "\"]'); if (n) n.dispatchEvent(new MouseEvent('click', { bubbles: true })); return Boolean(n); })()");
      await sleep(4500);
      const f = await evaluate(`(async () => { const s = (${ADAPTER}).getActiveView25dDiagnostics().surround;
        return { fp: [s.footprint.minXM, s.footprint.maxXM], strips: s.rackStrips ? s.rackStrips.corridors : [], gate: s.rackStrips ? s.rackStrips.entranceCorridor : null, ruts: s.trackRuts ? s.trackRuts.runsOnto : null }; })()`);
      // Corridors fully inside the displayed footprint are exactly the ones whose two racks are displayed.
      const expected = corr.filter((c) => c.westXM > f.fp[0] && c.eastXM < f.fp[1]).map((c) => c.corridorId);
      f.strips.forEach((id) => union.add(id));
      perFocus.push(lane + ':' + f.strips.join('+') + (f.gate ? '(gate ' + f.gate + ', ruts ' + f.ruts + ')' : ''));
      ok(JSON.stringify(f.strips) === JSON.stringify(expected) && (f.gate === null || f.ruts === f.gate),
        T + ' focus ' + lane + ': displayed x ' + f.fp.join('-') + ' m, strips ' + JSON.stringify(f.strips) + ' = corridors between displayed racks ' + JSON.stringify(expected));
    }
    ok(union.size === corr.length, T + ' every corridor is drawn in some focus window: ' + [...union].sort().join(', ') + ' (' + union.size + '/' + corr.length + ') ' + perFocus.join(' | '));
    await evaluate("(() => { const n = document.querySelector('[data-minimap-lane=\"MA-A\"]'); if (n) n.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; })()");
    await sleep(3000);

    // Screenshots: whole stand (fit), straight overhead, and the gateway corridor's south end close up.
    await evaluate(`(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
    await sleep(1500);
    await shot('umr14-25d-fit-' + C.W + 'x' + C.L + '-' + C.n + '-' + tag + '.png');
    await evaluate(`(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${C.W / 2}, 0, ${C.L / 2}, { polarDeg: 1, azimuthDeg: 0 }))()`);
    await sleep(1500);
    await shot('umr14-25d-overhead-' + C.W + 'x' + C.L + '-' + C.n + '-' + tag + '.png');
    await evaluate(`(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${gc.centreXM}, 0, 2, { polarDeg: 55, azimuthDeg: 0, zoom: 3.2 }))()`);
    await sleep(1500);
    await shot('umr14-25d-gate-' + C.W + 'x' + C.L + '-' + C.n + '-' + tag + '.png');
    await evaluate(`(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(${gc.centreXM}, 0, ${C.L - 2}, { polarDeg: 55, azimuthDeg: 180, zoom: 3.2 }))()`);
    await sleep(1500);
    await shot('umr14-25d-northend-' + C.W + 'x' + C.L + '-' + C.n + '-' + tag + '.png');
  }
} catch (error) {
  log('FAIL harness ' + (error && error.stack ? error.stack : error)); failed += 1;
} finally {
  ok(consoleErrors.length === 0, tag + ' zero console errors / exceptions (' + consoleErrors.length + ')' + (consoleErrors.length ? ': ' + consoleErrors.slice(0, 6).join(' | ') : ''));
  ok(httpBad.length === 0, tag + ' zero HTTP 404 / 5xx responses (' + httpBad.length + ')' + (httpBad.length ? ': ' + httpBad.slice(0, 6).join(' | ') : ''));
  try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* closed */ }
  await sleep(500); try { browser.kill(); } catch { /* exited */ }
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* held */ }
}
log('edge-umr14-check ' + tag + ': ' + passed + ' passed, ' + failed + ' failed');
if (logFile) writeFileSync(logFile, lines.join('\n') + '\n');
process.stdout.write('', () => process.exit(failed === 0 ? 0 : 1));
