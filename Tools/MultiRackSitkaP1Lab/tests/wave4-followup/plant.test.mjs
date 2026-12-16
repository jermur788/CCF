import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onPlantQueue } from '../../src/Ui/multi/commands.js';
import { state } from '../../src/Ui/multi/store.js';
import { competitionRaceRig } from './competition-rig.mjs';

test('F-06 oversized Shelter reply preserves the target and waits for Re-read', async t => {
  const run = competitionRaceRig(t);
  document.getElementById('plant-species').value = 'sessile-oak';
  document.getElementById('plant-opt-shelter').checked = true;
  document.getElementById('plant-opt-spot').checked = true;
  const seen = await run(onPlantQueue, { fail: { path: 'shelter/add', kind: 'budget' } });
  assert.deepEqual(seen, {
    edits: ['plant/add', 'shelter/add'], reads: 0, duringQueue: 0, refused: 0,
    current: false, locked: true, released: true,
  });
  assert.equal(state.competitionTarget.treeId, 'T1');
  assert.equal(state.lock, null);
});
