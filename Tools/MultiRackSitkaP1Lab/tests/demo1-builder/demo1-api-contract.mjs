// Live API contract for the Demo 1 Woodland Builder and the multi-size rectangular anchors
// (packet multi-2d-demo1-builder-unified-woodland-v1).
// Starts the BUILT UI (default src/Ui/bin/Release/net8.0/sitkap1-ui.dll; override with DLL=...) on an OS-assigned 127.0.0.1
// port with a scratch fixture copy and scratch XDG_DATA_HOME, drives api/multi/woodland/{options,preview,new} and
// api/multi/view, feeds the real engine anchors and rack polygons into surround.js, and stops the server it started.
// Usage: node tests/demo1-builder/demo1-api-contract.mjs   (needs dotnet; set DOTNET to override, otherwise
// $HOME/.dotnet/dotnet when executable, otherwise dotnet on PATH)
import { spawn } from 'node:child_process';
import { accessSync, constants as fsConstants, copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = fileURLToPath(new URL('../../', import.meta.url));
const dll = process.env.DLL || join(lab, 'src/Ui/bin/Release/net8.0/sitkap1-ui.dll');
// DOTNET resolution, in order: $DOTNET, then $HOME/.dotnet/dotnet when it is an executable file, then `dotnet` on PATH
// (for example /usr/bin/dotnet).
function resolveDotnet() {
  if (process.env.DOTNET?.trim()) return process.env.DOTNET;
  const home = process.env.HOME;
  if (home) {
    const homeDotnet = join(home, '.dotnet', 'dotnet');
    try { accessSync(homeDotnet, fsConstants.X_OK); if (statSync(homeDotnet).isFile()) return homeDotnet; } catch { /* not there */ }
  }
  return 'dotnet';
}
const dotnet = resolveDotnet();
console.log('dotnet: ' + dotnet);
const surround = await import(new URL('../../src/Ui/multi/map/view25d/surround.js', import.meta.url).href);
const PROTECTED_PORTS = [33767, 43649, 46593, 5187];

const scratch = mkdtempSync(join(tmpdir(), 'ccf-demo1-contract-'));
mkdirSync(join(scratch, 'fixture'));
const fx = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
copyFileSync(join(lab, 'fixtures/derived', fx), join(scratch, 'fixture', fx));
const server = spawn(dotnet, [dll, join(scratch, 'fixture'), '--multi-experiment=ma-1'],
  { cwd: lab, env: { ...process.env, XDG_DATA_HOME: join(scratch, 'xdg') }, stdio: ['ignore', 'pipe', 'pipe'] });
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });

