#!/usr/bin/env node
// U21 — ranked competitor badges in the Angled 2.5D view (task view25d-playtest-fixes-20261205).
// Deterministic Node assertions on competitor-badges.js and its buildStandScene wiring:
// - badge number = index in frame.competition.topFive + 1, in exactly the engine order (deliberately NOT sorted by id,
//   distance, height or anything else); a competitor with no drawable tree is skipped without renumbering;
// - the badge state follows the same inputs as the panel / Work Plan: 'draft' when ticked (frame.draftIds), 'pending' /
//   'approved' from the Fell status, otherwise 'competitor'; ticking a competitor changes only that badge;
// - badges float above the crown (anchor > drawn top) and are drawn on top of the canopy (depthTest off, high render order);
// - badges use the competitor-ring gate: one badge per drawn competitor ring (selected Crop Tree reference); an ordinary
//   selected reference with an engine report shows zero badges and zero rings; selection change follows the new report;
//   deselect / no report draws no badges;
// - click routing (competitorToggleFor): a click on a badged competitor of the selected reference yields the shared
//   'rank-toggle' payload (rank, pressed from the draft ids, disabled from the engine blockedReason) instead of a selection;
//   the reference itself, other trees, other racks, Inspect Cell mode and ground hits keep their normal meaning;
// - never pickable: raycast no-op, in no pick list, a downward ray through a badge hits the tree, not the badge;
// - the crisp numbers 1-5 are painted in order; the badge texture and geometry are released exactly once when the build is
//   disposed (selection clears / view switches), and a second dispose does nothing. Inside a stand build the badge material
//   is the mount's shared one (Wave 2 Repair 2, F-08): build disposal leaves it (and its compiled program) alone and the
//   mount teardown releases it exactly once. A standalone layer still owns and releases its own material.
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { COMPETITOR_BADGE, competitorBadgeRecords, competitorToggleFor, createCompetitorBadgeLayer } from '../../src/Ui/multi/map/view25d/competitor-badges.js';
import { OVERHEAD_CLEARANCE_M, buildStandScene, createSharedPrimitives } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

// Fake 2D canvas: records the numbers painted (in paint order) and counts nothing else.
const painted = [];
const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({ fillText: (t) => painted.push(t) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true }) });

// ---- 1. Pure records: exact engine order --------------------------------------------------------------------------
const anchors = new Map([['N9', { x: 1, topY: 10, z: -1, state: 'competitor' }], ['N2', { x: 2, topY: 20, z: -2, state: 'draft' }],
  ['N7', { x: 3, topY: 15, z: -3, state: 'pending' }], ['N1', { x: 4, topY: 12, z: -4, state: 'approved' }], ['N5', { x: 5, topY: 18, z: -5, state: 'competitor' }]]);
const report = { targetTreeId: 'T', topFive: ['N9', 'N2', 'N7', 'N1', 'N5'].map((treeId) => ({ treeId, blockedReason: null })) };
const recs = competitorBadgeRecords(report, anchors);
ok(JSON.stringify(recs.map((r) => [r.rank, r.treeId])) === '[[1,"N9"],[2,"N2"],[3,"N7"],[4,"N1"],[5,"N5"]]',
  'badge numbers are the engine topFive order 1-5 (N9, N2, N7, N1, N5: neither id, height nor any other order)');
ok(JSON.stringify(recs.map((r) => r.state)) === '["competitor","draft","pending","approved","competitor"]' && recs.every((r) => r.y === r.topY + COMPETITOR_BADGE.liftM),
  `badge states follow the anchors and every badge floats ${COMPETITOR_BADGE.liftM} m above its tree top`);
const gap = competitorBadgeRecords(report, new Map([...anchors].filter(([k]) => k !== 'N2')));
ok(JSON.stringify(gap.map((r) => r.rank)) === '[1,3,4,5]', 'a competitor with no drawable tree is skipped without renumbering the others (1, 3, 4, 5)');
ok(competitorBadgeRecords(null, anchors).length === 0 && competitorBadgeRecords({ targetTreeId: 'T', topFive: [] }, anchors).length === 0, 'no report / empty report -> no badges');

