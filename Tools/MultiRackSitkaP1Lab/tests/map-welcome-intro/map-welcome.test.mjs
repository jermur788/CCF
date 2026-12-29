// The "Welcome to the Woodland Map" card is gone: the four-stage Scenario 1 (0fa08e261, 2026-12-27) shows no second welcome after a
// walk. This file keeps what outlives it, without a browser: Stage 1's step order, and progress saved by a page that had the card.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHROME } from '../../src/Ui/multi/tutorial/curriculum.js';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { freshState, salvageState } from '../../src/Ui/multi/tutorial/persistence.js';
import { migrateCourse } from '../../src/Ui/multi/tutorial/runner.js';

const STAGE1_STEP_IDS = ['look-around', 'crop', 'mark', 'habitat', 'solo-one', 'solo-two', 'marks-above', 'competitor-icons', 'rack1-framework', 'walk-mark',
  'rack-overview', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'advance1'];

test('Stage 1 has its 15 step ids in order, none of them a welcome', () => {
  assert.deepEqual(LESSON.steps.map((step) => step.id), STAGE1_STEP_IDS);
  assert.equal(CHROME.stepOf(1, LESSON.steps.length), 'Step 1 of 15');
});

test('progress still waiting on the old welcome loses the flag and keeps everything else', () => {
  const lessons = { [LESSON.lessonId]: { completedStepIds: ['crop'], completed: false, activeStepId: 'mark',
    baselines: { crop: { sessionId: 's', year: 0 } }, thenSnapshot: null } };
  // A separate copy goes in, so a value changed on the way cannot change the expectation with it.
  const saved = salvageState({ ...freshState(), activeLessonId: LESSON.lessonId, lessons: structuredClone(lessons), mapWelcomePending: true });
  assert.equal(saved.mapWelcomePending, true);
  assert.equal(migrateCourse(saved), true);
  assert.equal('mapWelcomePending' in saved, false);
  assert.equal(saved.activeLessonId, LESSON.lessonId);
  assert.deepEqual(saved.lessons, lessons);
});

test('the flag is additive: kept only when exactly true, never added to progress that lacks it', () => {
  assert.equal('mapWelcomePending' in freshState(), false);
  assert.equal(salvageState({ ...freshState(), mapWelcomePending: true }).mapWelcomePending, true);
  for (const value of [false, 'true', 1, null, undefined]) {
    assert.equal('mapWelcomePending' in salvageState({ ...freshState(), mapWelcomePending: value }), false, String(value));
  }
});

test('existing mid-lesson progress saved before this change loads exactly as it was', () => {
  const old = { schemaVersion: 1, opening: 'guided', activeLessonId: LESSON.lessonId, simplifyOverride: false, lessons: {
    [LESSON.lessonId]: { completedStepIds: ['stand-metrics', 'crop'], completed: false, activeStepId: 'mark',
      baselines: { crop: { sessionId: 's', year: 0 } }, thenSnapshot: null } } };
  assert.deepEqual(salvageState(JSON.parse(JSON.stringify(old))), old);
});

test('no welcome copy is left behind, and the card after the walk explains the marks without one', () => {
  assert.deepEqual(Object.keys(CHROME).filter((key) => /welcome/i.test(key)), []);
  const back = LESSON.steps.find((step) => step.id === 'marks-above');
  assert.match(back.prompt, /Find your marks on the Stand Map/);
  assert.match(back.how, /Double gold rings show Crop Trees and double green rings show Habitat Trees\. Dashed amber rings show pending work\./);
  assert.doesNotMatch(back.prompt + ' ' + back.how, /welcome|Step \d+ of|\bManagement\b/i);
});
