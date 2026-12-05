// U09 — workshop deadwood wiring through the real buildStandScene (no browser, no GPU; Node draws untextured geometry).
// Synthetic MapFrames only. Checks, for engine records only:
//   stumps: conifer / broadleaf asset by species, X/Z = stem diameter / reference diameterM, Y = 0.48 m / reference heightM,
//           buried skirt below the engine ground (never floating), still tree pick targets; birch keeps the old path;
//   brash:  FRESH conifer Felled stems only (engine deathYear >= frame ecologicalYear - 1; historical, missing deathYear or
//           missing ecologicalYear -> no mat, counted as brashHistorical), deterministic from the tree ID (same ID -> same
//           mat; no RNG), 1.2-1.8 m away, inside the rack, clear of standing stems, on the ground, both authored variants
//           used, uniform scale 0.8-1.2;
//   snags:  X/Z = dbhCm / reference dbhCm, Y = heightM / reference heightM, base at ground, drawn top = H, decay shade only,
//           LOD1 default, LOD0 above 260 px with hysteresis down to 220 px, off-screen LOD1, pick lookups aligned;
//   logs:   decay stage 0-1 early, 2-4 weathered, -1 keeps the old path, 5 (complete breakdown) is omitted with or without
//           the pack; X = length / 6, Y/Z = dbh / reference diameter;
//           placed at the engine ground (sunk seating from the asset, no lift); yaw = fallenLogYawRad(windBearing).
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { WORKSHOP_RULES, buildStandScene, createSharedPrimitives, fallenLogYawRad } from '../../src/Ui/multi/map/view25d/geometry.js';
import { meshesNamed, squareArea, withoutWorkshopPacks } from './workshop-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

const prim = createSharedPrimitives();
const pack = prim.assets.deadwoodPack;
ok(pack && pack.ready, 'deadwood pack ready in Node (geometry only)');

const tree = (id, x, z, extra = {}) => ({ treeId: id, u: x, v: 40 - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, radiusM: 2,
  crownBaseM: 6, status: 'Living', isCrop: false, speciesId: 'sitka-spruce', standsAsSnag: false, decayStageIndex: -1, ...extra });

// World-space Y range of instance i of an InstancedMesh (geometry bounding box corners through the instance matrix).
function worldYRange(mesh, i) {
  const m = new Matrix4();
  mesh.getMatrixAt(i, m);
  const bb = mesh.geometry.boundingBox;
  let lo = Infinity, hi = -Infinity;
  for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
    const v = new Vector3(x, y, z).applyMatrix4(m);
    lo = Math.min(lo, v.y); hi = Math.max(hi, v.y);
  }
  return [lo, hi];
}
// Exact world-space min Y over the geometry's vertices (bounding boxes are conservative after rotation).
function worldMinY(mesh, i) {
  const m = new Matrix4();
  mesh.getMatrixAt(i, m);
  const pos = mesh.geometry.getAttribute('position');
  let lo = Infinity, hi = -Infinity;
  const v = new Vector3();
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k).applyMatrix4(m);
    lo = Math.min(lo, v.y); hi = Math.max(hi, v.y);
  }
  return [lo, hi];
}

// ---- Stumps + brash ----
const felled = [];
// Fresh fellings: even stems felled this ecological year (10), odd stems the previous year (9, the window edge).
const ECO_YEAR = 10;
for (let k = 0; k < 16; k++) felled.push(tree('F-S' + k, 4 + (k % 4) * 9, 4 + Math.floor(k / 4) * 9, { status: 'Felled', dbhCm: 24 + k, speciesId: k % 2 ? 'scots-pine' : 'sitka-spruce',
  deathYear: k % 2 ? ECO_YEAR - 1 : ECO_YEAR }));
