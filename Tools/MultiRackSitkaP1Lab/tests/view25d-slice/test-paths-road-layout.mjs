#!/usr/bin/env node
// Deterministic Node assertions for the walking path / gravel road LAYOUT, ground contact and diagnostics
// (task multi-2d-view25d-paths-road-v1, repair 2):
// - the trunk gate uses the same inclusive circle-vs-rectangle rule as geometry.js circleTouchesRectXZ;
// - rectangle frame and the MA-1-style pentagon frame (shared edge (36,2)-(40,18)): road centred on the longest shared edge,
//   path inside the longest outer edge, deterministic output, North-up module orientation;
// - footprint containment (F1): whole-rectangle-in-region test at a concave notch, a narrow and a notched road union; stem
//   scope (the road sees only its pair's stems, the path only its own area's);
// - trunk gating, no road for a single area, next-longest edge fallback, no path when every edge is blocked, with the skip
//   causes of rejected candidates kept (F4);
// - gravel patches: two per run of >= 2 modules, inside the host module, centred across;
// - ground contact (F3, D-5b): every corridor vertex = drawn floor + its own GLB local height (exact rule, local heights inside
//   each asset's decoded bounds); a patch sits on its host piece's conformed mesh; checked on a supplied terrain, on a plain
//   non-planar floor mesh inside buildStandScene and on the Sitka relief skin;
// - one mesh per material (F6): road pieces and patches in 'paths-road:road', path pieces in 'paths-road:path';
// - rack strip (F2): replaced only where a drawn road module covers it, by span; a path never removes strip;
// - diagnostics (F4): pending, failed, ready-empty and fully blocked layers report drawn = false and zero drawn output,
//   checked against the actual scene meshes; a decode-failure stub keeps the scene working; per-build / per-mount disposal.
// Numeric checks are tolerance based where stated (float32 vertex storage: 1e-4 m).
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  PATHS_ROAD_DIMENSIONS,
  PATHS_ROAD_SKIN_INSET_M,
  buildPathsRoadLayer,
  createPathsRoadAssets,
  derivePathsRoadLayout,
  moduleLocalToWorld,
  pathsRoadLayoutSummary,
  pointInRect,
  rectCorners,
  rectInsideRegion,
  regionOfPolygons,
  segmentEntersRectInterior,
  stripSpansAfterRoad,
  trunkTouchesRect,
} from '../../src/Ui/multi/map/view25d/paths-road.js';
import { buildStandScene, circleTouchesRectXZ, createSharedPrimitives } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const TOL = 1e-4; // metres, float32 vertex storage
const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rectArea = (id, x0, items = [], extra = {}) => ({
  areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 },
  polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]), groundElevations: [], items, planted: [], ...extra,
});
const tree = (id, x, z, extra = {}) => ({ treeId: id, xM: x, zM: z, dbhCm: 30, heightM: 18, radiusM: 2, speciesId: 'sitka-spruce', status: 'Living', ...extra });
const drawn = (c) => c.modules.filter((m) => m.clear).map((m) => m.index);
const pip = (x, z, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.zm > z) !== (b.zm > z) && x < ((b.xm - a.xm) * (z - a.zm)) / (b.zm - a.zm) + a.xm) inside = !inside;
  }
  return inside;
};
// The six probes of the repair-1 gate (corners + side mid-points pulled 1 cm inwards), to prove a fixture defeats it.
const oldProbesInside = (r, inside) => [...rectCorners(r), { xM: r.cx + r.halfAcross * r.n.x, zM: r.cz + r.halfAcross * r.n.z }, { xM: r.cx - r.halfAcross * r.n.x, zM: r.cz - r.halfAcross * r.n.z }]
  .map((p) => { const d = Math.hypot(p.xM - r.cx, p.zM - r.cz) || 1; return { xM: p.xM + ((r.cx - p.xM) / d) * 0.01, zM: p.zM + ((r.cz - p.zM) / d) * 0.01 }; })
  .every((p) => inside(p.xM, p.zM));
const sceneMeshes = (build, prefix) => {
  const out = [];
  build.rootGroup.traverse((o) => { if (o.isMesh && o.userData && typeof o.userData.role === 'string' && o.userData.role.startsWith(prefix)) out.push(o); });
  return out;
};

// 1. Same trunk rule as geometry.js.
let agree = 0;
for (let x = -3; x <= 3; x += 0.25) for (let z = -3; z <= 3; z += 0.25) for (const r of [0, 0.1, 0.5, 1.2]) {
  assert.equal(trunkTouchesRect(x, z, r, -1, 1.5, -2, 2), circleTouchesRectXZ(x, z, r, -1, 1.5, -2, 2));
  agree += 1;
}
ok(agree === 25 * 25 * 4 && trunkTouchesRect(1.75, 0, 0.25, -1, 1.5, -2, 2) && !trunkTouchesRect(1.75, 0, 0.2499, -1, 1.5, -2, 2),
  `trunk rule identical to geometry.js circleTouchesRectXZ on ${agree} cases; touching counts as blocking`);

// 2. Rectangle frame: A (x 0..40) and B (x 40..80) share x = 40.
const rectFrame = [rectArea('A', 0), rectArea('B', 40)];
const L1 = derivePathsRoadLayout(rectFrame);
ok(L1.road.available && JSON.stringify(L1.road.areaIds) === '["A","B"]' && L1.road.modules.length === 10 && L1.road.eligibleModules === 10,
  'rectangle frame: road on the A/B shared edge, 10 x 4 m modules all eligible');
ok(L1.road.modules.every((m) => Math.abs(m.rect.cx - 40) < 1e-9 && m.rect.halfAcross === 2.8 && m.rect.t.x === 0 && m.rect.t.z === 1),
  'road centred on the shared edge (2.8 m into each area), running south -> north');
ok(L1.road.modules.every((m, k) => Math.abs(m.rect.cz - (2 + 4 * k)) < 1e-9), 'road modules tile the 40 m edge from its south end (z = 2, 6, ... 38)');
ok(L1.path.available && L1.path.areaId === 'A' && L1.path.edge.polygonEdgeIndex === 0 && L1.path.inward.z === 1,
  'path in the first area along its longest outer edge (40 m ties keep polygon order: the south edge), inward = north');
ok(L1.path.modules.filter((m) => m.clear).every((m) => rectCorners(m.rect).every((c) => c.zM >= -1e-9 && c.zM <= 3.6 + 1e-9 && c.xM >= -1e-9 && c.xM <= 40 + 1e-9)),
  'every eligible path module lies inside area A, from the edge inward 3.6 m (edge contact allowed: module 0 touches the west and south edges)');
ok(L1.path.eligibleModules === 9 && L1.path.modules[0].clear && L1.path.modules[9].skip === 'road-overlap', 'the path module that would overlap the road (x 36..40) is skipped: no path / road overlap');
ok(JSON.stringify(derivePathsRoadLayout(rectFrame)) === JSON.stringify(L1), 'layout is deterministic (identical on a second derivation)');
const reversed = derivePathsRoadLayout(rectFrame.map((a) => ({ ...a, polygon: a.polygon.slice().reverse() })));
ok(JSON.stringify(reversed.road.modules.map((m) => m.rect)) === JSON.stringify(L1.road.modules.map((m) => m.rect)),
  'reversed polygon winding gives the identical road (shared edge matched in either order, canonical direction)');

