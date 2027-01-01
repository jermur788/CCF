// --legacy runs the same fixtures through the original page commands on a pre-discard build.
import assert from 'node:assert/strict';
import { fresh, idle, plan, settle } from '../stand-map-playtest-ux-20261231/session.mjs';
import { throughIntroduction } from '../shared/opening-flow.mjs';

const legacy = process.argv.includes('--legacy');
await fresh(async page => {
  await page.evaluate(async () => {
    const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null,
      widthM: 60, lengthM: 48, laneCount: 3, startAgeYears: 40, stemsPerHa: 650,
      seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };
    const made = await api.call('api/multi/woodland/new', { fence: api.currentFence(), choice: 'custom',
      recipe, economyEnabled: true, confirmDiscardUnsaved: true });
    if (made.kind !== 'ok') throw Error(JSON.stringify(made.payload?.refusal || made.kind));
  });
  await page.reload();
  await throughIntroduction(page);
  await page.click('#start-resume');
  await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
  await page.evaluate(async () => {
    window.store = await import('./multi/store.js');
    window.api = await import('./multi/api.js');
    window.commands = await import('./multi/commands.js');
    window.work = await import('./multi/panels/work-plan.js');
  });
  await idle(page);
  await page.click(plan);
  const calls = [];
  page.on('request', req => {
    if (req.method() === 'POST' && /\/(remove|discard|cancel|approve|execute|advance|skip)$/.test(req.url()))
      calls.push(req.url().split('/api/multi/')[1]);
  });

  async function queue(fells, clears) {
    await page.evaluate(async ([n, m]) => {
      const frame = (await api.call('api/multi/view')).payload;
      let fence = api.fenceOfReply(frame);
      async function send(path, body) {
        const result = await api.call('api/multi/' + path, { fence, ...body });
        if (result.kind !== 'ok') throw Error(JSON.stringify(result.payload?.refusal || result.kind));
        fence = api.fenceOfReply(result.payload);
      }
      for (const {areaId, trees} of frame.view.areas) {
        for (const {treeId} of trees.filter(t => t.isLiving).slice(0, n))
          await send('pending/add', { areaId, treeId, reason: 'Thinning', replyMode: 'delta' });
        const rack = frame.stage4.areas.find(a => a.areaId === areaId);
        for (const {column, row} of rack.ground.slice(0, m))
          await send('clear/add', { areaId, column, row });
      }
      await commands.reread(false);
    }, [fells, clears]);
    await idle(page);
    await settle(page);
    assert.deepEqual(await page.evaluate(() => [store.state.view.areas.length, work.planWorkCount()]), [3, 3 * (fells + clears)]);
    calls.length = 0;
  }

  for (const [fells, clears] of [[20, 0], [4, 3]]) {
    await queue(fells, clears);
    const count = 3 * (fells + clears);
    const result = await page.evaluate(async old => {
      const { state } = store;
      const before = api.currentFence();
      const total = work.planWorkCount();
      const undo = JSON.stringify(state.markUndo);
      const start = performance.now();
      if (old) {
        // On this base removeClear does not return its promise. Await the same run() directly.
        for (const {areaId, column, row} of store.pendingClears())
          await api.run('api/multi/clear/remove', { fence: api.currentFence(), areaId, column, row }, 'Remove clear', null, 'plan-heading');
        for (const {areaId, treeId} of state.view.pending) await commands.removePending(areaId, treeId);
      } else {
        const [first, second] = await Promise.all([commands.discardForSkip(), commands.discardForSkip()]);
        if (!first.done || second.done || first.removed !== total)
          throw Error(JSON.stringify({first, second}));
      }
      return { ms: Math.round(performance.now() - start), remaining: work.planWorkCount(),
        unchanged: JSON.stringify(before.source) === JSON.stringify(state.view.source) &&
          before.sessionId === state.view.sessionId && undo === JSON.stringify(state.markUndo),
        revision: state.view.planStateRevision - before.planStateRevision };
    }, legacy);
    console.log({ legacy, count, requests: calls.length, ...result });
    assert.equal(result.revision, count);
    assert.equal(result.remaining, 0);
    assert.ok(result.unchanged);
    if (legacy) assert.equal(calls.length, count);
    else {
      assert.deepEqual(calls, ['plan/discard']);
      assert.ok(result.ms < 3000);
    }
  }

  if (legacy) return;
  await queue(1, 0);
  await page.evaluate(() => api.run('api/multi/plan/approve', { fence: api.currentFence() }, 'Approve'));
  assert.ok(await page.evaluate(() => Boolean(store.state.view.approved)));
  assert.deepEqual(await page.evaluate(() => commands.discardForSkip()), { done: true, removed: 3 });
  assert.deepEqual(calls, ['plan/approve', 'plan/discard']);
  assert.deepEqual(await page.evaluate(() => commands.discardForSkip()), { done: true, removed: 0 });

  for (const fault of ['lost', 'unreadable']) {
    await queue(1, 0);
    const recovery = await page.evaluate(async fault => {
      // The server commits. Lose just its answer, without generating a browser network error.
      const original = window.fetch;
      window.fetch = async (...args) => {
        const response = await original(...args);
        if (!response.url.endsWith('/plan/discard')) return response;
        if (fault === 'lost') throw Error('lost reply');
        return new Response('{');
      };
      try {
        const result = await commands.discardForSkip();
        if (result.done) commands.sendAdvance(false);
        const locked = Boolean(store.state.lock);
        await commands.reread(true);
        return [result, locked, Boolean(store.state.lock), work.planWorkCount(), store.state.view.source.ecologicalYear];
      } finally { window.fetch = original; }
    }, fault);
    assert.deepEqual(recovery, [{ done: false, removed: 0 }, true, false, 0, 0]);
    assert.deepEqual(calls, ['plan/discard']);
  }
  console.log('PASS approved, empty, lost and unreadable replies, re-read without advancing');

  // Z records each extraction rack removal except the last, as in the original sequence.
  const undo = await page.evaluate(async () => {
    const made = await api.call('api/multi/woodland/new', { fence: api.currentFence(), choice: 'scenario-2',
      presetId: 'working-mixed-forest-v2', stormModel: 0, economyEnabled: false, confirmDiscardUnsaved: true });
    const staged = await api.call('api/multi/extraction-rack/stage', { fence: api.fenceOfReply(made.payload), centreXM: 54 });
    if (staged.kind !== 'ok') throw Error(JSON.stringify(staged.payload?.refusal || staged.kind));
    await commands.reread(false);
    const orders = store.state.view.pending;
    const expected = orders.slice(0, -1).slice(-store.MARK_UNDO_LIMIT).map(o => o.treeId);
    const result = await commands.discardForSkip();
    const actual = store.state.markUndo.filter(e => e.kind === 'rack-order-out').map(e => e.treeId);
    return { expected, actual, result };
  });
  assert.ok(undo.result.done && undo.expected.length > 0);
  assert.deepEqual(undo.actual, undo.expected);
  console.log('PASS extraction rack Undo', undo.actual.length);
});
console.log('PASS discard, zero console and page errors');