const extra = [
  tree('F-OAK', 38, 2, { status: 'Felled', dbhCm: 40, speciesId: 'sessile-oak', deathYear: ECO_YEAR }),
  tree('F-BEECH', 38, 6, { status: 'Felled', dbhCm: 36, speciesId: 'beech', deathYear: ECO_YEAR }),
  tree('F-BIRCH', 38, 10, { status: 'Felled', dbhCm: 22, speciesId: 'downy-birch', deathYear: ECO_YEAR }),
  tree('L-1', 8, 6), tree('L-2', 17, 6), tree('L-3', 26, 15),
];
const stumpArea = squareArea('A', { items: [...felled, ...extra] });
const frame = (areas, more = {}) => ({ areaId: 'A', sceneRevision: 1, ecologicalYear: ECO_YEAR, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: areas, ...more });
const b1 = buildStandScene(frame([stumpArea]), prim);
const wd = b1.workshop.deadwood;
ok(wd.stumps.conifer === 16 && wd.stumps.broadleaf === 2 && wd.stumpFallback === 1 && b1.counts.workshopStumps === 18 && b1.counts.stumps === 19,
  `stumps: 16 conifer (Sitka / pine) + 2 broadleaf (oak / beech) workshop stumps, birch keeps its path (${JSON.stringify(wd.stumps)}, fallback ${wd.stumpFallback})`);
const sOak = b1.workshop.samples.stumps.find((s) => s.treeId === 'F-OAK');
const sSitka = b1.workshop.samples.stumps.find((s) => s.treeId === 'F-S0');
ok(sOak.modelKey === 'stump-broadleaf-fresh' && near(sOak.scale[0], 0.40 / 0.34, 1e-4) && near(sOak.scale[1], 0.48 / 0.32, 1e-4) &&
  sSitka.modelKey === 'stump-conifer-fresh' && near(sSitka.scale[0], 0.24 / 0.3, 1e-4) && near(sSitka.scale[1], 0.48 / 0.3, 1e-4),
  `stumps: X/Z = DBH / reference diameter, Y = 0.48 m / reference height (oak ${sOak.scale}, Sitka ${sSitka.scale})`);
const stumpMeshes = meshesNamed(b1, 'workshop-stump:');
let minLow = Infinity, maxLow = -Infinity, topOk = true;
for (const mesh of stumpMeshes) {
  for (let i = 0; i < mesh.count; i++) {
    const [lo, hi] = worldMinY(mesh, i);
    minLow = Math.min(minLow, lo); maxLow = Math.max(maxLow, lo);
    if (!(hi > 0.45 && hi < 0.6)) topOk = false;
  }
}
ok(stumpMeshes.length === 2 && maxLow < -0.07 && minLow > -0.09 && topOk,
  `stumps: buried skirt below ground for every stump (lowest vertex ${minLow.toFixed(3)}..${maxLow.toFixed(3)} m = -0.05 x 0.48/ref), cut top ~0.48 m`);
ok(stumpMeshes.every((m) => b1.pickableTreeMeshes.includes(m) && m.userData.hitKind === 'tree' && m.userData.lookup.length === m.count),
  'stumps: workshop stump batches stay tree pick targets with aligned lookups');
const stumpLookupIds = stumpMeshes.flatMap((m) => m.userData.lookup.map((p) => p.treeId)).sort();
ok(JSON.stringify(stumpLookupIds) === JSON.stringify([...felled.map((f) => f.treeId), 'F-BEECH', 'F-OAK'].sort()), 'stumps: pick lookups name exactly the Felled engine IDs');

