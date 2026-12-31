import assert from 'node:assert/strict';
import { fresh, idle, plan, settle } from '../stand-map-playtest-ux-20261231/session.mjs';

// A five-rack page already re-reads the overview and visible racks after every Execute.
// Dropping the opt-in header emulates a server which still sends the ordinary full view.
for (const full of [false,true]) await fresh(async page => {
  await page.evaluate(async () => {
    const created = await api.call('api/multi/woodland/new', {
      fence:api.currentFence(), choice:'preset', presetId:'fm-064-sitka-edge-broadleaves-v1',
      economyEnabled:false, confirmDiscardUnsaved:true,
    });
    if (created.kind !== 'ok') throw Error(created.kind);
    const rack = created.payload.view.areas[0];
    const added = await api.call('api/multi/pending/add', {
      fence:api.fenceOfReply(created.payload), areaId:rack.areaId,
      treeId:rack.trees.find(t => t.isLiving).treeId, reason:'Thinning', replyMode:'delta',
    });
    if (added.kind !== 'ok') throw Error(added.kind);
    store.resetSessionUiState();
    const refreshed = await api.refreshMultiStandFrame(rack.areaId,false,'Read');
    if (refreshed.kind !== 'ok') throw Error(refreshed.kind);
  });
  await page.click(plan);
  await page.click('#plan-compare-toggle');
  await page.click('#approve');
  await page.waitForSelector('#execute:enabled');
  await idle(page);
  await settle(page);
  assert.ok(await page.evaluate(() => store.state.planCompare));
  if (full) await page.route('**/plan/execute', async route => {
    const headers = route.request().headers();
    delete headers['x-multi-reply-mode'];
    await route.continue({headers});
  });
  const result = page.waitForResponse('**/plan/execute');
  await page.click('#execute');
  const reply = await (await result).json();
  assert.equal(Boolean(reply.view), full);
  if (!full) assert.deepEqual(Object.keys(reply), ['replyMode','execution']);
  await idle(page);
  await settle(page);
  const actual = await page.evaluate(() => {
    const {view,planCompare,lastExecution} = store.state;
    return [view.events.length, view.approved, planCompare, lastExecution.executionKey, store.allAreas().length];
  });
  assert.deepEqual(actual,[1,null,null,reply.execution.executionKey,5]);
  console.log('PASS five racks', {full});
});
