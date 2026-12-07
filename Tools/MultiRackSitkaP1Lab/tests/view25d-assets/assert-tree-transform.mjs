import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

export function assertTreeTransform(trunk, crown, ref, item, dims) {
  const { heightM: H, dbhM: D, crownRadiusM: R, crownBaseM: B, groundY } = dims;
  const trunkMatrix = new Matrix4().fromArray(trunk);
  const crownMatrix = new Matrix4().fromArray(crown);
  const trunkScale = new Vector3().setFromMatrixScale(trunkMatrix);
  const crownScale = new Vector3().setFromMatrixScale(crownMatrix);
  const foot = new Vector3(item.xM, groundY, -item.zM);
  const trunkAxis = new Vector3().setFromMatrixColumn(trunkMatrix, 1).normalize();
  const crownAxis = new Vector3().setFromMatrixColumn(crownMatrix, 1).normalize();
  const offsetAlongStem = (height) => foot.clone().addScaledVector(trunkAxis, height);
  const transform = (matrix, height) => new Vector3(0, height, 0).applyMatrix4(matrix);
  const localRadiusX = crownScale.x * ref.crownRadiusM;
  const localRadiusZ = crownScale.z * ref.crownRadiusM;
  const errors = [
    transform(trunkMatrix, 0).distanceTo(foot),
    transform(trunkMatrix, ref.heightM).distanceTo(offsetAlongStem(H)),
    Math.abs(trunkScale.x * ref.dbhM - D),
    Math.abs(trunkScale.z * ref.dbhM - D),
    transform(crownMatrix, ref.crownBaseM).distanceTo(offsetAlongStem(B)),
    transform(crownMatrix, ref.heightM).distanceTo(offsetAlongStem(H)),
    trunkAxis.distanceTo(crownAxis),
    Math.abs(localRadiusX / R * (localRadiusZ / R) - 1),
  ];
  for (const axis of [0, 2]) {
    const stemDirection = new Vector3().setFromMatrixColumn(trunkMatrix, axis).normalize();
    const crownDirection = new Vector3().setFromMatrixColumn(crownMatrix, axis).normalize();
    errors.push(stemDirection.distanceTo(crownDirection));
  }
  const maxError = Math.max(...errors);
  assert.ok(maxError < 1e-5, item.treeId + ' local dimensions, shared orientation and crown attachment: ' + maxError);
  const tilt = Math.atan2(Math.hypot(trunkAxis.x, trunkAxis.z), trunkAxis.y);
  assert.ok(tilt <= Math.PI / 90 + 1e-7, item.treeId + ' stem leans by at most 2 degrees');
  for (const radius of [localRadiusX, localRadiusZ]) {
    assert.ok(Math.abs(radius / R - 1) <= 0.05 + 1e-7, item.treeId + ' local radius within 5% of engine radius');
  }
  return maxError;
}
