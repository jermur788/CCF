#!/usr/bin/env node
// Deterministic Node assertions for the walking path / gravel road LAYOUT and ground contact (task multi-2d-view25d-paths-road-v1):
// - the trunk gate uses the same inclusive circle-vs-rectangle rule as geometry.js circleTouchesRectXZ;
// - rectangle frame and the MA-1-style pentagon frame (shared edge (36,2)-(40,18)): road centred on the longest shared edge,
//   path inside the longest outer edge, deterministic output, North-up module orientation;
// - trunk gating (a synthetic trunk removes exactly its module; stumps and lying dead trees never block; snags and planted
//   saplings do), no road for a single area, next-longest edge fallback, no path when every edge is blocked;
// - gravel patches: two per run of >= 2 modules, inside the host module, centred across;
// - ground contact: every vertex = terrain + its own GLB local height (path within terrain +/- 26 mm; road / patch see note),
//   footprint inside the module corridor, A-entry / B-exit along the corridor, merged triangles = modules x manifest;
// - buildStandScene integration: groundDiag.pathsRoad, never-pickable meshes, rack-strip replacement and relief-skin holes on a
//   Sitka frame, a decode-failure stub keeps the scene working, and per-build / per-mount disposal.
// NOTE on the packet's "+/- 0.026 m" vertex band: the approved pack's road crown rises 73.2 mm and the patch peaks 28.4 mm above
// their floors (manifest bbox), so a symmetric 26 mm band is only satisfiable by the walking path. The test therefore asserts the
// exact rule (vertex y - terrain == the GLB's own local height, within quantisation), the literal +/- 26 mm band for the path, and
// [terrain - 26 mm, terrain + manifest max height + 1 mm] for road and patch.
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  PATHS_ROAD_DIMENSIONS,
  PATHS_ROAD_SKIN_INSET_M,
  buildPathsRoadLayer,
  createPathsRoadAssets,
  derivePathsRoadLayout,
  modelSurfaceLocalY,
  moduleLocalToWorld,
  pathsRoadLayoutSummary,
  pointInRect,
  rectCorners,
  trunkTouchesRect,
} from '../../src/Ui/multi/map/view25d/paths-road.js';
import { buildStandScene, circleTouchesRectXZ, createSharedPrimitives } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rectArea = (id, x0, items = [], extra = {}) => ({
  areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 },
  polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]), groundElevations: [], items, planted: [], ...extra,
});
const tree = (id, x, z, extra = {}) => ({ treeId: id, xM: x, zM: z, dbhCm: 30, heightM: 18, radiusM: 2, speciesId: 'sitka-spruce', status: 'Living', ...extra });
const dist = (a, b) => Math.hypot(a.xM - b.xM, a.zM - b.zM);
const drawn = (c) => c.modules.filter((m) => m.clear).map((m) => m.index);

// 1. Same trunk rule as geometry.js.
let agree = 0;
for (let x = -3; x <= 3; x += 0.25) for (let z = -3; z <= 3; z += 0.25) for (const r of [0, 0.1, 0.5, 1.2]) {
  assert.equal(trunkTouchesRect(x, z, r, -1, 1.5, -2, 2), circleTouchesRectXZ(x, z, r, -1, 1.5, -2, 2));
  agree += 1;
}
ok(trunkTouchesRect(1.75, 0, 0.25, -1, 1.5, -2, 2) && !trunkTouchesRect(1.75, 0, 0.2499, -1, 1.5, -2, 2), `trunk rule identical to geometry.js circleTouchesRectXZ on ${agree} cases; touching counts as blocking`);

// 2. Rectangle frame: A (x 0..40) and B (x 40..80) share x = 40.
const rectFrame = [rectArea('A', 0), rectArea('B', 40)];
const L1 = derivePathsRoadLayout(rectFrame);
ok(L1.road.available && JSON.stringify(L1.road.areaIds) === '["A","B"]' && L1.road.modules.length === 10 && L1.road.drawnModules === 10,
  'rectangle frame: road on the A/B shared edge, 10 x 4 m modules all drawn');
