// CCF Multi-2D — Angled 2.5D management graphics: deterministic Node checks of the presentation rules in
// map/view25d/geometry.js (no browser, no GPU). Synthetic MapFrames exercise every MG mark through the real buildStandScene;
// static checks guard the generated asset payload and the "no JS forestry / expiry maths" rule.
// Usage: node tests/view25d-management-graphics/test-mg-units.mjs   (from Tools/MultiRackSitkaP1Lab)
'use strict';
import { generatedSource } from '../shared/woodland-packs.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const g = await import(join(view25d, 'geometry.js'));
const { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } = await import(join(view25d, 'vendor/three.module.min.js'));

let n = 0;
let failed = 0;
function ok(cond, msg) {
  n += 1;
  if (!cond) { failed += 1; console.log('FAIL ' + msg); }
  else if (process.env.MG_UNITS_VERBOSE) console.log('PASS ' + msg); // evidence runs print every assertion
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// ---- static guards -------------------------------------------------------------------------------------------------------
const geoSrc = generatedSource('geometry.js');
const adapterSrc = readFileSync(join(view25d, 'adapter.js'), 'utf8');
const begin = geoSrc.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD');
const endMarker = '// ==== END GENERATED ASSET PAYLOAD ==== //';
const end = geoSrc.indexOf(endMarker);
const block = geoSrc.slice(begin, end + endMarker.length) + '\n';
ok(begin > 0 && end > begin, 'generated asset block markers present');
ok(createHash('sha256').update(block).digest('hex') === 'a6cc013cd73d69545c36d3a3c3ade6278a2940203a1cc798d6cec3d4d66384b0',
  'generated asset payload block byte-identical to the base (sha256 a6cc013c...)');
// The V2 tree payload (const ASSET_PAYLOAD_META .. its END marker + newline) stays byte-identical: 7fbb3c6e... is the hash it
// had when it was the end of the file. The Sitka floor + rack pack is a separate generated block appended after it.
const v2Start = geoSrc.indexOf('const ASSET_PAYLOAD_META');
const v2End = geoSrc.indexOf(endMarker) + endMarker.length + 1;
ok(createHash('sha256').update(Buffer.from(geoSrc.slice(v2Start, v2End), 'utf8')).digest('hex') === '7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017',
  'embedded V2 asset payload (const ASSET_PAYLOAD_META .. END marker) byte-identical (sha256 7fbb3c6e...)');
const groundBegin = geoSrc.indexOf('// ==== BEGIN GENERATED GROUND PAYLOAD');
const groundEndMarker = '// ==== END GENERATED GROUND PAYLOAD ==== //';
const groundEnd = geoSrc.indexOf(groundEndMarker);
const groundBlock = geoSrc.slice(groundBegin, groundEnd + groundEndMarker.length) + '\n';
const groundProv = JSON.parse(readFileSync(join(view25d, 'assets/ground-provenance.json'), 'utf8'));
// Later passes appended further generated payload blocks (PINE, TREES, HEDGEROW, HEDGEBANK, DEADWOOD, REGEN) after GROUND;
// verify GROUND still immediately follows V2, matches ground-provenance.json, and only generated payload blocks follow it.
const trailingGeneratedOnly = (() => {
  const tail = geoSrc.slice(groundEnd + groundEndMarker.length + 1);
  const re = /\/\/ ==== BEGIN GENERATED ([A-Z]+) PAYLOAD[^\n]*\n[\s\S]*?\/\/ ==== END GENERATED \1 PAYLOAD ==== \/\/\n/g;
  const leftover = tail.replace(re, '').trim();
  return leftover === '';
})();
ok(groundBegin > v2End - 2 && groundEnd > groundBegin && trailingGeneratedOnly &&
  createHash('sha256').update(groundBlock).digest('hex') === groundProv.output.generatedBlockSha256,
  `GR-U01 the ground block follows the V2 block, only generated payload blocks follow it, and it matches ground-provenance.json (sha256 ${groundProv.output.generatedBlockSha256.slice(0, 8)}...)`);
const handwritten = geoSrc.slice(0, begin) + adapterSrc;
ok(!/from ['"][^'"]*(store|api|commands)\.js['"]/.test(handwritten), 'geometry.js / adapter.js import nothing from store.js, api.js or commands.js');
// Repair R1 of view25d-deadwood-regen-v1: the task packet authorises ONE year comparison in the renderer, the felling-brash
// freshness window in workshopBrashIsFresh (engine deathYear vs frame.ecologicalYear, presentation only). Everything else
// stays year-free: apart from that helper, the single frame read that feeds it and the adapter rebuild key, no code line
// (comment lines aside) may mention ecologicalYear.
const freshStart = handwritten.indexOf('export function workshopBrashIsFresh(');
const freshEnd = freshStart >= 0 ? handwritten.indexOf('\n}\n', freshStart) : -1;
const freshFn = freshStart >= 0 && freshEnd > freshStart ? handwritten.slice(freshStart, freshEnd + 3) : '';
const allowedYearReads = [
  "frame && Number.isFinite(frame.ecologicalYear) ? frame.ecologicalYear : null", // geometry.js buildStandScene: the one frame read
  "Number.isFinite(frame.ecologicalYear) ? frame.ecologicalYear : ''", // adapter.js sceneCacheKey: rebuild when the year changes
];
let yearFree = handwritten.replace(freshFn, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
for (const read of allowedYearReads) yearFree = yearFree.split(read).join('');
const freshCode = freshFn.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
ok(freshFn !== '' && (freshCode.match(/ecologicalYear\s*[-+*/]/g) || []).length === 1 &&
  /return deathYear >= ecologicalYear - WORKSHOP_RULES\.brashFreshYears;/.test(freshCode) &&
  (handwritten.match(/workshopBrashIsFresh\(/g) || []).length === 2 && !/ecologicalYear/.test(yearFree),
  'no ecologicalYear arithmetic in the 2.5D renderer except the one authorised brash freshness comparison (workshopBrashIsFresh, one call site)');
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
ok(r.mg.crop.length === 1 && r.mg.crop[0].selected && r.mg.crop[0].ringOpacity === 1 && near(r.mg.crop[0].ringRadiusM, 2), 'MG-01 selected Crop Tree: ring 1.0 on the engine crown radius');
// Wave 2 (2026-12-11, owner): the dashed 10 m spacing ring (the outer dashed ring round trees) and its stem are removed.
ok(r.mg.spacingRing === null && !r.meshes.some((x) => /mg-spacing/.test(x)), 'MG-02 (Wave 2) no 10 m spacing ring or stem on the selected Crop Tree');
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
ok(r.mg.spacingRing === null && !r.meshes.some((x) => /mg-spacing/.test(x)), 'MG-02 (Wave 2) a tutorial Crop Tree step no longer draws the 10 m ring');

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
    ok(perMesh['crop-halo'] === undefined && perMesh['mg-crop-ring-selected'] === 1 && perMesh['mg-crop-ring-soft'] === 1 && perMesh['mg-overhead-brackets'] === 1 &&
      perMesh['mg-overhead-marker-dotted'] === 1 && perMesh['mg-overhead-marker-dashed'] === 3 && perMesh['mg-overhead-marker-solid'] === 2,
      `[${label}] overhead batches: Crop rings (no wide halo band), selection brackets, competitor dotted ring, Pending (Fell, Prune, draft) dashed, Approved (Fell, Prune) solid ${JSON.stringify(perMesh)}`);
    const T = (id) => its.find((t) => t.treeId === id);
    ok(mgc.crop.every((c) => c.overheadY > topOf(T(c.treeId)) && c.ringY > topOf(T(c.treeId))) && mgc.brackets.overheadY > topOf(T('C-01')) &&
      mgc.workRings.length === 5 && mgc.workRings.every((w) => w.overheadY > topOf(T(w.treeId))) &&
      mgc.competitors.length === 4 && mgc.competitors.every((c) => c.overheadY > topOf(T(c.treeId))),
      `[${label}] diagnostics: Crop halo/ring, reticle, Pending/Approved Fell/Prune rings and competitor rings all report overhead Y > ground + heightM`);
    ok(mgc.crop.every((c) => c.ringRadiusM === T(c.treeId).radiusM) && mgc.crop.some((c) => c.treeId === 'C-12' && c.ringRadiusM < 1.05),
      `[${label}] ring radius is the engine crown radius itself, also for a narrow young crown (no enlargement, no minimum)`);
    // 2. Wave 2: no 10 m spacing ring or centre stem is drawn (the outer dashed ring round trees was removed).
    ok(mgc.spacingRing === null && !b.rootGroup.children.some((o) => /^mg-spacing/.test(o.name)), `[${label}] no 10 m spacing ring or stem (Wave 2)`);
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
    // 4. Non-blocking picking: a ray through the drawn line of an overhead ring never hits a mark; the tree is hit.
    const pickable = new Set(b.pickableTreeMeshes);
    const ringR = mgc.crop.find((c) => c.treeId === 'C-01').ringRadiusM;
    const ang = Math.atan2(1, 3); // towards the overlapping C-02 crown
    const ringPt = new Vector3(20 + ringR * Math.cos(ang), topOf(T('C-01')) + 0.5, g.sceneZFromWorldZ(20 + ringR * Math.sin(ang)));
    const rays = [new Vector3(0, -1, 0), new Vector3(-Math.sin(0.7) * Math.sin(0.38), -Math.cos(0.7), -Math.sin(0.7) * Math.cos(0.38)).normalize()];
    let blocked = 0, treeFirst = 0;
    for (const dir of rays) {
      const rc = new Raycaster(ringPt.clone().addScaledVector(dir, -60), dir);
      const hits = rc.intersectObject(b.rootGroup, true);
      blocked += hits.filter((h) => b.overheadObjects.includes(h.object)).length;
      const firstPickable = hits.find((h) => pickable.has(h.object) || b.pickableGroundMeshes.includes(h.object));
      if (firstPickable && pickable.has(firstPickable.object)) treeFirst += 1;
    }
    const everyNoop = b.overheadObjects.every((o) => o.raycast !== Object.getPrototypeOf(o).raycast);
    ok(b.overheadObjects.length >= 7 && b.overheadObjects.every((o) => !pickable.has(o) && !b.pickableGroundMeshes.includes(o)) && blocked === 0 && treeFirst === 2 &&
      everyNoop,
      `[${label}] raycast: ${b.overheadObjects.length} overhead objects outside the pick lists, each with a no-op raycast; vertical and 40 deg rays through the Crop ring's line intersect no overhead object (${blocked}) and reach a tree first (${treeFirst}/2)`);
    // 5. Overhead materials skip the depth test (readable over opaque crowns); ground marks keep it.
    const mats = b.overheadObjects.map((o) => o.material);
    ok(mats.length >= 7 && mats.every((m) => m.depthTest === true && m.depthWrite === false) && b.overheadObjects.every((o) => o.renderOrder >= 30 && o.renderOrder < 40) &&
      ['markerSolid', 'markerDashed', 'markerDotted', 'brackets', 'soilRim', 'xMark'].every((k) => prim.materials[k].depthTest === true),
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

  // Repair 1 (review Finding 3): a dead tree's drawn top follows standsAsSnag (fallen at ground level). The standing snag's top
  // is the drawn top: the workshop snag asset (deadwood pack, Sitka spruce here) is drawn at the engine height H; the
  // procedural fallback keeps the 0.78 x H convention.
  {
    const snagTop = prim.assets && prim.assets.deadwoodPack && prim.assets.deadwoodPack.ready ? 20 : 20 * 0.78;
    const dItems = [tree('D-01', 10, 10, { status: 'NaturalDead', standsAsSnag: true, heightM: 20 }), tree('D-02', 20, 10, { status: 'NaturalDead', standsAsSnag: false, heightM: 20 })];
    const bracketsFor = (id) => {
      const db = g.buildStandScene(baseFrame([area('A', 0, dItems)], { selection: { kind: 'tree', areaId: 'A', id } }), prim);
      const br = db.management.brackets;
      db.dispose();
      return br;
    };
    const snagBr = bracketsFor('D-01'), fallenBr = bracketsFor('D-02');
    ok(snagBr && fallenBr && near(snagBr.topY, snagTop, 1e-9) && near(snagBr.overheadY, snagTop + 0.56, 1e-9) &&
      near(fallenBr.topY, 0.5, 1e-9) && near(fallenBr.overheadY, 0.5 + 0.56, 1e-9),
      `dead-tree selection brackets: standing snag at its drawn top (${snagBr && snagBr.topY.toFixed(2)} m; workshop snag = H, procedural = 0.78 x H), fallen dead tree at ground level (${fallenBr && fallenBr.topY.toFixed(2)} m), not floating at snag height`);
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
  // The runtime builds one close-up model per variant. Check all three lookup
  // levels, and measure the actual Crown geometry independently of reference H.
  // Every crown, the Pass 4 pine needles included, ends exactly at its reference height.
  ok(prim.assets?.ready && g.ASSET_SPECIES.length === 4 && g.ASSET_TREE_VARIANTS.length === 3,
    'four runtime species and three variants are ready for crown measurements');
  for (const sp of g.ASSET_SPECIES) {
    for (const variant of g.ASSET_TREE_VARIANTS) {
      const model = prim.assets.modelFor(sp, variant, 0);
      const crown = model.primitives.filter((p) => p.node === 'Crown');
      const tip = Math.max(...crown.map(({ geometry }) => {
        geometry.computeBoundingBox();
        return geometry.boundingBox.max.y;
      }));
      const tr = g.assetTreeTransforms(model.reference, 23, 0.35, 2.6, 9);
      const height = model.reference.heightM;
      const expectedTip = height;
      ok(model.lod === 0 && model.key === sp + ':' + variant + ':0' &&
        [1, 2].every((level) => prim.assets.modelFor(sp, variant, level) === model) &&
        crown.length > 0 && crown.every((p) => p.geometry.getAttribute('position').count > 0) &&
        (sp !== 'scots-pine' || height === 20) && near(tip, expectedTip, 1e-5) &&
        near(tr.crownYOffset + height * tr.crownScale[1], 23, 1e-9),
        `${sp} ${variant}: all lookups resolve to LOD0, reference height ${height} m maps to 23 m, actual tip ${tip.toFixed(6)} m`);
    }
  }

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
  // Compare each tree against its own base to isolate the selection multiplier from its foliage variation.
  const compLifts = comps.map((c, k) => ratio(c, base.out[['S-02', 'S-03', 'S-04'][k]]));
  const otherLifts = others.map((c, k) => ratio(c, base.out[['S-05', 'S-06'][k]]));
  ok(comps.every((c) => others.every((o) => ratio(c, o) > 1)) &&
    compLifts.every((c) => otherLifts.every((o) => c / o >= 1.3)),
    `SP-U04 competitors stay above dimmed crowns and retain at least 1.3 x their relative selection shade (${compLifts.map((c) => (c / otherLifts[0]).toFixed(2)).join(', ')})`);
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
  ok(cr.mg.spacingRing === null && cr.mg.competitorLinks.length === 3 && cr.mg.brackets && cr.mg.brackets.treeId === 'S-01' &&
    cr.mg.selectionShade.focal.treeId === 'S-01' && ratio(cr.out['S-01'], cr.out['S-02']) >= 1.6, 'SP-U11 Crop Tree selected: 3 links and brackets still drawn alongside the focal / competitor tiers (no 10 m ring since Wave 2)');
}
{
  // Static guards for the adapter's pointer handling (the live behaviour is checked in Chromium by drive-selection.mjs).
  // CCF-2D-25D-QUICKMARK-20261202: the right travel gate is QUICK_MARK_TRAVEL_PX (6 px since 2026-12-10, was 10 px); left keeps 5 px.
  // Playtest 2026-12-07 (nav-regen): the middle-button Pending Fell quick mark was removed; right = Crop only.
  ok(/QUICK_MARK_ACTIONS = Object\.freeze\(\{ 2: 'crop' \}\)/.test(adapterSrc) && !/'fell'/.test(adapterSrc.replace(/\/\/.*$/gm, '')) &&
    /travelPx > QUICK_MARK_TRAVEL_PX\) return outcome\('drag'\)/.test(adapterSrc) &&
    /if \(!sel \|\| sel\.kind !== 'tree' \|\| !sel\.id\) return outcome\('no-selection'\)/.test(adapterSrc),
    'SP-U12 adapter: right = crop only (no middle fell, no fell action in code), gated on travel <= 10 px and on a tree being selected');
  ok(/addEventListener\('contextmenu', onContextMenu\)/.test(adapterSrc) && /addEventListener\('auxclick', onAuxClick\)/.test(adapterSrc) &&
    /removeEventListener\('contextmenu', onContextMenu\)/.test(adapterSrc) && /canvasEl\.addEventListener\('mousedown', onMouseDownAux\)/.test(adapterSrc),
    'SP-U13 context menu / middle autoscroll suppressed on the canvas only, and the listeners are removed on destroy');
  const mainSrc = readFileSync(join(here, '../../src/Ui/multi/main.js'), 'utf8');
  const qm = mainSrc.slice(mainSrc.indexOf('function handleQuickMark'), mainSrc.indexOf('function activeCropCompetitors'));
  const cropReq = mainSrc.slice(mainSrc.indexOf('async function onCropRequest'), mainSrc.indexOf('function showCropFellConflict'));
  const waitsForMark = /pendingMarkSave = save;\s*try \{\s*await save;\s*\} finally \{\s*pendingMarkSave = null;\s*\}/.test(mainSrc);
  ok(qm.length > 200 && /onCropRequest\(/.test(qm) && waitsForMark && /await waitForMarkSave\(onCrop\(\)\)/.test(cropReq) &&
    /waitForMarkSave\(onHabitat\(\)\)/.test(qm) && /onAdd\(\)/.test(qm) &&
    /onAddReference\(\)/.test(qm) && /removePending\(areaId, treeId\)/.test(qm) &&
    !/call\(|api\/multi|onApprove|executeApprovedPlan|onExecute/.test(qm) &&
    !/call\(|api\/multi|onApprove|executeApprovedPlan|onExecute/.test(cropReq) &&
    /state\.inspection/.test(qm) && /onQuickMark: handleQuickMark/.test(mainSrc),
    'SP-U14 main.js quick marks reuse onCropRequest->onCrop / onHabitat / onAdd / onAddReference / removePending only (no direct API call, never Approve or Execute) and are off in survey inspection');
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
  // Time-safety pass 2026-12-10: the right allowance was tightened from 10 px to 6 px so a short right-drag rotation can never
  // toggle a Crop Tree. QM-U02 records the trade-off: the recorded 7-9 px real right clicks now count as orbit drags.
  ok(QUICK_MARK_TRAVEL_PX === 6, 'QM-U00 right quick-mark travel allowance is 6 px (separate from the 5 px left-click rule)');
  ok([[chromeRight, 2], [ffRight, 2]].every(([s, b]) => { const r = replay(s); return one(r, 'click', b) && r.decisions[0].travelPx === 0; }) &&
    [chromeMiddle, ffMiddle].every((s) => { const r = replay(s); return r.decisions.length === 0 && r.idle; }),
    'QM-U01 recorded stationary right sequences (Chromium + Firefox, real X11 input) end in exactly one right click; the recorded middle sequences produce nothing (middle quick mark removed)');
  // Real hand drift while the button is held (6-9 px), as recorded with xdotool paths.
  const jitter = (button, mask, path, end) => [E('pointerdown', button, mask, 800, 471), E('mousedown', button, mask, 800, 471),
    ...(button === 2 ? [E('contextmenu', 2, 2, 800, 471)] : []), ...path.map(([dx, dy]) => E('pointermove', -1, mask, 800 + dx, 471 + dy)),
    E('pointerup', button, 0, 800 + end[0], 471 + end[1]), E('auxclick', button, 0, 800 + end[0], 471 + end[1])];
  const jit = [jitter(2, 2, [[3, 1], [6, 3], [7, 4], [6, 4]], [6, 4]), jitter(2, 2, [[-2, 3], [-5, 6], [-4, 6]], [-4, 6]), jitter(1, 4, [[2, 2], [5, 4], [6, 4]], [6, 4]),
    jitter(1, 4, [[4, 3], [7, 5]], [7, 5]), jitter(2, 2, [[0, 6]], [0, 6]), jitter(1, 4, [[9, 0]], [9, 0])];
  const jr = jit.map((s) => replay(s));
  const isMid = (k) => k === 2 || k === 3 || k === 5;
  // Right sequences k = 0 and 1 drift 7.8-8.1 px (now orbit drags under the 6 px rule); k = 4 drifts exactly 6 px (still a click).
  ok(jr.every((r, k) => (isMid(k) ? r.decisions.length === 0 && r.idle
    : k === 4 ? one(r, 'click', 2) && r.decisions[0].travelPx > 5 && r.decisions[0].travelPx <= 6
      : one(r, 'drag', 2) && r.decisions[0].travelPx > 6 && r.decisions[0].travelPx <= 10)),
    `QM-U02 a right click with up to 6 px of real drift still counts as a click; the recorded 7-9 px drifts are orbit drags that never mark; drifting middle presses produce nothing (travel ${jr.map((r) => r.decisions[0] ? r.decisions[0].travelPx.toFixed(2) : '-').join(', ')} px)`);
  const drag = (button, mask, dx, dy, steps = 12) => [E('pointerdown', button, mask, 800, 471), ...(button === 2 ? [E('contextmenu', 2, 2, 800, 471)] : []),
    ...Array.from({ length: steps }, (_, i) => E('pointermove', -1, mask, 800 + (dx * (i + 1)) / steps, 471 + (dy * (i + 1)) / steps)), E('pointerup', button, 0, 800 + dx, 471 + dy)];
  const dr = [replay(drag(2, 2, 20, 13)), replay(drag(1, 4, 4, 22)), replay(drag(2, 2, 12, 0, 3)), replay(drag(1, 4, 0, -15, 4)),
    replay([E('pointerdown', 2, 2, 800, 471), E('pointermove', -1, 2, 806, 471), E('pointermove', -1, 2, 812, 471), E('pointermove', -1, 2, 806, 471), E('pointerup', 2, 0, 800, 471)])];
  ok(dr.every((r, k) => (k === 1 || k === 3 ? r.decisions.length === 0 && r.idle : one(r, 'drag', 2) && r.decisions[0].travelPx >= 12)),
    `QM-U03 genuine right drags (24, 12 px, and 12 px out-and-back) stay drags and never become clicks; middle drags produce nothing (travel ${dr.map((r) => r.decisions[0] ? r.decisions[0].travelPx.toFixed(1) : '-').join(', ')})`);
  const at = (button, mask, dx, dy) => { const d = replay([E('pointerdown', button, mask, 0, 0), E('pointermove', -1, mask, dx, dy), E('pointerup', button, 0, dx, dy)]).decisions[0]; return d ? d.kind : 'none'; };
  const leftOut = replay([E('pointerdown', 0, 1, 0, 0), E('pointermove', -1, 1, 8, 0), E('pointerup', 0, 0, 2, 0)]).decisions[0].kind;
  const rightOut = replay([E('pointerdown', 2, 2, 0, 0), E('pointermove', -1, 2, 7, 0), E('pointerup', 2, 0, 1, 0)]).decisions[0].kind;
  ok(at(2, 2, 6, 0) === 'click' && at(2, 2, 0, 6) === 'click' && at(2, 2, 6.01, 0) === 'drag' && at(2, 2, 6, 8) === 'drag' && rightOut === 'drag' &&
    at(1, 4, 10, 0) === 'none' && at(1, 4, 10.01, 0) === 'none' &&
    at(0, 1, 3, 4) === 'click' && at(0, 1, 3, 4.1) === 'drag' && at(0, 1, 6, 0) === 'drag' && leftOut === 'drag',
    'QM-U04 boundaries: right clicks up to exactly 6 px of furthest travel (a 10 px press or a 7 px out-and-back right drag is an orbit, never a mark); middle is ignored; left allows 5 px of furthest travel (an 8 px out-and-back pan is a drag, never a pick)');
  // Linux ordering: contextmenu on mousedown (before any release), auxclick after pointerup, plus a duplicate contextmenu / auxclick
  // and a wheel notch during a middle press. None of them cancels or repeats the decision.
  const noisy = [E('pointerdown', 2, 2, 800, 471), E('contextmenu', 2, 2, 800, 471), E('contextmenu', 2, 2, 800, 471), E('pointerup', 2, 0, 800, 471),
    E('auxclick', 2, 0, 800, 471), E('auxclick', 2, 0, 800, 471), E('click', 0, 0, 800, 471)];
  const wheelMid = [E('pointerdown', 1, 4, 800, 471), E('mousedown', 1, 4, 800, 471), E('wheel', 0, 4, 800, 471), E('pointermove', -1, 4, 803, 473),
    E('wheel', 0, 4, 803, 473), E('pointerup', 1, 0, 804, 474), E('auxclick', 1, 0, 804, 474)];
  const rn = replay(noisy), rw = replay(wheelMid);
  ok(one(rn, 'click', 2) && rw.decisions.length === 0 && rw.idle,
    'QM-U05 contextmenu-on-mousedown and repeated contextmenu / auxclick neither cancel nor double-fire the single right click; a middle press with wheel notches produces nothing');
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
    /canvasEl\.addEventListener\('wheel', onWheelDuringPress, \{ passive: false, capture: true \}\)/.test(adapterSrc) &&
    /removeEventListener\('wheel', onWheelDuringPress, \{ capture: true \}\)/.test(adapterSrc) &&
    /event\.preventDefault\(\); if \(\(event\.buttons & 4\) !== 0\) event\.stopImmediatePropagation\(\)/.test(adapterSrc),
    'QM-U08 contextmenu / middle mousedown / auxclick / wheel handlers only preventDefault (the wheel never scrolls the page and is stopped before zooming while the middle button is held) and never touch the press or dispatch');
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

// ---- UI & map controls: candidate halos, Habitat ring, camera commands (feat/multi-2d-ui-controls-and-floor-assets-v1) -------
{
  const contract = await import(join(here, '../../src/Ui/multi/map/contract.js'));
  const twin = [area('A', 0, [tree('A-01', 20, 20, { isCrop: true }), tree('A-02', 23, 20), tree('A-05', 30, 30, { isHabitat: true })]),
    area('B', 44, [tree('A-02', 64, 20), tree('B-07', 70, 30, { isHabitat: true, status: 'Felled' })])];
  const frame = contract.createMapFrame(baseFrame(twin, {
    candidateHalos: { crop: [{ areaId: 'A', treeId: 'A-02' }, { areaId: 'A', treeId: 'nope' }, { treeId: 'x' }], habitat: [{ areaId: 'A', treeId: 'A-05' }] } }));
  ok(Object.isFrozen(frame.candidateHalos) && Object.isFrozen(frame.candidateHalos.crop) && frame.candidateHalos.crop.length === 2 &&
    frame.candidateHalos.habitat.length === 1, 'UC-U01 createMapFrame freezes candidate halo lists and drops entries without areaId / treeId');
  const empty = contract.createMapFrame(baseFrame(twin));
  ok(empty.candidateHalos.crop.length === 0 && empty.candidateHalos.habitat.length === 0, 'UC-U02 no candidate halos unless the page passes them');
  const b = g.buildStandScene(frame, prim);
  const c = b.counts;
  const names = b.meshes.map((x) => x.name);
  ok(c.candidateCropHalos === 1 && c.candidateHabitatHalos === 1 && c.habitatRings === 1, `UC-U03 one amber Crop halo, one green Habitat halo, one Habitat ring (rack-scoped: the equal ID A-02 in rack B gets none; a felled Habitat stem gets no ring) (${c.candidateCropHalos}/${c.candidateHabitatHalos}/${c.habitatRings})`);
  ok(b.management.candidates.crop[0].treeId === 'A-02' && b.management.candidates.crop[0].areaId === 'A' && b.management.habitat[0].treeId === 'A-05',
    'UC-U04 MG diagnostics list the haloed candidates and the Habitat ring by rack + tree ID');
  ok(names.includes('mg-candidate-crop-halo') && names.includes('mg-candidate-habitat-halo') && names.includes('mg-habitat-ring'), 'UC-U05 candidate halo and Habitat ring layers are built');
  const overhead = b.overheadObjects.filter((o) => /candidate|habitat-ring/.test(o.name));
  const ray = new Raycaster(new Vector3(23, 100, -20), new Vector3(0, -1, 0));
  const hits = [];
  for (const o of overhead) o.raycast(ray, hits);
  ok(overhead.length === 3 && hits.length === 0, 'UC-U06 candidate halos and Habitat rings are non-pickable overhead layers (raycast is a no-op)');
  const amber = new Color(prim.materials.candidateCropHaloTop.color.getHex()), green = new Color(prim.materials.candidateHabitatHaloTop.color.getHex());
  ok(amber.getHex() === g.MG_COLOURS.candidateAmber && green.getHex() === g.MG_COLOURS.candidateHabitatGreen && amber.getHex() !== green.getHex() &&
    amber.r > amber.g && amber.g > amber.b && green.g > green.r && green.g > green.b, 'UC-U07 Crop candidate halo is amber/gold and Habitat candidate halo forest green (distinct hues)');
  b.dispose();
  ok(contract.MAP_CAMERA_COMMANDS.FOCUS === 'focus' && contract.MAP_CAMERA_COMMANDS.OVERHEAD === 'overhead' && Object.isFrozen(contract.MAP_CAMERA_COMMANDS),
    'UC-U08 camera commands include focus and overhead (frozen)');
  const snap = adapterSrc.slice(adapterSrc.indexOf('function snapOverhead('), adapterSrc.indexOf('function focusPoint('));
  // Wave 4 (2026-12-15): entering overhead keeps the player's exact zoom (no camera.zoom write) and only pans; the animation
  // itself still only moves the polar angle. Since 2026-12-27 the pan keeps the ground under the centre of the view (it no longer
  // goes to the woodland's centre), unless the page names a point: the tree of an open inspection.
  // The point itself (overheadGroundPoint) is checked on real terrain in wave4-stage1-fixes/wave4.test.mjs.
  const snapZoom = snap.match(/camera\.zoom\s*=[^\n]*/g) || [];
  ok(/const OVERHEAD_POLAR_RAD = 1e-4;/.test(adapterSrc) && snap.length > 200 && !/controls\.target\.(set|copy)|rebuildSceneIfNeeded|emitIntent/.test(snap) &&
    snapZoom.length === 0 && !/bounds/.test(snap) && snap.split('centreOnScenePoint(').length === 2 &&
    /if \(overhead && currentBuild\) \{\n\s*if \(Number\.isFinite\(cmd\.xM\) && Number\.isFinite\(cmd\.zM\)\) focusPoint\(cmd\);\n\s*else \{\n\s*const point = overheadGroundPoint\(camera, controls\.target, currentBuild\.pickableGroundMeshes, sampleTargetGroundY\);\n\s*centreOnScenePoint\(point\.x, point\.y, point\.z\);/.test(snap) &&
    /controls\.minPolarAngle = OVERHEAD_POLAR_RAD/.test(snap) && /if \(!overhead\) controls\.minPolarAngle = MIN_POLAR_RAD/.test(snap),
    'UC-U09 overhead snap keeps the zoom and the ground under the centre of the view (or pans to the inspected tree), then animates only the polar angle (scene untouched, no intent); the orbit limit widens to a tiny non-zero angle and is restored at 40 degrees');
  const mainSrc3 = readFileSync(join(here, '../../src/Ui/multi/main.js'), 'utf8');
  const storeSrc3 = readFileSync(join(here, '../../src/Ui/multi/store.js'), 'utf8');
  const kd = mainSrc3.slice(mainSrc3.indexOf('function onKeyDown('), mainSrc3.indexOf('const TIME_CONTROL_IDS'));
  const handlers = mainSrc3.slice(mainSrc3.indexOf('const SHORTCUT_HANDLERS = {'), mainSrc3.indexOf('function toggleWorkPlanFromKey'));
  // Locked key map (Wave 1+): T routes through shortcutAction (t -> 'overhead') and SHORTCUT_HANDLERS.overhead -> showOverheadView(),
  // strictly after the open-dialog, Starting Menu, Encyclopedia, survey-inspection and typing-context guards.
  ok(kd.indexOf("if (isTypingContext(event.target) && !(event.key === 'Tab' && !isTextEntryContext(event.target))) return;") > 0 && kd.indexOf("if (document.querySelector('dialog[open]')) return;") > 0 &&
    kd.indexOf('shortcutAction(event,') > kd.indexOf("if (isTypingContext(event.target) && !(event.key === 'Tab' && !isTextEntryContext(event.target))) return;") &&
    kd.indexOf('if (isStartMenuOpen())') > 0 && kd.indexOf('if (isEncyclopediaOpen())') > 0 &&
    /t:\s*Object\.freeze\(\{\s*action:\s*'overhead'\s*\}\)/.test(storeSrc3) &&
    /overhead\(shortcut,\s*event\)\s*\{[\s\S]*?showOverheadView\(\);/.test(handlers),
    'UC-U10 the T overhead shortcut routes through the locked key map strictly after typing, open-dialog, Starting Menu and Encyclopedia guards');
  const wpSrc = readFileSync(join(here, '../../src/Ui/multi/panels/work-plan.js'), 'utf8');
  const bp = wpSrc.slice(wpSrc.indexOf('function renderBatchPrune('), wpSrc.indexOf('function metric('));
  ok(bp.length > 200 && !/Cents|Minutes\s*[\/*+-]|\/\s*60|\/\s*100/.test(bp) && /d\.contractorCostDisplay/.test(bp) && /d\.landownerTimeDisplay/.test(bp),
    'UC-U11 the batch-prune panel shows server-formatted cost and time only (no cents or minutes arithmetic in JS)');
  const words = wpSrc.slice(wpSrc.indexOf('const BATCH_EXCLUSION_WORDS'), wpSrc.indexOf('async function refreshBatchPruneQuote('));
  ok(words.length > 100 && !/\d/.test(words.replace(/\/\/[^\n]*/g, '')) && /d\.dbhWindowDisplay/.test(words) && /d\.minHeightDisplay/.test(words),
    'UC-U11b A4-01: the exclusion reasons carry no rule number; the DBH window and minimum height come from the engine quote (display.dbhWindowDisplay / minHeightDisplay)');
}

// ---- Sitka floor + extraction rack pack (feat/multi-2d-ui-controls-and-floor-assets-v1, Stage B; presentation only) -------
{
  const gd = g.decodeGroundPayload();
  const propKeys = Object.keys(gd.props).sort();
  const footprint = groundProv.output.generatedBlockBytes;
  ok(gd.format === 'ccf-view25d-ground/1' && gd.groundTileM === 4 && propKeys.length === 5 &&
    JSON.stringify(gd.textureKeys) === JSON.stringify(['sitka-floor', 'sitka-floor-moss', 'sitka-floor-scatter', 'sitka-rack-albedo', 'sitka-rack-normal', 'sitka-rack-roughness']) &&
    propKeys.every((k) => gd.props[k].triangles === groundProv.embeddedProps[k].triangles && gd.props[k].index.length === gd.props[k].triangles * 3) &&
    gd.rack.triangles === 336 && gd.rack.index.length === 1008 && gd.rack.position.length === 218 * 3 && gd.rack.widthM === 4 && gd.rack.lengthM === 20 &&
    gd.rack.gaugeM === 2 && JSON.stringify(gd.rack.rutCentresM) === '[-1,1]' &&
    gd.relief.width === 256 && gd.relief.height === 256 && gd.relief.samples.length === 65536 && gd.rack.relief.width === 128 && gd.rack.relief.height === 640 &&
    footprint < 25 * 1024 * 1024, `GR-U02 ground payload decodes: 6 textures, 5 props, rack strip 218 v / 336 t (gauge 2 m, ruts x -1 / +1 m), floor relief 256x256 and rack relief 128x640 uint16 (block ${footprint} bytes < 25 MB)`);
  // Relief decode: 16-bit samples map onto the manifest range and stay within it.
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 4000; i++) { const h = g.sampleHeightmapM(gd.relief, (i * 0.618) % 1, (i * 0.377) % 1, true); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  ok(lo >= gd.relief.hMinM - 1e-9 && hi <= gd.relief.hMaxM + 1e-9 && hi - lo > 0.15, `GR-U03 floor micro-relief decodes to metres inside the authored range (${lo.toFixed(3)} .. ${hi.toFixed(3)} m)`);
  // The rack relief equals the floor relief along its long edges (tile centred on the strip): checked on the decoded maps.
  let edgeErr = 0;
  for (let k = 1; k < 40; k++) {
    const v = k / 40;
    for (const side of [0, 1]) {
      const rack = g.sampleHeightmapM(gd.rack.relief, side === 0 ? 0.5 / 128 : 1 - 0.5 / 128, v, false);
      const floor = g.sampleHeightmapM(gd.relief, side === 0 ? 0.4 + 0.5 / 128 * 0.2 : 0.6 - 0.5 / 128 * 0.2, v, true);
      edgeErr = Math.max(edgeErr, Math.abs(rack - floor));
    }
  }
  ok(edgeErr < 0.02, `GR-U04 rack relief long edges match the floor relief of the centred tile (max difference ${(edgeErr * 100).toFixed(2)} cm)`);

  // Two Sitka racks sharing x = 20, with one stem 1 m from the shared edge in the southern 20 m (as a fresh Forest Maker woodland).
  // The last two stems sit off the 0.5 m relief grid, so the skin's triangles interpolate between displaced vertices there.
  const sitka = (prefix, x0, extra) => [[4, 6], [12, 14], [6, 30], [14, 36], [10, 22], [6.27, 30.41], [13.63, 7.38]].map(([x, z], k) => tree(prefix + '-0' + k, x0 + x, z, extra));
  // Forest Maker style racks: 20 m wide, 40 m long, edge to edge along X.
  const rackArea = (id, x0, items) => area(id, x0, items, { polygon: [{ xm: x0, zm: 0 }, { xm: x0 + 20, zm: 0 }, { xm: x0 + 20, zm: 40 }, { xm: x0, zm: 40 }] });
  const r1 = rackArea('A', 0, [...sitka('A', 0), tree('A-09', 19, 10, { dbhCm: 20 })]);
  const r2 = rackArea('B', 20, sitka('B', 20));
  const known = ['A', 'B'];
  const cor = g.rackCorridorOf([r1, r2], known, gd.rack);
  ok(cor.available && cor.centreXM === 20 && cor.zMinM === 0 && cor.zMaxM === 40 && cor.modules.length === 2 &&
    cor.modules[0].lengthM === 20 && cor.modules[1].lengthM === 20 && !cor.modules[0].clear && cor.modules[0].blockingTreeIds[0] === 'A-09' &&
    cor.modules[1].clear && cor.drawnModules === 1 && cor.gateHalfWidthM === 2 && cor.widthM === 4 && JSON.stringify(cor.corridorClearanceM) === '[3.5,4]' &&
    cor.nearestTrunkSurfaceM === 0.9,
    `GR-U05 corridor from the view: centreline on the shared edge x = ${cor.centreXM}, two 20 m modules; the module with a trunk 0.9 m from the centreline is not drawn (${cor.modules[0].blockingTreeIds}), the clear one is`);
  const felled = g.rackCorridorOf([rackArea('A', 0, [...sitka('A', 0), tree('A-09', 19, 10, { dbhCm: 20, status: 'Felled' })]), r2], known, gd.rack);
  ok(felled.drawnModules === 2, 'GR-U06 a felled stump does not block the strip (stumps are cut low and driven over); a standing trunk does');
  // B3-02 (independent review): trunks whose surface clears the 3.5 m band but not the 4.0 m drawn strip. The review's two
  // measured stems (MA-A-0004 at x 18.154, r 0.093; an MA-B-0074-shaped stem at x 21.874, r 0.095) must each keep their
  // module off the screen; under the old 1.75 m half-band both modules were drawn over them.
  const reviewCase = (extraA, extraB) => g.rackCorridorOf([rackArea('A', 0, [...sitka('A', 0), ...extraA]), rackArea('B', 20, [...sitka('B', 20), ...extraB])], known, gd.rack);
  const sideW = reviewCase([tree('A-90', 18.154, 1.552, { dbhCm: 18.6 })], []);
  const sideE = reviewCase([], [tree('B-90', 21.874, 31.302, { dbhCm: 19 })]);
  const oldBand = (x, r) => Math.abs(x - 20) - r < 1.75;
  ok(!sideW.modules[0].clear && sideW.modules[0].blockingTreeIds.includes('A-90') && sideW.modules[1].clear &&
    !sideE.modules[1].clear && sideE.modules[1].blockingTreeIds.includes('B-90') && sideE.modules[0].clear &&
    !oldBand(18.154, 0.093) && !oldBand(21.874, 0.095),
    'GR-U05b B3-02: a trunk outside the 3.5 m band but touching the 4.0 m strip (west and east side, the review\'s measured stems) keeps its module undrawn');
  // Rectangle / circle rule at the sides, the ends and a corner, touching inclusive.
  const T = g.circleTouchesRectXZ;
  ok(T(22.099, 10, 0.1, 18, 22, 0, 20) && !T(22.101, 10, 0.1, 18, 22, 0, 20) && T(17.901, 10, 0.1, 18, 22, 0, 20) && !T(17.899, 10, 0.1, 18, 22, 0, 20) &&
    T(20, 20.099, 0.1, 18, 22, 0, 20) && !T(20, 20.101, 0.1, 18, 22, 0, 20) && T(20, -0.099, 0.1, 18, 22, 0, 20) && !T(20, -0.101, 0.1, 18, 22, 0, 20) &&
    T(22, 10, 0, 18, 22, 0, 20) &&
    T(22.07, 20.07, 0.1, 18, 22, 0, 20) && !T(22.08, 20.08, 0.1, 18, 22, 0, 20) && T(20, 10, 0.05, 18, 22, 0, 20),
    'GR-U05c trunk-circle vs module-rectangle rule: sides, both ends and corners (1 mm either side of touching), a zero-radius point on the edge counts (inclusive), a trunk inside always blocks');
  // Seeded sweep over the actual module meshes: for every drawn module the rectangle of the vertices its triangles use
  // overlaps (or touches) no standing trunk. Stumps never block. The sweep must include trunks that the old 3.5 m band missed.
  {
    let seed = 20261204;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    let drawnTotal = 0, blockedTotal = 0, overlaps = 0, bandMisses = 0, stumpsUnder = 0;
    const flat = () => 0;
    for (let sc = 0; sc < 240; sc++) {
      const a = [], b = [];
      for (let k = 0; k < 4; k++) {
        const x = 17.6 + rnd() * 4.8, z = rnd() * 40, dbh = 10 + rnd() * 30, felled = rnd() < 0.2;
        (x < 20 ? a : b).push(tree((x < 20 ? 'A-' : 'B-') + (50 + k), x, z, { dbhCm: dbh, status: felled ? 'Felled' : 'Living' }));
      }
      const c = g.rackCorridorOf([rackArea('A', 0, a), rackArea('B', 20, b)], known, gd.rack);
      const standing = [...a, ...b].filter((t) => t.status !== 'Felled');
      for (const m of c.modules) {
        if (!m.clear) { blockedTotal += 1; continue; }
        drawnTotal += 1;
        const md = g.rackModuleGeometryData(gd.rack, c.centreXM, m, flat, flat);
        const rect = g.meshRectXZ(md.positions, md.index);
        for (const t of standing) {
          if (T(t.xM, t.zM, t.dbhCm / 200, rect.minX, rect.maxX, rect.minZ, rect.maxZ)) overlaps += 1;
        }
        for (const t of [...a, ...b].filter((t) => t.status === 'Felled')) if (T(t.xM, t.zM, t.dbhCm / 200, rect.minX, rect.maxX, rect.minZ, rect.maxZ)) stumpsUnder += 1;
      }
      // Trunks touching a module's real footprint that the old 1.75 m half-band test would have let through.
      for (const m of c.modules) for (const t of standing) {
        if (!oldBand(t.xM, t.dbhCm / 200) && T(t.xM, t.zM, t.dbhCm / 200, 18, 22, m.z0M, m.z1M)) bandMisses += 1;
      }
    }
    ok(overlaps === 0 && drawnTotal > 50 && blockedTotal > 50 && bandMisses > 10 && stumpsUnder > 0,
      `GR-U05d sweep of 240 seeded corridors: ${drawnTotal} drawn modules, ${blockedTotal} withheld; actual module mesh rectangle vs standing trunk circle overlaps = ${overlaps} (sides and ends); ${bandMisses} trunks the old 3.5 m band missed are all caught; ${stumpsUnder} stumps lie under drawn modules (driven over)`);
  }
  // No stem of the view lies inside a drawn module within the strip half-width (margin = stem radius), the inclusive
  // IsInsideUnplantedRack inside rule; the 4 m strip and its two 2 m gauge ruts are centred on the corridor.
  const allStems = [...r1.items, ...r2.items].filter((t) => t.status !== 'Felled');
  const inside = allStems.filter((t) => g.isInsideRackCorridor(cor, t.xM, t.zM, cor.gateHalfWidthM, t.dbhCm / 200));
  ok(inside.length === 0 && g.isInsideRackCorridor(cor, 20, 30, 2, 0) && !g.isInsideRackCorridor(cor, 20, 10, 2, 0) &&
    g.isInsideRackCorridor(cor, 22, 30, 2, 0) && !g.isInsideRackCorridor(cor, 22.01, 30, 2, 0),
    'GR-U07 no stem position of the view falls inside a drawn module (half-width 2.0 m = the drawn strip, + stem radius, inclusive edge like IsInsideUnplantedRack)');
  const shapes = [g.rackCorridorOf([r1, r2], ['A'], gd.rack), g.rackCorridorOf([r1, rackArea('B', 25, [])], known, gd.rack),
    g.rackCorridorOf([r1, { ...r2, polygon: [{ xm: 20, zm: 0 }, { xm: 40, zm: 0 }, { xm: 30, zm: 40 }] }], known, gd.rack)];
  ok(shapes.every((c) => !c.available && typeof c.reason === 'string'), `GR-U08 no corridor without Rack 1 + Rack 2 sharing a north-south edge of axis-aligned rectangles (${shapes.map((c) => c.reason).join(' / ')})`);

  // Module geometry: ruts along Z at +-1 m from the centreline, every vertex inside the 4 m strip and the module's length.
  const flatH = () => 0;
  const md = g.rackModuleGeometryData(gd.rack, 20, cor.modules[1], flatH, (x, zM, xl, zg) => g.GROUND_RELIEF_SCALE * g.sampleHeightmapM(gd.rack.relief, (xl + 2) / 4, (zg + 10) / 20, false));
  const used = new Set(md.index);
  let xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity, rutY = 0, rutN = 0, crownY = 0, crownN = 0;
  for (const i of used) {
    const x = md.positions[i * 3], y = md.positions[i * 3 + 1], zM = g.worldZFromSceneZ(md.positions[i * 3 + 2]);
    xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); zmin = Math.min(zmin, zM); zmax = Math.max(zmax, zM);
    // Rut floor columns sit 0.22 m either side of each rut centre (x = +-0.78 / +-1.22 m); the rims 0.35 m (+-0.65 / +-1.35 m).
    const fromRut = Math.abs(Math.abs(x - 20) - 1);
    if (fromRut > 0.2 && fromRut < 0.25) { rutY += y; rutN += 1; } else if (fromRut > 0.33 && fromRut < 0.37) { crownY += y; crownN += 1; }
  }
  ok(md.triangles === 336 && Math.abs(xmin - 18) < 1e-6 && Math.abs(xmax - 22) < 1e-6 && Math.abs(zmin - 20) < 0.01 && Math.abs(zmax - 40) < 0.01 &&
    rutN > 0 && crownN > 0 && rutY / rutN < crownY / crownN - 0.02,
    `GR-U09 a full module spans x 18..22 m and z 20..40 m; its ruts (centred x = 19 / 21 m, 2.0 m gauge along Z) sit ${((crownY / crownN - rutY / rutN) * 100).toFixed(1)} cm below their rims (display scale)`);
  const half = g.rackModuleGeometryData(gd.rack, 20, { index: 9, z0M: 40, z1M: 47.5, lengthM: 7.5 }, flatH, flatH);
  let hz = -Infinity;
  for (const i of new Set(half.index)) hz = Math.max(hz, g.worldZFromSceneZ(half.positions[i * 3 + 2]));
  ok(half.triangles > 0 && half.triangles < 336 && hz <= 47.5 + 0.01, `GR-U10 a 7.5 m end module keeps only rows inside its length (${half.triangles} triangles, north end ${hz.toFixed(2)} m)`);

  // Relief skin: display-only displacement, hole exactly where the strip is drawn, and (B2-01) the DRAWN triangle surface at
  // every stem centre equals the engine height: measured by a Three.js vertical raycast through the actual mesh, not the
  // continuous fade function. The same skin without stem pins shows the review's millimetre offset at off-grid stems.
  const stems = g.createStemIndex([r1, r2]);
  const phase = { x: 10, sceneZ: 0 };
  const inStrip = (x, zM) => zM >= 20 && zM <= 40 && Math.abs(x - 20) <= 2;
  const skinRect = { minX: 0, maxX: 20, minZ: 0, maxZ: 40 };
  const meshOfSkin = (s) => {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(s.positions, 3));
    geo.setIndex(s.index);
    return new Mesh(geo, new MeshBasicMaterial({ side: DoubleSide }));
  };
  const rayY = (mesh, x, zM) => {
    const hits = [];
    new Raycaster(new Vector3(x, 1000, g.sceneZFromWorldZ(zM)), new Vector3(0, -1, 0)).intersectObject(mesh, false, hits);
    return hits.length ? hits[0].point.y : null;
  };
  const skinCase = (engineY) => {
    const heightAt = (x, zM) => engineY(x, zM) + g.GROUND_RELIEF_SCALE * g.floorReliefAtM(gd.relief, x, zM, phase) * stems.fadeAt(x, zM);
    const pinned = g.buildReliefSkin(skinRect, heightAt, engineY, inStrip, [18, 22], [20, 40], g.GROUND_RELIEF_GRID_M, stems.stems());
    const bare = g.buildReliefSkin(skinRect, heightAt, engineY, inStrip, [18, 22], [20, 40], g.GROUND_RELIEF_GRID_M);
    const mp = meshOfSkin(pinned), mb = meshOfSkin(bare);
    let pinnedRay = 0, bareRay = 0, interpVsRay = 0, missed = 0;
    for (const t of r1.items) {
      const yp = rayY(mp, t.xM, t.zM), yb = rayY(mb, t.xM, t.zM);
      if (yp === null || yb === null) { missed += 1; continue; }
      pinnedRay = Math.max(pinnedRay, Math.abs(yp - engineY(t.xM, t.zM)));
      bareRay = Math.max(bareRay, Math.abs(yb - engineY(t.xM, t.zM)));
      interpVsRay = Math.max(interpVsRay, Math.abs(g.reliefSkinSurfaceAt(pinned, t.xM, t.zM) - yp));
    }
    // The diagnostic's interpolator agrees with the raycast anywhere on the skin, not only at stems.
    for (let k = 0; k < 400; k++) {
      const x = (k * 7.31) % 20, zM = (k * 3.77) % 40;
      if (inStrip(x, zM)) continue;
      const y = rayY(mp, x, zM);
      if (y !== null) interpVsRay = Math.max(interpVsRay, Math.abs(g.reliefSkinSurfaceAt(pinned, x, zM) - y));
    }
    mp.geometry.dispose(); mb.geometry.dispose();
    return { pinned, pinnedRay, bareRay, interpVsRay, missed };
  };
  const flatCase = skinCase(() => 3);
  const slopeCase = skinCase((x, zM) => 3 + 0.05 * x + 0.02 * zM);
  const skin = flatCase.pinned;
  let maxRel = 0;
  for (const r of skin.relief) maxRel = Math.max(maxRel, Math.abs(r));
  ok(skin.vertexCount === 41 * 81 && skin.holeQuads === 4 * 40 && skin.triangles === (40 * 80 - 160) * 2 &&
    maxRel <= g.GROUND_RELIEF_SCALE * Math.max(-gd.relief.hMinM, gd.relief.hMaxM) + 1e-6 && maxRel > 0.03,
    `GR-U11 relief skin: 0.5 m grid (${skin.vertexCount} vertices), the drawn strip's 4 x 40 quads left out, displacement within +-${(maxRel * 100).toFixed(1)} cm (scale ${g.GROUND_RELIEF_SCALE})`);
  ok([flatCase, slopeCase].every((c) => c.missed === 0 && c.pinnedRay <= 1e-6 && c.bareRay > 1e-4 && c.interpVsRay <= 1e-6) && skin.pinnedVertices > 0,
    `GR-U11b B2-01: raycast through the drawn skin at all ${r1.items.length} stem centres (flat and sloped engine ground): max ${flatCase.pinnedRay.toExponential(1)} / ${slopeCase.pinnedRay.toExponential(1)} m from the engine height (<= 1 um), ` +
    `${skin.pinnedVertices} vertices pinned; without the pins the same mesh shows ${(flatCase.bareRay * 1000).toFixed(2)} mm; the diagnostic interpolator matches the raycast within ${flatCase.interpVsRay.toExponential(1)} m`);

  // Through buildStandScene: Sitka racks get the skin (non-pickable) while the flat pick ground stays at the engine elevations.
  const groundBuild = (areasIn, knownIds) => {
    const b = g.buildStandScene(baseFrame(areasIn, { knownAreaIds: knownIds }), prim);
    const roles = (role) => b.rootGroup.children.filter((o) => o.userData && o.userData.role === role);
    const ray = new Raycaster(new Vector3(20.3, 100, g.sceneZFromWorldZ(30)), new Vector3(0, -1, 0));
    const hits = ray.intersectObjects(b.pickableGroundMeshes, false);
    let skinStemMax = 0, skinStemChecked = 0;
    for (const skinMesh of roles('ground-relief')) {
      const a = areasIn.find((x) => x.areaId === skinMesh.userData.areaId);
      for (const t of a.items) {
        const down = new Raycaster(new Vector3(t.xM, 1000, g.sceneZFromWorldZ(t.zM)), new Vector3(0, -1, 0));
        const sh = [];
        Mesh.prototype.raycast.call(skinMesh, down, sh);
        const ph = down.intersectObjects(b.pickableGroundMeshes, false);
        if (!sh.length || !ph.length) continue;
        skinStemChecked += 1;
        skinStemMax = Math.max(skinStemMax, Math.abs(sh[0].point.y - ph[0].point.y));
      }
    }
    const out = { ground: b.ground, skins: roles('ground-relief').length, strips: roles('rack-strip').length, scatter: roles('floor-scatter'), skinStemMax, skinStemChecked,
      pickHidden: b.pickableGroundMeshes.map((m) => m.visible), pickY: hits.length ? hits[0].point.y : null,
      displayPickable: [...roles('ground-relief'), ...roles('rack-strip'), ...roles('floor-scatter')].some((o) => b.pickableGroundMeshes.includes(o) || b.pickableTreeMeshes.includes(o)) };
    b.dispose();
    return out;
  };
  const gb = groundBuild([r1, r2], known);
  const ga = gb.ground.areas;
  const stemCount = r1.items.length + r2.items.length;
  ok(gb.ground.available && ga.length === 2 && ga.every((a) => a.surface === 'sitka-floor' && a.relief && a.stemBaseMaxOffsetM <= 1e-6 && a.maxAbsDisplacementM <= 0.08) &&
    ga.reduce((n, a) => n + a.stemBaseChecked, 0) === stemCount && gb.skinStemChecked === stemCount && gb.skinStemMax <= 1e-6 &&
    gb.skins === 2 && gb.pickHidden.every((v) => v === false) && gb.pickY === 0 && !gb.displayPickable,
    `GR-U12 Sitka racks draw a display-only relief skin (max ${Math.max(...ga.map((a) => a.maxAbsDisplacementM))} m); at all ${gb.skinStemChecked} stem centres a raycast through the production skin mesh lands within ${gb.skinStemMax.toExponential(1)} m of the pick ground (diagnostic ${Math.max(...ga.map((a) => a.stemBaseMaxOffsetM)).toExponential(1)} m over ${ga.reduce((n, a) => n + a.stemBaseChecked, 0)} stems); the hidden pick ground still answers at the engine elevation (${gb.pickY} m); no relief / strip / scatter mesh is pickable`);
  // GR-U13: the gravel road is centred on the same shared x = 20 edge. Its drawn modules take over exactly the strip rectangles
  // they cover, so the one trunk-clear strip module (z 20..40) sits wholly under drawn road and no strip mesh is drawn there.
  const gbRoad = gb.ground.pathsRoad;
  ok(gbRoad.drawn === true && gbRoad.drawnOutput.modules.road > 0 && gbRoad.drawnOutput.triangles.road > 0 &&
    gb.strips === 0 && gb.ground.rackStrip.modules === 0 && gb.ground.rackStrip.triangles === 0 && gb.ground.corridor.drawnModules === 0 &&
    gb.ground.corridor.eligibleModules === 1 &&
    gb.scatter.length === 5 && gb.scatter.every((m) => !m.castShadow && m.receiveShadow),
    `GR-U13 the road on the shared edge is drawn (${gbRoad.drawnOutput.modules.road} modules, ${gbRoad.drawnOutput.triangles.road} triangles) and replaces the trunk-clear strip module under it (strip meshes ${gb.strips}, corridor drawnModules ${gb.ground.corridor.drawnModules} of ${gb.ground.corridor.eligibleModules} eligible); 5 scatter batches (receive, cast no shadow)`);
  // GR-U13b F2 fallback: the same racks plus standing trunks 2.4 m east of the centreline (x = 22.5 m, r 0.1 m), one at the
  // centre of each 4 m road module. Every 5.6 m road module (half-width 2.8 m) is touched, while the 4 m strip (half-width
  // 2.0 m) stays clear of them, so the road draws nothing and the trunk-clear strip module is drawn in full.
  // (One trunk can block at most two 4 m road modules; the remaining road modules would still replace the strip, so the
  // fallback needs one blocker per road module.)
  const roadBlockers = Array.from({ length: 10 }, (_, k) => tree('B-8' + k, 22.5, 2 + 4 * k, { dbhCm: 20 }));
  const fb = groundBuild([r1, rackArea('B', 20, [...sitka('B', 20), ...roadBlockers])], known);
  const fbRoad = fb.ground.pathsRoad;
  ok(fbRoad.road.moduleTotal === 10 && fbRoad.road.eligibleModules === 0 && fbRoad.road.modules.every((m) => m.skip === 'trunk') &&
    fbRoad.drawnOutput.modules.road === 0 && fbRoad.drawnOutput.triangles.road === 0 &&
    fb.strips === 1 && fb.ground.rackStrip.modules === 1 && fb.ground.rackStrip.triangles === 336 && fb.ground.corridor.drawnModules === 1,
    `GR-U13b F2 fallback: with every road module blocked by a trunk outside the strip (${fbRoad.road.eligibleModules} of ${fbRoad.road.moduleTotal} road modules eligible, ${fbRoad.drawnOutput.modules.road} drawn) the clear strip module is drawn (strip meshes ${fb.strips}, ${fb.ground.rackStrip.triangles} triangles, corridor drawnModules ${fb.ground.corridor.drawnModules})`);
  const mixed = groundBuild([rackArea('A', 0, sitka('A', 0, { speciesId: 'beech' })), r2], known);
  ok(mixed.ground.areas[0].surface !== 'sitka-floor' && !mixed.ground.areas[0].relief && mixed.strips === 0 && /Sitka floor/.test(mixed.ground.corridor.reason),
    `GR-U14 a broadleaf Rack 1 keeps the V2 floor without relief, so no strip is drawn (${mixed.ground.corridor.reason})`);
  const recA = g.floorScatterRecords(r2, () => 0, Object.fromEntries(propKeys.map((k) => [k, gd.props[k]])), stems, (x, zM, reach) => zM >= 20 && zM <= 40 && Math.abs(x - 20) <= 2 + reach);
  const recB = g.floorScatterRecords(r2, () => 0, Object.fromEntries(propKeys.map((k) => [k, gd.props[k]])), stems, (x, zM, reach) => zM >= 20 && zM <= 40 && Math.abs(x - 20) <= 2 + reach);
  let onStrip = 0;
  for (const k of propKeys) for (const rr of recA[k]) if (rr.zM >= 20 && rr.zM <= 40 && Math.abs(rr.xM - 20) <= 2) onStrip += 1;
  ok(JSON.stringify(recA) === JSON.stringify(recB) && onStrip === 0 && propKeys.some((k) => recA[k].length > 0),
    'GR-U15 scatter is deterministic per rack and never lands on the drawn rack strip');
  ok(/visual calibration/.test(geoSrc.slice(0, begin)) && !/GROUND_RELIEF_SCALE[^\n]*(year|age|ecologicalYear)/.test(geoSrc.slice(0, begin)),
    'GR-U16 relief amplitude and scatter are documented as visual calibration and read no time / age state');
}

prim.dispose();
console.log(failed === 0 ? `MG-UNITS PASS: ${n} assertions` : `MG-UNITS FAIL: ${failed} of ${n} assertions failed`);
process.exit(failed === 0 ? 0 : 1);
