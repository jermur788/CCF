#!/usr/bin/env node
// Deterministic unit assertion for 2.5D right-handed coordinate mapping (xM->+X, zM->-Z, elevationM->+Y)
// and fallen-log bearing -> yaw orientation against 2D SVG convention
// (map/renderer-svg.js: rotate(windBearing - 90) on an east-pointing #ccf-log; no rotation when windBearing is non-finite).
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  buildStandScene,
  createAreaElevationSampler,
  createSharedPrimitives,
  fallenLogYawRad,
  mapUVFromScene,
  mapUVFromWorld,
  sceneXZFromMap,
  sceneZFromWorldZ,
  worldXZFromMap,
  worldZFromSceneZ,
} from '../../src/Ui/multi/map/view25d/geometry.js';
import { withoutWorkshopPacks } from './workshop-test-helpers.mjs';

const EPS = 1e-6;

const area = {
  areaId: 'MA-A',
  extent: { minXM: 0, minZM: 0, sideM: 40 },
  polygon: [
    { xm: 0, zm: 0 },
    { xm: 40, zm: 0 },
    { xm: 40, zm: 40 },
    { xm: 0, zm: 40 },
  ],
  groundElevations: [],
  items: [],
  planted: [],
  deadwoodLogs: [],
};

// 1. Verify right-handed coordinate conversion: xM -> +X (East), zM -> -Z (North), and exact round-trip.
const northScene = sceneXZFromMap(area, 20, 0); // v=0 -> zM=40 (North)
const southScene = sceneXZFromMap(area, 20, 40); // v=40 -> zM=0 (South)
assert.equal(northScene.x, 20);
assert.equal(northScene.z, -40, 'North (zM=40) must map to Three.js -Z (-40)');
assert.equal(southScene.x, 20);
assert.equal(southScene.z, 0, 'South (zM=0) must map to Three.js Z=0');
assert.deepEqual(mapUVFromScene(area, northScene.x, northScene.z), { u: 20, v: 0 });
assert.deepEqual(mapUVFromScene(area, southScene.x, southScene.z), { u: 20, v: 40 });
assert.equal(worldZFromSceneZ(sceneZFromWorldZ(27.5)), 27.5);
assert.deepEqual(mapUVFromWorld(area, ...Object.values(worldXZFromMap(area, 12.25, 9.75))), { u: 12.25, v: 9.75 });

const bearings = [0, 45, 90, 135, 180, 225, 270, 315];
const nonFiniteCases = [
  { id: 'DW-NULL-A', windBearing: null },
  { id: 'DW-NULL-B', windBearing: null },
  { id: 'DW-UNDEF', windBearing: undefined },
  { id: 'DW-NAN', windBearing: Number.NaN },
  { id: 'DW-INF', windBearing: Number.POSITIVE_INFINITY },
];

area.deadwoodLogs = [
  ...bearings.map((b, i) => ({
    deadwoodId: `DW-B-${b}`,
    u: 20,
    v: 20,
    ...worldXZFromMap(area, 20, 20),
    dbhCm: 24,
    heightM: 12,
    windBearing: b,
    decayStageIndex: i % 5,
  })),
  ...nonFiniteCases.map((c) => ({
    deadwoodId: c.id,
    u: 20,
    v: 20,
    ...worldXZFromMap(area, 20, 20),
    dbhCm: 24,
    heightM: 12,
    windBearing: c.windBearing,
    decayStageIndex: 0,
  })),
];

// Legacy procedural-path checks: built without the workshop deadwood / regen packs (see workshop-test-helpers.mjs).
const primitives = withoutWorkshopPacks(createSharedPrimitives());
const built = buildStandScene({ areaId: 'MA-A', visibleAreas: [area] }, primitives);

// Locate the InstancedMesh whose geometry is primitives.geometries.unitLog.
let logMesh = null;
built.rootGroup.traverse((obj) => {
  if (obj && obj.isInstancedMesh && obj.geometry === primitives.geometries.unitLog) {
    logMesh = obj;
  }
});
assert.ok(logMesh, 'unitLog InstancedMesh must exist in built stand scene');
assert.equal(logMesh.count, bearings.length + nonFiniteCases.length, 'expected exact fallen-log instance count');

