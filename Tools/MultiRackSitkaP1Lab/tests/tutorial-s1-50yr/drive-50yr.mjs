// Run from the lab after the Release UI build. The same browser, page and server run all five stages.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { withFreshServer } from '../shared/chromium-boot.mjs';
import { play } from '../walk-rack/drive-flow-a.mjs';

async function throughYear50({ page, click, step, shot, idle, view, add, fit, initial }) {
  page.setDefaultTimeout(30000);
  const at = selector => page.locator(selector);
  const next = () => click('#tutorial-continue');

  const year = async n => {
    await page.waitForFunction(n => store.state.view.source.ecologicalYear === n && !store.state.busy, n);
    const current = await view();
    assert.equal(current.sessionId, initial.sessionId);
    assert.equal(current.source.ecologicalYear, n);
    assert.equal(current.pending.length, 0);
    assert.equal(current.approved, null);
    await fit('Year ' + n);
    console.log('Year', n, 'work revision', current.source.workRevision);
  };
  async function skip(n, cycles) {
    await click('#advance-more');
    await click(cycles ? '#skip-cycles-' + cycles : '#skip-review');
    if (cycles) await shot('skip-to-' + n);
    await click('#skip-confirm');
    await year(n);
    assert.equal(await at('#step-mark').getAttribute('data-stage'), 'now');
    assert.equal(await at('#plan-heading').textContent(), 'Nothing marked yet');
  }
  async function stage(n, first) {
    await at('[data-tutorial-state="complete"]').waitFor();
    await shot('stage-' + (n - 1) + '-complete');
    await page.getByRole('button', { name: 'Start Stage ' + n, exact: true }).click();
    await step(first);
  }
  async function crop(label = 'R1-99') {
    await click('[data-pane-button="tree"]');
    await at('#quick-id').fill(label);
    await at('#quick-id').press('Enter');
    await page.waitForFunction(label => store.currentReport()?.targetTreeId === store.treeIdFromLabel(label) &&
      !store.state.busy, label);
  }
  const planState = () => at('#plan-commit-status').getAttribute('data-plan-state');
  async function execute(name) {
    const before = await view();
    await click('#workplan-open');
    await at('#approve:enabled').waitFor();
    assert.equal(await planState(), 'draft');
    assert.equal(await at('#step-approve').getAttribute('data-stage'), 'now');
    await shot(name + '-draft');
    await click('#approve');
    await at('#execute:enabled').waitFor();
    assert.equal(await planState(), 'approved');
    assert.equal(await at('#step-execute').getAttribute('data-stage'), 'now');
    await click('#execute');
    await page.waitForFunction(n => store.state.view.source.workRevision === n && !store.state.busy,
      before.source.workRevision + 1);
    await year(before.source.ecologicalYear);
    assert.equal(await planState(), 'empty');
    assert.equal(await at('#step-execute').getAttribute('data-stage'), 'done');
    assert.equal(await at('.plan-receipt [data-status-chip="completed"]').count(), 1);
    const fells = (await view()).events.at(-1).areas.flatMap(a => a.fells.map(f => f.treeId));
    assert.deepEqual(fells.sort(), before.pending.map(o => o.treeId).sort());
    await shot(name + '-done');
  }
  async function history(n) {
    await click('#history-open');
    await at('#history-then-now').waitFor();
    assert.deepEqual(await at('#history-then-now tbody tr:first-child td').allTextContents(), ['0', String(n)]);
    await at('#history-drawer-count').filter({ hasText: (n + 1) + ' recorded years' }).waitFor();
    await at('.tl-overview').waitFor();
    await shot('history-' + n);
    if (n === 50) {
      await click('#history-then-now summary');
      const table = at('#history-then-now table');
      await table.waitFor();
      const readings = await table.locator('tbody tr').allInnerTexts();
      assert.equal(readings.length, 9);
      const status = table.locator('[data-now="Status"]');
      const splitWords = await status.evaluate(cell => {
        const range = document.createRange();
        return [...cell.textContent.matchAll(/\S+/g)].filter(word => {
          range.setStart(cell.firstChild, word.index);
          range.setEnd(cell.firstChild, word.index + word[0].length);
          return range.getClientRects().length > 1;
        }).map(word => word[0]);
      });
      assert.deepEqual(splitWords, [], 'Crop Tree status should wrap between words');
      for (const [column, snapshot] of [['then', initial], ['now', await view()]]) {
        const summary = snapshot.woodlandSummary;
        const reading = metric => table.locator('[data-' + column + '="' + metric + '"]').textContent();
        assert.equal(await reading('Woodland Basal Area'), summary.basalAreaM2PerHa.toFixed(1) + ' m²/ha');
        assert.equal(await reading('Woodland Average DBH'), summary.averageDbhCm.toFixed(1) + ' cm');
        assert.equal(await reading('Living trees'), String(summary.livingCount));
      }
      console.log('Year 0 vs Year 50', readings.join(' · '));
      await table.scrollIntoViewIfNeeded();
      await shot('comparison');
    }
    await click('#history-close');
  }

  async function plant(species, review) {
    await click('[data-lens-btn="regeneration"]');
    await click('#mode-cell');
    await page.keyboard.press('r');
    await click('#view25d-overhead');
    await page.waitForFunction(() => diag().camera.overhead && !diag().camera.snap.animating);
    // Pick a well-lit, unobstructed ground square. Projection is read-only. Planting uses canvas clicks.
    const point = await page.evaluate(() => {
      const area = store.currentArea();
      const camera = diag();
      const canvas = document.querySelector('#view25d-host canvas');
      const cells = store.s4Area(area.areaId).ground;
      for (const cell of [...cells].sort((a, b) => b.lightIndex - a.lightIndex)) {
        const { centreXM: x, centreZM: z } = cell;
        if (area.trees.some(t => t.isLiving && Math.hypot(x - t.xm, z - t.zm) < 1)) continue;
        if (store.plantedIn(area.areaId).some(t => Math.hypot(x - t.xm, z - t.zm) < 6)) continue;
        const { clientX, clientY } = camera.projectWorldToClient(x, 0, z);
        if (document.elementFromPoint(clientX, clientY) === canvas) return [clientX, clientY];
      }
    });
    assert.ok(point, 'a visible planting point');
    await page.mouse.click(...point);
    await at('#cell-summary .ground-level').waitFor();
    await shot(species + '-light');
    if (species === 'beech') {
      await next();
      await step('choose-planting');
    }
    await click('#mode-plant');
    await page.mouse.click(...point);
    await at('#plant-species').selectOption(species);
    await at('#plant-opt-shelter').check();
    assert.doesNotMatch(await at('#plant-panel').innerText(), /\b[XZ] -?\d|fence|api\//);
    await shot(species + '-plant');
    await click('#plant-queue');
    await idle();
    assert.deepEqual(await page.evaluate(() => store.pendingPlantings().map(p => p.kind)), ['Plant', 'Shelter']);
    await step(review);
    await execute(species);
    if (await at('#mode-plant').getAttribute('aria-pressed') === 'true') await click('#mode-plant');
    assert.equal(await page.evaluate(() => store.state.mapMode), 'tree');
    await inspect(species);
  }

  async function inspect(species) {
    await click('#side-more');
    await click('#side-more-menu [data-pane-button="trees"]');
    const label = species === 'beech' ? /European beech/i : /Sessile oak/i;
    await at('#planted-list li').filter({ hasText: label }).locator('button').click();
    await at('#juvenile-panel').waitFor();
    const card = await at('#juvenile-panel').innerText();
    console.log('Sapling', card.replaceAll('\n', ' '));
    assert.match(card, label);
    assert.match(card, /Height.*Age.*Planted.*Browse status/is);
    assert.doesNotMatch(card, /\b[XZ]\s*[:=]?\s*-?\d|\(\d+\.\d+,\s*\d+\.\d+\)/i);
    const n = (await view()).source.ecologicalYear;
    assert.match(card, n === 36 ? /Expired Shelter/i : /Active · Expires Year/);
    assert.doesNotMatch(card, /PL-PJ|R\?-/);
    await shot(species + '-' + n);
    await click('#pj-close');
  }

  // Stage 2 starts on the same Year 4 woodland after the first thinning.
  await year(4);
  await crop();
  await at('#insp-growth-list li').first().scrollIntoViewIfNeeded();
  assert.match(await at('#insp-growth').innerText(), /year 4/i);
  await shot('growth');
  await next();
  await step('wave2');
  await add(2);
  await step('execute');
  await execute('second');
  await step('advance2');
  await skip(8);

  await stage(3, 'compare1');
  await history(8);
  await crop();
  await add(1);
  await execute('third');
  await next();
  await step('regen-lens');
  await click('[data-lens-btn="regeneration"]');
  await next();
  await step('inspect-gap');
  await plant('beech', 'review-plant-plan');
  await step('advance-regen');
  await skip(12);
  await step('inspect-young-trees');
  await inspect('beech');
  await next();
  await step('chapter2-complete');
  await next();

  await stage(4, 'cycle-rhythm');
  await next();
  await step('wave3');
  await crop('R1-69');
  await add(1);
  await execute('opening');
  await step('plant-oak');
  await plant('sessile-oak', 'execute-oak');
  await step('advance1');
  await skip(16);
  await step('quiet-review');
  await crop('R1-65');
  await add(1);
  await execute('follow-up');
  await next();
  await step('advance2');
  await skip(20);
  await step('finalReview');
  await skip(24);

  await stage(5, 'long-view');
  await next();
  await step('advance1');
  await skip(36, 3);
  await step('understorey');
  await inspect('beech');
  await inspect('sessile-oak');
  await next();
  await step('finalReview');
  await skip(48, 3);
  for (const n of [49, 50]) {
    await click('#advance');
    await year(n);
  }
  await step('historyOpen');
  await history(50);
  await step('compare-0-50');
  await next();
  await at('[data-tutorial-state="complete"]').waitFor();
  assert.match(await at('#learn-step').innerText(), /Scenario 1 complete/i);
  assert.equal((await view()).source.workRevision, 7);
  assert.ok(await page.evaluate(() => {
    const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
    return gl && !gl.isContextLost() && gl.getError() === gl.NO_ERROR;
  }));
  await shot('scenario-complete');
  await click('#menu-open');
  await click('#woodland-open');
  await at('#demo1-body').waitFor();
  assert.ok(await at('#demo1-locked').isHidden());
  await fit('unlocked');
  await shot('builder-unlocked');
  console.log('Stage 5 complete, Year 50, Woodland Builder unlocked');
}

const [, , output, size] = process.argv;
const width = Number(size);
assert.ok(output && [1920, 1280].includes(width), 'provide an external screenshot directory and width 1920 or 1280');
await mkdir(output, { recursive: true });
try {
  await withFreshServer(server => play(server, width, width * 9 / 16, false, output, throughYear50), { label: 's1-50yr' });
} catch (error) {
  console.error('FAIL', error.message.replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/'));
  process.exitCode = 1;
}