ok(L1.road.modules.every((m) => Math.abs(m.rect.cx - 40) < 1e-9 && m.rect.halfAcross === 2.8 && m.rect.t.x === 0 && m.rect.t.z === 1),
  'road centred on the shared edge (2.8 m into each area), running south -> north');
ok(L1.road.modules.every((m, k) => Math.abs(m.rect.cz - (2 + 4 * k)) < 1e-9), 'road modules tile the 40 m edge from its south end (z = 2, 6, ... 38)');
ok(L1.path.available && L1.path.areaId === 'A' && L1.path.edge.polygonEdgeIndex === 0 && L1.path.inward.z === 1,
  'path in the first area along its longest outer edge (40 m ties keep polygon order: the south edge), inward = north');
ok(L1.path.modules.filter((m) => m.clear).every((m) => rectCorners(m.rect).every((c) => c.zM >= -1e-9 && c.zM <= 3.6 + 1e-9 && c.xM >= -1e-9 && c.xM <= 40 + 1e-9)),
  'every drawn path module lies inside area A, from the edge inward 3.6 m');
ok(L1.path.drawnModules === 9 && L1.path.modules[9].skip === 'road-overlap', 'the path module that would overlap the road (x 36..40) is skipped: no path / road overlap');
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
  'road module 0 would reach outside both areas past vertex (36,2): skipped; modules 1-3 drawn');
ok(L2.path.areaId === 'MA-1' && L2.path.edge.polygonEdgeIndex === 4 && L2.path.edge.lengthM === 40 && L2.path.drawnModules === 9 &&
  L2.path.modules[0].skip === 'outside-area' && L2.path.modules.filter((m) => m.clear).every((m) => Math.abs(m.rect.cx - 1.8) < 1e-9),
  'pentagon: path inside the 40 m west edge (x 0..3.6); the module crossing the sloping south edge is skipped');
ok(JSON.stringify(derivePathsRoadLayout([pentA, quadB])) === JSON.stringify(L2), 'pentagon layout deterministic');

// 4. Trunk gating.
const k = 4;
const withTrunk = derivePathsRoadLayout([rectArea('A', 0, [tree('T1', 40.5, 2 + 4 * k)]), rectArea('B', 40)]);
ok(JSON.stringify(withTrunk.road.modules.filter((m) => !m.clear).map((m) => [m.index, m.skip, m.blockingIds])) === JSON.stringify([[k, 'trunk', ['T1']]]) && withTrunk.road.drawnModules === 9,
  `a synthetic trunk in road module ${k} removes exactly that module`);
const edgeTouch = derivePathsRoadLayout([rectArea('A', 0, [tree('T2', 40 - 2.8 - 0.15, 10, { dbhCm: 30 })]), rectArea('B', 40)]);
ok(edgeTouch.road.modules[2].skip === 'trunk' && edgeTouch.road.drawnModules === 9, 'a trunk whose surface just touches the corridor edge blocks (touching counts)');
const nonBlocking = derivePathsRoadLayout([rectArea('A', 0, [tree('S', 40.5, 6, { status: 'Felled' }), tree('D', 39.5, 10, { status: 'NaturalDead', standsAsSnag: false })]), rectArea('B', 40)]);
ok(nonBlocking.road.drawnModules === 10, 'felled stumps (driven over) and dead trees lying down never block');
const blocking = derivePathsRoadLayout([rectArea('A', 0, [tree('N', 39.5, 10, { status: 'NaturalDead', standsAsSnag: true })], { planted: [{ juvenileId: 'J1', u: 39.5, v: 10 }] }), rectArea('B', 40)]);
ok(blocking.road.modules[2].skip === 'trunk' && blocking.road.modules[7].skip === 'trunk' && blocking.road.modules[7].blockingIds.includes('J1'),
  'a standing snag and a planted sapling block their modules');

