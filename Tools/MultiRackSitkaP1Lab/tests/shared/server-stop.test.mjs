// Run from the lab:  node --test tests/shared/server-stop.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serverStoppedCleanly } from './server-stop.mjs';

test('Linux still needs exit code 0 and empty stderr', () => {
  assert.equal(serverStoppedCleanly({ code: 0, signal: null }, '', 'linux'), true);
  assert.equal(serverStoppedCleanly({ code: 0, signal: null }, ' \n', 'linux'), true);
  assert.equal(serverStoppedCleanly({ code: 0, signal: null }, 'oops', 'linux'), false);
  assert.equal(serverStoppedCleanly({ code: null, signal: 'SIGINT' }, '', 'linux'), false);
  assert.equal(serverStoppedCleanly({ code: 1, signal: null }, '', 'linux'), false);
});

test('Windows accepts only the end the driver asked for, with empty stderr', () => {
  assert.equal(serverStoppedCleanly({ code: null, signal: 'SIGINT' }, '', 'win32'), true);
  assert.equal(serverStoppedCleanly({ code: null, signal: 'SIGINT' }, 'oops', 'win32'), false);
  assert.equal(serverStoppedCleanly({ code: null, signal: 'SIGKILL' }, '', 'win32'), false);
  assert.equal(serverStoppedCleanly({ code: null, signal: 'SIGINT', killed: true }, '', 'win32'), false);
  assert.equal(serverStoppedCleanly({ code: 1, signal: null }, '', 'win32'), false);
  assert.equal(serverStoppedCleanly({ code: 3221225477, signal: null }, '', 'win32'), false);
});

test('a server that never exited or could not start is never clean', () => {
  for (const platform of ['linux', 'win32']) {
    assert.equal(serverStoppedCleanly(null, '', platform), false);
    assert.equal(serverStoppedCleanly({ error: new Error('ENOENT') }, '', platform), false);
  }
});
