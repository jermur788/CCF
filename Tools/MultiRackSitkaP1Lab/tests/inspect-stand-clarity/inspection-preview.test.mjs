// Small, fixed camera and mesh fixtures for picking. The live preview uses the builder's trees.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTurntableModel, createInspectionLayer, inspectOverlayMarkup, nearestTreeAt } from '../../src/Ui/multi/map/view25d/turntable.js';
import { previewRadius, iceBlue } from '../../src/Ui/multi/map/view25d/inspection-preview.js';
import { decodeTreesPayload } from '../../src/Ui/multi/map/view25d/geometry.js';
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Matrix4, MeshLambertMaterial, SRGBColorSpace } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

const viewport = { width: 900, height: 600, left: 0, right: 0, top: 0, bottom: 0 };
const side = (x, y, z) => ({ x: 450 + x * 20, y: 450 - y * 20, depth: -z / 100 });
const down = (x, y, z) => ({ x: 450 + x * 20, y: 300 + z * 20, depth: -y / 100 });
const part = (y, z, leaf) => ({ geometry: new BoxGeometry(4, 3, 1), matrix: new Matrix4().makeTranslation(0, y, z), leaf });
const focal = { treeId: 'oak', role: 'focal', x: 0, y: 0, z: 2, heightM: 15, crownBaseM: 4, radiusM: 3, dbhCm: 32,
  crownMesh: [part(9, 2, true)] };
const rival = { ...focal, treeId: 'beech', role: 'rival', rank: 1, z: -2, heightM: 11, radiusM: 1, crownMesh: [part(9, -2, true)] };
function render(mode, items, options = {}) {
  const preview = { mode, outline: 'ink', rings: true, ...options };
  return inspectOverlayMarkup({ items, preview, project: side, pxPerM: 20, viewport });
}

test('Branches picks bare wood, leaves the space between branches open and keeps draft badges reversible', () => {
  const tree = { ...focal, crownMesh: [part(5,2,false), part(9,2,true), part(13,2,false)] };
  const other = { ...rival, crownMesh: [part(9,-2,false)] };
  const { targets, markup } = render('E', [tree, other]);
  assert.equal(nearestTreeAt(targets, 473, 190), 'oak');
  assert.equal(nearestTreeAt(targets, 473, 270), 'beech');
  assert.equal(nearestTreeAt(targets, 473, 310), null);
  assert.doesNotMatch(markup, /<polygon/);
  const draft = render('E', [tree, { ...other, felled: true }]).targets;
  assert.equal(nearestTreeAt(draft, 473, 270), null);
  assert.equal(nearestTreeAt(draft, draft[1].badge.x, draft[1].badge.y), 'beech');
});

test('D keeps distant white rings unfilled with a bright stroke and dark edge at eye level', () => {
  const neighbour = { ...rival, treeId: 'other', role: 'ordinary', x: 14, floor: [[13,0,0],[14,0,1],[15,0,0]] };
  const { markup } = inspectOverlayMarkup({ items: [focal, neighbour], viewport, pxPerM: 20, project: down,
    preview: { mode: 'D', low: true, rings: true, outline: 'ink' } });
  assert.match(markup, /data-footprint="open" opacity="0.68"/);
  assert.match(markup, /fill="none" stroke="#09201c" stroke-opacity="0.95"/);
  assert.match(markup, /fill="none" fill-opacity=".19" stroke="#ffffff" stroke-width="1.9"/);
});

