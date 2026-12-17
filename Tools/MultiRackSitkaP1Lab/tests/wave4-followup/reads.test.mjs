import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { currentFence, fetchBirchAlderTree, fetchScotsPineTree, readOnlyPost, run } from '../../src/Ui/multi/api.js';
import { reread } from '../../src/Ui/multi/commands.js';
import { renderPlan } from '../../src/Ui/multi/panels/work-plan.js';
import { renderInspector } from '../../src/Ui/multi/panels/inspector.js';
import { hooks, state } from '../../src/Ui/multi/store.js';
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

test('F-02 Re-read retries missing readings once at the same revision and ignores late failures', async t => {
  const queue = competitionRaceRig(t);
  await queue(async () => {
    const server = fetch;
    const stage4 = { models: { adultModelVersion: 1 }, areas: [], pruneLog: [], pendingPrunes: [], approvedPrunes: [] };
    state.stage4 = stage4;
    document.body.getAttribute = name => name === 'data-plan-overlay' ? 'open' : null;
    const replies = {
      'plan/projection': { sessionId: state.view.sessionId, planStateRevision: state.view.planStateRevision,
        before: { basalAreaM2PerHa: 30 }, after: { basalAreaM2PerHa: 29 }, fellSet: 'Pending' },
      'prune/batch/quote': { quote: { eligibleCount: 2 }, display: { excludedByReason: [] } },
      'tree/history': { checkpoints: [{ dbhCm: 21, kind: 'Current' }] },
    };
    const counts = Object.fromEntries(Object.keys(replies).map(path => [path, 0]));
    let failView = false;
    const held = Promise.withResolvers();
    globalThis.fetch = async (path, init) => {
      const route = path.slice('api/multi/'.length);
      if (route === 'view') {
        if (failView) throw Error('offline');
        const frame = await (await server(path, init)).json();
        return { status: 200, json: async () => ({ ...frame, stage4 }) };
      }
      if (!(route in replies)) return server(path, init);
      const n = ++counts[route];
      if (n === 3) await held.promise;
      if (n < 4) throw Error('cancelled');
      return { status: 200, json: async () => replies[route] };
    };
    hooks.renderAll = () => { renderPlan(); renderInspector(); };
    const check = async n => {
      await turn();
      for (let i = 0; i < 5; i++) hooks.renderAll();
      await turn();
      assert.deepEqual(Object.values(counts), [n, n, n]);
    };
    hooks.renderAll();
    await check(1);
    assert.ok(state.planProjectionFailedKey && state.batchPruneQuote.refusal && state.treeHistory.refusal);
    failView = true;
    await reread(true);
    await check(1);
    failView = false;
    await reread(true);
    await check(2);
    await reread(true);
    await check(3);
    await reread(true);
    held.resolve();
    await check(4);
    assert.equal(state.planProjection.after.basalAreaM2PerHa, 29);
    assert.equal(state.batchPruneQuote.quote.eligibleCount, 2);
    assert.equal(state.treeHistory.history.checkpoints[0].dbhCm, 21);
    await reread(true);
    await check(4);
  });
});

test('F-02 closed panels forget failed readings only on explicit Re-read', async t => {
  const queue = competitionRaceRig(t);
  await queue(async () => {
    const caches = ['scotsPineTree', 'birchAlderTree', 'candidates'];
    for (const name of caches) state[name] = { key: 'old', refusal: { code: 'Transport' } };
    state.historyTimelineFailedKey = 'old';
    state.historyTimelineError = 'Unavailable';
    await reread(false);
    for (const name of caches) assert.ok(state[name].refusal);
    assert.equal(state.historyTimelineFailedKey, 'old');
    await reread(true);
    for (const name of caches) assert.equal(state[name], null);
    assert.equal(state.historyTimelineFailedKey, null);
    assert.equal(state.historyTimelineError, null);
  });
});
