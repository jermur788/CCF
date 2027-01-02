// From the lab after the Release UI build: node tests/stage3-checkpoints/button-cues.mjs OUTPUT WIDTH [course|retry]
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';
import { queueOak } from './oak-map.mjs';
import { firstBeech, pinBeech, queueBeech, square } from './beech-map.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2], width = Number(process.argv[3] || 1280), height = width * 9 / 16;
assert.ok([1280, 1920].includes(width));
if (output) await mkdir(output, { recursive: true });

async function play({ url, baseUrl }, route) {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
    args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // Desktop transport only. Walk registration, cancellation and return use the local bridge.
  await page.addInitScript(() => { window.chrome.webview = { postMessage() {} }; });
  const at = sel => page.locator(sel);
  const click = sel => at(sel).click();
  const next = () => click('#tutorial-continue');
  const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const shot = async name => {
    if (output) await page.screenshot({ path: join(output, name + '-' + width + '.png') });
  };
  async function ready() {
    await at('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
  }
  async function step(id) {
    await at('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
    await idle();
    console.log(id);
  }
  const active = '.tutorial-spotlight, [data-next-action]';
  async function cue(selector) {
    await page.waitForFunction(([selector, active]) => document.querySelector(selector)?.matches(active), [selector, active]);
    assert.equal(await at(active).count(), 1, selector);
    // Inspect before clicking. Playwright would scroll a clipped control into view.
    const issues = await at(selector).evaluate(node => {
      const r = node.getBoundingClientRect(), style = getComputedStyle(node), errors = [];
      const ring = Math.max(0, parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset));
      if (!node.checkVisibility() || node.disabled || style.outlineStyle === 'none' ||
          !node.getAttribute('aria-describedby')?.includes('next-action-cue')) errors.push('missing cue');
      for (const x of [r.left + 5, r.right - 5, r.left + r.width / 2]) {
        if (!node.contains(document.elementFromPoint(x, r.top + r.height / 2))) errors.push('obscured');
      }
      for (let p = node.parentElement; p; p = p.parentElement) {
        const rect = p.getBoundingClientRect(), css = getComputedStyle(p);
        if ((css.overflowY !== 'visible' && (r.top - ring < rect.top || r.bottom + ring > rect.bottom)) ||
            (css.overflowX !== 'visible' && (r.left - ring < rect.left || r.right + ring > rect.right)))
          errors.push('clipped by ' + (p.id || p.tagName));
      }
      if (r.top < ring || r.left < ring || r.bottom + ring > innerHeight || r.right + ring > innerWidth) errors.push('viewport');
      return errors;
    });
    assert.deepEqual(issues, [], selector + ' ' + issues);
  }
  async function noWalk() {
    assert.equal(await at('#walk-rack').evaluate((n, active) => n.matches(active) ||
      n.getAttribute('aria-describedby')?.includes('next-action-cue') === true, active), false);
  }
  async function cancel() {
    await click('#walk-cancel');
    await at('#walk-dialog').waitFor({ state: 'hidden' });
    await ready();
    if (await at('#walk-dismiss').isVisible()) await click('#walk-dismiss');
  }
  async function steadyWalk() {
    await cue('#walk-rack');
    assert.equal(await at('#walk-rack').evaluate(n => getComputedStyle(n).animationName), 'none');
  }
  async function returnWalk(automatic = false) {
    // Stand in for the desktop client opening and returning from the registered walk.
    async function bridge(path, data) {
      const response = await page.request.post(baseUrl + 'api/unity-bridge/' + path,
        { headers: { Origin: new URL(url).origin }, data });
      assert.equal(response.status(), 200, path);
      return response.json();
    }
    if (!automatic) await click('#walk-rack');
    await at('#walk-cancel').waitFor();
    await noWalk();
    const { leaseId } = await bridge('lock', {});
    await bridge('unlock', { leaseId });
    await at('#walk-dialog').waitFor({ state: 'hidden' });
    await ready();
    await idle();
  }
  async function firstWalk(name) {
    await cue('#walk-rack');
    await shot(name + '-on');
    const pulse = await at('#walk-rack').evaluate(n => {
      const animation = n.getAnimations().find(a => a.animationName === 'next-action-pulse');
      if (!animation) return false;
      animation.pause();
      animation.currentTime = 0;
      const start = getComputedStyle(n).boxShadow;
      animation.currentTime = animation.effect.getTiming().duration / 2;
      const changed = getComputedStyle(n).boxShadow !== start;
      animation.play();
      return changed;
    });
    assert.ok(pulse, 'walk glow visibly changes');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await cue('#walk-rack');
    assert.equal(await at('#walk-rack').evaluate(n => getComputedStyle(n).animationName), 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  async function skip() {
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
  }
  async function select(label) {
    if (!await at('#quick-id').isVisible()) await click('[data-pane-button="tree"]');
    await at('#quick-id').fill(label);
    await at('#quick-id').press('Enter');
    await page.waitForFunction(name => !store.state.busy && store.selectedId() &&
      store.treeLabel(store.selectedId()) === name && store.currentReport()?.targetTreeId === store.selectedId(), label);
  }
  async function markHalf(label, count) {
    await select(label);
    await click('#crop-button');
    await page.waitForFunction(() => !store.state.busy && store.currentArea().cropTreeIds.includes(store.selectedId()));
    await at('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
    await click('#add-button');
    await page.waitForFunction(n => !store.state.busy && store.state.view.pending.length === n, count);
    await click('#tutorial-half-done');
  }
  async function toWalk(returnOpening = false) {
    await beginFromBriefing(page);
    if (returnOpening) {
      await returnWalk(true);
      await click('#tutorial-map-welcome button');
    } else {
      await cancel();
      await step('look-around');
      await noWalk(); // The cancelled automatic opening offers the Stand Map.
      await click('#view25d-overhead');
    }
    await step('crop');
    await select('R1-99');
    await click('#crop-button');
    await step('mark');
    await at('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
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
    await click('#view25d-overhead');
    await step('competitor-icons');
    await next();
    await step('rack1-framework');
    await markHalf('R1-69', 2);
    await step('walk-mark');
  }
  async function refuseWalk() {
    // Refuse the next launch at the transport boundary, leaving tutorial progress untouched.
    await page.route('**/unity-bridge/walk', route => route.fulfill({ json: { state: 'refused' } }), { times: 1 });
    await click('#walk-rack');
    await at('#walk-dismiss').waitFor();
    await click('#walk-dismiss');
    await ready();
  }
  async function retry() {
    await click('#start-guided');
    await toWalk();
    await refuseWalk();
    await at('#tutorial-map-instead').waitFor();
    await firstWalk('failed');
    await page.reload();
    await throughIntroduction(page);
    await click('#start-guided');
    await ready();
    await step('walk-mark');
    await firstWalk('reloaded');
    await returnWalk();
    await cue('#overlays-toggle');
    await noWalk();
    await click('#menu-open');
    await click('#start-restart');
    await click('#app-confirm-do');
    await toWalk();
    await firstWalk('restart');
    await click('#walk-rack');
    await cancel();
    await firstWalk('cancelled');
    await click('#tutorial-map-instead');
    await toPrune();
    await page.keyboard.press('Escape');
    await cue('#approve');
    await shot('prune-declined');
    assert.equal(await page.evaluate(() => store.pendingPrunes().length), 0);
    await execute();
  }
  async function toPrune() {
    await markHalf('R1-1', 3);
    await step('rack-overview');
    await noWalk();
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
    await at('#batch-prune-queue:enabled').waitFor();
    await at('#learn-step').filter({ hasText: 'Prune All Eligible Crop Trees' }).waitFor();
    await click('[data-pane-button="tree"]');
    await cue('[data-pane-button="plan"]');
    await click('[data-pane-button="plan"]');
    await cue('#batch-prune summary');
  }
  async function early() {
    await click('#start-guided');
    await toWalk(true);
    await firstWalk('walk');
    await returnWalk();
    await cue('#overlays-toggle');
    await noWalk();
    await shot('walk-gone');
    await toPrune();
    await shot('prune-summary');
    await click('#batch-prune summary');
    await cue('#batch-prune-queue');
    await shot('prune-button');
    await click('#batch-prune-queue');
    await page.waitForFunction(() => store.pendingPrunes().length && !store.state.busy);
    await cue('#approve');
    await shot('prune-done');
    await execute();
    await skip();
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    await step('review');
    await page.focus('#view25d-host');
    await page.keyboard.press('q');
    await page.waitForFunction(() => store.state.areaId === 'MA-A' && !store.state.busy);
    await select('R1-99');
    await next();
    await step('follow-up');
    await steadyWalk();
    await shot('follow-up-steady');
    await click('#walk-rack');
    await cancel();
    await steadyWalk();
    await returnWalk();
    await step('rack1-check');
    await noWalk();
  }
  async function execute() {
    await click('#approve');
    await cue('#execute');
    await click('#execute');
    await step('advance1');
    await noWalk();
  }
  async function late() {
    await click('#saves-open');
    if (!await at('#checkpoint-agent').isVisible()) await click('#playtest-checkpoints summary');
    await click('#checkpoint-agent');
    await at('#saves-dialog').waitFor({ state: 'hidden' });
    await ready();
    await firstBeech(page, step);
    await click('#mode-cell');
    await square(page, 4);
    await page.waitForFunction(() => store.state.cellDetail?.row === 4 && !store.state.cellLoading);
    await click('#cell-pin');
    await step('pin-beech');
    assert.match(await at('#tutorial-how').innerText(), /second, empty square/);
    await cue('#mode-cell');
    await shot('occupied-pin');
    await pinBeech(page, step);
    await firstWalk('plant-walk');
    await refuseWalk();
    await firstWalk('plant-refused');
    await click('#walk-rack');
    await cancel();
    await firstWalk('plant-cancelled');
    await returnWalk();
    await steadyWalk();
    await shot('plant-retry-steady');
    await page.reload();
    await throughIntroduction(page);
    await click('#start-guided');
    await ready();
    await idle();
    if (await at('[data-tutorial-step-id="pin-beech"]').isVisible()) {
      await click('[data-lens-btn="regeneration"]');
      await click('#zoom-fit');
      await pinBeech(page, step);
    }
    await step('plant-beech');
    await steadyWalk();
    await page.keyboard.press('Escape');
    await noWalk();
    await queueBeech(page, 8);
    await step('review-plant-plan');
    await noWalk();
    await shot('plant-walk-gone');
    await click('#workplan-open');
    await click('#approve');
    await click('#execute:enabled');
    await step('advance-regen');
    await skip();
    await step('inspect-young-trees');
    await next();
    await page.getByRole('button', { name: 'Start Stage 4', exact: true }).click();
    await step('cycle-rhythm');
    await click('#history-open');
    await click('#history-close');
    await step('structure');
    await next();
    await step('independent');
    await queueOak(page, true);
    await queueOak(page);
    for (const id of ['workplan-open', 'approve', 'execute']) {
      await cue('#' + id);
      await click('#' + id);
    }
    await step('cycle-review');
    await skip();
    await step('final-history');
    await click('#history-open');
    await click('#history-close');
    await step('closing');
    await steadyWalk();
    await shot('closing-steady');
    await click('#walk-rack');
    await cancel();
    await steadyWalk();
    await next();
    await step('finish');
    await noWalk();
  }
  try {
    await page.goto(url);
    await throughIntroduction(page);
    await ({ early, late, retry })[route]();
    assert.deepEqual(errors, []);
  } catch (error) {
    await shot('failure');
    console.error(await at('#learn-step').innerText(), errors);
    throw error;
  } finally { await browser.close(); }
}

const runs = { course: ['early', 'late'], retry: ['retry'], all: ['early', 'late', 'retry'] };
for (const route of runs[process.argv[4] || 'all']) await withFreshServer(server => play(server, route));
console.log('PASS tutorial button cues', width);