// 3. MA-1-style pentagon frame: A is a pentagon, B a quadrilateral; they share (36,2)-(40,18).
const pentA = { areaId: 'MA-1', extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: P([[0, 0], [36, 2], [40, 18], [30, 40], [0, 40]]), items: [] };
const quadB = { areaId: 'MA-2', extent: { minXM: 36, minZM: 0, sideM: 30 }, polygon: P([[36, 2], [60, 0], [64, 16], [40, 18]]), items: [] };
const L2 = derivePathsRoadLayout([pentA, quadB]);
const tE = { x: 4 / Math.hypot(4, 16), z: 16 / Math.hypot(4, 16) };
ok(L2.road.available && L2.road.edge.start.xM === 36 && L2.road.edge.start.zM === 2 && L2.road.edge.end.xM === 40 && L2.road.edge.end.zM === 18 &&
  L2.road.modules.length === 4 && Math.abs(L2.road.modules[0].rect.t.x - tE.x) < 1e-12 && Math.abs(L2.road.modules[0].rect.t.z - tE.z) < 1e-12,
  'pentagon frame: road on the shared edge (36,2)-(40,18), 16.49 m -> 4 modules, along the slanted tangent');
ok(L2.road.modules.every((m) => Math.abs((m.rect.cx - 36) * -tE.z + (m.rect.cz - 2) * tE.x) < 1e-9),
  'every road module centre lies exactly on the shared edge line (corridor centred, 2.8 m each side)');
ok(JSON.stringify(drawn(L2.road)) === '[1,2,3]' && L2.road.modules[0].skip === 'outside-area',
  'road module 0 would reach outside both areas past vertex (36,2): skipped; modules 1-3 eligible');
ok(L2.path.areaId === 'MA-1' && L2.path.edge.polygonEdgeIndex === 4 && L2.path.edge.lengthM === 40 && L2.path.eligibleModules === 9 &&
  L2.path.modules[0].skip === 'outside-area' && L2.path.modules.filter((m) => m.clear).every((m) => Math.abs(m.rect.cx - 1.8) < 1e-9),
  'pentagon: path inside the 40 m west edge (x 0..3.6); the module crossing the sloping south edge is skipped');
ok(JSON.stringify(derivePathsRoadLayout([pentA, quadB])) === JSON.stringify(L2), 'pentagon layout deterministic');

// 3b. Footprint containment (F1): whole rectangle inside the region, edge contact allowed.
const unitRect = { cx: 0, cz: 0, t: { x: 0, z: 1 }, n: { x: 1, z: 0 }, halfAlong: 2, halfAcross: 1 };
ok(segmentEntersRectInterior({ xm: -5, zm: 0 }, { xm: 5, zm: 0 }, unitRect) && segmentEntersRectInterior({ xm: 0.5, zm: 1 }, { xm: 0.5, zm: 9 }, unitRect) &&
  !segmentEntersRectInterior({ xm: 1, zm: -5 }, { xm: 1, zm: 5 }, unitRect) && !segmentEntersRectInterior({ xm: 0, zm: 3 }, { xm: 2, zm: 1 }, unitRect) &&
  !segmentEntersRectInterior({ xm: 2, zm: -5 }, { xm: 2, zm: 5 }, unitRect),
  'segment-vs-open-interior: crossing and poking in count; running along a side, touching a corner or passing outside do not');
const notchPoly = P([[0, 0], [40, 0], [40, 12], [1.5, 12], [1.5, 2.5], [1, 2.5], [1, 12], [0, 12]]);
const notch = derivePathsRoadLayout([{ areaId: 'N', extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: notchPoly, items: [] }]);
const notch0 = notch.path.modules[0];
ok(notch.path.edge.polygonEdgeIndex === 0 && oldProbesInside(notch0.rect, (x, z) => pip(x, z, notchPoly)) && pip(1.25, 3, notchPoly) === false &&
  pointInRect(notch0.rect, 1.25, 3) && notch0.skip === 'outside-area' && JSON.stringify(drawn(notch.path)) === '[1,2,3,4,5,6,7,8,9]',
  'concave notch (review fixture): module 0 passes the old 6-probe test but contains (1.25, 3) outside the area -> skipped outside-area; modules 1-9 eligible');
const notchB = { areaId: 'NB', extent: { minXM: 40, minZM: 0, sideM: 40 }, polygon: P([[40, 0], [41, 0], [41, 6], [42, 6], [42, 0], [80, 0], [80, 40], [40, 40]]), items: [] };
const notchUnion = derivePathsRoadLayout([rectArea('A', 0), notchB]);
const unionInside = (x, z) => pip(x, z, rectArea('A', 0).polygon) || pip(x, z, notchB.polygon);
ok(notchUnion.road.available && oldProbesInside(notchUnion.road.modules[0].rect, unionInside) && notchUnion.road.modules[0].skip === 'outside-area' &&
  notchUnion.road.modules[1].skip === 'outside-area' && JSON.stringify(drawn(notchUnion.road)) === '[2,3,4,5,6,7,8,9]',
  'concave road union (notch x 41..42, z 0..6 in B): modules 0-1 cover the notch and are skipped even though the old probes pass; 2-9 eligible');
const narrowB = { areaId: 'NR', extent: { minXM: 40, minZM: 0, sideM: 40 }, polygon: P([[40, 0], [42, 0], [42, 40], [40, 40]]), items: [] };
const narrow = derivePathsRoadLayout([rectArea('A', 0), narrowB]);
ok(narrow.road.modules.length === 10 && narrow.road.modules.every((m) => m.skip === 'outside-area') && !narrow.road.available && /blocked/.test(narrow.road.reason),
  'narrow road union (B only 2 m wide): the 5.6 m road would leave the pair on every module -> no road');
const unionRegion = regionOfPolygons([rectArea('A', 0).polygon, rectArea('B', 40).polygon]);
ok(unionRegion.boundary.length === 6 && rectInsideRegion(L1.road.modules[3].rect, unionRegion),
  'the pair region drops the shared edge (6 boundary edges) so the road straddling it is inside');
// Stem scope: a third area's trunk touching the road footprint does not gate the pair; the pair's own trunk does.
const third = { areaId: 'C', extent: { minXM: 0, minZM: 40, sideM: 80 }, polygon: P([[0, 40], [80, 40], [80, 80], [0, 80]]), items: [tree('C1', 40, 40.1)] };
const scoped = derivePathsRoadLayout([rectArea('A', 0), rectArea('B', 40), third]);
ok(JSON.stringify(scoped.road.areaIds) === '["A","B"]' && scoped.road.modules[9].clear && scoped.road.eligibleModules === 10 && scoped.stemsConsidered.road === 0 &&
  trunkTouchesRect(40, 40.1, 0.15, 37.2, 42.8, 36, 40),
  'third-area stem (C1 at (40, 40.1), touching road module 9) does not gate the A/B road: road scope is its pair only');
