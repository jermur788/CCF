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
  test('unmarked trees in the open half first, then the marked Crop Trees, direction ' + direction, () => {
    const trees = ['a', 'd', 'e', 'f', 'g'].map(id => entry(id));
    const halfOf = t => ['a', 'd', 'e'].includes(t.treeId) ? 'second' : 'first';
    const visit = (list, half) => stepThrough(guidedCropCandidates(cycle(list).entries, half, halfOf), null, direction)?.entry.treeId;
    assert.equal(visit(trees, 'second'), direction > 0 ? 'd' : 'e');
    assert.equal(visit(trees.filter(t => !['d', 'e'].includes(t.treeId)), 'second'), undefined);
    assert.equal(visit(trees.filter(t => !['f', 'g'].includes(t.treeId)), 'first'), undefined);
    assert.equal(visit(trees, 'first'), direction > 0 ? 'f' : 'g');
    assert.equal(visit(trees, 'none'), undefined);
    assert.equal(visit(trees, null), direction > 0 ? 'd' : 'g');
    for (const list of [[], markedCropTrees, [entry('y', 'B')]]) {
      const review = cycle(list);
      assert.deepEqual(review, { kind: 'marked', entries: markedCropTrees.slice(0, 3), noOp: false });
      assert.equal(stepThrough(review.entries, entry('a'), direction).entry.treeId, direction > 0 ? 'b' : 'c');
    }
  });
}
test('Stage 4 can still reach the last candidate from a marked tree', () => {
  const result = cycle([entry('a'), entry('last')]);
  assert.equal(stepThrough(result.entries, entry('a'), 1)?.entry.treeId, 'last');
});
const stage = n => LESSONS.find(l => l.scenarioId === 'scenario-1' && l.stage === n);
test('manual tending can use Extend throughout the second and later reviews', () => {
  assert.deepEqual(LESSONS.filter(l => l.scenarioId === 'scenario-1').map(l => l.stage), [1, 2, 3, 4]);
  for (const n of [3, 4, 2]) assert.ok(stage(n).extendTreatment || stage(n).steps.every(s => s.extendTreatment), 'Stage ' + n);
});
test('a short review preview cannot finish Stage 3 before four committed years', () => {
  const check = stage(3).steps.find(s => s.id === 'advance-regen').check.all[1];
  for (const year of [8, 10]) {
    for (let elapsed = 0; elapsed <= 4; elapsed++) {
      const snapshot = { view: { source: { ecologicalYear: year + elapsed } } };
      assert.equal(evaluateCheck(check, snapshot, { year, reviewTargetYear: year + 1 }), elapsed === 4);
    }
  }
  // Stage 3 opens on the Stand Map. It never asks for a third thinning.
  assert.equal(stage(3).steps[0].id, 'gap');
  assert.match(stage(3).steps[0].prompt, /at least two European beech/);
  assert.match(stage(3).steps[0].how, /Sessile oak.*more light.*later.*Stand Map/);
  assert.ok(stage(3).steps.every(s => !s.visit));
  for (const s of stage(3).steps) assert.doesNotMatch(s.prompt + ' ' + s.how, /thinning|\bfell\b/i, s.id);
});
test('only one title source, woodland wording before and during the 3D request', () => {
  const read = path => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
  assert.equal(read('multi.html').match(/class="title0"/g).length, 1);
  assert.doesNotMatch(read('walk.js'), /(?:loading|opening) rack (?:1|one|')/i);
  assert.match(read('walk.js'), /Opening the woodland in 3D/);
});
