import assert from 'node:assert/strict';
import { fresh, add, idle, settle, plan } from '../stand-map-playtest-ux-20261231/session.mjs';

// Use the same three-rack woodland as the batch command test, but drive the real Skip dialogs.
async function threeRackPlan(page) {
  await page.evaluate(async () => {
    const recipe = { generatorId:'ccf-2d-forest-maker', generatorVersion:1, presetId:null,
      widthM:60, lengthM:48, laneCount:3, startAgeYears:40, stemsPerHa:650,
      seed:20261202, speciesMix:'CustomSplit', oakPercent:20, beechPercent:20 };
    const made = await api.call('api/multi/woodland/new', { fence:api.currentFence(), choice:'custom',
      recipe, economyEnabled:true, confirmDiscardUnsaved:true });
    if (made.kind !== 'ok' || !api.applyPayload(made.payload,false)) throw Error(made.kind);
    let fence = api.currentFence();
    for (const rack of store.state.view.areas) {
      for (const tree of rack.trees.filter(t => t.isLiving).slice(0,20)) {
        const added = await api.call('api/multi/pending/add', { fence, areaId:rack.areaId,
          treeId:tree.treeId, reason:'Thinning', replyMode:'delta' });
        if (added.kind !== 'ok') throw Error(added.kind);
        fence = api.fenceOfReply(added.payload);
      }
    }
    const { reread } = await import('./multi/commands.js');
    await reread(false);
  });
  await idle(page);
  await page.click(plan);
  assert.deepEqual(await page.evaluate(() => store.state.view.areas.map(rack =>
    store.state.view.pending.filter(o => o.areaId === rack.areaId).length)), [20,20,20]);
}

