// Extend Treatment + Scenario 1 Replica: real-browser check (headless Microsoft Edge over CDP, Windows node, software WebGL2
// through SwiftShader) against a running build of the simulator. It starts no server itself.
//   node edge-extend-treatment.mjs <http://127.0.0.1:PORT/s/<capability>/multi> <screenshot folder> [WxH] [log file]
// Start a scratch Release server first (any free port), for example from Tools/MultiRackSitkaP1Lab in WSL:
//   XDG_DATA_HOME=$(mktemp -d) dotnet src/Ui/bin/Release/net8.0/sitkap1-ui.dll <scratch fixture dir> --multi-experiment=ma-1
// The window is sized exactly with Emulation.setDeviceMetricsOverride (1920x1080 or 1280x720).
//
// Checks, per viewport:
//   G  guided Scenario 1 tutorial (Start menu -> Scenario 1): the tutorial step card runs and Extend is disabled at the opening step;
//   R  Woodland Builder -> Scenario 1 Replica card: fixed controls, Core preview 246 trees / 2 racks / 1 cleared extraction rack;
//      Create -> free play (no tutorial step card), status name "Scenario 1 Replica", 246 living trees, Extend Treatment shown;
//   P  sample in Rack 1 (test rule) -> Extend Treatment -> Preview: Rack 2 Comparable with proposals; the 2.5D view draws one
//      ring per proposed tree on the drawn racks with the three shared ring materials (scene material count +3 at most);
//      no horizontal scroll on the page or in the right-hand panel;
//   D  Dismiss: rings gone, scene material count back to its value before the preview, woodland state byte-identical;
//   A  Preview again -> Accept into Work Plan: the proposed fellings are Pending (not approved), rings gone, completion announced;
//   M  5-Rack Sitka Plantation and 3-Rack Mixed Showcase: preview from a sample rack covers every other rack, no proposed
//      tree inside any cleared extraction rack, rings only on drawn racks;
//   whole run: zero console errors / exceptions (CSP violations are console errors), zero HTTP 404 / 5xx responses.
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
// BROWSER overrides the Edge path (for example /usr/bin/chromium on Linux).
const edge = process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = mkdtempSync(join(tmpdir(), 'ccf-extend-edge-'));
const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
  '--disable-extensions', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox',
  // Linux headless Chromium (BROWSER set): --disable-gpu as well; ANGLE SwiftShader still provides software WebGL2.
  ...(process.env.BROWSER ? ['--disable-gpu'] : []), 'about:blank'], { stdio: 'ignore' });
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
const tag = vw + 'x' + vh;
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name + '-' + tag + '.png'), Buffer.from(r.result.data, 'base64')); log('screenshot ' + name + '-' + tag + '.png'); };
const waitFor = async (expr, ms = 20000) => { for (let t = 0; t < ms; t += 250) { if (await evaluate(expr).catch(() => false)) return true; await sleep(250); } return false; };
let failed = 0, passed = 0;
const ok = (cond, label) => { log((cond ? 'PASS ' : 'FAIL ') + tag + ' ' + label); if (cond) passed += 1; else failed += 1; };
const MOD = (path) => "(await import(new URL('multi/" + path + "', location.href).href))";
const ADAPTER = MOD('map/view25d/adapter.js');
const STORE = MOD('store.js');
const COMMANDS = MOD('commands.js');

