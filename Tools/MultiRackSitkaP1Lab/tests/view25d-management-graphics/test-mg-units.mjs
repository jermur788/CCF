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
const { Color, Matrix4, Raycaster, Vector3 } = await import(join(view25d, 'vendor/three.module.min.js'));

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
// The V2 tree payload (const ASSET_PAYLOAD_META .. its END marker + newline) stays byte-identical: 7fbb3c6e... is the hash it
// had when it was the end of the file. The Sitka floor pack is a separate generated block appended after it (pack-floor.py).
const v2Start = geoSrc.indexOf('const ASSET_PAYLOAD_META');
const v2End = geoSrc.indexOf(endMarker) + endMarker.length + 1;
const payloadSuffix = Buffer.from(geoSrc.slice(v2Start, v2End), 'utf8');
ok(createHash('sha256').update(payloadSuffix).digest('hex') === '7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017',
  'embedded V2 asset payload (const ASSET_PAYLOAD_META .. END marker) byte-identical (sha256 7fbb3c6e...)');
const floorBegin = geoSrc.indexOf('// ==== BEGIN GENERATED FLOOR PAYLOAD');
const floorEndMarker = '// ==== END GENERATED FLOOR PAYLOAD ==== //';
const floorEnd = geoSrc.indexOf(floorEndMarker);
const floorBlock = geoSrc.slice(floorBegin, floorEnd + floorEndMarker.length) + '\n';
const floorProv = JSON.parse(readFileSync(join(view25d, 'assets/floor-provenance.json'), 'utf8'));
ok(floorBegin > v2End - 2 && floorEnd > floorBegin && geoSrc.endsWith(floorEndMarker + '\n') &&
  createHash('sha256').update(floorBlock).digest('hex') === floorProv.output.generatedBlockSha256,
  `FL-U01 Sitka floor block follows the V2 block, ends the file and matches floor-provenance.json (sha256 ${floorProv.output.generatedBlockSha256.slice(0, 8)}...)`);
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