const pairOwn = derivePathsRoadLayout([rectArea('A', 0), rectArea('B', 40, [tree('B9', 40, 39.9)]), third]);
ok(pairOwn.road.modules[9].skip === 'trunk' && pairOwn.road.modules[9].blockingIds.join() === 'B9' && pairOwn.stemsConsidered.road === 1,
  'the same contact from a pair area\'s own stem (B9) does block module 9');
const pathScope = derivePathsRoadLayout([rectArea('A', 0), rectArea('B', 40, [tree('B8', 40.05, 1.8)])]);
const pm9 = pathScope.path.modules[9].rect;
ok(pathScope.road.modules[0].skip === 'trunk' && pathScope.stemsConsidered.path === 0 && pathScope.path.modules[9].clear && pathScope.path.eligibleModules === 10 &&
  trunkTouchesRect(40.05, 1.8, 0.15, pm9.cx - pm9.halfAlong, pm9.cx + pm9.halfAlong, pm9.cz - pm9.halfAcross, pm9.cz + pm9.halfAcross),
  'path stem scope is its own area: B8 (in area B) touches path module 9 but only gates the road (module 0); path module 9 stays eligible');

// 4. Trunk gating.
const k = 4;
const withTrunk = derivePathsRoadLayout([rectArea('A', 0, [tree('T1', 40.5, 2 + 4 * k)]), rectArea('B', 40)]);
ok(JSON.stringify(withTrunk.road.modules.filter((m) => !m.clear).map((m) => [m.index, m.skip, m.blockingIds])) === JSON.stringify([[k, 'trunk', ['T1']]]) && withTrunk.road.eligibleModules === 9,
  `a synthetic trunk in road module ${k} removes exactly that module`);
const edgeTouch = derivePathsRoadLayout([rectArea('A', 0, [tree('T2', 40 - 2.8 - 0.15, 10, { dbhCm: 30 })]), rectArea('B', 40)]);
ok(edgeTouch.road.modules[2].skip === 'trunk' && edgeTouch.road.eligibleModules === 9, 'a trunk whose surface just touches the corridor edge blocks (touching counts)');
const nonBlocking = derivePathsRoadLayout([rectArea('A', 0, [tree('S', 40.5, 6, { status: 'Felled' }), tree('D', 39.5, 10, { status: 'NaturalDead', standsAsSnag: false })]), rectArea('B', 40)]);
ok(nonBlocking.road.eligibleModules === 10, 'felled stumps (driven over) and dead trees lying down never block');
const blocking = derivePathsRoadLayout([rectArea('A', 0, [tree('N', 39.5, 10, { status: 'NaturalDead', standsAsSnag: true })], { planted: [{ juvenileId: 'J1', u: 39.5, v: 10 }] }), rectArea('B', 40)]);
ok(blocking.road.modules[2].skip === 'trunk' && blocking.road.modules[7].skip === 'trunk' && blocking.road.modules[7].blockingIds.includes('J1'),
  'a standing snag and a planted sapling block their modules');

// 5. Single area, fallback edge, every edge blocked (skip causes of rejected candidates are kept).
const single = derivePathsRoadLayout([rectArea('A', 0)]);
ok(!single.road.available && single.road.modules.length === 0 && /only one displayed area/.test(single.road.reason) && single.path.available,
  `single area: no road ("${single.road.reason}"), path still eligible`);
const southBlocked = derivePathsRoadLayout([rectArea('A', 0, Array.from({ length: 10 }, (_, i) => tree('W' + i, 2 + 4 * i, 1.8)))]);
ok(southBlocked.path.candidates[0].polygonEdgeIndex === 0 && southBlocked.path.candidates[0].eligibleModules === 0 && southBlocked.path.candidates[0].chosen === false &&
  southBlocked.path.candidates[0].skipReasons['path:trunk'] === 10 && southBlocked.path.edge.polygonEdgeIndex === 1 && southBlocked.path.candidates[1].chosen,
  'longest outer edge fully blocked -> deterministic fallback to the next edge; the rejected edge keeps its 10 trunk skips');
const dense = [];
for (let x = 1; x < 40; x += 2) for (let z = 1; z < 40; z += 2) dense.push(tree(`G${x}-${z}`, x, z));
const allBlocked = derivePathsRoadLayout([rectArea('A', 0, dense), rectArea('B', 40)]);
const allBlockedSummary = pathsRoadLayoutSummary(allBlocked);
const rejectedTotal = allBlocked.path.candidates.reduce((n, c) => n + c.modules, 0);
const rejectedCounted = Object.values(allBlockedSummary.rejectedCandidateSkipReasons).reduce((n, v) => n + v, 0);
ok(!allBlocked.path.available && allBlocked.path.modules.length === 0 && /fully blocked/.test(allBlocked.path.reason) && allBlocked.path.candidates.every((c) => c.eligibleModules === 0) &&
  allBlocked.patches.every((p) => p.corridor !== 'path') && rejectedTotal > 0 && rejectedCounted === rejectedTotal && allBlockedSummary.rejectedCandidateSkipReasons['path:trunk'] > 0,
  `every edge blocked: no path ("${allBlocked.path.reason}"); rejectedCandidateSkipReasons accounts for all ${rejectedTotal} candidate modules (${JSON.stringify(allBlockedSummary.rejectedCandidateSkipReasons)})`);
const noShare = derivePathsRoadLayout([rectArea('A', 0), rectArea('C', 50)]);
ok(!noShare.road.available && /share a boundary edge/.test(noShare.road.reason) && pathsRoadLayoutSummary(noShare).corridorCount === 1,
  'two areas without a shared edge: no road, reason recorded, one corridor');

// 6. Gravel patches.
ok(L1.patches.length === 4 && L1.patches.filter((p) => p.corridor === 'road').map((p) => p.end).join() === 'A,B',
  'rectangle frame: one patch at each end of the road run and of the path run (4)');
let patchChecks = 0;
for (const [lay, p] of [...L1.patches.map((p) => [L1, p]), ...L2.patches.map((p) => [L2, p])]) {
  const host = (p.corridor === 'road' ? lay.road : lay.path).modules[p.hostModule];
  assert.ok(rectCorners(p.rect).every((c) => pointInRect(host.rect, c.xM, c.zM)), 'patch inside its host module');
  const across = (p.rect.cx - host.rect.cx) * host.rect.n.x + (p.rect.cz - host.rect.cz) * host.rect.n.z;
  assert.ok(Math.abs(across) < 1e-9 && p.rect.t === host.rect.t, 'patch centred across, oriented along the corridor');
  patchChecks += 1;
}
ok(patchChecks === L1.patches.length + L2.patches.length && patchChecks === 8,
  `all ${patchChecks} patch footprints lie inside their host module (never outside the drawn corridor), centred across, along the tangent`);
ok(derivePathsRoadLayout([rectArea('A', 0, [tree('X', 40, 6)]), rectArea('B', 40)]).patches.filter((p) => p.corridor === 'road').length === 2,
  'a single-module run gets no patch; runs of >= 2 get two (the 9-module run after a blocked first module)');

