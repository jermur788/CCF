import assert from 'node:assert/strict';
import { fresh, add, idle, settle } from '../stand-map-playtest-ux-20261231/session.mjs';

for (const advance of [false,true]) await fresh(async page => {
  await add(page, 2);
  await page.click('#plan-compare-toggle');
  const check = async open => {
    await idle(page);
    await settle(page);
    assert.equal(await page.evaluate(() => Boolean(store.state.planCompare)), open);
    assert.equal(await page.getAttribute('#plan-compare-toggle','aria-expanded'), String(open));
    assert.equal(await page.evaluate(() => store.byId('plan-compare-body').hidden), !open);
  };
  const execute = async () => {
    if (advance) await page.click('#advance');
    await page.click(advance ? '#consent-execute' : '#execute');
  };
  if (!advance) await page.click('#approve');
  await check(true);
  await page.route('**/plan/execute', route => route.fulfill({
    json:{error:{code:'TestGuard',message:'Test refusal'}} }), {times:1});
  await execute();
  await page.locator('#alert').filter({hasText:'Test refusal'}).waitFor();
  await check(true);
  // Inspect the state before the History tab can hide the comparison independently.
  const beforeAdvance = Promise.withResolvers();
  if (advance) await page.route('**/year/advance', async route => {
    beforeAdvance.resolve(await page.evaluate(() => store.state.planCompare));
    await route.continue();
  }, {times:1});
  await execute();
  await page.waitForFunction(year => store.state.view.events.length === 1 &&
    store.state.view.source.ecologicalYear === year, Number(advance));
  if (advance) assert.equal(await beforeAdvance.promise, null);
  await check(false);
  console.log('PASS refusal and success', {advance});
});

await fresh(async page => {
  await add(page,1);
  await page.click('#plan-compare-toggle');
  await page.click('#approve');
  await page.waitForSelector('#execute:enabled');
  await page.route('**/plan/execute', route => route.fulfill({ json:{view:{}} }), {times:1});
  await page.click('#execute');
  await page.waitForFunction(() => store.state.lock && !store.state.busy);
  assert.ok(await page.evaluate(() => store.state.planCompare && !store.byId('plan-compare-body').hidden));
  console.log('PASS an unconfirmed Execute leaves the comparison open');
});
