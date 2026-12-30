// Four-stage Scenario 1, browser route from the introduction through the Year 8 decision.
// Run after the Release build with the same Playwright setup as drive-reshuffle.mjs:
//   node tests/s1-tutorial-pacing-20261225/drive-pacing.mjs <output dir> <1920|1280> <variant>
// few tests delayed C → Tab in both directions and both half transitions. many adds extra marks.
// old resumes a pre-course save. empty, nearby and panel check manual and preview choices.
// nothing, dropped and later exercise changes to a draft before execution.
// Optional offscreen or transparent hides the live review card as a negative control.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { onScreen } from '../shared/on-screen.mjs';
import { beginFromBriefing, noSidewaysOverflow, passFirstCard, throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const TUTORIAL_KEY = 'ccf.multi.tutorial.v1';
const STAGE_1 = '01-reading-releasing';
const SIZES = { 1920: 1080, 1280: 720 };
// Stage 1's step ids as saved before this change.
const OLD_IDS = ['stand-metrics', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark', 'overhead-scan', 'draft-review',
  'rack2-thinning', 'thinning-execute', 'advance1', 'historyOpen', 'growthResponse'];
const [output, widthArg, variant, fault] = process.argv.slice(2);
const width = Number(widthArg);
const height = SIZES[width];
assert.ok(output && height && ['few', 'many', 'old', 'empty', 'nearby', 'panel', 'nothing', 'dropped', 'later'].includes(variant) && [undefined, 'offscreen', 'transparent'].includes(fault),
  'usage: drive-pacing.mjs <output dir> <1920|1280> <few|many|old|empty|nearby|panel|nothing|dropped|later> [offscreen|transparent]');
await mkdir(output, { recursive: true });

let passed = 0;
const failed = [];
function check(ok, label, detail) {
  if (ok) passed++; else failed.push(label);
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (ok || detail === undefined ? '' : ' :: ' + JSON.stringify(detail).slice(0, 500)));
}

