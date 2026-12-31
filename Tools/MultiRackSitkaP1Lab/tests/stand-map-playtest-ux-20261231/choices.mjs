import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fresh, add, idle, settle, output, plan } from './session.mjs';

const bounds = {};
async function fit(page,height) {
  await page.setViewportSize({width:height*16/9,height});
  await settle(page);
  const layout = await page.evaluate(() => {
    const dialog = document.querySelector('#consent-dialog');
    const box = dialog.getBoundingClientRect();
    const clipped = [dialog,...dialog.querySelectorAll('*')].filter(el => {
      if (!el.clientWidth) return false;
      const r = el.getBoundingClientRect();
      return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ||
        r.x < box.x || r.y < box.y || r.right > box.right || r.bottom > box.bottom;
    });
    return {box:box.toJSON(),clipped:clipped.map(el => el.id || el.tagName)};
  });
  assert.deepEqual(layout.clipped,[]);
  const b = layout.box;
  assert.ok(b.x >= 0 && b.y >= 0 && b.right <= height*16/9 && b.bottom <= height);
  bounds[height] = layout;
  await page.screenshot({path:output+'/01-advance-year-choices-'+height+'.png'});
}
async function check(page,year,pending,approved,events,pane) {
  await idle(page);
  await settle(page);
  const actual = await page.evaluate(() => {
    const v = store.state.view;
    return [v.source.ecologicalYear,v.pending.length,v.approved?.orders.length || 0,v.events.length,
      document.querySelector('#side').dataset.pane];
  });
  assert.deepEqual(actual,[year,pending,approved,events,pane]);
  if (year) assert.ok(await page.locator('#view25d-host').evaluate(el => el.contains(document.activeElement)));
}
async function open(page) {
  await page.click('#advance');
  await page.waitForSelector('#consent-dialog[open]');
  assert.ok(await page.locator('#consent-keep').evaluate(el => el === document.activeElement));
}
function watch(page) {
  const calls = [];
  page.on('request', req => {
    if (/\/(plan\/(approve|execute)|year\/advance)$/.test(req.url())) calls.push(req.url().split('/').pop());
  });
  return calls;
}
async function refused(page,step) {
  // A guard envelope exercises the real call/run refusal path without a console HTTP error.
  const message = 'Cannot ' + step + ' this plan.';
  await page.route('**/plan/'+step, route => route.fulfill({json:{error:{code:'TestGuard',message}}}),{times:1});
  await open(page);
  await page.click('#consent-execute');
  await page.getByText(message,{exact:false}).first().waitFor({state:'attached'});
  await check(page,0,step === 'approve' ? 60 : 0,step === 'execute' ? 60 : 0,0,'plan');
  assert.ok((await page.locator('#alert').textContent()).includes(message));
}
await fresh(async page => {
  await add(page,60);
  const calls = watch(page);
  await page.click('#side [data-pane-button="tree"]');
  await open(page);
  assert.equal(await page.innerText('#consent-text'),'60 orders are waiting in the Work Plan.');
  for (const height of [1080,720]) await fit(page,height);
  await page.keyboard.press('Escape');
  await check(page,0,60,0,0,'tree');
  await open(page);
  await page.click('#consent-keep');
  await check(page,0,60,0,0,'plan');
  assert.ok(await page.locator(plan).evaluate(el => el === document.activeElement));
  assert.deepEqual(calls,[]);
  await refused(page,'approve');
  await refused(page,'execute');
  assert.deepEqual(calls,['approve','approve','execute']);
  await open(page);
  assert.match(await page.innerText('#consent-text'),/^60 orders/);
  await page.dblclick('#consent-execute');
  await page.waitForFunction(() => store.state.view.source.ecologicalYear === 1);
  await check(page,1,0,0,1,'history');
  assert.deepEqual(calls.slice(3),['execute','advance']);
  await writeFile(output+'/bounds.json',JSON.stringify(bounds,null,2));
});
await fresh(async page => {
  await add(page,1);
  const calls = watch(page);
  await open(page);
  assert.equal(await page.innerText('#consent-text'),'1 order is waiting in the Work Plan.');
  await page.locator('#consent-advance').focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.waitForFunction(() => store.state.view.source.ecologicalYear === 1);
  await check(page,1,0,0,0,'history');
  assert.deepEqual(calls,['advance']);
});
await fresh(async page => {
  await add(page,60);
  const calls = watch(page);
  await open(page);
  await page.click('#consent-execute');
  await page.waitForFunction(() => store.state.view.source.ecologicalYear === 1);
  await check(page,1,0,0,1,'history');
  assert.deepEqual(calls,['approve','execute','advance']);
});
console.log('PASS choices, refusal, focus, double activation and bounds',bounds);