const brash = b1.workshop.samples.brash;
const standing = extra.filter((t) => t.status === 'Living');
const brashOk = brash.every((b) => {
  const d = Math.hypot(b.xM - b.stumpXM, b.zM - b.stumpZM);
  const clear = standing.every((s) => Math.hypot(b.xM - s.xM, b.zM - s.zM) >= WORKSHOP_RULES.brashStemClearM + s.dbhCm / 200 - 1e-9);
  // groundY is the DRAWN ground: this all-Sitka rack carries the display relief skin (a few cm around the engine 0 m).
  return d >= 1.2 - 1e-6 && d <= 1.8 + 1e-6 && clear && b.xM > 0 && b.xM < 40 && b.zM > 0 && b.zM < 40 && b.scale >= 0.8 && b.scale <= 1.2 && Math.abs(b.groundY) < 0.1;
});
ok(brash.length + wd.brashSkipped === 16 && wd.brashHistorical === 0 && brash.length >= 12 && brash.every((b) => /^F-S/.test(b.treeId)) && brashOk,
  `brash: fresh conifer Felled stems only (${brash.length} mats + ${wd.brashSkipped} skipped), 1.2-1.8 m from the stump, inside the rack, clear of standing stems, scale 0.8-1.2`);
ok(brash.some((b) => b.deathYear === ECO_YEAR) && brash.some((b) => b.deathYear === ECO_YEAR - 1),
  'brash: fellings in the current and the previous ecological year are both fresh (mats drawn)');
ok(wd.brash['brash-patch-conifer-01'] > 0 && wd.brash['brash-patch-conifer-02'] > 0,
  `brash: both authored variants used by display hash (${JSON.stringify(wd.brash)}), never recoloured`);
const brashMeshes = meshesNamed(b1, 'workshop-brash:');
// Lowest vertex of each mat relative to the drawn ground under its centre (the sample matched by its translation).
let brashLow = Infinity, brashLowMax = -Infinity, brashMatched = 0;
for (const mesh of brashMeshes) for (let i = 0; i < mesh.count; i++) {
  const mm = new Matrix4();
  mesh.getMatrixAt(i, mm);
  const t = new Vector3().setFromMatrixPosition(mm);
  const smp = brash.find((b) => near(b.xM, t.x, 1e-3) && near(b.zM, -t.z, 1e-3));
  if (!smp || !near(t.y, smp.groundY, 1e-3)) continue;
  brashMatched += 1;
  const [lo] = worldMinY(mesh, i);
  brashLow = Math.min(brashLow, lo - t.y); brashLowMax = Math.max(brashLowMax, lo - t.y);
}
ok(brashMeshes.length === 4 && brashMatched === 2 * brash.length && brashLow > -0.01 && brashLowMax < 0.01 && brashMeshes.every((m) => !b1.pickableTreeMeshes.includes(m)),
  `brash: every mat rests on the drawn ground at its centre (lowest vertex ${brashLow.toFixed(4)}..${brashLowMax.toFixed(4)} m from it), display only (never picked)`);
// Determinism: the same engine records give the same mats; a different scene revision or rack order changes nothing.
const b2 = buildStandScene(frame([stumpArea], { sceneRevision: 99 }), prim);
ok(JSON.stringify(b2.workshop.samples.brash) === JSON.stringify(brash) && JSON.stringify(b2.workshop.samples.stumps) === JSON.stringify(b1.workshop.samples.stumps),
  'brash / stumps: deterministic from engine IDs and positions only (identical across rebuilds and scene revisions)');
const renamed = squareArea('A', { items: [...felled.map((f) => ({ ...f, treeId: f.treeId + 'x' })), ...extra] });
const b3 = buildStandScene(frame([renamed]), prim);
ok(JSON.stringify(b3.workshop.samples.brash.map((b) => [b.xM, b.zM])) !== JSON.stringify(brash.map((b) => [b.xM, b.zM])),
  'brash: placement is keyed to the engine tree ID (renamed IDs move the mats)');
b2.dispose(); b3.dispose();