// 7. Ground contact on a sloped, bumpy synthetic terrain (exact rule; D-5b).
const assets = createPathsRoadAssets();
const terrain = (x, zM) => 10 + 0.15 * x + 0.05 * zM + 0.04 * Math.sin(x * 1.3) * Math.cos(zM * 0.7);
const geos = [];
const layer = buildPathsRoadLayer(L2, assets, (x, zM) => terrain(x, zM), geos);
const models = { road: assets.models.forest_road_straight_4m.data, path: assets.models.walking_path_straight_4m.data, patch: assets.models.road_gravel_patch_01.data };
const yBounds = (m) => { let lo = Infinity, hi = -Infinity; for (let i = 1; i < m.position.length; i += 3) { lo = Math.min(lo, m.position[i]); hi = Math.max(hi, m.position[i]); } return [lo, hi]; };
const bounds = { road: yBounds(models.road), path: yBounds(models.path), patch: yBounds(models.patch) };
const fmt = (b) => `[${(b[0] * 1000).toFixed(1)}, ${(b[1] * 1000).toFixed(1)}] mm`;
// Highest drawn surface of a host piece (its own triangles in a merged buffer) at world (x, zM): independent of paths-road.js.
const pieceSurfaceAt = (positions, index, piece, x, zM) => {
  let best = null;
  for (let t = piece.indexStart; t < piece.indexStart + piece.indexCount; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]].map((i) => [positions[i * 3], positions[i * 3 + 1], -positions[i * 3 + 2]]);
    const det = (v[1][2] - v[2][2]) * (v[0][0] - v[2][0]) + (v[2][0] - v[1][0]) * (v[0][2] - v[2][2]);
    if (Math.abs(det) < 1e-12) continue;
    const l1 = ((v[1][2] - v[2][2]) * (x - v[2][0]) + (v[2][0] - v[1][0]) * (zM - v[2][2])) / det;
    const l2 = ((v[2][2] - v[0][2]) * (x - v[2][0]) + (v[0][0] - v[2][0]) * (zM - v[2][2])) / det;
    const l3 = 1 - l1 - l2;
    if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
    const y = l1 * v[0][1] + l2 * v[1][1] + l3 * v[2][1];
    if (best === null || y > best) best = y;
  }
  return best;
};
let corridorVerts = 0, patchVerts = 0, worstPatch = 0;
for (const role of ['road', 'path']) {
  const b = layer.buffers[role];
  for (const piece of b.pieces) {
    const model = models[piece.kind];
    for (let i = 0; i < piece.vertexCount; i++) {
      const o = piece.vertexStart + i;
      const x = b.positions[o * 3], y = b.positions[o * 3 + 1], zM = -b.positions[o * 3 + 2];
      const local = model.position[i * 3 + 1];
      assert.ok(b.offsets[o] === local && local >= bounds[piece.kind][0] && local <= bounds[piece.kind][1], 'offset is exactly the GLB local height, inside its bounds');
      assert.ok(Math.abs(y - b.ground[o] - local) < 1e-9, 'vertex y = base + local height');
      if (piece.kind === 'patch') {
        const hostBuf = layer.buffers[piece.corridor];
        const host = hostBuf.pieces.find((q) => q.kind === piece.corridor && q.module === piece.hostModule);
        const surface = pieceSurfaceAt(hostBuf.positions, hostBuf.index, host, x, zM);
        assert.ok(surface !== null, 'patch vertex over its host piece');
        worstPatch = Math.max(worstPatch, Math.abs(b.ground[o] - surface));
        patchVerts += 1;
      } else {
        assert.ok(Math.abs(b.ground[o] - terrain(x, zM)) < 1e-9, 'corridor base is the terrain at the vertex');
        corridorVerts += 1;
      }
    }
  }
}
ok(corridorVerts === 3 * models.road.vertexCount + 9 * models.path.vertexCount && patchVerts === 4 * models.patch.vertexCount && worstPatch < 1e-9,
  `exact height rule on ${corridorVerts} corridor vertices: y = terrain + GLB local height (local bounds: road ${fmt(bounds.road)}, path ${fmt(bounds.path)}, patch ${fmt(bounds.patch)}); ` +
  `${patchVerts} patch vertices sit on their host piece's conformed mesh (worst ${worstPatch.toExponential(1)} m) + patch local height`);
ok(bounds.path[0] >= -0.026 && bounds.path[1] <= 0.026 && bounds.road[1] > 0.07 && bounds.patch[1] > 0.026,
  'the packet\'s +/- 26 mm band holds only for the path; the road crown and patch peak exceed it (D-5b: exact rule instead)');
// Footprint and orientation.
let roadVertsChecked = 0, orientChecked = 0;
for (const piece of layer.buffers.road.pieces.filter((p) => p.kind === 'road')) {
  const m = L2.road.modules[piece.module];
  for (let i = 0; i < piece.vertexCount; i++) {
    const o = piece.vertexStart + i;
    const x = layer.buffers.road.positions[o * 3], zM = -layer.buffers.road.positions[o * 3 + 2];
    assert.ok(pointInRect({ ...m.rect, halfAlong: m.rect.halfAlong + 1e-4, halfAcross: m.rect.halfAcross + 1e-4 }, x, zM), 'road vertex inside its module');
    roadVertsChecked += 1;
  }
  const c = { xM: m.rect.cx, zM: m.rect.cz };
  const a = moduleLocalToWorld(m.rect, 0, 2), b = moduleLocalToWorld(m.rect, 0, -2), px = moduleLocalToWorld(m.rect, 1, 0);
  assert.ok(Math.abs(a.xM - (c.xM - 2 * m.rect.t.x)) < 1e-9 && Math.abs(a.zM - (c.zM - 2 * m.rect.t.z)) < 1e-9, 'A-entry upstream');
  assert.ok(Math.abs(b.xM - (c.xM + 2 * m.rect.t.x)) < 1e-9 && Math.abs(b.zM - (c.zM + 2 * m.rect.t.z)) < 1e-9, 'B-exit downstream');
  // Proper rotation (no mirror) in scene space: identity local +X = scene (1, 0), local -Z = North = scene (0, -1), cross -1.
  const sx = { x: px.xM - c.xM, z: -(px.zM - c.zM) }, sAlong = { x: b.xM - c.xM, z: -(b.zM - c.zM) };
  assert.ok(sx.x * sAlong.z - sx.z * sAlong.x < 0, 'same handedness as the identity (east = +X, north = -Z)');
  orientChecked += 1;
}
ok(orientChecked === 3 && roadVertsChecked === 3 * models.road.vertexCount,
  `road vertices (${roadVertsChecked}) stay inside their 5.6 x 4 m module (+0.1 mm); A-entry upstream, B-exit downstream on all ${orientChecked} modules; proper rotation (North-up, not mirrored)`);
