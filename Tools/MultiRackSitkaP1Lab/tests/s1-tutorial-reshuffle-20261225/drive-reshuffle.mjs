// Scenario 1 tutorial reshuffle (2026-12-25): the 3D -> 2D -> 3D -> 2D flow in a real headless Chromium with real clicks.
// The desktop host is a stand-in (window.chrome.webview) and the test plays the 3D player's part over the real local bridge
// endpoints. No real Unity player runs here. Run from the lab after the Release UI build:
//   PLAYWRIGHT_MODULE=<playwright-core package> node tests/s1-tutorial-reshuffle-20261225/drive-reshuffle.mjs \
//     <output dir> <1920|1280> <acts|cancelled|browser|fewer|rings|base|focused>
//   focused    map keyboard, camera anchors, Rack overview and optional inspection
//   acts       all four stages, four distinct objectives, two reviewed halves and no work at Years 4 and 12
//   cancelled  cancel both starter walks, retry, then change a no-work decision
//   browser    no desktop, all four stages including the zero-removal proposal and manual Rack 2 route
//   fewer      partial starter, live reload, follow-up from Rack 2, Year 4 work and an optional gap choice
//   rings      the Habitat rings on every rendered frame while clicking and toggling
//   base       the same checks of the reported bugs, written to run on the version before this change too, where they fail
// CCF_BREAK=ring serves a stand scene that draws a designated Habitat Tree's ring only while that tree is selected, to show that
// the frame-by-frame ring checks (rings) really fail when a designated ring vanishes.
import assert from 'node:assert/strict';
import { playtestFixes } from './drive-playtest-fixes.mjs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { onScreen } from '../shared/on-screen.mjs';
import { beginFromBriefing, noSidewaysOverflow, throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const SIZES = { 1920: 1080, 1280: 720 };
const [output, widthArg, variant] = process.argv.slice(2);
const width = Number(widthArg);
const height = SIZES[width];
assert.ok(output && height && ['acts', 'cancelled', 'browser', 'fewer', 'rings', 'base', 'focused'].includes(variant), 'usage: see the file header');
await mkdir(output, { recursive: true });
const live = variant !== 'browser';

let passed = 0;
const failed = [];
function check(ok, label, detail) {
  if (ok) passed++; else failed.push(label);
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (ok || detail === undefined ? '' : ' :: ' + JSON.stringify(detail).slice(0, 600)));
}