// Freshness: the same rack with historical fellings (deathYear = current - 3), the window edge (current - 2), no recorded
// deathYear, or no frame ecologicalYear draws no mat, while every stump stays.
const withDeathYear = (dy) => squareArea('A', { items: [...felled.map((f) => ({ ...f, deathYear: dy })), ...extra] });
const hist = buildStandScene(frame([withDeathYear(ECO_YEAR - 3)]), prim);
ok(hist.counts.brashMats === 0 && hist.workshop.deadwood.brashHistorical === 16 && hist.workshop.deadwood.brashSkipped === 0 &&
  hist.counts.workshopStumps === 18 && meshesNamed(hist, 'workshop-brash:').length === 0 &&
  hist.workshop.samples.brashOmitted.every((o) => o.reason === 'historical' && o.deathYear === ECO_YEAR - 3),
  `brash: historical fellings (deathYear ${ECO_YEAR - 3}, year ${ECO_YEAR}) draw no mat (${hist.workshop.deadwood.brashHistorical} omitted, reason "historical"); stumps unchanged`);
const edge = buildStandScene(frame([withDeathYear(ECO_YEAR - 2)]), prim);
ok(edge.counts.brashMats === 0 && edge.workshop.deadwood.brashHistorical === 16, 'brash: a felling two years back is outside the window (no mat)');
const noDy = buildStandScene(frame([withDeathYear(undefined)]), prim);
const noYear = buildStandScene(frame([stumpArea], { ecologicalYear: null }), prim);
ok(noDy.counts.brashMats === 0 && noDy.workshop.samples.brashOmitted.every((o) => o.reason === 'no-death-year') &&
  noYear.counts.brashMats === 0 && noYear.workshop.samples.brashOmitted.every((o) => o.reason === 'no-ecological-year') &&
  noDy.workshop.deadwood.brashHistorical === 16 && noYear.workshop.deadwood.brashHistorical === 16,
  'brash: no recorded deathYear or no frame ecologicalYear draws no mat (safe default, no false persistence)');
const mixedItems = [...felled.map((f, k) => ({ ...f, deathYear: k < 8 ? ECO_YEAR : ECO_YEAR - 3 })), ...extra];
const mixed = buildStandScene(frame([squareArea('A', { items: mixedItems })]), prim);
const mixedIds = new Set(mixed.workshop.samples.brash.map((b) => b.treeId));
const freshPlaced = new Map(brash.map((b) => [b.treeId, b]));
ok([...mixedIds].every((id) => Number(id.slice(3)) < 8) && mixed.workshop.deadwood.brashHistorical === 8 &&
  mixed.workshop.samples.brash.every((b) => freshPlaced.has(b.treeId) && near(freshPlaced.get(b.treeId).xM, b.xM) && near(freshPlaced.get(b.treeId).zM, b.zM)),
  `brash: in a mixed rack only the fresh fellings get mats, at the same deterministic positions (${mixedIds.size} mats, 8 historical omitted)`);
[hist, edge, noDy, noYear, mixed].forEach((x) => x.dispose());

// ---- Snags + LOD ----
const snagArea = squareArea('A', { items: [
  tree('D-SITKA', 10, 10, { status: 'NaturalDead', standsAsSnag: true, dbhCm: 35, heightM: 21, decayStageIndex: 2 }),
  tree('D-PINE', 20, 10, { status: 'NaturalDead', standsAsSnag: true, dbhCm: 28, heightM: 14, decayStageIndex: 0, speciesId: 'scots-pine' }),
  tree('D-OAK', 30, 10, { status: 'NaturalDead', standsAsSnag: true, dbhCm: 48, heightM: 16, decayStageIndex: 4, speciesId: 'sessile-oak' }),
  tree('D-BIRCH', 10, 30, { status: 'NaturalDead', standsAsSnag: true, dbhCm: 20, heightM: 12, speciesId: 'downy-birch' }),
  tree('D-FALLEN', 20, 30, { status: 'NaturalDead', standsAsSnag: false, dbhCm: 30, heightM: 18 }),
] });
const sb = buildStandScene(frame([snagArea]), prim);
const sw = sb.workshop.deadwood;
ok(sw.snags.conifer === 2 && sw.snags.broadleaf === 1 && sw.snagFallback === 1 && sb.counts.workshopSnags === 3 && sb.counts.snags === 4,
  `snags: Sitka + pine conifer, oak broadleaf workshop snags; birch keeps its path; a fallen dead tree draws no snag (${JSON.stringify(sw.snags)})`);