test('Branches keeps full wood on focal and ranked trees, and only trunks on neighbours and blockers', () => {
  const items = [0,1,2,3,8].map(i => ({treeId: 't' + i, status: 'Living', heightM: 15, crownBaseM: 4+i,
    radiusM: 2, dbhCm: 21, xM: 2*i, zM: 0 }));
  const competition = {targetTreeId:'t0', topFive: [{treeId:'t1'}, {treeId:'t2'}]};
  const model = buildTurntableModel({items, competition}, 't0');
  const assetRecords = items.map(t => ({
    treeId: t.treeId, dims: t, trunkMatrix: new Matrix4().makeTranslation(t.xM, 0, 0).toArray(),
    crownMatrix: new Matrix4().toArray(), barkColor: [1,1,1], foliageColor: [1,1,1],
  }));
  const primitives = ['trunk','branch','foliage'].map(role => ({ role, node: role === 'trunk' ? 'Trunk' : 'Crown',
    geometry: new BoxGeometry(1,10,1), material: new MeshLambertMaterial() }));
  primitives.forEach(p => { p.geometry.name = p.role; });
  const bare = createInspectionLayer({model, assetRecords, modelFor: () => ({primitives}), proposedIds: ['t2'],
    preview: {mode: 'E', outline: 'ink', rings: true} });
  bare.setFaded(new Set(['t8']));
  const count = (scene, part) => scene.children.filter(m => m.geometry?.name === primitives[part].role)
    .reduce((n,m) => n + m.count, 0);
  assert.deepEqual([0,1,2].map(part => count(bare.group, part)), [2,2,0]);
  for (const scene of [bare.ghostScene, bare.ghostIdScene]) {
    assert.deepEqual([0,1,2].map(part => count(scene, part)), [3,3,0]);
  }
  for (const neighbourTrunks of [true, false, true]) {
    bare.updatePreview({ mode: 'E', neighbourTrunks });
    bare.setFaded(new Set(['t8']));
    for (const scene of [bare.ghostScene, bare.ghostIdScene]) {
      const shown = role => scene.children.filter(m => m.geometry?.name === role && m.geometry.drawRange.count > 0)
        .reduce((n,m) => n + m.count, 0);
      // Only the draft rival retains branches in the ghost passes.
      assert.equal(shown('trunk'), neighbourTrunks ? 3 : 1);
      assert.equal(shown('branch'), 1);
    }
    assert.equal(bare.coveredTreeIds().size, 5);
    assert.ok(primitives.every(p => p.geometry.drawRange.count === Infinity));
  }
  assert.ok(bare.overlayItems().every(t => !t.crownPoints));
  assert.equal(bare.overlayItems()[1].crownMesh[0].geometry, primitives[1].geometry);
  assert.equal(bare.coveredTreeIds().size, 5);
  const uniforms = bare.group.getObjectByName('inspection-ghost-composite').material.uniforms;
  assert.equal(uniforms.uBareWood.value, true);
  assert.equal(uniforms.uIceColor.value.getHexString(), '8fe3ff');
  for (const [shade, hex] of [[0,'00455c'], [50,'29c9ff'], [100,'f5fcff']]) {
    bare.updatePreview({ mode: 'E', outline: 'ivory', shade });
    assert.equal(uniforms.uIceColor.value.getHexString(), hex);
    assert.equal(bare.overlayItems()[1].crownMesh[0].geometry, primitives[1].geometry);
  }
  bare.dispose();
  assert.equal(bare.stats().failedReleases, 0);
  for (const p of primitives) { p.geometry.dispose(); p.material.dispose(); }
});

test('Solid neighbour stumps follow terrain and DBH without cutting the focal tree or rivals', () => {
  const items = [0,1,2].map(i => ({treeId: 't' + i, status: 'Living', heightM: 15, crownBaseM: 5,
    radiusM: 2, dbhCm: 32, xM: 2*i, zM: 0 }));
  const competition = {targetTreeId:'t0', topFive: [{treeId:'t1'}]};
  const model = buildTurntableModel({items, competition}, 't0');
  const layer = createInspectionLayer({model, groundAt: x => x / 2, preview: {mode: 'E'}});
  const ground = layer.group.getObjectByName('ground-stumps');
  const tall = layer.group.getObjectByName('raised-stumps');
  assert.equal(ground.children.length, 1);
  assert.equal(tall.count, 1);
  assert.ok(!tall.visible && !ground.visible);
  layer.updatePreview({neighbourStyle: 'stumps', stumpHeightM: 0});
  assert.ok(!tall.visible && ground.visible);
  const face = ground.children[0];
  assert.equal(face.material.transparent, false);
  const pos = face.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getY(i) - pos.getX(i)/2 - .025) < 1e-6);
  layer.updatePreview({neighbourStyle: 'stumps'});
  assert.ok(tall.visible && !ground.visible);
  assert.ok(tall.material.every(m => !m.transparent && m.opacity === 1));
  const matrix = new Matrix4();
  tall.getMatrixAt(0, matrix);
  assert.ok(Math.abs(matrix.elements[0] - .16) < 1e-6);
  assert.ok(Math.abs(matrix.elements[13] + matrix.elements[5] - 3) < 1e-6);
  for (const height of [0.1, 1.7, 3, 1]) {
    layer.updatePreview({neighbourStyle: 'stumps', stumpHeightM: height});
    tall.getMatrixAt(0, matrix);
    assert.ok(Math.abs(matrix.elements[13] + matrix.elements[5] - (2 + height)) < 1e-6);
    assert.ok(Math.abs(matrix.elements[0] - .16) < 1e-6);
  }
  layer.updatePreview({neighbourStyle: 'stumps', neighbourTrunks: false});
  assert.ok(!tall.visible && !ground.visible);
  layer.dispose();
});

