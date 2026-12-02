// CCF Multi-2D — Angled 2.5D management graphics: deterministic Node checks of the presentation rules in
// map/view25d/geometry.js (no browser, no GPU). Synthetic MapFrames exercise every MG mark through the real buildStandScene;
// static checks guard the generated asset payload and the "no JS forestry / expiry maths" rule.
// Usage: node tests/view25d-management-graphics/test-mg-units.mjs   (from Tools/MultiRackSitkaP1Lab)
'use strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const g = await import(join(view25d, 'geometry.js'));
const { Matrix4, Vector3 } = await import(join(view25d, 'vendor/three.module.min.js'));

let n = 0;
let failed = 0;
function ok(cond, msg) {
  n += 1;
  if (!cond) { failed += 1; console.log('FAIL ' + msg); }
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// ---- static guards -------------------------------------------------------------------------------------------------------
const geoSrc = readFileSync(join(view25d, 'geometry.js'), 'utf8');
const adapterSrc = readFileSync(join(view25d, 'adapter.js'), 'utf8');
const begin = geoSrc.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD');
const endMarker = '// ==== END GENERATED ASSET PAYLOAD ==== //';
const end = geoSrc.indexOf(endMarker);
const block = geoSrc.slice(begin, end + endMarker.length) + '\n';
ok(begin > 0 && end > begin, 'generated asset block markers present');
ok(createHash('sha256').update(block).digest('hex') === 'a6cc013cd73d69545c36d3a3c3ade6278a2940203a1cc798d6cec3d4d66384b0',
  'generated asset payload block byte-identical to the base (sha256 a6cc013c...)');
const handwritten = geoSrc.slice(0, begin) + adapterSrc;
ok(!/from ['"][^'"]*(store|api|commands)\.js['"]/.test(handwritten), 'geometry.js / adapter.js import nothing from store.js, api.js or commands.js');
ok(!/ecologicalYear/.test(handwritten), 'no ecologicalYear arithmetic in the 2.5D renderer');
ok(!/expiryYear\s*[-+<>]|[-+<>]=?\s*[a-zA-Z.]*expiryYear/.test(handwritten), 'expiryYear is only passed through, never compared or computed');
ok(!/ShelterEffectiveYears|\b8\s*\)\s*\?.*shelter/i.test(handwritten), 'no shelter-age rule in JS');
ok(!/https?:\/\//.test(handwritten.replace(/\/\/[^\n]*/g, '')), 'no external URL in code (offline, vendored Three.js only)');

// ---- ground projection ---------------------------------------------------------------------------------------------------
const flat = g.groundShearOf({ normal: new Vector3(0, 1, 0) });
ok(flat.gx === 0 && flat.gz === 0, 'flat rack: zero shear');
// Plane y = 10 + 0.15 x - 0.05 zScene  ->  normal (-0.15, 1, 0.05)
const sl = g.groundShearOf({ normal: new Vector3(-0.15, 1, 0.05).normalize() });
ok(near(sl.gx, 0.15, 1e-12) && near(sl.gz, -0.05, 1e-12), 'slope shear equals the plane gradient');
const m = g.composeGroundMarker(new Matrix4(), 4, 10 + 0.15 * 4 - 0.05 * -7, -7, 10, sl);
let maxH = 0, maxY = 0;
for (let k = 0; k < 16; k++) {
  const a = (k / 16) * Math.PI * 2;
  const p = new Vector3(Math.cos(a), 0, Math.sin(a)).applyMatrix4(m);
  maxH = Math.max(maxH, Math.abs(Math.hypot(p.x - 4, p.z + 7) - 10));
  maxY = Math.max(maxY, Math.abs(p.y - (10 + 0.15 * p.x - 0.05 * p.z)));
}
ok(maxH < 1e-9 && maxY < 1e-9, `ground-projected unit circle: horizontal radius exactly 10 m and on the plane (errors ${maxH}, ${maxY})`);

// ---- ground sampler: tree bases stand in for absent cell elevations; flat stands stay flat ----------------------------------
const slopeArea = { areaId: 'S', extent: { minXM: 0, minZM: 0, sideM: 40 }, groundElevations: [{ centreU: 1, centreV: 1, elevationM: 0 }, { centreU: 20, centreV: 20, elevationM: 0 }],
  items: [[5, 5], [30, 8], [12, 33], [25, 25]].map(([x, z]) => ({ xM: x, zM: z, elevationM: 10 + 0.15 * x + 0.05 * z })) };
const ss = g.createAreaElevationSampler(slopeArea);
ok(!ss.isFlat && near(ss.sampleY(20, 10), 10 + 3 + 0.5, 1e-6), 'sampler fits the plane through authoritative tree-base elevations when cells carry none');
const fs = g.createAreaElevationSampler({ ...slopeArea, items: slopeArea.items.map((t) => ({ ...t, elevationM: 0 })) });
ok(fs.isFlat && fs.sampleY(20, 10) === 0, 'flat production stand (all elevations 0) stays flat');

// ---- synthetic frames through buildStandScene ----------------------------------------------------------------------------
const prim = g.createSharedPrimitives();
const tree = (id, x, z, extra = {}) => ({ treeId: id, label: 'R1-' + id.slice(-2), speciesLabel: 'Sitka spruce', u: x, v: 40 - z, xM: x, zM: z, radiusM: 2, heightM: 16, dbhCm: 28,
  crownBaseM: 6, status: 'Living', isCrop: false, speciesId: 'sitka-spruce', prunePlanState: null, ...extra });
const area = (id, x0, items, more = {}) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 },
  polygon: [{ xm: x0, zm: 0 }, { xm: x0 + 40, zm: 0 }, { xm: x0 + 40, zm: 40 }, { xm: x0, zm: 40 }], groundElevations: [], items, ...more });
