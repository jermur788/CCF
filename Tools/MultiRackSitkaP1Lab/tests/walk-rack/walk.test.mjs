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

test('a refused edit or save asks the page to recover the active walk', async t => {
  const { hooks } = await import('../../src/Ui/multi/store.js');
  const { call } = await import('../../src/Ui/multi/api.js');
  const { jsonCall } = await import('../../src/Ui/multi/dialogs/saves.js');
  let checks = 0;
  const previous = hooks.checkWalk;
  t.after(() => { hooks.checkWalk = previous; });
  hooks.checkWalk = () => { checks++; };
  const error = { code: 'UnityBridgeLocked', message: 'The 3D view has the woodland open.' };
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error, refusal: error }, { status: 409 }));
  assert.equal((await call('api/multi/crop/mark', {})).kind, 'guard');
  assert.equal((await jsonCall('api/multi/save', 'POST', {})).kind, 'guard');
  assert.equal(checks, 2);
});
