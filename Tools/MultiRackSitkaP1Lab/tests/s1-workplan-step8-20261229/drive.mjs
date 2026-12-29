// Run from the lab after the Release build. One disposable Scenario 1, using the real tutorial and orders.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = join(homedir(), 'ccf-scratch', '2d-workplan-step8-proof-20261229');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM,
  args: chromiumLaunchArgs(1920, 1080) });
const sizes = [1920, 1280];
const viewport = width => ({ width, height: width * 9 / 16 });

async function run({ url, baseUrl }) {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
  const page = await browser.newPage({ viewport: viewport(1920) });
  page.setDefaultTimeout(14000);
  const errors = [];
  const proof = {};
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), r.url().slice(baseUrl.length)]); });
  await page.addInitScript(() => {
    window.csp = [];
    document.addEventListener('securitypolicyviolation', e => csp.push(e.violatedDirective));
  });
  const at = sel => page.locator(sel);
  const click = sel => at(sel).click();
  const tab = name => click('#side .view-tabs [data-pane-button="' + name + '"]');
  const step = id => at('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
  const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const select = async label => {
    await idle();
    await at('#quick-id').fill(label);
    await at('#quick-id').press('Enter');
    await page.waitForFunction(want => !store.state.busy && store.selectedId() &&
      store.treeLabel(store.selectedId()) === want && store.currentReport()?.targetTreeId === store.selectedId(), label);
  };
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  async function fit(width, target) {
    await page.setViewportSize(viewport(width));
    await settle();
    const layout = await page.evaluate(sel => {
      const root = document.querySelector(sel);
      const over = [document.documentElement, document.body, root, ...root.querySelectorAll(
        '.plan-sheet, .plan-sheet-body, .tree-order, .plan-commit-actions, .view-tabs, .pane, #learn-step, .competitor-key')]
        .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.className || el.tagName);
      const { x, y, width, height, right, bottom } = root.getBoundingClientRect();
      return { x, y, width, height, right, bottom, over, scroll: scrollX };
    }, target);
    assert.deepEqual(layout.over, [], target + ' overflow ' + layout.over);
    assert.ok(layout.x >= 0 && layout.y >= 0 && layout.right <= width && layout.bottom <= width * 9 / 16 && !layout.scroll);
    return layout;
  }
  async function shot(name, width, selector, extra = {}) {
    const key = name + '-' + width;
    proof[key] = { bounds: await at(selector).boundingBox(), ...extra };
    await page.screenshot({ path: join(output, key + '.png') });
    console.log(key, JSON.stringify(proof[key]));
  }
  async function icons(width, capture) {
    const card = await fit(width, '#tutorial-dock');
    const keys = await at('#tutorial-how [data-icon-key]').evaluateAll(nodes => nodes.map(n => n.dataset.iconKey));
    assert.deepEqual(keys, ['straight', 'sweep', 'upper', 'level', 'below', 'Crop', 'Habitat']);
    assert.equal(await at('#tutorial-step-prompt').innerText(), 'Read Competitors for Fell in the Tree panel.');
    assert.equal(await at('.tutorial-progress').getAttribute('data-step-index'), '8');
    const clipped = await at('#tutorial-dock').evaluate(dock => {
      const box = dock.getBoundingClientRect();
      const step = dock.querySelector('#learn-step');
      return [...dock.querySelectorAll('.field-icon, #tutorial-continue, .competitor-key li'), step].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width <= 0 || r.height <= 0 || r.y < box.top || r.bottom > box.bottom + 1 ||
          r.x < box.left || r.right > box.right + 1 || el.scrollHeight > el.clientHeight + 1;
      }).map(el => el.id || el.tagName);
    });
    assert.deepEqual(clipped, []);
    assert.ok(await at('#tutorial-continue').isVisible());
    if (capture) await shot('step8', width, '#tutorial-dock', { keys, bottom: card.bottom });
  }
  const orders = () => page.evaluate(() => (store.state.view.approved?.orders ?? store.state.view.pending).map(o => o.treeId).sort());
  const draft = n => page.waitForFunction(count => !store.state.view.approved && store.state.view.pending.length === count &&
    !store.state.busy && !store.state.batch && !store.state.queueRunning, n);
  async function plan(name, width) {
    await at('[data-metric="basal"][data-projection="current"]').waitFor();
    await at('#batch-prune[data-eligible]').waitFor();
    assert.equal(await at('#plan-metrics .plan-metric-value').count(), 3);
    const panel = await fit(width, '#side');
    assert.equal(panel.width, width === 1920 ? 414 : 376);
    const approved = name === 'approved';
    const boxes = await at('.plan-commit-actions button:visible').evaluateAll(nodes => nodes.map(btn => {
      const { x, y, width, height, bottom, right } = btn.getBoundingClientRect();
      const text = new Range();
      text.selectNodeContents(btn);
      const lines = [...text.getClientRects()];
      const fits = lines.length === 1 && lines.every(r => r.left >= x && r.right <= right && r.top >= y && r.bottom <= bottom);
      return { id: btn.id, x, y, width, height, right, bottom, fits, disabled: btn.disabled };
    }));
    assert.deepEqual(boxes.map(b => b.id), approved ? ['edit-approved', 'cancel-approved', 'execute'] : ['approve', 'execute']);
    for (const b of boxes) {
      assert.ok(b.fits && b.x >= panel.x && b.y >= panel.y && b.right <= panel.right && b.bottom <= panel.bottom, JSON.stringify(b));
      assert.equal(b.disabled, !approved && b.id === 'execute');
    }
    const [a, b, c] = boxes;
    const gap = b.x - a.right;
    assert.ok(gap >= 10 && a.y === b.y && Math.abs(a.width - b.width) < 1);
    if (approved) assert.ok(c.y - b.bottom >= 10 && c.x === a.x && c.right === b.right);
    await shot(name, width, '#side', { boxes, gap });
    if (name === 'draft') {
      const body = await at('#plan-sheet-body').boundingBox();
      const last = await at('.tree-order').last().boundingBox();
      assert.ok(last.y + last.height <= body.y + body.height + 1, 'four rows fit before scrolling');
    }
    if (name === 'long') {
      const last = at('.tree-order').last();
      const top = await at('#plan-metrics').boundingBox();
      await last.scrollIntoViewIfNeeded();
      assert.ok(await at('#plan-sheet-body').evaluate(el => el.scrollTop > 0));
      assert.deepEqual(await at('#plan-metrics').boundingBox(), top);
      assert.equal((await at('#approve').boundingBox()).y, a.y);
      await at('#plan-sheet-body').evaluate(el => el.scrollTop = 0);
    }
  }

  try {
    await page.goto(url);
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    await at('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await step('look-around');
    await click('#view25d-overhead');
    await step('crop');
    await click('#tutorial-find-example');
    await click('#crop-button');
    await step('mark');
    await at('.comp-rows input[data-draft]:enabled').first().click();
    await click('#add-button');
    await step('habitat');
    await select('R1-122');
    await click('#habitat-button');
    for (const [id, label] of [['solo-one', 'R1-15'], ['solo-two', 'R1-4']]) {
      await step(id);
      await select(label);
      await click('#crop-button');
    }
    await step('marks-above');
    await tab('rack');
    await click('#view25d-overhead');
    await step('competitor-icons');
    await at('#pane-tree .comp-row [data-crown]').first().waitFor();
    for (const width of sizes) await icons(width, true);
    await select('R1-118');
    await icons(1280, false);
    await click('#tutorial-continue');
    await step('rack1-framework');
    await click('#tutorial-dock-lessons');
    await click('#tutorial-menu-pause');
    await at('#tutorial-dock[data-tutorial-active="false"]').waitFor({ state: 'attached' });
    for (const name of ['tree', 'rack', 'extend']) {
      await tab(name);
      await at('#pane-' + name).waitFor();
      for (const width of sizes) await fit(width, '#side');
      await idle();
    }
    await click('#side-more');
    await at('#side-more-menu').waitFor();
    for (const width of sizes) await fit(width, '#side-more-menu');
    await tab('tree');
    const add = async (label, count) => {
      await select('R1-' + label);
      await click('#add-reference');
      await draft(count);
    };
    await draft(1);
    let count = 1;
    for (const label of [68, 46, 115]) await add(label, ++count);
    await select('R1-99');
    await tab('plan');
    assert.equal(await at('.tree-order').count(), 4);
    for (const width of sizes) await plan('draft', width);
    const row = at('.tree-order').first();
    await row.locator('summary').click();
    assert.match(await row.locator('details[open] > div').innerText(), /cm/);
    await row.locator('summary').click();
    await tab('tree');
    for (const label of [36, 83, 101, 103, 95, 38, 53, 28]) await add(label, ++count);
    await select('R1-99');
    await tab('plan');
    assert.equal(await at('.tree-order').count(), 12);
    for (const width of sizes) await plan('long', width);
    for (; count > 4; count--) {
      const last = at('.tree-order').last();
      const id = await last.getAttribute('data-plan-row');
      await last.locator('[data-remove]').click();
      await draft(count - 1);
      assert.ok(!(await orders()).includes(id));
    }
    const kept = await orders();
    for (const cycle of ['edit', 'cancel']) {
      await click('#approve');
      await at('#edit-approved').waitFor();
      await idle();
      assert.deepEqual(await orders(), kept);
      if (cycle === 'edit') {
        for (const width of sizes) await plan('approved', width);
        await click('#edit-approved');
        await draft(4);
        assert.deepEqual(await orders(), kept);
      } else {
        await click('#cancel-approved');
        await draft(0);
        assert.deepEqual(await orders(), []);
      }
    }
    errors.push(...await page.evaluate(() => csp));
    assert.deepEqual(errors, []);
    await writeFile(join(output, 'bounds.json'), JSON.stringify(proof, null, 2));
    console.log('PASS Step 8, tabs, Details, Remove, Approve, Edit, Approve, Cancel. No console, HTTP or CSP errors.');
  } catch (e) {
    console.error(errors, await at('#side').getAttribute('data-pane'), await at('#tutorial-step-prompt').allTextContents());
    await page.screenshot({ path: join(output, 'diagnostic.png') }).catch(() => {});
    throw e;
  } finally { await page.close(); }
}

try { await withFreshServer(run); } finally { await browser.close(); }
