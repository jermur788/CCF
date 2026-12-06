#!/usr/bin/env node
// U19 — central extraction rack surface vs outside gravel road (task view25d-playtest-fixes-20261205).
// Deterministic Node assertions:
// - the corridor the path / road layer draws on the shared edge between the two plots (the central extraction rack) is
//   drawn with the rack-earth material ('paths-rack-earth': the ground pack rack overlay of damp humus / compressed needle
//   litter with two wheel ruts), never with the grey gravel material; no scene mesh inside the woodland uses the gravel
//   material at all, and the diagnostics name the rack material;
// - its UVs are the rack strip's own frame (ruts at the strip's rut centres, phase-locked to retained strip pieces);
// - while the ground pack is not available the rack is a plain EARTHY colour (never grey);
// - brash feathers along both rack edges: inside its band, thinning outwards, clear of stems and the walking path, on the
//   drawn floor, never pickable;
// - grey crushed stone is drawn only on the outside access road (surround.js, with an entrance): every road vertex lies
//   outside the stand polygons, the road ends at the stand edge, its material is 'paths-road-gravel' (approved gravel maps
//   when supplied, plain stone grey otherwise) and disposing the surround never releases the shared gravel textures;
// - regression (review round 1): with adjoining oblique trapezoid lanes the access road has zero vertices strictly inside the
//   woodland and its mouth stays aligned with the rack / entrance; with a partly cut rack (5 clear modules, 5 trunk-blocked)
//   brash lies only beside the drawn (clear) modules.
import assert from 'node:assert/strict';
import { Matrix4, Raycaster, Texture, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  RACK_BRASH, RACK_EARTH_MATERIAL_NAME, RACK_EARTH_PLAIN_COLOUR, RACK_EARTH_PLAIN_MATERIAL_NAME,
  buildStandScene, createSharedPrimitives, rackUvFrame, worldZFromSceneZ,
} from '../../src/Ui/multi/map/view25d/geometry.js';
import { SURROUND_ENTRANCE, buildSurroundLayer, createSurroundAssets, deriveSurroundLayout, depthInsideFootprint, surroundFootprintOf } from '../../src/Ui/multi/map/view25d/surround.js';
import { derivePathsRoadLayout } from '../../src/Ui/multi/map/view25d/paths-road.js';
import { ringsOf, unionDistance } from './surround-test-helpers.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rectArea = (id, x0, items = []) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 },
  polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]), groundElevations: [], items, planted: [] });
const tree = (id, x, z) => ({ treeId: id, xM: x, zM: z, dbhCm: 30, heightM: 18, radiusM: 2, speciesId: 'sitka-spruce', status: 'Living' });
const sitkaTrees = (prefix, x0) => Array.from({ length: 12 }, (_, i) => tree(`${prefix}${i}`, x0 + 6 + (i % 4) * 8, 8 + Math.floor(i / 4) * 12));
const frame = { areaId: 'A', knownAreaIds: ['A', 'B'], mapMode: 'tree', selection: null, draftIds: [],
  visibleAreas: [rectArea('A', 0, sitkaTrees('a', 0)), rectArea('B', 40, sitkaTrees('b', 40))] };
const meshesOf = (build) => { const out = []; build.rootGroup.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };

const primitives = createSharedPrimitives();
const ground = primitives.assets.ground;
const build = buildStandScene(frame, primitives);
const pr = build.ground.pathsRoad;
const rack = meshesOf(build).find((m) => m.userData.role === 'paths-road:road');

// ---- 1. Rack material ---------------------------------------------------------------------------------------------
ok(pr.drawn && rack && rack.material === ground.rackEarthMaterial && rack.material.name === RACK_EARTH_MATERIAL_NAME &&
  rack.material !== primitives.pathsRoad.materials.road && rack.userData.surface === 'rack-earth' && rack.userData.gravel === false,
  `central rack corridor (${rack.geometry.index.count / 3} triangles on the shared edge) is drawn with '${RACK_EARTH_MATERIAL_NAME}', not the gravel material`);
const gravelName = primitives.pathsRoad.materials.road.name;
ok(meshesOf(build).every((m) => m.material !== primitives.pathsRoad.materials.road && m.material.name !== gravelName),
  `no mesh inside the woodland uses the grey gravel material '${gravelName}' (${meshesOf(build).length} meshes checked)`);
