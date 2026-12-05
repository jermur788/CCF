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
// - rack strip (F2, repair 4): replaced only by the exact rectangle a drawn road module covers (axis-aligned rectangle
//   difference: parallel gap, transverse partial-width crossing, full coverage); each piece is built with exact boundaries by
//   rackPieceGeometryData, which reproduces rackModuleGeometryData on a whole module; a path never removes strip;
// - union containment (F1, repair 4): a near-seam gap (5 mm) is never treated as internal; an exact seam split by a T-junction is;
// - split-seam pair selection (F-R3-2, repair 5): contiguous collinear faces are one logical segment, so a split seam draws all
//   ten road modules end to end; partial overlap, a 2 cm kink and a back-tracking seam still give no pair;
// - seams (F-R3-1, repair 5): strip / skin and strip / strip boundary profiles compared over every shared plan interval at the
//   breakpoints of both sides (indexed boundary edges), on the reviewer's transverse and blocked-road scenes and on whole-module,
//   unequal-rack, full-width, corner and sloped / 3 cm plane-step scenes; the skin's re-triangulated cells and the strip's
//   seam fans checked as units; repair 6: reversed rack IDs (west / east from geometry), a third rack's skin at the strip end,
//   and stem contact / scatter on the FINAL meshes (index-edge raycasts after the seam step) beside a snapped corner;
//   repair 7: stem support vertices (the round-5 guard-boundary table: final-mesh contact at every stem centre, both seam
//   directions, 336 triangles, raw pin-conflict counts) and the trunk-rim diagnostic as standalone diagnostic timing coverage;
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
  coalescedEdgesOf,
  segmentEntersRectInterior,
  stripPieceRect,
  stripPiecesAfterRoad,
  trunkTouchesRect,
} from '../../src/Ui/multi/map/view25d/paths-road.js';
import { addStemSupportVertices, buildReliefSkin, buildStandScene, circleTouchesRectXZ, createSharedPrimitives, decodeGroundPayload, rackModuleGeometryData, rackPieceGeometryData, reliefSkinSurfaceAt, sceneZFromWorldZ } from '../../src/Ui/multi/map/view25d/geometry.js';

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
const seamEdges = unionRegion.boundary.filter((e) => e.seamCover.length > 0);
ok(unionRegion.boundary.length === 8 && seamEdges.length === 2 && seamEdges.every((e) => e.seamCover.length === 1 && e.seamCover[0][0] === 0 && e.seamCover[0][1] === 1) &&
  rectInsideRegion(L1.road.modules[3].rect, unionRegion),
  'the pair region keeps all 8 edges as blockers; only the exactly shared x = 40 edge (both faces) is a full internal seam, so the road straddling it is inside');
// F1 (repair 4): racks 5 mm apart. The 1 cm tolerance still chooses the pair and its edge, but the two gap faces are not
// coincident, so neither is a seam and every road module (each containing the uncovered band) is outside the union.
const gapB = { areaId: 'G', extent: { minXM: 40.005, minZM: 0, sideM: 40 }, polygon: P([[40.005, 0], [80, 0], [80, 40], [40.005, 40]]), items: [] };
const gapLay = derivePathsRoadLayout([rectArea('A', 0), gapB]);
const gapProbe = gapLay.road.modules.find((m) => pointInRect(m.rect, 40.0025, 10));
ok(JSON.stringify(gapLay.road.areaIds) === '["A","G"]' && gapLay.road.modules.length === 10 && gapLay.road.eligibleModules === 0 &&
  gapLay.road.modules.every((m) => m.skip === 'outside-area') && !gapLay.road.available && /blocked/.test(gapLay.road.reason) &&
  gapProbe && !pip(40.0025, 10, rectArea('A', 0).polygon) && !pip(40.0025, 10, gapB.polygon) &&
  regionOfPolygons([rectArea('A', 0).polygon, gapB.polygon]).boundary.every((e) => e.seamCover.length === 0),
  'separated racks (A x 0..40, B x 40.005..80): pair chosen within 1 cm, but 0 of 10 road modules are clear (all outside-area); (40.0025, 10) lies in a module and in neither polygon');
// An exact seam split by an extra vertex on one side (T-junction) is still internal: the two collinear edges cover it.
const tjB = { areaId: 'T', extent: { minXM: 40, minZM: 0, sideM: 40 }, polygon: P([[40, 0], [80, 0], [80, 40], [40, 40], [40, 17]]), items: [] };
const tjRegion = regionOfPolygons([rectArea('A', 0).polygon, tjB.polygon]);
const tjSeams = tjRegion.boundary.filter((e) => e.seamCover.length > 0);
ok(tjSeams.length === 3 && L1.road.modules.every((m) => rectInsideRegion(m.rect, tjRegion)) &&
  !L1.road.modules.some((m) => rectInsideRegion(m.rect, regionOfPolygons([rectArea('A', 0).polygon, gapB.polygon]))),
  'containment with a T-junction vertex at (40, 17) on B: A\'s 40 m edge is covered by B\'s two collinear edges, so all 10 road footprints are inside; the 5 mm-gap union holds none');
// F-R3-2 (repair 5): pair SELECTION coalesces contiguous collinear faces into logical segments (1 cm tolerance, any winding),
// so the split seam reaches the normal entry point: derivePathsRoadLayout picks the pair and all ten modules are clear.
const tjRotB = { ...tjB, polygon: P([[40, 17], [40, 0], [80, 0], [80, 40], [40, 40]]) }; // split vertex first: the run wraps
const tjMulti = [{ ...rectArea('A', 0), polygon: P([[0, 0], [40, 0], [40, 25], [40, 40], [0, 40]]) }, { ...tjB, polygon: P([[40, 0], [80, 0], [80, 40], [40, 40], [40, 31], [40, 17], [40, 3]]) }];
const splitCases = { 'T-junction at (40, 17)': [rectArea('A', 0), tjB], 'split vertex listed first': [rectArea('A', 0), tjRotB],
  'both sides split differently': tjMulti, 'reversed winding': [rectArea('A', 0), { ...tjB, polygon: tjB.polygon.slice().reverse() }] };
const splitRects = (lay) => JSON.stringify(lay.road.modules.filter((m) => m.clear).map((m) => [m.rect.cx, m.rect.cz, m.rect.halfAlong, m.rect.halfAcross].map((v) => Number(v.toFixed(6)))));
const splitOut = Object.entries(splitCases).map(([name, areasIn]) => {
  const lay = derivePathsRoadLayout(areasIn);
  return { name, ok: lay.road.available && lay.road.eligibleModules === 10 && lay.road.modules.length === 10 && splitRects(lay) === splitRects(L1) &&
    JSON.stringify([lay.road.edge.start, lay.road.edge.end, lay.road.edge.lengthM]) === JSON.stringify([{ xM: 40, zM: 0 }, { xM: 40, zM: 40 }, 40]) &&
    JSON.stringify(lay.path.edge) === JSON.stringify(L1.path.edge) && lay.path.candidates.every((c) => c.lengthM !== 40 || c.polygonEdgeIndex !== 1) };
});
ok(splitOut.every((c) => c.ok) && JSON.stringify(coalescedEdgesOf(tjRotB.polygon).map((e) => [e.index, e.edges])) === '[[1,[1]],[2,[2]],[3,[3]],[4,[4,0]]]',
  `split shared seam, end to end through derivePathsRoadLayout (${splitOut.map((c) => c.name).join('; ')}): the pair is chosen on the 40 m seam and all 10 road modules are clear with the unsplit footprints; the path keeps A's own outer edge (the split seam is not "outer")`);
const partialB = { areaId: 'PB', extent: { minXM: 40, minZM: 10, sideM: 40 }, polygon: P([[40, 10], [80, 10], [80, 50], [40, 50]]), items: [] };
const partialLay = derivePathsRoadLayout([rectArea('A', 0), partialB]);
const nearSplit = derivePathsRoadLayout([rectArea('A', 0), { ...tjB, polygon: P([[40, 0], [80, 0], [80, 40], [40, 40], [40.02, 17]]) }]);
const backtrack = derivePathsRoadLayout([rectArea('A', 0), { ...tjB, polygon: P([[40, 0], [80, 0], [80, 40], [40, 40], [40, 10], [40, 25]]) }]);
const noPair = (lay) => !lay.road.available && lay.road.areaIds === null && lay.road.reason === 'no two displayed areas share a boundary edge';
ok(noPair(partialLay) && noPair(nearSplit) && noPair(backtrack) && JSON.stringify(coalescedEdgesOf(P([[40, 0], [80, 0], [80, 40], [40, 40], [40, 10], [40, 25]])).map((e) => e.edges)) === '[[0],[1],[2],[3],[4],[5]]',
  'not selected as a pair: only partial collinear overlap (B x 40..80, z 10..50); a 2 cm kink in B\'s seam (beyond the 1 cm tolerance); a seam that runs back on itself (40 -> 10 -> 25 -> 0) is not coalesced');
