// Small, fixed camera and mesh fixtures for picking. The live preview uses the builder's trees.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTurntableModel, createInspectionLayer, inspectOverlayMarkup, nearestTreeAt } from '../../src/Ui/multi/map/view25d/turntable.js';
import { previewRadius, previewShader, previewSpread, sightlines } from '../../src/Ui/multi/map/view25d/inspection-preview.js';
import { leafSamples, lineUpLayout } from '../../src/Ui/multi/map/view25d/inspection-studies.js';
import { skyComparison, skyLayout } from '../../src/Ui/multi/map/view25d/inspection-sky.js';
import { BoxGeometry, Matrix4, MeshLambertMaterial } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

const viewport = { width: 900, height: 600, left: 0, right: 0, top: 0, bottom: 0 };
const side = (x, y, z) => ({ x: 450 + x * 20, y: 450 - y * 20, depth: -z / 100 });
const down = (x, y, z) => ({ x: 450 + x * 20, y: 300 + z * 20, depth: -y / 100 });
const part = (y, z, leaf) => ({ geometry: new BoxGeometry(4, 3, 1), matrix: new Matrix4().makeTranslation(0, y, z), leaf });
const focal = { treeId: 'oak', role: 'focal', x: 0, y: 0, z: 2, heightM: 15, crownBaseM: 4, radiusM: 3, dbhCm: 32,
  crownMesh: [part(9, 2, true)] };
const rival = { ...focal, treeId: 'beech', role: 'rival', rank: 1, z: -2, heightM: 11, radiusM: 1, crownMesh: [part(9, -2, true)] };
function render(mode, items, project = side, cutHeight = Infinity, rings = true) {
  const preview = { mode, outline: 'ink', rings };
  return inspectOverlayMarkup({ items, preview, project, cutHeight, pxPerM: 20, viewport });
}

test('A lets a click pass through softened leaves only inside the window, never through wood', () => {
  const pick = (tree, x) => nearestTreeAt(render('A', [tree, rival]).targets, x, 270, { solidOnly: true });
  assert.equal(pick(focal, 460), 'beech');
  assert.equal(pick(focal, 480), 'oak');
  assert.equal(pick({ ...focal, crownMesh: [...focal.crownMesh, part(9, 1, false)] }, 460), 'oak');
});

test('A can compile without a cut plane when switching back from Stems only', () => {
  const material = new MeshLambertMaterial();
  previewShader(material, null, sightlines([focal, rival]), [0,1]);
  const shader = {vertexShader: '#include <project_vertex>', fragmentShader: 'void main() {}', uniforms: {}};
  material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /otherTree\(\)/);
  assert.doesNotMatch(shader.vertexShader, /stemLimit/);
  material.dispose();
});

test('Sightlines outlines only the focal crown and Stems only has no crown outlines', () => {
  for (const mode of ['A', 'E']) {
    const { markup } = render(mode, [focal, rival]);
    const outlines = markup.match(/<polygon [^>]*stroke="[^"]+"[^>]*>/g) ?? [];
    assert.equal(outlines.length, mode === 'A' ? 1 : 0, mode);
    if (mode === 'A') assert.match(outlines[0], /stroke="#ffffff"/);
    assert.match(markup, /data-inspect-pin="1"/);
  }
});

test('B ignores clipped geometry and E picks only visible stems and badges', () => {
  const top = { ...focal, crownMesh: [part(14, 0, true), part(13, 0, false)] };
  const lower = { ...rival, crownMesh: [part(9, 0, true)] };
  const pick = cut => nearestTreeAt(render('B', [top, lower], down, cut).targets, 476, 300);
  assert.equal(pick(18), 'oak');
  assert.equal(pick(11), 'beech');
  assert.equal(pick(5), null);
  const { targets } = render('E', [top, lower], side);
  assert.equal(nearestTreeAt(targets, 476, 190), null);
  assert.equal(nearestTreeAt(targets, 450, 420), 'oak');
  assert.ok(targets.every(t => !t.hull && !t.crownShape && t.stemShape));
  assert.equal(targets[0].badge.y, 370);
  assert.equal(nearestTreeAt(targets, targets[1].badge.x, targets[1].badge.y), 'beech');
});

