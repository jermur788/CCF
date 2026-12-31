import assert from 'node:assert/strict';
import { fresh } from '../stand-map-playtest-ux-20261231/session.mjs';

for (const supported of [true,false]) await fresh(async page => {
  const pin = await page.evaluate(() => {
    window.chrome.webview = {postMessage: message => { window.desktop = message; }};
    const rack = store.state.view.areas[1];
    const tree = rack.trees[0];
    store.setGroundPin({x:tree.xm,z:tree.zm,rackId:rack.areaId,label:'Target'});
    return store.readGroundPin();
  });
  if (!supported) await page.route('**/unity-bridge/status', async route => {
    const response = await route.fetch();
    const json = await response.json();
    delete json.groundPin;
    await route.fulfill({response,json});
  });
  const reply = page.waitForResponse(r => r.url().endsWith('/unity-bridge/walk') && r.request().method() === 'POST');
  await page.click('#walk-rack');
  const response = await reply;
  assert.equal(response.status(),200);
  const registration = response.request().postDataJSON();
  assert.equal(registration.rackIndex,0);
  assert.deepEqual(registration.groundPin, supported ? pin : undefined);
  assert.deepEqual((await response.json()).groundPin, registration.groundPin);
  await page.waitForFunction(() => window.desktop);
  assert.equal(await page.evaluate(() => 'groundPin' in window.desktop),false);
  await page.click('#walk-cancel');
  await page.waitForSelector('#walk-dialog',{state:'hidden'});
  assert.equal(await page.evaluate(async () => {
    const frame = await api.call('api/multi/view');
    if (!api.applyPayload(frame.payload,false) || !store.readGroundPin()) throw Error('same session lost pin');
    // Simulate a replacement published by another page.
    frame.payload.view = {...frame.payload.view,sessionId:'replacement'};
    if (!api.applyPayload(frame.payload,false)) throw Error('replacement rejected');
    return store.readGroundPin();
  }),null);
  console.log('PASS page registration, desktop exclusion and session change', {supported});
});
