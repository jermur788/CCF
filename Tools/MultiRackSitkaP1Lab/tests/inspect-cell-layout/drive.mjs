// Run from the lab after the Release build, with PLAYWRIGHT_MODULE pointing at playwright-core.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing, passFirstCard } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
await withFreshServer(async ({ url }) => {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(1280, 720) });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const click = selector => page.locator(selector).click();
    const cell = page.locator('#mode-cell');
    const cursor = () => page.locator('.view25d-canvas').evaluate(node => getComputedStyle(node).cursor);
    async function checkMode(mode, focus) {
      const expected = mode === 'tree' ? [] : [mode];
      assert.deepEqual(await page.evaluate(() => ({
        mode: store.state.mapMode,
        pressed: [...document.querySelectorAll('[data-map-mode][aria-pressed=true]')].map(b => b.dataset.mapMode),
        focus: document.activeElement.id,
      })), { mode, pressed: expected, focus });
      if (mode === 'cell') {
        assert.equal(await cell.evaluate(node => getComputedStyle(node).backgroundColor),
          'rgb(242, 212, 114)', 'armed Inspect Cell uses butter #F2D472');
      }
    }
    await page.goto(url);
    await throughIntroduction(page);
    assert.equal(await cell.isVisible(), false);
    await click('#start-guided');
    await beginFromBriefing(page);
    await passFirstCard(page);
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    assert.equal(await page.locator('#mode-tree,#tools-rail').count(), 0);
    assert.equal(await page.locator('#mode-plant,#mode-spot').evaluateAll(nodes => nodes.some(n => n.checkVisibility())), false);
    await click('#tutorial-find-example');
    await click('#crop-button:enabled');
    await page.locator('.comp-rows input[data-draft]:enabled').first().check();
    const draft = () => page.locator('.comp-rows input[data-draft]:checked').evaluateAll(nodes => nodes.map(n => n.dataset.draft));
    const ticked = await draft();
    assert.equal(ticked.length, 1);
    await cell.click();
    await checkMode('cell', 'mode-cell');
    await cell.click();
    await checkMode('tree', 'mode-cell');
    for (const key of ['Space', 'Enter']) {
      await page.keyboard.press(key);
      await checkMode('cell', 'mode-cell');
      await page.keyboard.press('Escape');
      await checkMode('tree', 'mode-cell');
    }
    assert.deepEqual(await draft(), ticked);
    console.log('PASS click, Space, Enter and Escape preserve focus and the same Fell tick');

    await click('#learn-open');
    await click('#tutorial-menu-show-all');
    await click('[data-pane-button="tree"]');
    // The simplified lesson can hide both buttons even when the lens rules are broken.
    assert.equal(await page.locator('body[data-tutorial-simplify]').count(), 0);
    assert.equal(await page.locator('[data-lens-btn="woodland"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#mode-plant').isVisible(), false, 'Plant hidden on Woodland');
    assert.equal(await page.locator('#mode-spot').isVisible(), false, 'Spot Clear hidden on Woodland');
    await click('[data-lens-btn="regeneration"]');
    const bounds = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
      return ['#mode-cell', '#lens-dock', '#mode-plant', '#mode-spot', '#view25d-tools', '#woodland-minimap', '#tutorial-dock'].map(box);
    });
    const [inspect, bar, plant, spot, display, minimap, lesson] = bounds;
    assert.equal(inspect.height, bar.height);
    assert.equal(inspect.top, bar.top);
    assert.equal(bar.left - inspect.right, 10);
    assert.ok(plant.right < spot.left && spot.right < display.left && display.right < minimap.left);
    for (const tool of [plant, spot, display]) {
      assert.ok(tool.top > lesson.bottom && tool.bottom < bar.top && tool.height >= 24);
    }
    for (const tool of ['plant', 'spot']) {
      await click('#mode-' + tool);
      await checkMode(tool, 'mode-' + tool);
      if (tool === 'plant') assert.match(await cursor(), /^url\("data:image\/svg\+xml,.*\) 16 27, crosshair$/);
      else assert.equal(await cursor(), 'grab');
      await click('#mode-' + tool);
      await checkMode('tree', 'mode-' + tool);
    }
    await cell.click();
    await click('[data-lens-btn="woodland"]');
    assert.equal(await page.evaluate(() => store.state.mapMode), 'tree');
    assert.equal(await cell.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await draft(), ticked);
    await click('#zoom-fit');
    await cell.click();
    const pointer = await cursor();
    assert.match(pointer, /^url\("data:image\/svg\+xml,.*\) 2 2, crosshair$/);
    await page.waitForFunction(() => !diag().camera.snap.animating);

    // Project the known flat ground cells independently of picking. Click two pixels inside their corners.
    const corners = await page.evaluate(() => {
      const area = store.currentArea(), points = [];
      const project = (u, v) => diag().projectWorldToClient(area.extent.minXM + u, 0, area.extent.minZM + area.extent.sideM - v);
      for (const { column, row, centreU, centreV } of store.s4Area(area.areaId).ground) {
        const mid = project(centreU, centreV);
        if (!mid) continue;
        const choose = points.length;
        const edge = project(centreU + (choose % 2 ? 1.25 : -1.25), centreV + (choose % 4 < 2 ? 1.25 : -1.25));
        if (!edge) continue;
        const x = edge.clientX + 2 * Math.sign(mid.clientX - edge.clientX);
        const y = edge.clientY + 2 * Math.sign(mid.clientY - edge.clientY);
        if (document.elementFromPoint(x, y)?.matches('.view25d-canvas')) points.push({ x, y, areaId: area.areaId, column, row });
        if (points.length === 12) break;
      }
      return points;
    });
    assert.equal(corners.length, 12);
    for (const { x, y, areaId, column, row } of corners) {
      const before = await page.evaluate(() => store.state.cellPick);
      await page.mouse.click(x, y);
      await page.waitForFunction(n => store.state.cellPick > n && !store.state.cellLoading, before);
      assert.deepEqual(await page.evaluate(() => {
        const c = store.state.cellDetail;
        return [c.areaId, c.column, c.row];
      }), [areaId, column, row]);
    }
    const { x, y } = corners[0];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 25, y + 20, { steps: 4 });
    assert.equal(await cursor(), 'grabbing');
    await page.mouse.up();
    assert.equal(await cursor(), pointer);
    await page.keyboard.press('Escape');
    await checkMode('tree', 'mode-cell');
    assert.deepEqual(await draft(), ticked);
    assert.deepEqual(errors, []);
    console.log('PASS Regeneration toggles, lens reset, 12 ground corners, drag cursor and draft preservation');
  } finally {
    await browser.close();
  }
});
