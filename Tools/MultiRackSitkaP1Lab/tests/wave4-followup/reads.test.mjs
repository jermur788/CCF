import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { currentFence, fetchBirchAlderTree, fetchScotsPineTree, readOnlyPost, run } from '../../src/Ui/multi/api.js';
import { state } from '../../src/Ui/multi/store.js';
import { competitionRaceRig } from './competition-rig.mjs';

const read = path => readOnlyPost('api/multi/' + path, { fence: currentFence() });
const edit = () => run('api/multi/pending/add', { fence: currentFence(), areaId: 'MA-A', treeId: 'T2' }, 'Add');

test('F-01 edit waits for every older read, then sends once. Reads during the edit skip the obsolete revision', async t => {
  const queue = competitionRaceRig(t);
  const server = fetch;
  await queue(async () => {
    const held = new Map();
    const writes = [];
    const releaseEdit = Promise.withResolvers();
    const before = currentFence();
    globalThis.fetch = async (path, init) => {
      if (path.endsWith('/pending/add')) {
        writes.push(JSON.parse(init.body).fence);
        await releaseEdit.promise;
        return server(path, init);
      }
      if (path.endsWith('/competition')) return server(path, init);
      const gate = Promise.withResolvers();
      held.set(path, gate);
      await gate.promise;
      return { status: 200, json: async () => ({ tree: {} }) };
    };
    const reads = [read('plan/projection'), read('prune/batch/quote'), read('tree/history'),
      fetchScotsPineTree('MA-A', 'T1'), fetchBirchAlderTree('MA-A', 'T1')];
    await turn();
    assert.equal(held.size, 5);
    const command = edit();
    const late = read('tree/history');
    const gates = [...held.values()];
    for (const gate of gates) {
      await turn();
      assert.deepEqual(writes, [], 'an edit overtook a held read');
      gate.resolve();
    }
    await Promise.all(reads);
    await turn();
    assert.deepEqual(writes, [before]);
    releaseEdit.resolve();
    await command;
    await late;
    assert.equal(currentFence().planStateRevision, before.planStateRevision + 1);
    globalThis.fetch = server;
  });
});

test('F-01 a stuck fetch is aborted and cannot hold an edit forever', async t => {
  const queue = competitionRaceRig(t);
  await queue(async () => {
    const server = fetch;
    let signal;
    globalThis.fetch = (path, init) => {
      if (!path.endsWith('/projection')) return server(path, init);
      signal = init.signal;
      return new Promise(() => {}); // even a transport that ignores cancellation
    };
    const pending = read('plan/projection');
    const before = state.view.planStateRevision;
    await edit();
    assert.equal(signal?.aborted, true);
    assert.equal((await pending).kind, 'transport');
    assert.equal(state.view.planStateRevision, before + 1);
    globalThis.fetch = server;
  });
});
