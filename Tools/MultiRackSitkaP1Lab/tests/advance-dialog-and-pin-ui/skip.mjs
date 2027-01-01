import assert from 'node:assert/strict';
import { fresh, add, idle, settle, plan } from '../stand-map-playtest-ux-20261231/session.mjs';

const scenario = process.argv[2] || 'review';
const refusal = route => route.fulfill({ json:{ error:{ code:'TestGuard', message:'Refused for this test.' } } });
await fresh(async page => {
  await add(page, 3);
  const calls = [];
  page.on('request', r => {
    const path = r.url().split('/multi/')[1];
    if (path !== 'plan/projection' && /^(plan|pending)\/|^year\/(skip|advance)$/.test(path)) calls.push(path);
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
  async function stopped(message) {
    await page.locator('#alert').filter({ hasText:message }).waitFor();
    await idle(page);
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal((await snapshot())[3], 0);
    assert.ok(!calls.includes('year/advance'));
  }
  if (scenario === 'review') {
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
    assert.deepEqual(calls, Array(3).fill('pending/remove'));
    await page.keyboard.press('Escape');
    await stopped(/Orders discarded.*Skip cancelled/);
    assert.deepEqual(await snapshot(), [0,0,0,0]);
    await add(page, 1);
    await page.click('#approve');
    await idle(page);
    await open('cycles-3');
    await page.click('#consent-advance');
    await confirm(/Orders discarded/);
    assert.equal(calls.at(-1),'plan/cancel');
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
    let n = 0;
    await page.route('**/pending/remove', route => ++n === 2 ? refusal(route) : route.continue());
    await open('review');
    await page.click('#consent-advance');
    await stopped(/Confirmed removals: 1/);
    assert.deepEqual(await snapshot(), [2,0,0,0]);
    await open('cycles-2');
    await page.click('#consent-advance');
    await confirm(/Orders discarded/);
    await page.route('**/year/skip', refusal, {times:1});
    await page.click('#skip-confirm');
    await stopped(/Orders discarded.*Refused for this test/);
    assert.deepEqual(await snapshot(), [0,0,0,0]);
  } else assert.fail(scenario);
  await idle(page);
  await settle(page);
  console.log('PASS',scenario,calls,await snapshot());
});
