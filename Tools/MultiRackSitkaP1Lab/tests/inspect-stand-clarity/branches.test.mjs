// Branches uses engine records for both the wood and the marks. No browser required.
import assert from 'node:assert/strict';
import { buildTurntableModel, createInspectionLayer, createStandTreeHider, inspectOverlayMarkup, nearestTreeAt } from '../../src/Ui/multi/map/view25d/turntable.js';
import { BoxGeometry, InstancedMesh, Matrix4, MeshLambertMaterial } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

const tree = (treeId, xM, extra = {}) => ({ treeId, xM, zM: 4, speciesId: 'sessile-oak', elevationM: 0,
  dbhCm: 32, heightM: 16, crownBaseM: 6, radiusM: 2.37, status: 'Living', ...extra });
const rivals = ['a', 'b', 'c', 'd', 'e'];
const items = [tree('focus', 0, { speciesId: 'beech' }), ...rivals.map((id, i) => tree(id, -1 - i)),
  tree('crop', 3, { isCrop: true }), tree('habitat', 4, { isHabitat: true }), tree('plain', 5),
  tree('candidate', 8), tree('edge', 10), tree('outside', 14)];
const frame = { items, competition: { targetTreeId: 'focus',
  topFive: rivals.map((treeId, i) => ({ treeId, sharePercent: 19 - i })) } };
const atRadius = neighbourRadiusM => buildTurntableModel(frame, 'focus', { neighbourRadiusM });
const model = atRadius();
const original = JSON.stringify({ frame, model });
for (const [radius, expected, count] of [[-1, 5, 3], [undefined, 8, 4], [15, 10, 5]]) {
  const view = atRadius(radius);
  assert.equal(view.neighbourRadiusM, expected);
  assert.equal(view.neighbours.length, count);
  assert.deepEqual(view.competitors.map(c => c.treeId), rivals);
}

const primitive = (node, role) => ({ node, role, geometry: new BoxGeometry(), material: new MeshLambertMaterial({ name: role }) });
const trunk = primitive('Trunk', 'bark'), fork = primitive('Crown', 'bark'), leaves = primitive('Crown', 'foliage');
const stand = new InstancedMesh(trunk.geometry, trunk.material, items.length);
stand.userData.lookup = items;
const assetRecords = items.map((t, i) => {
  const m = new Matrix4().makeTranslation(t.xM, 0, -t.zM);
  stand.setMatrixAt(i, m);
  return { treeId: t.treeId, speciesId: t.speciesId, variant: 'adult', trunkMatrix: m.toArray(),
    crownMatrix: m.setPosition(t.xM, 6, -t.zM).toArray(), barkColor: [1, 1, 1] };
});
const open = options => createInspectionLayer({ model, assetRecords, standBatches: [], groundAt: () => 0, sceneZ: z => -z,
  modelFor: species => ({ primitives: species === 'beech' ? [trunk, leaves] : [trunk, fork, leaves] }), ...options });