// An overlapping neighbour whose collinear edge has its interior on the SAME side is not a seam.
const sameSide = regionOfPolygons([P([[0, 0], [40, 0], [40, 40], [0, 40]]), P([[30, 0], [40, 0], [40, 40], [30, 40]])]);
ok(sameSide.boundary.every((e) => e.seamCover.length === 0), 'collinear edges with both interiors on the same side (overlap) are never seams');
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
// Height of a drawn relief skin at (x, zM), from the skin mesh's own indexed triangles (barycentric; the row-major grid only
// buckets them), so cells the skin re-triangulated beside the rack strip (repair 5) are read as drawn; under a skin hole,
// the grid's regular split (the surface production conforms to there).
const skinGridOf = (mesh) => {
  const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index;
  let nx = 1;
  while (nx < pos.count && pos.getZ(nx) === pos.getZ(0)) nx++;
  const nz = (mesh.userData.gridVertices || pos.count) / nx; // repair 7: stem support vertices follow the nx * nz grid
  assert.ok(Number.isInteger(nz));
  const xs = Array.from({ length: nx }, (_, i) => pos.getX(i)), zs = Array.from({ length: nz }, (_, j) => -pos.getZ(j * nx));
  const cellOf = (axisV, v) => { let k = 0; while (k < axisV.length - 2 && v > axisV[k + 1]) k++; return k; };
  const buckets = new Map();
  for (let t = 0; t < idx.count; t += 3) {
    const v = [0, 1, 2].map((q) => idx.getX(t + q));
    const X = v.map((i) => pos.getX(i)), Z = v.map((i) => -pos.getZ(i));
    const [i0, i1] = [cellOf(xs, Math.min(...X) + 1e-9), cellOf(xs, Math.max(...X) - 1e-9)], [j0, j1] = [cellOf(zs, Math.min(...Z) + 1e-9), cellOf(zs, Math.max(...Z) - 1e-9)];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const key = j * nx + i; if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(v); }
  }
  return { pos, nx, xs, zs, cellOf, buckets };
};
const skinAt = (g, x, zM) => {
  const { pos, nx, xs, zs, cellOf, buckets } = g;
  if (x < xs[0] - 1e-9 || x > xs[xs.length - 1] + 1e-9 || zM < zs[0] - 1e-9 || zM > zs[zs.length - 1] + 1e-9) return null;
  let best = null, bestW = -Infinity;
  for (const v of buckets.get(cellOf(zs, zM) * nx + cellOf(xs, x)) || []) {
    const P3 = v.map((i) => [pos.getX(i), -pos.getZ(i), pos.getY(i)]);
    const det = (P3[1][1] - P3[2][1]) * (P3[0][0] - P3[2][0]) + (P3[2][0] - P3[1][0]) * (P3[0][1] - P3[2][1]);
    if (Math.abs(det) < 1e-14) continue;
    const l1 = ((P3[1][1] - P3[2][1]) * (x - P3[2][0]) + (P3[2][0] - P3[1][0]) * (zM - P3[2][1])) / det;
    const l2 = ((P3[2][1] - P3[0][1]) * (x - P3[2][0]) + (P3[0][0] - P3[2][0]) * (zM - P3[2][1])) / det;
    const w = Math.min(l1, l2, 1 - l1 - l2);
    if (w > bestW) { bestW = w; best = l1 * P3[0][2] + l2 * P3[1][2] + (1 - l1 - l2) * P3[2][2]; }
  }
  if (bestW >= -1e-6) return best;
  // Under a hole (no drawn triangle) the conformed surface is the grid's own (a, c, b) / (b, c, d) split, as in production.
  const i = cellOf(xs, x), j = cellOf(zs, zM);
  const u = (x - xs[i]) / (xs[i + 1] - xs[i]), w = (zM - zs[j]) / (zs[j + 1] - zs[j]);
  const y = (ii, jj) => pos.getY(jj * nx + ii);
  return u + w <= 1 ? y(i, j) + u * (y(i + 1, j) - y(i, j)) + w * (y(i, j + 1) - y(i, j)) : y(i + 1, j + 1) + (1 - u) * (y(i, j + 1) - y(i + 1, j + 1)) + (1 - w) * (y(i + 1, j) - y(i + 1, j + 1));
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

// 9. Sitka frame: relief skin + rack strip. The road replaces the exact strip area it covers; the skin has holes under each run.
const sitkaTrees = (prefix, x0) => Array.from({ length: 12 }, (_, i) => tree(`${prefix}${i}`, x0 + 6 + (i % 4) * 8, 8 + Math.floor(i / 4) * 12));
const sitkaFrame = { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, sitkaTrees('a', 0)), rectArea('B', 40, sitkaTrees('b', 40))] };
const sb = buildStandScene(sitkaFrame, primitives);
const sp = sb.ground.pathsRoad;
ok(sb.ground.available && sb.ground.areas.every((a) => a.relief) && sb.ground.corridor.available && sp.drawn && sp.drawnOutput.modules.road === 10,
  'Sitka frame: relief skin on both racks, rack corridor available, road drawn over all 10 modules');
const clearStrip = sb.ground.corridor.modules.filter((m) => m.clear).length;
const stripMeshes = sceneMeshes(sb, 'rack-strip');
const sbs = sb.ground.rackStrip;
ok(clearStrip === 2 && sbs.eligibleModules === 2 && sbs.modules === 0 && stripMeshes.length === 0 && sb.ground.corridor.drawnModules === 0 && sb.ground.corridor.drawnPieces === 0 &&
  sb.ground.corridor.eligibleModules === 2 && sbs.plannedPieces.length === 0 && sbs.replacedRects.length === 10 &&
  sbs.replacedRects.every((r) => r.x0M === 38 && r.x1M === 42 && r.z1M - r.z0M === 4 && r.approximation === 'exact') &&
  sbs.eligibleAreaM2 === 160 && sbs.replacedAreaM2 === 160 && sbs.keptAreaM2 === 0 && sb.ground.pathsRoad.strip.replacedAreaM2 === 160,
  'full coverage: the drawn road covers both strip modules (10 exact 4 x 4 m rectangles, 160 of 160 m2 replaced); 0 pieces, 0 strip meshes; corridor.drawnModules (0) matches the scene, eligibleModules keeps 2');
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
  `relief skin: all ${reliefChecked} corridor vertices = drawn skin surface (the skin mesh's own triangles) + GLB local height (worst ${reliefWorst.toExponential(1)} m)`);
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
  nr.ground.rackStrip.replacedRects.length === 0 && nr.ground.rackStrip.replacedAreaM2 === 0 && nrp.drawnOutput.modules.path === 2 && nrp.drawnOutput.modules.road === 0,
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
ok(pbs.eligibleModules === 2 && pbs.replacedRects.length === 9 && pbs.replacedAreaM2 === 144 && pbs.keptAreaM2 === 16 &&
  JSON.stringify(pbs.plannedPieces) === JSON.stringify([{ label: '0.0', module: 0, x0M: 38, x1M: 42, z0M: 16, z1M: 20, areaM2: 16 }]),
  'exact strip pieces: road covers 0-16 and 20-40 (9 rectangles, 144 m2); the whole 16-20 gap stays as one 4 x 4 m piece (16 m2), nothing trimmed');
ok(pbs.modules === 1 && pbStrip.length === 1 && pb.ground.corridor.drawnModules === 1 && pbs.meshRects.length === 1 && pbs.drawnPieces.join() === '0.0' &&
  Math.abs(pbs.meshRects[0].minZ - 16) < 1e-4 && Math.abs(pbs.meshRects[0].maxZ - 20) < 1e-4 && Math.abs(pbs.meshRects[0].minX - 38) < 1e-4 && Math.abs(pbs.meshRects[0].maxX - 42) < 1e-4 && pbStrip[0].name === 'rack-strip:0.0',
  `the gap piece is drawn (1 strip mesh, x ${pbs.meshRects[0].minX.toFixed(3)}..${pbs.meshRects[0].maxX.toFixed(3)}, z ${pbs.meshRects[0].minZ.toFixed(3)}..${pbs.meshRects[0].maxZ.toFixed(3)} m): exactly the blocked road module's gap`);
pb.dispose();

// 9d. F2 (repair 4): exact rectangle subtraction and the arbitrary-piece strip builder.
const sRect = (cx, cz, halfAlong, t = { x: 0, z: 1 }, halfAcross = 2.8) => ({ cx, cz, t, n: { x: t.z, z: -t.x }, halfAlong, halfAcross });
const oneModule = { available: true, centreXM: 20, widthM: 4, modules: [{ index: 0, z0M: 0, z1M: 20, lengthM: 20, clear: true }] };
const pieceBox = (p) => [p.x0M, p.x1M, p.z0M, p.z1M];
const parGap = stripPiecesAfterRoad(oneModule, [sRect(20, 10, 2)]);
ok(JSON.stringify(parGap.pieces.map(pieceBox)) === '[[18,22,0,8],[18,22,12,20]]' && JSON.stringify(parGap.pieces.map((p) => p.label)) === '["0.0","0.1"]' &&
  parGap.replacedAreaM2 === 16 && parGap.keptAreaM2 === 64 && parGap.eligibleAreaM2 === 80 && parGap.droppedSliverAreaM2 === 0,
  'parallel road 8-12 over a 20 m strip module: pieces 0-8 and 12-20 exactly (64 + 16 = 80 m2), no 1 m grid loss');
const nineDrawn = stripPiecesAfterRoad(oneModule, [2, 6, 14, 18].map((cz) => sRect(20, cz, 2)));
ok(JSON.stringify(nineDrawn.pieces.map(pieceBox)) === '[[18,22,8,12]]' && nineDrawn.keptAreaM2 === 16,
  'road drawn everywhere except 8-12: the whole 4 m gap stays as one piece (review: previously trimmed to nothing)');
const transverse = stripPiecesAfterRoad(oneModule, [sRect(18, 18, 2, { x: 1, z: 0 })]); // E-W road x 16..20, z 15.2..20.8
ok(JSON.stringify(transverse.pieces.map(pieceBox)) === '[[18,22,0,15.2],[20,22,15.2,20]]' && JSON.stringify(transverse.replaced.map(pieceBox)) === '[[18,20,15.2,20]]' &&
  transverse.replacedAreaM2 === 9.6 && transverse.keptAreaM2 === 70.4 && transverse.replaced[0].approximation === 'exact',
  'transverse partial-width crossing: only the covered 2 x 4.8 m rectangle is removed; the east half beside the road stays (70.4 + 9.6 = 80 m2)');
const centreCross = stripPiecesAfterRoad(oneModule, [sRect(20, 10, 1, { x: 1, z: 0 }, 1)]); // 2 x 2 m block in the middle
ok(centreCross.pieces.length === 4 && centreCross.keptAreaM2 === 76 && JSON.stringify(centreCross.pieces.map(pieceBox)) === '[[18,22,0,9],[18,19,9,11],[21,22,9,11],[18,22,11,20]]',
  'a cut inside the strip leaves the four surrounding pieces (rectangle difference)');
const noRoad = stripPiecesAfterRoad({ ...oneModule, modules: [...oneModule.modules, { index: 1, z0M: 20, z1M: 40, lengthM: 20, clear: true }] }, []);
ok(JSON.stringify(noRoad.pieces.map((p) => [p.label, p.part, ...pieceBox(p)])) === '[["0",null,18,22,0,20],["1",null,18,22,20,40]]' && noRoad.replaced.length === 0,
  'no drawn road (fully blocked fallback): whole modules, labels "0" and "1"');
const oblique = stripPiecesAfterRoad(oneModule, [sRect(20, 10, 2, { x: Math.SQRT1_2, z: Math.SQRT1_2 })]);
ok(oblique.approximatedCuts === 1 && oblique.replaced[0].approximation === 'aabb' && oblique.pieces.every((p) => !rectsOverlapAxis(stripPieceRect(p), sRect(20, 10, 2, { x: Math.SQRT1_2, z: Math.SQRT1_2 }))),
  'an oblique road rect is removed by its bounds (flagged aabb): no kept piece overlaps it');
function rectsOverlapAxis(a, b) {
  const ca = rectCorners(a), cb = rectCorners(b);
  for (const axis of [a.t, a.n, b.t, b.n]) {
    const pa = ca.map((c) => c.xM * axis.x + c.zM * axis.z), pb = cb.map((c) => c.xM * axis.x + c.zM * axis.z);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
  }
  return true;
}