// ---- Canopy-height marks (owner Option 1, CCF-2D-25D-CANOPY-20261202) -----------------------------------------------------
// Expected heights are computed here independently from the frame's authoritative fields: topY = ground + heightM.
{
  const canopyItems = (elev) => [
    tree('C-01', 20, 20, { isCrop: true, heightM: 18, radiusM: 2.4, prunePlanState: 'PendingPrune' }), // focal Crop Tree
    tree('C-02', 23, 21, { heightM: 22, radiusM: 2.8 }), // taller competitor, crowns overlap
    tree('C-03', 17, 24, { status: 'PendingFell', heightM: 16 }),
    tree('C-04', 15, 17, { status: 'ApprovedFell', heightM: 19 }),
    tree('C-05', 27, 26, { heightM: 26.5, radiusM: 3 }), // tallest stem within 10 m (9.22 m away)
    tree('C-06', 31, 20, { heightM: 33 }), // 11 m away: outside the 10 m ring's local canopy
    tree('C-07', 9.5, 20, { heightM: 15, prunePlanState: 'ApprovedPrune' }), // 10.5 m away
    tree('C-08', 20, 27, { heightM: 24, radiusM: 3.5 }),
    tree('C-09', 25, 12, { status: 'Felled' }),
    tree('C-10', 28, 14, { status: 'NaturalDead', standsAsSnag: true, heightM: 40 }), // snag: not a living crown
    tree('C-11', 18.5, 22, { heightM: 25, radiusM: 2 }), // tall crown right under the C-01 -> C-03 link
    tree('C-12', 34, 34, { isCrop: true, heightM: 12, radiusM: 0.6 }), // young narrow Crop Tree (radius minimum)
  ].map((t) => (elev ? { ...t, elevationM: elev(t.xM, t.zM) } : t));
  const comp = { targetTreeId: 'C-01', topFive: [{ treeId: 'C-02' }, { treeId: 'C-03' }, { treeId: 'C-04' }, { treeId: 'C-08' }] };
  const csel = { kind: 'tree', areaId: 'A', id: 'C-01' };
  const living = (t) => ['Living', 'PendingFell', 'ApprovedFell'].includes(t.status);
  const tmpM = new Matrix4(), tmpP = new Vector3();
  for (const [label, elev] of [['flat', null], ['slope', (x, z) => 10 + 0.15 * x + 0.05 * z]]) {
    const its = canopyItems(elev);
    const groundOf = (t) => (elev ? t.elevationM : 0);
    const topOf = (t) => groundOf(t) + t.heightM;
    const b = g.buildStandScene(baseFrame([area('A', 0, its)], { selection: csel, competition: comp, draftIds: ['C-02'] }), prim);
    const mgc = b.management;
    const byXZ = (x, sz) => its.find((t) => Math.abs(t.xM - x) < 1e-4 && Math.abs(g.sceneZFromWorldZ(t.zM) - sz) < 1e-4);
    // 1. Every instance of every overhead ring / halo / bracket mesh sits above its own tree's authoritative apex.
    const perMesh = {};
    let worst = Infinity, orphan = 0;
    for (const o of b.overheadObjects) {
      if (!o.isInstancedMesh) continue;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, tmpM);
        tmpP.setFromMatrixPosition(tmpM);
        const t = byXZ(tmpP.x, tmpP.z);
        if (!t) { orphan += 1; continue; }
        worst = Math.min(worst, tmpP.y - topOf(t));
        perMesh[o.name] = (perMesh[o.name] || 0) + 1;
      }
    }
    ok(orphan === 0 && worst >= 0.5 - 1e-5, `[${label}] every overhead instance is >= 0.50 m above its tree's apex groundElevation + heightM (min gap ${worst.toFixed(4)} m)`);
    ok(perMesh['crop-halo'] === 2 && perMesh['mg-crop-ring-selected'] === 1 && perMesh['mg-crop-ring-soft'] === 1 && perMesh['mg-overhead-brackets'] === 1 &&
      perMesh['mg-overhead-marker-dotted'] === 1 && perMesh['mg-overhead-marker-dashed'] === 3 && perMesh['mg-overhead-marker-solid'] === 2,
      `[${label}] overhead batches: Crop halos / rings, selection brackets, competitor dotted ring, Pending (Fell, Prune, draft) dashed, Approved (Fell, Prune) solid ${JSON.stringify(perMesh)}`);
    const T = (id) => its.find((t) => t.treeId === id);
    ok(mgc.crop.every((c) => c.overheadY > topOf(T(c.treeId)) && c.ringY > topOf(T(c.treeId))) && mgc.brackets.overheadY > topOf(T('C-01')) &&
      mgc.workRings.length === 5 && mgc.workRings.every((w) => w.overheadY > topOf(T(w.treeId))) &&
      mgc.competitors.length === 4 && mgc.competitors.every((c) => c.overheadY > topOf(T(c.treeId))),
      `[${label}] diagnostics: Crop halo/ring, reticle, Pending/Approved Fell/Prune rings and competitor rings all report overhead Y > ground + heightM`);
    ok(near(mgc.crop.find((c) => c.treeId === 'C-12').ringRadiusM, 1.05) && near(mgc.crop.find((c) => c.treeId === 'C-01').ringRadiusM, 2.4 * 1.02),
      `[${label}] ring radius follows the crown radius (1.02 x) with the 1.05 m minimum for a narrow young crown`);
    // 2. 10 m spacing ring: maxLocalTopY over living stems within 10 m (snag and C-06 / C-07 excluded), + 0.65 m.
    const local = its.filter((t) => living(t) && Math.hypot(t.xM - 20, t.zM - 20) <= 10);
    const expMax = Math.max(...local.map(topOf));
    const sr = mgc.spacingRing;
    const ringMesh = b.rootGroup.children.find((o) => o.name === 'mg-spacing-ring');
    const pa = ringMesh.geometry.getAttribute('position');
    let yErr = 0, rMin = Infinity, rMax = -Infinity, centreErr = 0;
    for (let i = 0; i < pa.count; i++) {
      yErr = Math.max(yErr, Math.abs(pa.getY(i) - (expMax + 0.65)));
      const r = Math.hypot(pa.getX(i) - 20, pa.getZ(i) - g.sceneZFromWorldZ(20));
      rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
    }
    for (let i = 0; i < pa.count; i += 6) { // each quad: i0, o0 share one angle -> mean radius is the centre line
      const ri = Math.hypot(pa.getX(i) - 20, pa.getZ(i) + 20), ro = Math.hypot(pa.getX(i + 1) - 20, pa.getZ(i + 1) + 20);
      centreErr = Math.max(centreErr, Math.abs((ri + ro) / 2 - 10));
    }
    ok(local.length === 7 && near(sr.maxLocalTopY, expMax, 1e-9) && near(sr.ringY, expMax + 0.65, 1e-9) && sr.ringY >= sr.maxLocalTopY && sr.localTreeCount === 7 &&
      sr.samples.every((s) => near(s[1], Number((expMax + 0.65).toFixed(4)), 1e-9)),
      `[${label}] 10 m ring Y = maxLocalTopY ${expMax} + 0.65 (7 living stems within 10 m; the 40 m snag, the 33 m tree 11 m away and the tree 10.5 m away are excluded)`);
    ok(yErr < 1e-4 && centreErr < 1e-4 && rMin > 10 - 0.07 - 1e-4 && rMax < 10 + 0.07 + 1e-4 && sr.radiusM === 10 &&
      sr.samples.every(([x, , z]) => near(Math.hypot(x - 20, z - 20), 10, 1e-3)),
      `[${label}] 10 m ring geometry: horizontal plane (max Y error ${yErr.toExponential(1)}), centre line exactly 10.0 m (max error ${centreErr.toExponential(1)} m), band ${rMin.toFixed(3)}..${rMax.toFixed(3)} m`);
    const stem = b.rootGroup.children.find((o) => o.name === 'mg-spacing-stem');
    const sp = stem.geometry.getAttribute('position');
    ok(near(sp.getY(0), sr.ringY, 1e-4) && near(sp.getY(1), topOf(T('C-01')) + 0.5, 1e-4) && near(sp.getX(0), 20, 1e-5) && near(sp.getX(1), 20, 1e-5) && near(sr.haloY, topOf(T('C-01')) + 0.5, 1e-9),
      `[${label}] centre stem drops from the ring plane (${sr.ringY.toFixed(2)}) to the focal tree's overhead halo (${sr.haloY.toFixed(2)}) at the engine centre`);
    // 3. Connector arcs: endpoints on the two overhead rings, every vertex clears every living crown apex it passes over.
    const needAt = (x, z) => Math.max(-Infinity, ...its.filter((t) => living(t) && Math.hypot(t.xM - x, t.zM - z) <= t.radiusM).map((t) => topOf(t) + 0.5));
    let linkWorst = Infinity, linkVerts = 0;
    for (const name of ['mg-link-competitor', 'mg-link-marked', 'mg-link-approved']) {
      const ln = b.rootGroup.children.find((o) => o.name === name);
      if (!ln) continue;
      const lp = ln.geometry.getAttribute('position');
      for (let i = 0; i < lp.count; i++) {
        const segStart = i % (2 * 24) === 0, segEnd = i % (2 * 24) === 2 * 24 - 1;
        if (segStart || segEnd) continue; // arc endpoints sit on the rings themselves (checked via y0 / y1 below)
        const need = needAt(lp.getX(i), -lp.getZ(i));
        if (Number.isFinite(need)) linkWorst = Math.min(linkWorst, lp.getY(i) - need);
        linkVerts += 1;
      }
    }
    const lk = (id) => mgc.competitorLinks.find((l) => l.treeId === id);
    ok(JSON.stringify(mgc.competitorLinks.map((l) => l.treeId + ':' + l.state)) === JSON.stringify(['C-02:draft', 'C-03:pending', 'C-04:approved', 'C-08:competitor']) &&
      linkVerts > 0 && linkWorst >= -1e-4 && mgc.competitorLinks.every((l) => near(l.y0, topOf(T('C-01')) + 0.52, 1e-9) && l.y1 > topOf(T(l.treeId)) && l.minCrownClearanceM >= 0.5 - 1e-9) &&
      lk('C-03').apexY >= topOf(T('C-11')) + 0.5,
      `[${label}] competitor arcs (engine list only) run ring-to-ring above the canopy: min clearance over crowns beneath ${linkWorst.toFixed(3)} m beyond the 0.5 m margin; the arc to C-03 rises over the 25 m crown in between (apex ${lk('C-03').apexY.toFixed(2)})`);
    // 4. Non-blocking picking: rays through an overhead ring cross it geometrically but never hit it; the tree is hit.
    const pickable = new Set(b.pickableTreeMeshes);
    const haloR = 1.2 * 2.4 * 1.02 * 0.9; // inside the halo band, beyond the C-01 crown edge -> over a neighbouring crown
    const ang = Math.atan2(1, 3); // towards the overlapping C-02 crown
    const ringPt = new Vector3(20 + haloR * Math.cos(ang), topOf(T('C-01')) + 0.5, g.sceneZFromWorldZ(20 + haloR * Math.sin(ang)));
    const rays = [new Vector3(0, -1, 0), new Vector3(-Math.sin(0.7) * Math.sin(0.38), -Math.cos(0.7), -Math.sin(0.7) * Math.cos(0.38)).normalize()];
    let blocked = 0, crossed = 0, treeFirst = 0;
    for (const dir of rays) {
      const rc = new Raycaster(ringPt.clone().addScaledVector(dir, -60), dir);
      const hits = rc.intersectObject(b.rootGroup, true);
      blocked += hits.filter((h) => b.overheadObjects.includes(h.object)).length;
      const stockHits = [];
      for (const o of b.overheadObjects) Object.getPrototypeOf(o).raycast.call(o, rc, stockHits);
      if (stockHits.some((h) => h.object.name === 'crop-halo')) crossed += 1;
      const firstPickable = hits.find((h) => pickable.has(h.object) || b.pickableGroundMeshes.includes(h.object));
      if (firstPickable && pickable.has(firstPickable.object)) treeFirst += 1;
    }
    // A ray through the floating 10 m ring (dash centre) and one along the competitor arcs' path: crossed, never hit.
    const ringA = (0.5 / 160) * Math.PI * 2;
    const ringRay = new Raycaster(new Vector3(20 + 10 * Math.cos(ringA), sr.ringY + 40, g.sceneZFromWorldZ(20 + 10 * Math.sin(ringA))), new Vector3(0, -1, 0));
    const ringStock = [];
    for (const o of b.overheadObjects) Object.getPrototypeOf(o).raycast.call(o, ringRay, ringStock);
    const ringBlocked = ringRay.intersectObject(b.rootGroup, true).filter((h) => b.overheadObjects.includes(h.object)).length;
    const everyNoop = b.overheadObjects.every((o) => o.raycast !== Object.getPrototypeOf(o).raycast);
    ok(b.overheadObjects.length >= 9 && b.overheadObjects.every((o) => !pickable.has(o) && !b.pickableGroundMeshes.includes(o)) && crossed === 2 && blocked === 0 && treeFirst === 2 &&
      ringStock.some((h) => h.object.name === 'mg-spacing-ring') && ringBlocked === 0 && everyNoop,
      `[${label}] raycast: ${b.overheadObjects.length} overhead objects outside the pick lists, each with a no-op raycast; vertical and 40 deg rays cross the Crop halo geometrically (${crossed}/2) yet intersect no overhead object (${blocked}) and reach a tree first (${treeFirst}/2); a ray through the 10 m ring crosses it and is not intercepted (${ringBlocked})`);
    // 5. Overhead materials skip the depth test (readable over opaque crowns); ground marks keep it.
    const mats = b.overheadObjects.map((o) => o.material);
    ok(mats.length >= 9 && mats.every((m) => m.depthTest === true && m.depthWrite === false) && b.overheadObjects.every((o) => o.renderOrder >= 30 && o.renderOrder < 40) &&
      ['markerSolid', 'markerDashed', 'markerDotted', 'brackets', 'cropHalo', 'soilRim', 'xMark'].every((k) => prim.materials[k].depthTest === true),
      `[${label}] overhead materials (${mats.length}) depth-tested with no depth writes (terrain and nearer crowns hide them), render order 30..36 (below badges at 40); ground ring materials still depth-tested`);
    b.dispose();
  }

  // Repair 1 (review Finding 1): a taller competitor whose crown overlaps the link near its endpoint must not throw the arc
  // into a spire. Reviewer case: 18 m Crop Tree -> 26 m competitor 2.8 m away (crown radius 3.5 m), plus a 20 m crown in
  // between. The old lift / max(0.25, sin(pi t)) formula gave apexY ~53 m here.
  {
    const spItems = [
      tree('K-01', 20, 20, { isCrop: true, heightM: 18, radiusM: 2.4 }),
      tree('K-02', 22.8, 20, { heightM: 26, radiusM: 3.5 }),
      tree('K-03', 21.2, 20.4, { heightM: 20, radiusM: 1.0 }),
    ];
    const kb = g.buildStandScene(baseFrame([area('A', 0, spItems)], { selection: { kind: 'tree', areaId: 'A', id: 'K-01' },
      competition: { targetTreeId: 'K-01', topFive: [{ treeId: 'K-02' }] } }), prim);
    const link = kb.management.competitorLinks[0];
    const ln = kb.rootGroup.children.find((o) => o.name === 'mg-link-competitor');
    const lp = ln.geometry.getAttribute('position');
    const needK = (x, z) => Math.max(-Infinity, ...spItems.filter((t) => Math.hypot(t.xM - x, t.zM - z) <= t.radiusM).map((t) => t.heightM + 0.5));
    let worstK = Infinity, maxVertY = -Infinity;
    for (let i = 0; i < lp.count; i++) {
      maxVertY = Math.max(maxVertY, lp.getY(i));
      if (i === 0 || i === lp.count - 1) continue; // endpoints sit on the two rings
      const need = needK(lp.getX(i), -lp.getZ(i));
      if (Number.isFinite(need)) worstK = Math.min(worstK, lp.getY(i) - need);
    }
    const bound = Math.max(link.y0, link.y1) + 3.0;
    ok(Boolean(link) && near(link.y0, 18.52, 1e-9) && near(link.y1, 26.53, 1e-9) && link.apexY <= bound && maxVertY <= bound + 1e-9 &&
      worstK >= -1e-4 && link.minCrownClearanceM >= 0.5 - 1e-9,
      `overlapping taller competitor: arc apex ${link && link.apexY.toFixed(2)} m <= max(y0 ${link && link.y0.toFixed(2)}, y1 ${link && link.y1.toFixed(2)}) + 3.0 m, and every interior vertex still clears the crowns beneath by >= 0.5 m (worst ${worstK.toFixed(3)} m beyond)`);
    kb.dispose();
    // The envelope itself: concave, never below a sample, never above the highest sample.
    const hx = [0, 0.1, 0.2, 0.5, 0.9, 1], hy = [10, 30, 12, 11, 25, 9];
    const hu = g.upperConcaveHull(hx, hy);
    let concave = true;
    for (let i = 1; i + 1 < hx.length; i++) {
      const chord = hu[i - 1] + (hu[i + 1] - hu[i - 1]) * ((hx[i] - hx[i - 1]) / (hx[i + 1] - hx[i - 1]));
      if (hu[i] < chord - 1e-9) concave = false;
    }
    ok(hu.every((y, i) => y >= hy[i] - 1e-9 && y <= 30 + 1e-9) && concave && hu[0] === 10 && hu[5] === 9 && near(hu[1], 30) && near(hu[4], 25),
      `upperConcaveHull: >= every sample, <= the highest sample, concave, passes through the extreme points ${JSON.stringify(hu.map((y) => Number(y.toFixed(3))))}`);
  }

  // Repair 1 (review Finding 3): a dead tree's drawn top follows standsAsSnag (snag 0.78 x H, fallen at ground level).
  {
    const dItems = [tree('D-01', 10, 10, { status: 'NaturalDead', standsAsSnag: true, heightM: 20 }), tree('D-02', 20, 10, { status: 'NaturalDead', standsAsSnag: false, heightM: 20 })];
    const bracketsFor = (id) => {
      const db = g.buildStandScene(baseFrame([area('A', 0, dItems)], { selection: { kind: 'tree', areaId: 'A', id } }), prim);
      const br = db.management.brackets;
      db.dispose();
      return br;
    };
    const snagBr = bracketsFor('D-01'), fallenBr = bracketsFor('D-02');
    ok(snagBr && fallenBr && near(snagBr.topY, 20 * 0.78, 1e-9) && near(snagBr.overheadY, 20 * 0.78 + 0.56, 1e-9) &&
      near(fallenBr.topY, 0.5, 1e-9) && near(fallenBr.overheadY, 0.5 + 0.56, 1e-9),
      `dead-tree selection brackets: standing snag top 0.78 x H (${snagBr && snagBr.topY.toFixed(2)} m), fallen dead tree at ground level (${fallenBr && fallenBr.topY.toFixed(2)} m), not floating at snag height`);
  }

  // Crown apex truth: the drawn crowns end exactly at groundY + heightM, so a 0.5 m clearance is a real gap.
  const pine = g.buildStandScene(baseFrame([area('A', 0, ['scots-pine', 'downy-birch', 'common-alder'].map((sp, k) => tree('P-0' + k, 10 + 10 * k, 20, { speciesId: sp, heightM: 17, radiusM: 2.2, isCrop: true })))]), prim);
  let crownTop = -Infinity;
  for (const o of pine.rootGroup.children) {
    if (!o.isInstancedMesh || !/^crown:/.test(o.name)) continue;
    o.geometry.computeBoundingBox();
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, tmpM); crownTop = Math.max(crownTop, o.geometry.boundingBox.max.clone().applyMatrix4(tmpM).y); }
  }
  ok(near(crownTop, 17, 1e-5) && pine.management.crop.length === 3 && pine.management.crop.every((c) => c.overheadY - crownTop >= 0.5 - 1e-5),
    `procedural crown apex (pine, birch, alder fallback species) = groundY + heightM (${crownTop.toFixed(5)} m); Crop halo ${(pine.management.crop[0].overheadY - crownTop).toFixed(3)} m above it`);
  pine.dispose();
  let assetWorst = 0, assetModels = 0;
  if (prim.assets && prim.assets.ready) {
    for (const sp of g.ASSET_SPECIES) {
      for (const v of g.ASSET_TREE_VARIANTS) {
        for (const lod of [0, 1, 2]) {
          const mdl = prim.assets.modelFor(sp, v, lod);
          const tr = g.assetTreeTransforms(mdl.reference, 23, 0.35, 2.6, 9);
          for (const p of mdl.primitives.filter((q) => q.node === 'Crown')) {
            p.geometry.computeBoundingBox();
            assetWorst = Math.max(assetWorst, tr.crownYOffset + p.geometry.boundingBox.max.y * tr.crownScale[1] - 23);
          }
          assetModels += 1;
        }
      }
    }
  }
  ok(assetModels === 27 && assetWorst < 1e-4, `asset crowns (3 species x 3 variants x 3 LODs) never rise above H (worst ${assetWorst.toExponential(1)} m)`);

  // Missing authoritative height is reported, never silently trusted.
  const miss = g.buildStandScene(baseFrame([area('A', 0, [tree('M-01', 10, 10, { heightM: null }), tree('M-02', 20, 20)])]), prim);
  ok(miss.management.canopy.missingHeight.length === 1 && miss.management.canopy.missingHeight[0].treeId === 'M-01', 'a living tree without heightM is listed in canopy.missingHeight');
  miss.dispose();

  // Ground-level items stay on the forest floor: Spot Clear orders, placement previews, a selected sapling's brackets,
  // the expired-shelter X, the ruler.
  const gnd = g.buildStandScene(baseFrame([{ ...eco, planted: eco.planted.map((p) => ({ ...p, isSelected: p.juvenileId === 'PJ2' })) }],
    { plantDraft: { areaId: 'A', u: 15, v: 15 } }), prim);
  const maxInstY = (name) => {
    const o = gnd.rootGroup.children.find((x) => x.name === name);
    if (!o) return null;
    let y = -Infinity;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, tmpM); y = Math.max(y, tmpP.setFromMatrixPosition(tmpM).y); }
    return y;
  };
  const rulerY = (() => { const o = gnd.rootGroup.children.find((x) => x.name === 'mg-ruler-ticks'); const p = o.geometry.getAttribute('position'); let y = -Infinity; for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i)); return y; })();
  ok(maxInstY('marker-dashed') < 0.2 && maxInstY('marker-solid') < 0.2 && maxInstY('mg-brackets') < 0.2 && maxInstY('mg-shelter-expired-x') < 0.2 && maxInstY('mg-spot-soil') < 0.2 &&
    rulerY < 0.2 && gnd.management.brackets.kind === 'juvenile' && !gnd.overheadObjects.some((o) => ['marker-dashed', 'marker-solid', 'mg-brackets', 'mg-ruler-ticks'].includes(o.name)),
    'ground-level items (Spot Clear rings, Plant preview, sapling brackets, expired-shelter X, soil disk, ruler) stay on the forest floor');
  gnd.dispose();
}