await withFreshServer(async ({ url, baseUrl }) => {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('response', (r) => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + new URL(r.url()).pathname); });
  page.on('pageerror', (e) => errors.push('page ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /Content.Security.Policy|WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text())) errors.push('console ' + m.text()); });
  let shots = 0;
  const shot = (name) => page.screenshot({ path: join(output, [width, variant, String(++shots).padStart(2, '0'), name].join('-') + '.png') });
  const click = (selector) => page.locator(selector).click();
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);
  const stepNow = () => page.evaluate(() => document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId ?? null);
  const card = () => page.locator('#learn-step').innerText();
  const view = () => page.evaluate(() => structuredClone(window.store.state.view));
  const seen = [];
  async function step(id) {
    await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor().catch(async () => assert.fail('expected card ' + id + ', on ' + await stepNow()));
    if (seen.at(-1) !== id) seen.push(id);
    if (variant === 'browser') {
      const ready = await page.evaluate(() => {
        const btn = document.querySelector('#tutorial-continue, #tutorial-half-done');
        const b = btn?.getBoundingClientRect();
        return !document.querySelector('#tutorial-how').hidden && !document.querySelector('.tutorial-why')?.open && !document.querySelector('#tutorial-show-how') &&
          (!btn || btn.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)));
      });
      check(ready, id + ': instructions open, Why folded, main action in view');
    }
    await noSidewaysOverflow(page, width, id);
    console.log('     card', id);
  }
  const next = () => click('#tutorial-continue');

  // ---- the 3D player's part over the real bridge -------------------------------------------------------------------------
  async function api(path, body) {
    const response = await fetch(new URL(path, baseUrl + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + data.error?.code);
    return data;
  }
  let walks = 0;
  async function openWalk(rackIndex, stage, objective = 's1-' + stage, observe = false) {
    await page.waitForFunction((n) => window.messages.length === n, ++walks);
    const message = await page.evaluate(() => window.messages.at(-1));
    assert.deepEqual([message.rackIndex, message.tutorialStage, message.observeOnly], [rackIndex, stage, observe], 'the walk the desktop app was asked to open');
    const { leaseId } = await api('lock', {});
    const rack = () => api('rack-snapshot?rack=' + rackIndex);
    const snapshot = await rack();
    let { fence, walk } = snapshot;
    const registration = await api('walk');
    assert.equal(registration.objective?.id ?? null, objective);
    check(registration.mode === (observe ? 'observe' : 'mark') && !message.objective && registration.walkId === walk.walkId,
      objective + ' live registration, expected permissions and launcher message');
    if (!stage && objective) assert.deepEqual(Object.keys(registration.objective).sort(), ['id', 'title']);
    return { rack,
      async mark(treeId, mark, rivalOf) {
        const result = await api('proposals', { leaseId, walkId: walk.walkId, requestId: crypto.randomUUID(), fence, proposals: [{ treeId, mark, rivalOf }] });
        assert.equal(result.accepted, 1, treeId + ' ' + result.results[0].reason);
        fence = result.fence;
      },
      async home() {
        await api('unlock', { leaseId });
        await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
        if (stage === 'pocket') await click('#tutorial-map-welcome button');
        if (window_ready) await idle();
      } };
  }
  let window_ready = false;
  const free = (t) => t.isLiving && !t.inBuffer && !t.cropTree && !t.habitatTree && !t.pendingFell;
  // A Crop Tree on its own judgement in one half of Rack 1, with `rivals` competitors.
  async function soloCrop(walk, half, rivals) {
    const crop = (await walk.rack()).trees.find((t) => free(t) && t.candidate.crop && (t.zM >= 20 ? 'first' : 'second') === half);
    await walk.mark(crop.treeId, 'CropTree');
    for (let i = 0; i < rivals; i++) {
      const now = await walk.rack();
      const rival = now.rivalsOf[crop.treeId].find((r) => now.trees.some((t) => t.treeId === r.treeId && free(t)));
      await walk.mark(rival.treeId, 'PendingFell', crop.treeId);
    }
  }
  async function cancelWalk(rackIndex, stage) {
    await page.waitForFunction((n) => window.messages.length === n, ++walks);
    const message = await page.evaluate(() => window.messages.at(-1));
    assert.deepEqual([message.rackIndex, message.tutorialStage], [rackIndex, stage]);
    await click('#walk-cancel');
    await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
  }

  // ---- the page ----------------------------------------------------------------------------------------------------------
  async function helpers() {
    await page.locator('#view25d-host canvas').waitFor();
    await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
      window.ringColours = (await import('./multi/map/view25d/geometry.js')).MG_COLOURS;
    });
    window_ready = true;
    await idle();
  }
  async function select(label) {
    if (!await page.locator('#quick-id').isVisible()) await click('[data-pane-button="tree"]');
    await page.locator('#quick-id').fill(label);
    await page.locator('#quick-id').press('Enter');
    await page.waitForFunction((want) => !store.state.busy && store.selectedId() && store.treeLabel(store.selectedId()) === want && !diag().camera.snap.animating, label);
  }
  async function press(selector) {
    const before = (await view()).planStateRevision;
    await click(selector);
    await page.waitForFunction((n) => store.state.view.planStateRevision > n && !store.state.busy, before);
    await idle();
  }
  // Check the actual first view, before Playwright has a chance to scroll a row into view.
  async function panelFit(name, { blocked = 0, remove = false, result = false, gate = null } = {}) {
    await page.waitForFunction(() => store.currentReport()?.targetTreeId === store.selectedId() && document.querySelectorAll('.comp-row').length === 5);
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const pane = box('#pane-tree'), foot = box('#add-dock');
      const visible = (el, bottom) => {
        const b = el.getBoundingClientRect();
        return b.width && b.height && b.left >= pane.left && b.right <= pane.right + 1 && b.top >= pane.top - 1 &&
          b.bottom <= bottom + 1 && el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
      };
      const rows = [...document.querySelectorAll('#insp-key > div, .comp-row label, #insp-portrait, #insp-form, #insp-id, #insp-chip:not([hidden])')];
      const clipped = [...document.querySelectorAll('#insp-key dt, #insp-key dd, .comp-line, .comp-why, #insp-role, #inspector-heading, #insp-chip:not([hidden]), .batch-head .alert-title, .comp-gate-note')]
        .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent);
      const above = el => visible(el, foot.top);
      const inFoot = el => visible(el, Math.min(innerHeight, pane.bottom)) && el.getBoundingClientRect().top >= foot.top;
      const undo = document.querySelector('#insp-remove');
      const gate = document.querySelector('.comp-gate-note');
      const result = !document.querySelector('#batch-result').hidden;
      const actions = result ? '#batch-result [data-batch="dismiss"], #add-foot-view-plan' : '#add-button, #draft-clear';
      const inaccessible = [...rows, ...document.querySelectorAll('.mark-actions button, #tree-comparison, #inspect-close')]
        .filter(el => el.getClientRects().length && !above(el)).map(el => el.id || el.className);
      const obscured = [...document.querySelectorAll('#view25d-tools button,#woodland-minimap,.zoom-stack button,#overlays-toggle')]
        .filter(el => el.getClientRects().length).filter(el => {
          const b = el.getBoundingClientRect();
          return !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
        }).map(el => el.id);
      return { shown: rows.filter(above).length, inaccessible, obscured, clipped, blocked: document.querySelectorAll('.comp-row.blocked').length,
        reasons: [...document.querySelectorAll('.comp-why')].filter(above).length,
        gate: gate?.id, gateVisible: !gate || above(gate), result,
        controls: [...document.querySelectorAll(actions)].filter(inFoot).length,
        gap: foot.top - box('.comp-rows').bottom, scroll: document.querySelector('#pane-tree').scrollTop,
        undoGap: above(undo) && !undo.disabled ? foot.top - undo.getBoundingClientRect().bottom : null };
    });
    console.log('     layout', name, JSON.stringify(layout));
    check(layout.shown === 12 && !layout.inaccessible.length && !layout.obscured.length && !layout.clipped.length && layout.controls === 2 && !layout.scroll && layout.gap >= 8 &&
      layout.blocked >= blocked && layout.reasons === layout.blocked && layout.result === result && layout.gateVisible &&
      (!gate || layout.gate === gate) && (!remove || layout.undoGap >= 8),
      name + ': all metrics, five rows, status and controls fit above the fold', layout);
    await shot(name);
  }

  async function planLayouts() {
    const rival = page.locator('.comp-rows input[data-draft]:enabled:not(:checked)');
    const ids = await rival.evaluateAll(nodes => nodes.map(node => node.dataset.draft));
    assert.equal(ids.length, 5);
    await page.locator('#view25d-host').focus();
    for (let i = 1; i <= 5; i++) {
      await page.keyboard.press(String(i));
      const ticks = await page.locator('.comp-rows input[data-draft]:checked').evaluateAll(nodes => nodes.map(node => node.dataset.draft));
      check(JSON.stringify(ticks) === JSON.stringify(ids.slice(0, i)) && (await view()).pending.length === 0,
        'key ' + i + ' only ticks the displayed rival');
    }
    await page.keyboard.press('Space');
    await page.waitForFunction(() => store.state.view.pending.length === 5 && !store.state.batch);
    assert.deepEqual((await view()).pending.map(o => o.treeId).sort(), ids.sort());
    check(true, 'Space submits only the five explicit ticks');
    await panelFit('five-added', { blocked: 5, result: true });
    await click('#workplan-open');
    await press('#approve');
    await select('R1-99');
    await panelFit('five-approved', { blocked: 5, result: true, gate: 'competitor-plan-locked' });
    check(!/Tick a rival/i.test(await page.locator('#competitor-plan-locked').innerText()) &&
      await page.locator('[data-edit-plan]').isEnabled(), 'with all rivals blocked, only Edit plan is offered');
    await click('[data-batch="dismiss"]');
    await panelFit('five-approved-dismissed', { blocked: 5, gate: 'competitor-plan-locked' });
    await click('#workplan-open');
    await press('#edit-approved');
    await select('R1-99');
    await panelFit('five-pending', { blocked: 5 });
    await select('R1-93');
    await panelFit('pending-with-neighbours', { blocked: 3, remove: true });
    // Add a fourth marked neighbour and inspect the same tree after approval.
    await select('R1-88');
    await press('#add-reference');
    await click('#workplan-open');
    await press('#approve');
    await select('R1-93');
    await panelFit('approved-with-neighbours', { blocked: 4, gate: 'competitor-crop-gate' });
    check(await page.locator('#insp-chip').innerText() === 'Approved Fell (A)' &&
      /Edit plan/i.test(await page.locator('#competitor-crop-gate').innerText()), 'an approved Fell needs Edit plan before marking as Crop');
    await click('#workplan-open');
    await press('#edit-approved');
    await select('R1-93');
    await press('#insp-remove');
    const rivals = await page.evaluate(() => store.state.view.pending.map(order => store.treeLabel(order.treeId)));
    for (const label of rivals) {
      await select(label);
      await press('#insp-remove');
    }
    await select('R1-99');
    for (const i of [0, 1]) await rival.nth(i).click();
    await press('#add-button');
    await click('#workplan-open');
    await press('#approve');
    await select('R1-99');
    await panelFit('approved', { blocked: 2, result: true, gate: 'competitor-plan-locked' });
    check(await rival.count() === 3 && await page.locator('[data-edit-plan]').isEnabled(), 'approved plan offers both ways to edit');
    await click('#workplan-open');
    await press('#edit-approved');
    await select('R1-99');
    await panelFit('returned-to-draft', { blocked: 2, result: true, gate: 'competitor-plan-draft' });
    // Leave the same single rival as the other tutorial routes.
    await select('R1-95');
    await press('#insp-remove');
  }

  async function denied(selector, expected, screenshot) {
    const before = await view();
    await click(selector);
    await page.locator('#lesson-refusal').waitFor();
    const message = await page.locator('#lesson-refusal').innerText();
    await page.waitForFunction(text => document.querySelector('#announce').textContent === text, message);
    const visible = await page.locator('#lesson-refusal').evaluate(n => {
      const r = n.getBoundingClientRect();
      return n.checkVisibility({ checkOpacity: true }) && r.width > 0 && r.height > 0 && r.top > 0 &&
        r.bottom <= innerHeight && r.left >= document.querySelector('#learn-step').getBoundingClientRect().right &&
        r.right <= document.querySelector('#side').getBoundingClientRect().left && n.scrollWidth <= n.clientWidth + 1;
    });
    const after = await view();
    check(visible && expected.test(message) && !await page.locator('dialog[open]').count() &&
      before.planStateRevision === after.planStateRevision && before.source.ecologicalYear === after.source.ecologicalYear,
      screenshot + ' is visible, announced and leaves the plan and year unchanged', message);
    await shot(screenshot);
  }

  async function savedReview() {
    const slot = 'year-four';
    const original = await view();
    const cropIds = await page.evaluate(() => store.state.view.areas.flatMap(a => a.cropTreeIds.map(store.treeLabel)));
    const comparison = async label => {
      await select(label);
      return page.locator('#tree-comparison').innerText();
    };
    const readings = new Map();
    for (const id of cropIds) readings.set(id, await comparison(id));
    const save = async name => {
      await click('#menu-open'); await click('#saves-open');
      await page.locator('#save-slot').fill(name);
      await click('#save-do');
      await page.locator('#saves-status.ok').filter({ hasText: 'Saved' }).waitFor();
      await click('#saves-close'); await click('#start-resume');
    };
    const load = async name => {
      await click('#menu-open'); await click('#saves-open');
      await click('[data-load="' + name + '"]'); await click('#load-do');
      await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
      if (await page.locator('#start-menu').isVisible()) await click('#start-guided');
      await idle(); await step('review');
    };
    await save(slot);
    await load(slot);
    check((await view()).sessionId !== original.sessionId, 'Year 4 load renews the session');
    for (const [id, text] of readings) {
      check(text.includes('Crown radius') && await comparison(id) === text, id + ' keeps the exact diameter and crown readings');
    }
    await select('R1-99'); await shot('restored');
    await click('#history-open');
    check(await page.locator('#history-then-now [data-then-now="graph"]').isVisible() &&
      /R1-99/.test(await page.locator('#history-then-now').innerText()), 'History recognises the same saved woodland');
    await page.locator('#history-then-now .tn-details summary').click();
    const history = await page.locator('#history-then-now table').innerText();
    check(['26.20 cm', '28.09 cm', '2.036 m', '2.099 m'].every(value => history.includes(value)),
      'History details preserve both precise measurements for R1-99', history);
    await shot('restored-history');
    await click('#history-close');
    const gap = () => page.evaluate(() => {
      const a = store.state.view.areas[0];
      return store.treeLabel(a.trees.find(t => t.isLiving && t.isCropCandidate && !a.cropTreeIds.includes(t.treeId) &&
        !a.habitatTreeIds.includes(t.treeId)).treeId);
    });
    await select(await gap());
    await press('#crop-button');
    check((await view()).areas[0].cropTreeIds.length === original.areas[0].cropTreeIds.length + 1,
      'a first new suggested Crop Tree is possible after load');
    await save('with-choice');
    // Simulate another client replacing the first slot using a real, differently marked Year 4 save.
    const changed = await view();
    const response = await api('../multi/save', { slot, replaceExisting: true, fence: {
      sessionId: changed.sessionId, source: changed.source, planStateRevision: changed.planStateRevision } });
    assert.ok(response.saved);
    await load(slot);
    check(/No earlier reading/.test(await comparison('R1-99')), 'a replaced slot cannot borrow readings even with the same seed and year');
    await click('#history-open');
    check(!await page.locator('#history-then-now [data-then-now="graph"]').count(), 'a mismatched slot cannot supply History');
    await click('#history-close');
    await load('with-choice');
    check(await comparison('R1-99') === readings.get('R1-99'), 'saving again after load keeps the original measurements');
    await select(await gap());
    await denied('#crop-button', /at most one new Crop Tree.*unmark/, 'blocked-crop');
    await select('R1-99');
  }

  async function pendingWarning() {
    const warning = page.locator('.tutorial-draft-warning');
    check(!await warning.count(), 'no draft warning after execution');
    const label = await page.evaluate(() => {
      const a = store.state.view.areas[1];
      return store.treeLabel(a.trees.find(t => t.isLiving && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId)).treeId);
    });
    await select(label);
    await page.locator('#add-reference').evaluate(button => button.scrollIntoView({ block: 'center' }));
    await press('#add-reference');
    await warning.waitFor();
    check(await page.evaluate(() => document.querySelector('#pane-tree').scrollTop === 0 &&
      document.querySelector('#insp-portrait').getBoundingClientRect().top >= document.querySelector('#pane-tree').getBoundingClientRect().top),
      'the pending tree and its portrait are back in view after an individual order');
    check(await onScreen(page, '.tutorial-draft-warning', { inside: '#learn-step' }) && /approve and execute.*clear/.test(await warning.innerText()), 'a real pending Fell shows the warning');
    await shot('draft-warning');
    await denied('#advance', /approve and execute.*clear/, 'blocked-draft');
    await press('#insp-remove');
    check(!await warning.count(), 'clearing the draft removes the warning');
    await click('#advance-more');
    await click('#skip-review');
    await page.locator('#skip-confirm').waitFor();
    // Simulate work arriving between preview and confirmation using the same real command as Fell this tree.
    await page.evaluate(async () => (await import('./multi/commands.js')).onAddReference());
    await page.waitForFunction(() => store.state.view.pending.length === 1 && !store.state.busy && !store.state.batch);
    await denied('#skip-confirm', /approve and execute.*clear/, 'blocked-confirm');
    await click('#workplan-open');
    await press('#approve');
    check(!await warning.count() && (await view()).approved, 'approval removes the draft warning');
    await page.waitForFunction(() => store.state.reviewPreview?.stopReason === 'WorkPlanOpen');
    await denied('#advance', /Execute or Cancel approved plan/, 'blocked-approved');
    await click('#advance-more');
    await denied('#skip-review', /Execute or Cancel approved plan/, 'blocked-approved-skip');
    assert.ok(!await page.locator('#consent-dialog').isVisible());
    check((await view()).source.ecologicalYear === 0 && (await view()).approved, 'keeping unexecuted work stays in Year 0');
  }

  async function cropByHand(half) {
    const label = await page.evaluate((side) => {
      const v = store.state.view, area = v.areas[0];
      const taken = new Set([...area.cropTreeIds, ...area.habitatTreeIds, ...v.pending.map((o) => o.treeId)]);
      return store.treeLabel(area.trees.find((t) => t.isLiving && t.isCropCandidate && !taken.has(t.treeId) && (t.zm < 20 ? 'second' : 'first') === side &&
        area.trees.filter((o) => area.cropTreeIds.includes(o.treeId)).every((o) => Math.hypot(o.xm - t.xm, o.zm - t.zm) > 3)).treeId);
    }, half);
    await select(label);
    await press('#crop-button');
    const rival = page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first();
    await rival.click();
    await press('#add-button');
    return label;
  }
  const overlay = async (kind, on) => {
    if (await page.locator('#overlays-panel').isHidden()) await click('#overlays-toggle');
    const button = '#cand-' + kind + '-toggle';
    if ((await page.locator(button).getAttribute('aria-pressed')) !== String(on)) await click(button);
    await click('#overlays-close');
  };
  // The finish button is the last thing on the card, under the shortcuts, hints and instructions, and can be clicked there.
  async function finishAtBottom(id) {
    const place = await page.evaluate(() => {
      const done = document.querySelector('#tutorial-half-done');
      const step = document.querySelector('#learn-step .tutorial-step');
      const after = ['.tutorial-rhythm', '.tutorial-stem-icons', '#tutorial-how', '.tutorial-why'].map((s) => step.querySelector(s)).filter(Boolean);
      return { last: step.lastElementChild.contains(done), below: step.querySelector('#tutorial-how') != null && after.every((n) => n.compareDocumentPosition(done) & Node.DOCUMENT_POSITION_FOLLOWING) };
    });
    check(place.last && place.below, id + ': the finish button is at the bottom of the card, below shortcuts and hints', place);
    check(await onScreen(page, '#tutorial-half-done', { inside: '#learn-step', timeout: 3000 }), id + ': the finish button can be seen and clicked without hunting for it at ' + width + 'x' + height);
  }

  // Watches every rendered frame: which designated Habitat Trees and how many suggested ones the stand draws, and on every third
  // frame the pixels of R1-122's ring on the canvas itself.
  const watchRings = () => page.evaluate(() => {
    const colour = ringColours.habitatGreen, want = [colour >> 16, (colour >> 8) & 255, colour & 255];
    window.frames = [];
    window.ringShare = (treeId, target = want, tolerance = 70) => {
      const d = diag(), h = [...d.management.habitat, ...d.management.candidates.habitat].find((t) => t.treeId === treeId);
      const t = store.state.view.areas.flatMap((a) => a.trees).find((x) => x.treeId === treeId);
      if (!h) return null;
      const canvas = document.querySelector('#view25d-host canvas'), box = canvas.getBoundingClientRect();
      const points = Array.from({ length: 72 }, (_, i) => d.projectWorldToClient(t.xm + h.radiusM * Math.cos(i * Math.PI / 36), h.overheadY, t.zm + h.radiusM * Math.sin(i * Math.PI / 36)));
      if (points.some((p) => p.clientX < box.left + 6 || p.clientX > box.right - 6 || p.clientY < box.top + 6 || p.clientY > box.bottom - 6)) return 'off';
      d.readCanvasPixels([points[0]]); // draws, so the buffer below is this frame's
      const gl = canvas.getContext('webgl2'), k = gl.drawingBufferWidth / box.width;
      const xs = points.map((p) => (p.clientX - box.left) * k), ys = points.map((p) => gl.drawingBufferHeight - (p.clientY - box.top) * k);
      const x0 = Math.floor(Math.min(...xs)) - 4, y0 = Math.floor(Math.min(...ys)) - 4, w = Math.ceil(Math.max(...xs)) + 5 - x0, tall = Math.ceil(Math.max(...ys)) + 5 - y0;
      const px = new Uint8Array(w * tall * 4);
      gl.readPixels(x0, y0, w, tall, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return points.filter((_, i) => {
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const o = ((Math.round(ys[i]) - y0 + dy) * w + Math.round(xs[i]) - x0 + dx) * 4;
          if (Math.hypot(px[o] - target[0], px[o + 1] - target[1], px[o + 2] - target[2]) < tolerance) return true;
        }
        return false;
      }).length / points.length;
    };
    const tick = () => {
      const d = diag(), m = d?.management;
      if (m && store.state.view) {
        const marked = store.state.view.areas.flatMap((a) => a.habitatTreeIds);
        const drawn = m.habitat.map((t) => t.treeId);
        window.frames.push({ act: window.act, missing: marked.filter((id) => !drawn.includes(id)), cand: m.candidates.habitat.length + m.candidates.crop.length,
          share: marked.includes('MA-A-0122') && window.frames.length % 3 === 0 ? ringShare('MA-A-0122') : null }); // reading pixels is slow
      }
      if (!window.stopRings) requestAnimationFrame(tick);
    };
    tick();
  });
  const act = async (name, work, settleMs = 500) => {
    await page.evaluate((n) => { window.act = n; }, name);
    await work();
    await idle();
    await page.waitForTimeout(settleMs);
  };
  // One action's frames: the suggested rings went to none and came back while their switch stayed on.
  const blinks = (frames) => {
    const acts = Map.groupBy(frames, (f) => f.act);
    return [...acts].filter(([, list]) => list[0].cand > 0 && list.at(-1).cand > 0 && list.some((f) => f.cand === 0)).map(([name]) => name);
  };

  async function ringChecks() {
    await overlay('habitat', true);
    await page.waitForFunction(() => diag().management.candidates.habitat.length > 0);
    await select('R1-122');
    // Close up from straight above, so a dash and its gap are several pixels long.
    // Overhead and the zoom keep the middle of the view where it is, so the card's own button brings the tree there first.
    await click('#view25d-overhead');
    await click('#tutorial-find-example');
    for (let i = 0; i < 4; i++) await click('#zoom-in');
    await page.waitForTimeout(900);
    await page.evaluate(() => { window.act = 'before'; });
    await watchRings();
    // Sample the softened green dashes blended over this canopy, not the opaque source material.
    const suggested = await page.evaluate(() => ({ share: ringShare('MA-A-0122', [86, 138, 84], 27), solid: [...new Set(diag().meshes.filter((m) => /habitat/.test(m.name)).map((m) => m.name))] }));
    await shot('suggested');
    await act('designate', () => press('#habitat-button'), 900);
    await page.evaluate(() => { window.act = 'settled'; });
    const designated = await page.evaluate(() => ringShare('MA-A-0122'));
    await shot('designated');
    await click('#view25d-overhead');
    await click('#zoom-fit');
    await page.waitForTimeout(700);
    check(suggested.share > .3 && suggested.share < .8, 'the suggested ring is broken into dashes on the canvas', suggested);
    check(designated > .95, 'the designated ring is one unbroken line on the canvas', designated);
    const meshes = await page.evaluate(() => diag().meshes.filter((m) => /habitat|crop-ring/.test(m.name)).map((m) => m.name));
    check(meshes.includes('mg-habitat-ring'), 'the designated ring has its own layer', meshes);
  }

  async function changeRack(index) {
    if (await page.evaluate(() => store.state.areaId) !== (await view()).areas[index].areaId) {
      await page.locator('#view25d-host').focus();
      await page.keyboard.press('e');
    }
    await page.waitForFunction(i => store.state.areaId === store.state.view.areas[i].areaId && !store.state.busy, index);
  }
  async function time(year, stage) {
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await page.waitForFunction(y => store.state.view.source.ecologicalYear === y && !store.state.busy, year);
    check((await view()).source.ecologicalYear === year, 'arrived at Year ' + year);
    if (stage) await page.getByRole('button', { name: 'Start Stage ' + stage, exact: true }).click();
  }
  async function visit(id, rack, stage, objective, observe) {
    await step(id);
    await changeRack(rack);
    if (!live) { await next(); return; }
    await click('#walk-rack');
    const walk = await openWalk(rack, stage, objective, observe);
    await walk.home();
  }
  async function ground() {
    await click('[data-lens-btn="regeneration"]');
    await click('#mode-cell');
    await click('#zoom-fit');
    await page.waitForFunction(() => !diag().camera.snap.animating);
    const point = await page.evaluate(() => {
      const area = store.state.view.areas.find(a => a.areaId === store.state.areaId);
      const ground = store.s4Area(area.areaId).ground;
      const d = diag();
      for (const cell of [...ground].sort((a,b) => b.lightIndex - a.lightIndex)) {
        const p = d.projectWorldToClient(area.extent.minXM + cell.centreU, cell.elevationM || 0, area.extent.minZM + area.extent.sideM - cell.centreV);
        if (!p || document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') continue;
        const hit = d.hitTestClientPoint(p.clientX, p.clientY);
        if (hit?.hitKind === 'ground' && hit.areaId === area.areaId &&
            area.trees.every(t => !t.isLiving || Math.hypot(t.xm - hit.xM, t.zm - hit.zM) >= 1.4)) return [p.clientX, p.clientY];
      }
    });
    assert.ok(point, 'unobstructed ground point');
    await page.mouse.click(...point);
    await page.waitForFunction(() => !!store.state.cellDetail?.cohorts);
    return point;
  }
  async function compareHalf(half) {
    await click('#workplan-open');
    await click('#plan-compare-toggle');
    await page.waitForFunction(() => store.state.planCompare?.proposal);
    const screen = await shot('compare-' + half);
    const rings = await page.evaluate(() => {
      const target = store.state.planCompare.proposal.targets.find(t => t.rackId === 'MA-B');
      const drawn = diag().management.extendPreview;
      const matches = (kind, ids) => {
        const trees = new Set(drawn[kind].filter(r => r.areaId === target.rackId).map(r => r.treeId));
        return drawn[kind].length === ids.length && ids.every(id => trees.has(id));
      };
      return { expected: target.cropTreeIds.length + target.habitatTreeIds.length + target.removals.length,
        drawn: drawn.crop.length + drawn.habitat.length + drawn.removal.length,
        match: matches('crop', target.cropTreeIds) && matches('habitat', target.habitatTreeIds) &&
          matches('removal', target.removals.map(r => r.treeId)),
        outline: document.querySelector('.tutorial-half-outline')?.dataset.half ?? 'none',
        tint: !!document.querySelector('.tutorial-reserved-half') };
    });
    check(rings.expected > 0 && rings.match && rings.outline === half && rings.tint === (half !== 'second'),
      'Compare with proposed draws ' + rings.drawn + '/' + rings.expected + ' Rack 2 rings and preserves Rack 1 markings (' + half + ')', rings);
    return screen;
  }

  async function finishCourse() {
    await overlay('crop', true);
    await select('R1-99');
    if (variant === 'browser' || variant === 'acts') {
      await click('#overlays-toggle');
      await shot('overlays');
      check(await onScreen(page, '#cand-crop-toggle', { inside: '#overlays-panel' }) &&
        await onScreen(page, '#cand-habitat-toggle', { inside: '#overlays-panel' }), 'both candidate switches are visible');
      await click('#overlays-close');
    }
    const start = (await view()).areas[0].trees.find(tree => tree.treeId === 'MA-A-0099');
    await panelFit('starter');
    if (variant === 'acts' || variant === 'browser') {
      await click('#tree-pruning');
      check(await onScreen(page, '#prune-status', { inside: '#pane-tree' }) &&
        await onScreen(page, '#prune-back', { inside: '#pane-tree' }), 'Pruning opens the existing lift and eligibility record');
      await click('#prune-back');
      check(await page.evaluate(() => document.activeElement.id === 'tree-pruning' && !document.querySelector('#pane-tree').scrollTop &&
        store.selectedId() === 'MA-A-0099'), 'Back to tree restores focus and the same five ranks');
    }
    const focus = async () => page.locator('#view25d-host').focus();
    await page.locator('#quick-id').focus();
    await page.keyboard.press('Tab');
    check(await page.evaluate(() => store.selectedId()) === 'MA-A-0099', 'Tab in a form keeps ordinary keyboard navigation');
    await focus();
    await page.keyboard.press('Tab');
    const candidates = await page.evaluate(() => diag().management.candidates.crop.filter(t => t.areaId === 'MA-A').map(t => t.treeId));
    const suggestion = await page.evaluate(() => store.selectedId());
    check(candidates.includes(suggestion) && suggestion !== 'MA-A-0099', 'Tab from a marked Crop Tree visits a visible suggestion');
    await page.keyboard.press('Shift+Tab');
    const previous = await page.evaluate(() => store.selectedId());
    check(candidates.includes(previous) && previous !== suggestion, 'Shift+Tab stays among unmarked suggestions');
    await select('R1-99');
    await focus();
    await page.waitForFunction(() => store.currentReport()?.targetTreeId === store.selectedId());
    const initial = (await view()).pending.length;
    await page.keyboard.press('Space');
    check((await view()).pending.length === initial, 'empty Space never submits');
    if (variant === 'acts' || variant === 'browser') {
      const firstSuggestion = await page.evaluate(() => store.treeLabel(diag().management.candidates.crop.find(t => t.areaId === 'MA-A').treeId));
      await select(firstSuggestion);
      await focus();
      await page.keyboard.press('Tab');
      const another = await page.evaluate(() => store.treeLabel(store.selectedId()));
      check(another !== firstSuggestion && !(await view()).areas[0].cropTreeIds.includes(await page.evaluate(() => store.selectedId())),
        'Tab on a suggestion visits another unmarked tree');
      await page.keyboard.press('Shift+Tab');
      check(await page.evaluate(() => store.treeLabel(store.selectedId())) === firstSuggestion, 'Shift+Tab reverses through suggestions');
      await select('R1-99');
    }
    await page.locator('.tutorial-half-outline[data-half="first"] polygon').waitFor();
    await shot('first-half');
    if (variant === 'acts') {
      await compareHalf('first');
      await click('[data-pane-button="tree"]');
    }
    await click('#tutorial-half-done');
    await step('walk-mark');
    if (variant === 'acts') {
      await compareHalf('none');
      await click('[data-pane-button="tree"]');
    }
    if (live) {
      await page.evaluate(() => diag().frameWorldPoint(11, 8, 24, { zoom: 1.7, polarDeg: 44, azimuthDeg: 27 }));
      const pose = () => page.evaluate(() => store.hooks.walkView());
      const before = await pose();
      if (variant === 'cancelled') {
        await click('#walk-rack'); await cancelWalk(0, 'replicate'); await click('#walk-dismiss');
        check(await stepNow() === 'walk-mark' && await page.locator('#tutorial-map-instead').isVisible(), 'cancelled second half offers retry and map route');
      }
      await click('#walk-rack');
      const walk = await openWalk(0, 'replicate');
      if (variant === 'acts') {
        check((await walk.rack()).trees.filter(t => t.cropTree).length === (await view()).areas[0].cropTreeIds.length,
          'the second walk opens with every confirmed Crop Tree');
        await soloCrop(walk, 'second', 1);
      }
      if (variant === 'fewer') {
        await page.reload();
        walks = 0;
        await page.locator('#walk-dialog').waitFor();
        await helpers();
      }
      await walk.home();
      const after = await pose();
      check(JSON.stringify(before) === JSON.stringify(after), 'exact angled camera after the second walk', { before, after });
      check(await stepNow() === 'walk-mark', 'even a changed walk requires an explicit finish');
    }
    await finishAtBottom('walk-mark');
    await page.locator('.tutorial-half-outline[data-half="second"] polygon').waitFor();
    if (live) {
      await shot('second-half-return');
      await click('#zoom-fit');
    }
    const screen = variant === 'acts' ? await compareHalf('second') : await shot('second-half');
    // Sample along the projected perimeter in Chromium's composited screenshot, including the gaps.
    const outline = await page.evaluate(async png => {
      const polygon = document.querySelector('.tutorial-half-outline polygon');
      const style = getComputedStyle(polygon);
      const canvas = document.createElement('canvas');
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      const ctx = canvas.getContext('2d');
      const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0));
      ctx.drawImage(await createImageBitmap(new Blob([bytes], { type: 'image/png' })), 0, 0);
      const pixels = ctx.getImageData(0, 0, innerWidth, innerHeight).data;
      const white = distance => {
        const p = polygon.getPointAtLength(distance).matrixTransform(polygon.getScreenCTM());
        const i = 4 * (Math.floor(p.y) * innerWidth + Math.floor(p.x));
        return p.x >= 0 && p.x < innerWidth && p.y >= 0 && p.y < innerHeight &&
          pixels[i] > 232 && pixels[i + 1] > 232 && pixels[i + 2] > 232;
      };
      let dashes = 0;
      for (let at = 0; at + 12 < polygon.getTotalLength(); at += 15) {
        if (white(at + 4) && !white(at + 12)) dashes++;
      }
      return { dashes, stroke: style.stroke, corners: polygon.points.length, tint: !!document.querySelector('.tutorial-reserved-half') };
    }, screen.toString('base64'));
    check(outline.corners === 4 && outline.dashes >= 6 && outline.stroke === 'rgb(255, 255, 255)' && !outline.tint,
      'white dashes visible on the open second half', outline);
    if (variant === 'acts') await click('[data-pane-button="tree"]');
    await click('#tutorial-half-done');
    await step('rack-overview');
    await page.locator('.tutorial-half-outline').waitFor({ state: 'detached' });
    await click('[data-pane-button="rack"]');
    const rackReadings = await page.locator('.rack-comparison').evaluate(table => {
      const rows = [...table.rows].map(row => [...row.cells].map(cell => cell.innerText));
      const expected = store.state.view.areas.map(a => [a.stand.livingCount, Math.round(a.stand.stemsPerHa),
        Number(a.stand.quadraticMeanDbhCm.toFixed(1)), Number(a.stand.basalAreaM2PerHa.toFixed(1)), a.cropTreeIds.length, a.habitatTreeIds.length]);
      const icon = document.querySelector('[data-pane-button="rack"] svg path');
      const tabs = document.querySelector('.view-tabs');
      const cells = [...table.querySelectorAll('th, td'), ...tabs.querySelectorAll(':scope > button')];
      if (tabs.scrollWidth > tabs.clientWidth + 1 || cells.some(cell => cell.scrollWidth > cell.clientWidth + 1))
        throw Error('Rack readings or tab labels overflow');
      return { rows, expected, icon: icon?.getBoundingClientRect().width, text: document.querySelector('#rack-readings').innerText };
    });
    assert.deepEqual(rackReadings.rows[0].slice(1), ['Rack 1', 'Rack 2']);
    for (const [i, values] of rackReadings.expected.entries())
      assert.deepEqual(rackReadings.rows.slice(1).map(row => parseFloat(row[i + 1].replaceAll(',', ''))), values);
    check(rackReadings.icon > 10 && /DBH.*1.3 m.*15–20%.*both racks/s.test(rackReadings.text) &&
      !/stems/i.test(rackReadings.text), 'Rack icon and both sets of measured readings with first thinning guide');
    await shot('rack-overview');
    await step('rack2-habitat');
    await changeRack(1);
    await overlay('habitat', true);
    await page.waitForFunction(() => diag().management.candidates.habitat.length > 0);
    const habitat = await page.evaluate(() => store.treeLabel(diag().management.candidates.habitat[0].treeId));
    if (variant === 'acts') {
      const suggestions = await page.evaluate(() => diag().management.candidates.habitat.map(t => store.treeLabel(t.treeId)));
      check(['R2-13', 'R2-60', 'R2-96'].every(id => suggestions.includes(id)), 'all three live Rack 2 habitat suggestions are visible', suggestions);
    }
    await select(variant === 'acts' ? 'R2-60' : habitat);
    if (variant === 'acts') check(/Coarse branching/i.test(await page.locator('#insp-form').innerText()), 'R2-60 shows the engine’s branching assessment');
    await press('#habitat-button');
    await step('rack2-thinning');
    await click('#extend-tab');
    await page.waitForFunction(() => store.state.extendTreatment?.preview && !store.state.extendTreatment.pending);
    const removals = await page.evaluate(() => store.state.extendTreatment.preview.targets[0]?.removals.length);
    await shot('extend');
    const target = page.locator('.extend-target .rack-snapshot').first();
    await target.scrollIntoViewIfNeeded();
    await shot('stand-snapshot');
    const cards = await page.evaluate(() => [...document.querySelectorAll('.extend-source-card, .extend-target')].map(card => {
      const rows = [...card.querySelectorAll('.rack-snapshot > div')];
      return { radius: getComputedStyle(card).borderRadius, counts: card.querySelectorAll('.extend-stats > .extend-stat').length,
        fields: rows.map(row => row.firstChild.innerText), fits: rows.every(row =>
          getComputedStyle(row).display === 'grid' && row.firstChild.getBoundingClientRect().right < row.lastChild.getBoundingClientRect().left &&
          row.lastChild.scrollWidth <= row.lastChild.clientWidth + 1) };
    }));
    check(cards.length === 2 && cards.every(c => c.radius !== '0px' && c.counts === 3 && c.fits &&
      c.fields.join() === 'Live mix,Trees/ha,Mean DBH,Soil moisture'), 'styled source and target cards with separated readings', cards);
    console.log('Rack 2 removals', removals);
    if (variant === 'browser') assert.equal(removals, 0, 'map-only sample exercises the manual route');
    if (removals) {
      await click('#extend-accept');
    } else {
      const marks = await page.evaluate(() => store.state.extendTreatment.preview.targets[0].cropTreeIds.length);
      check((variant !== 'browser' || marks > 0) && /Extend suggests no removals for Rack 2.*Check the crowns yourself/.test(await card()),
        'a preview with Crop marks but no removals gives manual guidance');
      const label = await page.evaluate(() => {
        const a = store.state.view.areas[1];
        return store.treeLabel(a.trees.find(t => t.isLiving && t.isCropCandidate && !a.habitatTreeIds.includes(t.treeId)).treeId);
      });
      await select(label);
      await press('#crop-button');
      await page.locator('input[data-draft]:enabled').first().click();
      await press('#add-button');
    }
    await step('thinning-execute');
    if (await page.locator('#pane-plan').isHidden()) await click('#workplan-open');
    await page.locator('#batch-prune[data-eligible]').waitFor();
    if (await page.locator('#batch-prune-queue').isEnabled()) {
      check(/Prune All Eligible Crop Trees/.test(await card()), 'optional pruning matches a live quote');
      await press('#batch-prune-queue');
    }
    // The list opens by itself now. A click would close it.
    if (!await page.locator('#pending-areas').isVisible()) await click('#pending-orders-summary');
    await shot('orders');
    const orderLayout = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#pending-areas .tree-order')];
      const columns = row => [...row.querySelectorAll(':scope > span,:scope > strong,summary,:scope > button')];
      const xs = row => columns(row).map(el => Math.round(el.getBoundingClientRect().left));
      const over = rows.filter(row => {
        const rect = row.getBoundingClientRect();
        return columns(row).some(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > rect.right + 1 ||
          el.getBoundingClientRect().height > rect.height || !el.innerText.trim());
      }).map(row => row.dataset.planRow);
      return { count: rows.length, racks: new Set(rows.map(r => r.dataset.area)).size, over,
        aligned: rows.every(row => JSON.stringify(xs(row)) === JSON.stringify(xs(rows[0]))),
        types: [...new Set(rows.map(r => r.querySelector('.order-kind').innerText))] };
    });
    check(orderLayout.racks === 2 && !orderLayout.over.length && orderLayout.aligned &&
      orderLayout.count === await page.evaluate(() => store.state.view.pending.length + store.state.stage4.pendingPrunes.length),
      'one aligned line per pending tree across both racks', orderLayout);
    const orders = page.locator('#pending-areas .tree-order');
    await orders.first().locator('summary').click();
    const detailWidth = await orders.first().evaluate(row => row.querySelector('details > div').getBoundingClientRect().width / row.getBoundingClientRect().width);
    check(detailWidth > .95 && await orders.first().locator('details > div').isVisible() && await orders.first().getByRole('button', { name: /Remove/ }).isEnabled(), 'order details and Remove available');
    await shot('details');
    console.log('pending order types', orderLayout.types.join(', '), 'detail width fraction', detailWidth);
    await orders.first().locator('summary').click();
    await orders.last().scrollIntoViewIfNeeded();
    await shot('other-rack');
    check(await onScreen(page, '#approve', { inside: '#pane-plan' }), 'approval stays visible while inspecting the end of the draft');
    await press('#approve');
    const launches = await page.evaluate(() => window.messages?.length ?? 0);
    await click('#execute');
    await step('advance1');
    check(seen.at(-2) === 'thinning-execute' && launches === await page.evaluate(() => window.messages?.length ?? 0),
      'execution goes directly to Advance without a walk');
    if (!live) {
      await pendingWarning();
      await press('#edit-approved');
      await select(await page.evaluate(() => store.treeLabel(store.state.view.pending[0].treeId)));
      await press('#insp-remove');
    }
    await time(4, 2);
    // Then vs. Now comes first, then the follow-up walk, then the Rack 1 check.
    await compareThenNow();
    await next();
    await step('follow-up');
    if (live) {
      for (const reload of variant === 'acts' ? [false, true] : [false]) {
        if (reload) {
          await page.reload();
          walks = 0;
          await throughIntroduction(page);
          await click('#start-resume');
          await helpers();
          await step('follow-up');
        }
        await changeRack(1);
        assert.equal(await page.locator('#walk-rack').innerText(), 'Walk Rack 1 in 3D');
        await click('#walk-rack');
        await page.waitForFunction(n => window.messages.length === n, ++walks);
        const context = await page.evaluate(() => ({
          message: window.messages.at(-1), active: store.state.areaId,
          record: JSON.parse(sessionStorage.getItem('ccf.multi.walk-active.v1')),
        }));
        assert.deepEqual(context.message, { type: 'ccf-walk-rack-3d', bridgeUrl: baseUrl + 'api/unity-bridge/',
          rackIndex: 0, observeOnly: false, walkKind: 'rack' });
        const reg = await api('walk');
        assert.deepEqual(reg.objective, { id: 's1-follow-up', title: 'Revisit your marked Crop Trees' });
        assert.deepEqual([reg.rackIndex, reg.mode, reg.walkKind, context.active], [0, 'mark', 'rack', 'MA-A']);
        assert.deepEqual([context.record.walkId, context.record.stage, context.record.rackIndex, context.record.year],
          [reg.walkId, 'follow-up', 0, 4]);
        check(reg.walkId && context.record.stage === 'follow-up', 'Rack 2 active → Year 4 Rack 1 follow-up registration and launcher fields, reload=' + reload);
        if (!reload && variant === 'acts') {
          await click('#walk-cancel');
          await click('#walk-dismiss');
          await step('follow-up');
        } else {
          const { leaseId } = await api('lock', {});
          const snapshot = await api('rack-snapshot?rack=0');
          assert.equal(snapshot.stand.year, 4);
          assert.deepEqual(snapshot.objective, reg.objective);
          await api('unlock', { leaseId });
          await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
          await idle();
          assert.equal(await page.evaluate(() => store.state.areaId), 'MA-A');
        }
      }
    } else {
      await changeRack(0);
      await select('R1-99');
      assert.equal(await stepNow(), 'follow-up');
      await next();
    }
    await step('rack1-check');
    assert.equal(await page.locator('#walk-rack').innerText(), 'Walk This Rack in 3D');
    await select('R1-99');
    async function compareThenNow() {
    await step('review');
    await changeRack(0);
    await select('R1-99');
    await panelFit('then-now');
    const now = (await view()).areas[0].trees.find(tree => tree.treeId === start.treeId);
    if (variant === 'browser') {
      await click('#insp-growth-heading');
      await page.waitForFunction(() => document.querySelector('#insp-growth').dataset.growthRows);
      check(/year 4/i.test(await page.locator('#insp-growth').innerText()), 'full growth record remains available');
      await click('#insp-growth-heading');
    }
    const comparison = await page.locator('#tree-comparison').innerText();
    check(comparison.includes('Year 0 → Year 4') && comparison.includes(start.dbhCm.toFixed(2) + ' → ' + now.dbhCm.toFixed(2)) &&
      comparison.includes(start.crownRadiusM.toFixed(3) + ' → ' + now.crownRadiusM.toFixed(3)), 'same-tree diameter and crown match both live years', comparison);
    if (variant === 'browser') await savedReview();
    assert.equal(await stepNow(), 'review');
    }
    if (variant === 'fewer') {
      const rival = page.locator('.comp-rows input[data-draft]:enabled:not(:checked)');
      await rival.first().click();
      await rival.first().click();
      await press('#add-button');
      check((await view()).pending.length === 2, 'two chosen follow-up rivals reach the draft');
      const gap = async () => page.evaluate(() => {
        const a = store.state.view.areas[0];
        return store.treeLabel(a.trees.find(t => t.isLiving && t.isCropCandidate && !a.cropTreeIds.includes(t.treeId) &&
          !a.habitatTreeIds.includes(t.treeId) && !store.state.view.pending.some(p => p.treeId === t.treeId)).treeId);
      });
      const before = (await view()).areas[0].cropTreeIds.length;
      await select(await gap());
      await press('#crop-button');
      await select(await gap());
      await denied('#crop-button', /at most one new Crop Tree.*unmark/, 'blocked-second');
      await idle();
      check((await view()).areas[0].cropTreeIds.length === before + 1, 'a second new follow-up Crop Tree is refused');
      await select('R1-99');
    }
    assert.equal(await stepNow(), 'rack1-check');
    await next();
    await step('wave2');
    if (variant === 'fewer') {
      await click('#extend-tab');
      await page.waitForFunction(() => store.state.extendTreatment?.preview && !store.state.extendTreatment.pending);
      check(await page.evaluate(() => store.state.extendTreatment.preview.targets.some(t => t.rackId === 'MA-B' && t.removals.length)),
        'follow-up offers a real sample for Rack 2');
      check(/review Rack 2 by hand/.test(await card()) && await page.locator('#extend-accept').isDisabled(),
        'an atomic preview cannot silently add more follow-up Crop Trees');
      await shot('follow-up-extend');
    } else check(/no new Rack 1 sample/.test(await card()), 'no-work route explains why there is no sample');
    assert.equal(await stepNow(), 'wave2');
    await next();
    await step('stand-scan'); await click('#workplan-open');
    await step('execute');
    if (variant === 'fewer') {
      check(!await page.locator('#tutorial-no-work').count(), 'no-work cannot bypass a draft');
      await click('#workplan-open');
      await press('#approve');
      await click('#execute');
    } else await click('#tutorial-no-work');
    await step('advance2');
    if (variant === 'cancelled') {
      const label = await page.evaluate(() => {
        const a = store.state.view.areas[0];
        return store.treeLabel(a.trees.find(t => t.isLiving && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId)).treeId);
      });
      await select(label);
      await press('#add-reference');
      await step('execute');
      check(!await page.locator('#tutorial-no-work').count(), 'new work invalidates a prior no-work decision');
      await press('#insp-remove');
      await click('#tutorial-no-work');
      await step('advance2');
    }
    await time(8, 3);
    await step('gap');
    await changeRack(0);
    await click('#overlays-toggle');
    await step('inspect-gap');
    await click('[data-overlay-choice="light"]');
    await click('#overlays-close');
    const point = await ground();
    await shot('ground');
    assert.equal(await stepNow(), 'inspect-gap');
    await next();
    await step('choose-planting');
    await click('#mode-plant');
    await page.mouse.click(...point);
    await page.selectOption('#plant-species', 'beech');
    await page.check('#plant-opt-shelter');
    await click('#plant-queue');
    await step('pin-beech');
    // Both orders on the Stand Map are valid, including when a desktop is attached.
    await changeRack(1);
    const second = await ground();
    await click('#mode-plant');
    await page.mouse.click(...second);
    await page.selectOption('#plant-species', 'beech');
    await click('#plant-queue');
    await step('review-plant-plan');
    await idle();
    if (await page.locator('#pane-plan').isHidden()) await click('#workplan-open');
    await press('#approve'); await click('#execute');
    await step('advance-regen');
    check(await page.evaluate(() => store.state.ecology.shelters.some(s => store.state.ecology.planted.some(t => s.juvenileId === t.juvenileId))), 'actual sheltered planting');
    await time(12);
    await step('inspect-young-trees');
    await changeRack(0);
    if (await page.locator('#pane-plan').isHidden()) await click('#workplan-open');
    check(await page.locator('#approve').isHidden() && await page.locator('#execute').isHidden() &&
      !await page.locator('#pending-areas .tree-order').count() && !/pending orders|ready to review/i.test(await page.locator('#plan-heading').innerText()),
      'opening Work Plan at Year 12 shows no stale planting work', await page.locator('#plan-heading').innerText());
    await click('#side-more'); await click('#side-more-menu [data-pane-button="trees"]');
    const juvenile = await page.evaluate(() => store.state.ecology.planted[0].juvenileId);
    await click('#planted-list [data-pj-select="' + juvenile + '"]');
    check(await page.locator('#pj-id').innerText() === juvenile && await page.locator('#pj-shelter-state').isVisible(),
      'Year 12 review opens the original sapling and shelter record');
    await shot('growth');
    assert.equal(await stepNow(), 'inspect-young-trees');
    await next();
    await page.getByRole('button', { name: 'Start Stage 4', exact: true }).click();
    await step('cycle-rhythm'); await click('#history-open');
    await click('#history-close');
    await step('structure');
    await click('#side-more'); await click('#side-more-menu [data-pane-button="details"]');
    await page.locator('#structure-heading').waitFor(); await shot('structure');
    assert.equal(await stepNow(), 'structure');
    await next();
    await step('independent'); await click('#tutorial-no-work');
    await step('cycle-review'); await time(16);
    await step('final-history'); await click('#history-open'); await click('#history-close');
    await visit('closing', variant === 'acts' ? 1 : 0, undefined, 's1-closing', true);
    await step('finish'); await next();
    await page.getByRole('button', { name: 'Continue in free play' }).waitFor();
    await shot('complete');
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')).lessons['s1-04-expanding-light'].completed), 'four stages completed after closing review');
  }

  try {
    if (process.env.CCF_BREAK === 'ring') await page.route('**/view25d/geometry.js*', async (route) => {
      const response = await route.fetch();
      const whole = await response.text();
      const broken = whole.replace('if (item.isHabitat && isStandingLiving) {', 'if (item.isHabitat && isStandingLiving && frame.selection?.id === item.treeId) {');
      assert.notEqual(broken, whole, 'the ring line to break');
      await route.fulfill({ response, body: broken });
    });
    if (live) await page.addInitScript(() => { window.messages = []; window.chrome.webview = { postMessage: (value) => window.messages.push(value) }; });
    await page.goto(url);
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);

    // Act 1: the opening walk of Rack 1.
    if (variant === 'acts' || variant === 'focused') {
      const walk = await openWalk(0, 'pocket');
      await walk.mark('MA-A-0099', 'CropTree');
      await walk.mark('MA-A-0093', 'PendingFell', 'MA-A-0099');
      await walk.mark('MA-A-0122', 'HabitatTree');
      await soloCrop(walk, 'first', 2);
      await soloCrop(walk, 'first', 1);
      await walk.home();
    } else if (variant === 'fewer') {
      const walk = await openWalk(0, 'pocket');
      await walk.mark('MA-A-0099', 'CropTree');
      await walk.mark('MA-A-0093', 'PendingFell', 'MA-A-0099');
      await walk.home();
    } else if (live) await cancelWalk(0, 'pocket');
    await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await helpers();
    if (!['acts', 'focused', 'fewer'].includes(variant)) {
      await step('look-around');
      if (live) await click('#walk-dismiss');
      else {
        await denied('#advance', /Finish the current step.*Pause/, 'blocked-early');
        await click('#advance-more');
        await denied('#advance-menu-year', /Finish the current step/, 'blocked-increment');
        await click('#advance-more');
        await denied('#skip-review', /Finish the current step/, 'blocked-skip');
      }
      await next();
      await step('crop');
      await select('R1-99');
      await press('#crop-button');
      await step('mark');
      if (variant === 'browser') { await panelFit('crop-panel'); await planLayouts(); }
      else {
        await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
        await press('#add-button');
      }
    }
    if (!['acts', 'focused'].includes(variant)) {
      await step('habitat');
      if (['rings', 'base'].includes(variant)) await ringChecks();
      else { await select('R1-122'); await press('#habitat-button'); }
      await step('solo-one');
      await select('R1-15');
      await press('#crop-button');
      await step('solo-two');
      const readings = await page.evaluate(() => [4, 11, 21, 60].map(id => {
        const tree = store.state.view.areas[0].trees.find(tree => store.treeLabel(tree.treeId) === 'R1-' + id);
        return [tree.dbhCm, tree.isCropCandidate, tree.timberQualityClass];
      }));
      console.log('Year 0 after R1-15, R1-4/11/21/60', JSON.stringify(readings));
      check(readings[0][1] && !readings[1][1] && !readings[2][1] && readings[3][1], 'coverage suggestions follow the engine after the starter marks');
      await select('R1-4');
      await press('#crop-button');
    }
    await step('marks-above');
    check(/gold rings.*green rings.*amber rings.*Click any marked tree/s.test(await card()) && !/R1-\d+|Show me how/.test(await card()) &&
      !await page.locator('#tutorial-show-how, .mark-check-pin').count(), 'ring guide without an ID list, toggle or duplicate check');
    await shot('marks-above');
    await next();
    await step('competitor-icons');
    await click('#tutorial-continue');
    await step('rack1-framework');
    await finishAtBottom('rack1-framework');
    if (['rings', 'base'].includes(variant)) {
      // Clicks, toggles and marks with both rings on the map. Every frame is recorded.
      await act('overlay habitat', () => overlay('habitat', true));
      for (const label of ['R1-99', 'R1-113', 'R1-122']) await act('select ' + label, () => select(label));
      await act('habitat off', () => overlay('habitat', false));
      await act('crop on', () => overlay('crop', true));
      const spot = await page.evaluate(() => { const b = document.querySelector('#view25d-host canvas').getBoundingClientRect(); return { x: b.x + b.width * .5, y: b.y + b.height * .45 }; });
      for (const [dx, dy] of [[0, 0], [60, 40], [-80, 30], [20, -60]]) await act('click the map ' + dx + ',' + dy, () => page.mouse.click(spot.x + dx, spot.y + dy), 300);
      await act('mark a Crop Tree', () => cropByHand('first'), 900);
      await act('mark another', () => cropByHand('first'), 900);
      const panel = async (n) => { if (await page.locator('#overlays-panel').isHidden()) await click('#overlays-toggle'); await page.locator('#overlays-panel .overlay-choices button:visible').nth(n).click(); };
      for (const n of [1, 2, 3, 0]) await act('ground overlay ' + n, () => panel(n));
      await act('close overlays', () => click('#overlays-close'));
      await act('overhead', () => click('#view25d-overhead'), 900);
      await act('angled', () => click('#view25d-overhead'), 900);
      await act('crown opacity', () => click('#view25d-crown-opacity'));
      await act('crown opacity back', () => click('#view25d-crown-opacity'));
      await act('Work Plan', () => click('#workplan-open'));
      await act('Tree tab', () => click('[data-pane-button="tree"]'));
      await shot('rings-after');
      const frames = await page.evaluate(() => { window.stopRings = true; return window.frames; });
      const drawn = frames.filter((f) => typeof f.share === 'number');
      const lost = frames.filter((f) => f.missing.length);
      const broken = drawn.filter((f) => f.act !== 'designate' && f.share < .9);
      check(frames.length > 60 && !lost.length, 'on every one of ' + frames.length + ' rendered frames each designated Habitat Tree has its ring', lost.slice(0, 5));
      check(drawn.length > 30 && !broken.length, 'and on all ' + drawn.length + ' frames sampled with R1-122 in view the ring is really there in the pixels', broken.slice(0, 5));
      check(!blinks(frames).length, 'no action makes the suggested rings blink off and on again', blinks(frames));
      const now = await page.evaluate(() => diag().management);
      check(now.candidates.crop.length > 0, 'the suggested rings are still up at the end');
      await overlay('habitat', true);
      await click('#map-key-toggle');
      const key = await page.locator('#map-key-panel').innerText();
      check(/Habitat · H|Habitat Tree · H/.test(key) && /Habitat cand/.test(key), 'the Map Key lists both Habitat rings by name', key);
      await shot('map-key');
      await click('#map-key-toggle');
    }

    if (variant === 'focused') await playtestFixes({ page, check, shot, step, card, next, click, view, idle, select, press, overlay, openWalk });
    else if (!['rings', 'base'].includes(variant)) await finishCourse();
    check(errors.length === 0, 'no console, page, HTTP or CSP errors', errors);
  } catch (error) {
    failed.push('run: ' + error.message);
    console.log(error.stack.replaceAll(process.cwd(), '.').replaceAll(baseUrl, '[session]'));
    console.log('step', await stepNow().catch(() => null), (await card().catch(() => '')).slice(0,500));
    await shot('failure').catch(() => {});
    console.log('errors', errors);
  } finally {
    await browser.close();
  }
}, {});
console.log(`${width} ${variant}: ${passed} passed, ${failed.length} failed`);
if (failed.length) process.exitCode = 1;