await withFreshServer(async ({ url }) => {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(30000);
  const errors = [];
  const cards = [];
  page.on('response', (r) => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + new URL(r.url()).pathname); });
  page.on('pageerror', (e) => errors.push('page ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text())) errors.push('console ' + m.text()); });
  const click = (selector) => page.locator(selector).click();
  const shot = async (name) => {
    await page.screenshot({ path: join(output, width + '-' + variant + '-' + String(cards.length).padStart(2, '0') + '-' + name + '.png') });
  };
  const until = (fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);
  const helpers = () => page.evaluate(async () => {
    window.store = await import('./multi/store.js');
    window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
  });
  const still = () => page.waitForFunction(() => window.diag && !window.diag()?.camera?.snap?.animating).then(() => page.waitForTimeout(250));
  const stepNow = () => page.evaluate(() => document.querySelector('#learn-step [data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') ?? null);
  const finishInView = () => onScreen(page, '#tutorial-half-done', { inside: '#learn-step', timeout: 3000 });
  async function read(name) {
    const text = await page.evaluate(() => {
      const card = document.querySelector('#learn-step');
      return [document.querySelector('#tutorial-step-prompt')?.innerText, card.innerText].filter(Boolean).join('\n');
    });
    cards.push({ name, text });
    console.log('card', name);
    await shot(name);
    await noSidewaysOverflow(page, width, name);
    assert.ok(await onScreen(page, '#tutorial-step-prompt', { inside: '#tutorial-dock' }), name + ': the card is on screen');
    return text;
  }
  async function step(id, name = id) {
    await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor().catch(async () => assert.fail('expected card ' + id + ', on ' + await stepNow()));
    return read(name);
  }
  const next = () => click('#tutorial-continue');
  const camera = () => page.evaluate(() => {
    const c = window.diag().camera;
    return { azimuth: c.azimuthAngleDeg, polar: c.polarAngleDeg, zoom: c.zoom, target: c.target };
  });
  const overheadOn = () => page.locator('#view25d-overhead').getAttribute('aria-pressed').then((v) => v === 'true');
  const view = () => page.evaluate(() => structuredClone(window.store.state.view));
  async function drag(button, dx, dy) {
    const at = await page.evaluate(() => {
      const box = document.querySelector('#view25d-host canvas').getBoundingClientRect();
      return { x: box.left + box.width * 0.55, y: box.top + box.height * 0.5 };
    });
    await page.mouse.move(at.x, at.y);
    await page.mouse.down({ button });
    await page.mouse.move(at.x + dx / 2, at.y + dy / 2, { steps: 4 });
    await page.mouse.move(at.x + dx, at.y + dy, { steps: 4 });
    await page.mouse.up({ button });
    await page.waitForTimeout(500);
  }
  async function select(label) {
    if (!await page.locator('#quick-id').isVisible()) await click('[data-pane-button="tree"]');
    await page.locator('#quick-id').fill(label);
    await page.locator('#quick-id').press('Enter');
    await page.waitForFunction((want) => !window.store.state.busy && window.store.selectedId() && window.store.treeLabel(window.store.selectedId()) === want, label);
    await still();
  }
  const labelOf = (treeId) => page.evaluate((id) => window.store.treeLabel(id), treeId);
  async function retain(treeId) {
    await select(await labelOf(treeId));
    await click('#crop-button');
    await page.waitForFunction((id) => window.store.state.view.areas.some((a) => a.cropTreeIds.includes(id)) && !window.store.state.busy, treeId);
    await idle();
  }
  async function addRival() {
    const before = (await view()).pending.length;
    await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
    await click('#add-button');
    await page.waitForFunction((n) => window.store.state.view.pending.length > n && !window.store.state.busy, before);
    await idle();
  }
  // Takes one mark or order back with the Tree panel's own button.
  async function unmark(label, button) {
    await select(label);
    const before = (await view()).planStateRevision;
    await click(button);
    await page.waitForFunction((n) => window.store.state.view.planStateRevision > n && !window.store.state.busy, before);
    await idle();
  }
  async function fellOne(label) {
    await select(label);
    const before = (await view()).pending.length;
    await click('#add-reference');
    await page.waitForFunction((n) => window.store.state.view.pending.length > n && !window.store.state.busy, before);
    await idle();
  }
  // A living tree with no mark, in the given rack (0 or 1).
  const plainTree = (rack, crop) => page.evaluate(({ index, wanted }) => {
    const v = window.store.state.view;
    const area = v.areas[index];
    const taken = new Set([...area.cropTreeIds, ...area.habitatTreeIds, ...v.pending.map((o) => o.treeId)]);
    return window.store.treeLabel(area.trees.find((t) => t.isLiving && Boolean(t.isCropCandidate) === wanted && !taken.has(t.treeId)).treeId);
  }, { index: rack, wanted: crop });
  // An unmarked crop candidate in one half of Rack 1 that the page still offers.
  const candidate = (half) => page.evaluate((side) => {
    const s = window.store.state;
    const area = s.view.areas[0];
    const taken = new Set([...area.cropTreeIds, ...area.habitatTreeIds, ...s.view.pending.map((o) => o.treeId)]);
    return area.trees.find((t) => t.isLiving && t.isCropCandidate && !taken.has(t.treeId) && (t.zm < 20 ? 'second' : 'first') === side &&
      area.trees.filter((o) => area.cropTreeIds.includes(o.treeId)).every((o) => Math.hypot(o.xm - t.xm, o.zm - t.zm) > 3))?.treeId ?? null;
  }, half);
  async function markHalf(half, count) {
    for (let i = 0; i < count; i++) {
      const treeId = await candidate(half);
      assert.ok(treeId, 'a crop candidate is left in the ' + half + ' half (' + i + ' marked)');
      await retain(treeId);
      if (i % 2 === 0) await addRival(); // every other Crop Tree is left with no rival to fell
    }
  }
  // Reloads the page with Stage 1 progress rewritten as an older version would have saved it on the given card.
  async function reloadAsOldSave(active) {
    await page.evaluate(({ key, lesson, ids, activeId }) => {
      const progress = JSON.parse(localStorage.getItem(key));
      const entry = progress.lessons[lesson];
      delete entry.course;
      entry.completedStepIds = ids.slice(0, ids.indexOf(activeId));
      entry.activeStepId = activeId;
      entry.completed = false;
      for (const id of ['look-around', 'overhead-view', 'rack2-habitat']) delete entry.baselines[id];
      localStorage.setItem(key, JSON.stringify(progress));
    }, { key: TUTORIAL_KEY, lesson: STAGE_1, ids: OLD_IDS, activeId: active });
    await page.reload();
    await throughIntroduction(page);
  }
  async function resumeAsOldSave(active) {
    await reloadAsOldSave(active);
    return resume();
  }
  async function resume() {
    await click('#start-guided');
    await page.locator('#learn-step [data-tutorial-step-id]').waitFor();
    await page.locator('#view25d-host canvas').waitFor();
    await helpers();
    await idle();
    return stepNow();
  }

  async function markAndStep(backwards) {
    // Hold the real command until Chromium has delivered Tab. A fast local server cannot mask a dropped key.
    const tree = await candidate('first');
    await select(await labelOf(tree));
    await page.locator('#view25d-host').focus();
    const gate = Promise.withResolvers();
    const sent = page.waitForRequest('**/api/multi/crop/mark');
    await page.route('**/api/multi/crop/mark', async route => {
      await gate.promise;
      await route.continue();
    }, { times: 1 });
    try {
      await page.keyboard.press('c');
      await sent;
      await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
      check(await page.evaluate(() => store.state.busy), 'key delivered while the mark is still saving');
    } finally { gate.resolve(); }
    await page.waitForFunction(id => !store.state.busy && store.selectedId() !== id &&
      store.state.candidates?.key === store.rootKey() && store.state.view.areas[0].cropTreeIds.includes(id), tree);
    const landing = await page.evaluate(({ tree, backwards }) => {
      const area = store.state.view.areas[0];
      const position = id => store.treeIn(area.areaId, id).zm;
      const ids = diag().management.candidates.crop.filter(t => t.areaId === area.areaId)
        .map(t => t.treeId).sort((a, b) => position(a) - position(b) || a.localeCompare(b));
      if (backwards) ids.reverse();
      const expected = ids.find(id => backwards ? position(id) < position(tree) : position(id) > position(tree)) ?? ids[0];
      return { expected, selected: store.selectedId(), rack: store.state.areaId, marked: area.cropTreeIds };
    }, { tree, backwards });
    check(landing.expected === landing.selected && landing.rack === 'MA-A' && !landing.marked.includes(landing.selected),
      'C then immediate ' + (backwards ? 'Shift+Tab' : 'Tab') + ' reaches the adjacent unmarked candidate', landing);
    await unmark(await labelOf(tree), '#crop-button');
  }

  async function finishHalf(half, nextId) {
    check(await finishInView() && await page.locator('#tutorial-half-done').isEnabled(), half + ' half can be finished in view');
    if (variant === 'few') {
      if (await page.locator('#pane-plan').isHidden()) await click('#workplan-open');
      await click('#plan-compare-toggle');
      await page.waitForFunction(() => store.state.planCompare?.proposal && Object.values(diag().management.extendPreview).some(list => list.length));
      check(await page.locator('#plan-compare-body').isVisible(), half + ' half comparison is open');
      await shot(half + '-compare');
    }
    await click('#tutorial-half-done');
    await step(nextId);
    if (variant === 'few') {
      check(await page.evaluate(() => !store.state.planCompare && document.querySelector('#plan-compare-body').hidden &&
        !document.querySelector('#plan-compare-body').childElementCount &&
        document.querySelector('#plan-compare-toggle').getAttribute('aria-expanded') === 'false' &&
        Object.values(diag().management.extendPreview).every(list => !list.length) && document.querySelector('#side').dataset.pane === 'plan'),
        half + ' half closes comparison and proposal rings without leaving Work Plan');
    }
  }

  try {
    await page.goto(url);
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    await helpers();

    await passFirstCard(page, { useContinue: false, onCard: async () => {
      await page.locator('#view25d-host canvas').waitFor();
      await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 60000 });
      const opening = await step('look-around');
      check(/Step 1 of 15/.test(opening) && /Overhead/.test(opening), 'the map opens on navigation, Step 1 of 15', opening);
      await still();
      const start = await camera();
      await drag('left', 160, 60);
      const moved = await camera();
      check(JSON.stringify(moved.target) !== JSON.stringify(start.target), 'dragging moves across the stand');
      await page.locator('#view25d-host canvas').hover();
      await page.mouse.wheel(0, -400);
      check(await until(zoom => diag().camera.zoom > zoom, moved.zoom), 'wheel zooms', [moved, await camera()]);
      await drag('right', 220, 0);
      check(Math.abs((await camera()).azimuth - moved.azimuth) > 2, 'right drag turns the view');
      await page.locator('#view25d-host').focus();
      await page.keyboard.press('r');
      await still();
      check(!await overheadOn() && Math.abs((await camera()).azimuth - start.azimuth) < 0.5, 'R restores the opening angle');
      await page.keyboard.press('o');
      await still();
      check(await overheadOn() && await stepNow() === 'crop', 'O opens Overhead and advances the welcome once');
    } });
    await step('crop');
    await select('R1-99');
    await click('#crop-button');
    await step('mark');
    await addRival();
    await step('habitat');
    await select('R1-122');
    await click('#habitat-button');

    for (const [id, label] of [['solo-one', 'R1-15'], ['solo-two', 'R1-4']]) {
      await step(id);
      await select(label);
      await click('#crop-button');
    }
    const guide = await step('marks-above');
    check(/gold rings.*green rings.*amber rings/s.test(guide), 'ring guide follows both independent choices');
    await next();
    await step('competitor-icons');
    await click('#tutorial-continue');
    await step('rack1-framework');
    check((await view()).areas[0].cropTreeIds.length === 3, 'all three Crop Trees remain in the draft');
    if (variant === 'old') check(await resumeAsOldSave('rack1-framework') === 'rack1-framework', 'pre-course first half resumes in place');
    if (variant === 'few') {
      await click('#overlays-toggle');
      if (!await page.evaluate(() => store.state.candidateFilter.crop)) await click('#cand-crop-toggle');
      await click('#overlays-close');
      await page.waitForFunction(() => diag().management.candidates.crop.length > 1);
      await markAndStep(false);
      await markAndStep(true);
    }
    if (variant === 'many') await markHalf('first', 2);
    const manual = ['empty', 'nearby'].includes(variant);
    if (manual) {
      const firstRival = (await view()).pending[0].treeId;
      await unmark(await labelOf(firstRival), '#insp-remove');
      if (variant === 'empty') {
        for (const id of (await view()).areas[0].cropTreeIds) await unmark(await labelOf(id), '#crop-button');
        await unmark('R1-122', '#habitat-button');
      }
    }
    check(await stepNow() === 'rack1-framework', 'marks alone do not finish the first half');
    await finishHalf('first', 'walk-mark');
    if (variant === 'many') await markHalf('second', 5);
    await finishHalf('second', 'rack-overview');
    check((await view()).areas[0].cropTreeIds.length === (variant === 'many' ? 10 : variant === 'empty' ? 0 : 3),
      'both halves retain exactly the chosen Crop Trees');
    await click('[data-pane-button="rack"]');
    check(await page.locator('.rack-comparison').isVisible(), 'Rack tab compares the two racks');
    const habitat = await step('rack2-habitat');
    check(/Show Habitat Candidates/.test(habitat), 'Rack 2 invites a separate Habitat choice');
    await page.locator('#view25d-host').focus();
    await page.keyboard.press('e');
    await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
    await click('#overlays-toggle');
    if (!await page.evaluate(() => store.state.candidateFilter.habitat)) await click('#cand-habitat-toggle');
    await click('#overlays-close');
    await page.waitForFunction(() => diag().management.candidates.habitat.length > 0);
    await select('R2-13');
    await click('#habitat-button');
    const thinning = await step('rack2-thinning');
    check((await view()).areas[1].habitatTreeIds.length === 1, 'one Habitat Tree protected before thinning');
    if (manual) {
      check(/no Rack 1 sample/.test(thinning), 'missing sample calls for a manual review', thinning);
      await fellOne(await plainTree(1, false));
    } else {
      await click('#extend-tab');
      await page.waitForFunction(() => store.state.extendTreatment?.preview && !store.state.extendTreatment.pending);
      if (variant === 'panel') {
        await click('[data-include-rack="MA-B"]');
        check(await page.locator('#extend-accept').isDisabled(), 'no target means no Apply');
        await click('[data-include-rack="MA-B"]');
        await page.waitForFunction(() => store.state.extendTreatment?.preview && !store.state.extendTreatment.pending);
      }
      check(!await page.locator('[data-inspect-proposal]').count(), 'no duplicate Habitat proposal');
      const removals = await page.evaluate(() => store.state.extendTreatment.preview.targets[0].removals.length);
      if (removals && variant !== 'nothing') await click('#extend-accept');
      else {
        if (!removals) check(/Extend suggests no removals/.test(await read('manual')), 'empty proposal explains the manual route');
        await fellOne(await plainTree(1, false));
      }
    }
    if (['dropped', 'later'].includes(variant)) {
      await step('thinning-execute');
      for (const order of (await view()).pending.filter(o => o.areaId === 'MA-B')) await unmark(await labelOf(order.treeId), '#insp-remove');
      await step('rack2-thinning');
      check(!(await view()).pending.some(o => o.areaId === 'MA-B'), 'removing the last Rack 2 order reopens planning');
      if (variant === 'later') {
        await page.reload();
        await throughIntroduction(page);
        check(await resume() === 'rack2-thinning', 'the unfinished plan survives reload');
      }
      await fellOne(await plainTree(1, false));
    }
    await step('thinning-execute');
    await click('#workplan-open');
    await page.locator('#approve').waitFor();
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');

    await step('advance1');
    async function skipTo(year) {
      await click('#advance-more');
      await click('#skip-review');
      await click('#skip-confirm');
      await page.waitForFunction(y => store.state.view.source.ecologicalYear === y && !store.state.busy, year);
      check((await view()).source.ecologicalYear === year, 'review at Year ' + year);
    }
    await skipTo(4);
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    if (fault) await page.addStyleTag({ content: '#tutorial-step-prompt { ' + (fault === 'offscreen' ? 'transform:translateX(-300vw)' : 'opacity:0') + ' !important }' });
    check(/Then vs. Now/.test(await step('review')), 'Stage 2 opens on the tree comparison');
    await page.locator('#view25d-host').focus();
    if (await page.evaluate(() => store.state.areaId !== 'MA-A')) await page.keyboard.press('q');
    await page.waitForFunction(() => store.state.areaId === 'MA-A' && !store.state.busy);
    if ((await view()).areas[0].cropTreeIds.length) await select('R1-99');
    assert.equal(await stepNow(), 'review');
    await next();
    await step('follow-up');
    await next();
    check(/Check Rack 1/.test(await step('rack1-check')), 'the follow-up leads to the Rack 1 check');
    await next();
    check(/no new Rack 1 sample/.test(await step('wave2')), 'no new work means no sample to extend');
    await next();
    await step('stand-scan');
    await page.locator('#view25d-host').focus();
    await page.keyboard.press('Shift+r');
    await step('execute');
    await click('#tutorial-no-work');
    await step('advance2');
    await skipTo(8);
    await page.getByRole('button', { name: 'Start Stage 3', exact: true }).click();
    await step('gap');
    check(await page.locator('#history-drawer').isHidden(), 'Stage 3 opens on gaps with History closed');
    check(errors.length === 0, 'zero console, page and HTTP errors', errors);
  } catch (error) {
    failed.push('aborted: ' + error.message.split('\n')[0]);
    console.error('ABORTED', error.stack.split('\n').slice(0, 8).join('\n').replaceAll(process.env.HOME, '~'), errors);
    await shot('failure').catch(() => {});
  } finally {
    await browser.close();
    await writeFile(join(output, width + '-' + variant + '-cards.txt'), cards.map((card) => '=== ' + card.name + '\n' + card.text).join('\n\n') + '\n');
  }
});
console.log('s1-tutorial-pacing ' + width + 'x' + height + ' ' + variant + ': ' + passed + ' passed, ' + failed.length + ' failed');
if (failed.length) { for (const label of failed) console.log('  failed: ' + label); process.exitCode = 1; }