const sSnag = sb.workshop.samples.snags.find((s) => s.treeId === 'D-SITKA');
const oSnag = sb.workshop.samples.snags.find((s) => s.treeId === 'D-OAK');
ok(near(sSnag.scale[0], 35 / 28, 1e-4) && near(sSnag.scale[1], 21 / 14, 1e-4) && near(oSnag.scale[0], 48 / 32, 1e-4) && near(oSnag.scale[1], 16 / 12, 1e-4) &&
  near(sSnag.topY, 21) && near(sSnag.shade, 0.84) && near(oSnag.shade, 0.68),
  `snags: X/Z = dbhCm / ref dbhCm, Y = heightM / ref heightM, top = H; decay stage only shades (Sitka ${sSnag.scale}, oak ${oSnag.scale})`);
const layer = sb.snagLayer;
ok(layer && layer.stats().lodCounts[0] === 0 && layer.stats().lodCounts[1] === 3, 'snag LOD: every snag starts at LOD1 before a camera is known');
const snagMeshes = meshesNamed(sb, 'workshop-snag:');
let snagLow = Infinity, snagTop = -Infinity;
for (const mesh of snagMeshes) for (let i = 0; i < mesh.count; i++) {
  const [lo, hi] = worldYRange(mesh, i);
  snagLow = Math.min(snagLow, lo);
  if (mesh.userData.lookup[i].treeId === 'D-SITKA') snagTop = hi;
}
ok(snagLow < 0 && snagLow > -0.3 && near(snagTop, 21 * 14.0011 / 14, 0.01),
  `snags: base buried at the engine ground (lowest ${snagLow.toFixed(3)} m), Sitka snag top ${snagTop.toFixed(3)} m = engine H`);
const view = (pxPerM) => ({ viewProjection: new Matrix4().makeScale(0.01, 0.01, 0.01), pxPerM, viewportWidthPx: 1920, viewportHeightPx: 1080 });
// Projected height = heightM x pxPerM: Sitka 21 m, pine 14 m, oak 16 m.
ok(sb.updateLod(view(20)) === true && layer.lodOf('D-SITKA') === 0 && layer.lodOf('D-PINE') === 0 && layer.lodOf('D-OAK') === 0,
  'snag LOD: projected height >= 260 px -> LOD0 (all three at 20 px/m)');
sb.updateLod(view(16)); // Sitka 336 px, pine 224 px (stays LOD0: above the 220 px exit), oak 256 px (stays LOD0)
ok(layer.lodOf('D-SITKA') === 0 && layer.lodOf('D-PINE') === 0 && layer.lodOf('D-OAK') === 0, 'snag LOD: hysteresis keeps LOD0 between 220 and 260 px');
sb.updateLod(view(15)); // pine 210 px -> LOD1, oak 240 px stays LOD0
ok(layer.lodOf('D-PINE') === 1 && layer.lodOf('D-OAK') === 0 && layer.lodOf('D-SITKA') === 0, 'snag LOD: below 220 px drops to LOD1');
sb.updateLod(view(17)); // pine 238 px: not yet back to LOD0 (needs 260 px)
ok(layer.lodOf('D-PINE') === 1, 'snag LOD: re-entry needs 260 px (no flicker at the boundary)');
const off = { viewProjection: new Matrix4().makeTranslation(50, 0, 0), pxPerM: 40, viewportWidthPx: 1920, viewportHeightPx: 1080 };
sb.updateLod(off);
ok(layer.stats().lodCounts[1] === 3, 'snag LOD: off-screen snags use LOD1');
sb.updateLod(view(20));
const lookupsAligned = snagMeshes.every((m) => m.userData.lookup.length === m.count && sb.pickableTreeMeshes.includes(m));
ok(lookupsAligned && snagMeshes.filter((m) => m.visible).length === 2 && layer.stats().lodCounts[0] === 3,
  'snag LOD: LOD meshes are pick targets whose lookups stay aligned with their instances after every switch');
