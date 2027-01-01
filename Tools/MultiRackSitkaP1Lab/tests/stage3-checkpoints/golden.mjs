// From the lab after a Release build: timeout 180s node tests/stage3-checkpoints/golden.mjs [--write]
// Play the browser's Stand Map route. No desktop host or Unity walk is needed on this route.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';
import { LESSON, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as third } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const write = process.argv[2] === '--write';
assert.equal(process.argv.length, write ? 3 : 2);
const start = performance.now();
await withFreshServer(async ({ url, xdg }) => {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
    args: chromiumLaunchArgs(1280, 720) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const click = selector => page.locator(selector).click();
  const next = () => click('#tutorial-continue');
  const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const step = async id => {
    await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
    await idle();
    console.log(id);
  };
  async function select(label) {
    await idle();
    if (!await page.isVisible('#quick-id')) await click('[data-pane-button="tree"]');
    await page.fill('#quick-id', label);
    await page.press('#quick-id', 'Enter');
    await page.waitForFunction(name => !store.state.busy && store.selectedId() &&
      store.treeLabel(store.selectedId()) === name && store.currentReport()?.targetTreeId === store.selectedId(), label);
  }
  async function release(count) {
    const before = await page.evaluate(() => store.state.view.pending.length);
    for (let i = 0; i < count; i++) await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
    await click('#add-button');
    await page.waitForFunction(n => !store.state.busy && store.state.view.pending.length === n, before + count);
  }
  async function review(year) {
    const plan = await page.evaluate(() => store.state.view.pending.map(o => o.treeId));
    assert.ok(plan.length);
    console.log('Year', year - 4, 'fell', plan);
    if (!await page.isVisible('#approve')) await click('#workplan-open');
    await click('#approve');
    await click('#execute:enabled');
    await step(year === 4 ? 'advance1' : 'advance2');
    const felled = await page.evaluate(() => store.state.view.areas.flatMap(a => a.trees.filter(t => !t.isLiving).map(t => t.treeId)));
    assert.ok(plan.every(id => felled.includes(id)));
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await page.waitForFunction(y => store.state.view.source.ecologicalYear === y && !store.state.busy, year);
    await page.getByRole('button', { name: 'Start Stage ' + (year === 4 ? 2 : 3), exact: true }).click();
  }
  try {
    await page.goto(url);
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await step('look-around');
    assert.equal(await page.evaluate(() => store.state.view.source.ecologicalYear), 0);
    await click('#view25d-overhead');
    await step('crop');
    await select('R1-99');
    await click('#crop-button');
    await step('mark');
    await release(1);
    await step('habitat');
    await select('R1-122');
    await click('#habitat-button');
    for (const [id, label] of [['solo-one', 'R1-15'], ['solo-two', 'R1-4']]) {
      await step(id);
      await select(label);
      await click('#crop-button');
    }
    await step('marks-above');
    await click('#view25d-overhead');
    await step('competitor-icons');
    await next();
    for (const [id, half] of [['rack1-framework', 'first'], ['walk-mark', 'second']]) {
      await step(id);
      const crops = await page.evaluate(side => {
        const a = store.currentArea();
        return a.trees.filter(t => t.isLiving && t.isCropCandidate && (t.zm < 20 ? 'second' : 'first') === side &&
          !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId) &&
          !store.state.view.pending.some(o => o.treeId === t.treeId)).map(t => store.treeLabel(t.treeId));
      }, half);
      await select(crops[0]);
      await click('#crop-button');
      await page.waitForFunction(() => !store.state.busy && store.currentArea().cropTreeIds.includes(store.selectedId()));
      await release(1);
      await click('#tutorial-half-done');
    }
    await step('rack-overview');
    await click('[data-pane-button="rack"]');
    await step('rack2-habitat');
    await page.focus('#view25d-host');
    await page.keyboard.press('e');
    await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
    await select('R2-13');
    await click('#habitat-button');
    await step('rack2-thinning');
    await click('#extend-tab');
    await click('#extend-accept:enabled');
    await step('thinning-execute');
    assert.ok(await page.evaluate(() => store.state.view.areas.every(a => a.habitatTreeIds.length &&
      store.state.view.pending.some(o => o.areaId === a.areaId))));
    await review(4);
    await step('review');
    await page.focus('#view25d-host');
    await page.keyboard.press('q');
    await page.waitForFunction(() => store.state.areaId === 'MA-A' && !store.state.busy);
    await select('R1-99');
    await next();
    await step('follow-up');
    await next();
    await step('rack1-check');
    await select('R1-99');
    await release(2);
    await next();
    await step('wave2');
    await click('#extend-tab');
    await page.waitForFunction(() => store.state.extendTreatment?.preview && !store.state.extendTreatment.pending);
    if (await page.isEnabled('#extend-accept')) await click('#extend-accept');
    else await next();
    await idle();
    await step('stand-scan');
    await click('#workplan-open');
    await step('execute');
    await review(8);
    await step('gap');
    const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')));
    for (const lesson of [LESSON, STAGE_2]) {
      const entry = progress.lessons[lesson.lessonId];
      assert.ok(entry.completed);
      assert.deepEqual(entry.completedStepIds, lesson.steps.map(s => s.id));
    }
    assert.equal(progress.activeLessonId, third.lessonId);
    assert.equal(progress.lessons[third.lessonId].activeStepId, third.steps[0].id);
    assert.ok(await page.evaluate(() => store.state.scenarioOneWoodland && !store.state.view.pending.length &&
      !store.state.view.approved && store.state.view.areas.every(a => a.habitatTreeIds.length && a.cropTreeIds.length)));
    const saved = await page.evaluate(async () => {
      const { currentFence } = await import('./multi/api.js');
      const response = await fetch('api/multi/save', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fence: currentFence(), slot: 'agent-stage3', replaceExisting: false }) });
      return response.json();
    });
    assert.equal(saved.saved?.ecologicalYear, 8);
    assert.deepEqual(errors, []);
    const bytes = await readFile(join(xdg, 'ccf-multi-2d-saves', 'agent-stage3.ccf2d.json'));
    if (write) await writeFile(new URL('../../fixtures/checkpoints/agent-stage3.ccf2d.json', import.meta.url), bytes);
    console.log('PASS Year 8', bytes.length, 'bytes', createHash('sha256').update(bytes).digest('hex'));
  } catch (error) {
    console.error(await page.locator('#learn-step').textContent().catch(() => ''), errors);
    throw error;
  } finally { await browser.close(); }
});
console.log('Elapsed seconds', ((performance.now() - start) / 1000).toFixed(1));
