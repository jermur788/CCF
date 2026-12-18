import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { rackTabCycle, stepThrough } from '../../src/Ui/multi/candidate-cycling.js';

const entry = (treeId, areaId = 'A') => ({ areaId, treeId });
const markedCropTrees = [entry('a'), entry('b'), entry('c'), entry('dead'), entry('x', 'B')];
const cycle = entries => rackTabCycle({ source: { kind: 'crop', entries }, areaId: 'A', markedCropTrees,
  isLiving: id => id !== 'dead', isMarked: id => markedCropTrees.some(t => t.treeId === id) });
for (const direction of [1, -1]) {
  test('exhausted crop overlay cycles living marks in the active rack, direction ' + direction, () => {
    for (const list of [[], markedCropTrees, [entry('y', 'B')]]) {
      const result = cycle(list);
      assert.equal(result.kind, 'marked');
      assert.deepEqual(result.entries, markedCropTrees.slice(0, 3));
      assert.equal(stepThrough(result.entries, entry('a'), direction).entry.treeId, direction > 0 ? 'b' : 'c');
    }
  });
}
test('Stage 4 can still reach the last candidate from a marked tree', () => {
  const result = cycle([entry('a'), entry('last')]);
  assert.equal(stepThrough(result.entries, entry('a'), 1)?.entry.treeId, 'last');
});
test('only one title source, woodland wording before and during the 3D request', () => {
  const read = path => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
  assert.equal(read('multi.html').match(/class="title0"/g).length, 1);
  assert.doesNotMatch(read('walk.js'), /(?:loading|opening) rack (?:1|one|')/i);
  assert.match(read('walk.js'), /Opening the woodland in 3D/);
});