sb.dispose();

// ---- Fallen logs ----
const logRec = (id, stage, bearing, extra2 = {}) => ({ deadwoodId: id, treeId: 'T-' + id, u: 10, v: 30, xM: 10, zM: 10, elevationM: 0, dbhCm: 30,
  heightM: 22, lengthM: 22, stemDiameterM: 0.3, speciesId: 'sitka-spruce', decayStageIndex: stage, windBearing: bearing, ...extra2 });
const logArea = squareArea('A', { deadwoodLogs: [
  logRec('W0', 0, 90), logRec('W1', 1, 180, { speciesId: 'downy-birch' }), logRec('W2', 2, 45, { lengthM: null, heightM: 15 }),
  logRec('W4', 4, null, { dbhCm: null, stemDiameterM: 0.4 }), logRec('WX', -1, 0), logRec('W5', 5, 0),
] });
const lb = buildStandScene(frame([logArea]), prim);
const lw = lb.workshop.deadwood;
ok(lw.logs.early === 2 && lw.logs.weathered === 2 && lw.logFallback === 1 && lw.logStage5Omitted === 1 && lb.counts.workshopLogs === 4 && lb.counts.fallenLogs === 5,
  `logs: stages 0-1 early, 2-4 weathered (any species), -1 keeps the existing path, stage 5 omitted (${JSON.stringify(lw.logs)}, fallback ${lw.logFallback}, omitted ${lw.logStage5Omitted})`);
ok(lb.workshop.samples.logsOmitted.length === 1 && lb.workshop.samples.logsOmitted[0].deadwoodId === 'W5' && lb.workshop.samples.logsOmitted[0].reason === 'complete-breakdown' &&
  !lb.deadwood.logs.some((l) => l.id === 'W5') && lb.deadwood.logs.some((l) => l.id === 'WX'),
  'logs: the stage-5 record is omitted entirely (no mesh, no deadwood position); the -1 record is still drawn');
const lbFallback = buildStandScene(frame([logArea]), withoutWorkshopPacks(prim));
ok(lbFallback.counts.fallenLogs === 5 && lbFallback.counts.workshopLogs === 0 && lbFallback.workshop.deadwood.logStage5Omitted === 1 &&
  !lbFallback.deadwood.logs.some((l) => l.id === 'W5') && lbFallback.deadwood.logs.some((l) => l.id === 'WX'),
  'logs: without the deadwood pack stage 5 is still omitted (no procedural fallback) and -1 keeps the legacy path');
lbFallback.dispose();
const ls = Object.fromEntries(lb.workshop.samples.logs.map((s) => [s.deadwoodId, s]));
ok(ls.W0.modelKey === 'fallen-log-early' && ls.W1.modelKey === 'fallen-log-early' && ls.W2.modelKey === 'fallen-log-weathered' && ls.W4.modelKey === 'fallen-log-weathered' &&
  near(ls.W0.scale[0], 22 / 6, 1e-4) && near(ls.W0.scale[1], 0.3 / 0.26, 1e-4) && near(ls.W2.scale[0], 15 / 6, 1e-4) && near(ls.W2.scale[1], 0.3 / 0.28, 1e-4) &&
  near(ls.W4.scale[1], 0.4 / 0.28, 1e-4),
  'logs: X = engine length (lengthM, else heightM) / 6 m, Y/Z = engine DBH (dbhCm, else stemDiameterM) / reference diameter');