// ---- Selection polish: focal vs competitor crown shading (CCF-2D-25D-SELECTION-20261202) -----------------------------------
// Reads the instance colours the renderer actually wrote for the crowns (procedural path in Node) and compares them in
// colour and in greyscale (Rec. 709 luminance), for a clicked tree that is NOT a Crop Tree yet.
{
  const spItems = [tree('S-01', 20, 20), tree('S-02', 23, 20), tree('S-03', 20, 24), tree('S-04', 16, 19), tree('S-05', 32, 32), tree('S-06', 6, 34),
    tree('S-07', 30, 8, { status: 'PendingFell' })];
  const spSel = { kind: 'tree', areaId: 'S', id: 'S-01' };
  const spComp = { targetTreeId: 'S-01', topFive: [{ treeId: 'S-02' }, { treeId: 'S-03' }, { treeId: 'S-04' }] };
  const crownColours = (frame) => {
    const b = g.buildStandScene(frame, prim);
    const out = {};
    const c = new Color();
    for (const mesh of b.pickableTreeMeshes) {
      if (!mesh.instanceColor || !/crown/i.test(mesh.name || '') || !mesh.userData || !mesh.userData.lookup) continue;
      mesh.userData.lookup.forEach((pick, i) => { mesh.getColorAt(i, c); out[pick.treeId] = [c.r, c.g, c.b]; });
    }
    const mg = b.management;
    b.dispose();
    return { out, mg };
  };
  const lumOf = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const grey = (rgb) => { const y = lumOf(rgb); return [y, y, y]; };
  const base = crownColours(baseFrame([area('S', 0, spItems)]));
  const pre = crownColours(baseFrame([area('S', 0, spItems)], { selection: spSel, competition: spComp }));
  const ratio = (a, b2) => lumOf(a) / lumOf(b2);
  const f = pre.out['S-01'], comps = ['S-02', 'S-03', 'S-04'].map((id) => pre.out[id]), others = ['S-05', 'S-06'].map((id) => pre.out[id]);
  ok(Object.keys(base.out).length === spItems.length && f && comps.every(Boolean) && others.every(Boolean), 'SP-U01 every standing crown has an instance colour (procedural path)');
  ok(pre.mg.selectionShade.focal && pre.mg.selectionShade.focal.treeId === 'S-01' && pre.mg.selectionShade.focal.shade === g.SELECTION_FOCAL_SHADE &&
    JSON.stringify(pre.mg.selectionShade.competitors.map((x) => x.treeId)) === JSON.stringify(['S-02', 'S-03', 'S-04']) &&
    pre.mg.selectionShade.competitors.every((x) => x.shade === g.SELECTION_COMPETITOR_SHADE) && pre.mg.selectionShade.dimmedOthers === 3,
    'SP-U02 pre-Crop click: diagnostics name the focal tree, the engine competitors (same order) and 3 dimmed others');
  ok(comps.every((c) => ratio(f, c) >= 1.6) && comps.every((c) => ratio(f, base.out['S-01']) >= 1.5 && lumOf(c) < lumOf(f)),
    `SP-U03 focal crown luminance >= 1.6 x every competitor (${comps.map((c) => ratio(f, c).toFixed(2)).join(', ')}) and >= 1.5 x its own base shade`);
  ok(comps.every((c) => others.every((o) => ratio(c, o) >= 1.3)), `SP-U04 competitors step down from the focal tree but stay above the other dimmed crowns (${ratio(comps[0], others[0]).toFixed(2)} x)`);
  ok(comps.every((c) => grey(f)[0] - grey(c)[0] >= 0.35), `SP-U05 greyscale: focal grey ${grey(f)[0].toFixed(3)} vs competitor grey ${grey(comps[0])[0].toFixed(3)} (difference >= 0.35 linear)`);
  const warmth = (rgb) => rgb[0] / rgb[2];
  ok(comps.every((c, k) => warmth(c) > warmth(base.out[['S-02', 'S-03', 'S-04'][k]]) * 1.3), 'SP-U06 colour: competitor tint is warm-muted (red/blue ratio raised >= 1.3 x over its base), distinct in hue as well as value');
  ok(others.every((o, k) => { const b0 = base.out[['S-05', 'S-06'][k]]; return o.every((v, j) => near(v, b0[j] * g.SELECTION_OTHER_DIM, 1e-6)); }),
    'SP-U07 non-selected, non-competitor crowns keep the existing behaviour (base x 0.52 while a competition reading is shown)');
  const noComp = crownColours(baseFrame([area('S', 0, spItems)], { selection: spSel }));
  ok(ratio(noComp.out['S-01'], base.out['S-01']) >= 1.5 && ['S-02', 'S-05', 'S-07'].every((id) => noComp.out[id].every((v, j) => near(v, base.out[id][j], 1e-6))) &&
    noComp.mg.selectionShade.competitors.length === 0 && noComp.mg.selectionShade.dimmedOthers === 0,
    'SP-U08 focal highlight applies on click before any competition reading arrives; every other crown is exactly its base shade');
  const none = crownColours(baseFrame([area('S', 0, spItems)]));
  ok(none.mg.selectionShade.focal === null && Object.keys(none.out).every((id) => none.out[id].every((v, j) => near(v, base.out[id][j], 1e-9))), 'SP-U09 no selection: no focal tier, all crowns at base');
  const pendFocal = crownColours(baseFrame([area('S', 0, spItems)], { selection: { kind: 'tree', areaId: 'S', id: 'S-07' } }));
  ok(ratio(pendFocal.out['S-07'], base.out['S-07']) >= 1.5 && pendFocal.out['S-07'][0] > pendFocal.out['S-07'][2] * 2, 'SP-U10 a selected Pending Fell tree keeps its amber hue under the focal lift');
  // Marks are unchanged by the shading: same canopy marks / ring / links as without the shading tiers for a selected Crop Tree.
  const cropItems = spItems.map((t) => (t.treeId === 'S-01' ? { ...t, isCrop: true } : t));
  const cr = crownColours(baseFrame([area('S', 0, cropItems)], { selection: spSel, competition: spComp }));
  ok(cr.mg.spacingRing && cr.mg.spacingRing.radiusM === 10 && cr.mg.competitorLinks.length === 3 && cr.mg.brackets && cr.mg.brackets.treeId === 'S-01' &&
    cr.mg.selectionShade.focal.treeId === 'S-01' && ratio(cr.out['S-01'], cr.out['S-02']) >= 1.6, 'SP-U11 Crop Tree selected: 10 m ring, 3 links and brackets still drawn alongside the focal / competitor tiers');
}
{
  // Static guards for the adapter's pointer handling (the live behaviour is checked in Chromium by drive-selection.mjs).
  // CCF-2D-25D-QUICKMARK-20261202: the right / middle travel gate is now QUICK_MARK_TRAVEL_PX (10 px); left keeps 5 px.
  ok(/QUICK_MARK_ACTIONS = Object\.freeze\(\{ 1: 'fell', 2: 'crop' \}\)/.test(adapterSrc) && /travelPx > QUICK_MARK_TRAVEL_PX\) return outcome\('drag'\)/.test(adapterSrc) &&
    /if \(!sel \|\| sel\.kind !== 'tree' \|\| !sel\.id\) return outcome\('no-selection'\)/.test(adapterSrc),
    'SP-U12 adapter: right = crop, middle = fell, gated on travel <= 10 px and on a tree being selected');
  ok(/addEventListener\('contextmenu', onContextMenu\)/.test(adapterSrc) && /addEventListener\('auxclick', onAuxClick\)/.test(adapterSrc) &&
    /removeEventListener\('contextmenu', onContextMenu\)/.test(adapterSrc) && /canvasEl\.addEventListener\('mousedown', onMouseDownAux\)/.test(adapterSrc),
    'SP-U13 context menu / middle autoscroll suppressed on the canvas only, and the listeners are removed on destroy');
  const mainSrc = readFileSync(join(here, '../../src/Ui/multi/main.js'), 'utf8');
  const qm = mainSrc.slice(mainSrc.indexOf('function handleQuickMark'), mainSrc.indexOf('async function handleMapIntent'));
  ok(qm.length > 200 && /onCrop\(\)/.test(qm) && /onAddReference\(\)/.test(qm) && /removePending\(areaId, treeId\)/.test(qm) && !/call\(|api\/multi|onApprove|openExecuteDialog|onExecute/.test(qm) &&
    /state\.inspection/.test(qm) && /onQuickMark: handleQuickMark/.test(mainSrc),
    'SP-U14 main.js quick marks reuse onCrop / onAddReference / removePending only (no direct API call, never Approve or Execute) and are off in survey inspection');
}