const baseFrame = (areas, more = {}) => ({ areaId: areas[0].areaId, visibleAreas: areas, selection: { kind: null, areaId: areas[0].areaId, id: null },
  mapMode: 'tree', draftIds: [], competition: null, overlay: 'off', spotPreviewRadiusM: Math.sqrt(1 / Math.PI), ...more });
const build = (frame) => { const b = g.buildStandScene(frame, prim); const out = { mg: b.management, counts: b.counts, meshes: b.meshes.map((x) => x.name) }; b.dispose(); return out; };

const items = [
  tree('A-01', 20, 20, { isCrop: true, prunePlanState: 'PendingPrune' }),
  tree('A-02', 23, 20), tree('A-03', 20, 24, { status: 'PendingFell' }), tree('A-04', 16, 19, { status: 'ApprovedFell' }), tree('A-05', 30, 30),
  tree('A-06', 5, 5, { status: 'Felled' }), tree('A-07', 8, 30, { prunePlanState: 'ApprovedPrune' }), tree('A-08', 12, 12, { prunePlanState: 'Pruned?' }),
];
const comp = { targetTreeId: 'A-01', topFive: [{ treeId: 'A-02' }, { treeId: 'A-03' }, { treeId: 'A-04' }] };
const sel = { kind: 'tree', areaId: 'A', id: 'A-01' };
let r = build(baseFrame([area('A', 0, items)], { selection: sel, competition: comp, draftIds: ['A-02', 'A-05'] }));
ok(r.mg.crop.length === 1 && r.mg.crop[0].selected && r.mg.crop[0].ringOpacity === 1 && near(r.mg.crop[0].ringRadiusM, 2.04), 'MG-01 selected Crop Tree: ring 1.0 at 1.02 x crown radius');
ok(r.mg.spacingRing && r.mg.spacingRing.radiusM === 10 && r.mg.spacingRing.samples.every(([x, , z]) => near(Math.hypot(x - 20, z - 20), 10, 1e-3)), 'MG-02 10 m radius ring on the selected Crop Tree');
ok(JSON.stringify(r.mg.competitorLinks.map((l) => l.treeId + ':' + l.state)) === JSON.stringify(['A-02:draft', 'A-03:pending', 'A-04:approved']),
  'MG-03 links follow the engine list order with draft / pending / approved states');
const wr = (id) => r.mg.workRings.filter((w) => w.treeId === id).map((w) => w.action + ':' + w.state).sort().join(',');
ok(wr('A-01') === 'prune:pending' && wr('A-03') === 'fell:pending' && wr('A-04') === 'fell:approved' && wr('A-02') === 'fell:draft' && wr('A-05') === 'fell:draft' &&
  wr('A-06') === '' && wr('A-07') === 'prune:approved' && wr('A-08') === '', 'MG-05 marks only from authoritative status / prune plan state; Felled and unknown prune states get none');
ok(r.mg.brackets && r.mg.brackets.treeId === 'A-01' && r.counts.collars === 0 && !r.meshes.some((x) => /collar/.test(x)), 'MG-04 brackets on the selected tree; no trunk collars');
ok(r.mg.ruler && r.mg.ruler.areaId === 'A' && r.mg.ruler.ticks === 9 && JSON.stringify(r.mg.ruler.majorLabelsM) === '[0,10,20,30,40]', 'MG-07 ruler: 9 ticks at 5 m, labels every 10 m on the active rack');

r = build(baseFrame([area('A', 0, items)], { selection: sel, competition: comp, mapMode: 'cell' }));
ok(r.mg.spacingRing === null && r.mg.competitorLinks.length === 0 && r.mg.brackets !== null, 'MG-02/03 ring and links clear outside Select Tree mode');
r = build(baseFrame([area('A', 0, items.map((t) => (t.treeId === 'A-01' ? { ...t, isCrop: false } : t)))], { selection: sel, competition: comp }));
ok(r.mg.spacingRing === null && r.mg.competitorLinks.length === 0, 'MG-02/03 a non-crop selection shows neither the 10 m ring nor links');
r = build(baseFrame([area('A', 0, items.map((t) => (t.treeId === 'A-01' ? { ...t, isCrop: false } : t)))], { selection: sel, tutorialRingWhileSelecting: true }));
ok(r.mg.spacingRing !== null, 'MG-02 tutorial Crop Tree step shows the 10 m ring like the 2D map');

