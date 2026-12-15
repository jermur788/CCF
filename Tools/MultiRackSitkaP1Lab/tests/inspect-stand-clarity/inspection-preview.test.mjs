// Small, fixed camera and mesh fixtures for picking. The live preview uses the builder's trees.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTurntableModel, createInspectionLayer, inspectOverlayMarkup, nearestTreeAt } from '../../src/Ui/multi/map/view25d/turntable.js';
import { previewRadius, previewShader, sightlines } from '../../src/Ui/multi/map/view25d/inspection-preview.js';
import { leafSamples, lineUpLayout } from '../../src/Ui/multi/map/view25d/inspection-studies.js';
import { BoxGeometry, Matrix4, MeshLambertMaterial } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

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

test('A lets a click pass through softened leaves only inside the window, never through wood', () => {
  const pick = (tree, x) => nearestTreeAt(render('A', [tree, rival]).targets, x, 270, { solidOnly: true });
  assert.equal(pick(focal, 460), 'beech');
  assert.equal(pick(focal, 480), 'oak');
  assert.equal(pick({ ...focal, crownMesh: [...focal.crownMesh, part(9, 1, false)] }, 460), 'oak');
});

test('A can compile when switching back from Stems', () => {
  const material = new MeshLambertMaterial();
  previewShader(material, sightlines([focal, rival]), [0,1]);
  const shader = {vertexShader: '#include <project_vertex>', fragmentShader: 'void main() {}', uniforms: {}};
  material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /otherTree\(\)/);
  assert.doesNotMatch(shader.vertexShader, /stemLimit/);
  material.dispose();
});

test('Sightlines outlines only the focal crown and Stems has no crown outlines', () => {
  for (const mode of ['A', 'E']) {
    const { markup } = render(mode, [focal, rival]);
    const outlines = markup.match(/<polygon [^>]*stroke="[^"]+"[^>]*>/g) ?? [];
    assert.equal(outlines.length, mode === 'A' ? 1 : 0, mode);
    if (mode === 'A') assert.match(outlines[0], /stroke="#ffffff"/);
    assert.match(markup, /data-inspect-pin="1"/);
  }
});

test('E picks only visible stems and badges with branches off', () => {
  const top = { ...focal, crownMesh: [part(14, 0, true), part(13, 0, false)] };
  const lower = { ...rival, crownMesh: [part(9, 0, true)] };
  const { targets } = render('E', [top, lower]);
  assert.equal(nearestTreeAt(targets, 476, 190), null);
  assert.equal(nearestTreeAt(targets, 450, 420), 'oak');
  assert.ok(targets.every(t => !t.hull && !t.crownShape && t.stemShape));
  assert.equal(targets[0].badge.y, 370);
  assert.equal(nearestTreeAt(targets, targets[1].badge.x, targets[1].badge.y), 'beech');
});

