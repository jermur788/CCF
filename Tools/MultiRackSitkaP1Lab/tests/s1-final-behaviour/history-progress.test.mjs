// Scenario 1 final behaviour fixes (2026-12-22): the Stage 1 History card is a saved read card, so stored progress (current
// or from an older build) lands on the right card. The browser driver beside this file checks the same in the real page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { checkIdsOf } from '../../src/Ui/multi/tutorial/checks.js';

const ids = LESSON.steps.map(s => s.id);
const upTo = id => ids.slice(0, ids.indexOf(id));
const entry = (completedStepIds, activeStepId, completed = false) =>
  ({ completedStepIds: [...completedStepIds], completed, activeStepId, baselines: {}, thenSnapshot: null });

test('the History card is a Continue card between advance1 and growthResponse with no open-drawer check', () => {
  const card = LESSON.steps.find(s => s.id === 'historyOpen');
  assert.equal(card.kind, 'read');
  assert.equal('check' in card, false);
  assert.equal(ids.indexOf('historyOpen'), ids.indexOf('advance1') + 1);
  assert.equal(ids.indexOf('growthResponse'), ids.indexOf('historyOpen') + 1);
  assert.ok(LESSON.steps.every(s => !checkIdsOf(s.check).includes('historyOpened')));
  assert.match(card.how, /choose Continue/);
});

test('part-finished on the History card stays on it, unfinished', () => {
  const e = entry(upTo('historyOpen'), 'historyOpen');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'historyOpen');
  assert.equal(e.completed, false);
  assert.ok(!e.completedStepIds.includes('historyOpen'));
});

test('a History card completed with Continue is never reopened', () => {
  const e = entry(upTo('growthResponse'), 'growthResponse');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'growthResponse');
  assert.deepEqual(e.completedStepIds, upTo('growthResponse'));
});

test('an older entry still before Year 4 (no History card in its list) reaches the History card in order', () => {
  const e = entry(upTo('advance1'), 'advance1');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'advance1');
  assert.ok(!e.completedStepIds.includes('historyOpen'));
});

test('an older entry already past that point (growthResponse active) is not sent back to History', () => {
  const e = entry(upTo('historyOpen'), 'growthResponse');
  migrateLessonEntry(LESSON, e);
  assert.equal(e.activeStepId, 'growthResponse');
  assert.ok(e.completedStepIds.includes('historyOpen'));
});

test('an older completed Stage 1 without the History card stays complete', () => {
  const e = entry(ids.filter(id => id !== 'historyOpen'), null, true);
  migrateLessonEntry(LESSON, e);
  assert.equal(e.completed, true);
  assert.equal(e.activeStepId, null);
  assert.ok(e.completedStepIds.includes('historyOpen'));
});