// Piece builder: a whole module reproduces rackModuleGeometryData (positions, UVs, heights, the 336-triangle topology).
const rack = decodeGroundPayload().rack;
const edgeH = (x, zM) => 3 + 0.02 * x + 0.01 * zM + 0.03 * Math.sin(zM * 1.7);
const intH = (x, zM, xl, zg) => 2.9 + 0.02 * x + 0.01 * zM - 0.05 * Math.cos(xl * 2.1) + 0.01 * zg;
const vKey = (xl, zg) => xl.toFixed(4) + '|' + zg.toFixed(4);
const geomByKey = (pos, uvs, local, index) => {
  const verts = new Map();
  for (const i of new Set(index)) verts.set(vKey(local[i * 2], local[i * 2 + 1]), { x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2], u: uvs[i * 2], v: uvs[i * 2 + 1] });
  const tris = new Set();
  for (let t = 0; t < index.length; t += 3) {
    const k = [0, 1, 2].map((q) => vKey(local[index[t + q] * 2], local[index[t + q] * 2 + 1]));
    const r = k.indexOf([...k].sort()[0]);
    tris.add([k[r], k[(r + 1) % 3], k[(r + 2) % 3]].join(' '));
  }
  return { verts, tris };
};
let equivWorst = 0, equivUvWorst = 0, equivCases = 0;
for (const mod of [{ index: 0, z0M: 0, z1M: 20, lengthM: 20 }, { index: 1, z0M: 20, z1M: 40, lengthM: 20 }, { index: 9, z0M: 40, z1M: 47.5, lengthM: 7.5 }]) {
  const old = rackModuleGeometryData(rack, 20, mod, edgeH, intH);
  const neu = rackPieceGeometryData(rack, 20, mod, { x0M: 18, x1M: 22, z0M: mod.z0M, z1M: mod.z1M }, edgeH, intH);
  const A = geomByKey(old.positions, rack.uv, old.local, old.index), B = geomByKey(neu.positions, neu.uv, neu.local, neu.index);
  assert.equal(B.verts.size, A.verts.size, 'same vertex set size');
  for (const [k, va] of A.verts) {
    const vb = B.verts.get(k);
    assert.ok(vb, 'vertex ' + k + ' present');
    equivWorst = Math.max(equivWorst, Math.abs(va.x - vb.x), Math.abs(va.y - vb.y), Math.abs(va.z - vb.z));
    equivUvWorst = Math.max(equivUvWorst, Math.abs(va.u - vb.u), Math.abs(va.v - vb.v));
  }
  assert.ok(A.tris.size === B.tris.size && [...A.tris].every((t) => B.tris.has(t)), 'identical triangle set (same diagonals and winding)');
  assert.equal(neu.triangles, old.triangles);
  if (mod.lengthM === 20) assert.equal(neu.triangles, 336);
  equivCases += 1;
}
ok(equivCases === 3 && equivWorst <= 1e-6 && equivUvWorst <= 1e-6,
  `whole-module pieces (two 20 m, one 7.5 m) reproduce rackModuleGeometryData: same vertices (worst position/height ${equivWorst.toExponential(1)} m, UV ${equivUvWorst.toExponential(1)}), identical triangle sets, 336 triangles per 20 m`);

// Cut pieces: exact boundaries, area fully tiled, consistent winding, rows no denser than the module grid.
const pieceChecks = [];
for (const [mod, piece] of [[{ index: 0, z0M: 0, z1M: 20, lengthM: 20 }, { x0M: 18, x1M: 22, z0M: 8, z1M: 12 }],
  [{ index: 1, z0M: 20, z1M: 40, lengthM: 20 }, { x0M: 20, x1M: 22, z0M: 37.2, z1M: 40 }],
  [{ index: 0, z0M: 0, z1M: 20, lengthM: 20 }, { x0M: 18, x1M: 22, z0M: 0, z1M: 15.2 }],
  [{ index: 0, z0M: 0, z1M: 20, lengthM: 20 }, { x0M: 19.3, x1M: 21.1, z0M: 3.3, z1M: 4.1 }]]) {
  const d = rackPieceGeometryData(rack, 20, mod, piece, edgeH, intH);
  let areaSum = 0, signs = new Set(), minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let t = 0; t < d.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => d.index[t + q]);
    const P2 = (i) => [d.positions[i * 3], -d.positions[i * 3 + 2]];
    const [pa, pb, pc] = [P2(a), P2(b), P2(c)];
    const cross = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pc[0] - pa[0]) * (pb[1] - pa[1]);
    areaSum += Math.abs(cross) / 2;
    signs.add(Math.sign(cross));
    for (const p of [pa, pb, pc]) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  }
  // No added rows: every vertex row is a piece boundary or on its own column's module grid (long edges 0.5 m, others 1.25 m).
  const zgHi = rack.lengthM / 2 - (piece.z0M - mod.z0M), zgLo = rack.lengthM / 2 - (piece.z1M - mod.z0M);
  let offGrid = 0;
  for (let i = 0; i < d.vertexCount; i++) {
    const xl = d.local[i * 2], zg = d.local[i * 2 + 1];
    const step = Math.abs(Math.abs(xl) - rack.widthM / 2) < 1e-6 ? rack.edgeVertexSpacingM : rack.interiorRowSpacingM;
    const k = (zg + rack.lengthM / 2) / step;
    if (Math.abs(zg - zgHi) > 1e-5 && Math.abs(zg - zgLo) > 1e-5 && Math.abs(k - Math.round(k)) > 1e-4) offGrid += 1;
  }
  const want = (piece.x1M - piece.x0M) * (piece.z1M - piece.z0M);
  pieceChecks.push({ piece, ok: Math.abs(areaSum - want) < 1e-4 && signs.size === 1 && !signs.has(0) && Math.abs(minX - piece.x0M) < 1e-5 && Math.abs(maxX - piece.x1M) < 1e-5 &&
    Math.abs(minZ - piece.z0M) < 1e-5 && Math.abs(maxZ - piece.z1M) < 1e-5 && offGrid === 0, tris: d.triangles });
}
ok(pieceChecks.every((c) => c.ok),
  `cut pieces (4 m gap, transverse 2 x 2.8 m, 0..15.2 m, interior 1.8 x 0.8 m): mesh bounds equal the piece within 1e-5 m, triangles tile its area exactly, one winding, no row off its column's grid except the boundaries; triangles ${pieceChecks.map((c) => c.tris).join(', ')}`);

// Scene: two 20 m Sitka racks sharing x = 20, one road blocker at (22.55, 10) (the review's fixture). Nine road modules draw;
// the strip keeps exactly the 8-12 m gap.
const rack20 = (id, x0, items) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 }, polygon: P([[x0, 0], [x0 + 20, 0], [x0 + 20, 40], [x0, 40]]), groundElevations: [], planted: [], items });
const rackTrees = (prefix, xs) => xs.flatMap((x, i) => [6, 18, 30].map((z, j) => tree(`${prefix}${i}${j}`, x, z)));
const gapScene = buildStandScene({ areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rack20('A', 0, rackTrees('a', [3, 9, 14])), rack20('B', 20, [...rackTrees('b', [26, 31, 37]), tree('gapB', 22.55, 10, { dbhCm: 20 })])] }, primitives);
const gs = gapScene.ground.rackStrip, gsMeshes = sceneMeshes(gapScene, 'rack-strip');
ok(gapScene.ground.pathsRoad.drawnOutput.modules.road === 9 && gapScene.ground.pathsRoad.road.modules[2].skip === 'trunk' && gs.eligibleModules === 2 &&
  JSON.stringify(gs.plannedPieces) === JSON.stringify([{ label: '0.0', module: 0, x0M: 18, x1M: 22, z0M: 8, z1M: 12, areaM2: 16 }]) && gs.keptAreaM2 === 16 && gs.replacedAreaM2 === 144 &&
  gs.modules === 1 && gsMeshes.length === 1 && gapScene.ground.corridor.drawnModules === 1 &&
  Math.abs(gs.meshRects[0].minZ - 8) < 1e-4 && Math.abs(gs.meshRects[0].maxZ - 12) < 1e-4,
  `review fixture (blocker at (22.55, 10)): 9 road modules drawn, the strip keeps the exact 8-12 m gap as 1 mesh (${gs.meshRects[0].minZ.toFixed(3)}..${gs.meshRects[0].maxZ.toFixed(3)} m, ${gs.triangles} triangles)`);
gapScene.dispose();

// Scene: A/C/B with the road on the A/C seam (z = 40) crossing the A/B strip (x = 20) over its west half only.
const areaRect = (id, x0, z0, w, h, items) => ({ areaId: id, extent: { minXM: x0, minZM: z0, sideM: Math.max(w, h) }, polygon: P([[x0, z0], [x0 + w, z0], [x0 + w, z0 + h], [x0, z0 + h]]), groundElevations: [], planted: [], items });
const crossTrees = (prefix, pts) => pts.map(([x, z], i) => tree(prefix + i, x, z));
const crossFrame = { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [
  areaRect('A', 0, 0, 20, 40, crossTrees('a', [[4, 6], [10, 14], [14, 26], [6, 33]])),
  areaRect('C', 0, 40, 20, 40, crossTrees('c', [[5, 50], [12, 60], [8, 72]])),
  areaRect('B', 20, 0, 20, 40, crossTrees('b', [[26, 6], [32, 16], [28, 26], [35, 33]]))] };