const layer = open();
const cuts = layer.group.getObjectByName('raised-stumps');
assert.equal(layer.blowUp, 1);
assert.deepEqual(layer.stats().woodIds.sort(), ['focus', ...rivals].sort());
assert.equal(layer.stats().ghostTrees, 0);
assert.ok(!layer.group.children.some(o => o.geometry === leaves.geometry));
for (const [part, count] of [[trunk, 6], [fork, 5]]) {
  const meshes = layer.group.children.filter(o => o.geometry === part.geometry);
  assert.equal(meshes.reduce((n, o) => n + o.count, 0), count);
  for (const o of meshes) assert.ok(!o.material.transparent && o.material.opacity === 1);
}
assert.equal(layer.overlayItems()[0].crownMesh[0].geometry, trunk.geometry);
assert.equal(cuts.count, 4);
assert.ok(cuts.material.every(m => !m.transparent && m.depthWrite && m.opacity === 1));
assert.deepEqual(layer.overlayItems().filter(i => i.selected).map(i => i.treeId).sort(), ['crop', 'habitat']);
for (const it of layer.overlayItems()) {
  const t = items.find(t => t.treeId === it.treeId);
  assert.deepEqual([it.x, it.z], [t.xM, -t.zM]);
}
const readings = l => l.overlayItems().map(t => [t.treeId, t.rank, t.sharePercent, t.radiusM, t.heightM, t.dbhCm, t.lightRange]);
const spread = open({ blowUp: 4, cropCandidateIds: new Set(['a', 'candidate']), crownRings: false });
assert.equal(spread.blowUp, 3);
assert.ok(spread.shiftOf('a') && !spread.shiftOf('focus'));
assert.deepEqual(readings(spread), readings(layer));
assert.ok(!spread.ringKeys.includes('ordinary'));
const yellow = spread.group.children.filter(o => o.material?.name === 'inspection-rim-potentialCrop');
assert.equal(yellow.length, 2);
for (const rim of yellow) {
  const t = spread.overlayItems().find(it => it.treeId === rim.userData.treeId);
  const a = rim.geometry.attributes.position;
  assert.equal(rim.material.color.getHexString(), 'ffc23d');
  for (let i = 0; i < a.count; i++) assert.ok(Math.abs(Math.hypot(a.getX(i) - t.x, a.getZ(i) - t.z) - 2.37) < .0001);
}
for (const [height, show, expected] of [[-2, true, 0], [1, true, 1], [4, true, 3], [2, false, 2]]) {
  const l = open({ stumpHeightM: height, showStumps: show, blowUp: 0 });
  assert.equal(l.blowUp, 1);
  assert.equal(l.stats().stumpHeightM, expected);
  assert.ok(l.coveredTreeIds().has('plain'));
  const raised = l.group.getObjectByName('raised-stumps');
  assert.equal(raised?.count || 0, show && expected ? 4 : 0);
  assert.equal(l.group.children.filter(o => o.name === 'ground-stump').length, show && !expected ? 4 : 0);
  if (raised) assert.ok(Math.abs(raised.instanceMatrix.array[5] - .1 - expected) < .0001);
  l.dispose();
}
const before = stand.instanceMatrix.array.slice();
const hider = createStandTreeHider({ standBatches: [stand] });
layer.setFaded(['outside']);
assert.equal(hider.setHidden(layer.coveredTreeIds()), 11);
assert.notDeepEqual(stand.instanceMatrix.array, before);
assert.equal(hider.restore(), true);
assert.deepEqual(stand.instanceMatrix.array, before);
for (const l of [spread, layer]) {
  const live = l.stats().liveResources;
  assert.ok(live > 0);
  l.dispose();
  l.dispose();
  assert.deepEqual([l.stats().liveResources, l.stats().released, l.stats().failedReleases], [0, live, 0]);
}
assert.equal(JSON.stringify({ frame, model }), original);
console.log('PASS Branches wood, stumps, marks, spread, radius, rings, disposal and stand restoration');

// A multi-part stem ends below two separated forks. Another stem shows through their gap.
for (const crownBaseM of [0, null]) {
  const trees = [tree('focus', 4), tree('front', 0, { crownBaseM }), tree('behind', 0, { zM: 6, crownBaseM })];
  const model = buildTurntableModel({ items: trees, competition: { targetTreeId: 'focus',
    topFive: [{ treeId: 'front' }, { treeId: 'behind' }] } }, 'focus');
  const box = (node, x, height) => ({ node, role: 'bark', material: trunk.material,
    geometry: new BoxGeometry(.3, height, .3).translate(x, height / 2, 0) });
  const test = open({ model, assetRecords: trees.map(t => ({ treeId: t.treeId, speciesId: t.treeId, barkColor: [1, 1, 1],
    trunkMatrix: new Matrix4().makeTranslation(t.xM, 0, -t.zM).toArray(),
    crownMatrix: new Matrix4().makeTranslation(t.xM, 6, -t.zM).toArray() })),
    modelFor: id => ({ primitives: id === 'front'
      ? [box('Trunk', 0, 6), box('Crown', -1, 5), box('Crown', 1, 5), leaves]
      : [box('Trunk', 0, 12), leaves] }) });
  const project = (x, y, z) => ({ x: 300 + 30 * x, y: 500 - 30 * y, depth: -z / 100 });
  const { targets } = inspectOverlayMarkup({ items: test.overlayItems(), project, pxPerM: 30 });
  for (const [x, h, expected] of [[0, 1, 'front'], [0, 5, 'front'], [-1, 9, 'front'], [1, 8, 'front'], [0, 8, 'behind'], [.6, 8, null]]) {
    const p = project(x, h, 0);
    for (const solidOnly of [false, true]) assert.equal(nearestTreeAt(targets, p.x, p.y, { solidOnly }), expected);
  }
  test.dispose();
}
console.log('PASS picking stems and separate forks, including gaps, at zero and absent crown base');

const large = buildTurntableModel({ ...frame, items: items.map(t =>
  ['plain', 'edge'].includes(t.treeId) ? { ...t, dbhCm: 52 } : t) }, 'focus');
assert.ok(large.neighbours.some(t => t.treeId === 'plain') && large.ringTrees.some(t => t.treeId === 'edge'));
for (const cropOverlay of [false, true]) {
  const view = open({ model: large, cropOverlay });
  const rims = view.group.children.filter(o => o.material?.name === 'inspection-rim-large');
  assert.deepEqual(rims.map(o => o.userData.treeId).sort(), cropOverlay ? [] : ['edge', 'plain']);
  assert.equal(view.ringKeys.includes('large'), !cropOverlay);
  view.dispose();
}
console.log('PASS Crop hides large rings inside and outside the radius even without a nearby candidate');