const scenario = process.argv[2] || 'review';
const refusal = route => route.fulfill({ json:{ error:{ code:'TestGuard', message:'Refused for this test.' } } });
await fresh(async page => {
  if (scenario === 'batch') await threeRackPlan(page);
  else await add(page, 3);
  const calls = [];
  page.on('request', r => {
    const path = r.url().split('/multi/')[1];
    if (r.method() === 'POST' && path !== 'plan/projection' && /^(plan|pending)\/|^year\/(skip|advance)$/.test(path)) calls.push(path);
  });
  const focused = () => page.evaluate(() => document.activeElement.id);
  const snapshot = () => page.evaluate(() => {
    const v = store.state.view;
    return [v.pending.length, v.approved?.orders.length || 0, v.events.length, v.source.ecologicalYear];
  });
  async function open(id) {
    await page.click('#advance-more');
    await page.click('#skip-' + id);
    await page.waitForSelector('#consent-dialog[open]');
    assert.equal(await focused(), 'consent-keep');
    assert.match(await page.innerText('#consent-title'), /Skip/);
  }
  async function confirm(result) {
    await page.waitForSelector('#skip-dialog[open]');
    assert.equal(await focused(), 'skip-cancel');
    assert.match(await page.innerText('#skip-text'), result);
    assert.ok(!calls.includes('year/skip'));
  }
  async function discardStopped() {
    const message = /Discard was not confirmed.*no years were skipped/;
    await stopped(message);
    await page.locator('#announce').filter({hasText:message}).waitFor({state:'attached'});
    assert.deepEqual(calls, ['plan/discard']);
  }
  async function stopped(message) {
    await page.locator('#alert').filter({ hasText:message }).waitFor();
    await idle(page);
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal((await snapshot())[3], 0);
    assert.ok(!calls.includes('year/advance'));
  }
  if (scenario === 'batch') {
    await open('review');
    assert.match(await page.innerText('#consent-text'), /^60 orders/);
    const start = performance.now();
    await page.click('#consent-advance');
    await confirm(/Orders discarded/);
    const ms = Math.round(performance.now() - start);
    console.log('60 orders across three racks, discard click to Skip confirmation', {ms,requests:calls.length});
    assert.deepEqual(await snapshot(), [0,0,0,0]);
    assert.deepEqual(calls, ['plan/discard']);
    assert.equal(await page.evaluate(async () => (await import('./multi/panels/work-plan.js')).planWorkCount()), 0);
    assert.ok(ms < 3000, 'Discard and show confirmation within three seconds');
    await page.click('#skip-confirm');
    await page.waitForFunction(() => store.state.view.source.ecologicalYear === 4);
    assert.deepEqual(calls, ['plan/discard','year/skip']);
  } else if (scenario === 'review') {
    for (const id of ['review','cycles-2','cycles-3']) {
      await page.click('#side [data-pane-button="tree"]');
      await open(id);
      if (id === 'review') await page.keyboard.press('Escape');
      else await page.keyboard.press('Enter');
      assert.ok(await page.locator(plan).evaluate(el => el === document.activeElement));
    }
    assert.deepEqual(calls, []);
    await open('review');
    await page.dblclick('#consent-execute');
    await confirm(/carried out/);
    assert.deepEqual(await snapshot(), [0,0,1,0]);
    assert.deepEqual(calls, ['plan/approve','plan/execute']);
    await page.click('#skip-confirm');
    await page.waitForFunction(() => store.state.view.source.ecologicalYear > 0);
    assert.deepEqual(calls, ['plan/approve','plan/execute','year/skip']);
  } else if (scenario === 'discard') {
    await open('cycles-2');
    await page.click('#consent-advance');
    await confirm(/Orders discarded/);
    assert.deepEqual(calls, ['plan/discard']);
    await page.keyboard.press('Escape');
    await stopped(/Orders discarded.*Skip cancelled/);
    assert.deepEqual(await snapshot(), [0,0,0,0]);
    await add(page, 1);
    await page.click('#approve');
    await idle(page);
    await open('cycles-3');
    await page.click('#consent-advance');
    await confirm(/Orders discarded/);
    assert.deepEqual(calls, ['plan/discard','pending/add','plan/approve','plan/discard']);
    await page.click('#skip-confirm');
    await page.waitForFunction(() => store.state.view.source.ecologicalYear === 12);
    assert.deepEqual(await snapshot(), [0,0,0,12]);
  } else if (scenario === 'refusal') {
    for (const step of ['approve','execute']) {
      await page.route('**/plan/' + step, refusal, {times:1});
      await open('cycles-3');
      await page.click('#consent-execute');
      await stopped(/No years were skipped/);
      assert.match(await page.innerText('#alert'), /Refused for this test/);
      assert.deepEqual(await snapshot(), step === 'approve' ? [3,0,0,0] : [0,3,0,0]);
    }
    await open('cycles-2');
    await page.click('#consent-execute');
    await confirm(/carried out/);
    await page.click('#skip-cancel');
    await stopped(/carried out.*Skip cancelled/);
    assert.deepEqual(await snapshot(), [0,0,1,0]);
    assert.deepEqual(calls, ['plan/approve','plan/approve','plan/execute','plan/execute']);
  } else if (scenario === 'lost') {
    await page.route('**/plan/execute', async route => {
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      await route.fulfill({json:{}});
    },{times:1});
    await open('review');
    await page.click('#consent-execute');
    await stopped(/No years were skipped/);
    assert.ok(await page.evaluate(() => store.state.lock));
    assert.deepEqual(calls, ['plan/approve','plan/execute']);
  } else if (scenario === 'partial') {
    // A refused batch leaves the whole plan intact. A later successful discard survives a refused skip.
    await page.route('**/plan/discard', refusal, {times:1});
    await open('review');
    await page.click('#consent-advance');
    await discardStopped();
    assert.match(await page.innerText('#alert'), /Refused for this test/);
    assert.deepEqual(await snapshot(), [3,0,0,0]);
    await open('cycles-2');
    await page.click('#consent-advance');
    await confirm(/Orders discarded/);
    await page.route('**/year/skip', refusal, {times:1});
    await page.click('#skip-confirm');
    await stopped(/Orders discarded.*Refused for this test/);
    assert.deepEqual(await snapshot(), [0,0,0,0]);
    assert.deepEqual(calls, ['plan/discard','plan/discard','year/skip']);
  } else if (scenario === 'unconfirmed') {
    // The server discarded the plan, but the page cannot confirm it until a re-read.
    await page.route('**/plan/discard', async route => {
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      await route.fulfill({json:{}});
    },{times:1});
    await open('review');
    await page.click('#consent-advance');
    await discardStopped();
    assert.ok(await page.evaluate(() => store.state.lock));
    await page.click('#alert [data-focus-key="alert-reread"]');
    await page.waitForFunction(() => !store.state.lock && !store.state.busy);
    assert.deepEqual(await snapshot(), [0,0,0,0]);
    assert.deepEqual(calls, ['plan/discard']);
  } else assert.fail(scenario);
  await idle(page);
  await settle(page);
  console.log('PASS',scenario,calls,await snapshot());
});