// 5. Single area, fallback edge, every edge blocked.
const single = derivePathsRoadLayout([rectArea('A', 0)]);
ok(!single.road.available && single.road.modules.length === 0 && /only one displayed area/.test(single.road.reason) && single.path.available,
  `single area: no road ("${single.road.reason}"), path still drawn`);
const southBlocked = derivePathsRoadLayout([rectArea('A', 0, Array.from({ length: 10 }, (_, i) => tree('W' + i, 2 + 4 * i, 1.8)))]);
ok(southBlocked.path.candidates[0].polygonEdgeIndex === 0 && southBlocked.path.candidates[0].drawnModules === 0 && southBlocked.path.candidates[0].chosen === false &&
  southBlocked.path.edge.polygonEdgeIndex === 1 && southBlocked.path.candidates[1].chosen,
  'longest outer edge fully blocked -> deterministic fallback to the next edge in (length, polygon order)');
const dense = [];
for (let x = 1; x < 40; x += 2) for (let z = 1; z < 40; z += 2) dense.push(tree(`G${x}-${z}`, x, z));
const allBlocked = derivePathsRoadLayout([rectArea('A', 0, dense), rectArea('B', 40)]);
ok(!allBlocked.path.available && allBlocked.path.modules.length === 0 && /fully blocked/.test(allBlocked.path.reason) && allBlocked.path.candidates.every((c) => c.drawnModules === 0) &&
  allBlocked.patches.every((p) => p.corridor !== 'path'),
  `every edge blocked: no path ("${allBlocked.path.reason}")`);
const noShare = derivePathsRoadLayout([rectArea('A', 0), rectArea('C', 50)]);
ok(!noShare.road.available && /share a boundary edge/.test(noShare.road.reason) && pathsRoadLayoutSummary(noShare).corridorCount === 1,
  'two areas without a shared edge: no road, reason recorded, one corridor');

// 6. Gravel patches.
ok(L1.patches.length === 4 && L1.patches.filter((p) => p.corridor === 'road').map((p) => p.end).join() === 'A,B',
  'rectangle frame: one patch at each end of the road run and of the path run (4)');
for (const p of [...L1.patches, ...L2.patches]) {
  const host = (p.corridor === 'road' ? (L1.patches.includes(p) ? L1 : L2).road : (L1.patches.includes(p) ? L1 : L2).path).modules[p.hostModule];
  assert.ok(rectCorners(p.rect).every((c) => pointInRect(host.rect, c.xM, c.zM)), 'patch inside its host module');
  const across = (p.rect.cx - host.rect.cx) * host.rect.n.x + (p.rect.cz - host.rect.cz) * host.rect.n.z;
  assert.ok(Math.abs(across) < 1e-9 && p.rect.t === host.rect.t, 'patch centred across, oriented along the corridor');
}
ok(true, 'every patch footprint lies inside its host module (never outside the drawn corridor), centred across, along the tangent');
ok(derivePathsRoadLayout([rectArea('A', 0, [tree('X', 40, 6)]), rectArea('B', 40)]).patches.filter((p) => p.corridor === 'road').length === 2,
  'a single-module run gets no patch; runs of >= 2 get two (the 9-module run after a blocked first module)');