test('E picks bare wood, leaves the space between branches open and keeps draft badges reversible', () => {
  const tree = { ...focal, crownMesh: [part(5,2,false), part(9,2,true), part(13,2,false)] };
  const other = { ...rival, crownMesh: [part(9,-2,false)] };
  const { targets, markup } = render('E', [tree, other], { branches: true });
  assert.equal(nearestTreeAt(targets, 473, 190), 'oak');
  assert.equal(nearestTreeAt(targets, 473, 270), 'beech');
  assert.equal(nearestTreeAt(targets, 473, 310), null);
  assert.doesNotMatch(markup, /<polygon/);
  const draft = render('E', [tree, { ...other, felled: true }], { branches: true }).targets;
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

test('E includes only the selected wood on the focal tree, rivals, ghosts, draft trees and blockers', () => {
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
  const makeLayer = branches => createInspectionLayer({model, assetRecords, modelFor: () => ({primitives}), proposedIds: ['t2'],
    preview: {mode: 'E', outline: 'ink', rings: true, branches} });
  const layer = makeLayer(false);
  layer.setFaded(new Set(['t8']));
  assert.equal(layer.coveredTreeIds().size, 5);
  assert.ok(layer.overlayItems().every(t => !t.crownMesh && !t.crownPoints));
  const batches = [...layer.group.children, ...layer.ghostScene.children].filter(m => m.isInstancedMesh);
  assert.deepEqual(batches.flatMap(m => [...m.geometry.getAttribute('stemLimit').array]).sort((a,b) => a-b), [4,5,6,7,12]);
  assert.ok(primitives.every(p => !p.geometry.getAttribute('stemLimit')));
  layer.dispose();
  assert.equal(layer.stats().failedReleases, 0);

  const bare = makeLayer(true);
  bare.setFaded(new Set(['t8']));
  const count = (scene, part) => scene.children.filter(m => m.geometry === primitives[part].geometry)
    .reduce((n,m) => n + m.count, 0);
  assert.deepEqual([0,1,2].map(part => count(bare.group, part)), [2,2,0]);
  for (const scene of [bare.ghostScene, bare.ghostIdScene]) {
    assert.deepEqual([0,1,2].map(part => count(scene, part)), [3,3,0]);
  }
  assert.ok(bare.overlayItems().every(t => !t.crownPoints));
  assert.equal(bare.overlayItems()[1].crownMesh[0].geometry, primitives[1].geometry);
  bare.dispose();
  assert.equal(bare.stats().failedReleases, 0);
  for (const p of primitives) { p.geometry.dispose(); p.material.dispose(); }
});

test('E can pick a beech fork above the stem joint when all wood shares the trunk mesh', () => {
  const tree = { treeId: 'beech', status: 'Living', heightM: 15, crownBaseM: 4, radiusM: 2, dbhCm: 21, xM: 0, zM: 0 };
  const model = buildTurntableModel({items: [tree]}, tree.treeId);
  const wood = new BoxGeometry(1, 1, 1).translate(1.5, 9, 0);
  const material = new MeshLambertMaterial();
  const assetRecords = [{ treeId: tree.treeId, dims: tree, trunkMatrix: new Matrix4().toArray(), barkColor: [1,1,1] }];
  const modelFor = () => ({ primitives: [{ role: 'bark', node: 'Trunk', geometry: wood, material },
    { role: 'foliage', node: 'Crown' }] });
  for (const branches of [false, true]) {
    const layer = createInspectionLayer({ model, assetRecords, modelFor, preview: { mode: 'E', branches } });
    const { targets } = render('E', layer.overlayItems(), { branches });
    assert.equal(nearestTreeAt(targets, 480, 270), branches ? 'beech' : null);
    assert.equal(nearestTreeAt(targets, 450, 270), null);
    layer.dispose();
  }
  wood.dispose();
  material.dispose();
});

test('The inspection radius scales with the tree and rings preserve designations with branches on or off', () => {
  assert.ok(previewRadius(focal) > previewRadius(rival));
  const neighbour = { ...rival, role: 'habitat', treeId: 'habitat', selected: '⬢', rank: null };
  const items = [focal, { ...rival, selected: '◆' }, neighbour, { ...neighbour, treeId: 'candidate', selected: '', candidate: '◇' }]
    .map(t => ({ ...t, floor: [[0, 0, 1], [1, 0, 0], [0, 0, -1]] }));
  const on = render('E', items).markup;
  assert.equal(on.match(/data-footprint="filled"/g).length, 2);
  assert.equal(on.match(/data-footprint="open"/g).length, 2);
  const off = render('E', items, { rings: false, branches: true }).markup;
  assert.doesNotMatch(off, /data-footprint="open"/);
  assert.match(off, /data-inspect-pin="1C"/);
  assert.match(off, /data-inspect-pin="H"/);
  assert.match(off, /data-inspect-pin="candidate"/);
});

test('F reserves the full drawn width, keeps a common scale and leaves a reversible slot in the draft', () => {
  const trees = [{ ...focal, displayRadius: 9, label: '<oak>' },
    ...Array.from({ length: 5 }, (_, i) => ({ ...rival, treeId: 'r' + i, rank: i + 1, x: i - 2, displayRadius: 2 }))];
  const draft = trees.map(t => ({ ...t, felled: t.rank === 3 }));
  for (const [width, height, right] of [[1280,720,340], [1920,1080,415]]) {
    const view = { ...viewport, width, height, right, top: 185 };
    const full = lineUpLayout(trees, view);
    const after = lineUpLayout(draft, view);
    assert.ok(full.scale > 0);
    assert.equal(full.scale, after.scale);
    assert.deepEqual(full.slots.map(t => t.x), after.slots.map(t => t.x));
    const overlay = inspectOverlayMarkup({ viewport: view, preview: { mode: 'F', rings: true }, items: draft });
    assert.ok(overlay.markup.includes('&lt;oak&gt;'));
    assert.ok(overlay.markup.includes('In Fell draft'));
    for (const { x, tree, width } of after.slots) {
      assert.ok(width >= 2 * tree.displayRadius * after.scale);
      assert.equal(nearestTreeAt(overlay.targets, x, after.base + 30), tree.treeId);
      const { badge } = overlay.targets.find(t => t.treeId === tree.treeId);
      assert.equal(nearestTreeAt(overlay.targets, badge.x, badge.y), tree.treeId);
    }
  }
});

test('G samples transformed model vertices without editing shared geometry or hiding a stem behind foliage', () => {
  const geometry = new BoxGeometry(2, 2, 2);
  const source = geometry.getAttribute('position').array.slice();
  const matrix = new Matrix4().makeTranslation(3, 5, 7);
  const samples = leafSamples(geometry, matrix, 8);
  assert.equal(samples.length, 24);
  samples.forEach((v, i) => assert.equal(Math.abs(v - [3, 5, 7][i % 3]), 1));
  assert.deepEqual(leafSamples(geometry, matrix, 8), samples);
  assert.deepEqual(geometry.getAttribute('position').array, source);
  const behind = { ...rival, crownMesh: [part(9, -2, false)] };
  const overlay = inspectOverlayMarkup({ items: [focal, behind], viewport, pxPerM: 20, project: side,
    preview: { mode: 'G', band: 9, rings: true, outline: 'mist' } });
  assert.equal(nearestTreeAt(overlay.targets, 460, 270), 'beech');
  assert.match(overlay.markup, /data-scan-window/);
  assert.doesNotMatch(overlay.markup, /<polygon/);
});
