// Run either ground-square driver with an external screenshot directory and a width of 1280 or 1920.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction } from '../shared/opening-flow.mjs';

export async function playSquares(desktop, play) {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const output = process.argv[2], width = Number(process.argv[3]), height = width * 9 / 16;
  assert.ok(output && [1280, 1920].includes(width));
  await mkdir(output, { recursive: true });
  await withFreshServer(async ({ baseUrl, url }) => {
    assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
    const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
      args: chromiumLaunchArgs(width, height) });
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const click = selector => page.locator(selector).click();
    const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
    async function step(id) {
      await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
      await idle();
      console.log(id);
    }
    const shot = async name => {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({ path: join(output, name + '-' + width + '.png') });
    };
    async function api(route, body) {
      const response = await fetch(baseUrl + 'api/' + route, body ? { method: 'POST',
        headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
      assert.equal(response.status, 200, route);
      return response.json();
    }
    try {
      // Only the desktop message receiver is a stub. The walk uses the real local registration and proposal endpoints.
      if (desktop) await page.addInitScript(() => { window.chrome.webview = { postMessage() {} }; });
      await page.goto(url);
      await throughIntroduction(page);
      await click('#saves-open');
      if (!await page.isVisible('#checkpoint-agent')) await click('#playtest-checkpoints summary');
      await click('#checkpoint-agent');
      await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
      await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
      await page.evaluate(async () => {
        window.store = await import('./multi/store.js');
        window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
      });
      await step('gap');
      await play({ page, api, click, idle, step, shot });
      assert.deepEqual(errors, []);
      console.log('PASS', width, desktop ? 'walk and shelter' : 'ground and thinning');
    } catch (error) {
      console.error(errors, await page.textContent('#learn-step'));
      await shot(desktop ? 'walk-error' : 'ground-error');
      throw error;
    } finally { await browser.close(); }
  });
}