test('Branches can pick a beech fork above the stem joint when all wood shares the trunk mesh', () => {
  const tree = { treeId: 'beech', status: 'Living', heightM: 15, crownBaseM: 4, radiusM: 2, dbhCm: 21, xM: 0, zM: 0 };
  const model = buildTurntableModel({items: [tree]}, tree.treeId);
  const wood = new BoxGeometry(1, 1, 1).translate(1.5, 9, 0);
  const material = new MeshLambertMaterial();
  const assetRecords = [{ treeId: tree.treeId, dims: tree, trunkMatrix: new Matrix4().toArray(), barkColor: [1,1,1] }];
  const modelFor = () => ({ primitives: [{ role: 'bark', node: 'Trunk', geometry: wood, material },
    { role: 'foliage', node: 'Crown' }] });
  const layer = createInspectionLayer({ model, assetRecords, modelFor, preview: { mode: 'E' } });
  const { targets } = render('E', layer.overlayItems());
  assert.equal(nearestTreeAt(targets, 480, 270), 'beech');
  assert.equal(nearestTreeAt(targets, 450, 270), null);
  layer.dispose();
  wood.dispose();
  material.dispose();
});

test('Branches shares one radius across trees while Under canopy scales with tree size', () => {
  const under = {mode: 'D', radiusM: 14};
  assert.ok(previewRadius(focal, under) > previewRadius(rival, under));
  for (const tree of [focal, rival]) {
    assert.equal(previewRadius(tree, {mode: 'E'}), 14);
    for (const radiusM of [5, 9.5, 14, 20]) {
      assert.equal(previewRadius(tree, {mode: 'E', radiusM}), radiusM);
    }
  }
});

test('Branches preserves designations when rings are off', () => {
  const neighbour = { ...rival, role: 'habitat', treeId: 'habitat', selected: '⬢', rank: null };
  const items = [focal, { ...rival, selected: '◆' }, neighbour, { ...neighbour, treeId: 'candidate', selected: '', candidate: '◇' }]
    .map(t => ({ ...t, floor: [[0, 0, 1], [1, 0, 0], [0, 0, -1]] }));
  const on = render('E', items).markup;
  assert.equal(on.match(/data-footprint="filled"/g).length, 2);
  assert.equal(on.match(/data-footprint="open"/g).length, 2);
  const off = render('E', items, { rings: false }).markup;
  assert.doesNotMatch(off, /data-footprint="open"/);
  assert.match(off, /data-inspect-pin="1C"/);
  assert.match(off, /data-inspect-pin="H"/);
  assert.match(off, /data-inspect-pin="candidate"/);
});

test('Ice blue lightens continuously without shifting hue', () => {
  let previous = 0;
  for (let shade = 0; shade <= 100; shade++) {
    const { h, l } = new Color(iceBlue(shade)).getHSL({}, SRGBColorSpace);
    assert.ok(Math.abs(360 * h - 195) < .01);
    assert.ok(l > previous);
    previous = l;
  }
});

test('Neighbour controls separate the packed beech forks and retain the upper oak and spruce stems', () => {
  const items = [0,1].map(i => ({treeId: 't' + i, status: 'Living', heightM: 15, crownBaseM: 4,
    radiusM: 2, dbhCm: 21, xM: 2*i, zM: 0 }));
  const model = buildTurntableModel({items}, 't0');
  const matrix = new Matrix4().toArray();
  const assetRecords = items.map(t => ({ treeId: t.treeId, dims: t, trunkMatrix: matrix, crownMatrix: matrix, barkColor: [1,1,1] }));
  const material = new MeshLambertMaterial();
  const forms = new Map(Object.values(decodeTreesPayload().models).map(m => [m.source,m]));
  for (const form of forms.values()) {
    const primitives = form.primitives.filter(p => p.alpha === 'OPAQUE').map(p => ({
      node: p.node, role: 'bark', material, geometry: new BufferGeometry()
        .setAttribute('position', new BufferAttribute(p.position, 3)).setIndex(new BufferAttribute(p.index, 1)),
    }));
    const modelFor = () => ({ primitives, stemJointM: form.stemJointM });
    const layer = createInspectionLayer({ model, assetRecords, modelFor, preview: { mode: 'E' } });
    const parts = layer.ghostScene.children.filter(m => m.isInstancedMesh).map(m => m.geometry);
    assert.equal(parts.length, primitives.length, form.source);
    assert.ok(parts.some((g,i) => g.index.count < primitives[i].geometry.index.count),
      form.source + ' omits neighbouring branches');
    for (const visible of [true, false, true]) {
      layer.updatePreview({neighbourTrunks: visible});
      parts.forEach((g,i) => {
        assert.ok(g.index.count > 0, form.source + ' trunk continues through each node');
        assert.equal(g.drawRange.count, visible ? g.index.count : 0);
        assert.equal(primitives[i].geometry.drawRange.count, Infinity);
      });
    }
    layer.dispose();
    for (const p of primitives) p.geometry.dispose();
  }
  material.dispose();
});
