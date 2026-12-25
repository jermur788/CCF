import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

// e1c8f8ccd and 7ae5b06a1 replaced the two numbered wolf-tree paragraphs with one shorter paragraph about the numbered rings;
// the choice between rivals and the shield guidance moved to "Show me how".
const note = 'A Competitor is a rival for space and light. On the Woodland Map, your Crop Tree’s rivals get numbered rings: red for the strongest, then orange and yellow. Look for a crown that touches or overlaps yours. Here the strongest rival, number 1, is the one to start with. Tick #1 in Competitors and choose Add 1 to Fell plan.';
const how = 'Choose one rival for a lighter release or two for a stronger one. If you chose a different Crop Tree, compare its own unshielded rivals. Match each numbered tag to its row. The trunk icon shows stem form. The symbol beside it compares crown height with your selected tree.';

test('mark gives a choice when no wolf is present and keeps the shield guidance', () => {
  const mark = LESSON.steps.find(step => step.id === 'mark');
  assert.deepEqual(mark.note.split('\n\n'), [note]);
  assert.equal(mark.how, how);
});

test('the Stage 1 and Stage 2 lesson file is exactly the last approved wording (Sub-Job 2B, tutorial and pacing)', async () => {
  // The lesson has no imports, so load the pinned Git blob in memory without a second checkout. A deliberate copy change
  // moves this pin to its own commit.
  const base = '177705d5b16fa2a21061584b9c05fce4ea0cafe7';
  const path = 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
  const source = execFileSync('git', ['show', base + ':' + path], { cwd: import.meta.dirname });
  assert.equal(readFileSync(new URL('../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js', import.meta.url), 'utf8'),
    source.toString());
  const { LESSON: approved } = await import('data:text/javascript;base64,' + source.toString('base64'));
  assert.deepEqual(LESSON.steps, approved.steps);
});
