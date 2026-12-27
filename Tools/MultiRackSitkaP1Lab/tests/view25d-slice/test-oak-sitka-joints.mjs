// The two opaque meshes meet at a ring, not necessarily at the lowest foliage.
// Exercise the instanced morph weights and matrices actually handed to Three.js, including inspection copies.
import '../shared/fallback-tree-forms.mjs';
import assert from 'node:assert/strict';
import { Matrix4, Mesh, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { buildStandScene, createSharedPrimitives, visualHash } from '../../src/Ui/multi/map/view25d/geometry.js';
import { buildTurntableModel, createInspectionLayer } from '../../src/Ui/multi/map/view25d/turntable.js';

const shared = createSharedPrimitives();
const items = [];
const polygon = [[0, 0], [80, 0], [80, 80], [0, 80]].map(([xm, zm]) => ({ xm, zm }));
const forms = [
  ['sessile-oak', 'interior', 32, 25], ['sessile-oak', 'open', 32, 1],
  ['sitka-spruce', 'interior', 24, 35], ['sitka-spruce', 'edge', 24, 45], ['sitka-spruce', 'open', 24, 55],
];
let serial = 0;
for (const [speciesId, form, , x] of forms) {
  for (const [z, heightM, dbhCm, crownBaseM, radiusM] of [
    [20, 18, 30, 6, 2.4], [23, 6, 9, 2.28, 0.5], [44, 32, 18, 22, 1], [60, 25, 82, 2, 7],
  ]) {
    let treeId;
    do { treeId = 'JOINT-' + ++serial; } while (visualHash(treeId) % 3 !== ['interior', 'edge', 'open'].indexOf(form));
    items.push({ treeId, speciesId, status: 'Living', u: x, v: 80 - z, xM: x, zM: z, elevationM: 0,
      heightM, dbhCm, crownBaseM, radiusM, isCrop: false, standsAsSnag: false, decayStageIndex: -1 });
  }
}
const area = { areaId: 'JOINT', extent: { minXM: 0, minZM: 0, sideM: 80 }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items };
const built = buildStandScene({ areaId: area.areaId, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [area] }, shared);
const layer = built.assetLayer;
let maxGap = 0, unmorphed = 0, checks = 0;
function checkRing(trunk, crown, instance, joint, count) {
  const lower = new Mesh(trunk.geometry, trunk.material);
  trunk.getMorphAt(instance, lower);
  const a = new Matrix4(), b = new Matrix4();
  trunk.getMatrixAt(instance, a);
  crown.getMatrixAt(instance, b);
  const ring = (mesh) => {
    const pos = mesh.geometry.getAttribute('position');
    const points = [];
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - joint) > 0.0002) continue;
      const p = new Vector3().fromBufferAttribute(pos, i);
      if (!points.some((q) => p.distanceTo(q.p) < 0.0001)) points.push({ p, i });
    }
    assert.equal(points.length, count);
    return points;
  };
  const top = ring(crown);
  for (const { p, i } of ring(trunk)) {
    const match = top.find((q) => q.p.distanceTo(p) < 0.0004);
    assert.ok(match, 'corresponding vertex in the other quantised mesh');
    const target = match.p.clone().applyMatrix4(b);
    const fitted = lower.getVertexPosition(i, new Vector3()).applyMatrix4(a);
    unmorphed = Math.max(unmorphed, p.applyMatrix4(a).distanceTo(target));
    maxGap = Math.max(maxGap, fitted.distanceTo(target));
    assert.ok(maxGap < 0.001, 'joint gap in metres ' + maxGap);
  }
  checks++;
}
for (const [speciesId, form, count] of forms) {
  const wood = layer.meshes.filter((m) => m.userData.speciesId === speciesId && m.userData.growthForm === form && m.userData.primitiveRole === 'bark');
  const trunk = wood.find((m) => m.userData.node === 'Trunk');
  const crown = wood.find((m) => m.userData.node === 'Crown');
  const records = layer.records.filter((r) => r.speciesId === speciesId && r.growthForm === form);
  const joint = shared.assets.modelFor(speciesId, records[0].variant).stemJointM;
  assert.equal(trunk.count, 4);
  for (let i = 0; i < 4; i++) checkRing(trunk, crown, i, joint, count);
  layer.setHidden(new Set([records[0].treeId]));
  assert.equal(trunk.count, 3);
  checkRing(trunk, crown, 0, joint, count);
  layer.setHidden(null);

  const topFive = [records[1], records[3]].map(r => ({ treeId: r.treeId }));
  const model = buildTurntableModel({ items, competition: { targetTreeId: records[0].treeId, topFive } }, records[0].treeId);
  const inspection = createInspectionLayer({ model, proposedIds: topFive.map(t => t.treeId), assetRecords: layer.records, modelFor: shared.assets.modelFor });
  inspection.setFaded([records[3].treeId]);
  const copies = (root, geometry) => root.children.filter((m) => m.geometry === geometry && m.count > 0);
  checkRing(copies(inspection.group, trunk.geometry)[0], copies(inspection.group, crown.geometry)[0], 0, joint, count);
  const [stems] = copies(inspection.ghostScene, trunk.geometry);
  assert.equal(stems.count, 2, 'near and distant draft rivals');
  const seen = new Set();
  for (let i = 0; i < stems.count; i++) {
    const matrix = new Matrix4();
    stems.getMatrixAt(i, matrix);
    const record = records.find(r => r.trunkMatrix[14] === matrix.elements[14]);
    assert.ok(record === records[1] || record === records[3]);
    seen.add(record.treeId);
    const fit = { morphTargetInfluences: [0, 0, 0] };
    stems.getMorphAt(i, fit);
    assert.deepEqual(fit.morphTargetInfluences, record.stemMorph.morphTargetInfluences.map(Math.fround));
    checkRing(stems, copies(inspection.ghostScene, crown.geometry)[0], i, joint, count);
  }
  assert.equal(seen.size, 2);
  inspection.dispose();
}
assert.ok(unmorphed > 1, 'fixture detects detached stems without the fit');
assert.equal(checks, 40);
built.dispose();
shared.dispose();
console.log('STEM JOINTS PASS: ' + checks + ' rings, maximum gap ' + maxGap.toFixed(6) + ' m, unfitted ' + unmorphed.toFixed(3) + ' m');
