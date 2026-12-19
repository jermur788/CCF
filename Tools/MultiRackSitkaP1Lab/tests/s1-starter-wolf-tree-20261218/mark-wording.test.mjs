import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

const first = '1. Read the field tags around your Rack 1 Crop Tree. Do not just take the top-ranked rival: look for a wolf tree (the big bad wolf), a coarse, aggressive rival with a poor stem and a broad crown level with (●) or above (▲) its neighbours. Wolf trees are rare here; most rivals are straight neighbours near its size. Check shields and stem form, then choose the rival whose crown crowds your Crop Tree’s crown the most.';
const second = '2. Spare shielded Crop and Habitat candidates and suppressed stems. A slightly shorter rival (▼) can still crowd the crown. Tick a rival and choose Add 1 to Fell plan.';

test('mark gives a choice when no wolf is present and keeps the shield guidance', () => {
  const mark = LESSON.steps.find(step => step.id === 'mark');
  assert.deepEqual(mark.note.split('\n\n'), [first, second]);
});

test('only the first mark paragraph differs from the Stage 1 base', async () => {
  // The lesson has no imports, so load the pinned Git blob in memory without a second checkout.
  const base = '300d6796ea990a0dd991292db33662d88b618711';
  const path = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
  const source = execFileSync('git', ['show', base + ':' + path], { cwd: import.meta.dirname });
  const { LESSON: original } = await import('data:text/javascript;base64,' + source.toString('base64'));
  const before = original.steps.find(step => step.id === 'mark').note.split('\n\n')[0];
  assert.equal(readFileSync(new URL('../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js', import.meta.url), 'utf8'),
    source.toString().replace(before, first));
  const expected = structuredClone(original.steps);
  const mark = expected.find(step => step.id === 'mark');
  mark.note = mark.note.replace(/^[^\n]+/, first);
  assert.deepEqual(LESSON.steps, expected);
});
