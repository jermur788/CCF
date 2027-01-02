import assert from 'node:assert/strict';
import { firstBeech, square, squarePoint } from './beech-map.mjs';
import { playSquares } from './square-session.mjs';

await playSquares(true, async ({ page, api, click, step, idle, shot }) => {
  const ecology = async () => (await api('multi/view')).ecology;
  await firstBeech(page, step);
  await click('#mode-cell');
  await square(page, 6);
  await page.waitForFunction(() => store.state.cellDetail?.row === 6 && !store.state.cellLoading);
  const p = await squarePoint(page, 8);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await page.waitForSelector('#square-actions');
  assert.equal(await page.innerText('#square-title'), 'Rack 1 · cell (7, 8)');
  const buttons = await page.locator('#square-actions button').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
  assert.equal(buttons[0].top, buttons[1].top);
  assert.ok(buttons[0].right < buttons[1].left);
  await shot('inspect-actions');
  await click('#square-pin');
  await step('plant-beech');
  await square(page, 4);
  await page.waitForFunction(() => store.state.cellDetail?.row === 4 && !store.state.cellLoading);
  async function launchWalk() {
    // The loading dialog opens before the page registers the walk.
    const registration = page.waitForResponse(r => r.url().endsWith('/unity-bridge/walk') && r.request().method() === 'POST');
    await click('#walk-rack');
    assert.equal((await registration).status(), 200);
    await page.waitForSelector('#walk-cancel:visible');
    return api('unity-bridge/walk');
  }
  const walk = await launchWalk();
  const pin = walk.groundPin;
  assert.deepEqual(pin, { rackId: 'MA-A', x: 18.75, z: 21.25 });
  const { leaseId } = await api('unity-bridge/lock', {});
  try {
    const snap = await api('unity-bridge/rack-snapshot?rack=' + walk.rackIndex);
    const reply = await api('unity-bridge/proposals', { leaseId, walkId: walk.walkId,
      fence: snap.fence, requestId: crypto.randomUUID(), planting: [
        { kind: 'Plant', areaId: pin.rackId, xM: pin.x, zM: pin.z, speciesId: 'beech' }] });
    assert.equal(reply.planting.results[0].code, 'Accepted');
  } finally { await api('unity-bridge/unlock', { leaseId }); }
  await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
  await step('review-plant-plan');
  await page.locator('#opening-veil').waitFor({ state: 'hidden' });
  await shot('walk-return');
  assert.match(await page.innerText('#map-clear-pin'), /Rack 1 · cell \(7, 8\)/);
  assert.equal(await page.innerText('#cell-clear-target'), 'Rack 1 · cell (7, 4)');
  for (const [selector, row, offset] of [['.ground-pin', 8, 27], ['.inspected-square', 4, 12]]) {
    const marker = await page.locator(selector).boundingBox(), point = await squarePoint(page, row);
    assert.ok(Math.hypot(marker.x + marker.width / 2 - point.x, marker.y + offset - point.y) < 2);
  }
  await click('#cell-clear-add');
  await page.waitForSelector('#cell-clear-remove');
  await idle();
  const afterClear = await ecology();
  assert.deepEqual(afterClear.pendingClear.map(o => [o.areaId, o.column, o.row]), [['MA-A', 7, 4]]);
  assert.deepEqual(await page.evaluate(() => store.readGroundPin()), pin);
  await click('#map-clear-pin');
  assert.equal(await page.isVisible('.ground-pin'), false);
  assert.equal(await page.isVisible('.inspected-square'), true);
  assert.deepEqual(await ecology(), afterClear);
  assert.equal((await launchWalk()).groundPin ?? null, null);
  await click('#walk-cancel');
  await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
  await click('#cell-clear-remove');
  await idle();
  assert.equal((await ecology()).pendingClear.length, 0);
  await click('#workplan-open');
  const orders = (await ecology()).pendingPlanting;
  assert.deepEqual(orders.map(o => o.speciesId), ['beech', 'beech']);
  const toggle = '[data-plan-shelter="' + orders[1].orderId + '"]';
  const shelters = async () => (await ecology()).pendingPlanting.filter(o => o.kind === 'Shelter').map(o => [o.xm, o.zm]);
  for (const on of [true, false, true]) {
    await click(toggle);
    await idle();
    assert.deepEqual(await shelters(), on ? [[pin.x, pin.z]] : []);
    assert.equal(await page.innerText(toggle), on ? 'Remove shelter' : 'Add 8-year shelter');
  }
  await shot('shelter-plan');
  await click('#approve');
  await click('#execute:enabled');
  await step('advance-regen');
  const result = await ecology();
  const [protectedTree, bare] = [true, false].map(on => result.planted.find(j => (j.zm === pin.z) === on));
  async function select(j) {
    await click('#side-more');
    await click('#side-more-menu [data-pane-button="trees"]');
    await click('[data-pj-select="' + j.juvenileId + '"]');
    await page.waitForSelector('#pj-shelter-state');
  }
  await select(protectedTree);
  assert.equal(await page.innerText('#pj-shelter-state'), 'Protected until Year ' + result.shelters[0].expiryYear);
  await shot('shelter-on');
  await select(bare);
  assert.equal(await page.innerText('#pj-shelter-state'), 'None');
  await shot('shelter-off');
  await click('#pj-shelter-add');
  await page.waitForSelector('#pj-shelter-remove');
  await idle();
  assert.deepEqual(await shelters(), [[bare.xm, bare.zm]]);
  await click('#pj-shelter-remove');
  await page.waitForSelector('#pj-shelter-add');
  await idle();
  assert.deepEqual(await shelters(), []);

  await click('#tutorial-dock-lessons');
  await click('#tutorial-menu-pause');
  for (const year of [12, 16]) {
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await page.waitForFunction(y => store.state.view.source.ecologicalYear === y && !store.state.busy, year);
  }
  await click('#advance');
  await page.waitForFunction(y => store.state.view.source.ecologicalYear === y && !store.state.busy, result.shelters[0].expiryYear);
  const expired = await ecology();
  console.log('Shelter expired in Year', expired.shelters[0].expiryYear);
  assert.equal(expired.shelters[0].isEffective, false);
  await select(protectedTree);
  assert.match(await page.innerText('#pj-shelter-box'), /Expired/);
  await shot('shelter-expired');
});
