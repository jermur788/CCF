#!/usr/bin/env node
// Asset-derived equivalent of tests/view25d-slice/test-log-orientation.mjs (which stays unchanged and keeps covering the
// procedural unitLog used by fallback species): for the supplied Sitka spruce / sessile oak / European beech fallen-log
// assets, verify
// - the asset geometry keeps the contract axis: 6 m reference length along local X, midpoint origin, narrow tip at +X;
// - all 8 compass bearings: Three.js tip direction is (sin B, -cos B); non-finite bearings default to east;
// - instance length = authoritative-derived log length, butt radius = log radius, midpoint at the log position, resting
//   offset = existing butt radius x 0.92;
// - on the synthetic slope the log axis lies in the ground plane (perpendicular to the surface normal).
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  ASSET_SPECIES,
  buildStandScene,
  createAreaElevationSampler,
  createSharedPrimitives,
  fallenLogYawRad,
  worldXZFromMap,
} from '../../src/Ui/multi/map/view25d/geometry.js';
import { withoutWorkshopPacks } from '../view25d-slice/workshop-test-helpers.mjs';

const EPS = 1e-6;
let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const primitives = createSharedPrimitives();
assert.ok(primitives.assets.ready, 'assets ready');
// V2 deadwood fallen-log assets cover the three headline species; Scots pine living trees use the PINE payload while pine deadwood stays procedural.
const DEADWOOD_ASSET_SPECIES = ASSET_SPECIES.filter((sp) => Boolean(primitives.assets.deadwoodFor(sp, 'fallen-log')));
ok(JSON.stringify(DEADWOOD_ASSET_SPECIES) === JSON.stringify(['sitka-spruce', 'sessile-oak', 'beech']) &&
  primitives.assets.deadwoodFor('scots-pine', 'fallen-log') === null,
  'V2 fallen-log deadwood assets cover sitka-spruce / sessile-oak / beech; scots-pine deadwood stays procedural');

// 1. Asset geometry axis contract.
for (const sp of DEADWOOD_ASSET_SPECIES) {
  const model = primitives.assets.deadwoodFor(sp, 'fallen-log');
  const ref = model.reference;
  const bark = model.primitives.find((p) => p.role === 'bark').geometry.getAttribute('position');
  let minX = Infinity, maxX = -Infinity, rTip = 0, rButt = 0;
  for (let i = 0; i < bark.count; i++) {
    const x = bark.getX(i);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    const r = Math.hypot(bark.getY(i), bark.getZ(i));
    if (x > 2.95) rTip = Math.max(rTip, r);
    if (x < -2.95) rButt = Math.max(rButt, r);
  }
  ok(Math.abs(maxX - minX - 6) < 1e-3 && Math.abs(maxX + minX) < 1e-3 && Math.abs(ref.lengthM - 6) < 1e-3 && rTip < rButt &&
    Math.abs(rButt - ref.buttRadiusM) < 1e-3,
    `${sp} fallen-log asset: 6 m along X (x ${minX.toFixed(3)}..${maxX.toFixed(3)}), midpoint origin, narrow tip +X (r=${rTip.toFixed(3)}) < butt -X (r=${rButt.toFixed(3)})`);
}

const area = {
  areaId: 'MA-A',
  extent: { minXM: 0, minZM: 0, sideM: 40 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }],
  groundElevations: [],
  items: [],
  planted: [],
  deadwoodLogs: [],
};
const bearings = [0, 45, 90, 135, 180, 225, 270, 315];
const nonFinite = [null, undefined, Number.NaN, Number.POSITIVE_INFINITY];
const logs = [];
for (const sp of DEADWOOD_ASSET_SPECIES) {
  bearings.forEach((b, i) => logs.push({ deadwoodId: `DW-${sp}-${b}`, speciesId: sp, u: 20, v: 20, ...worldXZFromMap(area, 20, 20), dbhCm: 24 + i, heightM: 12 + i, windBearing: b, decayStageIndex: i % 5 }));
  nonFinite.forEach((b, i) => logs.push({ deadwoodId: `DW-${sp}-NF${i}`, speciesId: sp, u: 20, v: 20, ...worldXZFromMap(area, 20, 20), dbhCm: 24, heightM: 12, windBearing: b, decayStageIndex: 0 }));
}
area.deadwoodLogs = logs;
const workshopBuilt = buildStandScene({ areaId: 'MA-A', visibleAreas: [area] }, primitives);
ok(workshopBuilt.counts.workshopLogs === logs.length && workshopBuilt.counts.fallenLogs === logs.length,
  `default build routes all ${logs.length} headline-species fallen logs through the workshop deadwood pack`);
workshopBuilt.dispose();
const v2Primitives = withoutWorkshopPacks(primitives);
const built = buildStandScene({ areaId: 'MA-A', visibleAreas: [area] }, v2Primitives);