const cross = buildStandScene(crossFrame, primitives);
const cs = cross.ground.rackStrip, cRoad = cross.ground.pathsRoad;
const csMeshes = sceneMeshes(cross, 'rack-strip');
const roadDrawnRects = derivePathsRoadLayout(crossFrame.visibleAreas).road.modules.filter((m) => m.clear).map((m) => m.rect); // same pure layout the scene drew
// Does any triangle of a drawn strip mesh cover (x, zM)?
const stripCovers = (x, zM) => csMeshes.some((mesh) => {
  const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index;
  for (let t = 0; t < idx.count; t += 3) {
    const p = [0, 1, 2].map((q) => [pos.getX(idx.getX(t + q)), -pos.getZ(idx.getX(t + q))]);
    const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    const s1 = d(p[0], p[1], [x, zM]), s2 = d(p[1], p[2], [x, zM]), s3 = d(p[2], p[0], [x, zM]);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
  }
  return false;
});
let stripUnderRoad = 0;
for (const mesh of csMeshes) {
  const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index;
  for (let t = 0; t < idx.count; t += 3) {
    let x = 0, z = 0;
    for (let q = 0; q < 3; q++) { x += pos.getX(idx.getX(t + q)) / 3; z += -pos.getZ(idx.getX(t + q)) / 3; }
    if (roadDrawnRects.some((r) => pointInRect({ ...r, halfAlong: r.halfAlong - 1e-6, halfAcross: r.halfAcross - 1e-6 }, x, z))) stripUnderRoad += 1;
  }
}
ok(JSON.stringify(cRoad.road.areaIds) === '["A","C"]' && cRoad.drawnOutput.modules.road === 5 && cross.ground.corridor.centreXM === 20 &&
  JSON.stringify(cs.replacedRects.map((r) => [r.module, r.x0M, r.x1M, r.z0M, r.z1M, r.areaM2])) === '[[1,18,20,37.2,40,5.6]]' && cs.replacedAreaM2 === 5.6 && cs.keptAreaM2 === 154.4 &&
  JSON.stringify(cs.plannedPieces.map((p) => [p.label, p.x0M, p.x1M, p.z0M, p.z1M])) === '[["0",18,22,0,20],["1.0",18,22,20,37.2],["1.1",20,22,37.2,40]]' &&
  cs.modules === 3 && csMeshes.length === 3 && cross.ground.corridor.drawnModules === 3 && cs.drawnPieces.join() === '0,1.0,1.1',
  'transverse A/C road at z = 40 over the A/B strip: only x 18..20, z 37.2..40 (5.6 m2) is replaced; 3 strip meshes (0, 1.0, 1.1) match corridor.drawnModules');
ok(stripCovers(21, 39) && stripCovers(21.9, 39.9) && !stripCovers(19, 39) && stripUnderRoad === 0 && !roadDrawnRects.some((r) => pointInRect(r, 21, 39)),
  `(21, 39) - outside the road - is still drawn strip; (19, 39) under the road is not; 0 strip triangles inside a drawn road module`);
// Every long-edge strip vertex coincides with a vertex of the neighbouring rack's skin at the same height (no T-junction
// crack where piece cuts and path / road hole breaks shift the skin's rows).
let edgeVerts = 0, edgeNoSkin = 0, edgeDy = 0;
const crossSkins = sceneMeshes(cross, 'ground-relief');
for (const mesh of csMeshes) {
  const pos = mesh.geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), zM = -pos.getZ(i);
    if (Math.abs(Math.abs(x - 20) - 2) > 1e-5) continue;
    edgeVerts += 1;
    const sp = crossSkins.find((m) => m.userData.areaId === (x < 20 ? 'A' : 'B')).geometry.getAttribute('position');
    let hit = Infinity;
    for (let k = 0; k < sp.count; k++) if (Math.abs(sp.getX(k) - x) < 1e-5 && Math.abs(-sp.getZ(k) - zM) < 1e-5) hit = Math.min(hit, Math.abs(sp.getY(k) - pos.getY(i)));
    if (hit === Infinity) edgeNoSkin += 1; else edgeDy = Math.max(edgeDy, hit);
  }
}
ok(edgeVerts > 100 && edgeNoSkin === 0 && edgeDy <= 1e-6,
  `all ${edgeVerts} long-edge strip vertices (whole and cut pieces) coincide with a skin vertex at the same height (worst ${edgeDy.toExponential(1)} m)`);
// Strip mesh UVs follow the payload's mapping in each piece's own module frame (u = (xl + 2) / 4, v = zg / 4 + 1; payload
// UVs are not snapped with the positions, as in rackModuleGeometryData: <= 4e-5), so a cut piece keeps its module's texture phase.
let uvWorst = 0, uvCount = 0;
for (const mesh of csMeshes) {
  const pos = mesh.geometry.getAttribute('position'), uvA = mesh.geometry.getAttribute('uv');
  const z0 = mesh.userData.module === 0 ? 0 : 20;
  for (let i = 0; i < pos.count; i++) {
    const xl = pos.getX(i) - 20, zg = 10 - (-pos.getZ(i) - z0);
    uvWorst = Math.max(uvWorst, Math.abs(uvA.getX(i) - (xl + 2) / 4), Math.abs(uvA.getY(i) - (zg / 4 + 1)));
    uvCount += 1;
  }
}
ok(uvCount > 0 && uvWorst <= 1e-4, `strip mesh UVs (${uvCount} vertices, whole and cut pieces) follow the payload mapping in the module frame (worst ${uvWorst.toExponential(1)})`);
cross.dispose();

