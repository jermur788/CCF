// Run from the lab after a Release build. Optional arguments: evidence directory and 1280 or 1920.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction } from '../shared/opening-flow.mjs';
import { firstBeech, queueBeech } from './beech-map.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2], width = Number(process.argv[3] || 1280), height = width * 9 / 16;
assert.ok([1280, 1920].includes(width));
if (output) await mkdir(output, { recursive: true });

const errors = [];
for (const route of ['a', 'b']) {
  await withFreshServer(async ({ url }) => {
    assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
    const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
      args: chromiumLaunchArgs(width, height) });
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.chrome.webview = { postMessage() {} }; });
    const click = selector => page.locator(selector).click();
    const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
    async function diagnostics() {
      await page.evaluate(async () => {
        window.store = await import('./multi/store.js');
        window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
      });
    }
    async function step(id) {
      await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
      await idle();
    }
    async function settled() {
      await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
      await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
    }
    async function save(name) {
      await click('#menu-open');
      await click('#saves-open');
      await page.fill('#save-slot', name);
      await click('#save-do');
      await page.locator('[data-load="' + name + '"]').waitFor();
      await click('#saves-close');
      await click('#start-resume');
      await idle();
    }
    async function load(name) {
      await click('#menu-open');
      await click('#saves-open');
      await click('[data-load="' + name + '"]');
      await click('#load-do');
      await settled();
      await idle();
    }
    async function execute() {
      if (!await page.isVisible('#pane-plan')) await click('#workplan-open');
      await click('#approve');
      await click('#execute:enabled');
      await idle();
    }
    async function review() {
      await click('#advance-more');
      await click('#skip-review');
      await click('#skip-confirm');
      await page.waitForFunction(() => store.state.view.source.ecologicalYear === 12 && !store.state.busy);
    }
    try {
      await page.goto(url);
      await throughIntroduction(page);
      await click('#saves-open');
      if (!await page.isVisible('#checkpoint-agent')) await click('#playtest-checkpoints summary');
      await click('#checkpoint-agent');
      await settled();
      await diagnostics();
      await firstBeech(page, step);
      await save('earlier');
      await click('[data-lens-btn="regeneration"]');
      await queueBeech(page, 8);
      await step('review-plant-plan');
      await execute();
      await step('advance-regen');
      if (route === 'b') {
        await save('executed');
        await review();
        await step('inspect-young-trees');
        await save('reviewed');
      }
      await load('earlier');
      const loaded = await page.evaluate(() => ({
        year: store.state.view.source.ecologicalYear,
        planted: store.state.ecology.planted.filter(t => t.speciesId === 'beech').length,
        queued: store.state.ecology.pendingPlanting.filter(o => o.speciesId === 'beech').length,
        step: document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId
      }));
      console.log(route, loaded);
      if (output) await page.screenshot({ path: join(output, (route === 'a' ? '11-route-a-' : '12-route-b-') + 'loaded-' + width + '.png') });
      assert.deepEqual(loaded, { year: 8, planted: 0, queued: 1, step: 'pin-beech' });
      assert.equal(await page.isVisible('#tutorial-continue:enabled'), false);
      if (route === 'a') {
        await execute();
        await click('#advance-more');
        await click('#skip-review');
        await page.locator('#lesson-refusal').waitFor();
        assert.match(await page.innerText('#lesson-refusal'), /Finish the current step/);
        await step('pin-beech');
      } else {
        await page.reload();
        await throughIntroduction(page);
        await diagnostics();
        await click('#start-guided');
        await settled();
        await step('pin-beech');
        await load('reviewed');
        await step('inspect-young-trees');
        await click('#tutorial-continue');
        await page.getByRole('button', { name: 'Start Stage 4', exact: true }).waitFor();
        await load('executed');
        await step('advance-regen');
        await review();
        await step('inspect-young-trees');
        await click('#tutorial-continue');
        await page.getByRole('button', { name: 'Start Stage 4', exact: true }).waitFor();
        await load('earlier');
        await step('pin-beech');
      }
    } catch (error) {
      errors.push(route + ' ' + error.stack);
    } finally {
      await browser.close();
    }
  });
}
assert.deepEqual(errors, []);
console.log('PASS Stage 3 loadback A and B at ' + width + ', 0 console or page errors');
