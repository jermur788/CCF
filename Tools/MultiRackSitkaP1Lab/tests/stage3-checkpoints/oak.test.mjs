import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKS, oakProgress } from '../../src/Ui/multi/tutorial/checks.js';

test('earlier oak on both racks count even after death, orders and other species do not complete the goal', () => {
  const oak = { speciesId: 'sessile-oak', plantingYear: 9 };
  const ecology = { planted: [
    { ...oak, areaId: 'MA-A', juvenileId: 'first', isActive: false },
    { speciesId: 'beech', juvenileId: 'beech' },
  ] };
  const snapshot = { view: { pending: [] }, ecology };
  assert.deepEqual(oakProgress(snapshot), { planted: 1, ready: false });
  for (const list of ['pendingPlanting', 'approvedPlanting']) {
    ecology[list] = [{ ...oak, kind: 'Shelter' }];
    assert.equal(oakProgress(snapshot).ready, false);
    ecology[list] = [{ ...oak, kind: 'Plant' }];
    assert.deepEqual(oakProgress(snapshot), { planted: 1, ready: true });
    assert.equal(CHECKS.oakExecuted(snapshot), false);
    ecology[list] = [];
  }
  ecology.planted.push({ ...oak, areaId: 'MA-B', juvenileId: 'second' });
  assert.equal(CHECKS.oakExecuted(snapshot), true);
  snapshot.view.pending = [{ kind: 'Fell' }];
  assert.equal(CHECKS.oakExecuted(snapshot), false);
});
