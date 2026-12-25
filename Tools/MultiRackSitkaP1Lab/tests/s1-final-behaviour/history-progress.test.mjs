// Scenario 1 final behaviour fixes (2026-12-22) made Stage 1's History card a saved read card. Sub-Job 2B (2026-12-25, owner
// playtest) removes that card: the first review reads the Review Snapshot only. Stored progress from either version must land
// on the right card. The browser driver beside this file checks the same in the real page.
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

test('Stage 1 has no History card or open-drawer check: the Snapshot card follows advance1 and closes the stage', () => {
  assert.equal(ids.includes('historyOpen'), false);
  assert.equal(ids.indexOf('growthResponse'), ids.indexOf('advance1') + 1);
  assert.equal(ids.at(-1), 'growthResponse');
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('historyOpened')));
});

test('part-finished on the removed History card: opens the Snapshot card, unfinished, with nothing before it reopened', () => {
  const e = entry(upTo('historyOpen'), 'historyOpen');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'growthResponse');
  assert.equal(e.completed, false);
  assert.ok(upTo('historyOpen').every(id => e.completedStepIds.includes(id)));
  assert.ok(!e.completedStepIds.includes('growthResponse'));
});

test('a History card completed with Continue keeps its place on the Snapshot card', () => {
  const e = entry(upTo('growthResponse'), 'growthResponse');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'growthResponse');
  assert.deepEqual(e.completedStepIds.slice(0, 12), upTo('growthResponse'), 'the recorded steps are kept');
});

test('an older entry still before Year 4 stays on advance1', () => {
  const e = entry(upTo('advance1'), 'advance1');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'advance1');
  assert.ok(!e.completedStepIds.includes('growthResponse'));
});

test('an older entry already past that point (growthResponse active, no History card recorded) stays there', () => {
  const e = entry(upTo('historyOpen'), 'growthResponse');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'growthResponse');
  assert.equal(e.completed, false);
});

test('an older completed Stage 1 stays complete, with or without the History card recorded', () => {
  for (const done of [oldIds, oldIds.filter(id => id !== 'historyOpen')]) {
    const e = entry(done, null, true);
    migrateLessonEntry(LESSON, e);
    assert.equal(e.completed, true);
    assert.equal(e.activeStepId, null);
    assert.ok(ids.every(id => e.completedStepIds.includes(id)), 'the new cards count as passed');
  }
});
