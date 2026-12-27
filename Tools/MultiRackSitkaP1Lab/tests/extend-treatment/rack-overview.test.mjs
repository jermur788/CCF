import assert from 'node:assert/strict';
import test from 'node:test';
import { LESSON, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { freshState, lessonEntry, salvageState } from '../../src/Ui/multi/tutorial/persistence.js';
import { migrateCourse, migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';

const previous = LESSON.steps.map(step => step.id).filter(id => id !== 'rack-overview');
previous.splice(previous.indexOf('advance1'), 0, 'rack2-walk');
for (const active of ['walk-mark', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'rack2-walk', 'advance1', null]) {
  test('four-stage progress resumes at ' + (active || 'the next stage'), () => {
    const saved = freshState();
    saved.activeLessonId = active ? LESSON.lessonId : STAGE_2.lessonId;
    const entry = lessonEntry(saved, LESSON.lessonId);
    Object.assign(entry, { course: 4, completed: !active, activeStepId: active,
      completedStepIds: active ? previous.slice(0, previous.indexOf(active)) : previous });
    entry.baselines.crop = { sessionId: 'original', year: 0 };
    if (!active) Object.assign(lessonEntry(saved, STAGE_2.lessonId), { course: 4, activeStepId: 'review', completedStepIds: ['follow-up'] });
    const loaded = salvageState(structuredClone(saved));
    migrateCourse(loaded);
    const resumed = loaded.lessons[LESSON.lessonId];
    migrateLessonEntry(LESSON, resumed);
    assert.equal(resumed.activeStepId, active === 'rack2-walk' ? 'advance1' : active);
    assert.equal(resumed.completed, !active);
    assert.equal(resumed.completedStepIds.includes('rack-overview'), active !== 'walk-mark');
    assert.deepEqual(resumed.completedStepIds.filter(id => id !== 'rack-overview'), entry.completedStepIds);
    assert.deepEqual(resumed.baselines.crop, entry.baselines.crop);
    assert.equal(loaded.activeLessonId, saved.activeLessonId);
    if (!active) assert.equal(loaded.lessons[STAGE_2.lessonId].activeStepId, 'review');
    assert.equal(migrateLessonEntry(LESSON, resumed), false);
  });
}
