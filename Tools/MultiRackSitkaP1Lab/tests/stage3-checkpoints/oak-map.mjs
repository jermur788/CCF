import assert from 'node:assert/strict';

// Choose a visible, unoccupied square using the same light reading as the popup.
export async function queueOak(page, dim = false) {
  if (!await page.evaluate(() => store.state.lens === 'regeneration')) await page.click('[data-lens-btn="regeneration"]');
  if (!await page.evaluate(() => store.state.mapMode === 'plant')) await page.click('#mode-plant');
  if (!await page.isVisible('#plant-species')) await page.click('[data-pane-button="tree"]');
  await page.selectOption('#plant-species', 'sessile-oak');
  await page.click('#zoom-fit');
  await page.waitForFunction(() => !diag().camera.snap.animating && !store.state.busy);
  const point = await page.evaluate(dim => {
    const area = store.currentArea();
    const cells = store.s4Area(area.areaId).ground.filter(c =>
      store.plantingSquareFree(store.state.ecology, { ...c, areaId: area.areaId }));
    cells.sort((a, b) => dim ? a.lightIndex - b.lightIndex : b.lightIndex - a.lightIndex);
    for (const cell of cells) {
      const p = diag().projectWorldToClient(area.extent.minXM + cell.centreU, cell.elevationM || 0,
        area.extent.minZM + area.extent.sideM - cell.centreV);
      if (area.trees.some(t => t.isLiving && Math.abs(t.xm - cell.centreXM) < store.state.ecology.gridCellM / 2 && Math.abs(t.zm - cell.centreZM) < store.state.ecology.gridCellM / 2)) continue;
      if (!p || document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') continue;
      const hit = diag().hitTestClientPoint(p.clientX, p.clientY);
      if (hit?.hitKind === 'ground' && hit.areaId === area.areaId) return { x: p.clientX, y: p.clientY };
    }
  }, dim);
  assert.ok(point, 'visible planting square');
  await page.mouse.click(point.x, point.y, { button: 'right' });
  await page.waitForSelector('#square-light');
  const light = await page.innerText('#square-light');
  assert.match(light, /Free of planted or planned saplings/);
  if (dim) assert.match(light, /Very shaded|Low/);
  await page.mouse.click(point.x, point.y);
  await page.click('#plant-queue');
  await page.waitForFunction(() => !store.state.busy && store.state.ecology.pendingPlanting.some(o => o.speciesId === 'sessile-oak'));
}
