import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../../src/Ui/multi/store.js';
import { walkGroundPin } from '../../src/Ui/multi/walk.js';

test('a page pin belongs to one woodland and is sent only to a supporting server', () => {
  store.state.view = {sessionId:'one'};
  const capabilities = {groundPin:true};
  const pin = {x:23.5,z:14,rackId:'MA-A',label:'Gap'};
  assert.deepEqual(walkGroundPin(capabilities), {});
  store.setGroundPin(pin);
  assert.deepEqual(store.readGroundPin(), pin);
  for (const old of [null, {}, {walkPreferences:true}, {groundPin:false}, {groundPin:1}]) {
    assert.deepEqual(walkGroundPin(old), {});
  }
  assert.deepEqual(walkGroundPin(capabilities), {groundPin:pin});
  store.clearGroundPin();
  assert.equal(store.readGroundPin(), null);
  store.setGroundPin(pin);
  store.resetSessionUiState();
  assert.equal(store.readGroundPin(), null);
});
