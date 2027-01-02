import test from 'node:test';
import assert from 'node:assert/strict';
import { walkLesson } from '../../src/Ui/multi/walk.js';
import { stageThreeProgress } from '../../src/Ui/multi/tutorial/runner.js';
import { lessonById, RETIRED_LESSON, scenarioOneLessonIds } from '../../src/Ui/multi/tutorial/curriculum.js';
import { freshState, lessonEntry, salvageState } from '../../src/Ui/multi/tutorial/persistence.js';

const stages = scenarioOneLessonIds();
for (const stage of [0, 1, 2, 3, 4]) {
  for (const paused of stage ? [false, true] : [false]) {
    test('Stage 3 reset from ' + (stage ? 'Stage ' + stage + (paused ? ' paused' : ' active') : 'no course'), () => {
      const course = freshState();
      if (stage) {
        course.activeLessonId = paused ? null : stages[stage - 1];
        course.mapWelcomePending = true;
        for (const id of [...stages, RETIRED_LESSON, 'controls', 'other-scenario']) {
          Object.assign(lessonEntry(course, id), { completed: true, completedStepIds: ['old'],
            activeStepId: 'old', baselines: { old: {} }, thenSnapshot: { old: true },
            readings: { old: true }, readingSource: { old: true }, savedReadings: { old: true } });
        }
      }
      const before = structuredClone(course);
      stageThreeProgress(course, 'fresh-session');
      const restored = salvageState(course);
      assert.equal(restored.opening, 'guided');
      assert.equal(restored.activeLessonId, stages[2]);
      assert.equal(restored.mapWelcomePending, undefined);
      for (const id of ['controls', 'other-scenario']) assert.deepEqual(restored.lessons[id], before.lessons[id]);
      for (const id of [RETIRED_LESSON, stages[3]]) assert.equal(restored.lessons[id], undefined);
      for (const id of stages.slice(0, 3)) {
        const { steps, stage } = lessonById(id);
        assert.deepEqual(restored.lessons[id], { course: 4, completed: stage < 3, baselines: {}, thenSnapshot: null,
          ...(stage === 3 ? { checkpointSessionId: 'fresh-session' } : {}),
          activeStepId: stage < 3 ? null : 'gap', completedStepIds: stage < 3 ? steps.map(s => s.id) : [] });
      }
      stageThreeProgress(restored, 'fresh-session');
      assert.deepEqual(restored, course);
    });
  }
}

test('walk registration sends only supported Scenario 1 lesson fields', () => {
  const enabled = { walkLesson: true };
  for (const [i, id] of stages.entries()) {
    const lesson = lessonById(id);
    const expected = { id, stage: i + 1 };
    if (i === 2) expected.plantSpeciesId = 'beech';
    if (i === 3) expected.plantSpeciesId = 'sessile-oak';
    assert.deepEqual(walkLesson(enabled, lesson), { lesson: expected });
    for (const old of [null, {}, { groundPin: true }, { walkLesson: false }, { walkLesson: 1 }])
      assert.deepEqual(walkLesson(old, lesson), {});
  }
  for (const other of [null, lessonById('controls'), { scenarioId: 'scenario-2', stage: 3 }])
    assert.deepEqual(walkLesson(enabled, other), {});
});
