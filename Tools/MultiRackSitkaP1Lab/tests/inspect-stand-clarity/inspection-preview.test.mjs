// Small, fixed camera and mesh fixtures for picking. The live preview uses the builder's trees.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectOverlayMarkup, nearestTreeAt } from '../../src/Ui/multi/map/view25d/turntable.js';
import { previewRadius, previewSpread } from '../../src/Ui/multi/map/view25d/inspection-preview.js';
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
