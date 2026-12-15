import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGapModel, inspectionFraming, inspectionTreeSets, createInspectionLayer, inspectOverlayMarkup, blockingTreeIds } from '../../src/Ui/multi/map/view25d/turntable.js';

const gap = { areaId: 'west', xM: 10, zM: 10 };
const item = { status: 'Living', xM: 11, zM: 12, radiusM: 3.2, heightM: 27, dbhCm: 42, treeId: 'oak' };
const frame = { visibleAreas: [
  { items: [item, { ...item, treeId: 'gone', status: 'Felled' }] },
  { items: [item, { ...item, treeId: 'beech', xM: 8, radiusM: 1.2 }, { ...item, treeId: 'fir', xM: 32 }] },
] };
test('Ground centre spans drawn racks, without a focal tree or ranked competitors', () => {
  const model = buildGapModel(frame, gap, 14);
  assert.equal(model.crop, null);
  assert.deepEqual(model.competitors, []);
  assert.deepEqual(model.neighbours.map(t => t.treeId), ['oak', 'beech']);
  assert.deepEqual(model.others.map(t => t.treeId), ['fir']);
  assert.deepEqual([...inspectionTreeSets(model, ['oak']).solid], ['oak', 'beech']);
  assert.equal(inspectionTreeSets(buildGapModel(frame, gap, 14, true)).solid.size, 0);
  assert.ok(blockingTreeIds(model, {}) instanceof Set);
  assert.ok(Number.isFinite(inspectionFraming(buildGapModel({}, gap, 14), 'whole', 1).halfHeightM));
});
for (const mode of ['D', 'E']) test(mode + ' keeps proposals at true ground positions, excludes tree actions and uses unfilled rings', () => {
  const model = buildGapModel(frame, gap, 14);
  const preview = { mode, low: true, gap, points: [{ id: 1, xM: 4, zM: 7 }, { pending: true, xM: 6, zM: 8 }], rings: true };
  const layer = createInspectionLayer({ model, preview });
  const items = layer.overlayItems();
  assert.equal(items.length, 2);
  assert.equal(items[0].x, item.xM);
  assert.equal(items[0].z, -item.zM);
  assert.equal(items[0].floor[0][0], item.xM + item.radiusM);
  const output = inspectOverlayMarkup({ preview, items, groundAt: () => 0, sceneZ: z => -z,
    project: (x, y, z) => ({ x: 100 + x, y: 200 + z, depth: 0 }) });
  assert.deepEqual(output.targets, []);
  assert.match(output.markup, /data-gap-point="1" transform="translate\(104 193\)/);
  assert.match(output.markup, /data-gap-point="✓" transform="translate\(106 192\)/);
  assert.doesNotMatch(output.markup, /data-footprint="filled"/);
  assert.equal(output.markup.match(/data-footprint="open"/g).length, 2);
  layer.dispose();
});
