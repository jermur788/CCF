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
//   when supplied, plain stone grey otherwise) and disposing the surround never releases the shared gravel textures.
import assert from 'node:assert/strict';
import { Matrix4, Raycaster, Texture, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  RACK_BRASH, RACK_EARTH_MATERIAL_NAME, RACK_EARTH_PLAIN_COLOUR, RACK_EARTH_PLAIN_MATERIAL_NAME,
  buildStandScene, createSharedPrimitives, rackUvFrame, worldZFromSceneZ,
} from '../../src/Ui/multi/map/view25d/geometry.js';
import { SURROUND_ENTRANCE, buildSurroundLayer, createSurroundAssets, deriveSurroundLayout } from '../../src/Ui/multi/map/view25d/surround.js';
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

build.dispose();
primitives.dispose();
console.log(`RACK-EARTH PASS: ${passed} assertions`);