ok(pr.rackSurface.surface === 'rack-earth' && pr.rackSurface.gravel === false && pr.rackSurface.material === RACK_EARTH_MATERIAL_NAME &&
  pr.rackSurface.uvFrame === 'rack-strip' && pr.drawnOutput.meshes.find((m) => m.role === 'paths-road:road').material === RACK_EARTH_MATERIAL_NAME &&
  JSON.stringify(pr.rackSurface.textures) === JSON.stringify(ground.rack.textures),
  `diagnostics: rackSurface ${JSON.stringify({ surface: pr.rackSurface.surface, material: pr.rackSurface.material, uvFrame: pr.rackSurface.uvFrame })}, ground pack rack overlay textures ${Object.values(ground.rack.textures).join(' / ')}`);
ok(rack.material.map === ground.rackMaterial.map && rack.material.normalMap === ground.rackMaterial.normalMap && rack.material.roughnessMap === ground.rackMaterial.roughnessMap,
  'the rack-earth material samples exactly the approved ground pack rack overlay maps (same textures as the rack strip)');

// ---- 2. UV frame: ruts and strip phase ------------------------------------------------------------------------------
const f = rackUvFrame(ground.rack);
const corridorX = build.ground.corridor.centreXM;
const pos = rack.geometry.getAttribute('position'), uv = rack.geometry.getAttribute('uv');
let uvWorst = 0;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), zM = worldZFromSceneZ(pos.getZ(i));
  const u = f.u0 + f.du * (x - corridorX), v = f.v0 + f.dv * (build.ground.corridor.zMinM - zM + ground.rack.lengthM / 2);
  uvWorst = Math.max(uvWorst, Math.abs(uv.getX(i) - u), Math.abs(uv.getY(i) - v));
}
const rutU = ground.rack.rutCentresM.map((c) => f.u0 + f.du * c);
// The strip's own UVs (every vertex of the packed rack GLB) lie exactly on that linear frame, so the corridor and any retained
// strip piece sample the overlay identically: ruts line up across the join.
let stripWorst = 0;
for (let i = 0; i < ground.rack.position.length / 3; i++) {
  stripWorst = Math.max(stripWorst, Math.abs(ground.rack.uv[i * 2] - (f.u0 + f.du * ground.rack.position[i * 3])),
    Math.abs(ground.rack.uv[i * 2 + 1] - (f.v0 + f.dv * ground.rack.position[i * 3 + 2])));
}
ok(corridorX === 40 && uvWorst < 1e-5 && stripWorst < 1e-3 && Math.abs(rutU[0] - 0.25) < 1e-6 && Math.abs(rutU[1] - 0.75) < 1e-6,
  `rack UVs follow the strip frame exactly (worst ${uvWorst.toExponential(1)}): wheel ruts at u ${rutU.map((u) => u.toFixed(3)).join(' / ')} (rack x ${ground.rack.rutCentresM.join(' / ')} m, gauge ${ground.rack.gaugeM} m)`);

// ---- 3. Plain earthy fallback while the ground pack is unavailable --------------------------------------------------
const noGround = Object.create(primitives, { assets: { value: { ...primitives.assets, ready: false, ground: null, speciesReady: () => false, hasSpecies: () => false } } });
const plainBuild = buildStandScene(frame, noGround);
const plainRack = meshesOf(plainBuild).find((m) => m.userData.role === 'paths-road:road');
const c = plainRack ? plainRack.material.color : null;
ok(plainRack && plainRack.material.name === RACK_EARTH_PLAIN_MATERIAL_NAME && plainRack.material.color.getHex() === RACK_EARTH_PLAIN_COLOUR &&
  c.r > c.g && c.g > c.b && (c.r - c.b) > 0.05 && plainBuild.ground.pathsRoad.rackSurface.uvFrame === 'plain-colour',
  `without the ground pack the rack is a plain earthy colour #${RACK_EARTH_PLAIN_COLOUR.toString(16)} (warm brown, not grey)`);
plainBuild.dispose();

// ---- 4. Brash feathering --------------------------------------------------------------------------------------------
const brash = meshesOf(build).find((m) => m.userData.role === 'rack-brash');
const rb = pr.rackBrash;
const pts = [];
for (let i = 0; i < brash.count; i++) {
  const m = new Matrix4();
  brash.getMatrixAt(i, m);
  const p = new Vector3().setFromMatrixPosition(m);
  pts.push({ x: p.x, y: p.y, zM: -p.z, d: Math.abs(p.x - corridorX) });
}
const mid = (RACK_BRASH.innerM + RACK_BRASH.outerM) / 2;
const inner = pts.filter((p) => p.d < mid).length, outer = pts.length - inner;
const stems = frame.visibleAreas.flatMap((a) => a.items);
ok(brash && rb.count === brash.count && rb.count > 40 && rb.perSide[0] > 10 && rb.perSide[1] > 10 && rb.prop === RACK_BRASH.prop,
  `brash on both rack edges (${rb.perSide[0]} west, ${rb.perSide[1]} east pieces of ${RACK_BRASH.prop})`);
