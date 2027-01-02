import assert from 'node:assert/strict';

// Two visible squares in the Year 8 checkpoint. Check the displayed band, then let the
// engine decide whether to accept the order. The test never writes to the page store.
export async function squarePoint(page, row) {
  await page.waitForFunction(() => !diag().camera.snap.animating && !store.state.busy);
  const point = await page.evaluate(row => {
    const area = store.currentArea();
    const cell = store.groundCell(area.areaId, 7, row);
    const p = diag().projectWorldToClient(area.extent.minXM + cell.centreU, cell.elevationM || 0,
      area.extent.minZM + area.extent.sideM - cell.centreV);
    if (!p || document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') return null;
    const hit = diag().hitTestClientPoint(p.clientX, p.clientY);
    if (hit?.hitKind !== 'ground' || hit.areaId !== area.areaId) return null;
    return { x: p.clientX, y: p.clientY, band: store.lightWord(cell.lightIndex) };
  }, row);
  assert.ok(point && ['Low', 'Moderate'].includes(point.band), 'visible Low or Moderate square ' + row);
  return point;
}

export async function square(page, row) {
  const point = await squarePoint(page, row);
  await page.mouse.click(point.x, point.y);
}

export async function queueBeech(page, row) {
  if (!await page.evaluate(() => store.state.mapMode === 'plant')) await page.click('#mode-plant');
  await page.selectOption('#plant-species', 'beech');
  await square(page, row);
  await page.click('#plant-queue');
}

export async function firstBeech(page, step, shot = async () => {}) {
  await step('gap');
  await shot('01-introduction');
  await page.click('#overlays-toggle');
  await step('inspect-gap');
  await page.click('[data-overlay-choice="light"]');
  await page.click('#overlays-close');
  await page.click('[data-lens-btn="regeneration"]');
  if (!await page.evaluate(() => store.state.mapMode === 'cell')) await page.click('#mode-cell');
  await page.click('#zoom-fit');
  await square(page, 4);
  await page.waitForFunction(() => store.state.cellDetail?.row === 4 && !store.state.cellLoading);
  await shot('02-inspect');
  await page.click('#tutorial-continue');
  await step('choose-planting');
  await shot('03-first-beech');
  await queueBeech(page, 4);
  await step('pin-beech');
  await shot('04-beech-queued');
}

export async function pinBeech(page, step, row = 8) {
  if (!await page.evaluate(() => store.state.mapMode === 'cell')) await page.click('#mode-cell');
  await square(page, row);
  await page.waitForFunction(r => store.state.cellDetail?.row === r && !store.state.cellLoading, row);
  await page.click('#cell-pin');
  await step('plant-beech');
  const pin = await page.evaluate(() => store.readGroundPin());
  assert.ok(pin);
  return pin;
}