test('D keeps distant white rings unfilled with a bright stroke and dark edge at eye level', () => {
  const neighbour = { ...rival, treeId: 'other', role: 'ordinary', x: 14, floor: [[13,0,0],[14,0,1],[15,0,0]] };
  const { markup } = inspectOverlayMarkup({ items: [focal, neighbour], viewport, pxPerM: 20, project: down,
    preview: { mode: 'D', low: true, rings: true, outline: 'ink' } });
  assert.match(markup, /data-footprint="open" opacity="0.68"/);
  assert.match(markup, /fill="none" stroke="#09201c" stroke-opacity="0.95"/);
  assert.match(markup, /fill="none" fill-opacity=".19" stroke="#ffffff" stroke-width="1.9"/);
});

test('E hides every crown including ghost and draft trees and clips each trunk copy at its own joint', () => {
  const items = [0,1,2,3].map(i => ({treeId: 't' + i, status: 'Living', heightM: 15, crownBaseM: 4+i,
    radiusM: 2, dbhCm: 21, xM: 2*i, zM: 0 }));
  const competition = {targetTreeId:'t0', topFive: [{treeId:'t1'}, {treeId:'t2'}]};
  const model = buildTurntableModel({items, competition}, 't0');
  const assetRecords = items.map(t => ({
    treeId: t.treeId, dims: t, trunkMatrix: new Matrix4().makeTranslation(t.xM, 0, 0).toArray(),
    crownMatrix: new Matrix4().toArray(), barkColor: [1,1,1], foliageColor: [1,1,1],
  }));
  const primitives = ['trunk','branch','foliage'].map(role => ({ role, node: role === 'trunk' ? 'Trunk' : 'Crown',
    geometry: new BoxGeometry(1,10,1), material: new MeshLambertMaterial() }));
  const layer = createInspectionLayer({model, assetRecords, modelFor: () => ({primitives}), proposedIds: ['t2'],
    preview: {mode: 'E', outline: 'ink', rings: true} });
  assert.equal(layer.coveredTreeIds().size, 4);
  assert.ok(layer.overlayItems().every(t => !t.crownMesh && !t.crownPoints));
  const batches = [...layer.group.children, ...layer.ghostScene.children].filter(m => m.isInstancedMesh);
  assert.deepEqual(batches.flatMap(m => [...m.geometry.getAttribute('stemLimit').array]).sort(), [4,5,6,7]);
  assert.ok(primitives.every(p => !p.geometry.getAttribute('stemLimit')));
  layer.dispose();
  assert.equal(layer.stats().failedReleases, 0);
});

