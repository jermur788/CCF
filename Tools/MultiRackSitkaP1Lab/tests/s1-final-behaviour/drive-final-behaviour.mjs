// Scenario 1 final behaviour fixes (2026-12-22): retain-only quick marks on both Rack 1 marking steps, and the Stage 1
// History card restored across a reload and across a fresh server plus Load.
//
// Real parts: the Release UI server (started by the launcher's Children.StartServerAsync through the test-only LauncherHost
// from tests/s1-save-continuity), the /multi page in headless Chromium, the launcher's Preferences.Bootstrap / Store for the
// tutorial progress, real mouse right clicks and key presses on the 2.5D map, and the Unity bridge HTTP contract for the
// opening pocket walk. Simulated: the WebView2 shell (a fresh private browser context per opened view) and Unity (this driver
// calls the bridge routes and a small script stands in for the 3D player).
//
// Checks are soft: a failed check is recorded, the flow repairs the woodland where it must (so one failure does not hide the
// next), and the run fails at the end. That lets the same driver show which checks fail on older code.
//
// Run from the lab after the Release UI build and the LauncherHost build:
//   dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
//   dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj -c Release
//   PLAYWRIGHT_MODULE=<path to a playwright package> node tests/s1-final-behaviour/drive-final-behaviour.mjs <output dir>
// An optional width (1920 or 1280) after the output directory plays one window size only. CCF_OPENING_MUTANT breaks the way
// into Scenario 1 (tests/shared/opening-flow.mjs); the run must then fail. Linux or Windows. On Linux Chromium needs a short
// TMPDIR for its sockets.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultChromiumExecutable } from '../shared/chromium-boot.mjs';
import { chosenSizes, prepareInstall, startHost } from '../s1-save-continuity/drive-save-continuity.mjs';
import { applyOpeningMutant, beginFromBriefing, checkMarksAndContinue, noSidewaysOverflow, passMapWelcome, returnToast,
  throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const PROTECTED_PORTS = ['34567', '33767', '43649', '46593'];
const TUTORIAL_KEY = 'ccf.multi.tutorial.v1';
const STAGE_ONE = '01-reading-releasing';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const redact = text => String(text).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>');

export async function run(output, width = 1280, height = 720) {
  const root = await mkdtemp(join(tmpdir(), 'ccf-s1-final-'));
  const { install, data } = await prepareInstall(root);
  const host = await startHost(install, data);
  const errors = [];
  const results = { passed: 0, failed: [] };
  function check(ok, label) {
    if (ok) { results.passed++; console.log('ok', results.passed + results.failed.length, label); }
    else { results.failed.push(label); console.log('FAIL', results.passed + results.failed.length, label); }
    return Boolean(ok);
  }
  let browser = null;
  let context = null;
  let page = null;
  let address = null;

  async function startServer(label) {
    const started = await host.request('start');
    assert.ok(started.ok, label + ' server start: ' + started.error);
    assert.ok(!PROTECTED_PORTS.includes(new URL(started.root).port));
    address = started;
    console.log(label, 'server started by Children.StartServerAsync');
  }
  async function stopServer() {
    if (context) { await context.close(); context = null; }
    assert.ok((await host.request('stop')).ok);
    address = null;
  }
  async function openView(label) {
    if (context) await context.close();
    const { script } = await host.request('bootstrap');
    context = await browser.newContext({ viewport: { width, height } });
    await context.exposeBinding('__ccfHostMessage', async ({ frame }, json) => (await host.request('message', { source: frame.url(), json })).kind);
    await context.addInitScript(() => {
      window.chrome = window.chrome || {};
      window.chrome.webview = { postMessage: value => { window.__ccfHostMessage(JSON.stringify(value)); } };
    });
    await context.addInitScript(script);
    await applyOpeningMutant(context);
    page = await context.newPage();
    page.setDefaultTimeout(45000);
    page.on('response', r => { if (r.status() >= 400) errors.push(label + ' HTTP ' + r.status() + ' ' + redact(r.url())); });
    page.on('pageerror', e => errors.push(label + ' page ' + e.message));
    page.on('console', m => {
      if (m.type() === 'error' || /WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text())) errors.push(label + ' console ' + m.text());
    });
    await page.goto(address.page);
    console.log(label, 'view opened with the launcher bootstrap');
  }
  const shot = async name => {
    await page.screenshot({ path: join(output, width + '-' + name + '.png') });
    if (name !== 'failure') await noSidewaysOverflow(page, width, name);
  };
  const click = selector => page.locator(selector).click();

  async function api(path, body) {
    const response = await fetch(new URL(path, address.root + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: new URL(address.root).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const json = await response.json();
    assert.equal(response.status, 200, path + ' ' + (json.error?.code || json.refusal?.code || ''));
    return json;
  }
  const view = async () => (await api('../multi/view')).view;
  const free = t => !t.inBuffer && t.isLiving && !t.cropTree && !t.habitatTree && !t.pendingFell;
  const stepNow = () => page.evaluate(() => document.querySelector('[data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') ?? null);
  const step = async id => { await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor(); console.log('step', id); await noSidewaysOverflow(page, width, id); };
  // Settles on one of the given cards (or null after the timeout) instead of throwing, so a wrong card is a recorded failure.
  async function settleOn(ids, timeout = 15000) {
    const selector = ids.map(id => '[data-tutorial-step-id="' + id + '"]').join(', ');
    await page.locator(selector).first().waitFor({ timeout }).catch(() => {});
    return stepNow();
  }
  const until = (fn, arg, timeout = 5000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);
  async function loadHelpers() {
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
  }
  const preferences = async () => (await host.request('preferences')).values;
  const stageOne = async () => {
    const values = await preferences();
    return values[TUTORIAL_KEY] ? JSON.parse(values[TUTORIAL_KEY]).lessons?.[STAGE_ONE] ?? null : null;
  };
  // Writes tutorial progress into the launcher's stored preferences, as an older build would have left it (edit), or puts back
  // a stored copy (raw). Only while no view is open, so the page cannot overwrite it.
  async function storeProgress(edit, raw = null) {
    assert.equal(context, null, 'no view open while the stored progress is replaced');
    const file = join(data, 'preferences.json');
    const values = JSON.parse(await readFile(file, 'utf8'));
    if (raw === null) {
      const progress = JSON.parse(values[TUTORIAL_KEY]);
      edit(progress.lessons[STAGE_ONE]);
      values[TUTORIAL_KEY] = JSON.stringify(progress);
    } else values[TUTORIAL_KEY] = raw;
    await writeFile(file, JSON.stringify(values));
  }
  const storedProgress = async () => (await preferences())[TUTORIAL_KEY];
  async function closeView() {
    if (context) { await context.close(); context = null; }
  }

  async function throughIntroToMenu() {
    await page.locator('#intro-progress, #start-menu:not([hidden])').first().waitFor();
    if (await page.locator('#intro-progress').isVisible().catch(() => false)) await throughIntroduction(page);
    await page.locator('#start-menu').waitFor();
  }
  // Reopen the view and press Continue on Scenario 1, as a returning player does.
  async function reopenAndContinue(label) {
    await openView(label);
    await throughIntroToMenu();
    await click('#start-guided');
  }
  async function saveSlot(slot) {
    await click('#menu-open');
    await page.locator('#start-menu').waitFor();
    await click('#saves-open');
    await page.locator('#saves-dialog').waitFor();
    await page.locator('#save-slot').fill(slot);
    await click('#save-do');
    await page.locator('#saves-status.ok').filter({ hasText: 'Saved "' + slot + '"' }).waitFor();
    await click('#saves-close');
    await click('#start-resume');
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
  }
  // A fresh server on the same data folder, then Continue, which opens the saved games, and Load of the named slot.
  async function freshServerAndLoad(label, slot) {
    await stopServer();
    await startServer(label);
    await openView(label);
    await throughIntroToMenu();
    await page.locator('#start-guided-sub').filter({ hasText: 'Load your saved woodland to continue' }).waitFor();
    await click('#start-guided');
    await page.locator('#saves-dialog').waitFor();
    await click('[data-load="' + slot + '"]');
    await click('#load-do');
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    if (await page.locator('#start-menu').isVisible()) await click('#start-guided');
  }

  // ---- map helpers: select a tree, press a key on the map, right-click the tree ---------------------------------------------
  async function select(treeId) {
    await page.locator('#quick-id').fill('R1-' + Number(treeId.slice(-4)));
    await page.locator('#quick-id').press('Enter');
    await page.waitForFunction(id => window.store.selectedId() === id && !window.store.state.busy, treeId);
    await page.waitForFunction(() => !window.diag().camera.snap.animating);
  }
  async function pressOnMap(key) {
    await page.locator('#view25d-host').focus();
    await page.keyboard.press(key);
  }
  async function rightClick(treeId) {
    const point = await page.evaluate(id => {
      const st = window.store;
      const d = window.diag();
      const canvas = document.querySelector('#view25d-host canvas');
      const rect = canvas.getBoundingClientRect();
      const t = st.treeIn(st.areaOfTree(id).areaId, id);
      for (const f of [0.75, 0.62, 0.86, 0.5, 0.92]) for (const [ox, oy] of [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6]]) {
        const p = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * f, t.zm);
        if (!p) continue;
        const x = p.clientX + ox, y = p.clientY + oy;
        if (x < rect.left + 40 || x > rect.right - 40 || y < rect.top + 40 || y > rect.bottom - 40) continue;
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const h = d.hitTestClientPoint(x, y);
        if (h && h.hitKind === 'tree' && h.treeId === id) return { x, y };
      }
      return null;
    }, treeId);
    assert.ok(point, 'a visible point on ' + treeId + ' for the right click');
    await page.mouse.move(point.x, point.y);
    await page.mouse.click(point.x, point.y, { button: 'right' });
  }
  const pageMarks = () => page.evaluate(() => {
    const v = window.store.state.view;
    return { revision: v.planStateRevision, crop: v.areas[0].cropTreeIds.slice().sort(), habitat: v.areas[0].habitatTreeIds.slice().sort(),
      pending: v.pending.map(o => o.treeId).sort(), approved: v.approved };
  });
  const clearAnnounce = () => page.evaluate(() => { document.querySelector('#announce').textContent = ''; });
  const announced = pattern => until(source => new RegExp(source).test(document.querySelector('#announce').textContent), pattern.source);
  const isCrop = treeId => page.evaluate(id => window.store.state.view.areas[0].cropTreeIds.includes(id), treeId);
  const isHabitat = treeId => page.evaluate(id => window.store.state.view.areas[0].habitatTreeIds.includes(id), treeId);

  // A repeated C or right click on a retained Crop Tree, or H / Habitat right click on a Habitat Tree, must keep the mark,
  // send nothing (no plan revision), fell nothing and say why. Repairs the mark afterwards if older code removed it.
  async function expectKept(stepId, how, treeId, kind, act) {
    const before = await pageMarks();
    await clearAnnounce();
    await act();
    const said = await announced(kind === 'crop' ? /already retained as a Crop Tree.*To remove it/ : /already protected as a Habitat Tree.*To remove it/);
    await sleep(600);
    await idle();
    const after = await pageMarks();
    const server = await view();
    const kept = kind === 'crop' ? after.crop.includes(treeId) && server.areas[0].cropTreeIds.includes(treeId)
      : after.habitat.includes(treeId) && server.areas[0].habitatTreeIds.includes(treeId);
    check(kept && after.revision === before.revision && JSON.stringify(after) === JSON.stringify(before) &&
      !server.pending.some(o => o.treeId === treeId) && server.approved === null,
    stepId + ': ' + how + ' on a retained ' + kind + ' tree keeps the mark, sends nothing and fells nothing');
    check(said, stepId + ': ' + how + ' says the ' + kind + ' tree is already marked and how to remove it');
    if (!kept) {
      await click(kind === 'crop' ? '#crop-button' : '#habitat-button');
      await page.waitForFunction(({ id, kind }) => window.store.state.view.areas[0][kind === 'crop' ? 'cropTreeIds' : 'habitatTreeIds'].includes(id) &&
        !window.store.state.busy, { id: treeId, kind });
    }
  }
  async function retainWithC(treeId) {
    await select(treeId);
    await pressOnMap('c');
    await page.waitForFunction(id => window.store.state.view.areas[0].cropTreeIds.includes(id) && !window.store.state.busy, treeId);
    await idle();
  }
  async function addOneRival(cropId) {
    await page.waitForFunction(id => window.store.currentReport()?.targetTreeId === id && !window.store.state.busy, cropId);
    const total = (await view()).pending.length + 1;
    await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
    await click('#add-button');
    await page.waitForFunction(n => window.store.state.view.pending.length === n, total);
    await idle();
  }
  async function candidateIn(second, avoid = []) {
    const snap = await api('rack-snapshot?rack=0');
    const crop = snap.trees.find(t => free(t) && t.candidate.crop && (t.zM < 20) === second && !avoid.includes(t.treeId));
    assert.ok(crop, 'a candidate in the ' + (second ? 'walk' : 'map') + ' half');
    return crop.treeId;
  }
  async function showCandidates(kind, on) {
    if (!await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
    const now = await page.evaluate(k => window.store.state.candidateFilter[k], kind);
    if (now !== on) await click('#cand-' + kind + '-toggle');
    await until(({ k, on }) => window.store.state.candidateFilter[k] === on, { k: kind, on });
    if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
  }

  // The retain-only checks for one marking step. second: the walk half (zM < 20) instead of the map half.
  async function retainOnlyOn(stepId, second, habitatId) {
    const kept = await candidateIn(second);
    await retainWithC(kept);
    check(await isCrop(kept), stepId + ': C retains a new Crop Tree');
    await expectKept(stepId, 'a second C', kept, 'crop', () => pressOnMap('c'));
    await expectKept(stepId, 'a right click', kept, 'crop', () => rightClick(kept));
    await addOneRival(kept);
    check(!(await view()).pending.some(o => o.treeId === kept), stepId + ': the retained tree is never in the Fell plan');
    // Habitat Tree: H, then a right click with only Habitat Candidates shown.
    await select(habitatId);
    await expectKept(stepId, 'H', habitatId, 'habitat', () => pressOnMap('h'));
    await showCandidates('crop', false);
    await showCandidates('habitat', true);
    await select(habitatId);
    await expectKept(stepId, 'a Habitat right click', habitatId, 'habitat', () => rightClick(habitatId));
    await showCandidates('habitat', false);
    await showCandidates('crop', true);
    // Deliberate removal still works through the Tree panel buttons.
    const removable = await candidateIn(second, [kept]);
    await retainWithC(removable);
    await page.locator('#crop-button').filter({ hasText: /Remove Crop designation/ }).waitFor();
    await click('#crop-button');
    const removed = await until(id => !window.store.state.view.areas[0].cropTreeIds.includes(id) && !window.store.state.busy, removable);
    check(removed && !(await view()).areas[0].cropTreeIds.includes(removable), stepId + ': the Tree panel button still removes a Crop Tree');
    await select(habitatId);
    await page.locator('#habitat-button').filter({ hasText: 'Remove Habitat Designation' }).waitFor();
    await click('#habitat-button');
    const unmarked = await until(id => !window.store.state.view.areas[0].habitatTreeIds.includes(id) && !window.store.state.busy, habitatId);
    check(unmarked && !(await view()).areas[0].habitatTreeIds.includes(habitatId), stepId + ': the Tree panel button still removes a Habitat Tree');
    await click('#habitat-button');
    await page.waitForFunction(id => window.store.state.view.areas[0].habitatTreeIds.includes(id) && !window.store.state.busy, habitatId);
    return kept;
  }

  async function historyCardState() {
    return page.evaluate(() => ({
      step: document.querySelector('[data-tutorial-step-id]')?.getAttribute('data-tutorial-step-id') ?? null,
      continueShown: Boolean(document.querySelector('#tutorial-continue')),
      tipShown: !document.querySelector('#history-tutorial-tip').hidden,
      tip: document.querySelector('#history-tutorial-tip').textContent,
      historyOpen: window.store.state.historyOpen,
    }));
  }

  try {
    browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
    // ---- Session A: opening pocket walk, then the map half ------------------------------------------------------------------
    await startServer('A');
    await openView('A1');
    await throughIntroToMenu();
    let mark = host.events.length;
    await click('#start-guided');
    await beginFromBriefing(page);
    {
      await host.event('hide', mark);
      for (let i = 0; i < 250 && !existsSync(join(data, 'walk')); i++) await sleep(20);
      const { leaseId } = await api('lock', {});
      const snapshot = await api('rack-snapshot?rack=0');
      let fence = snapshot.fence;
      for (const [treeId, markKind, rivalOf] of [['MA-A-0099', 'CropTree'], ['MA-A-0093', 'PendingFell', 'MA-A-0099'], ['MA-A-0122', 'HabitatTree']]) {
        const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(), fence,
          proposals: [{ treeId, mark: markKind, rivalOf }] });
        assert.equal(result.accepted, 1);
        fence = result.fence;
      }
      await api('unlock', { leaseId });
      await writeFile(join(data, 'finish'), '0');
      await host.event('walk', mark);
      await host.event('restore', mark);
    }
    await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    await returnToast(page, '3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.');
    await passMapWelcome(page);
    await step('stand-metrics');
    await checkMarksAndContinue(page, /^Checked the 3 marks that came back from your 3D walk: /);
    await step('rack1-framework');
    await page.locator('#view25d-host canvas').waitFor();
    await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await loadHelpers();
    const habitatId = (await view()).areas[0].habitatTreeIds[0];
    assert.equal(habitatId, 'MA-A-0122');
    // "Check my marks" zoomed the map onto the three marks; zoom back out so every tree of Rack 1 can be right-clicked.
    await click('#zoom-fit');
    await showCandidates('crop', true);
    await click('#view25d-overhead');
    await page.waitForFunction(() => window.diag().management.candidates.crop.length > 0);

    // ---- 1. retain-only on the map half (rack1-framework) -------------------------------------------------------------------
    await retainOnlyOn('rack1-framework', false, habitatId);
    await shot('rack1-framework-kept');
    for (let i = 0; i < 2; i++) {
      const crop = await candidateIn(false);
      await retainWithC(crop);
      await addOneRival(crop);
    }
    // Since 303bed0c1 the player ends this step: four marks only enable the button.
    check(await page.locator('#tutorial-half-done:enabled').waitFor({ timeout: 15000 }).then(() => true, () => false),
      'four map-half Crop Trees with rivals enable "done" on rack1-framework');
    await sleep(800);
    check(await stepNow() === 'rack1-framework', 'four marks do not finish rack1-framework by themselves');
    await click('#tutorial-half-done');
    check(await settleOn(['walk-mark']) === 'walk-mark', 'the player finishes rack1-framework');

    // ---- 2. retain-only on the walk half (walk-mark), marked in 2.5D --------------------------------------------------------
    // In the desktop app the second half opens after a 3D walk of Rack 1, or when the player chooses the map instead.
    check(await page.evaluate(() => window.diag().management.candidates.crop.length) === 0, 'the walk half waits for the walk or the map choice');
    await click('#tutorial-map-instead');
    await showCandidates('crop', true);
    await page.waitForFunction(() => window.diag().management.candidates.crop.length > 0);
    await retainOnlyOn('walk-mark', true, habitatId);
    await shot('walk-mark-kept');
    for (let i = 0; i < 3; i++) {
      const crop = await candidateIn(true);
      await retainWithC(crop);
      await addOneRival(crop);
    }
    await returnToast(page, '8 draft marks added in 2.5D to Rack 1. Nothing was approved or felled.');
    check(await settleOn(['overhead-scan']) === 'overhead-scan', 'four walk-half Crop Trees with rivals finish walk-mark');
    await click('#tutorial-continue');
    check(await settleOn(['draft-review']) === 'draft-review', 'the overhead scan leads to the draft review');
    {
      const v = await view();
      check(v.areas[0].cropTreeIds.length === 8 && v.areas[0].habitatTreeIds.length === 1 && v.pending.length === 8 && v.approved === null,
        'Rack 1 draft: 8 Crop Trees, R1-122 protected, 8 rivals, nothing approved');
    }

    // ---- through Rack 2, Execute and the Year 4 review ----------------------------------------------------------------------
    await click('#workplan-open');
    await page.locator('#pane-plan').waitFor();
    await click('#tutorial-continue');
    await step('rack2-thinning');
    await click('#extend-tab');
    await page.locator('[data-inspect-proposal]').waitFor();
    await click('[data-inspect-proposal]');
    await page.locator('#extend-accept:enabled').waitFor();
    await click('#extend-accept');
    await step('thinning-execute');
    const draft = await view();
    await click('#workplan-open');
    await page.locator('#approve').waitFor();
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');
    await step('advance1');
    {
      const executed = await view();
      const fells = executed.events.at(-1).areas.flatMap(a => a.fells.map(f => f.treeId));
      const kept = draft.areas.flatMap(a => [...a.cropTreeIds, ...a.habitatTreeIds]);
      check(fells.length === draft.pending.length && !fells.some(id => kept.includes(id)),
        'Execute fells exactly the planned rivals and no retained Crop or Habitat Tree');
    }
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await page.waitForFunction(() => window.store.state.view.source.ecologicalYear === 4);
    check(await settleOn(['historyOpen', 'growthResponse']) === 'historyOpen', 'Year 4 opens the History card');

    // ---- 3. the History card is a saved read card ----------------------------------------------------------------------------
    {
      const card = await historyCardState();
      check(card.step === 'historyOpen' && card.continueShown, 'History card offers Continue');
      await click('#history-open');
      await page.locator('#history-then-now').waitFor();
      await sleep(800);
      const open = await historyCardState();
      check(open.step === 'historyOpen' && open.historyOpen && open.tipShown && /first Crop Tree in Then vs\. Now/.test(open.tip),
        'opening History keeps the History card and shows its tip in the drawer');
      // The runner's own History cue moves to Then vs. Now while History is open; Continue stays in reach beside the drawer.
      const reach = await page.evaluate(() => {
        const button = document.querySelector('#tutorial-continue');
        const drawer = document.querySelector('#history-drawer').getBoundingClientRect();
        button.scrollIntoView({ block: 'nearest' });
        const box = button.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return { onTop: top === button || button.contains(top), clear: box.right <= drawer.left || box.left >= drawer.right ||
          box.bottom <= drawer.top || box.top >= drawer.bottom,
        cue: document.querySelector('#history-then-now').classList.contains('tutorial-spotlight') };
      });
      check(open.continueShown && reach.onTop && reach.clear && reach.cue,
        'with History open, Continue is clickable beside the drawer and the cue points at Then vs. Now');
      await shot('history-card-open');
      await click('#history-close');
      check(await stepNow() === 'historyOpen', 'closing History leaves the History card unfinished');
    }
    const notDone = await stageOne();
    check(notDone.activeStepId === 'historyOpen' && !notDone.completedStepIds.includes('historyOpen'),
      'stored progress: History card active and not completed');
    await saveSlot('s1-history-card');

    // Reload before completing: the card comes back, never skipped.
    await reopenAndContinue('A2');
    check(await settleOn(['historyOpen', 'growthResponse']) === 'historyOpen', 'reload before Continue returns to the History card');
    await loadHelpers();
    check((await historyCardState()).continueShown, 'reloaded History card offers Continue');

    // Fresh server plus Load before completing.
    await freshServerAndLoad('B1', 's1-history-card');
    check(await settleOn(['historyOpen', 'growthResponse']) === 'historyOpen', 'fresh server + Load before Continue returns to the History card');
    check((await view()).source.ecologicalYear === 4, 'the loaded woodland is at Year 4');

    // An older saved entry from before the History card, part-finished at advance1 (Year 4 already reached on this woodland):
    // advance1 completes and the History card follows. It is never skipped.
    const current = await storedProgress();
    await closeView();
    await storeProgress(entry => {
      entry.completedStepIds = entry.completedStepIds.filter(id => id !== 'advance1' && id !== 'historyOpen');
      entry.activeStepId = 'advance1';
    });
    await reopenAndContinue('B2');
    check(await settleOn(['historyOpen', 'growthResponse'], 20000) === 'historyOpen',
      'older part-finished entry at advance1 lands on the History card, not past it');
    // An older entry already past that point (active growthResponse, no History card in its list) is not sent back.
    await closeView();
    await storeProgress(entry => {
      entry.completedStepIds = entry.completedStepIds.filter(id => id !== 'historyOpen');
      if (!entry.completedStepIds.includes('advance1')) entry.completedStepIds.push('advance1');
      entry.activeStepId = 'growthResponse';
    });
    await reopenAndContinue('B3');
    check(await settleOn(['growthResponse', 'historyOpen']) === 'growthResponse',
      'older part-finished entry at growthResponse stays on growthResponse (History card not reopened)');
    // Back to this player's real progress: the History card, unfinished.
    await closeView();
    await storeProgress(null, current);
    await reopenAndContinue('B4');
    check(await settleOn(['historyOpen', 'growthResponse']) === 'historyOpen', 'restored progress is back on the History card');
    await loadHelpers();

    // Complete it with Continue (History open, as the card suggests).
    await click('#history-open');
    await page.locator('#history-then-now').waitFor();
    if (await page.locator('#tutorial-continue').count()) await click('#tutorial-continue');
    check(await settleOn(['growthResponse']) === 'growthResponse', 'Continue on the History card moves on to growthResponse');
    const done = await stageOne();
    check(done.activeStepId === 'growthResponse' && done.completedStepIds.includes('historyOpen'),
      'stored progress: History card completed, growthResponse active');
    await click('#history-close');
    await saveSlot('s1-history-done');

    // Reload and fresh server plus Load after completing: never reopened.
    await reopenAndContinue('B5');
    check(await settleOn(['growthResponse', 'historyOpen']) === 'growthResponse', 'reload after Continue stays on growthResponse');
    await freshServerAndLoad('C1', 's1-history-done');
    check(await settleOn(['growthResponse', 'historyOpen']) === 'growthResponse', 'fresh server + Load after Continue stays on growthResponse');

    // An older completed Stage 1 (finished before the History card existed) stays complete.
    const finished = await storedProgress();
    await closeView();
    await storeProgress(entry => {
      entry.completedStepIds = entry.completedStepIds.filter(id => id !== 'historyOpen').concat(['growthResponse']);
      entry.completed = true;
      entry.activeStepId = null;
    });
    await openView('C2');
    await throughIntroToMenu();
    {
      const after = await page.evaluate(key => JSON.parse(window.localStorage.getItem(key)).lessons, TUTORIAL_KEY);
      await click('#start-guided');
      await sleep(1500);
      const migrated = await stageOne();
      check(after[STAGE_ONE].completed === true && migrated.completed === true && migrated.activeStepId === null &&
        migrated.completedStepIds.includes('historyOpen') && !(await page.locator('[data-tutorial-step-id="historyOpen"]').count()),
      'older completed Stage 1 stays complete and never reopens the History card');
    }
    await closeView();
    await storeProgress(null, finished);

    // ---- on to Stage 2 ---------------------------------------------------------------------------------------------------------
    await reopenAndContinue('C3');
    await step('growthResponse');
    await click('#tutorial-continue');
    await page.locator('[data-tutorial-state="complete"]').waitFor();
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    check(await settleOn(['review']) === 'review', 'Stage 1 completes and Stage 2 starts on its review card');
    check((await view()).source.ecologicalYear === 4, 'Stage 2 starts at Year 4');
    await shot('stage-2');

    await noSidewaysOverflow(page, width, 'end');
    check(errors.length === 0, 'zero console, page and HTTP errors');
    if (errors.length) console.error('errors seen:', errors.map(redact).slice(0, 10));
  } catch (error) {
    if (page) await shot('failure').catch(() => {});
    results.failed.push('aborted: ' + redact(error.message).split('\n')[0]);
    console.error('ABORTED', redact(error.message).split('\n').slice(0, 8).join('\n'));
    if (errors.length) console.error('errors seen:', errors.map(redact).slice(0, 10));
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    await host.close();
    await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // Windows frees a program's files a moment after it ends
  }
  return results;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  assert.ok(output, 'provide an external screenshot directory');
  await mkdir(output, { recursive: true });
  for (const [width, height] of chosenSizes(process.argv[3])) {
    const { passed, failed } = await run(output, width, height);
    console.log('s1-final-behaviour ' + width + 'x' + height + ': ' + passed + ' passed, ' + failed.length + ' failed');
    for (const label of failed) console.log('  failed: ' + label);
    if (failed.length) process.exitCode = 1;
  }
}
