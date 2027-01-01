import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guidedCropCandidates } from '../../src/Ui/multi/candidate-cycling.js';
import * as runner from '../../src/Ui/multi/tutorial/runner.js';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

test('display falls back to eligible rack trees without changing the half used by Tab and the lesson', () => {
  const halfOf = tree => tree.half;
  const first = { half: 'first' }, second = { half: 'second' };
  const display = (trees, half) => guidedCropCandidates(trees, half, halfOf, true);
  assert.deepEqual(display([first, second], 'first'), [first]);
  assert.deepEqual(display([first, second], 'second'), [second]);
  assert.deepEqual(display([first, second], 'none'), [first, second]);
  assert.deepEqual(display([second], 'first'), [second]);
  assert.deepEqual(display([], 'none'), []);
  assert.deepEqual(guidedCropCandidates([second], 'first', halfOf), []);
  assert.deepEqual(guidedCropCandidates([second], 'none', halfOf), []);
});

test('each missing opening mark takes priority over a later card and recorded completion', () => {
  const rack = { areaId: 'A', cropTreeIds: [], habitatTreeIds: [] };
  const view = { sessionId: 'current', source: { areaIds: 'A,B', ecologicalYear: 0, workRevision: 0 },
    areas: [rack], pending: [], events: [] };
  const snapshot = { view, recipe: { ...LESSON.starter, presetId: null }, economyEnabled: false };
  const crop = { sessionId: view.sessionId, workRevision: 0, rack1ReleaseLinks: [['rival', 'one']] };
  const entry = { activeStepId: 'walk-mark', completedStepIds: LESSON.steps.slice(0, 9).map(s => s.id), baselines: { crop } };
  const missing = () => runner.missingRackMark(LESSON, entry, snapshot)?.id;
  assert.equal(missing(), 'crop');
  rack.cropTreeIds.push('one');
  view.pending.push({ areaId: 'B', treeId: 'rival' });
  assert.equal(missing(), 'mark');
  view.pending[0].areaId = 'A';
  assert.equal(missing(), 'habitat');
  rack.habitatTreeIds.push('protected');
  assert.equal(missing(), 'solo-one');
  rack.cropTreeIds.push('two');
  assert.equal(missing(), 'solo-two');
  rack.cropTreeIds.push('three');
  assert.equal(missing(), undefined);
  view.approved = { orders: view.pending };
  view.pending = [];
  assert.equal(missing(), undefined);
  view.approved = null;
  assert.equal(missing(), 'mark');
  view.source.workRevision++;
  view.events.push({ workRevision: 1, areas: [{ areaId: 'A', fells: [{ treeId: 'rival' }] }] });
  assert.equal(missing(), undefined);
  assert.equal(entry.completedStepIds.length, 9);
});

test('the opening gate is identical before and after loading, including work done while paused', () => {
  const view = { sessionId: 'original', source: { areaIds: 'A,B', ecologicalYear: 0, workRevision: 1 },
    areas: ['A', 'B'].map(areaId => ({ areaId, cropTreeIds: [], habitatTreeIds: [] })), pending: [],
    events: [{ ecologicalYear: 0, workRevision: 1, areas: ['A', 'B'].map(areaId => ({ areaId, fells: [{ treeId: 'old' }] })) }] };
  const entry = { activeStepId: 'mark', baselines: { crop: { sessionId: 'original', workRevision: 0 } } };
  const snapshot = { view, recipe: { ...LESSON.starter, presetId: null }, economyEnabled: false };
  const missing = () => runner.missingRackMark(LESSON, entry, snapshot)?.id;
  const rack = view.areas[0];
  for (const year of [0, 4, 8]) {
    view.source.ecologicalYear = year;
    for (const session of ['original', 'loaded']) {
      view.sessionId = session;
      rack.cropTreeIds = [];
      rack.habitatTreeIds = [];
      assert.equal(missing(), 'crop');
      rack.cropTreeIds = ['oak', 'ash', 'birch'];
      assert.equal(missing(), 'habitat');
      rack.habitatTreeIds = ['retained'];
      assert.equal(missing(), undefined);
      rack.cropTreeIds.pop();
      assert.equal(missing(), 'solo-two');
    }
  }
  // An older continuation with a subsequent thinning may have replaced the original trees.
  view.events.push({ ecologicalYear: 4, areas: [{ areaId: 'A', fells: [{ treeId: 'oak' }] }] });
  rack.cropTreeIds = [];
  rack.habitatTreeIds = [];
  assert.equal(missing(), undefined);
  view.events = [];
  assert.equal(missing(), 'crop');
  entry.completed = true;
  assert.equal(missing(), undefined);
});