const dismissIntro = async () => {
  for (let i = 0; i < 10; i++) {
    const done = await evaluate("(() => { const d = document.getElementById('intro-screen'); if (!d || !d.open) return true; const b = [...d.querySelectorAll('[data-intro-next], [data-intro-begin]')].filter(x => !x.closest('[hidden]')); if (b[0]) b[0].click(); return false; })()");
    if (done) return;
    await sleep(700);
  }
};
const boot = async () => {
  await send('Page.navigate', { url });
  await waitFor("Boolean(document.getElementById('woodland-open'))");
  await sleep(2500);
  await dismissIntro();
  await sleep(600);
};
const builderReady = "document.getElementById('demo1-builder').open && !document.getElementById('demo1-create').disabled";
const createFromBuilder = async (presetId, T) => {
  await evaluate("document.getElementById('woodland-open').click()");
  ok(await waitFor(builderReady, 20000), T + ' builder open');
  await evaluate("document.querySelector('[data-d1-preset=\"" + presetId + "\"]').click()");
  await sleep(300);
  ok(await waitFor(builderReady + " && document.querySelector('[data-d1-preset=\"" + presetId + "\"]').getAttribute('aria-checked') === 'true'", 20000), T + ' ' + presetId + ' previewed');
};
const submitBuilder = async (T) => {
  await evaluate("document.getElementById('demo1-create').click()");
  await sleep(800);
  if (await evaluate("!document.getElementById('demo1-unsaved').hidden")) await evaluate("document.getElementById('demo1-replace').click()");
  ok(await waitFor("!document.getElementById('demo1-builder').open", 40000), T + ' woodland created');
  await waitFor(`(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics(); return Boolean(d && d.mounted && d.counts); })()`, 90000);
  await sleep(2500);
};
const openPlan = () => evaluate("(() => { const b = document.querySelector('[data-pane-button=\"plan\"]'); b.click(); return document.getElementById('side').getAttribute('data-pane'); })()");
// Test-only sample (never the engine under test): largest stems at least 8 m apart as Crop Trees, their two strongest
// neighbours within 4 m as Pending Fells, then the page re-reads the woodland.
const markSample = (areaId) => evaluate(`(async () => {
  const post = async (path, body) => (await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  let v = (await (await fetch('api/multi/view')).json()).view;
  const fence = () => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
  const dist = (a, b) => Math.hypot(a.xm - b.xm, a.zm - b.zm);
  const trees = v.areas.find((a) => a.areaId === '${areaId}').trees.filter((t) => t.isLiving !== false);
  const crops = [];
  for (const t of [...trees].sort((a, b) => b.dbhCm - a.dbhCm || (a.treeId < b.treeId ? -1 : 1))) { if (crops.length === 3) break; if (crops.every((o) => dist(o, t) >= 8)) crops.push(t); }
  for (const c of crops) v = (await post('api/multi/crop/mark', { fence: fence(), areaId: '${areaId}', treeId: c.treeId })).view;
  const fells = [];
  for (const c of crops) {
    const rivals = trees.filter((t) => !crops.includes(t) && !fells.includes(t.treeId)).map((t) => ({ t, d: dist(c, t) })).filter((e) => e.d > 0 && e.d <= 4)
      .sort((a, b) => b.t.dbhCm / b.d - a.t.dbhCm / a.d || (a.t.treeId < b.t.treeId ? -1 : 1)).slice(0, 2);
    for (const { t } of rivals) { v = (await post('api/multi/pending/add', { fence: fence(), areaId: '${areaId}', treeId: t.treeId, reason: 'Sample release around a Crop Tree' })).view; fells.push(t.treeId); }
  }
  await ${COMMANDS}.reread(false);
  return { crops: crops.length, fells: fells.length };
})()`);
const viewKey = () => evaluate("fetch('api/multi/view').then(r => r.json()).then(p => JSON.stringify({ view: p.view, stage4: p.stage4 }))");
const extendState = () => evaluate("document.getElementById('extend-treatment').getAttribute('data-extend-state')");
const ringCounts = () => evaluate(`(async () => { const d = (${ADAPTER}).getActiveView25dDiagnostics(); const c = d && d.counts;
  return { crop: c ? c.extendCropRings : null, habitat: c ? c.extendHabitatRings : null, removal: c ? c.extendRemovalRings : null,
    materials: d ? d.sceneMaterials : null, programs: d ? d.programs : null }; })()`);
const noHorizontalScroll = () => evaluate(`(() => { const d = document.documentElement; const side = document.getElementById('side');
  const box = document.getElementById('extend-treatment');
  return { page: d.scrollWidth <= d.clientWidth, pageW: d.scrollWidth + '/' + d.clientWidth, side: side.scrollWidth <= side.clientWidth, sideW: side.scrollWidth + '/' + side.clientWidth,
    box: !box || box.hidden || box.scrollWidth <= box.clientWidth + 1, bodyX: getComputedStyle(document.body).overflowX }; })()`);