function logMeshes(b, sp) {
  const out = [];
  b.rootGroup.traverse((o) => { if (o.isInstancedMesh && o.name.startsWith('fallen-log:' + sp + ':')) out.push(o); });
  return out;
}
ok(built.counts.assetLogs === logs.length && built.counts.fallenLogs === logs.length,
  `every headline-species fallen log is drawn from the asset (${built.counts.assetLogs}/${logs.length})`);
ok(DEADWOOD_ASSET_SPECIES.every((sp) => logMeshes(built, sp).length === 2 && logMeshes(built, sp).every((m) => !built.pickableTreeMeshes.includes(m))),
  'per species: bark + cut-end batches, not pickable (fallen logs were never pickable)');

const mat = new Matrix4();
const expectedLength = (log) => Math.min(12.0, Math.max(2.2, log.heightM * 0.52));
const expectedRadius = (log) => Math.max(0.09, (log.dbhCm / 100) * 0.48);
let checked = 0;
for (const sp of DEADWOOD_ASSET_SPECIES) {
  const mesh = logMeshes(built, sp).find((m) => m.userData.role === 'asset');
  const ref = primitives.assets.deadwoodFor(sp, 'fallen-log').reference;
  const spLogs = logs.filter((l) => l.speciesId === sp);
  spLogs.forEach((log, i) => {
    mesh.getMatrixAt(i, mat);
    const tip = new Vector3(ref.lengthM / 2, 0, 0).applyMatrix4(mat);
    const butt = new Vector3(-ref.lengthM / 2, 0, 0).applyMatrix4(mat);
    const mid = new Vector3(0, 0, 0).applyMatrix4(mat);
    const side = new Vector3(0, ref.buttRadiusM, 0).applyMatrix4(mat).sub(mid);
    const dX = tip.x - butt.x, dZ = tip.z - butt.z;
    const len = Math.hypot(dX, dZ);
    const b = Number.isFinite(log.windBearing) ? log.windBearing : null;
    const ex = b === null ? 1 : Math.sin((b * Math.PI) / 180);
    const ez = b === null ? 0 : -Math.cos((b * Math.PI) / 180);
    assert.ok(Math.abs(dX / len - ex) < EPS && Math.abs(dZ / len - ez) < EPS, `${log.deadwoodId} tip direction`);
    assert.ok(Math.abs(len - expectedLength(log)) < 1e-5, `${log.deadwoodId} length ${len}`);
    assert.ok(Math.abs(side.length() - expectedRadius(log)) < 1e-6, `${log.deadwoodId} butt radius`);
    // Instance matrices are Float32 (about 2e-6 m resolution at 20 m), hence the 1e-5 m position tolerance.
    assert.ok(Math.abs(mid.x - log.xM) < 1e-5 && Math.abs(mid.z + log.zM) < 1e-5 && Math.abs(mid.y - expectedRadius(log) * 0.92) < 1e-5, `${log.deadwoodId} midpoint + rest offset`);
    if (b === null) assert.equal(fallenLogYawRad(log.windBearing), 0);
    checked += 1;
  });
}
ok(checked === logs.length,
  `${checked} asset logs: tip = (sin B, -cos B) for 8 bearings x 3 species, SVG rotate(B - 90) correspondence, non-finite -> East, length/radius/midpoint/rest offset exact`);

// 2. Slope alignment.
const sloped = {
  ...area,
  groundElevations: [
    { xM: 0, zM: 0, elevationM: 10 },
    { xM: 40, zM: 0, elevationM: 16 },
    { xM: 0, zM: 40, elevationM: 12 },
    { xM: 40, zM: 40, elevationM: 18 },
  ],
  deadwoodLogs: DEADWOOD_ASSET_SPECIES.map((sp, i) => ({ deadwoodId: 'DW-SLOPE-' + sp, speciesId: sp, u: 20, v: 20, xM: 20, zM: 20, dbhCm: 24, heightM: 12, windBearing: 0 + i * 70, decayStageIndex: 0 })),
};
const normal = createAreaElevationSampler(sloped).normal;
const builtSloped = buildStandScene({ areaId: 'MA-A', visibleAreas: [sloped] }, v2Primitives);
let maxDot = 0;
for (const sp of DEADWOOD_ASSET_SPECIES) {
  const mesh = logMeshes(builtSloped, sp)[0];
  const ref = primitives.assets.deadwoodFor(sp, 'fallen-log').reference;
  mesh.getMatrixAt(0, mat);
  const dir = new Vector3(ref.lengthM / 2, 0, 0).applyMatrix4(mat).sub(new Vector3(-ref.lengthM / 2, 0, 0).applyMatrix4(mat)).normalize();
  maxDot = Math.max(maxDot, Math.abs(dir.dot(normal)));
}
ok(maxDot < EPS, `sloped asset logs lie in the ground plane (max |axis . normal| = ${maxDot.toExponential(2)})`);

builtSloped.dispose();
built.dispose();
primitives.dispose();
console.log(`ASSET-LOG-ORIENTATION PASS: ${passed} assertions`);
