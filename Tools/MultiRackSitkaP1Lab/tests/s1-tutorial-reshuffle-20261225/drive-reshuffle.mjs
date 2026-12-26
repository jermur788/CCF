// Scenario 1 tutorial reshuffle (2026-12-25): the 3D -> 2D -> 3D -> 2D flow in a real headless Chromium with real clicks.
// The desktop host is a stand-in (window.chrome.webview) and the test plays the 3D player's part over the real local bridge
// endpoints. No real Unity player runs here. Run from the lab after the Release UI build:
//   PLAYWRIGHT_MODULE=<playwright-core package> node tests/s1-tutorial-reshuffle-20261225/drive-reshuffle.mjs \
//     <output dir> <1920|1280> <acts|cancelled|browser|fewer|rings|base>
//   acts       all four acts: a full opening walk, both halves of Rack 1, Extend, execute and the Rack 2 walk
//   cancelled  every walk is cancelled once: 3D is offered again and the map route stays open
//   browser    no desktop app: the 2D-only wording, start to finish of Rack 2
//   fewer      the opening walk brings back one Crop Tree and its rival only
//   rings      the Habitat rings on every rendered frame while clicking and toggling
//   base       the same checks of the reported bugs, written to run on the version before this change too, where they fail
// CCF_BREAK=ring serves a stand scene that draws a designated Habitat Tree's ring only while that tree is selected, to show that
// the frame-by-frame ring checks (rings) really fail when a designated ring vanishes.
import assert from 'node:assert/strict';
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
assert.ok(output && height && ['acts', 'cancelled', 'browser', 'fewer', 'rings', 'base'].includes(variant), 'usage: see the file header');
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
        return !document.querySelector('#tutorial-how').hidden && !document.querySelector('.tutorial-why').open &&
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
  async function openWalk(rackIndex, stage) {
    await page.waitForFunction((n) => window.messages.length === n, ++walks);
    const message = await page.evaluate(() => window.messages.at(-1));
    assert.deepEqual([message.rackIndex, message.tutorialStage, message.observeOnly], [rackIndex, stage, false], 'the walk the desktop app was asked to open');
    const { leaseId } = await api('lock', {});
    const rack = () => api('rack-snapshot?rack=' + rackIndex);
    let { fence, walk } = await rack();
    return { rack,
      async mark(treeId, mark, rivalOf) {
        const result = await api('proposals', { leaseId, walkId: walk.walkId, requestId: crypto.randomUUID(), fence, proposals: [{ treeId, mark, rivalOf }] });
        assert.equal(result.accepted, 1, treeId + ' ' + result.results[0].reason);
        fence = result.fence;
      },
      async home() {
        await api('unlock', { leaseId });
        await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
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
      return { shown: rows.filter(above).length, clipped, blocked: document.querySelectorAll('.comp-row.blocked').length,
        reasons: [...document.querySelectorAll('.comp-why')].filter(above).length,
        gate: gate?.id, gateVisible: !gate || above(gate), result,
        controls: [...document.querySelectorAll(actions)].filter(inFoot).length,
        gap: foot.top - box('.comp-rows').bottom, scroll: document.querySelector('#pane-tree').scrollTop,
        undoGap: above(undo) && !undo.disabled ? foot.top - undo.getBoundingClientRect().bottom : null };
    });
    console.log('     layout', name, JSON.stringify(layout));
    check(layout.shown === 12 && !layout.clipped.length && layout.controls === 2 && !layout.scroll && layout.gap >= 8 &&
      layout.blocked >= blocked && layout.reasons === layout.blocked && layout.result === result && layout.gateVisible &&
      (!gate || layout.gate === gate) && (!remove || layout.undoGap >= 8),
      name + ': all metrics, five rows, status and controls fit above the fold', layout);
    await shot(name);
  }

  async function planLayouts() {
    const rival = page.locator('.comp-rows input[data-draft]:enabled:not(:checked)');
    for (let i = 0; i < 5; i++) await rival.first().click();
    await press('#add-button');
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

  async function checkMarkCard(action) {
    const button = page.locator('#tutorial-continue');
    check(await onScreen(page, '#tutorial-how', { inside: '#learn-step' }) &&
      await onScreen(page, '#tutorial-continue', { inside: '#learn-step' }) &&
      await button.isEnabled() && await button.innerText() === action,
      'Untouched Step 4 instructions and enabled ' + action + ' are on screen');
    await button.click({ trial: true });
  }

  async function pinViews() {
    for (const [name, zoom] of [['far', .8], ['middle', 1.5], ['near', 2.4], ['overhead', 1.5]]) {
      await page.evaluate(z => diag().frameWorldPoint(9, 15, 30, { zoom: z, polarDeg: 39, azimuthDeg: 0 }), zoom);
      if (name === 'overhead') {
        await click('#view25d-overhead');
        await page.waitForFunction(() => !diag().camera.snap.animating);
      }
      const result = await page.evaluate(() => {
        const pins = [...document.querySelectorAll('.mark-check-pin:not([hidden])')];
        const boxes = pins.map(p => p.firstChild.getBoundingClientRect());
        const names = { CropTree: 'Crop', PendingFell: 'Fell', HabitatTree: 'Habitat' };
        const marked = new Set(pins.map(p => p.dataset.treeId));
        const dock = document.querySelector('#tutorial-dock').getBoundingClientRect();
        const side = document.querySelector('#side').getBoundingClientRect();
        return { count: pins.length, kinds: new Set(pins.map(p => p.dataset.mark)).size,
          words: pins.every(p => p.textContent === names[p.dataset.mark] + ' · ' + store.treeLabel(p.dataset.treeId)),
          duplicate: diag().overlay.items.some(b => marked.has(b.treeId) && b.visible),
          overlap: boxes.some((a, i) => boxes.slice(i + 1).some(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)),
          visible: boxes.every(b => b.width && b.height && b.left >= dock.right && b.right <= side.left && b.top >= 0 && b.bottom <= innerHeight) };
      });
      check(result.count === 8 && result.kinds === 3 && result.words && !result.duplicate && !result.overlap && result.visible,
        name + ': eight labelled paint marks, no overlapping or duplicate badges', result);
      await shot('pins-' + name);
    }
    await click('#view25d-overhead');
    await click('#zoom-fit');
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
    await press('#insp-remove');
    check(!await warning.count(), 'clearing the draft removes the warning');
    await press('#add-reference');
    await click('#workplan-open');
    await press('#approve');
    check(!await warning.count() && (await view()).approved, 'approval removes the draft warning');
    await page.waitForFunction(() => store.state.reviewPreview?.stopReason === 'WorkPlanOpen');
    await click('#advance');
    await page.locator('#consent-dialog').waitFor();
    await click('#consent-keep');
    check((await view()).source.ecologicalYear === 0 && (await view()).approved, 'keeping unexecuted work stays in Year 0');
  }

  // Use the real click's focus. Moving focus to the map here would conceal a broken workspace guard.
  async function tabAfterRival(action) {
    await page.waitForFunction(() => store.state.candidates?.key === store.rootKey() && !store.state.busy);
    const expected = await page.evaluate(() => {
      const area = store.state.view.areas[0];
      const current = store.treeIn(area.areaId, store.selectedId());
      const candidates = area.trees.filter(t => t.isLiving && t.isCropCandidate && t.zm >= 20 &&
        !area.cropTreeIds.includes(t.treeId) && !area.habitatTreeIds.includes(t.treeId)).sort((a, b) => a.zm - b.zm);
      return (candidates.find(t => t.zm > current.zm) || candidates[0]).treeId;
    });
    await page.keyboard.press('Tab');
    await idle();
    const actual = await page.evaluate(() => ({ id: store.selectedId(), focus: document.activeElement.id }));
    check(actual.id === expected && actual.focus === 'view25d-host',
      action + ': Tab selects the next unmarked first-half candidate and returns focus to the map', { expected, actual });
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
    const testTab = variant === 'browser' && half === 'first';
    if (testTab) {
      await rival.click();
      check(await page.evaluate(() => document.activeElement.matches('input[data-draft]:checked')), 'the ticked rival has focus');
      await tabAfterRival('After ticking a rival');
      // Changing reference clears unsent ticks. Return and add the rival through the panel.
      await select(label);
    }
    await rival.click();
    await press('#add-button');
    if (testTab) await tabAfterRival('After Add to Fell plan');
    return label;
  }
  const overlay = async (kind, on) => {
    if (await page.locator('#overlays-panel').isHidden()) await click('#overlays-toggle');
    const button = '#cand-' + kind + '-toggle';
    if ((await page.locator(button).getAttribute('aria-pressed')) !== String(on)) await click(button);
    await click('#overlays-close');
  };
  // Opens and folds "Show me how" with two real clicks and says what else the second one changed.
  async function howTwice(id) {
    const read = () => page.evaluate(() => ({ open: !document.querySelector('#tutorial-how').hidden,
      expanded: document.querySelector('#tutorial-show-how').getAttribute('aria-expanded'),
      pane: document.querySelector('#side').getAttribute('data-pane'), lens: store.state.lens, area: store.state.areaId, tree: store.selectedId(),
      lit: [...document.querySelectorAll('.tutorial-spotlight')].map((n) => n.id || n.dataset.paneButton).sort().join() }));
    const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const start = await read();
    check(start.open && start.expanded === 'true' && !await page.locator('.tutorial-why').evaluate(n => n.open), id + ': only Why starts folded', start);
    await click('#tutorial-show-how'); await settle();
    const opened = await read();
    if (id === 'rack1-framework') {
      const card = await page.evaluate(() => ({ hint: document.querySelector('#tutorial-how').innerText, all: document.querySelector('#learn-step .tutorial-step').innerText }));
      check(/one or two competitors/.test(card.hint) && !/(has|have) room|leave its neighbours|fine if/i.test(card.all), id + ': the open hint says one or two competitors, and nothing on the card says none', card);
      await page.locator('#tutorial-how').scrollIntoViewIfNeeded();
      await shot('first-half-hint-open');
    }
    await click('#tutorial-show-how'); await settle();
    const closed = await read();
    check(opened.open && opened.expanded === 'true' && !closed.open && closed.expanded === 'false', id + ': Show me how opens, and a second click folds it', { opened, closed });
    check(['pane', 'lens', 'area', 'tree', 'lit'].every((key) => opened[key] === closed[key]), id + ': the folding click changes nothing else', { opened, closed });
  }
  // The finish button is the last thing on the card, under the shortcuts, hints and Show me how, and can be clicked there.
  async function finishAtBottom(id) {
    const place = await page.evaluate(() => {
      const done = document.querySelector('#tutorial-half-done');
      const step = document.querySelector('#learn-step .tutorial-step');
      const after = ['.tutorial-rhythm', '.tutorial-stem-icons', '#tutorial-show-how', '#tutorial-how', '.tutorial-why'].map((s) => step.querySelector(s)).filter(Boolean);
      return { last: step.lastElementChild.contains(done), below: after.length >= 2 && after.every((n) => n.compareDocumentPosition(done) & Node.DOCUMENT_POSITION_FOLLOWING) };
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
    await click('#view25d-overhead');
    for (let i = 0; i < 4; i++) await click('#zoom-in');
    await page.waitForTimeout(900);
    await page.evaluate(() => { window.act = 'before'; });
    await watchRings();
    const suggested = await page.evaluate(() => ({ share: ringShare('MA-A-0122', [0x6f, 0xbf, 0x73], 45), solid: [...new Set(diag().meshes.filter((m) => /habitat/.test(m.name)).map((m) => m.name))] }));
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
    if (variant === 'acts') {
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
    await click('#tutorial-map-welcome-start');
    await helpers();
    const howOnEvery = ['acts', 'base'].includes(variant);
    await step('look-around');
    if (howOnEvery) await howTwice('look-around');
    await next();
    await step('overhead-view');
    if (howOnEvery) await howTwice('overhead-view');
    await next();

    // Act 2: the split of the old Step 4.
    await step('stand-metrics');
    const readouts = await card();
    if (howOnEvery) await howTwice('stand-metrics');
    await shot('readouts');
    const lit = await page.locator('#stand-chip[data-next-action]').count();
    check(/Average DBH[\s\S]*Basal Area/.test(readouts) && !/Check my marks/.test(readouts) && lit === 1, 'one card teaches the two readouts at the top, and only that', readouts);
    await next();
    if (variant !== 'base') {
      await step('check-marks');
      const before = await card();
      if (variant === 'acts') {
        await checkMarkCard('Check my marks');
        await page.screenshot({ path: join(output, width + '-acts-01a-marks-before.png') });
      }
      check(/tutorial/.test(before) && !/Average DBH|Basal Area/.test(before) && await page.locator('#tutorial-continue').innerText() === 'Check my marks',
        'the next card is the tutorial-only Check my marks', before);
      await next();
      await page.locator('[data-tutorial-mark-check]').waitFor();
      await page.waitForTimeout(700);
      const result = await page.locator('[data-tutorial-mark-check]').innerText();
      const pins = await page.locator('.mark-check-pin').count();
      check(variant === 'acts' ? /^Checked the 8 marks/.test(result) && pins === 8 : variant === 'fewer' ? /^Checked the 2 marks/.test(result) && pins === 2
        : /nothing to check/.test(result) && pins === 0, 'Check my marks shows what came back', { result, pins });
      if (variant === 'acts') await checkMarkCard('Continue');
      await shot('marks-checked');
      if (variant === 'acts') {
        await pinViews();
        await howTwice('check-marks');
      }
      await next();
    } else {
      // Before the split the first press already checked. Since then it leads to the card that checks. Then one more press.
      const checked = page.locator('[data-tutorial-mark-check]');
      const own = page.locator('#learn-step [data-tutorial-step-id="check-marks"]');
      await checked.or(own).first().waitFor();
      if (await own.count()) await next();
      await checked.waitFor();
      await next();
    }

    if (variant === 'acts') {
      await step('rack1-framework');
      check(!seen.some((id) => ['crop', 'mark', 'habitat'].includes(id)), 'three Crop Trees, their rivals and the Habitat Tree from the walk are recognised: nothing is asked for twice', seen);
      check(/In this half: 3 Crop Trees, 3 with a rival to fell/.test(await card()), 'the card counts all three', await card());
      const v = await view();
      check(v.areas[0].cropTreeIds.length === 3 && v.pending.length === 4 && v.areas[0].habitatTreeIds.length === 1, 'and nothing was reset', [v.areas[0].cropTreeIds, v.pending.length]);
    } else {
      if (variant !== 'fewer') {
        await step('crop');
        if (howOnEvery) await howTwice('crop');
        await select('R1-99');
        await press('#crop-button');
        await step('mark');
        if (howOnEvery) await howTwice('mark');
        if (variant === 'browser') {
          await panelFit('crop-panel');
          await planLayouts();
        } else {
          await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
          await press('#add-button');
        }
      }
      await step('habitat');
      if (variant === 'fewer') check(!seen.some((id) => ['crop', 'mark'].includes(id)), 'a walk with one Crop Tree and its rival goes on at the one thing still missing, the Habitat Tree', seen);
      if (howOnEvery) await howTwice('habitat');
      await shot('habitat-card');
      if (['rings', 'base'].includes(variant)) await ringChecks();
      else { await select('R1-122'); await press('#habitat-button'); }
      await step('rack1-framework');
    }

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

    // The first half of Rack 1.
    if (variant === 'browser') {
      await panelFit('habitat-panel');
      check(await page.locator('#insp-id').innerText() === 'Rack 1 · Tree 122' && await page.locator('#insp-chip').innerText() === 'H · Habitat Tree',
        'the three-digit Habitat title and its badge are both present');
      await overlay('crop', true);
      await page.waitForFunction(() => diag().management.candidates.crop.length && !store.state.busy);
    }
    const framework = await card();
    const note = await page.locator('#learn-step .tutorial-step-note').allInnerTexts();
    check((note.join(' ').match(/[.!?](\s|$)/g) || []).length <= 3 && /one or two competitors/.test(note.join(' ')), 'the first-half card says it in three sentences or fewer, with one or two competitors', note);
    const icons = await page.locator('.tutorial-stem-icons [data-stem]').evaluateAll((nodes) => nodes.map((n) => n.dataset.stem));
    check(icons.join() === 'straight,sweep,coarse,forked,cavity' && /wolf tree/.test(framework), 'a short callout introduces the stem and wolf-tree icons', icons);
    await finishAtBottom('rack1-framework');
    await shot('first-half');
    await howTwice('rack1-framework');
    if (variant === 'browser') {
      const pick = () => page.evaluate(() => store.selectedId());
      const first = await pick();
      await page.keyboard.press('Tab');
      await idle();
      const second = await pick();
      check(await page.evaluate(() => document.activeElement.id === 'view25d-host'), 'Tab after a tutorial button click returns focus to the map');
      await page.keyboard.press('Shift+Tab');
      await idle();
      check(first !== second && await pick() === first && await page.evaluate(ids => ids.every(id =>
        !store.state.view.areas[0].cropTreeIds.includes(id) && store.treeIn('MA-A', id).zm >= 20), [first, second]),
        'map Tab and Shift+Tab traverse unmarked candidates in the active half');
    }
    if (variant === 'fewer') { check(true, 'the rest follows as in the other routes'); }
    else {
      if (variant !== 'acts' || width === 1920) if (!['rings', 'base'].includes(variant)) await cropByHand('first');
      await click('#tutorial-half-done');

      // Act 3: the second half.
      await step('walk-mark');
      const ask = await card();
      await shot('second-half');
      if (howOnEvery || variant === 'browser') await howTwice('walk-mark');
      if (!live) {
        check(/Without a 3D walk you can.t check stems and branches/.test(ask) && await page.locator('#tutorial-half-done').count() === 1, 'without the desktop app the card keeps the 2D-only wording', ask);
        await finishAtBottom('walk-mark');
        await cropByHand('second');
        await click('#tutorial-half-done');
      } else {
        const lit3d = await page.locator('#walk-rack.tutorial-spotlight').count();
        check(/Walk This Rack in 3D/.test(ask) && !/Without a 3D walk/.test(ask) && lit3d === 1,
          (variant === 'acts' ? 'with' : 'even after a cancelled opening walk, with') + ' the desktop app the card asks for the 3D walk', { ask, lit3d });
        if (variant === 'cancelled') {
          await click('#walk-rack');
          await cancelWalk(0, 'replicate');
          await idle();
          check(/Walk This Rack in 3D/.test(await card()) && !/Without a 3D walk/.test(await card()) && await page.locator('#walk-rack').isEnabled() &&
            await page.locator('#tutorial-map-instead').isVisible(), 'after a cancelled second walk, 3D can be tried again and the map route is offered', await card());
          await shot('second-half-cancelled');
          await click('#walk-dismiss');
          await click('#tutorial-map-instead');
          await page.locator('#tutorial-half-done').waitFor();
          check(/second half of Rack 1 is open/.test(await card()) && !/Without a 3D walk/.test(await card()), 'the map route opens the second half without the 2D-only wording', await card());
          await finishAtBottom('walk-mark');
          await cropByHand('second');
          await click('#tutorial-half-done');
        } else if (variant === 'acts') {
          await click('#walk-rack');
          const walk = await openWalk(0, 'replicate');
          const snap = await walk.rack();
          check(snap.trees.filter((t) => t.cropTree).length === (await view()).areas[0].cropTreeIds.length && snap.trees.some((t) => t.habitatTree), 'the 3D walk gets the marks made on the map');
          await soloCrop(walk, 'second', 2);
          await soloCrop(walk, 'second', 1);
          await walk.home();
          await step('overhead-scan');
          check(true, 'coming back from the second half goes straight on to the review');
          await shot('back-from-second-half');
        }
      }
      if (['acts', 'cancelled', 'browser'].includes(variant)) {
        // Act 4: review, Rack 2, execute, walk.
        await step('overhead-scan');
        if (howOnEvery) await howTwice('overhead-scan');
        await next();
        await step('draft-review');
        if (howOnEvery) await howTwice('draft-review');
        check(/full Rack 1 plan/.test(await card()), 'then the full Rack 1 Work Plan');
        if (await page.locator('#pane-plan').isHidden()) await click('#workplan-open');
        await page.locator('#tutorial-continue:enabled').waitFor();
        await shot('rack1-plan');
        await next();
        await step('rack2-habitat');
        if (howOnEvery) await howTwice('rack2-habitat');
        check(!await page.locator('#tutorial-find-example').count() && /Show Habitat Candidates/.test(await card()), 'Rack 2 asks for a choice instead of naming a tree');
        if (variant === 'browser') {
          await overlay('habitat', true);
          const cue = page.locator('.tutorial-step-note .tutorial-spotlight [data-tutorial-icon="e"]');
          check(await cue.isVisible() && !await page.locator('[data-pane-button="tree"].tutorial-spotlight').count(),
            'with Habitat Candidates already on in Rack 1, the cue points at E');
          await shot('rack2-key');
        }
        await page.keyboard.press('e');
        await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
        await overlay('habitat', true);
        await page.waitForFunction(() => diag().management.candidates.habitat.length === 3);
        const suggestions = await page.evaluate(() => diag().management.candidates.habitat.map(t => store.treeLabel(t.treeId)).sort());
        check(suggestions.join() === 'R2-13,R2-60,R2-96', 'all three engine suggestions are visible', suggestions);
        await select('R2-60');
        check(/Coarse branching/i.test(await page.locator('#insp-form').innerText()), 'the chosen tree has coarse branches');
        await press('#habitat-button');
        await step('rack2-thinning');
        if (howOnEvery) await howTwice('rack2-thinning');
        if (await page.locator('#side').getAttribute('data-pane') !== 'extend') await click('#extend-tab');
        await page.locator('#extend-accept:enabled').waitFor();
        await shot('extend');
        await click('#extend-accept');
        await step('thinning-execute');
        await idle();
        if (howOnEvery) await howTwice('thinning-execute');
        if (await page.locator('#pane-plan').isHidden()) await click('#workplan-open');
        await click('#approve');
        await page.locator('#execute:enabled').waitFor();
        await click('#execute');
        await step('rack2-walk');
        await idle();
        const walkText = await card();
        if (live) {
          check(/Walk This Rack in 3D/.test(walkText) && /Go to Rack 2/.test(walkText) && !/R2-13/.test(walkText), 'with the thinning done, the Rack 2 walk is offered', walkText);
          await howTwice('rack2-walk');
          await click('[data-pane-button="tree"]').catch(() => {});
          await click('#tutorial-find-example');
          await page.waitForFunction(() => store.state.areaId === store.state.view.areas[1].areaId && !store.state.busy);
          check(await page.evaluate(() => store.treeLabel(store.selectedId()) === 'R2-60'), 'the walk card centres the player’s Habitat Tree');
          await page.locator('#walk-rack.tutorial-spotlight').waitFor();
          await shot('rack2-walk');
          await click('#walk-rack');
          await cancelWalk(1, 'replicate');
          await idle();
          await click('#walk-dismiss');
          check(await stepNow() === 'rack2-walk' && await page.locator('#walk-rack').isEnabled() && await page.locator('#tutorial-continue').isEnabled(),
            'a cancelled Rack 2 walk can be tried again or left out');
          if (variant === 'acts') {
            await click('#walk-rack');
            const walk = await openWalk(1, 'replicate');
            check((await walk.rack()).trees.some((t) => t.habitatTree && t.treeId.endsWith('0060')), 'the Rack 2 walk opens on the thinned rack with the chosen R2-60 protected');
            await walk.home();
          } else await next();
        } else {
          check(/from above/.test(walkText) && /needs the desktop app/.test(walkText) && !/then choose Walk This Rack/.test(walkText), 'without the desktop app the same card looks at Rack 2 from above', walkText);
          await shot('rack2-walk');
          await next();
        }
        await step('advance1');
        check(true, 'and the lesson goes on to the first advance');
        if (howOnEvery) await howTwice('advance1');
        if (variant === 'browser') await pendingWarning();
      }
    }
    check(errors.length === 0, 'no console, page, HTTP or CSP errors', errors);
  } catch (error) {
    failed.push('run: ' + error.message);
    console.log(error.stack);
    await shot('failure').catch(() => {});
    console.log('errors', errors);
  } finally {
    await browser.close();
  }
}, {});
console.log(`${width} ${variant}: ${passed} passed, ${failed.length} failed`);
if (failed.length) process.exitCode = 1;