// 7. Ground contact on a sloped, bumpy synthetic terrain.
const assets = createPathsRoadAssets();
const terrain = (x, zM) => 10 + 0.15 * x + 0.05 * zM + 0.04 * Math.sin(x * 1.3) * Math.cos(zM * 0.7);
const geos = [];
const layer = buildPathsRoadLayer(L2, assets, (x, zM) => terrain(x, zM), geos);
const models = { road: assets.models.forest_road_straight_4m.data, path: assets.models.walking_path_straight_4m.data, patch: assets.models.road_gravel_patch_01.data };
const maxY = (m) => { let v = -Infinity; for (let i = 1; i < m.position.length; i += 3) v = Math.max(v, m.position[i]); return v; };
for (const role of ['road', 'path', 'patch']) {
  const b = layer.buffers[role];
  const n = b.positions.length / 3;
  for (let i = 0; i < n; i++) {
    const x = b.positions[i * 3], y = b.positions[i * 3 + 1], zM = -b.positions[i * 3 + 2];
    assert.ok(Math.abs(b.ground[i] - terrain(x, zM)) < 1e-9, 'ground sample is the terrain at the vertex');
    assert.ok(Math.abs(y - b.ground[i] - b.offsets[i]) < 1e-9, 'vertex y = ground + offset');
    if (role !== 'patch') {
      const local = models[role].position[(i % models[role].vertexCount) * 3 + 1];
      assert.ok(Math.abs(b.offsets[i] - local) < 1e-12, 'offset is exactly the GLB local height');
    }
    const lo = -0.026, hi = role === 'path' ? 0.026 : (role === 'road' ? maxY(models.road) + 0.001 : maxY(models.road) + maxY(models.patch) + 0.001);
    assert.ok(y >= b.ground[i] + lo - 1e-9 && y <= b.ground[i] + hi + 1e-9, `${role} vertex within [terrain - 0.026, terrain + ${hi.toFixed(4)}]`);
  }
}
ok(true, `every vertex = terrain + its GLB local height: path within terrain +/- 26 mm, road within [-26, +${(maxY(models.road) * 1000 + 1).toFixed(1)}] mm (crown), skirt buried`);
// Patch vertices ride on the host surface.
const pb = layer.buffers.patch;
L2.patches.forEach((p, j) => {
  const corridor = p.corridor === 'road' ? L2.road : L2.path;
  const host = corridor.modules[p.hostModule].rect;
  const hostModel = p.corridor === 'road' ? models.road : models.path;
  for (let i = 0; i < models.patch.vertexCount; i++) {
    const o = j * models.patch.vertexCount + i;
    const x = pb.positions[o * 3], zM = -pb.positions[o * 3 + 2];
    const lx = (x - host.cx) * host.n.x + (zM - host.cz) * host.n.z;
    const lz = -((x - host.cx) * host.t.x + (zM - host.cz) * host.t.z);
    const hostY = modelSurfaceLocalY(hostModel, lx, lz);
    assert.ok(hostY !== null && Math.abs(pb.offsets[o] - hostY - models.patch.position[i * 3 + 1]) < 1e-9, 'patch lifted by the host surface');
  }
});
ok(true, 'gravel patches ride on their host piece: offset = host local surface height + patch local height');
// Footprint and orientation.
let vi = 0;
for (const m of L2.road.modules.filter((mm) => mm.clear)) {
  for (let i = 0; i < models.road.vertexCount; i++, vi++) {
    const x = layer.buffers.road.positions[vi * 3], zM = -layer.buffers.road.positions[vi * 3 + 2];
    assert.ok(pointInRect({ ...m.rect, halfAlong: m.rect.halfAlong + 1e-4, halfAcross: m.rect.halfAcross + 1e-4 }, x, zM), 'road vertex inside its module');
  }
  const c = { xM: m.rect.cx, zM: m.rect.cz };
  const a = moduleLocalToWorld(m.rect, 0, 2), b = moduleLocalToWorld(m.rect, 0, -2), px = moduleLocalToWorld(m.rect, 1, 0);
  assert.ok(Math.abs(a.xM - (c.xM - 2 * m.rect.t.x)) < 1e-9 && Math.abs(a.zM - (c.zM - 2 * m.rect.t.z)) < 1e-9, 'A-entry upstream');
  assert.ok(Math.abs(b.xM - (c.xM + 2 * m.rect.t.x)) < 1e-9 && Math.abs(b.zM - (c.zM + 2 * m.rect.t.z)) < 1e-9, 'B-exit downstream');
  // Proper rotation (no mirror) in scene space: the 2D cross of (local +X, local -Z) has the identity's sign. Identity: local +X =
  // East = scene (1, 0), local -Z = North = scene (0, -1), cross = 1 * -1 - 0 * 0 = -1.
  const sx = { x: px.xM - c.xM, z: -(px.zM - c.zM) }, sAlong = { x: b.xM - c.xM, z: -(b.zM - c.zM) };
  assert.ok(sx.x * sAlong.z - sx.z * sAlong.x < 0, 'same handedness as the identity (east = +X, north = -Z)');
}
ok(true, 'road vertices stay inside their 5.6 x 4 m module; A-entry upstream, B-exit downstream along the corridor; proper rotation (North-up, not mirrored)');
const northRun = L1.road.modules[0].rect;
const aW = moduleLocalToWorld(northRun, 0, 2), xW = moduleLocalToWorld(northRun, 1, 0);
ok(aW.zM < northRun.cz && xW.xM > northRun.cx && Math.abs(xW.zM - northRun.cz) < 1e-12, 'north-running road: A-entry at its south end, local +X = East (identity orientation)');
ok(layer.diag.triangles.road === 3 * 704 && layer.diag.triangles.path === 9 * 576 && layer.diag.triangles.patch === 4 * 180 && layer.meshes.length === 3 &&
  layer.meshes.every((m) => m.geometry.index.count / 3 === layer.diag.triangles[m.userData.role.split(':')[1]]),
  'merged triangle totals = drawn modules x manifest triangles (3 x 704 road, 9 x 576 path, 4 x 180 patch), one mesh per role');