// 9e. Seams (F-R3-1, repair 5). Policy: the skin hole is exactly the strip footprint (no inset at the strip; the 0.2 m inset
// applies only to path / road holes), and every plan boundary a strip piece shares uses ONE vertex chain on both sides at
// the same heights. Long edges and whole modules' end rows keep the strip's native (GLB) chain and the skin re-triangulates
// its one row / column of cells beside them; cut faces absorb the skin's grid points into the strip outline (fan split);
// adjoining pieces carry each other's samples. The one point that cannot be shared without changing a whole module's
// 336-triangle topology - where the two racks' skins meet a whole module's end row at the corridor centre - is a skin corner
// snapped onto the strip edge (collinear; counted below).
// The check: boundary edges are taken from each mesh's own triangle indices (an edge used by exactly one triangle), matched
// in plan with every collinear boundary edge of the other mesh, and both piecewise-linear profiles are evaluated at the
// breakpoints of BOTH sides over each shared interval. An extra vertex on either side is a breakpoint at which the other
// side's interpolation is evaluated, so an open seam cannot pass (proved on a synthetic pair below).
const SEAM_TOL = 1e-4; // metres
const boundaryEdgesOf = (positions, index, name) => {
  const count = new Map();
  for (let t = 0; t < index.length; t += 3) {
    for (let q = 0; q < 3; q++) {
      const a = index[t + q], b = index[t + (q + 1) % 3], c = index[t + (q + 2) % 3];
      const key = a < b ? a + ',' + b : b + ',' + a;
      const rec = count.get(key) || { a, b, c, n: 0 };
      rec.n += 1;
      count.set(key, rec);
    }
  }
  const V = (i) => ({ x: positions[i * 3], y: positions[i * 3 + 1], z: -positions[i * 3 + 2] });
  const out = [];
  let oblique = 0;
  for (const r of count.values()) {
    if (r.n !== 1) continue;
    const a = V(r.a), b = V(r.b), c = V(r.c);
    const axis = Math.abs(a.z - b.z) < 1e-6 ? 'z' : Math.abs(a.x - b.x) < 1e-6 ? 'x' : null; // 'z': a line of constant zM
    if (!axis) { oblique += 1; continue; }
    const line = axis === 'z' ? (a.z + b.z) / 2 : (a.x + b.x) / 2;
    const [sa, sb] = axis === 'z' ? [a.x, b.x] : [a.z, b.z];
    out.push({ axis, line, lo: Math.min(sa, sb), hi: Math.max(sa, sb), yLo: sa <= sb ? a.y : b.y, yHi: sa <= sb ? b.y : a.y,
      inner: Math.sign(axis === 'z' ? c.z - line : c.x - line), mesh: name });
  }
  return { edges: out, oblique };
};
const meshEdges = (mesh) => boundaryEdgesOf(mesh.geometry.getAttribute('position').array, mesh.geometry.index.array, mesh.name);
const profileAt = (e, s) => e.yLo + ((s - e.lo) / (e.hi - e.lo)) * (e.yHi - e.yLo);
// Max |height difference| of E and F over every collinear shared interval, at the breakpoints of both; T-vertices = an
// endpoint of one side strictly inside an edge of the other (a vertex the other side interpolates; listed once per edge
// that ends there, so a vertex between two edges of one mesh appears twice).
const compareProfiles = (E, F) => {
  const r = { max: 0, at: null, tVerts: [], sharedM: 0, intervals: 0 };
  for (const e of E) for (const f of F) {
    if (f.mesh === e.mesh || f.axis !== e.axis || Math.abs(f.line - e.line) > 1e-5) continue;
    const lo = Math.max(e.lo, f.lo), hi = Math.min(e.hi, f.hi);
    if (hi - lo <= 1e-6) continue;
    r.intervals += 1;
    r.sharedM += hi - lo;
    const pts = [lo, hi, ...[e.lo, e.hi, f.lo, f.hi].filter((v) => v > lo + 1e-6 && v < hi - 1e-6)];
    for (const v of [e.lo, e.hi]) if (v > f.lo + 1e-6 && v < f.hi - 1e-6) r.tVerts.push({ axis: e.axis, line: e.line, s: v });
    for (const v of [f.lo, f.hi]) if (v > e.lo + 1e-6 && v < e.hi - 1e-6) r.tVerts.push({ axis: e.axis, line: e.line, s: v });
    for (const v of pts) {
      const d = Math.abs(profileAt(e, v) - profileAt(f, v));
      if (d > r.max) r.max = d, r.at = { axis: e.axis, line: Number(e.line.toFixed(4)), s: Number(v.toFixed(4)), a: e.mesh, b: f.mesh };
    }
  }
  return r;
};
// Length of the parts of E's edges no collinear edge of F overlaps, counting only parts whose outside (1 mm off the part's
// middle, away from the edge's own triangle) satisfies keep(x, zM).
const uncoveredM = (E, F, keep) => {
  let total = 0;
  for (const e of E) {
    const iv = F.filter((f) => f.mesh !== e.mesh && f.axis === e.axis && Math.abs(f.line - e.line) <= 1e-5)
      .map((f) => [Math.max(e.lo, f.lo), Math.min(e.hi, f.hi)]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
    const gaps = [];
    let cur = e.lo;
    for (const [a, b] of iv) { if (a > cur + 1e-6) gaps.push([cur, a]); cur = Math.max(cur, b); }
    if (e.hi > cur + 1e-6) gaps.push([cur, e.hi]);
    for (const [a, b] of gaps) {
      const m = (a + b) / 2, off = -e.inner * 1e-3;
      const [x, zM] = e.axis === 'z' ? [m, e.line + off] : [e.line + off, m];
      if (keep(x, zM)) total += b - a;
    }
  }
  return total;
};
// Self-test of the checker on a synthetic open seam: strip quad [0, 1] x [0, 1] (flat), skin to its east split at z = 0.5
// with that vertex 10 mm high. A vertex-only check passes (both strip edge vertices have a skin vertex at their height); the
// profile check reports the 10 mm crack and the unshared vertex.
{
  const stripPos = new Float32Array([0, 0, -0, 1, 0, -0, 0, 0, -1, 1, 0, -1]);
  const stripIdx = [0, 2, 1, 1, 2, 3];
  const skinPos = new Float32Array([1, 0, -0, 2, 0, -0, 1, 0.01, -0.5, 2, 0, -0.5, 1, 0, -1, 2, 0, -1]);
  const skinIdx = [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5];
  const st = boundaryEdgesOf(stripPos, stripIdx, 'strip').edges, sk = boundaryEdgesOf(skinPos, skinIdx, 'skin').edges;
  const r = compareProfiles(st.filter((e) => e.axis === 'x' && e.line === 1), sk);
  let vertexOnly = true;
  for (const i of [1, 3]) {
    let hit = false;
    for (let k = 0; k < 6; k++) if (skinPos[k * 3] === stripPos[i * 3] && skinPos[k * 3 + 2] === stripPos[i * 3 + 2] && skinPos[k * 3 + 1] === stripPos[i * 3 + 1]) hit = true;
    vertexOnly = vertexOnly && hit;
  }
  ok(vertexOnly && Math.abs(r.max - 0.01) < 1e-6 && r.tVerts.length === 2 && r.tVerts.every((t) => t.s === 0.5) && r.at.s === 0.5,
    `seam checker self-test: an open seam that passes the vertex-only check (every strip edge vertex has a skin vertex at its height) is reported (${(r.max * 1000).toFixed(3)} mm at z = ${r.at.s}; the unshared skin vertex is flagged on both skin edges it ends)`);
}
// Scene seams: skin <-> strip (all strip outline that has drawn skin outside it, and all skin outline that has strip
// outside it, must be matched), strip <-> strip, the T-vertex exception, and the whole-module triangle counts.
// Every height a vertical ray through an indexed mesh hits at (x, zM) (from the final index list and float32 positions).
const rayDownYs = (mesh, x, zM) => {
  const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index;
  const n = idx ? idx.count : pos.count, out = [];
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((q) => { const i = idx ? idx.getX(t + q) : t + q; return [pos.getX(i), -pos.getZ(i), pos.getY(i)]; });
    const det = (v[1][1] - v[2][1]) * (v[0][0] - v[2][0]) + (v[2][0] - v[1][0]) * (v[0][1] - v[2][1]);
    if (Math.abs(det) < 1e-14) continue;
    const wa = ((v[1][1] - v[2][1]) * (x - v[2][0]) + (v[2][0] - v[1][0]) * (zM - v[2][1])) / det;
    const wb = ((v[2][1] - v[0][1]) * (x - v[2][0]) + (v[0][0] - v[2][0]) * (zM - v[2][1])) / det;
    if (wa >= -1e-9 && wb >= -1e-9 && 1 - wa - wb >= -1e-9) out.push(wa * v[0][2] + wb * v[1][2] + (1 - wa - wb) * v[2][2]);
  }
  return out;
};
const seamScene = (name, frameIn) => {
  const b = buildStandScene(frameIn, primitives);
  const skins = sceneMeshes(b, 'ground-relief'), strips = sceneMeshes(b, 'rack-strip');
  const skinE = skins.map(meshEdges), stripE = strips.map(meshEdges);
  const allSkin = skinE.flatMap((r) => r.edges), allStrip = stripE.flatMap((r) => r.edges);
  const relief = frameIn.visibleAreas.filter((a) => b.ground.areas.find((d) => d.areaId === a.areaId && d.relief))
    .map((a) => ({ minX: Math.min(...a.polygon.map((v) => v.xm)), maxX: Math.max(...a.polygon.map((v) => v.xm)), minZ: Math.min(...a.polygon.map((v) => v.zm)), maxZ: Math.max(...a.polygon.map((v) => v.zm)) }));
  const inRelief = (x, zM) => relief.some((r) => x > r.minX && x < r.maxX && zM > r.minZ && zM < r.maxZ);
  const pieces = b.ground.rackStrip.plannedPieces;
  const inStripPiece = (x, zM) => pieces.some((p) => x > p.x0M && x < p.x1M && zM > p.z0M && zM < p.z1M);
  const skinStrip = compareProfiles(allStrip, allSkin);
  const skinStripRev = compareProfiles(allSkin, allStrip); // the same seam measured from the skin side
  const stripStrip = compareProfiles(allStrip, allStrip);
  const out = { name, b, skinStrip, skinStripRev, stripStrip, strips: strips.length, stripTris: b.ground.rackStrip.triangles, snapped: b.ground.rackStrip.seamSnappedCorners,
    snapDelta: b.ground.rackStrip.seamSnapMaxDeltaM, junctions: b.ground.rackStrip.seamJunctionsMatched, oblique: [...skinE, ...stripE].reduce((n, r) => n + r.oblique, 0),
    stripUncoveredM: uncoveredM(allStrip, [...allSkin, ...allStrip], (x, zM) => inRelief(x, zM) && !inStripPiece(x, zM)),
    skinUncoveredM: uncoveredM(allSkin, allStrip, inStripPiece), centre: b.ground.corridor.centreXM,
    west: b.ground.corridor.westAreaId, east: b.ground.corridor.eastAreaId, pinConflicts: b.ground.rackStrip.seamStemPinConflicts,
    separationLines: Object.fromEntries(b.ground.areas.filter((a) => a.relief).map((a) => [a.areaId, a.pinSeparationLines])),
    modulesClear: b.ground.corridor.modules.map((m) => m.clear), stems: {}, stemWorst: 0, stemDiagGap: 0, stemChecked: 0, scatterWorst: 0, scatterChecked: 0,
    rimWorst: 0, rimDiagGap: 0, rimSamples: 0, rimDiagSamples: 0, stemOverTol: 0,
    support: Object.fromEntries(b.ground.areas.filter((a) => a.relief).map((a) => [a.areaId, a.stemSupportVertices])) };
  const inStripClosed = (x, zM) => pieces.some((p) => x >= p.x0M && x <= p.x1M && zM >= p.z0M && zM <= p.z1M);
  // Stem contact on the FINAL skins (repair 6, F-R4-2): at every stem centre of a relief rack, a vertical ray through the final
  // indexed skin against the hidden pick ground; the rack's reported stemBaseMaxOffsetM must equal that final-mesh maximum.
  for (const area of frameIn.visibleAreas) {
    const d = b.ground.areas.find((q) => q.areaId === area.areaId);
    if (!d || !d.relief) continue;
    const skin = skins.find((m) => m.userData.areaId === area.areaId), ground = b.pickableGroundMeshes.find((m) => m.userData.areaId === area.areaId);
    let areaWorst = 0;
    for (const it of area.items) {
      const ys = rayDownYs(skin, it.xM, it.zM), g = rayDownYs(ground, it.xM, it.zM);
      if (ys.length === 0 || g.length === 0) continue;
      const dy = Math.max(...ys.map((y) => Math.abs(y - g[0])));
      out.stems[it.treeId] = { skinY: ys[0], groundY: g[0], dy };
      out.stemChecked += 1;
      areaWorst = Math.max(areaWorst, dy);
    }
    out.stemWorst = Math.max(out.stemWorst, areaWorst);
    out.stemDiagGap = Math.max(out.stemDiagGap, Math.abs(areaWorst - d.stemBaseMaxOffsetM));
    // Repair 7: the trunk rim (8 points at the stem radius) by final-mesh rays, against the reported stemRimMaxOffsetM. The
    // rim follows grid vertices the seam step may move, so a diagnostic computed before the seam disagrees with this.
    let rimWorst = 0, rimSamples = 0;
    for (const it of area.items) {
      if (inStripClosed(it.xM, it.zM) || !inRelief(it.xM, it.zM)) continue;
      const r = it.dbhCm / 200;
      for (let k = 0; k < 8; k++) {
        const rx = it.xM + r * Math.cos((k * Math.PI) / 4), rz = it.zM + r * Math.sin((k * Math.PI) / 4);
        if (inStripClosed(rx, rz)) continue;
        const ys = rayDownYs(skin, rx, rz), g = rayDownYs(ground, rx, rz);
        if (ys.length === 0 || g.length === 0) continue;
        rimSamples += 1;
        rimWorst = Math.max(rimWorst, ...ys.map((y) => Math.abs(y - g[0])));
      }
    }
    out.rimWorst = Math.max(out.rimWorst, rimWorst);
    out.rimDiagGap = Math.max(out.rimDiagGap, Math.abs(rimWorst - d.stemRimMaxOffsetM));
    out.rimSamples += rimSamples;
    out.rimDiagSamples += d.stemRimSamples;
    out.stemOverTol += d.stemBaseOverTolerance;
  }
  // Floor scatter origins on the final skins.
  b.rootGroup.traverse((o) => {
    if (!o.isInstancedMesh || !o.userData || o.userData.role !== 'floor-scatter') return;
    const m = o.instanceMatrix.array;
    for (let i = 0; i < o.count; i++) {
      const ys = skins.flatMap((sk) => rayDownYs(sk, m[i * 16 + 12], -m[i * 16 + 14]));
      if (ys.length === 0) continue;
      out.scatterChecked += 1;
      out.scatterWorst = Math.max(out.scatterWorst, Math.min(...ys.map((y) => Math.abs(y - m[i * 16 + 13]))));
    }
  });
  b.dispose();
  return out;
};
const mgTree = (id, x, z, extra = {}) => ({ treeId: id, xM: x, zM: z, radiusM: 2, heightM: 16, dbhCm: 28, crownBaseM: 6, status: 'Living', speciesId: 'sitka-spruce', ...extra });
const mgSitka = (prefix, x0) => [[4, 6], [12, 14], [6, 30], [14, 36], [10, 22], [6.27, 30.41], [13.63, 7.38]].map(([x, z], k) => mgTree(prefix + '-0' + k, x0 + x, z));
const roadBlockersAt = (x) => Array.from({ length: 10 }, (_, k) => mgTree('blk' + k, x, 2 + 4 * k, { dbhCm: 20 }));
const seamCases = [
  // The reviewer's transverse scene (A/C/B, road on the A/C seam over the west half of the strip): 3.874 mm on c5f78f9e.
  seamScene('transverse A/C/B', crossFrame),
  // Repair 6 (F-R4-1): the same scene with knownAreaIds reversed ('B', 'A'): 6.045 mm and 670 triangles on d7773760.
  seamScene('reversed rack IDs: transverse A/C/B', { ...crossFrame, knownAreaIds: ['B', 'A'] }),
  // Repair 6 (F-R4-3): five 20 cm DBH Sitka in C at (2 + 4k, 42.7) block the A/C road, so both strip modules stay whole and
  // C's own skin borders 2 m of the strip's north end at z = 40: 41.568 mm at (19.22, 40) on d7773760.
  seamScene('third rack at the strip end', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [crossFrame.visibleAreas[0],
    { ...crossFrame.visibleAreas[1], items: [...crossFrame.visibleAreas[1].items, ...Array.from({ length: 5 }, (_, k) => tree('cb' + k, 2 + 4 * k, 42.7, { dbhCm: 20 }))] },
    crossFrame.visibleAreas[2]] }),
  // The reviewer's two-whole-strip fallback: ten road modules blocked at x = 22.55, ten path modules drawn: 9.652 mm on c5f78f9e.
  seamScene('ten blocked road modules, ten path modules', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rack20('A', 0, mgSitka('A', 0)), rack20('B', 20, [...mgSitka('B', 20), ...roadBlockersAt(22.55)])] }),
  seamScene('one road blocker (gap piece 8..12)', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rack20('A', 0, rackTrees('a', [3, 9, 14])), rack20('B', 20, [...rackTrees('b', [26, 31, 37]), tree('gapB', 22.55, 10, { dbhCm: 20 })])] }),
  // GR-U13b's scene: module 0 trunk-blocked, so whole module 1's south row borders both racks' skins (snapped corner).
  seamScene('whole module beside a blocked module (GR-U13b scene)', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rack20('A', 0, [...mgSitka('A', 0), mgTree('A-09', 19, 10, { dbhCm: 20 })]), rack20('B', 20, [...mgSitka('B', 20), ...roadBlockersAt(22.5)])] }),
  // B 10 m longer than A: the strip's north end row borders B's skin on its east half only.
  seamScene('unequal racks (open strip end)', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('A', 0, 0, 20, 40, crossTrees('a', [[4, 6], [10, 14], [14, 26], [6, 33]])), areaRect('B', 20, 0, 20, 50, crossTrees('b', [[26, 6], [32, 16], [28, 26], [35, 33], [30, 45]]))] }),
  // A full-width transverse road (overlapping display pair C/D on z = 20) cuts both modules across the rack seam.
  seamScene('full-width transverse cut', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('C', 10, -20, 20, 40, []), areaRect('D', 10, 20, 20, 40, []),
    areaRect('A', 0, 0, 20, 40, crossTrees('a', [[4, 6], [10, 14], [14, 26], [6, 33]])), areaRect('B', 20, 0, 20, 40, crossTrees('b', [[26, 6], [32, 16], [28, 26], [35, 33]]))] }),
  // A half-width cut starting exactly on the module join: whole module 0's north row meets a cut piece's corner at x = 20.
  seamScene('cut corner on a whole module\'s row', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('C', 0, -20, 20, 42.8, []), areaRect('D', 0, 22.8, 20, 40, []),
    areaRect('A', 0, 0, 20, 40, crossTrees('a', [[4, 6], [10, 14], [14, 30], [6, 33]])), areaRect('B', 20, 0, 20, 40, crossTrees('b', [[26, 6], [32, 16], [28, 26], [35, 33]]))] }),
  // Sloped racks whose separately fitted planes step 3 cm at the shared edge (tree elevations): the strip outline still
  // matches; where both racks' skins meet a strip vertex on the centre line, the other skin is set to that vertex's height.
  ...(() => {
    const plane = (x, zM, off) => 5 + 0.05 * x + 0.02 * zM + off;
    const tA = (pts) => pts.map(([x, z], i) => tree('sa' + i, x, z, { elevationM: plane(x, z, 0) }));
    const tB = (pts, extra = []) => [...pts.map(([x, z], i) => tree('sb' + i, x, z, { elevationM: plane(x, z, 0.03) })), ...extra];
    const aPts = [[4, 6], [10, 14], [14, 26], [6, 33]], bPts = [[26, 6], [32, 16], [28, 26], [35, 33]];
    return [
      seamScene('sloped, 3 cm plane step: transverse', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('A', 0, 0, 20, 40, tA(aPts)),
        areaRect('C', 0, 40, 20, 40, [[5, 50], [12, 60], [8, 72]].map(([x, z], i) => tree('sc' + i, x, z, { elevationM: plane(x, z, 0) }))), areaRect('B', 20, 0, 20, 40, tB(bPts))] }),
      seamScene('reversed rack IDs: sloped, 3 cm plane step: transverse', { areaId: 'A', knownAreaIds: ['B', 'A'], visibleAreas: [areaRect('A', 0, 0, 20, 40, tA(aPts)),
        areaRect('C', 0, 40, 20, 40, [[5, 50], [12, 60], [8, 72]].map(([x, z], i) => tree('sc' + i, x, z, { elevationM: plane(x, z, 0) }))), areaRect('B', 20, 0, 20, 40, tB(bPts))] }),
      // C's plane 2 cm above A's: the strip vertex at the A / C / strip corner (18, 40) takes A's height and C's skin follows it.
      seamScene('sloped, 2 cm third-rack step: third rack at the strip end', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('A', 0, 0, 20, 40, tA(aPts)),
        areaRect('C', 0, 40, 20, 40, [...[[5, 50], [12, 60], [8, 72]], ...Array.from({ length: 5 }, (_, k) => [2 + 4 * k, 42.7])].map(([x, z], i) => tree('sc' + i, x, z, { dbhCm: i >= 3 ? 20 : 30, elevationM: plane(x, z, 0.02) }))),
        areaRect('B', 20, 0, 20, 40, tB(bPts))] }),
      // Repair 6 (F-R4-2): the stepped whole-module scene without A's (19, 10) blocker and with a 20 cm DBH living Sitka at
      // (19.96, 19.65) on A's plane: it blocks module 0 and clears module 1, beside the corner snapped onto module 1's south
      // row (moved 41.6 mm on d7773760, leaving the final skin 3.435 mm below the stem's engine height).
      seamScene('sloped, 3 cm plane step: pinned stem beside the snapped corner', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('A', 0, 0, 20, 40, [...tA(aPts), tree('pin', 19.96, 19.65, { dbhCm: 20, elevationM: plane(19.96, 19.65, 0) })]),
        areaRect('B', 20, 0, 20, 40, tB(bPts, Array.from({ length: 10 }, (_, k) => tree('sr' + k, 22.5, 2 + 4 * k, { dbhCm: 20, elevationM: plane(22.5, 2 + 4 * k, 0.03) }))))] }),
      seamScene('sloped, 3 cm plane step: gap piece across the centre line', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('A', 0, 0, 20, 40, tA(aPts)),
        areaRect('B', 20, 0, 20, 40, tB(bPts, [tree('sg', 22.55, 10, { dbhCm: 20, elevationM: plane(22.55, 10, 0.03) })]))] }),
      seamScene('sloped, 3 cm plane step: whole module beside a blocked module', { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [areaRect('A', 0, 0, 20, 40, [...tA(aPts), tree('sk', 19, 10, { dbhCm: 20, elevationM: plane(19, 10, 0) })]),
        areaRect('B', 20, 0, 20, 40, tB(bPts, Array.from({ length: 10 }, (_, k) => tree('sr' + k, 22.5, 2 + 4 * k, { dbhCm: 20, elevationM: plane(22.5, 2 + 4 * k, 0.03) }))))] }),
    ];
  })(),
];
const mm = (v) => (v === 0 ? '0' : v.toExponential(2)) + ' m';
for (const c of seamCases) {
  const tAtCentre = c.skinStrip.tVerts.every((t) => t.axis === 'z' && Math.abs(t.s - c.centre) < 1e-6);
  ok(c.strips > 0 && c.oblique === 0 && c.skinStrip.max <= SEAM_TOL && c.skinStripRev.max <= SEAM_TOL && c.stripStrip.max <= SEAM_TOL && c.stripStrip.tVerts.length === 0 &&
    c.skinStrip.tVerts.length === c.snapped && tAtCentre && c.stripUncoveredM < 1e-6 && c.skinUncoveredM < 1e-6 && c.west === 'A' && c.east === 'B',
    `seam "${c.name}": skin/strip max ${mm(c.skinStrip.max)} (skin->strip ${mm(c.skinStripRev.max)}) over ${c.skinStrip.intervals} shared intervals (${c.skinStrip.sharedM.toFixed(2)} m), strip/strip max ${mm(c.stripStrip.max)} (${(c.stripStrip.sharedM / 2).toFixed(2)} m), ` +
    `T-vertices ${c.skinStrip.tVerts.length} (= snapped rack-seam corners ${c.snapped}, moved <= ${mm(c.snapDelta)}), unmatched strip outline ${c.stripUncoveredM.toFixed(6)} m, unmatched skin outline ${c.skinUncoveredM.toFixed(6)} m; ${c.strips} strip meshes, ${c.stripTris} triangles (tolerance ${SEAM_TOL} m)`);
}
const seamBy = (name) => seamCases.find((c) => c.name.startsWith(name));
ok(seamBy('sloped, 3 cm plane step: gap').junctions > 0 && seamBy('sloped, 3 cm plane step: gap').snapDelta > 0.029 && seamBy('one road blocker').junctions === 0,
  `sloped racks with a 3 cm plane step: ${seamBy('sloped, 3 cm plane step: gap').junctions} centre-line junction vertices of the other rack's skin take the strip vertex height (moved ${mm(seamBy('sloped, 3 cm plane step: gap').snapDelta)}); none move when the racks agree`);