const northRun = L1.road.modules[0].rect;
const aW = moduleLocalToWorld(northRun, 0, 2), xW = moduleLocalToWorld(northRun, 1, 0);
ok(aW.zM < northRun.cz && xW.xM > northRun.cx && Math.abs(xW.zM - northRun.cz) < 1e-12, 'north-running road: A-entry at its south end, local +X = East (identity orientation)');
const meshOf = (lay, role) => lay.meshes.find((m) => m.userData.role === role);
ok(layer.meshes.length === 2 && layer.diag.triangles.road === 3 * 704 && layer.diag.triangles.path === 9 * 576 && layer.diag.triangles.patch === 4 * 180 &&
  meshOf(layer, 'paths-road:road').geometry.index.count / 3 === 3 * 704 + 4 * 180 && meshOf(layer, 'paths-road:path').geometry.index.count / 3 === 9 * 576 &&
  meshOf(layer, 'paths-road:road').material === assets.materials.road && meshOf(layer, 'paths-road:path').material === assets.materials.path &&
  layer.diag.patches === 4 && layer.diag.patchRects.every((p) => p.mesh === 'paths-road:road' && p.triangles === 180 && p.hostMisses === 0),
  'one mesh per material: road mesh = 3 x 704 road + 4 x 180 patch triangles (patches merged in), path mesh = 9 x 576; patch diagnostics kept separately (host module, rect, triangles)');
const layerAgain = buildPathsRoadLayer(L2, assets, (x, zM) => terrain(x, zM), []);
ok(['road', 'path'].every((r) => JSON.stringify(layerAgain.buffers[r].positions) === JSON.stringify(layer.buffers[r].positions)), 'two builds give identical vertices');
ok(geos.length === 2 && layer.meshes.every((m) => m.receiveShadow && !m.castShadow && m.userData.displayOnly && /^paths-road:(road|path)$/.test(m.userData.role)),
  'per-build geometries handed to dynamicGeometries; meshes receive shadow, never cast, carry paths-road roles');
for (const g of geos) g.dispose();
assets.dispose();

// Shared helpers for scene-level height checks (independent of geometry.js internals).
const decoded = (() => { const a = createPathsRoadAssets(); const out = Object.fromEntries(Object.entries(a.models).map(([key, m]) => [key, m.data])); return out; })();
const localYOf = (piece, i) => decoded[piece.model].position[i * 3 + 1];
// Height of the visible plain ground meshes at (x, zM): barycentric over their non-indexed triangles.
const plainFloorAt = (build, x, zM) => {
  for (const g of build.pickableGroundMeshes) {
    if (!g.visible) continue;
    const pos = g.geometry.getAttribute('position');
    for (let t = 0; t < pos.count; t += 3) {
      const v = [0, 1, 2].map((q) => [pos.getX(t + q), pos.getY(t + q), -pos.getZ(t + q)]);
      const det = (v[1][2] - v[2][2]) * (v[0][0] - v[2][0]) + (v[2][0] - v[1][0]) * (v[0][2] - v[2][2]);
      if (Math.abs(det) < 1e-12) continue;
      const l1 = ((v[1][2] - v[2][2]) * (x - v[2][0]) + (v[2][0] - v[1][0]) * (zM - v[2][2])) / det;
      const l2 = ((v[2][2] - v[0][2]) * (x - v[2][0]) + (v[0][0] - v[2][0]) * (zM - v[2][2])) / det;
      const l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      return l1 * v[0][1] + l2 * v[1][1] + l3 * v[2][1];
    }
  }
  return null;
};
// Height of a drawn relief skin at (x, zM), rebuilt from the skin mesh's own row-major grid (same (a, c, b) / (b, c, d) split).
const skinGridOf = (mesh) => {
  const pos = mesh.geometry.getAttribute('position');
  let nx = 1;
  while (nx < pos.count && pos.getZ(nx) === pos.getZ(0)) nx++;
  const nz = pos.count / nx;
  const xs = Array.from({ length: nx }, (_, i) => pos.getX(i)), zs = Array.from({ length: nz }, (_, j) => -pos.getZ(j * nx));
  return { pos, nx, xs, zs };
};
const skinAt = (g, x, zM) => {
  const { pos, nx, xs, zs } = g;
  if (x < xs[0] - 1e-9 || x > xs[xs.length - 1] + 1e-9 || zM < zs[0] - 1e-9 || zM > zs[zs.length - 1] + 1e-9) return null;
  let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++;
  let j = 0; while (j < zs.length - 2 && zM > zs[j + 1]) j++;
  const u = (x - xs[i]) / (xs[i + 1] - xs[i]), v = (zM - zs[j]) / (zs[j + 1] - zs[j]);
  const y = (ii, jj) => pos.getY(jj * nx + ii);
  return u + v <= 1 ? y(i, j) + u * (y(i + 1, j) - y(i, j)) + v * (y(i, j + 1) - y(i, j)) : y(i + 1, j + 1) + (1 - u) * (y(i, j + 1) - y(i + 1, j + 1)) + (1 - v) * (y(i + 1, j) - y(i + 1, j + 1));
};
// For every corridor vertex of the scene's paths-road meshes: base = vertex y - its GLB local height, compared with floorAt.
// Patch vertices are compared with their host piece's drawn mesh instead. Returns counts and worst deviations.
const checkSceneHeights = (build, floorAt) => {
  const meshes = sceneMeshes(build, 'paths-road:');
  let corridor = 0, patch = 0, worstCorridor = 0, worstPatchHost = 0, maxBase = -Infinity, misses = 0;
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index.array;
    const flat = pos.array;
    for (const piece of mesh.userData.pieces) {
      for (let i = 0; i < piece.vertexCount; i++) {
        const o = piece.vertexStart + i;
        const x = pos.getX(o), zM = -pos.getZ(o), base = pos.getY(o) - localYOf(piece, i);
        if (piece.kind === 'patch') {
          const hostMesh = meshes.find((m) => m.userData.role === 'paths-road:' + piece.corridor);
          const host = hostMesh.userData.pieces.find((q) => q.kind === piece.corridor && q.module === piece.hostModule);
          const s = pieceSurfaceAt(hostMesh.geometry.getAttribute('position').array, hostMesh.geometry.index.array, host, x, zM);
          if (s === null) { misses += 1; continue; }
          worstPatchHost = Math.max(worstPatchHost, Math.abs(base - s));
          patch += 1;
        } else {
          const f = floorAt(x, zM);
          if (f === null) { misses += 1; continue; }
          worstCorridor = Math.max(worstCorridor, Math.abs(base - f));
          maxBase = Math.max(maxBase, base);
          corridor += 1;
        }
      }
    }
    assert.ok(flat.length === pos.count * 3 && idx.length === mesh.geometry.index.count);
  }
  return { corridor, patch, worstCorridor, worstPatchHost, maxBase, misses, meshes };
};

// 8. buildStandScene integration (synthetic two-area frame, flat plain floor).
const frame = { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, [tree('A1', 10, 30)]), rectArea('B', 40, [tree('B1', 70, 30)])] };
const primitives = createSharedPrimitives();
const build = buildStandScene(frame, primitives);
const pr = build.ground.pathsRoad;
const prMeshes = sceneMeshes(build, 'paths-road:');
ok(pr && pr.available && pr.drawn && pr.displayOnly === true && pr.layoutEligible.road === 10 && pr.layoutEligible.path === 9 && pr.layoutEligible.patches === 4 &&
  pr.drawnOutput.modules.road === 10 && pr.drawnOutput.modules.path === 9 && pr.drawnOutput.patches === 4 && pr.corridorCount === 2 &&
  pr.drawnOutput.triangles.total === 10 * 704 + 9 * 576 + 4 * 180 && pr.drawnOutput.meshCount === prMeshes.length &&
  pr.sourceHashes.manifestSha256.startsWith('b0e10094') && pr.materials.length === 2 && pr.textures.length === 6 && pr.bendsPlaced === 0,
  'buildStandScene reports groundDiag.pathsRoad: layoutEligible and drawnOutput (modules, patches, triangles, meshes), hashes, materials, textures, displayOnly, no bends');
