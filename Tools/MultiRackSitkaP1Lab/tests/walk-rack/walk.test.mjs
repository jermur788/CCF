import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkSummary } from '../../src/Ui/multi/walk.js';

const added = { before: null, after: 'CropTree' };
const removed = { before: 'PendingFell', after: null };
const swapped = { before: 'CropTree', after: 'HabitatTree' };

test('walk summary counts net changes, including cancellation and expiry', () => {
  const summary = (...changes) => walkSummary({ state: 'returned', changes });
  assert.equal(summary(), 'Returned from 3D walk — no new marks staged');
  assert.equal(summary(added), 'Returned from 3D walk — 1 mark added to your draft Work Plan');
  assert.equal(summary(added, added, added), 'Returned from 3D walk — 3 marks added to your draft Work Plan');
  assert.match(summary(removed, swapped), /1 mark removed.*1 mark changed/);
  assert.match(walkSummary({ state: 'cancelled', changes: [added] }), /cancelled.*1 mark stays in/);
  assert.match(walkSummary({ state: 'expired', changes: [swapped] }), /stopped responding.*1 mark changed/);
});