test('C scales with the displayed tree, and toggling rings preserves designations and the six-tree colour rule', () => {
  assert.ok(previewSpread(focal) > previewSpread(rival));
  assert.ok(previewRadius(focal) > previewRadius(rival));
  const neighbour = { ...rival, role: 'habitat', treeId: 'habitat', selected: '⬢', rank: null };
  const items = [focal, { ...rival, selected: '◆' }, neighbour, { ...neighbour, treeId: 'candidate', selected: '', candidate: '◇' }]
    .map(t => ({ ...t, floor: [[0, 0, 1], [1, 0, 0], [0, 0, -1]] }));
  const on = render('C', items).markup;
  assert.equal(on.match(/data-footprint="filled"/g).length, 2);
  assert.equal(on.match(/data-footprint="open"/g).length, 2);
  const off = render('C', items, side, Infinity, false).markup;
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

test('H previews an individual tree or a combination without changing the existing draft', () => {
  const second = { ...rival, treeId: 'spruce', rank: 2, felled: true };
  const items = [focal, rival, second];
  const preview = { mode: 'H', skyTree: 'beech' };
  const visibleChanges = id => skyComparison(items, preview, id).hidden.map(t => t.rank);
  assert.deepEqual(visibleChanges(null), [2]);
  assert.deepEqual(visibleChanges('beech'), [2,1]);
  assert.deepEqual(visibleChanges('spruce'), [2]);
  assert.deepEqual(visibleChanges('oak'), [2]);
  assert.equal(second.felled, true);
  assert.equal(rival.felled, undefined);
  assert.deepEqual(skyComparison([focal], preview).hidden, []);
});

test('H keeps the lens clear of picks, links each card and plan badge, and steps the eye in scene axes', () => {
  const items = [focal, ...Array.from({ length: 5 }, (_, i) =>
    ({ ...rival, treeId: 'r' + i, rank: i+1, x: (i-2)*2, speciesLabel: '<beech>' }))];
  const preview = { mode: 'H', skyEye: { x: 1, z: 2 }, wipe: .5, rings: true };
  for (const [width, height, right] of [[1280,720,340], [1920,1080,415]]) {
    const view = { ...viewport, width, height, right, top: 190 };
    const { cards, x, y, r, planX, planY, planSize } = skyLayout(view, items);
    const { targets, markup, sky } = inspectOverlayMarkup({ viewport: view, preview, items });
    assert.match(markup, /&lt;beech&gt;/);
    assert.ok(x+r < planX && y-r > view.top && y+r < height-65);
    assert.equal(nearestTreeAt(targets, x, y), null);
    assert.equal(sky.eyeAt(x, y), null);
    assert.deepEqual([x-r, x, x+r].map(sky.wipeAt), [0,.5,1]);
    const east = sky.stepEye(1,0), north = sky.stepEye(0,-1);
    assert.ok(Math.hypot(east.x-1.5, east.z-2) < 1e-8);
    assert.ok(Math.hypot(north.x-1, north.z-1.5) < 1e-8);
    assert.equal(sky.eyeAt(planX+planSize/2,planY+planSize/2,true), null); // inside the focal tree
    for (const card of cards) {
      const { treeId } = card.tree;
      const { badge } = targets.find(t => t.treeId === treeId);
      assert.equal(nearestTreeAt(targets, card.x, card.y), treeId);
      assert.equal(nearestTreeAt(targets, badge.x, badge.y), treeId);
    }
  }
});

test('H captures each living asset once and reuses depth on hover or wipe, including a ticked rival', () => {
  const items = [0,2,4,8,28].map((xM,i) => ({treeId: 't'+i, status: 'Living', heightM: 15,
    radiusM: 2, dbhCm: 21, xM, zM: 0 }));
  const competition = {targetTreeId:'t0', topFive: [{treeId:'t1'}, {treeId:'t2'}]};
  const model = buildTurntableModel({items, competition}, 't0');
  const assetRecords = items.map(t => ({
    treeId: t.treeId, dims: t, crownMatrix: new Matrix4().makeTranslation(t.xM, 0, 0).toArray(),
    foliageColor: [1,1,1],
  }));
  const part = { role: 'foliage', node: 'Crown', geometry: new BoxGeometry(), material: new MeshLambertMaterial() };
  const preview = { mode: 'H', rings: true };
  const layer = createInspectionLayer({model, assetRecords, modelFor: () => ({primitives:[part]}), proposedIds: ['t2'], preview});
  const captures = [];
  let rt = null;
  const renderer = {
    getRenderTarget: () => rt, setRenderTarget: next => { rt = next; }, getPixelRatio: () => 1,
    render(scene) {
      if (!rt) return;
      let n = 0;
      scene.traverseVisible(mesh => { if (mesh.isInstancedMesh) n += mesh.count; });
      captures.push(n);
    },
  };
  const draw = id => layer.study.draw(renderer, null, viewport, layer.overlayItems(), preview, 0, id);
  draw(null);
  preview.wipe = .5;
  draw('t1');
  assert.deepEqual(captures, [3,1,1,0,0,0]);
  preview.skyEye = { x: 1, z: 1 };
  draw(null);
  assert.equal(captures.length, 12);
  assert.equal(rt, null);
  layer.dispose();
  assert.equal(layer.stats().liveResources, 0);
  assert.equal(layer.stats().failedReleases, 0);
  part.geometry.dispose();
  part.material.dispose();
});