ok(prMeshes.length === 2 && prMeshes.map((m) => m.userData.role).sort().join() === 'paths-road:path,paths-road:road' &&
  prMeshes.find((m) => m.userData.role === 'paths-road:road').geometry.index.count / 3 === 10 * 704 + 4 * 180 &&
  prMeshes.find((m) => m.userData.role === 'paths-road:path').geometry.index.count / 3 === 9 * 576 &&
  prMeshes.every((m) => !build.pickableGroundMeshes.includes(m) && !build.pickableTreeMeshes.includes(m)),
  'exactly two corridor meshes (road material: 10 x 704 + 4 x 180; path material: 9 x 576), none in the pick lists');
const ray = new Raycaster(new Vector3(40, 100, -20), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(build.rootGroup.children, true);
ok(hits.length > 0 && hits.every((h) => !(h.object.userData.role || '').startsWith('paths-road:')) && hits.some((h) => h.object.userData.hitKind === 'ground'),
  'a raycast straight down onto the road hits the engine ground, never a paths-road mesh');
const buildGeos = prMeshes.map((m) => m.geometry);
const disposals = new Map(buildGeos.map((g) => [g, 0]));
buildGeos.forEach((g) => g.addEventListener('dispose', () => disposals.set(g, disposals.get(g) + 1)));
build.dispose();
ok(disposals.size === 2 && [...disposals.values()].every((c) => c === 1) && !primitives.pathsRoad.disposed, 'scene dispose releases each per-build paths-road geometry once and leaves the shared assets');

// 8b. F3: a plain, NON-PLANAR floor whose cell vertices carry their own elevations (1 m and up) while the cell centres read
// 0 m (so the fitted plane / sampler says 0 m). The corridor must follow the drawn floor triangles, not the sampler.
const nodeH = (x, z) => 1 + 0.01 * x + 0.005 * z + ((x === 20 || x === 60) && z === 20 ? 0.5 : 0);
const cellsOf = (x0) => {
  const out = [];
  for (const cx of [x0, x0 + 20]) for (const cz of [0, 20]) {
    out.push({ xM: cx + 10, zM: cz + 10, elevationM: 0,
      polygon: [[cx, cz], [cx + 20, cz], [cx + 20, cz + 20], [cx, cz + 20]].map(([x, z]) => ({ xm: x, zm: z, elevationM: nodeH(x, z) })) });
  }
  return out;
};
const bumpy = { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, [], { groundElevations: cellsOf(0) }), rectArea('B', 40, [], { groundElevations: cellsOf(40) })] };
const bb = buildStandScene(bumpy, primitives);
const bumpCheck = checkSceneHeights(bb, (x, zM) => plainFloorAt(bb, x, zM));
ok(bb.ground.pathsRoad.drawn && bb.ground.areas.every((a) => !a.relief) && bumpCheck.corridor === 10 * models.road.vertexCount + 9 * models.path.vertexCount &&
  bumpCheck.misses === 0 && bumpCheck.worstCorridor < TOL && bumpCheck.maxBase > 1.2,
  `non-planar plain floor (vertices 1..1.9 m, sampler 0 m): all ${bumpCheck.corridor} corridor vertices sit on the drawn floor triangle at their point ` +
  `(worst ${bumpCheck.worstCorridor.toExponential(1)} m, tolerance ${TOL} m; highest base ${bumpCheck.maxBase.toFixed(3)} m, not the 0 m sampler)`);
ok(bumpCheck.patch === 4 * models.patch.vertexCount && bumpCheck.worstPatchHost < TOL,
  `plain floor: ${bumpCheck.patch} patch vertices sit on their host piece's drawn mesh (worst ${bumpCheck.worstPatchHost.toExponential(1)} m) + patch local height`);
bb.dispose();

// 9. Sitka frame: relief skin + rack strip. The road replaces the strip spans it covers; the skin has holes under each run.
const sitkaTrees = (prefix, x0) => Array.from({ length: 12 }, (_, i) => tree(`${prefix}${i}`, x0 + 6 + (i % 4) * 8, 8 + Math.floor(i / 4) * 12));
const sitkaFrame = { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, sitkaTrees('a', 0)), rectArea('B', 40, sitkaTrees('b', 40))] };
const sb = buildStandScene(sitkaFrame, primitives);
const sp = sb.ground.pathsRoad;
ok(sb.ground.available && sb.ground.areas.every((a) => a.relief) && sb.ground.corridor.available && sp.drawn && sp.drawnOutput.modules.road === 10,
  'Sitka frame: relief skin on both racks, rack corridor available, road drawn over all 10 modules');
const clearStrip = sb.ground.corridor.modules.filter((m) => m.clear).length;
const stripMeshes = sceneMeshes(sb, 'rack-strip');
ok(clearStrip === 2 && sb.ground.rackStrip.eligibleModules === 2 && sb.ground.rackStrip.modules === 0 && stripMeshes.length === 0 && sb.ground.corridor.drawnModules === 0 &&
  sb.ground.corridor.eligibleModules === 2 && JSON.stringify(sb.ground.rackStrip.replacedSpans) === JSON.stringify([{ module: 0, z0M: 0, z1M: 20 }, { module: 1, z0M: 20, z1M: 40 }]),
  'the drawn road covers both strip modules end to end: replaced spans 0-20 and 20-40, 0 strip meshes; corridor.drawnModules (0) matches the scene, eligibleModules keeps 2');
let skinTris = 0, inHole = 0;
const skinMeshes = sceneMeshes(sb, 'ground-relief');
const roadHole = { cx: 40, cz: 20, t: { x: 0, z: 1 }, n: { x: 1, z: 0 }, halfAlong: 20 - PATHS_ROAD_SKIN_INSET_M, halfAcross: 2.8 - PATHS_ROAD_SKIN_INSET_M };
for (const m of skinMeshes) {
  const pos = m.geometry.getAttribute('position'), idx = m.geometry.index;
  for (let t = 0; t < idx.count; t += 3) {
    let x = 0, z = 0;
    for (let q = 0; q < 3; q++) { x += pos.getX(idx.getX(t + q)) / 3; z += -pos.getZ(idx.getX(t + q)) / 3; }
    skinTris += 1;
    if (pointInRect(roadHole, x, z)) inHole += 1;
  }
}
ok(skinTris > 0 && inHole === 0 && sb.ground.areas.every((a) => a.holeQuads > 0),
  `relief skin omitted under the drawn road (inset ${PATHS_ROAD_SKIN_INSET_M} m): 0 of ${skinTris} skin triangles inside the hole`);
