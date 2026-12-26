import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { guidedCropCandidates, rackTabCycle, stepThrough } from '../../src/Ui/multi/candidate-cycling.js';
import { LESSONS } from '../../src/Ui/multi/tutorial/curriculum.js';
import { evaluateCheck } from '../../src/Ui/multi/tutorial/checks.js';

const entry = (treeId, areaId = 'A') => ({ areaId, treeId });
const markedCropTrees = [entry('a'), entry('b'), entry('c'), entry('dead'), entry('x', 'B')];
const cycle = entries => rackTabCycle({ source: { kind: 'crop', entries }, areaId: 'A', markedCropTrees,
  isLiving: id => id !== 'dead', isMarked: id => markedCropTrees.some(t => t.treeId === id) });
for (const direction of [1, -1]) {
  test('unmarked trees in the open half first, direction ' + direction, () => {
    const trees = ['a', 'd', 'e', 'f', 'g'].map(id => entry(id));
    const halfOf = t => ['a', 'd', 'e'].includes(t.treeId) ? 'second' : 'first';
    const visit = (list, half) => stepThrough(guidedCropCandidates(cycle(list).entries, half, halfOf), null, direction)?.entry.treeId;
    assert.equal(visit(trees, 'second'), direction > 0 ? 'd' : 'e');
    assert.equal(visit(trees.filter(t => !['d', 'e'].includes(t.treeId)), 'second'), direction > 0 ? 'f' : 'g');
    assert.equal(visit(trees, 'first'), direction > 0 ? 'f' : 'g');
    assert.equal(visit(trees, 'none'), undefined);
    assert.equal(visit(trees, null), direction > 0 ? 'd' : 'g');
    for (const list of [[], markedCropTrees, [entry('y', 'B')]]) {
      assert.deepEqual(cycle(list), { kind: 'crop', entries: [], noOp: true });
    }
  });
}
test('Stage 4 can still reach the last candidate from a marked tree', () => {
  const result = cycle([entry('a'), entry('last')]);
  assert.equal(stepThrough(result.entries, entry('a'), 1)?.entry.treeId, 'last');
});
const stage = n => LESSONS.find(l => l.scenarioId === 'scenario-1' && l.stage === n);
test('manual tending can use Extend throughout the second and later reviews', () => {
  for (const n of [3, 4, 5, 2]) assert.ok(stage(n).extendTreatment || stage(n).steps.every(s => s.extendTreatment), 'Stage ' + n);
});
test('a short review preview cannot finish Stage 3 before four committed years', () => {
  const check = stage(3).steps.find(s => s.id === 'advance-regen').check.all[1];
  for (const year of [8, 10]) {
    for (let elapsed = 0; elapsed <= 4; elapsed++) {
      const snapshot = { view: { source: { ecologicalYear: year + elapsed } } };
      assert.equal(evaluateCheck(check, snapshot, { year, reviewTargetYear: year + 1 }), elapsed === 4);
    }
  }
  assert.match(stage(3).steps[0].prompt, /carry out.*thinning/i);
});
test('only one title source, woodland wording before and during the 3D request', () => {
  const read = path => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
  assert.equal(read('multi.html').match(/class="title0"/g).length, 1);
  assert.doesNotMatch(read('walk.js'), /(?:loading|opening) rack (?:1|one|')/i);
  assert.match(read('walk.js'), /Opening the woodland in 3D/);
});
