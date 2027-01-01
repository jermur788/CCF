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

test('Stage 1 and Stage 2 match the Stand Map lesson with competitor icons and comparison before the walk', async () => {
  // Keep the earlier wording comparison below and pin the full lesson after the two later teaching changes.
  const base = '1f500472e753500636b1a33e9e13197b457f8228';
  const path = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
  const source = execFileSync('git', ['show', base + ':' + path], { cwd: import.meta.dirname });
  const current = execFileSync('git', ['show', '4f2df708e643cc87cdfdb76ae8b19dd4eb5dca63:' + path], { cwd: import.meta.dirname });
  // Pin both wording changes after the owner lifted the freeze on the Select Tree wording.
  const firstCard = current.toString().replace('Select Tree shows each tree’s details in the Tree panel.',
    'Click a tree to see its details in the Tree panel.');
  assert.notEqual(firstCard, current.toString());
  const secondCard = firstCard.replace('Use Overhead (O) and Select Tree.',
    'Use Overhead (O) and click a tree. If a tool is on, press Esc to switch it off.');
  assert.notEqual(secondCard, firstCard);
  const expected = secondCard.replace("'A Crop Tree is one you choose to grow on for timber. Nothing is cut yet.'", 'null');
  assert.notEqual(expected, secondCard);
  assert.equal(readFileSync(new URL('../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js', import.meta.url), 'utf8'),
    expected);
  const approved = await import('data:text/javascript;base64,' + source.toString('base64'));
  const latest = await import('data:text/javascript;base64,' + Buffer.from(expected).toString('base64'));
  assert.deepEqual(LESSON.steps, latest.LESSON.steps);

  // The opening walk keeps its checks, rack and visit. Only the player-facing guidance changed.
  const opening = lesson => {
    const { how, overhead, ...other } = lesson.steps[0];
    return { ...other, spotlightOnMap: overhead.spotlight };
  };
  // Compare all the other unchanged cards with the earlier lesson.
  const earlier = execFileSync('git', ['show', '1807605cbf0ec07880eb5dbe9a5ea4aeb9df5e93:' + path], { cwd: import.meta.dirname });
  const old = await import('data:text/javascript;base64,' + earlier.toString('base64'));
  assert.deepEqual(opening(approved.LESSON), opening(old.LESSON));
  const unchanged = steps => steps.filter(step => !['look-around', 'walk-mark', 'rack-overview', 'rack2-thinning', 'rack2-walk', 'follow-up'].includes(step.id));
  for (const key of ['LESSON', 'STAGE_2']) assert.deepEqual(unchanged(approved[key].steps), unchanged(old[key].steps));
});