const grids = skinMeshes.map(skinGridOf);
// At the shared edge both racks' skins cover the point; the vertex must match the skin of one of them.
let reliefWorst = 0, reliefChecked = 0;
for (const mesh of sceneMeshes(sb, 'paths-road:')) {
  const pos = mesh.geometry.getAttribute('position');
  for (const piece of mesh.userData.pieces.filter((p) => p.kind !== 'patch')) {
    for (let i = 0; i < piece.vertexCount; i++) {
      const o = piece.vertexStart + i;
      const x = pos.getX(o), zM = -pos.getZ(o), base = pos.getY(o) - localYOf(piece, i);
      const ys = grids.map((g) => skinAt(g, x, zM)).filter((y) => y !== null);
      assert.ok(ys.length > 0, 'corridor vertex over a relief skin grid');
      reliefWorst = Math.max(reliefWorst, Math.min(...ys.map((y) => Math.abs(base - y))));
      reliefChecked += 1;
    }
  }
}
const reliefPatch = checkSceneHeights(sb, () => 0);
ok(reliefChecked === 10 * models.road.vertexCount + 9 * models.path.vertexCount && reliefWorst < TOL,
  `relief skin: all ${reliefChecked} corridor vertices = drawn skin surface (rebuilt from the skin mesh grid) + GLB local height (worst ${reliefWorst.toExponential(1)} m)`);
ok(reliefPatch.patch === 4 * models.patch.vertexCount && reliefPatch.misses === 0 && reliefPatch.worstPatchHost < TOL,
  `relief skin: ${reliefPatch.patch} patch vertices sit on their host piece's conformed mesh within ${reliefPatch.worstPatchHost.toExponential(1)} m (tolerance ${TOL} m)`);
const sbRoad = sceneMeshes(sb, 'paths-road:road');
ok(sbRoad.length === 1 && sbRoad[0].geometry.index.count / 3 === 7040 + 4 * 180 && sbRoad[0].userData.includes.join() === 'road,patch',
  'one road-material mesh over the relief skin frame (7,040 road + 720 patch triangles)');
sb.dispose();

// 9b. F2 (a): no road at all, a walking path running along the strip. The path yields ('strip-overlap'); both strip modules stay.
const r1 = { areaId: 'R1', extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: P([[20, 0], [20, 40], [0, 40], [0, 0]]), groundElevations: [], planted: [],
  items: [tree('r1a', 4, 6), tree('r1b', 10, 14), tree('r1c', 6, 26), tree('r1d', 12, 34)] };
const r2 = { areaId: 'R2', extent: { minXM: 20, minZM: 0, sideM: 40 }, polygon: P([[20, 4], [40, 4], [40, 36], [20, 36]]), groundElevations: [], planted: [],
  items: [tree('r2a', 28, 8), tree('r2b', 34, 16), tree('r2c', 30, 26), tree('r2d', 36, 32)] };
const nr = buildStandScene({ areaId: 'R1', knownAreaIds: ['R1', 'R2'], visibleAreas: [r1, r2] }, primitives);
const nrp = nr.ground.pathsRoad;
const nrStrip = sceneMeshes(nr, 'rack-strip');
const nrPathSkips = nrp.path.modules.map((m) => m.skip);
ok(!nrp.road.available && nrp.path.areaId === 'R1' && nrp.path.edge.polygonEdgeIndex === 0 &&
  JSON.stringify(nrPathSkips) === JSON.stringify([null, 'strip-overlap', 'strip-overlap', 'strip-overlap', 'strip-overlap', 'strip-overlap', 'strip-overlap', 'strip-overlap', 'strip-overlap', null]),
  'no road (rack edges only partly shared); the path along R1\'s east edge skips its 8 modules over the strip as strip-overlap');
ok(nr.ground.rackStrip.eligibleModules === 2 && nr.ground.rackStrip.modules === 2 && nrStrip.length === 2 && nr.ground.corridor.drawnModules === 2 &&
  nr.ground.rackStrip.replacedSpans.length === 0 && nrp.drawnOutput.modules.path === 2 && nrp.drawnOutput.modules.road === 0,
  'both strip modules stay drawn (2 meshes, corridor.drawnModules 2, nothing replaced); the path draws only its 2 clear modules');
let pathInStrip = 0, pathVerts = 0;
for (const mesh of sceneMeshes(nr, 'paths-road:path')) {
  const pos = mesh.geometry.getAttribute('position');
  for (let o = 0; o < pos.count; o++) {
    pathVerts += 1;
    const x = pos.getX(o), zM = -pos.getZ(o);
    if (nr.ground.rackStrip.meshRects.some((r) => x > r.minX + 1e-3 && x < r.maxX - 1e-3 && zM > r.minZ + 1e-3 && zM < r.maxZ - 1e-3)) pathInStrip += 1;
  }
}
ok(pathVerts === 2 * models.path.vertexCount && pathInStrip === 0, `no path vertex (of ${pathVerts}) lies inside a drawn strip piece`);
nr.dispose();

// 9c. F2 (b): a partially blocked road. Only road module 4 (z 16..20) is blocked; the strip stays across that gap.
const pb = buildStandScene({ areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, sitkaTrees('a', 0)), rectArea('B', 40, [...sitkaTrees('b', 40), tree('gap', 42.7, 18)])] }, primitives);
const pbp = pb.ground.pathsRoad, pbs = pb.ground.rackStrip;
const pbStrip = sceneMeshes(pb, 'rack-strip');
ok(JSON.stringify(drawn(pbp.road)) === '[0,1,2,3,5,6,7,8,9]' && pbp.road.modules[4].skip === 'trunk' && pb.ground.corridor.modules.every((m) => m.clear),
  'trunk at (42.7, 18) blocks road module 4 only; both strip modules are trunk-clear');
ok(pbs.eligibleModules === 2 && JSON.stringify(pbs.replacedSpans) === JSON.stringify([{ module: 0, z0M: 0, z1M: 16 }, { module: 1, z0M: 20, z1M: 40 }]) &&
  JSON.stringify(pbs.uncoveredSpans) === JSON.stringify([{ module: 0, z0M: 16, z1M: 20 }]) &&
  JSON.stringify(pbs.plannedSpans) === JSON.stringify([{ label: '0.0', module: 0, z0M: 17.5, z1M: 20, lengthM: 2.5 }]) && pbs.trimmedToGridM === 1.5,
  'strip by span: road covers 0-16 and 20-40; the 16-20 gap keeps a strip span snapped inward to the 2.5 m grid (17.5-20, 1.5 m trimmed)');
ok(pbs.modules === 1 && pbStrip.length === 1 && pb.ground.corridor.drawnModules === 1 && pbs.meshRects.length === 1 &&
  pbs.meshRects[0].minZ >= 17.5 - 1e-3 && pbs.meshRects[0].maxZ <= 20 + 1e-3 && pbs.meshRects[0].maxZ - pbs.meshRects[0].minZ > 2.4 && pbStrip[0].name === 'rack-strip:0.0',
  `the gap piece is drawn (1 strip mesh, z ${pbs.meshRects[0].minZ.toFixed(2)}..${pbs.meshRects[0].maxZ.toFixed(2)} m) and lies wholly in the blocked road module's gap, never under drawn road`);