ok(seamBy('ten blocked').stripTris === 672 && seamBy('whole module beside').stripTris === 336 && seamBy('whole module beside').snapped === 2 && seamBy('unequal').snapped === 1 &&
  seamBy('transverse').skinStrip.intervals > 100 && seamBy('ten blocked').skinStrip.sharedM > 79.9,
  `whole modules keep the GLB topology (two whole modules 672 triangles, the GR-U13b module 336); the only T-vertices are the snapped corners where both racks' skins meet a whole module's end row (2 there, 1 at the unequal racks' open end)`);

// Repair 6. F-R4-1: reversed knownAreaIds give the identical strip and seam (west / east resolved from the rack rectangles).
for (const [normal, reversedCase] of [['transverse A/C/B', 'reversed rack IDs: transverse A/C/B'], ['sloped, 3 cm plane step: transverse', 'reversed rack IDs: sloped, 3 cm plane step: transverse']]) {
  const n = seamCases.find((c) => c.name === normal), r = seamCases.find((c) => c.name === reversedCase);
  ok(r.stripTris === n.stripTris && r.stripTris === 673 && r.strips === n.strips && r.skinStrip.max === 0 && n.skinStrip.max === 0 &&
    r.skinStrip.intervals === n.skinStrip.intervals && Math.abs(r.skinStrip.sharedM - n.skinStrip.sharedM) < 1e-9,
    `reversed rack IDs ("${normal}"): ${r.stripTris} strip triangles and a ${mm(r.skinStrip.max)} skin/strip seam over ${r.skinStrip.intervals} intervals, identical to the normal order (${n.stripTris}, ${mm(n.skinStrip.max)}); corridor west = ${r.west}, east = ${r.east}`);
}
// F-R4-3: a third rack's skin bordering the strip end takes part in height and corner matching; both modules stay whole.
for (const name of ['third rack at the strip end', 'sloped, 2 cm third-rack step: third rack at the strip end']) {
  const c = seamCases.find((q) => q.name === name);
  ok(c.skinStrip.max === 0 && c.stripTris === 672 && c.strips === 2 && c.snapped === 1 && c.skinStrip.sharedM > 81.99,
    `"${name}": skin/strip seam ${mm(c.skinStrip.max)} including C's 2 m of the strip's north end (${c.skinStrip.sharedM.toFixed(2)} m shared), both whole modules keep the GLB topology (${c.stripTris} triangles), C's own corner at (20, 40) snapped (${c.snapped})${c.junctions ? `, ${c.junctions} junction vertex of C set to the strip corner (moved ${mm(c.snapDelta)})` : ''}`);
}
// F-R4-2: stem contact and scatter heights are read from the final meshes, after the seam step, in every seam scene.
for (const c of seamCases) {
  ok(c.pinConflicts === 0 && c.stemWorst <= 1e-6 && c.stemDiagGap <= 1e-6 && (c.scatterChecked === 0 || c.scatterWorst <= 1e-6) &&
    c.stemOverTol === 0 && c.rimDiagGap <= 1e-6 && c.rimSamples === c.rimDiagSamples,
    `"${c.name}": final-mesh raycast at ${c.stemChecked} stem centres within ${mm(c.stemWorst)} of the hidden ground; the reported stemBaseMaxOffsetM matches it within ${mm(c.stemDiagGap)}; ${c.scatterChecked} scatter origins on the final skin within ${mm(c.scatterWorst)}; ${c.pinConflicts} stem-pinned vertices moved by the seam step; ` +
    `trunk rim ${mm(c.rimWorst)} over ${c.rimSamples} final-mesh samples, reported within ${mm(c.rimDiagGap)}`);
}
{
  const c = seamCases.find((q) => q.name.endsWith('pinned stem beside the snapped corner'));
  const pin = c.stems.pin;
  ok(pin && Math.abs(pin.skinY - pin.groundY) <= 1e-6 && c.snapped === 2 && c.snapDelta > 0.03 && c.stripTris === 336 && c.strips === 1 &&
    c.modulesClear.join() === 'false,true' && c.separationLines.A >= 1 && c.skinStrip.max === 0,
    `pinned stem at (19.96, 19.65) beside the corner snapped ${mm(c.snapDelta)} onto module 1's south row: final skin ${pin.skinY.toFixed(9)} m, hidden ground ${pin.groundY.toFixed(9)} m (|d| ${mm(Math.abs(pin.skinY - pin.groundY))}); ` +
    `the skin gains ${c.separationLines.A} separating grid line(s) in A so the pinned quads end before the snapped corner; module 0 blocked, module 1 whole (${c.stripTris} triangles), seam ${mm(c.skinStrip.max)}`);
}