{
  // ---- Physical-mouse quick marks (CCF-2D-25D-QUICKMARK-20261202) ------------------------------------------------------
  // The adapter's press bookkeeping (createPressTracker) is replayed with event sequences recorded from headed Chromium
  // 148 and Firefox 159 driven by real X11 input (xdotool, see real-input-xdotool.mjs). Routing mirrors the adapter:
  // pointerdown / pointermove / pointerup / pointercancel reach the tracker; contextmenu, mousedown, auxclick, click and
  // wheel only ever call preventDefault there (QM-U08 guards that), so the replay skips them.
  const { createPressTracker, QUICK_MARK_TRAVEL_PX } = await import(join(view25d, 'adapter.js'));
  const E = (type, button, buttons, x, y, pointerId = 1) => ({ type, button, buttons, clientX: x, clientY: y, pointerId });
  function replay(seq, tracker = createPressTracker()) {
    const decisions = [];
    for (const e of seq) {
      if (e.type === 'pointerdown') tracker.down(e);
      else if (e.type === 'pointermove') tracker.move(e);
      else if (e.type === 'pointerup') { const r = tracker.up(e); if (r.kind !== 'none') decisions.push(r); }
      else if (e.type === 'pointercancel') tracker.cancel();
    }
    return { decisions, idle: tracker.active === null, tracker };
  }
  const one = (r, kind, button) => r.decisions.length === 1 && r.decisions[0].kind === kind && r.decisions[0].button === button && r.idle;
  // Chromium (pointerId 1): contextmenu fires straight after mousedown on Linux, auxclick after pointerup.
  const chromeRight = [E('pointerdown', 2, 2, 800, 471), E('mousedown', 2, 2, 800, 471), E('contextmenu', 2, 2, 800, 471), E('gotpointercapture', 2, 0, 800, 471),
    E('pointerup', 2, 0, 800, 471), E('mouseup', 2, 0, 800, 471), E('lostpointercapture', 2, 0, 800, 471), E('auxclick', 2, 0, 800, 471)];
  const chromeMiddle = [E('pointerdown', 1, 4, 800, 471), E('mousedown', 1, 4, 800, 471), E('gotpointercapture', 1, 0, 800, 471), E('pointerup', 1, 0, 800, 471),
    E('mouseup', 1, 0, 800, 471), E('lostpointercapture', 1, 0, 800, 471), E('auxclick', 1, 0, 800, 471)];
  // Firefox (pointerId 0): same order except mouseup after lostpointercapture.
  const ffRight = [E('pointerdown', 2, 2, 800, 497, 0), E('mousedown', 2, 2, 800, 497, 0), E('contextmenu', 2, 2, 800, 497, 0), E('pointerup', 2, 0, 800, 497, 0),
    E('lostpointercapture', 2, 0, 800, 497, 0), E('mouseup', 2, 0, 800, 497, 0), E('auxclick', 2, 0, 800, 497, 0)];
  const ffMiddle = [E('pointerdown', 1, 4, 800, 497, 0), E('mousedown', 1, 4, 800, 497, 0), E('pointerup', 1, 0, 800, 497, 0), E('lostpointercapture', 1, 0, 800, 497, 0),
    E('mouseup', 1, 0, 800, 497, 0), E('auxclick', 1, 0, 800, 497, 0)];
  ok(QUICK_MARK_TRAVEL_PX === 10, 'QM-U00 right / middle quick-mark travel allowance is 10 px (separate from the 5 px left-click rule)');
  ok([[chromeRight, 2], [chromeMiddle, 1], [ffRight, 2], [ffMiddle, 1]].every(([s, b]) => { const r = replay(s); return one(r, 'click', b) && r.decisions[0].travelPx === 0; }),
    'QM-U01 recorded stationary right / middle sequences (Chromium + Firefox, real X11 input) each end in exactly one click of that button');
  // Real hand drift while the button is held (6-9 px), as recorded with xdotool paths.
  const jitter = (button, mask, path, end) => [E('pointerdown', button, mask, 800, 471), E('mousedown', button, mask, 800, 471),
    ...(button === 2 ? [E('contextmenu', 2, 2, 800, 471)] : []), ...path.map(([dx, dy]) => E('pointermove', -1, mask, 800 + dx, 471 + dy)),
    E('pointerup', button, 0, 800 + end[0], 471 + end[1]), E('auxclick', button, 0, 800 + end[0], 471 + end[1])];
  const jit = [jitter(2, 2, [[3, 1], [6, 3], [7, 4], [6, 4]], [6, 4]), jitter(2, 2, [[-2, 3], [-5, 6], [-4, 6]], [-4, 6]), jitter(1, 4, [[2, 2], [5, 4], [6, 4]], [6, 4]),
    jitter(1, 4, [[4, 3], [7, 5]], [7, 5]), jitter(2, 2, [[0, 6]], [0, 6]), jitter(1, 4, [[9, 0]], [9, 0])];
  const jr = jit.map((s) => replay(s));
  ok(jr.every((r, k) => one(r, 'click', k === 2 || k === 3 || k === 5 ? 1 : 2) && r.decisions[0].travelPx > 5 && r.decisions[0].travelPx <= 10),
    `QM-U02 right / middle clicks with 6-9 px of real drift still count as clicks (travel ${jr.map((r) => r.decisions[0] && r.decisions[0].travelPx.toFixed(2)).join(', ')} px)`);
  const drag = (button, mask, dx, dy, steps = 12) => [E('pointerdown', button, mask, 800, 471), ...(button === 2 ? [E('contextmenu', 2, 2, 800, 471)] : []),
    ...Array.from({ length: steps }, (_, i) => E('pointermove', -1, mask, 800 + (dx * (i + 1)) / steps, 471 + (dy * (i + 1)) / steps)), E('pointerup', button, 0, 800 + dx, 471 + dy)];
  const dr = [replay(drag(2, 2, 20, 13)), replay(drag(1, 4, 4, 22)), replay(drag(2, 2, 12, 0, 3)), replay(drag(1, 4, 0, -15, 4)),
    replay([E('pointerdown', 2, 2, 800, 471), E('pointermove', -1, 2, 806, 471), E('pointermove', -1, 2, 812, 471), E('pointermove', -1, 2, 806, 471), E('pointerup', 2, 0, 800, 471)])];
  ok(dr.every((r, k) => one(r, 'drag', k === 1 || k === 3 ? 1 : 2) && r.decisions[0].travelPx >= 12),
    `QM-U03 genuine right / middle drags (24, 22, 12, 15 px, and 12 px out-and-back) stay drags and never become clicks (travel ${dr.map((r) => r.decisions[0].travelPx.toFixed(1)).join(', ')})`);
  const at = (button, mask, dx, dy) => replay([E('pointerdown', button, mask, 0, 0), E('pointermove', -1, mask, dx, dy), E('pointerup', button, 0, dx, dy)]).decisions[0].kind;
  const leftOut = replay([E('pointerdown', 0, 1, 0, 0), E('pointermove', -1, 1, 8, 0), E('pointerup', 0, 0, 2, 0)]).decisions[0].kind;
  ok(at(2, 2, 6, 8) === 'click' && at(2, 2, 6, 8.01) === 'drag' && at(1, 4, 10, 0) === 'click' && at(1, 4, 10.01, 0) === 'drag' &&
    at(0, 1, 3, 4) === 'click' && at(0, 1, 3, 4.1) === 'drag' && at(0, 1, 6, 0) === 'drag' && leftOut === 'click',
    'QM-U04 boundaries: right / middle click up to exactly 10 px of travel; left keeps its original rule (end offset <= 5 px, so 6 px is an orbit)');
  // Linux ordering: contextmenu on mousedown (before any release), auxclick after pointerup, plus a duplicate contextmenu / auxclick
  // and a wheel notch during a middle press. None of them cancels or repeats the decision.
  const noisy = [E('pointerdown', 2, 2, 800, 471), E('contextmenu', 2, 2, 800, 471), E('contextmenu', 2, 2, 800, 471), E('pointerup', 2, 0, 800, 471),
    E('auxclick', 2, 0, 800, 471), E('auxclick', 2, 0, 800, 471), E('click', 0, 0, 800, 471)];
  const wheelMid = [E('pointerdown', 1, 4, 800, 471), E('mousedown', 1, 4, 800, 471), E('wheel', 0, 4, 800, 471), E('pointermove', -1, 4, 803, 473),
    E('wheel', 0, 4, 803, 473), E('pointerup', 1, 0, 804, 474), E('auxclick', 1, 0, 804, 474)];
  const rn = replay(noisy), rw = replay(wheelMid);
  ok(one(rn, 'click', 2) && one(rw, 'click', 1) && Math.abs(rw.decisions[0].travelPx - Math.hypot(4, 3)) < 1e-9,
    'QM-U05 contextmenu-on-mousedown, repeated contextmenu / auxclick and wheel notches during a middle press neither cancel nor double-fire the single click');
  // Reversed-release chord as recorded in Chromium: left down, right down (pointermove), left up (pointermove), right up (pointerup b=2).
  const chord = [E('pointerdown', 0, 1, 800, 471), E('mousedown', 0, 1, 800, 471), E('pointermove', 2, 3, 800, 471), E('mousedown', 2, 3, 800, 471),
    E('contextmenu', 2, 3, 800, 471), E('pointermove', 0, 2, 800, 471), E('mouseup', 0, 2, 800, 471), E('click', 0, 2, 800, 471), E('pointerup', 2, 0, 800, 471)];
  const rc = replay(chord);
  const after = replay(chromeRight, rc.tracker);
  ok(rc.decisions.length === 1 && rc.decisions[0].kind === 'released' && rc.idle && one(after, 'click', 2),
    'QM-U06 reversed-release chord: the final pointerup (buttons 0, a different button) ends the press with no action, so nothing stays held and the next right click works');
  const partial = replay([E('pointerdown', 0, 1, 800, 471), E('pointermove', 2, 3, 800, 471), E('pointerup', 2, 2, 800, 471)]);
  ok(partial.decisions.length === 0 && partial.tracker.active && partial.tracker.active.button === 0, 'QM-U06b a different button released while another is still down leaves the original press alone');
  const rcan = replay([E('pointerdown', 2, 2, 800, 471), E('contextmenu', 2, 2, 800, 471), E('pointercancel', 2, 0, 800, 471), E('pointerup', 2, 0, 800, 471)]);
  ok(rcan.decisions.length === 0 && rcan.idle, 'QM-U07 a pointercancel before pointerup ends the press with no click');
  ok(replay([E('pointerdown', 7, 0, 0, 0), E('pointerup', 7, 0, 0, 0)]).decisions.length === 0 && replay([E('pointerdown', 3, 8, 0, 0), E('pointerup', 3, 0, 0, 0)]).decisions.length === 0,
    'QM-U09 buttons other than left / middle / right (back / forward / pen eraser) are ignored');
  const body = (name) => { const i = adapterSrc.indexOf('    ' + name + ' = (event) =>'); return i < 0 ? '' : adapterSrc.slice(i, adapterSrc.indexOf('\n', i)); };
  const auxBodies = ['onContextMenu', 'onMouseDownAux', 'onAuxClick', 'onWheelDuringPress'].map(body);
  ok(auxBodies.every((b) => b.length > 0 && /preventDefault\(\)/.test(b) && !/tryQuickMark|presses\.(down|up|cancel|move)|emitIntent|onQuickMark/.test(b)) &&
    /canvasEl\.addEventListener\('wheel', onWheelDuringPress, \{ passive: false \}\)/.test(adapterSrc) && /removeEventListener\('wheel', onWheelDuringPress\)/.test(adapterSrc) &&
    /presses\.active && presses\.active\.button === 1\) event\.preventDefault\(\)/.test(adapterSrc),
    'QM-U08 contextmenu / middle mousedown / auxclick / wheel handlers only preventDefault (the wheel only during a middle press) and never touch the press or dispatch');
  const up = adapterSrc.slice(adapterSrc.indexOf('onPointerUp = (event) =>'), adapterSrc.indexOf('onPointerCancel = () =>'));
  ok(/const press = presses\.up\(event\)/.test(up) && up.indexOf('refreshCursorSoon()') < up.indexOf("press.kind === 'released') return") &&
    /tryQuickMark\(press\.button, press\.travelPx\)/.test(up) && /const DRAG_THRESHOLD_PX = 5;/.test(adapterSrc),
    'QM-U10 adapter wiring: pointerup refreshes the cursor before returning on a released chord, quick marks take only the button and travel (no pointer position), left keeps DRAG_THRESHOLD_PX = 5');
  // Owner decision 2026-12-03: a right / middle click anywhere on the canvas acts on the selected tree; the pointer is not hit-tested.
  const tq = adapterSrc.slice(adapterSrc.indexOf('function tryQuickMark('), adapterSrc.indexOf('\n  }\n', adapterSrc.indexOf('function tryQuickMark(')));
  ok(tq.length > 200 && !/hitTestClientPoint|treePickAt|clientX|clientY/.test(tq) && /areaId: sel\.areaId, treeId: sel\.id/.test(tq) &&
    tq.indexOf("outcome('drag')") < tq.indexOf("outcome('no-selection')") && tq.indexOf("outcome('mode')") < tq.indexOf('deps.onQuickMark(request)'),
    'QM-U12 tryQuickMark never reads the pointer position: it targets the selection (areaId / id), after the drag, Select Tree mode and no-selection gates');
  const mainSrc2 = readFileSync(join(here, '../../src/Ui/multi/main.js'), 'utf8');
  const qm2 = mainSrc2.slice(mainSrc2.indexOf('function handleQuickMark'), mainSrc2.indexOf('async function handleMapIntent'));
  ok(/if \(state\.busy\) \{ notSent\(/.test(qm2) && /if \(!livingIn\(areaId, treeId\)\) \{ notSent\(/.test(qm2) && /tier: 'info'/.test(qm2) && !/if \(state\.busy\) return;/.test(qm2),
    'QM-U11 main.js: a quick mark on the selected tree while busy or on a non-living tree shows a non-blocking "Not sent" note instead of doing nothing');
}

{
  // ---- Sitka closed-canopy forest floor (owner floor pack; presentation only) -----------------------------------------
  const fd = g.decodeFloorPayload();
  const propKeys = Object.keys(fd.props).sort();
  ok(fd.format === 'ccf-view25d-floor/1' && fd.groundTileM === 4 && JSON.stringify(fd.textureKeys) === JSON.stringify(['sitka-floor', 'sitka-floor-scatter']) &&
    JSON.stringify(propKeys) === JSON.stringify(Object.keys(floorProv.embeddedProps).sort()) && propKeys.length === 5 &&
    propKeys.every((k) => fd.props[k].triangles === floorProv.embeddedProps[k].triangles && fd.props[k].index.length === fd.props[k].triangles * 3),
    `FL-U02 floor payload decodes: 4 m ground tile, 2 textures, ${propKeys.length} props with the provenance triangle counts`);
  const sitkaItems = [[8, 8], [20, 10], [32, 12], [10, 30], [22, 22], [30, 32]].map(([x, z], k) => tree('F-0' + k, x, z));
  const floorBuild = (its) => {
    const b = g.buildStandScene(baseFrame([area('F', 0, its)]), prim);
    const scatterMeshes = b.rootGroup.children.filter((o) => o.userData && o.userData.role === 'floor-scatter');
    const out = { floor: b.floor, scatterMeshes: scatterMeshes.map((o) => ({ name: o.name, count: o.count, cast: o.castShadow, receive: o.receiveShadow,
      picked: b.pickableTreeMeshes.includes(o) || b.pickableGroundMeshes.includes(o) })) };
    b.dispose();
    return out;
  };
  const fs1 = floorBuild(sitkaItems);
  const expected = Object.fromEntries(propKeys.map((k) => [k, Math.round(fd.props[k].densityPerM2 * 1600)]));
  ok(fs1.floor.available && fs1.floor.areas.length === 1 && fs1.floor.areas[0].surface === 'sitka-floor' && fs1.floor.areas[0].tileM === 4 && fs1.floor.areas[0].sitkaShare === 1 &&
    JSON.stringify(fs1.floor.scatter) === JSON.stringify(expected),
    `FL-U03 all-Sitka rack: Sitka floor on a 4 m tile and the calibrated scatter on 1,600 m2 (${JSON.stringify(fs1.floor.scatter)})`);
  ok(fs1.scatterMeshes.length === 5 && fs1.scatterMeshes.every((m) => !m.cast && m.receive && !m.picked) &&
    fs1.floor.scatterTriangles === propKeys.reduce((s, k) => s + expected[k] * fd.props[k].triangles, 0),
    `FL-U04 scatter: 5 instanced batches, receive but cast no shadow, never in the pick lists (${fs1.floor.scatterTriangles} triangles)`);
  const mixed = sitkaItems.map((t, k) => (k < 3 ? { ...t, speciesId: k === 0 ? 'sessile-oak' : 'beech', speciesLabel: 'Broadleaf' } : t));
  const fs2 = floorBuild(mixed);
  ok(fs2.floor.areas[0].surface !== 'sitka-floor' && fs2.floor.areas[0].tileM === 8 && fs2.floor.areas[0].sitkaShare === 0.5 && fs2.scatterMeshes.length === 0 &&
    Object.keys(fs2.floor.scatter).length === 0,
    `FL-U05 mixed rack (50 % Sitka): keeps the V2 / procedural floor on its 8 m tile and gets no Sitka scatter (${fs2.floor.areas[0].surface})`);
  const share = (its) => g.sitkaFloorShare({ items: its });
  const t4 = (sp, status = 'Living') => ({ speciesId: sp, status });
  ok(share([t4('sitka-spruce'), t4('sitka-spruce'), t4('sitka-spruce'), t4('beech')]) === 0.75 &&
    floorBuild(sitkaItems.map((t, k) => (k < 2 ? { ...t, speciesId: 'beech' } : t))).floor.areas[0].surface !== 'sitka-floor' &&
    floorBuild(sitkaItems.map((t, k) => (k < 1 ? { ...t, speciesId: 'beech' } : t))).floor.areas[0].surface === 'sitka-floor' &&
    share([t4('sitka-spruce'), t4('beech', 'Felled'), t4('beech', 'NaturalDead')]) === 1 && share([]) === 0,
    'FL-U06 Sitka share counts standing stems only (felled / naturally dead excluded); a rack needs >= 75 % Sitka for the Sitka floor');
  const sampler = g.createAreaElevationSampler(area('F', 0, sitkaItems));
  const propsForRecs = Object.fromEntries(propKeys.map((k) => [k, { densityPerM2: fd.props[k].densityPerM2, footprintRadiusM: fd.props[k].footprintRadiusM }]));
  const recA = g.floorScatterRecords(area('F', 0, sitkaItems), sampler, propsForRecs);
  const recB = g.floorScatterRecords(area('F', 0, sitkaItems), sampler, propsForRecs);
  const recOther = g.floorScatterRecords(area('G', 0, sitkaItems), sampler, propsForRecs);
  let minClear = Infinity, outside = 0;
  for (const k of propKeys) {
    for (const rr of recA[k]) {
      if (!(rr.xM >= 0 && rr.xM <= 40 && rr.zM >= 0 && rr.zM <= 40)) outside += 1;
      for (const t of sitkaItems) minClear = Math.min(minClear, Math.hypot(rr.xM - t.xM, rr.zM - t.zM) - t.dbhCm / 200 - (fd.props[k].footprintRadiusM + 0.3) * rr.s);
    }
  }
  ok(JSON.stringify(recA) === JSON.stringify(recB) && JSON.stringify(recA) !== JSON.stringify(recOther) && outside === 0 && minClear >= 0,
    `FL-U07 scatter is deterministic per rack id, inside the rack polygon and clear of every stem (min spare ${minClear.toFixed(3)} m)`);
  ok(!/forest-floor pack[^\n]*(year|age|ecologicalYear)/i.test(geoSrc.slice(0, begin)) && /visual calibration/.test(geoSrc.slice(0, begin)),
    'FL-U08 the floor scatter reads no time / age state and is documented as visual calibration');
}

prim.dispose();
console.log(failed === 0 ? `MG-UNITS PASS: ${n} assertions` : `MG-UNITS FAIL: ${failed} of ${n} assertions failed`);
process.exit(failed === 0 ? 0 : 1);