let failed = 0, passed = 0;
const ok = (cond, label) => { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (cond) passed += 1; else failed += 1; };
let exitCode = 1;
try {
  const url = await new Promise((resolve, reject) => {
    const t = setInterval(() => {
      const m = /http:\/\/127\.0\.0\.1:(\d+)\/s\/[0-9a-f]{64}\//.exec(out);
      if (m) { clearInterval(t); resolve(m[0]); }
    }, 100);
    setTimeout(() => { clearInterval(t); reject(new Error('no launch URL: ' + out)); }, 60000);
  });
  const port = Number(/:(\d+)\//.exec(url)[1]);
  const origin = 'http://127.0.0.1:' + port;
  console.log('server pid ' + server.pid + ' (spawned by this script), OS-assigned port ' + port);
  if (PROTECTED_PORTS.includes(port)) throw new Error('protected port collision');
  const http = async (path, body) => {
    const r = await fetch(url + path, body === undefined ? { method: 'GET', headers: { Origin: origin } }
      : { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) });
    const text = await r.text();
    let payload = null; try { payload = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, payload, text };
  };
  const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });

  // ---- options -------------------------------------------------------------------------------------------------------
  const options = (await http('api/multi/woodland/options')).payload;
  const d1 = options && options.demo1;
  ok(d1 && d1.presets.length === 3, 'options.demo1 has three presets');
  ok(d1 && d1.defaultPresetId === 'mixed-showcase-3', 'Preset 1 (3-Rack Mixed Showcase) is the default');
  const p1 = d1.presets[0].values;
  ok(p1.widthM === 60 && p1.lengthM === 80 && p1.rackCount === 3 && p1.oakPercent === 20 && p1.beechPercent === 20 && p1.matureEdge === true,
    'Preset 1 = 60 x 80 m, 3 racks, 60/20/20, mature edge on: ' + JSON.stringify(p1));
  ok(d1.startAgeYears === 25 && d1.livingTreeCap === 3000 && d1.nearCapFromTrees === 2500, 'fixed Age 25, cap 3,000, calm note from 2,500');
  ok(JSON.stringify(d1.species.map((s) => s.speciesId)) === JSON.stringify(['sitka-spruce', 'sessile-oak', 'beech']), 'exactly three species');
  ok(d1.minSideM === 30 && d1.maxSideM === 120 && d1.minRackCount === 2 && d1.maxRackCount === 8, 'bounds 30-120 m, 2-8 racks');
  // Universal multirack packet: Core's 14 m minimum management rack and its rack cap for every whole-metre width
  // (Year0RackClearance.MaxValidRacks = Clamp(Floor(width / 14), 2, 8)), so the page caps its Racks slider without maths.
  const limits = (d1 && d1.rackLimits) || [];
  const capOf = (w) => (limits.find((r) => r.widthM === w) || {}).maxRackCount;
  ok(d1 && d1.minManagementRackWidthM === 14 && limits.length === 91 && limits[0].widthM === 30 && limits[90].widthM === 120 &&
    limits.every((r) => r.maxRackCount === Math.min(8, Math.max(2, Math.floor(r.widthM / 14)))),
  'options.demo1: 14 m minimum rack and the rack cap for all 91 widths (' + limits.length + ')');
  ok(capOf(30) === 2 && capOf(40) === 2 && capOf(60) === 4 && capOf(80) === 5 && capOf(112) === 8 && capOf(120) === 8,
    'rack caps 30->2, 40->2, 60->4, 80->5, 112->8, 120->8: ' + [30, 40, 60, 80, 112, 120].map(capOf).join('/'));

  // ---- preview: presets and the four required sizes --------------------------------------------------------------------
  const preview = async (values) => (await http('api/multi/woodland/preview', { demo1: values })).payload;
  const expectHa = { 'mixed-showcase-3': 0.48, 'sitka-plantation-5': 0.64, 'practice-wood-2': 0.16 };
  for (const preset of d1.presets) {
    const p = (await preview(preset.values)).demo1;
    ok(p && Math.abs(p.areaHa - expectHa[preset.presetId]) < 1e-6 && p.racks.length === preset.values.rackCount && p.livingTrees > 0 && !p.overCap,
      preset.title + ': ' + (p ? p.areaHa + ' ha, ' + p.livingTrees + ' trees, ' + p.racks.length + ' racks' : 'no preview'));
    ok(p && p.surroundAnchors && p.surroundAnchors.source === 'engine:RectangularSurroundAnchors', preset.title + ' carries Core anchors');
  }
  const SIZES = [[40, 40, 2], [60, 80, 3], [60, 80, 4], [80, 80, 5], [112, 120, 8]];
  const live = {};
  for (const [W, L, n] of SIZES) {
    const p = (await preview({ widthM: W, lengthM: L, rackCount: n, oakPercent: 20, beechPercent: 20, matureEdge: true, seed: 418203 })).demo1;
    const a = p && p.surroundAnchors;
    const tag = W + 'x' + L + '/' + n;
    ok(a && a.widthM === W && a.lengthM === L && a.rackEnds.length === n && a.setbackM === 2 && a.gateway.widthM === 4, tag + ' anchors: plot, racks, 2 m setback, 4 m gateway');
    ok(a && JSON.stringify(a.outerBoundary) === JSON.stringify([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: 0, y: L }]), tag + ' outer boundary = the rectangle');
    // Entrance gate / visible racks packet: CreateForRecipe puts the gateway on Core's chosen extraction corridor (not a rack
    // centre), and the anchors carry Core's corridor read-out (one per interior rack boundary).
    const corridors = (a && a.extractionCorridors) || [];
    const gc = a && corridors.find((c) => c.corridorIndex === a.gateway.corridorIndex);
    ok(a && a.gateway.centre.y === 0 && a.gateway.outwardDirection === 'South' && corridors.length === n - 1 && gc &&
      a.gateway.centre.x === gc.centreXM && a.rackEnds[a.gateway.rackIndex].south.x !== a.gateway.centre.x,
    tag + ' gateway on the south edge at extraction corridor ' + (gc && gc.corridorId) + ' x ' + (gc && gc.centreXM) + ' (rack centre ' + (a && a.rackEnds[a.gateway.rackIndex].south.x) + ')');
    // The rack polygons Core generated tile the same rectangle the anchors describe (same frame).
    const xs = p.racks.flatMap((r) => r.polygon.map((v) => v.xm)), zs = p.racks.flatMap((r) => r.polygon.map((v) => v.zm));
    ok(Math.min(...xs) === 0 && Math.max(...xs) === W && Math.min(...zs) === 0 && Math.max(...zs) === L, tag + ' rack polygons share the anchor frame');
    // Entrance rule: corridors[(count - 1) / 2] (centre corridor for an even rack count, western inner one for an odd count).
    const want = (corridors.length - 1) >> 1;
    ok(p.maxRackCount === capOf(W) && a.gateway.corridorIndex === want && Math.abs(a.gateway.centre.x - corridors[want].centreXM) <= 1e-6,
      tag + ' preview: rack cap ' + p.maxRackCount + ', gateway on corridor ' + a.gateway.corridorIndex + ' of ' + corridors.length + ' (want ' + want + ')');
    live[tag] = p;
  }

  // ---- the real anchors drive the surround with zero tree / gateway overlap ---------------------------------------------
  for (const [tag, p] of Object.entries(live)) {
    const areas = p.racks.map((r) => ({ areaId: r.areaId, polygon: r.polygon }));
    const layout = surround.deriveSurroundLayout(areas, undefined, { anchors: p.surroundAnchors });
    const e = layout.perimeter.entrance;
    const g = p.surroundAnchors.gateway;
    ok(layout.anchors && layout.anchors.footprint === 'engine outer boundary' && e.available && Math.abs(e.centre.xM - g.centre.x) < 1e-3 && e.stemsInside === 0,
      tag + ' surround: hedge gap at Core gateway x ' + g.centre.x + ', no plant in the opening');
    const half = e.clearWidthM / 2;
    const inGate = layout.trees.filter((t) => Math.abs(t.xM - g.centre.x) < half + 0.5 && t.zM < 0 && t.zM > -(layout.perimeter.offsetM + 4));
    ok(inGate.length === 0 && layout.accessRoad.widthM === g.widthM, tag + ' no tree in the gateway; path is the gateway width');
    // The real corridors: one cleared strip per corridor at Core's coordinates; the gate and the straight track on the gateway's corridor.
    const cs = p.surroundAnchors.extractionCorridors;
    const stripsMatch = layout.rackStrips.length === cs.length && cs.every((c, i) => ['westXM', 'eastXM', 'southZM', 'northZM', 'centreXM']
      .every((k) => layout.rackStrips[i][k] === c[k]));
    ok(stripsMatch && layout.entryGate && layout.accessRoad.line.every(([x]) => x === g.centre.x) && layout.trackRuts,
      tag + ' surround: ' + layout.rackStrips.length + ' cleared racks at Core\'s corridors; gate and straight rutted track on x ' + g.centre.x);
  }

  // ---- cap and refusals -------------------------------------------------------------------------------------------------
  const big = (await preview({ widthM: 120, lengthM: 120, rackCount: 8, oakPercent: 0, beechPercent: 0, matureEdge: false, seed: 5 })).demo1;
  ok(big && big.overCap === true && big.livingTrees > 3000 && big.capMessage, '120 x 120 m is over the cap (' + (big && big.livingTrees) + ' trees): Create disabled');
  // Cleared extraction racks remove the corridor stems (base 73bea944), so 120 x 100 m / 6 racks fell below the 2,500-tree
  // note; 120 x 115 m / 3 racks stays within Core's 3,000 recipe cap and above 2,500 living trees.
  const near = (await preview({ widthM: 120, lengthM: 115, rackCount: 3, oakPercent: 0, beechPercent: 0, matureEdge: false, seed: 5 })).demo1;
  ok(near && near.nearCap === true && near.overCap === false, '120 x 115 m / 3 racks is near the cap (' + (near && near.livingTrees) + ' trees): calm note, Create allowed');
  // 14 m minimum management rack (owner decision, 11 December 2026): width / racks below 14 m is refused for a new woodland,
  // with a code the page turns into plain words (woodland.js demo1PlayerRefusalText).
  const tryPreview = (W, n) => http('api/multi/woodland/preview', { demo1: { widthM: W, lengthM: 60, rackCount: n, oakPercent: 0, beechPercent: 0, matureEdge: false, seed: 5 } });
  const narrow = await tryPreview(30, 8);
  ok(narrow.status === 409 && narrow.payload.refusal.code === 'ForestMakerRackCorridorsTooNarrow' && /14\.0 m/.test(narrow.payload.refusal.message),
    '30 m / 8 racks: Core refuses with ForestMakerRackCorridorsTooNarrow (' + (narrow.payload && narrow.payload.refusal && narrow.payload.refusal.message) + ')');
  const r100x8 = await tryPreview(100, 8), r60x5 = await tryPreview(60, 5);
  ok(r100x8.status === 409 && r100x8.payload.refusal.code === 'ForestMakerRackCorridorsTooNarrow' &&
    r60x5.status === 409 && r60x5.payload.refusal.code === 'ForestMakerRackCorridorsTooNarrow', '100 m / 8 and 60 m / 5 racks are refused (12.5 m and 12 m racks)');
  const five = await tryPreview(69, 5), fiveOk = await tryPreview(70, 5);
  ok(five.status === 409 && five.payload.refusal.code === 'ForestMakerRackCorridorsTooNarrow' && fiveOk.status === 200 && fiveOk.payload.demo1,
    '5 racks: 69 m refused, 70 m accepted (14 m minimum management rack)');
  const nine = await http('api/multi/woodland/preview', { demo1: { widthM: 60, lengthM: 80, rackCount: 9, oakPercent: 0, beechPercent: 0, matureEdge: false, seed: 5 } });
  ok(nine.status === 409 && nine.payload.refusal.code === 'ForestMakerLaneCountOutOfRange', '9 racks: Core refuses with ForestMakerLaneCountOutOfRange (the page shows "Racks must be between 2 and 8.")');
  const bad = await http('api/multi/woodland/preview', { demo1: { widthM: 20, lengthM: 60, rackCount: 3, seed: 1 } });
  ok(bad.status === 409 && bad.payload && bad.payload.refusal, 'out-of-range width is refused by Core (' + (bad.payload && bad.payload.refusal && bad.payload.refusal.code) + ')');

  // ---- create ---------------------------------------------------------------------------------------------------------------
  let v = (await http('api/multi/view')).payload.view;
  const money = await http('api/multi/woodland/new', { fence: fenceOf(v), choice: 'demo1', demo1: p1, economyEnabled: true, confirmDiscardUnsaved: true });
  ok(money.payload && money.payload.refusal && money.payload.refusal.code === 'Demo1BuilderScope', 'Money On is refused for a Demo 1 woodland');
  v = (await http('api/multi/view')).payload.view;
  const created = await http('api/multi/woodland/new', { fence: fenceOf(v), choice: 'demo1', demo1: p1, economyEnabled: false, confirmDiscardUnsaved: true });
  const cp = created.payload;
  ok(created.status === 200 && cp && !cp.refusal && cp.view && cp.view.areas.length === 3 && cp.economyEnabled === false,
    'Create Woodland (Preset 1): 3 racks, Money off (HTTP ' + created.status + ')');
  ok(cp && cp.recipe && cp.recipe.demo1Rectangular === true && cp.recipe.matureEdge === true && cp.recipe.startAgeYears === 25 &&
    cp.recipe.oakPercent === 20 && cp.recipe.beechPercent === 20 && cp.recipe.surroundAnchors && cp.recipe.surroundAnchors.rackEnds.length === 3,
  'created recipe: Demo 1 rectangular, Age 25, 60/20/20, anchors attached');
  const view = (await http('api/multi/view')).payload;
  const va = view && view.recipe && view.recipe.surroundAnchors;
  ok(va && va.gateway.corridorIndex === 0 && va.gateway.rackIndex === 0 && va.gateway.centre.x === va.extractionCorridors[0].centreXM,
    'api/multi/view carries the anchors (gateway on corridor 1 of 2, between racks 1 and 2)');
  // The corridors the 2.5D view draws are exactly the engine read-out the stand view reports (stage4.extractionCorridors).
  const s4 = view && view.stage4;
  ok(s4 && Array.isArray(s4.extractionCorridors) && s4.extractionCorridors.length === 2 &&
    JSON.stringify(s4.extractionCorridors) === JSON.stringify(va.extractionCorridors),
  'stage4.extractionCorridors === recipe.surroundAnchors.extractionCorridors: ' + JSON.stringify(s4 && s4.extractionCorridors));
  // Every created stand transmits its full corridor list: 2 -> 1, 3 -> 2, 4 -> 3, 5 -> 4, 8 -> 7 (no compaction drops any), the
  // gateway sits on corridors[(count - 1) / 2], and no living tree in the view stands inside any corridor.
  let fence = fenceOf(view.view);
  for (const [W, L, n, preset] of [[40, 40, 2, 'practice-wood-2'], [60, 80, 3, 'mixed-showcase-3'], [60, 80, 4, null], [80, 80, 5, 'sitka-plantation-5'], [112, 120, 8, null]]) {
    const values = preset ? d1.presets.find((x) => x.presetId === preset).values : { widthM: W, lengthM: L, rackCount: n, oakPercent: 20, beechPercent: 20, matureEdge: true, seed: 418203 };
    const made = await http('api/multi/woodland/new', { fence, choice: 'demo1', demo1: values, economyEnabled: false, confirmDiscardUnsaved: true });
    const got = (await http('api/multi/view')).payload;
    const tag = 'created ' + W + 'x' + L + '/' + n;
    const corr = (got && got.stage4 && got.stage4.extractionCorridors) || [];
    const anc = got && got.recipe && got.recipe.surroundAnchors;
    const living = ((got && got.view && got.view.areas) || []).flatMap((ar) => (ar.trees || []).filter((t) => t.isLiving !== false));
    const inCorr = living.filter((t) => corr.some((c) => t.xm >= c.westXM && t.xm <= c.eastXM)).length;
    const want = (corr.length - 1) >> 1;
    ok(made.status === 200 && corr.length === n - 1 && anc && JSON.stringify(anc.extractionCorridors) === JSON.stringify(corr) &&
      anc.gateway.corridorIndex === want && Math.abs(anc.gateway.centre.x - corr[want].centreXM) <= 1e-6 && living.length > 0 && inCorr === 0 &&
      living.every((t) => Number.isFinite(t.xm)),
    tag + ': stage4.extractionCorridors ' + corr.length + ' = anchors, gateway corridor ' + (anc && anc.gateway.corridorIndex) + ', ' + living.length + ' living trees, ' + inCorr + ' in corridors');
    fence = fenceOf(got.view);
  }
  view.view = (await http('api/multi/view')).payload.view;
  const ma1 = await http('api/multi/woodland/new', { fence: fenceOf(view.view), choice: 'ma-1', economyEnabled: false, confirmDiscardUnsaved: true });
  ok(ma1.payload && !ma1.payload.refusal && !(ma1.payload.recipe && ma1.payload.recipe.surroundAnchors), 'other woodlands carry no anchors (unchanged payload)');
  exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  console.log('FAIL harness: ' + (error && error.stack ? error.stack : error));
  exitCode = 1;
} finally {
  server.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 500));
  if (server.exitCode === null && server.signalCode === null) server.kill('SIGKILL');
  rmSync(scratch, { recursive: true, force: true });
  console.log('server stopped (pid ' + server.pid + ')');
}
console.log('demo1-api-contract: ' + passed + ' passed, ' + failed + ' failed');
process.exit(exitCode);
