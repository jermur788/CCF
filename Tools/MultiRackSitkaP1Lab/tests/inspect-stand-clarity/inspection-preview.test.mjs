// Small, fixed camera and mesh fixtures for picking. The live preview uses the builder's trees.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectOverlayMarkup, nearestTreeAt } from '../../src/Ui/multi/map/view25d/turntable.js';
import { previewRadius, previewSpread } from '../../src/Ui/multi/map/view25d/inspection-preview.js';
import { leafSamples, lineUpLayout } from '../../src/Ui/multi/map/view25d/inspection-studies.js';
import { BoxGeometry, Matrix4 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

const viewport = { width: 900, height: 600, left: 0, right: 0, top: 0, bottom: 0 };
const side = (x, y, z) => ({ x: 450 + x * 20, y: 450 - y * 20, depth: -z / 100 });
const down = (x, y, z) => ({ x: 450 + x * 20, y: 300 + z * 20, depth: -y / 100 });
const part = (y, z, leaf) => ({ geometry: new BoxGeometry(4, 3, 1), matrix: new Matrix4().makeTranslation(0, y, z), leaf });
const focal = { treeId: 'oak', role: 'focal', x: 0, y: 0, z: 2, heightM: 15, crownBaseM: 4, radiusM: 3, dbhCm: 32,
  crownMesh: [part(9, 2, true)] };
const rival = { ...focal, treeId: 'beech', role: 'rival', rank: 1, z: -2, heightM: 11, radiusM: 1, crownMesh: [part(9, -2, true)] };
function render(mode, items, project = side, cutHeight = Infinity, rings = true) {
  const preview = { mode, outline: 'ink', rings, solo: 1 };
  return inspectOverlayMarkup({ items, preview, project, cutHeight, pxPerM: 20, viewport });
}

test('A lets a click pass through softened leaves only inside the window, never through wood', () => {
  const pick = (tree, x) => nearestTreeAt(render('A', [tree, rival]).targets, x, 270, { solidOnly: true });
  assert.equal(pick(focal, 460), 'beech');
  assert.equal(pick(focal, 480), 'oak');
  assert.equal(pick({ ...focal, crownMesh: [...focal.crownMesh, part(9, 1, false)] }, 460), 'oak');
});

test('Sightlines and Crown solo outline only the focal crown and keep the rival badge', () => {
  for (const mode of ['A', 'E']) {
    const { markup } = render(mode, [focal, rival]);
    const outlines = markup.match(/<polygon [^>]*stroke="[^"]+"[^>]*>/g) ?? [];
    assert.equal(outlines.length, 1, mode);
    assert.match(outlines[0], /stroke="#ffffff"/);
    assert.match(markup, /data-inspect-pin="1"/);
  }
});

test('B ignores clipped geometry and E ignores hidden leaves while preserving the crown boughs', () => {
  const top = { ...focal, crownMesh: [part(14, 0, true), part(13, 0, false)] };
  const lower = { ...rival, crownMesh: [part(9, 0, true)] };
  const pick = cut => nearestTreeAt(render('B', [top, lower], down, cut).targets, 476, 300);
  assert.equal(pick(18), 'oak');
  assert.equal(pick(11), 'beech');
  assert.equal(pick(5), null);
  assert.equal(nearestTreeAt(render('E', [top, lower], down).targets, 476, 300), 'oak');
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