// 2. Verify unitLog geometry itself has narrower tip at +X (East) and wider butt at -X (West), matching #ccf-log.
const posAttr = primitives.geometries.unitLog.getAttribute('position');
let maxRAtPosX = 0;
let maxRAtNegX = 0;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const r = Math.hypot(posAttr.getY(i), posAttr.getZ(i));
  if (x > 0.25) maxRAtPosX = Math.max(maxRAtPosX, r);
  if (x < -0.25) maxRAtNegX = Math.max(maxRAtNegX, r);
}
assert.ok(
  maxRAtPosX < maxRAtNegX,
  `unitLog tip (+X, r=${maxRAtPosX.toFixed(3)}) must be narrower than butt (-X, r=${maxRAtNegX.toFixed(3)})`
);
console.log(`LOCAL-AXIS PASS: unitLog narrow tip at +X (r=${maxRAtPosX.toFixed(3)}) < wide butt at -X (r=${maxRAtNegX.toFixed(3)})`);

const mat = new Matrix4();
const tipLocal = new Vector3(0.5, 0, 0);
const buttLocal = new Vector3(-0.5, 0, 0);

function instanceDirections(index) {
  logMesh.getMatrixAt(index, mat);
  const tipScene = tipLocal.clone().applyMatrix4(mat);
  const buttScene = buttLocal.clone().applyMatrix4(mat);
  const dX = tipScene.x - buttScene.x;
  const dZ = tipScene.z - buttScene.z;
  const len3 = Math.hypot(dX, dZ);
  assert.ok(len3 > 1.0, `log ${index} must have positive length, got ${len3}`);

  const tipUv = mapUVFromScene(area, tipScene.x, tipScene.z);
  const buttUv = mapUVFromScene(area, buttScene.x, buttScene.z);
  const du = tipUv.u - buttUv.u;
  const dv = tipUv.v - buttUv.v;
  const len2 = Math.hypot(du, dv);
  assert.ok(len2 > 1.0, `log ${index} 2D projection must have positive length, got ${len2}`);

  return {
    scene: { dX: dX / len3, dZ: dZ / len3 },
    uv: { du: du / len2, dv: dv / len2 },
  };
}

// 3. Verify all 8 compass bearings: Three.js tip direction = (sin B, -cos B) AND matches renderer-svg.js rotate(B - 90).
for (let i = 0; i < bearings.length; i++) {
  const b = bearings[i];
  const bRad = (b * Math.PI) / 180;
  const expectedSceneX = Math.sin(bRad);
  const expectedSceneZ = -Math.cos(bRad);

  // 2D SVG convention in renderer-svg.js: rotate(windBearing - 90) applied to East (1, 0) in (u=East, v=South).
  const svgRad = ((b - 90) * Math.PI) / 180;
  const expectedDu = Math.cos(svgRad);
  const expectedDv = Math.sin(svgRad);

  const yaw = fallenLogYawRad(b);
  const expectedYaw = ((90 - b) * Math.PI) / 180;
  assert.ok(Math.abs(yaw - expectedYaw) < EPS, `bearing ${b}: yaw=${yaw} expected=${expectedYaw}`);

  const actual = instanceDirections(i);
  assert.ok(
    Math.abs(actual.scene.dX - expectedSceneX) < EPS && Math.abs(actual.scene.dZ - expectedSceneZ) < EPS,
    `bearing ${b}: Three.js tip dir (${actual.scene.dX.toFixed(6)},${actual.scene.dZ.toFixed(6)}) != (sin B, -cos B)=(${expectedSceneX.toFixed(6)},${expectedSceneZ.toFixed(6)})`
  );
  assert.ok(
    Math.abs(actual.uv.du - expectedDu) < EPS && Math.abs(actual.uv.dv - expectedDv) < EPS,
    `bearing ${b}: 3D->2D (du,dv)=(${actual.uv.du.toFixed(6)},${actual.uv.dv.toFixed(6)}) != SVG (${expectedDu.toFixed(6)},${expectedDv.toFixed(6)})`
  );
  console.log(
    `PASS bearing=${String(b).padStart(3)}deg yaw=${((yaw * 180) / Math.PI).toFixed(1).padStart(6)}deg Three(X,Z)=(${actual.scene.dX.toFixed(3)}, ${actual.scene.dZ.toFixed(3)}) == (sinB,-cosB) | SVG(u,v)=(${actual.uv.du.toFixed(3)}, ${actual.uv.dv.toFixed(3)})`
  );
}