ok(pts.every((p) => p.d >= RACK_BRASH.innerM - 1e-6 && p.d <= RACK_BRASH.outerM + 1e-6) && inner > outer * 1.4,
  `brash stays in its ${RACK_BRASH.innerM}-${RACK_BRASH.outerM} m band and thins into the forest floor (inner half ${inner}, outer half ${outer})`);
ok(pts.every((p) => stems.every((s) => Math.hypot(s.xM - p.x, s.zM - p.zM) > 0.5)) && pts.every((p) => Math.abs(p.y) < 0.2),
  'brash clear of every stem and lying on the drawn floor (within the 0.2 m relief band)');
ok(!build.pickableTreeMeshes.includes(brash) && !build.pickableGroundMeshes.includes(brash) && new Raycaster(new Vector3(pts[0].x, 50, -pts[0].zM), new Vector3(0, -1, 0))
  .intersectObject(brash).length === 0, 'brash is display only: in no pick list, raycast no-op');

// ---- 5. Grey gravel only on the outside access road ------------------------------------------------------------------
const edge = pr.road.edge;
const layout = deriveSurroundLayout(frame.visibleAreas, undefined, { entrance: { rackStart: edge.start, rackEnd: edge.end } });
const rings = ringsOf(frame.visibleAreas);
const assets = createSurroundAssets();
const mapTex = new Texture(), nrmTex = new Texture(), ormTex = new Texture();
const texDisposed = new Map([[mapTex, 0], [nrmTex, 0], [ormTex, 0]]);
for (const t of texDisposed.keys()) t.addEventListener('dispose', () => texDisposed.set(t, texDisposed.get(t) + 1));
const surround = buildSurroundLayer(layout, assets, { gravelTextures: { map: mapTex, normalMap: nrmTex, roughnessMap: ormTex } });
const roadMesh = surround.rootGroup.children.find((o) => o.name === 'surround-access-road');
const rp = roadMesh.geometry.getAttribute('position');
let inside = 0, minOut = Infinity;
for (let i = 0; i < rp.count; i++) {
  const d = unionDistance(rings, rp.getX(i), -rp.getZ(i));
  minOut = Math.min(minOut, d);
  if (d < -1e-6) inside += 1;
}
ok(roadMesh && roadMesh.material.name === SURROUND_ENTRANCE.gravelMaterial && roadMesh.material.map === mapTex && roadMesh.material.normalMap === nrmTex &&
  roadMesh.material.roughnessMap === ormTex && surround.summary.accessRoad.textured === true,
  `outside access road drawn with '${SURROUND_ENTRANCE.gravelMaterial}' using the supplied approved gravel maps`);
const roadEnd = layout.accessRoad.line[layout.accessRoad.line.length - 1];
const rackEnd = edge.start.zM < edge.end.zM ? edge.start : edge.end;
ok(inside === 0 && minOut > -1e-6 && Math.abs(roadEnd[0] - rackEnd.xM) < 1e-9 && Math.abs(roadEnd[1] - rackEnd.zM) < 1e-9,
  `no gravel vertex lies inside the stand (${rp.count} vertices, nearest ${minOut.toFixed(3)} m outside); the road ends at the rack end on the stand edge`);
ok(layout.accessRoad.line[0][1] < 0 && layout.accessRoad.line.every(([x]) => Math.abs(x - corridorX) < 1e-9),
  `the access road runs from the farm lane (zM ${layout.accessRoad.line[0][1].toFixed(2)}) straight to the woodland in line with the rack (x ${corridorX} m)`);
surround.dispose();
surround.dispose();
ok([...texDisposed.values()].every((n) => n === 0), 'disposing the surround (twice) releases its gravel material only, never the shared gravel textures');
const plainSurround = buildSurroundLayer(layout, assets, {});
const plainRoad = plainSurround.rootGroup.children.find((o) => o.name === 'surround-access-road');
const g = plainRoad.material.color;
ok(plainRoad.material.name === SURROUND_ENTRANCE.gravelPlainMaterial && Math.max(g.r, g.g, g.b) - Math.min(g.r, g.g, g.b) < 0.03,
  'before the gravel maps are ready the access road is plain stone grey');
plainSurround.dispose();
assets.dispose();