const layerAgain = buildPathsRoadLayer(L2, assets, (x, zM) => terrain(x, zM), []);
ok(['road', 'path', 'patch'].every((r) => JSON.stringify(layerAgain.buffers[r].positions) === JSON.stringify(layer.buffers[r].positions)), 'two builds give identical vertices');
ok(geos.length === 3 && layer.meshes.every((m) => m.receiveShadow && !m.castShadow && m.userData.displayOnly && /^paths-road:(road|path|patch)$/.test(m.userData.role)),
  'per-build geometries handed to dynamicGeometries; meshes receive shadow, never cast, carry paths-road roles');
for (const g of geos) g.dispose();
assets.dispose();

// 8. buildStandScene integration (synthetic two-area frame, plain floor).
const frame = { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, [tree('A1', 10, 30)]), rectArea('B', 40, [tree('B1', 70, 30)])] };
const primitives = createSharedPrimitives();
const build = buildStandScene(frame, primitives);
const pr = build.ground.pathsRoad;
ok(pr && pr.available && pr.drawn && pr.displayOnly === true && pr.drawnModules.road === 10 && pr.drawnModules.path === 9 && pr.patchCount === 4 && pr.corridorCount === 2 &&
  pr.triangles.total === 10 * 704 + 9 * 576 + 4 * 180 && pr.sourceHashes.manifestSha256.startsWith('b0e10094') && pr.materials.length === 2 && pr.textures.length === 6 && pr.bendsPlaced === 0,
  'buildStandScene reports groundDiag.pathsRoad (drawn modules, patches, triangles, hashes, materials, textures, displayOnly, no bends)');
