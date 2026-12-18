import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

const first = '1. Read the field tags around your Rack 1 Crop Tree. If you see a wolf tree (the big bad wolf), it is usually the first rival to remove. This large, poorly formed tree often stands as tall as its neighbours or taller (● level or ▲ above), and its spreading crown crowds out better stems. This young plantation has very few wolf trees, so most rivals here are straight neighbours of a similar size. Choose the one whose crown presses hardest on your Crop Tree.';
const second = '2. Spare shielded Crop and Habitat candidates and suppressed stems. A slightly shorter rival (▼) can still crowd the crown. Tick a rival and choose Add 1 to Fell plan.';

test('mark gives a choice when no wolf is present and keeps the shield guidance', () => {
  const mark = LESSON.steps.find(step => step.id === 'mark');
  assert.deepEqual(mark.note.split('\n\n'), [first, second]);
});

test('only the first mark paragraph differs from the Stage 1 base', async () => {
  // The lesson has no imports, so load the pinned Git blob in memory without a second checkout.
  const base = '4a8786bad1482feb60e3abf364122dad0ccfc4a5';
  const path = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
  const source = execFileSync('git', ['show', base + ':' + path], { cwd: import.meta.dirname });
  const { LESSON: original } = await import('data:text/javascript;base64,' + source.toString('base64'));
  const expected = structuredClone(original.steps);
  const mark = expected.find(step => step.id === 'mark');
  mark.note = mark.note.replace(/^[^\n]+/, first);
  assert.deepEqual(LESSON.steps, expected);
});