// ---- 6. Regression: oblique trapezoid lanes, gravel never inside the woodland -----------------------------------------
{
  const trap = [{ areaId: 'T1', polygon: P([[-20, 0], [0, 40], [40, 40], [20, 0]]), groundElevations: [], planted: [], items: [] },
    { areaId: 'T2', polygon: P([[0, 40], [20, 80], [60, 80], [40, 40]]), groundElevations: [], planted: [], items: [] }];
  const e = derivePathsRoadLayout(trap).road.edge;
  const tl = deriveSurroundLayout(trap, undefined, { entrance: { rackStart: e.start, rackEnd: e.end } });
  const tAssets = createSurroundAssets();
  const tb = buildSurroundLayer(tl, tAssets, {});
  const road = tb.rootGroup.children.find((o) => o.name === 'surround-access-road').geometry.getAttribute('position');
  const fpT = surroundFootprintOf(trap);
  let strict = 0, strictDepth = 0;
  for (let i = 0; i < road.count; i++) {
    const x = road.getX(i), z = -road.getZ(i);
    // The reviewer's independent test of the union of both trapezoids (1e-6 m margin) and the footprint depth.
    if (z > 1e-6 && z < 80 - 1e-6 && x > 0.5 * (z - 40) + 1e-6 && x < 40 + 0.5 * (z - 40) - 1e-6) strict += 1;
    if (depthInsideFootprint(fpT, x, z) > 1e-6) strictDepth += 1;
  }
  const ent = tl.perimeter.entrance, line = tl.accessRoad.line;
  const last = line[line.length - 1], prev = line[line.length - 2];
  const legLen = Math.hypot(last[0] - prev[0], last[1] - prev[1]);
  const legDir = [(last[0] - prev[0]) / legLen, (last[1] - prev[1]) / legLen];
  ok(road.count > 100 && strict === 0 && strictDepth === 0,
    `oblique trapezoid lanes: 0 of ${road.count} access-road vertices strictly inside the woodland (union test with 1e-6 m margin and footprint depth)`);
  ok(ent.available && Math.abs(last[0] - ent.rackEnd.xM) < 1e-9 && Math.abs(last[1] - ent.rackEnd.zM) < 1e-9 &&
    Math.abs(legDir[0] * ent.axis.x + legDir[1] * ent.axis.z + 1) < 1e-3 && Math.abs((ent.centre.xM - ent.rackEnd.xM) * ent.axis.z - (ent.centre.zM - ent.rackEnd.zM) * ent.axis.x) < 1e-3 &&
    tb.summary.accessRoad.mouthVerticesClipped > 0 && Math.abs(line[0][1] - tl.laneZ(line[0][0])) < 1e-9,
    `oblique mouth: the road comes in along the rack line through the entrance (${ent.centre.xM}, ${ent.centre.zM}) to the rack end, its mouth clipped to the boundary (${tb.summary.accessRoad.mouthVerticesClipped} vertices); ${tl.accessRoad.shape} route of ${tl.accessRoad.lengthM.toFixed(1)} m from the lane`);
  tb.dispose();
  tAssets.dispose();
}

// ---- 7. Regression: partly cut rack, brash only beside the drawn (clear) modules ---------------------------------------
{
  const blockers = [22, 26, 30, 34, 38].map((z, k) => tree('blk' + k, 39.5, z));
  const partial = { ...frame, visibleAreas: [rectArea('A', 0, [...sitkaTrees('a', 0), ...blockers]), rectArea('B', 40, sitkaTrees('b', 40))] };
  const pb = buildStandScene(partial, primitives);
  const ppr = pb.ground.pathsRoad;
  const runs = ppr.rackBrash.drawnRunsM;
  const clearMods = ppr.road.modules.filter((m) => m.clear);
  const brashMesh = meshesOf(pb).find((m) => m.userData.role === 'rack-brash');
  const zs = [];
  for (let i = 0; i < brashMesh.count; i++) { const m = new Matrix4(); brashMesh.getMatrixAt(i, m); zs.push(-new Vector3().setFromMatrixPosition(m).z); }
  const clearZ = clearMods.map((m) => m.centre.zM);
  const zMin = Math.min(...clearZ) - 2, zMax = Math.max(...clearZ) + 2;
  ok(clearMods.length === 5 && ppr.road.modules.length === 10 && zMax <= 20 + 1e-6 && runs.length === 5,
    `partial cut: 5 of 10 rack modules drawn (clear Z ${zMin}-${zMax} m), 5 trunk-blocked`);
  ok(zs.length > 10 && zs.every((z) => z >= zMin - 1e-6 && z <= zMax + 1e-6),
    `partial cut: all ${zs.length} brash pieces lie beside the drawn modules (Z ${Math.min(...zs).toFixed(2)}-${Math.max(...zs).toFixed(2)} m), none beside the blocked half`);
  pb.dispose();
}

build.dispose();
primitives.dispose();
console.log(`RACK-EARTH PASS: ${passed} assertions`);
