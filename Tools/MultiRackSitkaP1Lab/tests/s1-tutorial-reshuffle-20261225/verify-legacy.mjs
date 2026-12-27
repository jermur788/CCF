// Run with the external directory of observed browser progress. Never rewrite a player's progress.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { migrateCourse, migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { lessonById, scenarioOneComplete, scenarioOnePlan } from '../../src/Ui/multi/tutorial/curriculum.js';
import { salvageState } from '../../src/Ui/multi/tutorial/persistence.js';

const checkpoints = [
  ['beech-plant', 'choose-planting'],
  ['builder-unlocked', null, true],
  ['comparison', 'closing'],
  ['growth', 'review'],
  ['scenario-complete', null, true],
  ['sessile-oak-plant', 'structure'],
  ['skip-to-36', 'final-history'],
  ['stage-2-complete', null],
  ['stage-3-complete', null],
  ['stage-4-complete', 'final-history'],
];

function migrate(saved) {
  const progress = salvageState(saved);
  migrateCourse(progress);
  for (const [id, entry] of Object.entries(progress.lessons)) {
    const lesson = lessonById(id);
    if (lesson) migrateLessonEntry(lesson, entry);
  }
  return progress;
}

for (const [checkpoint, target, complete = false] of checkpoints) {
  const file = join(process.argv[2], 'old-' + checkpoint + '.json');
  const source = JSON.parse(await readFile(file, 'utf8'));
  const progress = migrate(structuredClone(source));
  assert.equal(progress.lessons[progress.activeLessonId].activeStepId, target, checkpoint);
  assert.equal(scenarioOneComplete(progress), complete, checkpoint);
  assert.equal(scenarioOnePlan(progress).mode, complete ? 'replay' : 'continue-or-start', checkpoint);
  assert.deepEqual(progress.lessons['01-reading-releasing'].thenSnapshot, source.lessons['01-reading-releasing'].thenSnapshot);
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(progress))), progress, checkpoint + ' is stable after reload');
  console.log('PASS', checkpoint, target ?? 'stage complete', complete ? 'replay' : 'continue');
}
