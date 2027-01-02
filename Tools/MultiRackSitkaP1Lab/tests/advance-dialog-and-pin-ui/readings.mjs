// Scenario 2 has the longest readings. Inspect the same square before and after seedlings appear.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction } from '../shared/opening-flow.mjs';
import { output, settle } from '../stand-map-playtest-ux-20261231/session.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
await mkdir(output, { recursive: true });

async function checkPanel(page, label) {
  const result = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const pane = box('#pane-tree'), pin = box('#cell-pin'), foot = box('#cell-actions');
    const clear = document.querySelector('#cell-clear-add');
    const r = clear.getBoundingClientRect();
    const lines = selector => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector(selector));
      return new Set([...range.getClientRects()].map(rect => rect.top)).size;
    };
    return {
      paneBottom: pane.bottom, footerBottom: foot.bottom, clearBottom: r.bottom,
      visible: pin.top >= pane.top && pin.bottom <= foot.top && foot.bottom <= Math.min(pane.bottom, innerHeight) + 1 &&
        r.top >= foot.top && r.bottom <= foot.bottom &&
        [r.top + 2, r.bottom - 2].every(y => clear.contains(document.elementFromPoint(r.x + r.width / 2, y))),
      exposure: lines('[data-cell-exposure]'), moisture: lines('[data-cell-moisture]'),
      cohorts: document.querySelectorAll('#cell-cohorts tbody tr').length,
    };
  });
  console.log(label, JSON.stringify(result));
  assert.ok(result.visible, 'The pin and entire Clear undergrowth footer must stay visible');
  assert.equal(result.exposure, 1, 'Exposure fits on one line');
  assert.equal(result.moisture, 1, 'Ground moisture fits on one line');
  return result.cohorts;
}

async function checkDetails(page, label) {
  const readings = page.locator('.cell-readings');
  const end = async () => {
    await readings.hover();
    await page.mouse.wheel(0, 2000);
    await page.waitForFunction(() => {
      const el = document.querySelector('.cell-readings');
      return el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    });
  };
  await end();
  for (const selector of ['#cell-cohorts table', '#cell-trees summary', '#cell-tech summary']) {
    const item = page.locator(selector);
    if (await item.count()) {
      assert.ok(await item.evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.top >= document.querySelector('#cell-pin').getBoundingClientRect().bottom &&
          r.bottom <= document.querySelector('#cell-actions').getBoundingClientRect().top + 1;
      }), selector + ' scrolls clear of the footer');
    }
  }
  await page.click('#cell-trees summary');
  await page.click('#cell-tech summary');
  await end();
  assert.ok(await readings.evaluate(el => {
    const bottom = document.querySelector('#cell-caveat').getBoundingClientRect().bottom;
    return el.scrollWidth <= el.clientWidth + 1 && bottom <= document.querySelector('#cell-actions').getBoundingClientRect().top + 1;
  }), 'last detail is reachable above the footer');
  await checkPanel(page, label + ' open');
  if (label.startsWith('s2-y8-')) await page.screenshot({ path: join(output, label + '-details.png') });
  await page.click('#cell-tech summary');
  await page.click('#cell-trees summary');
}

await withFreshServer(async ({ url }) => {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
    args: chromiumLaunchArgs(1920, 1080) });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url);
    await throughIntroduction(page);
    await page.click('#start-scenario-two');
    await page.waitForSelector('#start-menu', { state: 'hidden' });
    await page.waitForSelector('#opening-veil', { state: 'hidden' });
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    await page.click('#view25d-overhead');
    await page.waitForFunction(() => diag()?.camera.overhead && !diag().camera.snap.animating);
    for (const year of [0, 8, 16]) {
      for (const target of year === 0 ? [] : [year - 4, year]) {
        await page.click('#advance-more');
        await page.click('#skip-review');
        await page.click('#skip-confirm');
        await page.waitForFunction(y => store.state.view.source.ecologicalYear === y &&
          !store.state.busy && !store.state.batch, target);
      }
      for (const width of [1280, 1920]) {
        const height = width * 9 / 16;
        await page.setViewportSize({ width, height });
        await page.click('#mode-cell');
        await settle(page);
        const point = await page.evaluate(() => {
          const area = store.currentArea();
          const c = store.s4Area(area.areaId).ground.find(cell => cell.column === 0 && cell.row === 24);
          return diag().projectWorldToClient(area.extent.minXM + c.centreU, c.elevationM || 0,
            area.extent.minZM + area.extent.sideM - c.centreV);
        });
        const previous = await page.evaluate(() => store.state.cellPick);
        await page.mouse.click(point.clientX, point.clientY);
        await page.waitForFunction(pick => store.state.cellPick > pick && !store.state.cellLoading &&
          store.state.cellDetail?.column === 0 && store.state.cellDetail.row === 24, previous);
        await settle(page);
        const label = 's2-y' + year + '-' + width + 'x' + height;
        const count = await checkPanel(page, label);
        assert.ok(year ? count > 0 : count === 0);
        assert.equal(await page.locator('.cell-readings').evaluate(el => el.scrollTop), 0);
        await page.screenshot({ path: join(output, label + '.png') });
        await checkDetails(page, label);
        await page.click('#cell-close');
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS Scenario 2 readings, cohorts, expanded details and footer at Years 0, 8 and 16');
  } finally { await browser.close(); }
});
