import assert from 'node:assert/strict';
import { idle, settle } from '../stand-map-playtest-ux-20261231/session.mjs';

// Check the actual scroll range and hit targets, including buttons initially below the fold.
function checkScroll() {
  const step = document.querySelector('#learn-step');
  const issues = [];
  const bounds = step.getBoundingClientRect();
  if (step.scrollHeight > step.clientHeight && getComputedStyle(step).overflowY !== 'auto') issues.push('lesson cannot scroll');
  step.scrollTop = step.scrollHeight;
  if (step.scrollTop + step.clientHeight < step.scrollHeight - 1) issues.push('lesson end unreachable');
  for (const n of step.querySelectorAll('button,summary,a')) {
    if (!n.checkVisibility() || !n.offsetHeight) continue;
    step.scrollTop += n.getBoundingClientRect().top - bounds.top - 4;
    const r = n.getBoundingClientRect();
    if (r.top < bounds.top - 1 || r.bottom > bounds.bottom + 1 ||
        !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) {
      issues.push('unreachable ' + n.textContent.trim());
    }
  }
  step.scrollTop = 0;
  return issues;
}

export async function lessons(page, planting, record) {
  const click = selector => page.locator(selector).click();
  const next = () => click('#tutorial-continue');
  const step = async id => {
    await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
    await idle(page);
    for (const lens of ['woodland', 'regeneration']) {
      await click('[data-lens-btn="' + lens + '"]');
      assert.equal(await page.getAttribute('[data-lens-btn="' + lens + '"]', 'aria-pressed'), 'true');
      const why = page.locator('.tutorial-why summary');
      const quote = id === 's2-review-quote-approve';
      const sizes = quote || planting ? [[1024, 768], [1200, 768], [1024, 600], [1280, 720], [1920, 1080]] : [[1024, 768]];
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const key = [id, lens, width + 'x' + height].join('-');
        const capture = async suffix => {
          await settle(page);
          const issues = await page.evaluate(checkScroll);
          await record(key + suffix, issues, (quote || planting) && width === 1024);
        };
        await capture('');
        if (quote || planting) assert.ok(await why.isVisible(), key + ' missing explanation');
        if (quote && width === 1024) {
          assert.ok(await page.locator('#learn-step').evaluate(n => n.scrollHeight > n.clientHeight), key + ' needs a full card');
        }
        if (await why.isVisible()) {
          await why.click();
          assert.equal(await page.isVisible('.tutorial-why[open]'), true);
          await capture('-why');
          await why.click();
        }
        if (width >= 1280) {
          await click('#encyclopedia-open');
          await page.locator('#encyclopedia').waitFor();
          await settle(page);
          await record(key + '-encyclopedia', [], false);
          await click('#ency-close');
        }
      }
      await page.setViewportSize({ width: 1024, height: 768 });
    }
    console.log('Measured', id);
  };
  if (planting) {
    assert.equal(await page.evaluate(() => store.state.view.source.ecologicalYear), 8);
    // Dismiss year-skip notices so the lesson itself is visible.
    for (const tier of ['event', 'info']) {
      const dismiss = page.locator('#alert .alert-tier-' + tier + ' .alert-dismiss');
      if (await dismiss.isVisible()) await dismiss.click();
    }
    await step('choose-planting');
    await click('#mode-plant');
    return;
  }
  const start = async id => {
    await click('#learn-open');
    await click('[data-tutorial-start="' + id + '"]');
  };
  await start('s2-01-hillside-ground');
  for (const id of ['s2-hillside-overview', 's2-contours-and-slope', 's2-starting-racks']) {
    await step(id);
    await next();
  }
  await step('s2-first-crop-mark');
  await start('s2-02-mixed-species');
  await step('s2-species-pace');
  await next();
  await step('s2-inspect-competitors');
  const select = async index => {
    await click('[data-pane-button="tree"]');
    const label = await page.evaluate(i => store.treeLabel(store.currentArea().trees.filter(t => t.isLiving)[i].treeId), index);
    await page.fill('#quick-id', label);
    await page.press('#quick-id', 'Enter');
    await page.waitForFunction(want => !store.state.busy && store.treeLabel(store.selectedId()) === want, label);
  };
  await select(0);
  await click('#crop-button');
  await step('s2-stage-release');
  await select(1);
  await click('#crop-button');
  await idle(page);
  await select(2);
  await click('#add-reference');
  await step('s2-habitat-trade');
  await start('s2-03-timber-quotes-extend');
  await step('s2-timber-destinations');
  await next();
  await step('s2-extend-comparable');
  await next();
  await step('s2-review-quote-approve');
  await click('#workplan-open');
  await click('#approve');
  await step('s2-execute-and-settle');
  await click('#workplan-open');
  await click('#execute:enabled');
  await step('s2-advance-and-history');
}