const settleRings = async (pred, ms = 30000) => { for (let t = 0; t < ms; t += 500) { const r = await ringCounts(); if (pred(r)) return r; await sleep(500); } return ringCounts(); };
const BANNED = /\blanes?\b|\bareas?\b|\[E\]|\[C\]/i;
const panelText = () => evaluate("document.getElementById('extend-treatment').innerText");
// Plain player copy: "rack" words only, and never a leaked "null" / "undefined" / NaN.
const plainCopy = (t) => !BANNED.test(String(t).replace(/basal area/gi, 'basal-measure')) && !/\bnull\b|\bundefined\b|\bNaN\b/.test(String(t));

try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
  await boot();

  // ---- G: guided Scenario 1 tutorial starts with Extend disabled -------------------------------------------------------
  await evaluate("document.getElementById('start-guided').click()");
  ok(await waitFor("document.querySelector('[data-briefing-begin]')?.checkVisibility()"), 'G separate Scenario 1 briefing');
  await evaluate("document.querySelector('[data-briefing-begin]').click()");
  // A server reused from an earlier run may hold unsaved work: the tutorial's starter then waits on the ordinary guard.
  if (await waitFor("!document.getElementById('woodland-confirm-box').hidden", 4000)) await evaluate("document.getElementById('woodland-confirm-discard').click()");
  const guidedUp = await waitFor(`(async () => { const s = (${STORE}).state; return Boolean(s.view && s.woodlandChosen && s.scenarioOneWoodland) &&
    document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true'; })()`, 60000);
  ok(guidedUp, 'G guided Scenario 1 starts: tutorial woodland open and the tutorial step card running');
  await sleep(1500);
  await openPlan();
  await sleep(400);
  const g = await evaluate(`(async () => ({ disabled: document.getElementById('extend-tab').disabled, visible: document.getElementById('pane-extend').checkVisibility(), name: document.getElementById('status-woodland-name').textContent,
    racks: (${STORE}).state.view.areas.length }))()`);
  ok(g.disabled && !g.visible && g.name === 'Tutorial woodland' && g.racks === 2, 'G Work Plan tab during the guided tutorial: Extend disabled (' + JSON.stringify(g) + ')');
  if (vw === 1920) await shot('extend-g-guided-hidden');

  // Fresh page for free play (no stored tutorial progress). The first player build ships with the Woodland Builder locked
  // until Scenario 1 is finished once (store.js DEMO1_BUILDER_TESTING_UNLOCK = false), so this check stores that earned
  // unlock record, as the tutorial runner does, before it opens the builder.
  await evaluate("localStorage.clear(); sessionStorage.clear(); localStorage.setItem('ccf.multi.demo1.builder-unlock.v1', 'scenario-1-complete'); true");
  await boot();

  // ---- R: Scenario 1 Replica card -> free play --------------------------------------------------------------------------
  await createFromBuilder('scenario-1-replica', 'R');
  const rb = await evaluate(`(() => ({ summary: document.getElementById('demo1-summary').textContent,
    locked: ['demo1-width', 'demo1-length', 'demo1-racks', 'demo1-seed', 'demo1-edge', 'demo1-randomise'].every((id) => document.getElementById(id).disabled) &&
      [...document.querySelectorAll('#demo1-mix [data-d1-mix]')].every((n) => n.disabled),
    note: (document.getElementById('demo1-replica-note') || {}).textContent || '', strips: document.querySelectorAll('#demo1-plan [data-d1-corridor]').length,
    trees: document.getElementById('demo1-trees').textContent, dialogScrollX: (() => { const d = document.getElementById('demo1-builder'); return d.scrollWidth <= d.clientWidth + 1; })() }))()`);
  ok(/40 × 40 m · 0\.16 ha · 2 racks · 246 trees · Age 25/.test(rb.summary) && rb.trees === '246' && rb.strips === 1,
    'R builder preview from Core: "' + rb.summary + '", plan shows ' + rb.strips + ' cleared extraction rack');
  ok(rb.locked && /no tutorial runs/.test(rb.note) && rb.dialogScrollX, 'R the replica\'s fixed values are read-only, with the free-play note; no sideways scroll in the builder');
  if (vw === 1920) await shot('extend-r-builder-replica');
  await submitBuilder('R');
  const r = await evaluate(`(async () => { const s = (${STORE}).state; return { name: document.getElementById('status-woodland-name').textContent,
    perRack: s.view.areas.map(a => a.trees.filter(t => t.isLiving !== false).length), racks: s.view.areas.length, living: s.view.areas.reduce((n, a) => n + a.trees.filter((t) => t.isLiving !== false).length, 0),
    tutorial: document.getElementById('tutorial-dock').getAttribute('data-tutorial-active'), steps: document.querySelectorAll('#learn-step [data-tutorial-step]').length,
    year: s.view.source.ecologicalYear }; })()`);
  ok(r.name === 'Scenario 1 Replica' && r.racks === 2 && r.living === 246 && r.perRack.every(n => n === 123) && r.year === 0, 'R replica open: ' + JSON.stringify(r));
  ok(r.tutorial !== 'true' && r.steps === 0, 'R free play: no tutorial step card (data-tutorial-active ' + r.tutorial + ', ' + r.steps + ' steps)');
  await openPlan();
  await sleep(400);
  ok(await evaluate("document.getElementById('extend-tab').checkVisibility() && !document.getElementById('extend-tab').disabled"), 'R Extend Treatment is offered on the replica');

  // ---- P: preview Rack 1 -> Rack 2 ---------------------------------------------------------------------------------------
  const sample = await markSample('MA-A');
  ok(sample.crops === 3 && sample.fells >= 3, 'P sample marked in Rack 1: ' + JSON.stringify(sample));
  await openPlan();
  await sleep(1500);
  const before = await viewKey();
  const ringsBefore = await settleRings((x) => x.crop === 0);
  await evaluate("document.getElementById('extend-tab').click()");
  await sleep(200);
  const src = await evaluate("document.getElementById('extend-source').value");
  ok(await waitFor("document.getElementById('extend-treatment').getAttribute('data-extend-state') === 'ready'", 30000), 'P preview ready (source ' + src + ')');
  const pv = await evaluate(`(async () => { const p = (${STORE}).state.extendTreatment.preview; return { targets: p.targets.map((t) => ({ rack: t.rackId, cls: t.classification, crop: t.cropTreeIds.length, habitat: t.habitatTreeIds.length, removal: t.removals.length })),
    totals: [...document.querySelectorAll('#extend-totals [data-subtotal]')].map(n => parseInt(n.textContent, 10)), accept: !document.getElementById('extend-accept').hidden && !document.getElementById('extend-accept').disabled }; })()`);
  const t2 = pv.targets[0] || {};
  ok(src === 'MA-A' && pv.targets.length === 1 && t2.rack === 'MA-B' && t2.cls === 'Comparable' && t2.crop > 0 && t2.removal > 0 && pv.accept,
    'P panel: Rack 2 Comparable with ' + t2.crop + ' Crop / ' + t2.habitat + ' Habitat / ' + t2.removal + ' fellings; Accept offered');
  ok(JSON.stringify(pv.totals) === JSON.stringify([t2.crop, t2.habitat, t2.removal]), 'P subtotals match all three proposal counts');
  const rings = await settleRings((x) => x.crop === t2.crop && x.removal === t2.removal);
  ok(rings.crop === t2.crop && rings.habitat === t2.habitat && rings.removal === t2.removal,
    'P 2.5D: one ring per proposed tree (crop ' + rings.crop + ', habitat ' + rings.habitat + ', felling ' + rings.removal + ')');
  ok(ringsBefore.materials > 0 && rings.materials - ringsBefore.materials <= 3 && rings.materials - ringsBefore.materials >= 1,
    'P shared materials: scene materials ' + ringsBefore.materials + ' -> ' + rings.materials + ' (at most +3 shared ring materials), programs ' + ringsBefore.programs + ' -> ' + rings.programs);
  const text = await panelText();
  ok(plainCopy(text) && /Rack 1/.test(text) && /Rack 2/.test(text), 'P panel copy says "rack", never "lane" / "area" / [E] / [C]');
  const hs = await noHorizontalScroll();
  ok(hs.page && hs.side && hs.box, 'P no horizontal scroll: page ' + hs.pageW + ', panel ' + hs.sideW);
  ok(await viewKey() === before, 'P the preview changed nothing in the woodland (view + Stage 4 read-out byte-identical)');
  await evaluate(`(async () => (${ADAPTER}).getActiveView25dDiagnostics().frameWorldPoint(30, 0, 20, { polarDeg: 1, azimuthDeg: 0 }))()`);
  await sleep(2000);
  await shot('extend-p-preview-overhead');
  await evaluate(`(async () => (${ADAPTER}).getActiveView25dDiagnostics().setCamera({ kind: 'fit' }))()`);
  await sleep(2000);
  await shot('extend-p-preview-fit');
  await evaluate("document.getElementById('extend-result').scrollIntoView({ block: 'start' })");
  await sleep(300);
  await shot('extend-p-panel');

  // ---- D: Dismiss --------------------------------------------------------------------------------------------------------
  await evaluate("document.getElementById('extend-dismiss').click()");
  const ringsAfterDismiss = await settleRings((x) => x.crop === 0 && x.removal === 0);
  ok(ringsAfterDismiss.crop === 0 && ringsAfterDismiss.habitat === 0 && ringsAfterDismiss.removal === 0, 'D Dismiss clears every ring');
  ok(ringsAfterDismiss.materials === ringsBefore.materials, 'D scene material count back to ' + ringsAfterDismiss.materials + ' (before the preview ' + ringsBefore.materials + ')');
  ok(await viewKey() === before && await evaluate("document.getElementById('side').dataset.pane === 'rack' && !document.getElementById('pane-extend').checkVisibility()"),
    'D Dismiss leaves the woodland untouched and folds the panel');

  // ---- A: Accept into Work Plan ------------------------------------------------------------------------------------------
  const pendingBefore = await evaluate(`(async () => (${STORE}).state.view.pending.length)()`);
  await evaluate("document.getElementById('extend-tab').click()");
  await sleep(200);
  await waitFor("document.getElementById('extend-treatment').getAttribute('data-extend-state') === 'ready'", 30000);
  await evaluate("document.getElementById('extend-accept').click()");
  ok(await waitFor("document.getElementById('announce').textContent.endsWith('removals pending. No trees cut.')", 30000), 'A Accept answered');
  const a = await evaluate(`(async () => { const s = (${STORE}).state; return { pending: s.view.pending.length, approved: s.view.approved, done: document.getElementById('announce').textContent,
    rack2: s.view.pending.filter((o) => o.areaId === 'MA-B').length }; })()`);
  ok(a.pending === pendingBefore + t2.removal && a.rack2 === t2.removal && a.approved === null, 'A ' + t2.removal + ' Pending fellings added in Rack 2, nothing approved (' + a.pending + ' pending in all)');
  ok(a.done === 'Applied ' + t2.crop + ' Crop and ' + t2.habitat + ' Habitat marks. ' + t2.removal + ' removals pending. No trees cut.' && plainCopy(a.done), 'A done note: "' + a.done + '"');
  const ringsAfterAccept = await settleRings((x) => x.crop === 0 && x.removal === 0);
  ok(ringsAfterAccept.crop === 0 && ringsAfterAccept.removal === 0 && ringsAfterAccept.habitat === 0, 'A the preview rings are cleared after Accept');
  if (vw === 1920) await shot('extend-a-accepted');

  // ---- M: multi-rack Woodland Builder stands ------------------------------------------------------------------------------
  for (const [presetId, n, source] of [['sitka-plantation-5', 5, 'MA-B'], ['mixed-showcase-3', 3, 'MA-A']]) {
    const T = 'M ' + presetId;
    await createFromBuilder(presetId, T);
    await submitBuilder(T);
    await markSample(source);
    await openPlan();
    await sleep(1500);
    const pre = await viewKey();
    // Set the source in the opening task so automatic preview reads only the marked sample.
    await evaluate(`(() => {
      document.getElementById('extend-tab').click();
      const select = document.getElementById('extend-source');
      if (select.value !== '${source}') {
        select.value = '${source}';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    })()`);
    ok(await waitFor("document.getElementById('extend-treatment').getAttribute('data-extend-state') === 'ready'", 40000), T + ' preview ready from ' + source);
    const m = await evaluate(`(async () => { const s = (${STORE}).state; const p = s.extendTreatment.preview;
      // The full API read (the page's own stage4 is a compacted lane read on 3+ rack stands).
      const full = await (await fetch('api/multi/view')).json();
      const corr = (full.stage4 && full.stage4.extractionCorridors) || [];
      const all = full.view.areas.flatMap((a) => a.trees);
      const ids = p.targets.flatMap((t) => [...t.cropTreeIds, ...t.habitatTreeIds, ...t.removals.map((x) => x.treeId)]);
      const inside = ids.filter((id) => { const t = all.find((x) => x.treeId === id); return !t || corr.some((c) => t.xm >= c.westXM && t.xm <= c.eastXM && t.zm >= c.southZM && t.zm <= c.northZM); });
      return { targets: p.targets.map((t) => t.rackLabel + '=' + t.classification), n: p.targets.length, corr: corr.length, engineCorr: p.extractionRackCount, ids: ids.length, inside: inside.length,
        drawn: (${ADAPTER}).getActiveView25dDiagnostics().management.extendPreview, visible: [...new Set(((${ADAPTER}).getActiveView25dDiagnostics().management.extendPreview.crop || []).map((e) => e.areaId))] }; })()`);
    ok(m.n === n - 1 && m.corr === n - 1 && m.engineCorr === n - 1 && m.ids > 0 && m.inside === 0,
      T + ': ' + m.targets.join(', ') + '; ' + m.ids + ' proposed trees, ' + m.inside + ' inside the ' + m.corr + ' extraction racks');
    const drawnTotal = m.drawn.crop.length + m.drawn.habitat.length + m.drawn.removal.length;
    ok(drawnTotal > 0 && drawnTotal <= m.ids, T + ': ' + drawnTotal + ' rings drawn on the racks in view (of ' + m.ids + ' proposals)');
    const hs2 = await noHorizontalScroll();
    ok(hs2.page && hs2.side && hs2.box, T + ' no horizontal scroll: page ' + hs2.pageW + ', panel ' + hs2.sideW);
    ok(plainCopy(await panelText()), T + ' panel copy says "rack" only');
    ok(await viewKey() === pre, T + ' preview changed nothing');
    if (vw === 1920 || presetId === 'sitka-plantation-5') {
      await evaluate("document.getElementById('extend-result').scrollIntoView({ block: 'start' })");
      await sleep(1200);
      await shot('extend-m-' + presetId);
    }
    await evaluate("document.getElementById('extend-dismiss').click()");
    const cleared = await settleRings((x) => x.crop === 0 && x.removal === 0 && x.habitat === 0);
    ok(cleared.crop === 0 && cleared.removal === 0 && cleared.habitat === 0, T + ' Dismiss clears the rings');
  }
} catch (error) {
  log('FAIL harness ' + (error && error.stack ? error.stack : error)); failed += 1;
} finally {
  ok(consoleErrors.length === 0, 'zero console errors / exceptions / CSP violations (' + consoleErrors.length + ')' + (consoleErrors.length ? ': ' + consoleErrors.slice(0, 6).join(' | ') : ''));
  ok(httpBad.length === 0, 'zero HTTP 404 / 5xx responses (' + httpBad.length + ')' + (httpBad.length ? ': ' + httpBad.slice(0, 6).join(' | ') : ''));
  try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* closed */ }
  await sleep(500); try { browser.kill(); } catch { /* exited */ }
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* held */ }
}
log('edge-extend-treatment ' + tag + ': ' + passed + ' passed, ' + failed + ' failed');
if (logFile) writeFileSync(logFile, lines.join('\n') + '\n');
process.stdout.write('', () => process.exit(failed === 0 ? 0 : 1));