// ---- 2. Layer: painted numbers, non-pickable, constant pixel size, exactly-once disposal ----------------------------
painted.length = 0;
const layer = createCompetitorBadgeLayer(recs, { createCanvas: fakeCanvas });
ok(JSON.stringify(painted) === '["1","2","3","4","5"]' && layer.texture && layer.texture.image.width === COMPETITOR_BADGE.tilePx * 5,
  `the five numbers are painted crisp in rank order on a ${COMPETITOR_BADGE.tilePx}px-per-badge atlas (shown at ${COMPETITOR_BADGE.sizePx} CSS px)`);
ok(layer.mesh.material.depthTest === false && layer.mesh.material.depthWrite === false && layer.mesh.renderOrder >= 40 && layer.mesh.count === 5,
  'badges draw on top of the canopy (depthTest off, high render order), one instanced quad per badge');
layer.place({ viewportWidthPx: 1920, viewportHeightPx: 1080 });
ok(layer.mesh.material.uniforms.uViewportPx.value.x === 1920 && layer.mesh.material.uniforms.uSizePx.value === COMPETITOR_BADGE.sizePx && layer.stats().viewportPx[1] === 1080,
  'constant on-screen size: the viewport size reaches the shader on placement');
const counts = new Map();
for (const r of [layer.texture, layer.mesh.geometry, layer.mesh.material]) { counts.set(r, 0); r.addEventListener('dispose', () => counts.set(r, counts.get(r) + 1)); }
layer.dispose();
layer.dispose();
ok([...counts.values()].every((c) => c === 1) && layer.disposed && layer.stats().drawn === false, 'dispose() twice releases the badge texture, geometry and material exactly once');
const headless = createCompetitorBadgeLayer(recs);
ok(headless.mesh === null && headless.records.length === 5, 'without a canvas (no DOM) the layer keeps its records and draws nothing');
headless.dispose();

// ---- 3. buildStandScene wiring ------------------------------------------------------------------------------------
const items = [];
for (let i = 0; i < 12; i++) {
  items.push({ treeId: 'MA-B-' + String(i + 1).padStart(4, '0'), u: 8 + (i % 4) * 6, v: 8 + Math.floor(i / 4) * 6, xM: 8 + (i % 4) * 6, zM: 8 + Math.floor(i / 4) * 6,
    elevationM: 0, dbhCm: 26 + i, heightM: 16 + (i % 5) * 0.8, crownBaseM: 6, radiusM: 2.4, status: i === 6 ? 'PendingFell' : i === 9 ? 'ApprovedFell' : 'Living',
    speciesId: i % 3 === 0 ? 'sessile-oak' : 'sitka-spruce', isCrop: i === 5 || i === 2, standsAsSnag: false, decayStageIndex: -1 });
}
const area = { areaId: 'MA-B', extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }], groundElevations: [], planted: [], items };
const id = (n) => 'MA-B-' + String(n).padStart(4, '0');
// Engine order deliberately unsorted (not by id, distance or height).
const topFiveA = [id(10), id(2), id(7), id(11), id(1)];
const frameOf = (sel, topFive, draftIds = []) => ({ areaId: 'MA-B', mapMode: 'tree', draftIds, visibleAreas: [area],
  selection: sel ? { kind: 'tree', areaId: 'MA-B', id: sel } : { kind: 'none' },
  competition: sel && topFive ? { targetTreeId: sel, topFive: topFive.map((treeId) => ({ treeId, blockedReason: null })) } : null });
