#!/usr/bin/env node
// Deterministic unit assertion for 2.5D fallen-log bearing -> yaw orientation against 2D SVG convention
// (map/renderer-svg.js: rotate(windBearing - 90) on an east-pointing #ccf-log; no rotation when windBearing is non-finite).
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { buildStandScene, createSharedPrimitives, fallenLogYawRad, mapUVFromWorld, worldXZFromMap } from '../../src/Ui/multi/map/view25d/geometry.js';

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

const primitives = createSharedPrimitives();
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

// Verify unitLog geometry itself has narrower tip at +X (East) and wider butt at -X (West), matching #ccf-log.
const posAttr = primitives.geometries.unitLog.getAttribute('position');
let maxRAtPosX = 0;
let maxRAtNegX = 0;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const r = Math.hypot(posAttr.getY(i), posAttr.getZ(i));
  if (x > 0.25) maxRAtPosX = Math.max(maxRAtPosX, r);
  if (x < -0.25) maxRAtNegX = Math.max(maxRAtNegX, r);
}
assert.ok(maxRAtPosX < maxRAtNegX, `unitLog tip (+X, r=${maxRAtPosX.toFixed(3)}) must be narrower than butt (-X, r=${maxRAtNegX.toFixed(3)})`);

const EPS = 1e-6;
const mat = new Matrix4();
const tipLocal = new Vector3(0.5, 0, 0);
const buttLocal = new Vector3(-0.5, 0, 0);

function instanceUvDir(index) {
  logMesh.getMatrixAt(index, mat);
  const tipWorld = tipLocal.clone().applyMatrix4(mat);
  const buttWorld = buttLocal.clone().applyMatrix4(mat);
  const tipUv = mapUVFromWorld(area, tipWorld.x, tipWorld.z);
  const buttUv = mapUVFromWorld(area, buttWorld.x, buttWorld.z);
  const du = tipUv.u - buttUv.u;
  const dv = tipUv.v - buttUv.v;
  const len = Math.hypot(du, dv);
  assert.ok(len > 1.0, `log ${index} must have positive length, got ${len}`);
  return { du: du / len, dv: dv / len };
}

for (let i = 0; i < bearings.length; i++) {
  const b = bearings[i];
  // 2D SVG convention in renderer-svg.js: rotate(windBearing - 90) applied to East (1, 0) in (u=East, v=South).
  const svgRad = ((b - 90) * Math.PI) / 180;
  const expectedDu = Math.cos(svgRad);
  const expectedDv = Math.sin(svgRad);

  const yaw = fallenLogYawRad(b);
  assert.ok(Math.abs(yaw - svgRad) < EPS, `bearing ${b}: yaw=${yaw} expected=${svgRad}`);

  const actual = instanceUvDir(i);
  assert.ok(
    Math.abs(actual.du - expectedDu) < EPS && Math.abs(actual.dv - expectedDv) < EPS,
    `bearing ${b}: 3D projected (du,dv)=(${actual.du.toFixed(6)},${actual.dv.toFixed(6)}) != 2D SVG (${expectedDu.toFixed(6)},${expectedDv.toFixed(6)})`
  );
  console.log(`PASS bearing=${String(b).padStart(3)}deg yaw=${(yaw * 180 / Math.PI).toFixed(1)}deg 3D->2D=(${actual.du.toFixed(3)}, ${actual.dv.toFixed(3)}) == SVG=(${expectedDu.toFixed(3)}, ${expectedDv.toFixed(3)})`);
}

for (let j = 0; j < nonFiniteCases.length; j++) {
  const c = nonFiniteCases[j];
  const yaw = fallenLogYawRad(c.windBearing);
  assert.equal(yaw, 0, `${c.id}: non-finite windBearing must default to yaw=0 (matching 2D SVG east-west default)`);
  const actual = instanceUvDir(bearings.length + j);
  assert.ok(
    Math.abs(actual.du - 1) < EPS && Math.abs(actual.dv) < EPS,
    `${c.id}: non-finite windBearing must orient east (1,0), got (${actual.du.toFixed(6)},${actual.dv.toFixed(6)})`
  );
  console.log(`PASS non-finite ${c.id} (${String(c.windBearing)}) yaw=0.0deg 3D->2D=(${actual.du.toFixed(3)}, ${actual.dv.toFixed(3)}) == SVG default (1.000, 0.000)`);
}

built.dispose();
primitives.dispose();
console.log(`LOG-ORIENTATION PASS: ${bearings.length} finite bearings + ${nonFiniteCases.length} non-finite defaults verified against 2D SVG convention`);
