// Small, fixed camera and mesh fixtures for picking. The live preview uses the builder's trees.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTurntableModel, createInspectionLayer, inspectOverlayMarkup, nearestTreeAt } from '../../src/Ui/multi/map/view25d/turntable.js';
import { previewRadius } from '../../src/Ui/multi/map/view25d/inspection-preview.js';
import { decodeTreesPayload } from '../../src/Ui/multi/map/view25d/geometry.js';
import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix4, MeshLambertMaterial } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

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

test('Branches keeps full wood on focal and ranked trees, and hides neighbour and blocker meshes', () => {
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
    assert.deepEqual([0,1,2].map(part => count(scene, part)), [1,1,0]);
  }
  for (const showStumps of [true, false, true]) {
    bare.updatePreview({ mode: 'E', showStumps });
    bare.setFaded(new Set(['t8']));
    for (const scene of [bare.ghostScene, bare.ghostIdScene]) {
      const shown = role => scene.children.filter(m => m.geometry?.name === role && m.geometry.drawRange.count > 0)
        .reduce((n,m) => n + m.count, 0);
      // Only the draft rival retains branches in the ghost passes.
      assert.equal(shown('trunk'), 1);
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
  const under = createInspectionLayer({model, assetRecords, modelFor: () => ({primitives}), preview: {mode: 'D'}});
  under.setFaded(new Set(['t8']));
  assert.deepEqual([0,1,2].map(part => count(under.group, part)), [3,3,3]);
  assert.deepEqual([0,1,2].map(part => count(under.ghostScene, part)), [0,0,0]);
  assert.equal(under.coveredTreeIds().size, 5);
  const ground = under.group.getObjectByName('ground-stumps');
  const raised = under.group.getObjectByName('raised-stumps');
  assert.equal(raised.count, 1);
  for (const stumpHeightM of [0, 1, 2.5]) {
    under.updatePreview({mode: 'D', stumpHeightM});
    assert.equal(ground.visible, stumpHeightM === 0);
    assert.equal(raised.visible, stumpHeightM > 0);
  }
  under.updatePreview({mode: 'D', showStumps: false});
  assert.ok(!raised.visible && !ground.visible);
  under.dispose();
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
  assert.ok(tall.visible && !ground.visible);
  layer.updatePreview({stumpHeightM: 0});
  assert.ok(!tall.visible && ground.visible);
  const face = ground.children[0];
  assert.equal(face.material.transparent, false);
  const pos = face.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getY(i) - pos.getX(i)/2 - .025) < 1e-6);
  layer.updatePreview({});
  assert.ok(tall.visible && !ground.visible);
  assert.ok(tall.material.every(m => !m.transparent && m.opacity === 1));
  const matrix = new Matrix4();
  tall.getMatrixAt(0, matrix);
  assert.ok(Math.abs(matrix.elements[0] - .16) < 1e-6);
  assert.ok(Math.abs(matrix.elements[13] + matrix.elements[5] - 3) < 1e-6);
  for (const height of [0.1, 1.7, 3, 1]) {
    layer.updatePreview({stumpHeightM: height});
    tall.getMatrixAt(0, matrix);
    assert.ok(Math.abs(matrix.elements[13] + matrix.elements[5] - (2 + height)) < 1e-6);
    assert.ok(Math.abs(matrix.elements[0] - .16) < 1e-6);
  }
  layer.updatePreview({showStumps: false});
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

test('Branches spread moves rivals, stumps and ring centres together while preserving tree data', () => {
  const items = [0,1,2].map(xM => ({treeId: String(xM), status: 'Living', heightM: 15,
    radiusM: 2, dbhCm: 21, xM, zM: 0}));
  const competition = {targetTreeId:'0', topFive: [{treeId:'1'}]};
  const model = buildTurntableModel({items, competition}, '0', {neighbourRadiusM:14});
  for (const blowUp of [1, 1.6, 3]) {
    const layer = createInspectionLayer({model, blowUp, preview: {mode:'E'}});
    const [crop, rival, neighbour] = layer.overlayItems();
    assert.equal(crop.x, 0);
    assert.equal(rival.x, blowUp);
    assert.equal(neighbour.x, 2 * blowUp);
    assert.equal(neighbour.floor[0][0], neighbour.x + neighbour.radiusM);
    const matrix = new Matrix4();
    layer.group.getObjectByName('raised-stumps').getMatrixAt(0, matrix);
    assert.ok(Math.abs(matrix.elements[12] - neighbour.x) < 1e-6);
    assert.equal(model.neighbours[0].xM, 2);
    layer.dispose();
  }
});

test('Current uses the original neighbourhood even after a Branches radius change', () => {
  const items = [0, 9, 10].map(xM => ({treeId: String(xM), status: 'Living', heightM: 15,
    radiusM: 2, dbhCm: 21, xM, zM: 0}));
  const neighbourRadiusM = previewRadius(items[0], {mode: 'current', radiusM: 20});
  const current = buildTurntableModel({items}, '0', {neighbourRadiusM});
  assert.deepEqual(current.neighbours, buildTurntableModel({items}, '0').neighbours);
  assert.deepEqual(current.neighbours.map(t => t.treeId), ['9']);
});

test('Both comparison views start at 8 m and cap neighbours at 10 m for every tree', () => {
  for (const tree of [focal, rival]) for (const mode of ['D', 'E']) {
    assert.equal(previewRadius(tree, { mode }), 8);
    for (const radiusM of [5, 8, 9.5, 10, 14, 20]) {
      assert.equal(previewRadius(tree, { mode, radiusM }), Math.min(10, radiusM));
    }
  }
});

test('Under canopy offers three crown guides without flattening the ranked rings or losing badge picks', () => {
  const items = [focal, rival].map(t => ({ ...t, floor: [[0,0,1],[1,0,0],[0,0,-1]] }));
  for (const crowns of ['plan', 'width', 'compare']) {
    const { markup, targets } = render('D', items, { crowns, low: true });
    assert.match(markup, new RegExp('data-crown-guide="' + crowns + '"'));
    assert.doesNotMatch(markup, /data-footprint/);
    const { x, y } = targets[1].badge;
    assert.equal(nearestTreeAt(targets, x, y), 'beech');
    assert.match(render('E', items, { crowns }).markup, /data-footprint="filled"/);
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

test('Crop overlay preserves marked tree rings and rival badges independently of crown rings', () => {
  const crop = { ...rival, treeId: 'crop', role: 'crop', rank: null, selected: '◆', x: 2 };
  const candidate = { ...crop, treeId: 'possible', role: 'potentialCrop', selected: '', candidate: '◇', x: 4 };
  const habitat = { ...crop, treeId: 'habitat', role: 'habitat', selected: '⬢', x: 6 };
  const items = [focal, { ...rival, selected: '◆' }, crop, candidate, habitat,
    { ...candidate, treeId: 'outer', outer: true, x: 8 }];
  for (const rings of [false, true]) {
    const { markup } = render('E', items, { rings, cropOverlay: true });
    assert.match(markup, /data-crop-stump="marked" transform="translate\(490 450\)"/);
    assert.doesNotMatch(markup, /data-crop-stump="candidate"/);
    assert.doesNotMatch(markup, /data-inspect-pin="(C|candidate)"/);
    assert.match(markup, /data-inspect-pin="1C"/);
    assert.match(markup, /data-inspect-pin="H"/);
  }
  assert.doesNotMatch(render('D', items, {cropOverlay: true}).markup, /data-crop-stump/);
  assert.match(render('E', items, {rings: false}).markup, /data-inspect-pin="C"/);
});

test('Crop candidates use their recorded crown diameter with ordinary rings on or off', () => {
  const items = [0, 1, 2, 3].map(i => ({treeId: 't' + i, status: 'Living', heightM: 15,
    dbhCm: 21, radiusM: [2, 1, 3.2, 2][i], xM: 2*i, zM: 0}));
  const model = buildTurntableModel({items}, 't0');
  for (const mode of ['D', 'E']) {
    const layer = createInspectionLayer({model, preview: {mode}, cropCandidateIds: new Set(['t1','t2'])});
    for (const rings of [false, true]) {
      const { markup } = inspectOverlayMarkup({items: layer.overlayItems(), project: down, pxPerM: 20,
        viewport, preview: {mode, rings, cropOverlay: true}});
      const widths = [...markup.matchAll(/<polygon points="([^"]+)" fill="none" fill-opacity=".19" stroke="#ffeb42"/g)]
        .map(match => match[1].split(' ').map(pair => Number(pair.split(',')[0])))
        .map(xs => Math.max(...xs) - Math.min(...xs));
      assert.deepEqual(widths, [40, 128]);
      assert.equal(markup.match(/data-footprint="open"/g).length, 2);
      assert.doesNotMatch(markup, /data-crop-stump="candidate"|data-inspect-pin="candidate"/);
    }
    layer.dispose();
  }
});

test('Crop separates ordinary neighbours from true candidate crowns in both views', () => {
  const items = [focal, rival, ...['a', 'b', 'crop'].map(treeId => ({ ...rival, treeId,
    role: 'ordinary', rank: null, candidate: treeId === 'crop' ? '◇' : '' }))]
    .map(t => ({ ...t, floor: [[0,0,1],[1,0,0],[0,0,-1]] }));
  for (const mode of ['D', 'E']) {
    for (const [cropContext, hoverId, white] of [['hide', 'a', 0], ['dots', null, 0],
      ['hover', null, 0], ['hover', 'a', 1], ['hover', 'crop', 0], ['all', null, 2]]) {
      const { markup } = inspectOverlayMarkup({ items, project: down, viewport, hoverId,
        preview: { mode, rings: true, cropOverlay: true, cropContext } });
      assert.equal(markup.match(/data-footprint="open"/g).length, 1 + white);
      assert.equal(markup.match(/data-footprint="filled"/g).length, 2);
      assert.equal(markup.match(/stroke="#ffeb42"/g).length, 1);
      assert.equal((markup.match(/data-neighbour-dot/g) || []).length, cropContext === 'dots' ? 2 : 0);
    }
  }
});

test('Packed tree models never draw ghost neighbours in Branches', () => {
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
    assert.equal(parts.length, 0, form.source);
    assert.ok(layer.coveredTreeIds().has('t1'));
    assert.equal(layer.group.getObjectByName('raised-stumps').count, 1);
    layer.dispose();
    for (const p of primitives) p.geometry.dispose();
  }
  material.dispose();
});

test('Crown & light isolates a neighbour, preserves the ranked trees and uses only one footprint in both views', () => {
  const items = [0,1,2,3].map(i => ({treeId: 't' + i, status: 'Living', heightM: 15, crownBaseM: 5,
    radiusM: 1 + i, dbhCm: 21, xM: 2*i, zM: 0 }));
  const model = buildTurntableModel({items, competition: {targetTreeId:'t0', topFive: [{treeId:'t1'}]}}, 't0');
  const matrix = new Matrix4().toArray();
  const assetRecords = items.map(t => ({ treeId: t.treeId, dims: t, trunkMatrix: matrix, crownMatrix: matrix,
    barkColor: [1,1,1], foliageColor: [1,1,1] }));
  const primitives = ['trunk','foliage'].map(role => ({ role, node: role === 'trunk' ? 'Trunk' : 'Crown',
    geometry: new BoxGeometry(1,10,1), material: new MeshLambertMaterial() }));
  const sample = { lightIndex: .02, centreXM: 1, centreZM: 1, colour: '#142341', opacity: .94,
    polygon: [{xm: 0, zm: 0}, {xm: 2, zm: 0}, {xm: 2, zm: 2}, {xm: 0, zm: 2}] };
  for (const mode of ['D','E']) for (const field of ['space','now','without','gain']) {
    const space = field === 'space', without = field === 'without';
    const study = { treeId: 't2', field, sample: space ? null : sample, cells: space ? [] : [sample] };
    const preview = { mode, rings: true, study, showStumps: true, stumpHeightM: 1, cropOverlay: true, crowns: 'plan' };
    const layer = createInspectionLayer({model, preview, assetRecords, modelFor: () => ({primitives}),
      cropCandidateIds: new Set(['t3']), lightCells: study.cells, lightMode: 'shafts'});
    const count = part => layer.group.children.filter(m => m.geometry === primitives[part].geometry)
      .reduce((n,m) => n + m.count, 0);
    assert.deepEqual([count(0),count(1)], [without ? 2 : 3, space ? 1 : 0]);
    assert.ok(layer.coveredTreeIds().has('t2'));
    assert.equal(layer.group.getObjectByName('raised-stumps').count, 1);
    assert.equal(layer.stats().clarity.lightVisible, !space);
    assert.equal(layer.stats().clarity.shaftsVisible, false);
    assert.equal(layer.studyCellAt({intersectObject: () => [{faceIndex: 1}]}), study.sample);
    const {markup,targets} = inspectOverlayMarkup({items: layer.overlayItems(), preview, viewport,
      project: down, groundAt: () => 0, sceneZ: z => -z, pxPerM: 20});
    assert.equal(markup.match(/data-footprint=/g).length, 1);
    assert.equal(markup.includes('data-floor-sample'), !space);
    assert.doesNotMatch(markup, /data-crown-guide|#ffeb42/);
    const b = targets.find(t => t.treeId === 't1').badge;
    assert.equal(nearestTreeAt(targets,b.x,b.y), 't1');
    layer.dispose();
    assert.equal(layer.stats().failedReleases, 0);
  }
  for (const p of primitives) { p.geometry.dispose(); p.material.dispose(); }
});