// Repair 7 (F-R5-1): stem support vertices. The round-5 guard-boundary table: the pinned-stem scene (A's plane 5 + 0.05x + 0.02z,
// B 3 cm higher, ten road blockers in B at (22.5, 2 + 4k)) with a 20 cm DBH A stem at each position below, in separate builds.
// On a22c81ca the 2 mm guard left no separation line at z >= 19.8880 and the seam step moved two pinned vertices (5.770 /
// 5.771 / 5.821 mm off at the stem centre); at (19.69, 19.85) / (19.72, 19.87) a conformed fan carried 0.320 / 0.409 mm with
// 0 recorded conflicts. Each stem centre is now a vertex of the final skin at the engine height. pinConflicts stays the raw
// count of pinned grid vertices the seam step moved (2 inside the guard band, not suppressed); stemOverTol counts stems
// whose final centre is off the engine ground (0).
const guardCases = (() => {
  const plane = (x, zM, off) => 5 + 0.05 * x + 0.02 * zM + off;
  const tA = (pts) => pts.map(([x, z], i) => tree('sa' + i, x, z, { elevationM: plane(x, z, 0) }));
  const tB = (pts, extra = []) => [...pts.map(([x, z], i) => tree('sb' + i, x, z, { elevationM: plane(x, z, 0.03) })), ...extra];
  const aPts = [[4, 6], [10, 14], [14, 26], [6, 33]], bPts = [[26, 6], [32, 16], [28, 26], [35, 33]];
  const blockers = Array.from({ length: 10 }, (_, k) => tree('sr' + k, 22.5, 2 + 4 * k, { dbhCm: 20, elevationM: plane(22.5, 2 + 4 * k, 0.03) }));
  return [
    { label: '(19.96, 19.8879), 2.1 mm outside pin reach', pts: [[19.96, 19.8879]], rawConflicts: 0 },
    { label: '(19.96, 19.8880), 2.0 mm outside pin reach', pts: [[19.96, 19.8880]], rawConflicts: 2 },
    { label: '(19.96, 19.8881), 1.9 mm outside pin reach', pts: [[19.96, 19.8881]], rawConflicts: 2 },
    { label: '(19.96, 19.8950), 5 mm physical clearance', pts: [[19.96, 19.8950]], rawConflicts: 2 },
    { label: '(19.69, 19.85), conformed fan', pts: [[19.69, 19.85]], rawConflicts: 0 },
    { label: '(19.72, 19.87), conformed fan', pts: [[19.72, 19.87]], rawConflicts: 0 },
    { label: 'three stems (19.96, 19.65), (19.68, 19.88), (18.85, 19.80)', pts: [[19.96, 19.65], [19.68, 19.88], [18.85, 19.80]], rawConflicts: 0 },
    { label: '(19.999, 19.8879)', pts: [[19.999, 19.8879]], rawConflicts: 0 },
  ].map((g) => ({ ...g, c: seamScene('guard band ' + g.label, { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [
    areaRect('A', 0, 0, 20, 40, [...tA(aPts), ...g.pts.map(([x, z], i) => tree('g' + i, x, z, { dbhCm: 20, elevationM: plane(x, z, 0) }))]),
    areaRect('B', 20, 0, 20, 40, tB(bPts, blockers))] }) }));
})();
for (const { label, pts, rawConflicts, c } of guardCases) {
  const added = pts.map((_, i) => c.stems['g' + i]);
  const centre = Math.max(...added.map((s) => (s ? s.dy : Infinity)));
  ok(added.every(Boolean) && centre <= TOL && c.stemWorst <= 1e-6 && c.stemDiagGap <= 1e-6 && c.stemOverTol === 0 &&
    c.skinStrip.max <= TOL && c.skinStripRev.max <= TOL && c.stripStrip.max <= SEAM_TOL && c.stripTris === 336 && c.strips === 1 &&
    c.modulesClear.join() === 'false,true' && c.pinConflicts === rawConflicts && c.support.A >= 4 + pts.length &&
    c.rimDiagGap <= 1e-6 && c.rimSamples === c.rimDiagSamples && c.stripUncoveredM < 1e-6 && c.skinUncoveredM < 1e-6,
    `guard band ${label}: final-mesh raycast at the stem centre${pts.length > 1 ? 's' : ''} within ${mm(centre)} of the hidden engine ground (A worst ${mm(c.stemWorst)}, reported stemBaseMaxOffsetM matches within ${mm(c.stemDiagGap)}, ${c.stemOverTol} stems over tolerance); ` +
    `seam ${mm(c.skinStrip.max)} strip->skin and ${mm(c.skinStripRev.max)} skin->strip over ${c.skinStrip.intervals} intervals; module 0 blocked, module 1 whole (${c.stripTris} triangles); ` +
    `${c.support.A} support vertices in A; raw pinned vertices moved by the seam ${c.pinConflicts}; separation lines ${c.separationLines.A}; trunk rim ${mm(c.rimWorst)} (reported within ${mm(c.rimDiagGap)})`);
}
// Timing coverage on its own (round 5: computing diagnostics / scatter before the seam with the separation lines intact still
// passed): inside the guard band the seam step moves pinned vertices next to the trunk, so the rim the FINAL mesh carries
// differs from the pre-seam skin by millimetres. The reported stemRimMaxOffsetM must equal the final-mesh rays there; a
// diagnostic run before the seam reports the pre-seam ~0 m instead.
{
  const timed = guardCases.filter((g) => g.rawConflicts > 0).map((g) => g.c);
  ok(timed.length === 3 && timed.every((c) => c.rimWorst > 1e-3 && c.rimDiagGap <= 1e-6 && c.snapDelta > 0.03),
    `timing: in the ${timed.length} guard-band scenes the seam moves pinned vertices beside the trunk (corner moved ${timed.map((c) => mm(c.snapDelta)).join(' / ')}); the trunk rim on the final mesh is ` +
    `${timed.map((c) => mm(c.rimWorst)).join(' / ')} off the engine ground and the reported stemRimMaxOffsetM matches it within ${mm(Math.max(...timed.map((c) => c.rimDiagGap)))}`);
}

