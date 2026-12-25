// Playtest Round 2, Phase 2: the stored flag and the copy of the "Welcome to the Woodland Map" card, without a browser.
// The on-page behaviour is checked by drive-map-welcome.mjs in this folder.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHROME } from '../../src/Ui/multi/tutorial/curriculum.js';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { freshState, salvageState } from '../../src/Ui/multi/tutorial/persistence.js';

// Sub-Job 2B (2026-12-25): two navigation cards first, Rack 2's Habitat Tree as its own card, and no History card in Stage 1.
const STAGE1_STEP_IDS = ['look-around', 'overhead-view', 'stand-metrics', 'check-marks', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark',
  'overhead-scan', 'draft-review', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'rack2-walk', 'advance1', 'growthResponse'];

test('the welcome is not a lesson step: Stage 1 keeps its 17 step ids in order', () => {
  assert.deepEqual(LESSON.steps.map((step) => step.id), STAGE1_STEP_IDS);
  assert.equal(CHROME.stepOf(1, LESSON.steps.length), 'Step 1 of 17');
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

test('copy: plain English, names the Woodland Map, racks and the 3D walk, and claims marks only when asked to', () => {
  assert.equal(CHROME.mapWelcomeTitle, 'Welcome to the Woodland Map');
  assert.equal(CHROME.mapWelcomeStart, 'Start Step 1');
  assert.match(CHROME.mapWelcomeWhat('3d'), /extraction racks.*the marks you made on your 3D walk\.$/);
  assert.match(CHROME.mapWelcomeWhat('some'), /the marks you have made\.$/);
  assert.match(CHROME.mapWelcomeWhat('none'), /any marks you add\.$/);
  assert.doesNotMatch(CHROME.mapWelcomeWhat('none'), /made/);
  assert.doesNotMatch(CHROME.mapWelcomeWhat('some'), /3D/);
  assert.match(CHROME.mapWelcomeDo, /tree measurements.*thinning across a whole rack.*extend a treatment to other racks.*advance the years/);
  assert.match(CHROME.mapWelcomePair(true), /big picture and spacing.*3D walk.*trunks and crowns at eye level/);
  assert.match(CHROME.mapWelcomePair(false), /In the desktop app, a 3D walk/);
  for (const text of [CHROME.mapWelcomeTitle, CHROME.mapWelcomeWhat('3d'), CHROME.mapWelcomeDo, CHROME.mapWelcomePair(true)]) {
    assert.doesNotMatch(text, /Step \d+ of|\bManagement\b/);
  }
});