// Shelters: drawn state = isEffective only (expiryYear is ignored), juveniles and Spot Clear patches as supplied.
const eco = area('A', 0, [tree('A-01', 30, 30)], {
  planted: [{ juvenileId: 'PJ1', speciesId: 'sessile-oak', u: 10, v: 30, heightM: 0.4 }, { juvenileId: 'PJ2', speciesId: 'sessile-oak', u: 20, v: 30, heightM: 2.6 }],
  shelters: [{ shelterId: 'S1', juvenileId: 'PJ1', u: 10, v: 30, isEffective: false, expiryYear: 999 }, { shelterId: 'S2', juvenileId: 'PJ2', u: 20, v: 30, isEffective: true, expiryYear: -5 }],
  spotPatches: [{ patchId: 'SP1', u: 5, v: 5, radiusM: 0.8 }, { patchId: 'SP2', u: 10.3, v: 30, radiusM: 0.564 }],
  spotOrders: [{ orderId: 'O1', u: 30, v: 5, stateTag: 'Pending' }, { orderId: 'O2', u: 32, v: 5, stateTag: 'Approved' }, { orderId: 'O3', u: 34, v: 5, stateTag: 'Mystery' }],
  pineRecruits: [{ recruitId: 'R1', u: 5.2, v: 5, heightM: 0.3, establishYear: 3 }],
  clearCells: [{ column: 1, row: 1, cls: 'clear-cell-pending', polygon: [{ xm: 2.5, zm: 2.5 }, { xm: 5, zm: 2.5 }, { xm: 5, zm: 5 }, { xm: 2.5, zm: 5 }], hasSparedSeedlings: true }],
  customMoistureCells: [{ cellX: 0, cellZ: 0, xm: 0, zm: 0, sizeM: 2.5, moistureClass: 'WetMovingAlluvial' }, { cellX: 1, cellZ: 0, xm: 2.5, zm: 0, sizeM: 2.5, moistureClass: 'Invented' }],
  overlayCells: [{ polygon: [{ xm: 0, zm: 0 }, { xm: 2.5, zm: 0 }, { xm: 2.5, zm: 2.5 }, { xm: 0, zm: 2.5 }], brambleOpacity: '0.42', brackenOpacity: null }],
});
r = build(baseFrame([eco]));
ok(JSON.stringify(r.mg.shelters.map((s) => s.shelterId + ':' + s.effective)) === JSON.stringify(['S1:false', 'S2:true']), 'MG-10 shelter state = isEffective only (expiryYear ignored)');
ok(r.mg.spot.patches.map((p) => p.radiusM).join(',') === '0.8,0.564', 'MG-09 patches keep the supplied radius (no fixed 0.564 substitution)');
ok(JSON.stringify(r.mg.spot.orders.map((o) => o.state)) === JSON.stringify(['Pending', 'Approved']), 'MG-09 order states drawn as supplied; unknown state not drawn');
ok(r.mg.spot.seedlingConflicts.length === 2 && r.mg.spot.seedlingConflicts.some((c) => c.patchId === 'SP1' && c.juvenileId === 'R1') &&
  r.mg.spot.seedlingConflicts.some((c) => c.patchId === 'SP2' && c.juvenileId === 'PJ1'), 'MG-09 a juvenile inside a patch is drawn AND reported (never hidden)');
ok(r.mg.recruits === 1 && r.mg.planted === 2 && r.counts.saplings === 3, 'MG-09 genuine juveniles (planted + natural recruits) all drawn');
ok(r.mg.clearCells.length === 1 && r.mg.clearCells[0].state === 'pending' && r.mg.clearCells[0].hasSparedSeedlings, 'MG-09 ClearUndergrowth stays a cell outline, spared flag passed through');
ok(r.mg.moisture.customCells === 1, 'MG-08 moisture classes outside the supplied palette are not drawn (no guessed class)');
ok(r.mg.undergrowth.bramble === 0 && r.mg.undergrowth.bracken === 0, 'MG-08 undergrowth drawn only with the Undergrowth overlay');
r = build(baseFrame([eco], { overlay: 'undergrowth' }));
ok(r.mg.undergrowth.bramble === 1 && r.mg.undergrowth.bracken === 0 && r.mg.undergrowth.cells[0].bramble === 0.42, 'MG-08 undergrowth cell alpha = supplied cover');

prim.dispose();
console.log(failed === 0 ? `MG-UNITS PASS: ${n} assertions` : `MG-UNITS FAIL: ${failed} of ${n} assertions failed`);
process.exit(failed === 0 ? 0 : 1);
