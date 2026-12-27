// Scenario 1 final behaviour fixes (2026-12-22) made Stage 1's History card a saved read card. Sub-Job 2B (2026-12-25, owner
// playtest) removed that card, and the four-stage course (0fa08e261, 2026-12-27) removed the Snapshot card after it: Stage 1 now
// ends when the woodland reaches Year 4. Progress saved by any of those versions must land on the right card, or finish the
// stage when only the removed cards were left.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { checkIdsOf } from '../../src/Ui/multi/tutorial/checks.js';

const ids = LESSON.steps.map(s => s.id);
// The step ids progress was saved with before the card was removed.
const oldIds = ['stand-metrics', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark', 'overhead-scan', 'draft-review',
  'rack2-thinning', 'thinning-execute', 'advance1', 'historyOpen', 'growthResponse'];
const upTo = id => oldIds.slice(0, oldIds.indexOf(id));
const entry = (completedStepIds, activeStepId, completed = false) =>
  ({ completedStepIds: [...completedStepIds], completed, activeStepId, baselines: {}, thenSnapshot: null });

test('Stage 1 has no History or Snapshot card and no open-drawer check: advance1 closes the stage at Year 4', () => {
  assert.equal(ids.includes('historyOpen'), false);
  assert.equal(ids.includes('growthResponse'), false);
  assert.equal(ids.at(-1), 'advance1');
  assert.deepEqual(LESSON.steps.at(-1).check, { all: [{ id: 'woodlandIsStarter' }, { id: 'yearAtLeast', params: { year: 4 } }] });
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('historyOpened')));
});

// Year 4 was reached and only a removed reading card was open, so there is nothing left to do in Stage 1.
const finished = (e, recorded) => {
  migrateLessonEntry(LESSON, e);
  assert.equal(e.completed, true);
  assert.equal(e.activeStepId, null);
  assert.deepEqual(e.completedStepIds.slice(0, recorded.length), recorded, 'the recorded steps are kept');
  assert.ok(ids.every(id => e.completedStepIds.includes(id)), 'nothing in Stage 1 reopens');
};

test('part-finished on the removed History card: Stage 1 is finished and nothing before it is reopened', () => {
  finished(entry(upTo('historyOpen'), 'historyOpen'), upTo('historyOpen'));
});

test('a History card completed with Continue, on the removed Snapshot card: Stage 1 is finished', () => {
  finished(entry(upTo('growthResponse'), 'growthResponse'), upTo('growthResponse'));
});

test('an older entry still before Year 4 stays on advance1', () => {
  const e = entry(upTo('advance1'), 'advance1');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'advance1');
  assert.equal(e.completed, false);
  assert.ok(!e.completedStepIds.includes('advance1'), 'Year 4 is still to come');
});

test('an older entry already past that point (growthResponse active, no History card recorded) is finished too', () => {
  finished(entry(upTo('historyOpen'), 'growthResponse'), upTo('historyOpen'));
});

test('an older completed Stage 1 stays complete, with or without the History card recorded', () => {
  for (const done of [oldIds, oldIds.filter(id => id !== 'historyOpen')]) {
    const e = entry(done, null, true);
    migrateLessonEntry(LESSON, e);
    assert.equal(e.completed, true);
    assert.equal(e.activeStepId, null);
    // Completed journeys are kept exactly as they were (runner.js migrateLessonEntry): no record of a card nobody saw.
    assert.deepEqual(e.completedStepIds, done);
  }
});
