import assert from 'node:assert/strict';
import { square, squarePoint } from './beech-map.mjs';
import { playSquares } from './square-session.mjs';

await playSquares(false, async ({ page, api, click, step, shot }) => {
  const press = key => page.keyboard.press(key);
  const popup = page.locator('#square-light');
  const right = p => page.mouse.click(p.x, p.y, { button: 'right' });
  assert.match(await page.innerText('#tutorial-how'), /If you like, fell a few trees first/);
  await shot('opening-reminder');
  await click('#quick-id');
  await page.keyboard.type('R1-99');
  await press('Enter');
  await page.waitForFunction(() => !store.state.busy && store.currentReport()?.targetTreeId === store.selectedId());
  for (let i = 0; i < 2; i++) await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
  await click('#add-button');
  await page.waitForFunction(() => !store.state.busy && store.state.view.pending.length === 2);
  const ids = (await api('multi/view')).view.pending.map(o => o.treeId);
  await click('#workplan-open');
  await click('#approve');
  await click('#execute:enabled');
  await page.waitForFunction(() => !store.state.busy && !store.state.view.pending.length && !store.state.view.approved);
  const rack = (await api('multi/view')).view.areas[0];
  assert.ok(ids.every(id => rack.trees.some(t => t.treeId === id && !t.isLiving)));
  await step('gap');
  await click('[data-pane-button="tree"]');
  await click('#overlays-toggle');
  await step('inspect-gap');
  await click('[data-overlay-choice="light"]');
  await click('#overlays-close');
  await click('[data-lens-btn="regeneration"]');
  await click('#mode-cell');
  await click('#zoom-fit');
  await square(page, 4);
  await page.waitForFunction(() => store.state.cellDetail?.row === 4 && !store.state.cellLoading);
  await click('#tutorial-continue');
  await step('choose-planting');
  assert.match(await page.innerText('#map-status'), /Shift\+F10/);
  await press('Shift+F10');
  await page.waitForSelector('#square-plant:focus');
  await press('Escape');
  assert.ok(await page.isHidden('#square-actions'));
  await press('Shift+F10');
  await press('Tab');
  await press('Enter');
  assert.deepEqual(await page.evaluate(() => store.readGroundPin()), { rackId: 'MA-A', x: 18.75, z: 11.25 });
  await click('#map-clear-pin');
  await press('Shift+F10');
  await page.waitForSelector('#square-plant:focus');
  await press('Enter');
  await page.waitForSelector('#plant-species:focus');
  assert.deepEqual(await page.evaluate(() => [store.state.plantDraft.xM, store.state.plantDraft.zM]), [18.75, 11.25]);
  await press('ArrowDown');
  await page.waitForFunction(() => document.querySelector('#plant-species').value === 'beech');
  await click('#plant-queue');
  await step('pin-beech');

  const read = () => page.waitForResponse(r => r.url().endsWith('/api/multi/cell'));
  async function check(response, occupied) {
    const { cell: c } = await response.json();
    await popup.waitFor();
    const text = await popup.innerText();
    for (const s of ['cell (' + c.column + ', ' + c.row + ')', await page.evaluate(v => store.lightWord(v), c.lightIndex),
      'Light index ' + c.lightIndex.toFixed(3), 'Bramble ' + (100 * c.bramble).toFixed(1) + '%',
      'Bracken ' + (100 * c.bracken).toFixed(1) + '%', 'Browse pressure ' + c.browsePressure.toFixed(2),
      occupied ? 'Planted or planned sapling here' : 'Free of planted or planned saplings', 'European beech']) {
      assert.ok(text.includes(s), s + ' in ' + text);
    }
    assert.ok(await popup.evaluate(n => {
      const r = n.getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.bottom <= innerHeight && r.right <= document.querySelector('#side').getBoundingClientRect().left &&
        n.scrollWidth <= n.clientWidth && getComputedStyle(n).pointerEvents === 'none';
    }));
    return c;
  }
  const first = await squarePoint(page, 4);
  const cells = [];
  page.on('request', r => { if (r.url().endsWith('/api/multi/cell')) cells.push(r.postDataJSON()); });
  const hover = read();
  await page.mouse.move(first.x, first.y);
  await check(await hover, true);
  await page.mouse.move(first.x + 2, first.y + 1, { steps: 4 });
  assert.equal(cells.length, 1);
  assert.ok(await popup.isVisible());
  await press('Escape');
  assert.ok(await popup.isHidden());
  assert.equal(await page.getAttribute('#mode-plant', 'aria-pressed'), 'true');
  await page.focus('#view25d-host');
  for (const key of ['+', '-']) {
    await right(await squarePoint(page, 8));
    await popup.waitFor();
    await press(key);
    assert.ok(await popup.isHidden(), 'zoom dismisses the light reading');
  }
  await press('?');
  assert.match(await page.innerText('#shortcuts-list'), /Shift\+F10.*Inspect Cell/s);
  await press('Escape');
  await click('#zoom-fit');
  const middle = await squarePoint(page, 8);
  const request = read();
  await right(middle);
  const detail = await check(await request, false);
  assert.deepEqual([detail.areaId, detail.column, detail.row], ['MA-A', 7, 8]);
  await shot('plant-middle');
  await page.mouse.click(middle.x, middle.y);
  assert.ok(await popup.isHidden());
  await page.waitForSelector('#plant-queue:enabled');
  await click('#plant-clear-draft');
  const before = await page.evaluate(() => diag().camera);
  await right(middle);
  await popup.waitFor();
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(middle.x + 80, middle.y, { steps: 6 });
  await page.mouse.up({ button: 'right' });
  assert.notEqual(await page.evaluate(() => diag().camera.azimuthAngleDeg), before.azimuthAngleDeg);
  assert.ok(await popup.isHidden());
  await page.mouse.down();
  await page.mouse.move(middle.x, middle.y + 30, { steps: 5 });
  await page.mouse.up();
  assert.notDeepEqual(await page.evaluate(() => diag().camera.target), before.target);
  assert.equal(await page.evaluate(() => store.state.plantDraft), null);
  await click('#zoom-fit');
  await page.waitForFunction(() => !diag().camera.snap.animating);
  // Pick at the exposed right edge beside the inspector and near the top of the map.
  const edges = await page.evaluate(() => {
    const points = [];
    for (const area of store.state.view.areas) {
      for (const c of store.s4Area(area.areaId).ground) {
        const p = diag().projectWorldToClient(area.extent.minXM + c.centreU, c.elevationM || 0,
          area.extent.minZM + area.extent.sideM - c.centreV);
        if (!p || document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') continue;
        if (diag().hitTestClientPoint(p.clientX, p.clientY)?.hitKind !== 'ground') continue;
        points.push({ x: p.clientX, y: p.clientY });
      }
    }
    return [points.sort((a,b) => a.y - b.y)[0], points.sort((a,b) => b.x - a.x)[0]];
  });
  for (const point of edges) {
    const response = read();
    await right(point);
    const edge = await check(await response, false);
    if (await page.evaluate(v => store.lightWord(v).startsWith('Very shaded'), edge.lightIndex)) {
      assert.match(await popup.innerText(), /Very shaded is poor for European beech/);
    }
    await shot(point === edges[0] ? 'plant-top' : 'plant-edge');
    await press('Escape');
    assert.ok(await popup.isHidden());
  }
  await right(await squarePoint(page, 8));
  await popup.waitFor();
  await click('#mode-cell');
  assert.ok(await popup.isHidden());
  await right(await squarePoint(page, 8));
  await click('#square-plant');
  await click('#plant-queue');
  await step('review-plant-plan');
  for (const id of ['workplan-open', 'approve', 'execute']) {
    await page.waitForSelector('#' + id + '[data-next-action]:enabled');
    assert.equal(await page.locator('[data-next-action], .tutorial-spotlight').count(), 1);
    if (id === 'workplan-open') await shot('work-plan-cue');
    await click('#' + id);
  }
  await step('advance-regen');
  assert.equal((await api('multi/view')).ecology.planted.filter(o => o.isActive && o.speciesId === 'beech').length, 2);
});