const watched = new Map();
const watchBuild = (b) => {
  const out = [];
  b.rootGroup.traverse((o) => { if (o.name === 'competitor-badges') for (const r of [o.geometry, o.material, o.material.uniforms.uMap.value]) { watched.set(r, 0); r.addEventListener('dispose', () => watched.set(r, watched.get(r) + 1)); out.push(r); } });
  return out;
};
{
  // The stand build takes its badge canvas from primitives.badgeCanvasFactory when given (no DOM in Node).
  const primitives = Object.create(createSharedPrimitives(), { badgeCanvasFactory: { value: fakeCanvas } });
  painted.length = 0;
  const b1 = buildStandScene(frameOf(id(6), topFiveA, [id(2)]), primitives);
  const mg1 = b1.management.competitorBadges;
  ok(JSON.stringify(mg1.map((r) => r.treeId)) === JSON.stringify(topFiveA) && JSON.stringify(mg1.map((r) => r.rank)) === '[1,2,3,4,5]',
    `selected Crop Tree ${id(6)}: badges 1-5 on ${topFiveA.join(', ')} in exact engine order`);
  ok(JSON.stringify(mg1.map((r) => r.state)) === '["approved","draft","pending","competitor","competitor"]',
    'badge states sync with the panel tick (draftIds -> draft) and the Work Plan statuses (PendingFell -> pending, ApprovedFell -> approved)');
  const rings1 = b1.management.competitors.map((c) => c.treeId);
  ok(rings1.length === 5 && JSON.stringify([...rings1].sort()) === JSON.stringify(mg1.map((r) => r.treeId).sort()),
    'one badge per drawn competitor ring / connector (5 badges, 5 rings, same trees)');
  // An ordinary selected reference (not a Crop Tree) with an engine report: the ring gate draws nothing, so no badges either.
  const plain = buildStandScene(frameOf(id(4), [id(8), id(3), id(12)]), primitives);
  ok(plain.management.competitorBadges.length === 0 && plain.management.competitors.length === 0 && plain.competitorBadges === null &&
    !plain.rootGroup.children.some((o) => o.name === 'competitor-badges'),
    `ordinary selected reference ${id(4)} (not a Crop Tree) with an engine report: zero badges and zero competitor rings`);
  plain.dispose();
  // Click routing: a click on a badged competitor toggles its checked state (shared rank-toggle path), never re-selects.
  const f1 = { ...frameOf(id(6), topFiveA, [id(2)]) };
  f1.competition = { targetTreeId: id(6), topFive: topFiveA.map((treeId) => ({ treeId, blockedReason: treeId === id(7) ? 'Already pending Fell' : null })) };
  const hit = (treeId, extra = {}) => ({ hitKind: 'tree', areaId: 'MA-B', treeId, ...extra });
  const tDraft = competitorToggleFor(f1, mg1, hit(id(2)));
  const tPlain = competitorToggleFor(f1, mg1, hit(id(11)));
  const tBlocked = competitorToggleFor(f1, mg1, hit(id(7)));
  ok(JSON.stringify(tDraft) === JSON.stringify({ areaId: 'MA-B', treeId: id(2), rank: 2, pressed: true, disabled: false }) &&
    JSON.stringify(tPlain) === JSON.stringify({ areaId: 'MA-B', treeId: id(11), rank: 4, pressed: false, disabled: false }) &&
    tBlocked && tBlocked.rank === 3 && tBlocked.disabled === true,
    'clicking badged competitors yields rank-toggle payloads: rank 2 checked -> pressed (untick), rank 4 -> tick, rank 3 pending -> disabled (page explains)');
  ok([competitorToggleFor(f1, mg1, hit(id(6))), competitorToggleFor(f1, mg1, hit(id(9))), competitorToggleFor(f1, mg1, hit(id(2), { areaId: 'MA-C' })),
    competitorToggleFor({ ...f1, mapMode: 'cell' }, mg1, hit(id(2))), competitorToggleFor({ ...f1, competition: null }, mg1, hit(id(2))),
    competitorToggleFor(f1, mg1, { hitKind: 'ground', areaId: 'MA-B' }), competitorToggleFor(f1, [], hit(id(2))),
    competitorToggleFor({ ...f1, selection: { kind: 'tree', areaId: 'MA-B', id: id(3) } }, mg1, hit(id(2)))].every((x) => x === null),
    'the reference itself, a non-competitor, another rack, Inspect Cell mode, no report, a ground hit, no badge or a stale report keep the normal click');
  const tops = new Map(items.map((t) => [t.treeId, t.heightM]));
  ok(mg1.every((r) => r.topY === tops.get(r.treeId) && r.y > r.topY + OVERHEAD_CLEARANCE_M + 0.5),
    'every badge floats above its own crown top and above the overhead competitor ring (crowns never hide it)');
  const badgeMesh = b1.rootGroup.children.find((o) => o.name === 'competitor-badges');
  const res1 = watchBuild(b1);
  ok(badgeMesh && !b1.pickableTreeMeshes.includes(badgeMesh) && !b1.pickableGroundMeshes.includes(badgeMesh) &&
    new Raycaster(new Vector3(items[9].xM, 60, -items[9].zM), new Vector3(0, -1, 0)).intersectObject(badgeMesh).length === 0 &&
    b1.meshes.find((m) => m.name === 'competitor-badges').role === 'management',
    'badges are never pickable: in no pick list, raycast no-op');
  b1.placeOverlay({ viewportWidthPx: 1280, viewportHeightPx: 720, pxPerM: 10, viewProjection: { elements: new Array(16).fill(0) } });
  ok(b1.competitorBadges.stats().viewportPx[0] === 1280 && JSON.stringify(painted) === '["1","2","3","4","5"]', 'the overlay placement pass sizes the badges; the crisp numbers 1-5 painted in order');
  // Panel tick on competitor #4 changes only that badge.
  const b2 = buildStandScene(frameOf(id(6), topFiveA, [id(2), id(11)]), primitives);
  ok(JSON.stringify(b2.management.competitorBadges.map((r) => r.state)) === '["approved","draft","pending","draft","competitor"]', 'ticking competitor 4 in the panel turns badge 4 to the checked (draft) state, nothing else changes');
  // Selection change: another selected Crop Tree's report.
  const topFiveB = [id(12), id(4), id(8)];
  const b3 = buildStandScene(frameOf(id(3), topFiveB), primitives);
  ok(JSON.stringify(b3.management.competitorBadges.map((r) => [r.rank, r.treeId])) === JSON.stringify(topFiveB.map((t, i) => [i + 1, t])),
    `selection change: badges follow the new report (${topFiveB.length} competitors of ${id(3)}, ranks 1-${topFiveB.length})`);
  // Deselect / report for another tree / Inspect Cell mode: no badges.
  const b4 = buildStandScene(frameOf(null, null), primitives);
  const stale = buildStandScene({ ...frameOf(id(3), topFiveA), competition: { targetTreeId: id(6), topFive: topFiveA.map((treeId) => ({ treeId, blockedReason: null })) } }, primitives);
  const cell = buildStandScene({ ...frameOf(id(6), topFiveA), mapMode: 'cell' }, primitives);
  ok([b4, stale, cell].every((b) => b.management.competitorBadges.length === 0 && b.competitorBadges === null && !b.rootGroup.children.some((o) => o.name === 'competitor-badges')),
    'deselect, a report for a different tree, or Inspect Cell mode: no badges at all');
  // Disposal when the selection clears / the view switches (the adapter disposes the old build).
  b1.dispose();
  b1.dispose();
  const [badgeGeo, badgeMat, badgeTex] = res1;
  ok(res1.length === 3 && watched.get(badgeGeo) === 1 && watched.get(badgeTex) === 1 && watched.get(badgeMat) === 0 && b1.competitorBadges.disposed &&
    badgeMat === primitives.competitorBadgeMaterial && badgeMat.uniforms.uMap.value !== badgeTex,
    'build dispose (twice) releases the badge texture and geometry exactly once; the shared mount material is kept (F-08) and lets go of the atlas');
  ok(b2.rootGroup.children.find((o) => o.name === 'competitor-badges').material === badgeMat, 'every build draws its badges with the same mount material (its program is never released by a rebuild)');
  for (const b of [b2, b3, b4, stale, cell]) b.dispose();
  ok(watched.get(badgeMat) === 0, 'disposing every build still leaves the mount badge material alone');
  Object.getPrototypeOf(primitives).dispose();
  ok(watched.get(badgeMat) === 1, 'mount teardown releases the shared badge material exactly once');
}
console.log(`COMPETITOR-BADGES PASS: ${passed} assertions`);
