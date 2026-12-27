import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

// The four-stage lesson lets the player choose the rival. The live icon key
// carries form and protection information beside the actual competitors.
test('mark invites a choice without prescribing a rival or tree number', () => {
  const mark = LESSON.steps.find(step => step.id === 'mark');
  assert.equal(mark.prompt, 'Which crowns crowd your Crop Tree?');
  assert.equal(mark.how, 'Select the marked tree. Tick one rival in the Tree panel, or two if needed. Choose Add to Fell Plan.');
  assert.equal(mark.why, 'Removing a competing neighbour to give the crown room is called releasing it. You decide which side needs space.');
  assert.equal(mark.iconKey, 'release');
  assert.equal(mark.note, undefined);
});

test('Stage 1 and Stage 2 match the four-stage playtest wording of 2026-12-27', async () => {
  // Load the deliberate copy revision directly from Git, without a second checkout.
  const base = 'fe0593ce07b7d611b28ed67ca0a855194d4bd4be';
  const path = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
  const source = execFileSync('git', ['show', base + ':' + path], { cwd: import.meta.dirname });
  assert.equal(readFileSync(new URL('../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js', import.meta.url), 'utf8'),
    source.toString());
  const approved = await import('data:text/javascript;base64,' + source.toString('base64'));
  assert.deepEqual(LESSON.steps, approved.LESSON.steps);

  // The new copy and the retired walk are the only intentional changes to the earlier lesson.
  const earlier = execFileSync('git', ['show', '1807605cbf0ec07880eb5dbe9a5ea4aeb9df5e93:' + path], { cwd: import.meta.dirname });
  const old = await import('data:text/javascript;base64,' + earlier.toString('base64'));
  const unchanged = steps => steps.filter(step => !['walk-mark', 'rack-overview', 'rack2-thinning', 'rack2-walk', 'follow-up'].includes(step.id));
  for (const key of ['LESSON', 'STAGE_2']) assert.deepEqual(unchanged(approved[key].steps), unchanged(old[key].steps));
});