// 4. Verify non-finite defaults orient East (+X) with zero ID hashing.
for (let j = 0; j < nonFiniteCases.length; j++) {
  const c = nonFiniteCases[j];
  const yaw = fallenLogYawRad(c.windBearing);
  assert.equal(yaw, 0, `${c.id}: non-finite windBearing must default to yaw=0 (East)`);
  const actual = instanceDirections(bearings.length + j);
  assert.ok(
    Math.abs(actual.scene.dX - 1) < EPS && Math.abs(actual.scene.dZ) < EPS,
    `${c.id}: non-finite windBearing Three.js tip must point East (+1,0), got (${actual.scene.dX.toFixed(6)},${actual.scene.dZ.toFixed(6)})`
  );
  assert.ok(
    Math.abs(actual.uv.du - 1) < EPS && Math.abs(actual.uv.dv) < EPS,
    `${c.id}: non-finite windBearing 2D projection must point East (1,0), got (${actual.uv.du.toFixed(6)},${actual.uv.dv.toFixed(6)})`
  );
  console.log(
    `PASS non-finite ${c.id.padEnd(9)} (${String(c.windBearing).padEnd(9)}) yaw=   0.0deg Three(X,Z)=(${actual.scene.dX.toFixed(3)}, ${actual.scene.dZ.toFixed(3)}) | SVG(u,v)=(${actual.uv.du.toFixed(3)}, ${actual.uv.dv.toFixed(3)})`
  );
}

// 5. Verify sloped terrain normal sign under Z = -zM (elevation rising North -> normal tilts downhill toward +Z South).
const slopedArea = {
  ...area,
  groundElevations: [
    { xM: 0, zM: 0, elevationM: 10 },
    { xM: 40, zM: 0, elevationM: 16 }, // slopeX = +0.15
    { xM: 0, zM: 40, elevationM: 12 }, // slopeZ = +0.05
    { xM: 40, zM: 40, elevationM: 18 },
  ],
  deadwoodLogs: [
    { deadwoodId: 'DW-SLOPE-N', u: 20, v: 20, xM: 20, zM: 20, dbhCm: 24, heightM: 12, windBearing: 0, decayStageIndex: 0 },
  ],
};
const slopedSampler = createAreaElevationSampler(slopedArea);
const expectedNormal = new Vector3(-0.15, 1, 0.05).normalize();
assert.ok(
  slopedSampler.normal.distanceTo(expectedNormal) < EPS,
  `sloped normal ${slopedSampler.normal.toArray().join(',')} != expected ${expectedNormal.toArray().join(',')}`
);
const builtSloped = buildStandScene({ areaId: 'MA-A', visibleAreas: [slopedArea] }, primitives);
let slopedLogMesh = null;
builtSloped.rootGroup.traverse((obj) => {
  if (obj && obj.isInstancedMesh && obj.geometry === primitives.geometries.unitLog) slopedLogMesh = obj;
});
assert.ok(slopedLogMesh);
slopedLogMesh.getMatrixAt(0, mat);
const slopedDir = tipLocal.clone().applyMatrix4(mat).sub(buttLocal.clone().applyMatrix4(mat)).normalize();
assert.ok(
  Math.abs(slopedDir.dot(expectedNormal)) < EPS,
  `sloped log axis must lie perpendicular to surface normal, dot=${slopedDir.dot(expectedNormal)}`
);
console.log(`SLOPE-NORMAL PASS: normal=(${slopedSampler.normal.x.toFixed(4)}, ${slopedSampler.normal.y.toFixed(4)}, ${slopedSampler.normal.z.toFixed(4)}), log·normal=${slopedDir.dot(expectedNormal).toFixed(7)}`);

builtSloped.dispose();
built.dispose();
primitives.dispose();
console.log(`LOG-ORIENTATION PASS: ${bearings.length} finite bearings + ${nonFiniteCases.length} non-finite defaults + sloped normal verified under right-handed FR-7`);