const spans = stripSpansAfterRoad({ available: true, centreXM: 40, widthM: 4, modules: [{ index: 0, z0M: 0, z1M: 20, lengthM: 20, clear: true }] },
  [{ cx: 40, cz: 6, t: { x: 0, z: 1 }, n: { x: 1, z: 0 }, halfAlong: 2, halfAcross: 2.8 }], 2.5);
ok(JSON.stringify(spans.spans.map((s) => [s.z0M, s.z1M])) === '[[0,2.5],[10,20]]' && spans.trimmedM === 3.5 &&
  JSON.stringify(spans.replaced) === JSON.stringify([{ module: 0, z0M: 4, z1M: 8 }]),
  'a 20 m strip module partly covered (road 4-8) keeps its uncovered parts: spans 0-2.5 and 10-20 m on the 2.5 m grid (3.5 m trimmed: 1.5 + 2.0)');
pb.dispose();

// 10. Diagnostics truth (F4): pending, failed, ready-empty and fully blocked layers report no drawn output, and no mesh exists.
class PendingImage { constructor() { this.onload = null; this.onerror = null; } set src(v) { this._src = v; } get src() { return this._src; } decode() { return Promise.resolve(); } }
class FailingImage { constructor() { this.onload = null; this.onerror = null; } set src(v) { this._src = v; queueMicrotask(() => this.onerror && this.onerror()); } get src() { return this._src; } }
const withImage = async (ImageClass, tag) => {
  globalThis.document = {};
  globalThis.Image = ImageClass;
  const mod = await import('../../src/Ui/multi/map/view25d/paths-road.js?' + tag); // own page-level image cache
  const a = mod.createPathsRoadAssets();
  delete globalThis.document;
  delete globalThis.Image;
  return a;
};
const noDrawn = (p) => p.drawn === false && p.drawnOutput.meshCount === 0 && p.drawnOutput.meshes.length === 0 && p.drawnOutput.modules.road === 0 &&
  p.drawnOutput.modules.path === 0 && p.drawnOutput.patches === 0 && p.drawnOutput.triangles.total === 0;
const pending = await withImage(PendingImage, 'pending');
const pendingBuild = buildStandScene(sitkaFrame, Object.create(primitives, { pathsRoad: { value: pending } }));
const pp = pendingBuild.ground.pathsRoad;
ok(pending.state === 'pending' && pp.state === 'pending' && noDrawn(pp) && sceneMeshes(pendingBuild, 'paths-road:').length === 0 && pp.layoutEligible.road === 10 &&
  pendingBuild.ground.rackStrip.modules === 2 && sceneMeshes(pendingBuild, 'rack-strip').length === 2 && pendingBuild.ground.corridor.drawnModules === 2,
  'pending textures: drawn false, zero drawn modules / patches / meshes / triangles, no paths-road mesh in the scene; layoutEligible still 10 road; both strip modules drawn as the fallback');
pendingBuild.dispose();
const failed = await withImage(FailingImage, 'failed');
await failed.whenReady;
const failedBuild = buildStandScene(frame, Object.create(primitives, { pathsRoad: { value: failed } }));
const fp = failedBuild.ground.pathsRoad;
ok(failed.state === 'failed' && fp.state === 'failed' && /failed to decode/.test(fp.error || '') && noDrawn(fp) && sceneMeshes(failedBuild, 'paths-road:').length === 0 &&
  fp.layoutEligible.road === 10,
  `failed textures ("${fp.error}"): drawn false, zero drawn output, no paths-road mesh`);
failedBuild.dispose();
const tiny = { areaId: 'T', extent: { minXM: 0, minZM: 0, sideM: 2 }, polygon: P([[0, 0], [2, 0], [2, 2], [0, 2]]), groundElevations: [], items: [], planted: [] };
const emptyBuild = buildStandScene({ areaId: 'T', knownAreaIds: ['T'], visibleAreas: [tiny] }, primitives);
const ep = emptyBuild.ground.pathsRoad;
ok(ep.state === 'ready' && noDrawn(ep) && sceneMeshes(emptyBuild, 'paths-road:').length === 0 && ep.layoutEligible.road === 0 && ep.layoutEligible.path === 0,
  'ready but nothing eligible (2 m square area): drawn false, zero drawn output, no paths-road mesh');
emptyBuild.dispose();
const blockedBuild = buildStandScene({ areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, dense), rectArea('B', 40)] }, primitives);
const bp = blockedBuild.ground.pathsRoad;
ok(bp.state === 'ready' && noDrawn(bp) && sceneMeshes(blockedBuild, 'paths-road:').length === 0 && bp.layoutEligible.road === 0 && bp.layoutEligible.path === 0 &&
  bp.skipReasons['road:trunk'] === 10 && bp.rejectedCandidateSkipReasons['path:trunk'] > 0 && bp.path.candidates.length === 3 && bp.path.candidates.every((c) => !c.chosen) && bp.rejectedCandidateSkipReasons['path:trunk'] === 30,
  `fully blocked (dense trunks): drawn false, no mesh; skip causes kept (road:trunk 10, rejected path candidates ${JSON.stringify(bp.rejectedCandidateSkipReasons)})`);
blockedBuild.dispose();

// 11. A decode failure leaves an 'unavailable' stub: the scene still builds and trees are unaffected.
const realAtob = globalThis.atob;
globalThis.atob = () => { throw new Error('simulated decode failure'); };
// decodePathsRoadPayload is cached after its first success in this process, so exercise the stub path through a fresh import.
const fresh = await import('../../src/Ui/multi/map/view25d/paths-road.js?decode-failure');
const stub = fresh.createPathsRoadAssets();
globalThis.atob = realAtob;
ok(!stub.available && stub.state === 'unavailable' && /simulated decode failure/.test(stub.error) && stub.diagnostics().displayOnly === true,
  `decode failure -> unavailable stub ("${stub.error}")`);
const realPr = primitives.pathsRoad;
const stubPrimitives = Object.create(primitives, { pathsRoad: { value: stub } });
const fb = buildStandScene(frame, stubPrimitives);
ok(sceneMeshes(fb, 'paths-road:').length === 0 && fb.ground.pathsRoad.available === false && fb.ground.pathsRoad.state === 'unavailable' && noDrawn(fb.ground.pathsRoad) &&
  fb.counts.living === 2,
  'with the stub the layer is absent, diagnostics report it (zero drawn output), and the trees are unaffected');
fb.dispose();

// 12. Mount dispose releases the shared paths-road assets once.
const count = new Map();
Object.values(realPr.models).forEach((m) => { count.set(m.geometry, 0); m.geometry.addEventListener('dispose', () => count.set(m.geometry, count.get(m.geometry) + 1)); });
primitives.dispose();
primitives.dispose();
ok(realPr.disposed && count.size === 5 && [...count.values()].every((c) => c === 1), 'mount dispose (twice) releases the five shared paths-road geometries exactly once');
ok(PATHS_ROAD_DIMENSIONS.road.widthM === 5.6 && PATHS_ROAD_DIMENSIONS.path.widthM === 3.6, 'road 5.6 m, path 3.6 m corridors');

console.log(`PATHS-ROAD-LAYOUT PASS: ${passed} assertions`);