const logMeshes = meshesNamed(lb, 'workshop-log:');
const m = new Matrix4();
const findLog = (key) => logMeshes.find((x) => x.name.startsWith('workshop-log:' + key));
let seatOk = true, yawOk = true;
const order = { 'fallen-log-early': ['W0', 'W1'], 'fallen-log-weathered': ['W2', 'W4'] };
for (const [key, ids] of Object.entries(order)) {
  const mesh = findLog(key);
  ids.forEach((id, i) => {
    mesh.getMatrixAt(i, m);
    const t = new Vector3().setFromMatrixPosition(m);
    if (!near(t.y, 0, 1e-9)) seatOk = false; // at the engine ground: no rest lift
    const [lo] = worldMinY(mesh, i);
    const sunk = key === 'fallen-log-early' ? 0.0214 : 0.0505;
    if (!(lo < 0 && lo > -sunk * ls[id].scale[1] - 0.005)) seatOk = false;
    const axis = new Vector3(1, 0, 0).transformDirection(m);
    const yaw = fallenLogYawRad(logArea.deadwoodLogs.find((l) => l.deadwoodId === id).windBearing);
    if (!(near(axis.x, Math.cos(yaw), 1e-6) && near(axis.z, -Math.sin(yaw), 1e-6) && near(axis.y, 0, 1e-6))) yawOk = false;
  });
}
ok(seatOk, 'logs: placed at the engine ground point; only the authored sunk seating (0.02 m early / 0.05 m weathered, scaled) goes below it');
ok(yawOk, 'logs: tip axis (+X) = fallenLogYawRad(windBearing) about +Y (null bearing -> east-west default)');
ok(logMeshes.every((x) => !lb.pickableTreeMeshes.includes(x)), 'logs: display only, never picked (as before)');
lb.dispose();

// Sloped rack: the log follows the rack normal after the bearing yaw (existing contract).
const slope = squareArea('S', { groundElevations: [
  { centreU: 10, centreV: 30, xM: 10, zM: 10, elevationM: 1.0, polygon: [{ xm: 0, zm: 0 }, { xm: 20, zm: 0 }, { xm: 20, zm: 20 }, { xm: 0, zm: 20 }] },
  { centreU: 30, centreV: 30, xM: 30, zM: 10, elevationM: 3.0, polygon: [{ xm: 20, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 20 }, { xm: 20, zm: 20 }] },
  { centreU: 10, centreV: 10, xM: 10, zM: 30, elevationM: 1.0, polygon: [{ xm: 0, zm: 20 }, { xm: 20, zm: 20 }, { xm: 20, zm: 40 }, { xm: 0, zm: 40 }] },
  { centreU: 30, centreV: 10, xM: 30, zM: 30, elevationM: 3.0, polygon: [{ xm: 20, zm: 20 }, { xm: 40, zm: 20 }, { xm: 40, zm: 40 }, { xm: 20, zm: 40 }] },
], deadwoodLogs: [logRec('SL', 0, 0, { xM: 20, zM: 20 })] });
const slb = buildStandScene({ areaId: 'S', visibleAreas: [slope] }, prim);
const slMesh = meshesNamed(slb, 'workshop-log:')[0];
slMesh.getMatrixAt(0, m);
const up = new Vector3(0, 1, 0).transformDirection(m);
const slSample = slb.workshop.samples.logs[0];
ok(up.y < 0.999 && near(new Vector3().setFromMatrixPosition(m).y, slSample.groundY, 1e-9),
  `logs: on a slope the log tilts with the rack normal (local up y=${up.y.toFixed(4)}) and sits at the sampled engine ground (${slSample.groundY.toFixed(3)} m)`);
slb.dispose();

// Fallback: without the deadwood pack nothing workshop is drawn and the old paths take over unchanged.
const fb = buildStandScene(frame([stumpArea]), withoutWorkshopPacks(prim));
ok(fb.counts.workshopStumps === 0 && fb.counts.brashMats === 0 && fb.counts.stumps === 19 && meshesNamed(fb, 'workshop-').length === 0,
  'fallback: with no deadwood pack, stumps keep the V2 / procedural path and no workshop mesh exists');
fb.dispose();
b1.dispose();
prim.dispose();
console.log(`WORKSHOP-DEADWOOD PASS: ${passed} assertions`);