// The skin's re-triangulated cells: reliefSkinSurfaceAt follows the triangles actually drawn, the cells' area is tiled exactly
// and the conformed line carries only the chain points.
{
  const hAt = (x, zM) => 0.03 * Math.sin(x * 2.3) * Math.cos(zM * 1.7) + 0.01 * x;
  const conform = [{ axis: 'x', at: 2, side: -1, chain: [1, 1.5, 2, 2.5, 3], ranges: [[1, 3]] }, { axis: 'z', at: 4, side: 1, chain: [2.2, 2.85, 3.4], ranges: [[2.2, 3.4]] }];
  const sk = buildReliefSkin({ minX: 0, maxX: 4, minZ: 0, maxZ: 6 }, hAt, () => 0, (x, zM) => (x > 2 && x < 4 && zM > 1 && zM < 4), [2, 2.2, 2.85, 3.4], [1, 1.5, 2, 2.5, 3, 1.23, 2.71, 4], 0.5, [], 0.01, conform);
  const pos = sk.positions;
  let worst = 0, probes = 0, area = 0;
  const tri = (t) => [0, 1, 2].map((q) => [pos[sk.index[t + q] * 3], -pos[sk.index[t + q] * 3 + 2], pos[sk.index[t + q] * 3 + 1]]);
  const signs = new Set();
  for (let t = 0; t < sk.index.length; t += 3) {
    const [a, b2, c] = tri(t);
    const cross = (b2[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b2[1] - a[1]);
    area += Math.abs(cross) / 2;
    signs.add(Math.sign(cross));
    for (const [wa, wb] of [[0.2, 0.3], [0.6, 0.1], [0.33, 0.33], [0.05, 0.9]]) {
      const wc = 1 - wa - wb;
      const x = wa * a[0] + wb * b2[0] + wc * c[0], zM = wa * a[1] + wb * b2[1] + wc * c[1];
      worst = Math.max(worst, Math.abs(reliefSkinSurfaceAt(sk, x, zM) - (wa * a[2] + wb * b2[2] + wc * c[2])));
      probes += 1;
    }
  }
  const onLine = new Set();
  for (const i of sk.index) {
    const x = pos[i * 3], zM = -pos[i * 3 + 2];
    if (Math.abs(x - 2) < 1e-6 && zM > 1 + 1e-6 && zM < 3 - 1e-6) onLine.add(zM.toFixed(4));
    if (Math.abs(zM - 4) < 1e-6 && x > 2.2 + 1e-6 && x < 3.4 - 1e-6) onLine.add('x' + x.toFixed(4));
  }
  ok(sk.absorbed.length > 0 && sk.absorbed.some((r) => r.removed > 0) && worst < 1e-6 && Math.abs(area - (24 - 6)) < 1e-6 && signs.size === 1 &&
    [...onLine].sort().join() === '1.5000,2.0000,2.5000,x2.8500',
    `skin conform (unit): ${sk.absorbed.filter((r) => r.removed > 0).length} re-triangulated runs; reliefSkinSurfaceAt equals the drawn triangles at ${probes} probes (worst ${worst.toExponential(1)} m); the triangles tile the drawn area exactly with one winding; the conformed lines carry only their chain points`);
}
// Repair 7: addStemSupportVertices on its own. No pins, so every grid vertex carries relief, and the only way the drawn
// surface can meet the engine height at a centre is the support vertex. Centres: inside a regular triangle, on a shared grid
// line (both triangles split), on a quad diagonal, on a grid vertex, inside a conformed fan, under a hole (skipped) and
// outside the rect (skipped). The split keeps the winding, tiles the same area, adds no boundary edge (no T-vertex) and
// reliefSkinSurfaceAt follows the split triangles.
{
  const hAt = (x, zM) => 0.2 + 0.01 * x + 0.03 * Math.sin(x * 2.3) * Math.cos(zM * 1.7);
  const eng = (x, zM) => 0.2 + 0.01 * x;
  const conform = [{ axis: 'x', at: 2, side: -1, chain: [1, 2, 3], ranges: [[1, 3]] }];
  const mk = () => buildReliefSkin({ minX: 0, maxX: 4, minZ: 0, maxZ: 6 }, hAt, eng, (x, zM) => (x > 2 && x < 4 && zM > 1 && zM < 4), [2], [1, 3, 4], 0.5, [], 0.01, conform);
  const before = mk();
  const centres = [[0.62, 4.71, 'interior'], [1.0, 4.7, 'shared grid line'], [0.8, 0.7, 'quad diagonal'], [1.5, 5.0, 'grid vertex'], [1.8, 2.3, 'conformed fan'], [3, 2, 'hole'], [5, 1, 'outside']];
  const sk = addStemSupportVertices(mk(), centres.map(([x, z]) => [x, z, 0.1]), eng, (x, zM) => x > 2 && x < 4 && zM > 1 && zM < 4);
  const edgeStats = (k) => {
    const n = new Map(); let area = 0; const signs = new Set();
    for (let t = 0; t < k.index.length; t += 3) {
      const v = [0, 1, 2].map((q) => k.index[t + q]);
      const P3 = v.map((i) => [k.positions[i * 3], -k.positions[i * 3 + 2]]);
      const cr = (P3[1][0] - P3[0][0]) * (P3[2][1] - P3[0][1]) - (P3[2][0] - P3[0][0]) * (P3[1][1] - P3[0][1]);
      area += Math.abs(cr) / 2; signs.add(Math.sign(cr));
      for (const [a, b] of [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]]) { const key = Math.min(a, b) + ',' + Math.max(a, b); n.set(key, (n.get(key) || 0) + 1); }
    }
    return { area, signs: [...signs], boundary: [...n.values()].filter((c) => c === 1).length, over: [...n.values()].filter((c) => c > 2).length };
  };
  const eb = edgeStats(before), ea = edgeStats(sk);
  const mesh = { geometry: { getAttribute: () => ({ getX: (i) => sk.positions[i * 3], getY: (i) => sk.positions[i * 3 + 1], getZ: (i) => sk.positions[i * 3 + 2], count: sk.vertexCount }), index: { count: sk.index.length, getX: (i) => sk.index[i] } } };
  let contact = 0, interp = 0;
  for (const [x, z] of centres.slice(0, 5)) {
    const ys = rayDownYs(mesh, x, z);
    contact = Math.max(contact, ...ys.map((y) => Math.abs(y - eng(x, z))));
    interp = Math.max(interp, Math.abs(reliefSkinSurfaceAt(sk, x, z) - eng(x, z)));
  }
  for (let k = 0; k < 300; k++) {
    const x = (k * 0.731) % 4, zM = (k * 0.377) % 6;
    if (x > 2 && x < 4 && zM > 1 && zM < 4) continue;
    const ys = rayDownYs(mesh, x, zM);
    if (ys.length) interp = Math.max(interp, Math.abs(reliefSkinSurfaceAt(sk, x, zM) - ys[0]));
  }
  ok(sk.supportVertices === 4 && sk.supportOnVertex === 1 && sk.vertexCount === before.vertexCount + 4 && sk.triangles === before.triangles + 2 + 2 + 2 + 2 &&
    Math.abs(ea.area - eb.area) < 1e-9 && ea.signs.length === 1 && ea.signs[0] === eb.signs[0] && ea.boundary === eb.boundary && ea.over === 0 &&
    contact <= 1e-6 && interp <= 1e-6 && before.positions[(10 * before.nx + 3) * 3 + 1] !== eng(1.5, 5.0),
    `stem support vertices (unit, no pins, relief on every grid vertex): 4 centres added (interior +2, shared grid line +2, diagonal +2, conformed fan +2 triangles), 1 grid vertex set, hole / outside skipped; ` +
    `drawn surface at the centres ${contact.toExponential(1)} m from the engine height; area ${ea.area.toFixed(6)} m2 unchanged, one winding, ${ea.boundary} boundary edges as before (no T-vertex), no edge in 3+ triangles; reliefSkinSurfaceAt = drawn triangles within ${interp.toExponential(1)} m`);
}
// Breakpoints closer than 1e-6 m are one grid line (the seam plan's 1e-7 m probes rely on every cell being wider than that).
{
  const sk = buildReliefSkin({ minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, () => 0, () => 0, () => false, [1, 1 + 4e-7, 1.3], [0.7, 0.7 + 3e-16], 0.5, []);
  const gaps = (a) => a.slice(1).map((v, k) => v - a[k]);
  ok(Math.min(...gaps(sk.xs), ...gaps(sk.zs)) > 1e-6 && sk.xs.filter((v) => Math.abs(v - 1) < 1e-5).length === 1 && sk.zs.filter((v) => Math.abs(v - 0.7) < 1e-5).length === 1,
    `relief skin grid merges breakpoints closer than 1e-6 m (x 1 / 1 + 4e-7, z 0.7 / 0.7 + 3e-16 give one line each; narrowest cell ${Math.min(...gaps(sk.xs), ...gaps(sk.zs)).toFixed(3)} m)`);
}
// Strip piece with seam extras (unit): the fans tile the piece, keep one winding, and the outline carries exactly the extras.
{
  const mod = { index: 0, z0M: 0, z1M: 20, lengthM: 20 };
  const piece = { x0M: 18, x1M: 22, z0M: 8, z1M: 12 };
  const seam = { southXs: [18.325, 19.675, 20, 20.325], northXs: [20, 21.675], westZs: [8.3, 9.71], eastZs: [11.2], boundaryHeightAt: (x, zM) => 5 + 0.001 * x + 0.002 * zM };
  const d = rackPieceGeometryData(rack, 20, mod, piece, edgeH, intH, seam);
  const plain = rackPieceGeometryData(rack, 20, mod, piece, edgeH, intH);
  let area = 0, signs = new Set(), outlineOff = 0;
  for (let t = 0; t < d.index.length; t += 3) {
    const p3 = [0, 1, 2].map((q) => [d.positions[d.index[t + q] * 3], -d.positions[d.index[t + q] * 3 + 2]]);
    const cross = (p3[1][0] - p3[0][0]) * (p3[2][1] - p3[0][1]) - (p3[2][0] - p3[0][0]) * (p3[1][1] - p3[0][1]);
    area += Math.abs(cross) / 2;
    signs.add(Math.sign(cross));
  }
  const rowXs = (zM) => [...new Set(d.index.filter((i) => Math.abs(-d.positions[i * 3 + 2] - zM) < 1e-5).map((i) => d.positions[i * 3].toFixed(3)))].sort((a, b) => a - b);
  for (let i = 0; i < d.vertexCount; i++) {
    const x = d.positions[i * 3], zM = -d.positions[i * 3 + 2];
    const onOutline = Math.abs(x - 18) < 1e-5 || Math.abs(x - 22) < 1e-5 || Math.abs(zM - 8) < 1e-5 || Math.abs(zM - 12) < 1e-5;
    if (onOutline && Math.abs(d.positions[i * 3 + 1] - (5 + 0.001 * x + 0.002 * zM)) > 1e-5) outlineOff += 1;
  }
  ok(Math.abs(area - 16) < 1e-4 && signs.size === 1 && outlineOff === 0 && d.triangles === plain.triangles + 4 + 2 + 2 + 1 &&
    rowXs(8).join() === '18.000,18.325,18.650,18.780,19.220,19.350,19.675,20.000,20.325,20.650,20.780,21.220,21.350,22.000' &&
    rowXs(12).join() === '18.000,18.650,18.780,19.220,19.350,20.000,20.650,20.780,21.220,21.350,21.675,22.000',
    `strip piece with seam extras (unit): ${d.triangles} triangles (${plain.triangles} native + one per extra outline sample), tile the 16 m2 piece with one winding; every outline vertex takes boundaryHeightAt; the south / north rows carry exactly the native columns plus the extras`);
}
// F-R3-2 end to end in the scene: the split seam draws all ten road modules.
{
  const sb2 = buildStandScene({ areaId: 'A', knownAreaIds: ['A', 'T'], visibleAreas: [rectArea('A', 0, [tree('A1', 10, 30)]), { ...tjB, groundElevations: [], planted: [], items: [tree('T1', 70, 30)] }] }, primitives);
  const p2 = sb2.ground.pathsRoad;
  ok(p2.drawn && p2.drawnOutput.modules.road === 10 && JSON.stringify(p2.road.areaIds) === '["A","T"]',
    `split seam (extra vertex (40, 17) on B) through buildStandScene: ${p2.drawnOutput.modules.road} road modules drawn`);
  sb2.dispose();
}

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