const prMeshes = [];
build.rootGroup.traverse((o) => { if (o.userData && typeof o.userData.role === 'string' && o.userData.role.startsWith('paths-road:')) prMeshes.push(o); });
ok(prMeshes.length === 3 && prMeshes.every((m) => !build.pickableGroundMeshes.includes(m) && !build.pickableTreeMeshes.includes(m)), 'three paths-road meshes in the scene, none in the pick lists');
const ray = new Raycaster(new Vector3(40, 100, -20), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(build.rootGroup.children, true);
ok(hits.length > 0 && hits.every((h) => !(h.object.userData.role || '').startsWith('paths-road:')) && hits.some((h) => h.object.userData.hitKind === 'ground'),
  'a raycast straight down onto the road hits the engine ground, never a paths-road mesh');
const buildGeos = prMeshes.map((m) => m.geometry);
const disposals = new Map(buildGeos.map((g) => [g, 0]));
buildGeos.forEach((g) => g.addEventListener('dispose', () => disposals.set(g, disposals.get(g) + 1)));
build.dispose();
ok([...disposals.values()].every((c) => c === 1) && !primitives.pathsRoad.disposed, 'scene dispose releases each per-build paths-road geometry once and leaves the shared assets');

// 9. Sitka frame: relief skin + rack strip. The road replaces the strip modules it covers and the skin has holes under each run.
const sitkaTrees = (prefix, x0) => Array.from({ length: 12 }, (_, i) => tree(`${prefix}${i}`, x0 + 6 + (i % 4) * 8, 8 + Math.floor(i / 4) * 12));
const sitkaFrame = { areaId: 'A', knownAreaIds: ['A', 'B'], visibleAreas: [rectArea('A', 0, sitkaTrees('a', 0)), rectArea('B', 40, sitkaTrees('b', 40))] };
const sb = buildStandScene(sitkaFrame, primitives);
const sp = sb.ground.pathsRoad;
ok(sb.ground.available && sb.ground.areas.every((a) => a.relief) && sb.ground.corridor.available && sp.drawn && sp.drawnModules.road === 10,
  'Sitka frame: relief skin on both racks, rack corridor available, road drawn over all 10 modules');
const clearStrip = sb.ground.corridor.modules.filter((m) => m.clear).length;
ok(clearStrip > 0 && sp.stripModulesReplaced.length === clearStrip && sb.ground.rackStrip.modules === 0,
  `the road replaces every rack strip module it covers (${sp.stripModulesReplaced.length} of ${clearStrip}); no strip drawn under it`);
const holeRects = [];
for (const c of [sp.road, sp.path]) for (const r of c.runs) holeRects.push({ corridor: c, run: r });
let skinTris = 0, inHole = 0;
const skinMeshes = [];
sb.rootGroup.traverse((o) => { if (o.userData && o.userData.role === 'ground-relief') skinMeshes.push(o); });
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
const sbRoad = [];
sb.rootGroup.traverse((o) => { if (o.userData && o.userData.role === 'paths-road:road') sbRoad.push(o); });
ok(sbRoad.length === 1 && sbRoad[0].geometry.index.count / 3 === 7040, 'road mesh drawn over the relief skin frame');
sb.dispose();

// 10. A decode failure leaves an 'unavailable' stub: the scene still builds and trees are unaffected.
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
let anyPr = false;
fb.rootGroup.traverse((o) => { if (o.userData && String(o.userData.role || '').startsWith('paths-road:')) anyPr = true; });
ok(!anyPr && fb.ground.pathsRoad.available === false && fb.ground.pathsRoad.state === 'unavailable' && fb.counts.living === build.counts.living && fb.counts.living === 2,
  'with the stub the layer is absent, diagnostics report it, and the trees are unaffected');
fb.dispose();

// 11. Mount dispose releases the shared paths-road assets once.
const count = new Map();
Object.values(realPr.models).forEach((m) => { count.set(m.geometry, 0); m.geometry.addEventListener('dispose', () => count.set(m.geometry, count.get(m.geometry) + 1)); });
primitives.dispose();
primitives.dispose();
ok(realPr.disposed && [...count.values()].every((c) => c === 1), 'mount dispose (twice) releases the shared paths-road geometries exactly once');
ok(PATHS_ROAD_DIMENSIONS.road.widthM === 5.6 && PATHS_ROAD_DIMENSIONS.path.widthM === 3.6, 'road 5.6 m, path 3.6 m corridors');

console.log(`PATHS-ROAD-LAYOUT PASS: ${passed} assertions`);
