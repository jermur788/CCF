// Sub-Job 2B, Scenario 1 tutorial and pacing (2026-12-25): the guided flow in a real headless Chromium, from the opening to the
// first History prompt at Year 8. Run from the lab after the Release UI build:
//   PLAYWRIGHT_MODULE=<playwright or playwright-core package> node tests/s1-tutorial-pacing-20261225/drive-pacing.mjs \
//     <output dir> <1920|1280> <few|many|old|empty|nearby|panel|nothing|dropped|later> [offscreen|transparent]
//   few   ends the first half of Rack 1 with one Crop Tree and the second half with none, picks its own Rack 2 Habitat Tree,
//         and reloads as older saves on Rack 1 and on the removed History card
//   old   reloads as an older save on the old first card, and on the old combined Extend and Habitat Tree card, which still
//         asks for its R2-13 inspection; ends once that treatment is applied
//   empty   leaves Rack 1 with no marks at all, so Extend Treatment has nothing to copy: follows the card's manual route in
//           Rack 2 without opening Extend, then starts Stage 2 with no Crop Tree
//   nearby  the Extend card as the woodland changes under it: no sample, a sample, a plan approved too early, a sample already
//           felled, Rack 2 Crop Trees marked by hand; then finishes Rack 2 by hand
//   many  keeps five Crop Trees in each half, some with no rival to fell, and protects the suggested R2-13
//   panel    the Extend panel with another source rack, and with Rack 2 left out. The other rack has no felling: the panel says
//            so itself (Sub-Job 2C), so no request is refused and no error is expected
//   nothing  Extend offers felling and then nothing, also with its panel closed, after approving, a reload and felling Rack 1
//   dropped  takes the last Rack 2 tree out of the Work Plan: empty, with only Rack 1 left, approved, reloaded, as an older save
//   later    the same, but fells Rack 1 alone and lets a year go by; then thins Rack 2 and reads the first review at Year 5
// offscreen moves the Review Snapshot right off the screen, and transparent fades it to nothing, with one style rule. The run must
// then FAIL. Every other run that reaches the review also spoils the Snapshot for a moment in each way on-screen.mjs lists, as
// negative controls. The empty run, the shortest, also looks at the real one ten times in a row with the tutorial's gold frame
// and ten times without it, on opening and on reopening.
// Every card shown is written to <output dir>/<width>-<variant>-cards.txt with a screenshot, so a person can read them.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { INVISIBLE, onScreen, snapshotOnScreen, UNREADABLE_HEADING, UNREADABLE_LINE, withRule } from '../shared/on-screen.mjs';
import { beginFromBriefing, checkMarksAndContinue, noSidewaysOverflow, passMapWelcome, throughIntroduction } from '../shared/opening-flow.mjs';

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
  if (fault) {
    await page.route(/\/multi\.css(\?|$)/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + '\n#pane-history { ' + INVISIBLE[fault === 'offscreen' ? 'off the screen' : 'filter: opacity(0)'] + ' }\n' });
    });
  }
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
  // The control the tutorial points at now: its own spotlight, or the page's gold next-action cue.
  const cue = () => page.evaluate(() => [...document.querySelectorAll('.tutorial-spotlight, [data-next-action]')].map((node) => node.id || node.getAttribute('data-pane-button') || node.tagName));
  // The cue is on that control, and the control is where the player can see it.
  const cued = (id, inside = null, line = null) => onScreen(page, '#' + id + ':is(.tutorial-spotlight, [data-next-action])', { inside, line });
  const finishInView = () => onScreen(page, '#tutorial-half-done', { inside: '#learn-step', timeout: 3000 });
  async function read(name) {
    const text = await page.evaluate(() => {
      const card = document.querySelector('#learn-step');
      return [document.querySelector('#tutorial-step-prompt')?.innerText, card.innerText].filter(Boolean).join('\n');
    });
    cards.push({ name, text });
    await page.waitForTimeout(150);
    await shot(name);
    await noSidewaysOverflow(page, width, name);
    assert.ok(await onScreen(page, '#tutorial-dock h3, #tutorial-dock .tutorial-progress, #tutorial-dock .tutorial-step-note', { inside: '#tutorial-dock' }), name + ': the card is on screen');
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

  const headline = (want) => page.waitForFunction((title) => document.querySelector('#tutorial-step-prompt')?.innerText === title, want, { timeout: 15000 })
    .catch(async () => assert.fail('expected headline "' + want + '", on "' + await page.locator('#tutorial-step-prompt').innerText() + '"'));
  const reloadPage = async () => {
    await page.reload();
    await throughIntroduction(page);
    return resume();
  };
  const openExtend = async () => {
    if (await page.locator('#side').getAttribute('data-pane') !== 'extend') await click('#extend-tab');
    await page.waitForFunction(() => ['ready', 'refused'].includes(document.querySelector('#extend-treatment').dataset.extendState), null, { timeout: 15000 });
    await idle();
  };
  const applyOn = () => page.locator('#extend-accept').isEnabled();
  const noExtendCue = async () => !(await cue()).some((id) => /extend/.test(id));
  const HAND = 'Thin Rack 2 by Hand';
  const EXTEND = 'Carry Across to Rack 2';

  // The Extend panel itself decides whether Apply can finish the card. Every reason the player can meet, with the card beside it.
  async function sampleInRack1() {
    await retain((await view()).areas[0].trees.find((t) => t.isLiving && t.isCropCandidate && t.treeId.endsWith('0099')).treeId);
    await addRival();
    await headline(EXTEND);
    await openExtend();
    check(await applyOn(), 'with a sample in Rack 1, Extend offers felling and Apply works');
    check(await cued('extend-accept', '#side'), 'and the page points at Apply', await cue());
    return labelOf((await view()).pending[0].treeId);
  }
  async function panelChoices() {
    await sampleInRack1();
    // Another source rack, and Rack 2 left out: Apply is locked, and the card says how to get it back.
    const [rack1, rack2] = (await view()).areas.map((a) => a.areaId);
    await page.locator('#extend-source').selectOption(rack2);
    await page.waitForFunction(() => /set\s+Source sample to Rack 1/.test(document.querySelector('#learn-step').innerText));
    await openExtend();
    check(!await applyOn() && !/Apply\s+Marks/.test(await read('other-source')), 'with Rack 2 as the source, Apply is locked and the card asks for Rack 1');
    await page.locator('#extend-source').selectOption(rack1);
    await page.locator('#extend-accept:enabled').waitFor();
    check(/Apply\s+Marks & Stage Removals/.test(await read('source-back')), 'choosing Rack 1 again brings the Extend card back');
    await click('[data-include-rack="' + rack2 + '"]');
    await page.waitForFunction(() => /Tick the box beside Rack 2/.test(document.querySelector('#learn-step').innerText));
    check(!await applyOn() && !/Apply\s+Marks/.test(await read('rack2-left-out')), 'with Rack 2 left out, Apply is locked and the card says to tick it');
    await click('[data-include-rack="' + rack2 + '"]');
    await page.locator('#extend-accept:enabled').waitFor();
    check(/Apply\s+Marks & Stage Removals/.test(await read('rack2-ticked')), 'ticking it brings the Extend card back');
    check(errors.length === 0, 'a source rack with no felling is explained on the panel, with no refused request and no error', errors);
  }
  async function nothingOffered() {
    const byHand = async (name) => {
      await idle();
      await headline(HAND);
      const text = await read(name);
      check(/Rack 2 needs at least one tree chosen to fell[\s\S]*Extend\s+Treatment\s+has no trees to fell to suggest for Rack 2 right now\./.test(text) && !/Open\s+Extend|Apply\s+Marks/.test(text),
        name + ': the card is the manual route and says why', text);
      check(await noExtendCue(), name + ': nothing points at Extend', await cue());
    };
    const rival = await sampleInRack1();
    // The review's case: the same sample again, and Rack 2's one suggested Crop Tree already kept by hand.
    await unmark(rival, '#insp-remove');
    await headline(HAND);
    await fellOne(rival);
    await headline(EXTEND);
    await select('R2-1');
    await click('#crop-button');
    await idle();
    await openExtend();
    check(/0 Crop[\s\S]*0 Habitat[\s\S]*0 Removals/.test(await page.locator('#extend-totals').innerText()) && !await applyOn(), 'now Extend offers nothing and Apply is locked',
      await page.locator('#extend-totals').innerText());
    await byHand('nothing-offered');
    // The panel forgets its reading when it closes. The card must not go back to it.
    await click('#tutorial-show-how');
    await page.waitForTimeout(800);
    check(await page.locator('#side').getAttribute('data-pane') === 'tree', 'Show me how opens the Tree tab');
    await byHand('nothing-panel-closed');
    // Approved, back to a draft, reloaded: the same answer each time Extend is asked.
    await click('#workplan-open');
    await click('#approve');
    await headline('Add Rack 2 to Your Plan');
    await click('#edit-approved');
    await byHand('nothing-after-edit-plan');
    await reloadPage();
    await openExtend();
    await byHand('nothing-after-reload');
    // Taking the Rack 2 mark back gives Extend something again.
    await unmark('R2-1', '#crop-button');
    await headline(EXTEND);
    await openExtend();
    check(await applyOn(), 'without that mark, Extend offers felling again and the card says so');
    await select('R2-1');
    await click('#crop-button');
    await idle();
    await openExtend();
    await byHand('nothing-again');
    // The sample felled this year.
    await click('#workplan-open');
    await click('#approve');
    await click('#execute');
    await page.waitForFunction(() => window.store.state.view.pending.length === 0 && !window.store.state.view.approved && !window.store.state.busy);
    await openExtend();
    await byHand('nothing-after-felling');
    await fellOne(await plainTree(1, false));
  }

  // The last Rack 2 tree taken out of the plan again, on the Review, Approve & Execute card.
  async function droppedStates() {
    const NORMAL = 'Review, Approve & Execute';
    const RECOVER = 'Rack 2 Needs a Tree to Fell';
    const removeFirst = async (rack) => {
      await click('#workplan-open');
      if (!await page.locator('.work-plan-orders-collapse').evaluate((d) => d.open)) await click('.work-plan-orders-collapse > summary');
      const before = (await view()).planStateRevision;
      await page.locator('#pane-plan [data-remove][data-area="' + rack + '"]').first().click();
      await page.waitForFunction((n) => window.store.state.view.planStateRevision > n && !window.store.state.busy, before);
      await idle();
    };
    const recovery = async (name) => {
      await headline(RECOVER);
      const text = await read(name);
      check(/no trees to fell in Rack 2 now[\s\S]*Press\s+E[\s\S]*Fell this tree/.test(text) && !/choose\s+Approve/.test(text), name + ': the card says how to put a tree back', text);
      check((await cue()).every((id) => !['approve', 'execute', 'workplan-open', 'plan'].includes(id)), name + ': nothing points at Approve or Execute', await cue());
    };
    const rack1Alone = async () => {
      await fellOne(await plainTree(0, false));
      // Rack 1 carried out alone, then a year goes by: Rack 2 is still asked for, and one tree there finishes the step.
      await click('#workplan-open');
      await click('#approve');
      await click('#execute');
      await page.waitForFunction(() => !window.store.state.view.approved && window.store.state.view.pending.length === 0 && !window.store.state.busy);
      await recovery('dropped-rack1-felled');
      await click('#advance');
      await page.waitForFunction(() => window.store.state.view.source.ecologicalYear === 1 && !window.store.state.busy);
      await idle();
      await recovery('dropped-year1');
      await fellOne(await plainTree(1, false));
      await headline(NORMAL);
    };
    const rack2 = (await view()).areas[1].areaId;
    await fellOne(await plainTree(1, false));
    await headline(NORMAL);
    await removeFirst(rack2);
    if (variant === 'later') return rack1Alone();
    check(await page.locator('#approve').isHidden() && await page.locator('#execute').isHidden(), 'with an empty plan the page hides Approve and Execute');
    await recovery('dropped-empty');
    check((await cue()).join() === 'tree', 'the card points at the Tree tab', await cue());
    await click('#tutorial-show-how');
    check(await page.locator('#side').getAttribute('data-pane') === 'tree', 'and Show me how opens it');
    const again = await plainTree(1, false);
    await fellOne(again);
    await headline(NORMAL);
    check(/choose\s+Approve/.test(await read('dropped-put-back')), 'a Rack 2 tree brings the normal card back at once');
    await click('#workplan-open');
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    await headline(NORMAL);
    check(await cued('execute', '#side'), 'approved with a Rack 2 tree, the normal card points at Execute', await cue());
    await click('#edit-approved');
    await idle();
    await headline(NORMAL);
    await fellOne(await plainTree(0, false));
    await removeFirst(rack2);
    check(await page.locator('#approve').isVisible(), 'with only Rack 1 left in the plan, the page still offers Approve');
    await recovery('dropped-rack1-only');
    await reloadPage();
    await recovery('dropped-reloaded');
    check(await resumeAsOldSave('thinning-execute') === 'thinning-execute', 'an older save opens on the same step');
    await recovery('dropped-old-save');
    await click('#workplan-open');
    await click('#approve');
    await headline('Add Rack 2 to Your Plan');
    check(/choose\s+Edit plan/.test(await read('dropped-approved')) && await cued('edit-approved', '#side'), 'approved with only Rack 1, the card leads to Edit plan', await cue());
    await reloadPage();
    await headline('Add Rack 2 to Your Plan');
    await click('#tutorial-show-how');
    check(await cued('edit-approved', '#side'), 'after a reload too', await cue());
    await click('#edit-approved');
    await recovery('dropped-draft-again');
  }

  // The Extend card while the woodland changes under it. Extend is only opened when the card says it can help, so no refused
  // preview belongs here.
  async function nearbyStates() {
    const extendCard = (text) => /Open\s+Extend[\s\S]*Apply Marks & Stage Removals/.test(text) && !/Rack 1 has no felling/.test(text);
    const applyReady = async () => {
      if (await page.locator('#side').getAttribute('data-pane') !== 'extend') await click('#extend-tab');
      return page.locator('#extend-accept:enabled').waitFor({ timeout: 15000 }).then(() => true, () => false);
    };
    // A tree to fell in Rack 1 is a sample: the card changes at once, and back again when it is taken away.
    const sample = await plainTree(0, false);
    await fellOne(sample);
    await headline('Carry Across to Rack 2');
    check(extendCard(await read('sample-added')), 'choosing a tree to fell in Rack 1 turns the card back to Extend');
    check(await cued('extend-tab'), 'and it points at Extend', await cue());
    check(await applyReady(), 'where Apply works');
    await unmark(sample, '#insp-remove');
    await headline('Thin Rack 2 by Hand');
    check(/Rack 2 needs at least one tree chosen to fell/.test(await read('sample-removed')), 'taking it away brings the manual route back');
    check(!(await cue()).some((id) => /extend/.test(id)), 'and nothing points at Extend', await cue());
    // Crop Trees marked by hand in Rack 2, with a sample: Extend can still help.
    await fellOne(sample);
    await select(await plainTree(1, true));
    await click('#crop-button');
    await idle();
    check(await stepNow() === 'rack2-thinning' && extendCard(await read('rack2-crop-by-hand')), 'a Rack 2 Crop Tree marked by hand leaves the Extend card');
    check(await applyReady(), 'and Apply works');
    // The plan approved before Rack 2 has anything to fell: nothing can be added until it is a draft again.
    await click('#workplan-open');
    await click('#approve');
    await headline('Add Rack 2 to Your Plan');
    check(/choose Edit plan/.test(await read('plan-approved')), 'an approved plan with nothing to fell in Rack 2 gets its own card');
    check(await cued('edit-approved', '#side'), 'which points at Edit plan', await cue());
    await click('[data-pane-button="tree"]');
    await click('#tutorial-show-how');
    check(await cued('edit-approved', '#side'), 'Show me how leads there too', await cue());
    await click('#edit-approved');
    await headline('Carry Across to Rack 2');
    check((await view()).approved === null && await applyReady(), 'Edit plan makes it a draft again, and Apply works');
    // The sample already felled this year: Extend still copies it.
    await click('#workplan-open');
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');
    await headline('Carry Across to Rack 2');
    check(extendCard(await read('sample-felled')) && await applyReady(), 'a sample felled this year keeps the Extend card, and Apply works');
    // A year later it is no longer this year's felling, so the manual route is back.
    await click('#advance');
    await page.waitForFunction(() => window.store.state.view.source.ecologicalYear === 1 && !window.store.state.busy);
    await headline('Thin Rack 2 by Hand');
    check(/Rack 1 has no felling this year/.test(await read('sample-too-old')), 'a sample from an earlier year brings the manual route back');
  }

  try {
    await page.goto(url);
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    await helpers();

    // ---- 1. moving around, then Overhead ---------------------------------------------------------------------------------
    await passMapWelcome(page, {
      onWelcome: () => read('welcome'),
      onCard: async (id) => {
        await page.locator('#view25d-host canvas').waitFor();
        await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 60000 });
        const text = await step(id);
        await still();
        if (id === 'look-around') {
          check(/Step 1 of 17/.test(text), 'the first card is Step 1 of 17');
          check(!await overheadOn(), 'the map opens at an angle, as the card says');
          const start = await camera();
          await drag('left', 160, 60);
          const moved = await camera();
          check(JSON.stringify(moved.target) !== JSON.stringify(start.target), 'dragging with the left button moves across the stand', [start, moved]);
          await page.mouse.wheel(0, -400);
          await page.waitForTimeout(500);
          const zoomed = await camera();
          check(zoomed.zoom > moved.zoom, 'the mouse wheel zooms', [moved, zoomed]);
          await drag('right', 220, 0);
          const turned = await camera();
          check(Math.abs(turned.azimuth - zoomed.azimuth) > 2, 'dragging with the right button turns the view', [zoomed, turned]);
          check(await page.evaluate(() => !window.store.selectedId()), 'moving around selects no tree');
          await page.locator('#view25d-host').focus();
          await page.keyboard.press('r');
          await page.waitForTimeout(700);
          const reset = await camera();
          check(Math.abs(reset.azimuth - start.azimuth) < 0.5 && Math.abs(reset.zoom - start.zoom) < 0.02, 'R comes back to the opening angled view', [start, reset]);
          check(await stepNow() === 'look-around', 'trying the controls leaves the card open');
        } else {
          check(await cued('view25d-overhead'), 'the card points at the Overhead button', await cue());
          const angled = await camera();
          await click('#view25d-overhead');
          await still();
          const down = await camera();
          check(await overheadOn() && down.polar < angled.polar / 4, 'Overhead looks straight down', [angled, down]);
          check(await cued('tutorial-continue'), 'then the card points at Continue', await cue());
          await shot('overhead-view-on');
          await page.locator('#view25d-host').focus();
          await page.keyboard.press('r');
          await until(() => document.querySelector('#view25d-overhead').getAttribute('aria-pressed') === 'false');
          await still();
          check(!await overheadOn() && Math.abs((await camera()).polar - angled.polar) < 0.5, 'R goes back to the angled view, as the card says');
          await page.keyboard.press('t');
          await still();
          check(await overheadOn(), 'T opens Overhead');
        }
      },
    });

    // ---- the first tree, its rival and the Habitat Tree --------------------------------------------------------------------
    await step('stand-metrics');
    if (variant === 'old') {
      // Nothing was done yet, so the page has always treated this save as a new start: the briefing and the welcome come again.
      await reloadAsOldSave('stand-metrics');
      check(/Start Scenario 1/.test(await page.locator('#start-guided').innerText()), 'an older save that had only opened the old first card still offers Start Scenario 1');
      await click('#start-guided');
      await beginFromBriefing(page);
      await helpers();
      const seen = [];
      await passMapWelcome(page, { onCard: (id) => { seen.push(id); } });
      check(seen.join() === 'look-around,overhead-view', 'and gets the two new first cards', seen);
    }
    await checkMarksAndContinue(page);
    await step('crop');
    await select('R1-99');
    await click('#crop-button');
    await step('mark');
    await addRival();
    await step('habitat');
    await select('R1-122');
    await click('#habitat-button');

    // ---- 2. no number of Crop Trees ----------------------------------------------------------------------------------------
    let text = await step('rack1-framework');
    check(!/at least|of 4\b|four/i.test(text) && /In this half: 1 Crop Tree, 1 with a rival to fell\./.test(text), 'the first half shows a plain count', text);
    check(await page.locator('#tutorial-half-done').isEnabled() && await finishInView(), 'the finish button works from the start, in view');
    const rack1Bare = ['empty', 'nearby', 'panel', 'nothing', 'dropped', 'later'].includes(variant);
    const firstRival = (await view()).pending[0].treeId;
    if (variant === 'few') {
      check(await resumeAsOldSave('rack1-framework') === 'rack1-framework', 'an older save on Rack 1 opens on Rack 1, not on the new first cards');
      await read('old-save-on-rack1');
    } else if (rack1Bare) {
      await unmark('R1-99', '#crop-button');
      await unmark('R1-122', '#habitat-button');
      await page.locator('#tutorial-find-habitat').waitFor();
      text = await step('rack1-framework', 'rack1-framework-unmarked');
      check(/You have no Crop Trees in this half yet\. Your Habitat Tree is no longer protected\./.test(text), 'the card says both marks are gone', text);
      check(await finishInView(), 'the finish button is still in view, without scrolling the card');
      await unmark(await labelOf(firstRival), '#insp-remove');
      const bare = (await view()).areas[0];
      check(bare.cropTreeIds.length + bare.habitatTreeIds.length + (await view()).pending.length === 0, 'Rack 1 has no mark and nothing to fell');
    } else {
      await markHalf('first', 4);
      text = await step('rack1-framework', 'rack1-framework-five');
      check(/In this half: 5 Crop Trees, 3 with a rival to fell\. 2 Crop Trees have no rival to fell\. You can pick one or two for each\./.test(text), 'five Crop Trees are counted, two with no rival', text);
      await page.waitForTimeout(800);
      check(await stepNow() === 'rack1-framework', 'five Crop Trees do not end the half by themselves');
    }
    await click('#tutorial-half-done');
    text = await step('walk-mark');
    check(/You have no Crop Trees in this half yet\./.test(text) && /You can finish with none\./.test(text), 'the second half starts empty and may stay empty', text);
    check(await finishInView(), 'and its finish button is in view');
    if (variant === 'many') {
      await markHalf('second', 5);
      text = await step('walk-mark', 'walk-mark-five');
      check(/In this half: 5 Crop Trees, 3 with a rival to fell\./.test(text), 'five more Crop Trees are counted in the second half', text);
    }
    await click('#tutorial-half-done');
    await step('overhead-scan');
    check((await view()).areas[0].cropTreeIds.length === ({ few: 1, old: 5, many: 10 }[variant] ?? 0), 'Rack 1 has exactly the Crop Trees the player chose');
    await next();
    await step('draft-review');
    await click('#workplan-open');
    await page.locator('#pane-plan').waitFor();
    await next();

    // ---- 3. Habitat Tree, then Extend Treatment ------------------------------------------------------------------------------
    text = await step('rack2-habitat');
    check(!/Extend/.test(text), 'the Habitat card does not mention Extend');
    check(/Show Habitat Candidates/.test(text) && !await page.locator('#tutorial-find-example').count(), 'choose any Habitat Tree from Overlays');
    await page.keyboard.press('e');
    await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
    if (!await page.evaluate(() => store.state.candidateFilter.habitat)) {
      check(await cued('overlays-toggle', null, 'svg path'), 'the card points at Overlays', await cue());
      await click('#overlays-toggle');
      check(await cued('cand-habitat-toggle'), 'then at Show Habitat Candidates', await cue());
      await click('#cand-habitat-toggle');
      await click('#overlays-close');
    }
    await page.waitForFunction(() => diag().management.candidates.habitat.length === 3);
    await select('R2-13');
    check(await until(() => window.store.treeLabel(window.store.selectedId()) === 'R2-13'), 'R2-13 is still a choice');
    await still();
    check(await onScreen(page, '#pane-tree *', { inside: '#side', text: 'forked stem' }), 'the Tree tab shows R2-13 as a forked stem');
    check(await cued('habitat-button', '#side'), 'then the card points at the Habitat button', await cue());
    await read('rack2-habitat-tree-shown');
    if (variant === 'old') {
      check(await resumeAsOldSave('rack2-thinning') === 'rack2-thinning', 'an older save on the combined card opens on Extend, not back on the Habitat card');
      await click('#extend-tab');
      await page.locator('[data-inspect-proposal]').waitFor();
      check(await page.locator('#extend-accept').isDisabled(), 'the panel asks for the R2-13 inspection first');
      await page.waitForFunction(() => /choose Inspect R2-13/.test(document.querySelector('#learn-step').innerText));
      text = await read('old-save-on-extend');
      check(/Look at that tree before you apply anything\.[\s\S]*choose Inspect R2-13\.[\s\S]*After that you can choose Apply\s+Marks/.test(text) && !/by Hand/.test(text),
        'and the card itself says to inspect it before applying', text);
      check(await onScreen(page, '[data-inspect-proposal][data-next-action]', { inside: '#side' }), 'the page points at Inspect R2-13', await cue());
      await click('[data-inspect-proposal]');
      await page.locator('#extend-accept:enabled').waitFor();
      check(await until(() => /When you’re happy, choose Apply/.test(document.querySelector('#learn-step').innerText)), 'once inspected, the card says to apply');
      check(await cued('extend-accept', '#side'), 'and the page points at Apply', await cue());
      await read('old-save-inspected');
      await click('#extend-accept');
      await step('thinning-execute');
      check((await view()).areas[1].habitatTreeIds.length === 1, 'applying marks the Rack 2 Habitat Tree');
      check(errors.length === 0, 'zero console, page and HTTP errors', errors);
      return;
    }
    if (variant === 'few') {
      const other = await page.evaluate(() => {
        const s = window.store.state;
        return window.store.treeLabel(s.view.areas[1].trees.find((t) => t.isLiving && !t.isCropCandidate && window.store.treeLabel(t.treeId) !== 'R2-13').treeId);
      });
      await select(other);
    }
    await click('#habitat-button');
    text = await step('rack2-thinning');
    if (rack1Bare) {
      check(/Thin Rack 2 by Hand\s+Rack 2 needs at least one tree chosen to fell\.[\s\S]*Retain as Crop Tree[\s\S]*Fell this tree\.[\s\S]*Extend\s+Treatment/.test(text),
        'with nothing to copy, the card leads with the manual route and what Rack 2 needs, before it names Extend', text);
      check(!/Open\s+Extend|Apply Marks/.test(text), 'it does not send the player to Extend or to Apply');
      check(!(await cue()).some((id) => /extend/.test(id)), 'nothing points at Extend', await cue());
      await click('#tutorial-show-how');
      await page.waitForTimeout(800);
      check(await page.locator('#side').getAttribute('data-pane') === 'tree' && await onScreen(page, '#pane-tree h2, #pane-tree h3', { inside: '#side' }), 'Show me how opens the Tree tab, not Extend');
      check(!(await cue()).some((id) => /extend/.test(id)), 'and still nothing points at Extend', await cue());
      await read('rack2-by-hand-how');
      if (variant === 'nearby') await nearbyStates();
      if (variant === 'nothing') await nothingOffered();
      if (variant === 'panel') {
        await panelChoices();
        return;
      }
      if (variant === 'dropped' || variant === 'later') await droppedStates();
    }
    if (variant === 'nothing' || variant === 'dropped') {
      if (variant === 'nothing') await step('thinning-execute');
      check(errors.length === 0, 'zero console, page and HTTP errors', errors);
      return;
    }
    if (variant === 'later') {
      // Already on the Work Plan card, with one Rack 2 tree chosen at Year 1.
    } else if (variant === 'empty') {
      // The one-tree route on the card, with no Crop Tree anywhere.
      await page.locator('#view25d-host').focus();
      if (await page.evaluate(() => window.store.rackIndex(window.store.state.areaId)) !== 1) await page.keyboard.press('e');
      await fellOne(await plainTree(1, false));
    } else if (variant === 'nearby') {
      // The Crop Tree route on the card. Keeping one alone is not enough; its rival is.
      const keep = await plainTree(1, true);
      await select(keep);
      check(await cued('crop-button', '#side'), 'with a Rack 2 tree selected the card points at Retain as Crop Tree', await cue());
      await click('#crop-button');
      await idle();
      check(await cued('competition-content'), 'then at its rivals', await cue());
      check(await stepNow() === 'rack2-thinning', 'a Crop Tree alone does not finish the card');
      await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
      check(await cued('add-button'), 'then at Add to Fell plan', await cue());
      await click('#add-button');
      await step('thinning-execute');
      check(errors.length === 0, 'zero console, page and HTTP errors', errors);
      return;
    } else {
      await click('#extend-tab');
      await page.locator('#extend-accept').waitFor();
      check(await page.locator('#extend-accept:enabled').waitFor({ timeout: 15000 }).then(() => true, () => false), 'Extend can be applied straight away, with no inspection first');
      check(await page.locator('[data-inspect-proposal]').count() === 0, 'Extend proposes no second Habitat Tree');
      await read('rack2-thinning-panel');
      await click('#extend-accept');
    }
    await step('thinning-execute');
    await click('#workplan-open');
    await page.locator('#approve').waitFor();
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');

    // ---- 4. the first review is the Snapshot only ----------------------------------------------------------------------------
    await step('rack2-walk');
    await next();
    await step('advance1');
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    const reviewYear = variant === 'later' ? 5 : 4;
    await page.waitForFunction((year) => window.store.state.view.source.ecologicalYear === year && !window.store.state.busy, reviewYear);
    const firstReview = async (label) => {
      const card = await step('growthResponse', label);
      check(/Read your first Review Snapshot\./.test(card) && !/History|Then vs/.test(card), label + ': the card names the Snapshot and not History');
      check(!/Year \d|Four years/.test(card.replace(/Year 0/g, '')), label + ': the card does not name a year that may be wrong', card);
      check(await snapshotOnScreen(page), label + ': the Review Snapshot is on screen, heading and Recovery line');
      check(await page.locator('#history-drawer').isHidden(), label + ': the History drawer is closed');
      check(!(await cue()).includes('history-open'), label + ': nothing points at History', await cue());
    };
    // The checks themselves, with the tutorial's real gold frame round the heading: they must refuse a Snapshot the player cannot
    // read, and accept the real one at the first look, every time.
    const headingCued = (timeout) => onScreen(page, '#year-heading.tutorial-spotlight', { inside: '#side', timeout });
    const framed = () => page.evaluate(() => getComputedStyle(document.querySelector('#year-heading')).outlineStyle === 'solid');
    const tenLooks = async () => {
      let good = 0;
      for (let i = 0; i < 10; i++) if (await snapshotOnScreen(page, 0)) good++;
      return good;
    };
    const steady = async (when) => {
      check(await framed(), when + ', positive control: the gold frame is round the heading');
      let good = await tenLooks();
      check(good === 10, when + ', positive control: the real Snapshot counts in 10 looks of 10 with the gold frame', good);
      good = await withRule(page, '#year-heading { outline: none !important; box-shadow: none !important }', async () => (await framed() ? -1 : tenLooks()));
      check(good === 10, when + ', positive control: and in 10 of 10 without the frame', good);
    };
    const faults = async () => {
      for (const [name, rule] of Object.entries({ ...UNREADABLE_HEADING, ...UNREADABLE_LINE })) {
        const seen = await withRule(page, rule, async () => ({ framed: await framed(), snapshot: await snapshotOnScreen(page, 300), heading: await headingCued(300) }));
        // A fault in the chart line leaves the heading as good as it was.
        check(seen.framed && !seen.snapshot && seen.heading === (name in UNREADABLE_LINE), 'negative control, ' + name + ': does not count as on screen', seen);
        check(await snapshotOnScreen(page, 0), 'and without that fault it counts again at the first look');
      }
    };
    await firstReview('growthResponse');
    if (variant === 'empty' && !fault) await steady('on opening');
    if (!fault) await faults();
    check(await cued('year-heading', '#side'), 'the card points at the Snapshot, in view', await cue());
    // Close the Snapshot, then use the way back that the card names.
    await click('[data-pane-button="tree"]');
    check(await cued('tutorial-show-how'), 'with the Snapshot closed the card points at Show me how', await cue());
    await click('#tutorial-show-how');
    check(await snapshotOnScreen(page) && await cued('year-heading', '#side'), 'Show me how brings the Snapshot back on screen', await cue());
    if (variant === 'empty' && !fault) await steady('on reopening');
    if (variant === 'few') {
      check(await resumeAsOldSave('historyOpen') === 'growthResponse', 'an older save on the removed History card opens on the Snapshot card');
      const entry = await page.evaluate(({ key, lesson }) => JSON.parse(localStorage.getItem(key)).lessons[lesson], { key: TUTORIAL_KEY, lesson: STAGE_1 });
      check(['advance1', 'rack2-thinning', 'crop'].every((id) => entry.completedStepIds.includes(id)) && !entry.completed, 'and keeps everything it had recorded', entry.completedStepIds);
      await read('old-save-on-history');
      // A reload opens the inspector on another tab, so the card points at the way back, and that way works.
      check(await cued('tutorial-show-how'), 'the resumed card points at Show me how', await cue());
      await click('#tutorial-show-how');
      check(await snapshotOnScreen(page) && await cued('year-heading', '#side'), 'which brings the Snapshot on screen', await cue());
    }
    await next();
    await page.locator('[data-tutorial-state="complete"]').waitFor();
    await read('stage1-complete');
    if (variant === 'later') {
      check(errors.length === 0, 'zero console, page and HTTP errors', errors);
      return;
    }
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();

    // ---- Stage 2, still without History ----------------------------------------------------------------------------------------
    text = await step('review');
    if (variant === 'empty') {
      check(/You have no Crop Trees yet, so choose one now\./.test(text) && !/Press\s+Tab/.test(text), 'with no Crop Tree, Stage 2 says to choose one on the card itself', text);
      await next();
      check(/You have no Crop Trees yet, so choose one now\./.test(await step('competitors', 'competitors-none')), 'and the next card says so too');
      await select('R1-99');
      await click('#crop-button');
      await step('wave2');
      check(errors.length === 0, 'zero console, page and HTTP errors', errors);
      return;
    }
    check(/Press\s+Tab\s+Tab\s+to step through your Crop Trees/.test(text), 'with Crop Trees, Stage 2 starts by stepping through them', text);
    if (variant === 'many') {
      await page.locator('#view25d-host').focus();
      const reviews = [];
      for (const key of ['Tab', 'Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        await idle();
        reviews.push(await page.evaluate(() => {
          const s = store.state;
          return !s.candidateFilter.crop && !s.candidateFilter.habitat && store.areaView(s.areaId).cropTreeIds.includes(store.selectedId()) && store.selectedId();
        }));
      }
      check(reviews.every(Boolean) && reviews[0] !== reviews[1] && reviews[0] === reviews[2], 'Stage 2 map Tab reviews marked trees with both filters off', reviews);
      // Start the next card without a Crop Tree selected so the review does not complete immediately.
      await select(await plainTree(0, false));
    }
    await next();
    await step('competitors');
    const first = (await view()).areas[0].cropTreeIds[0];
    await select(await labelOf(first));
    await step('wave2');
    for (let i = 0; i < 6 && await stepNow() === 'wave2'; i++) {
      if (await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').count()) await addRival();
      else await select(await labelOf((await view()).areas[1].cropTreeIds[i]));
      await page.waitForTimeout(400);
    }
    await step('execute');
    await click('#workplan-open');
    await page.locator('#approve').waitFor();
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');
    await step('advance2');
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await page.waitForFunction(() => window.store.state.view.source.ecologicalYear === 8 && !window.store.state.busy);
    await page.locator('[data-tutorial-state="complete"]').waitFor();
    await read('stage2-complete');
    const early = cards.filter((card) => /History|Then vs/.test(card.text)).map((card) => card.name);
    check(early.length === 0, 'no card up to the end of Stage 2 mentions History', early);

    // ---- the first History prompt: Year 8, after two reviews -------------------------------------------------------------------
    await page.getByRole('button', { name: 'Start Stage 3', exact: true }).click();
    text = await step('compare1');
    check(/Open History/.test(text), 'Stage 3 opens with the first History prompt');
    // At some widths this button is only its clock icon, so the icon is what must be seen.
    check(await cued('history-open', null, '.ico *'), 'and points at the History button', await cue());
    await click('#history-open');
    await page.locator('#history-then-now').waitFor();
    await page.waitForTimeout(800);
    check(await onScreen(page, '#history-tutorial-tip', { inside: '#history-drawer', text: 'Gold bands mark each thinning' }), 'the History drawer shows its short tip');
    const then = await page.locator('#history-then-now').innerText();
    check(await onScreen(page, '#history-then-now *', { inside: '#history-drawer', text: '^Then vs\\. Now$' }) &&
      /R1-99/.test(then) && /Yr 0/.test(then) && /Yr 8/.test(then), 'Then vs. Now is on screen and compares the first Crop Tree at Year 0 and Year 8', then);
    await shot('history-open');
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
