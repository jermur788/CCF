// Run from the lab after the Release UI build. Only the desktop message receiver is simulated.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { snapshotOnScreen } from '../shared/on-screen.mjs';
import { applyOpeningMutant, beginFromBriefing, passFirstCard, returnToast, throughIntroduction,
  toastGone } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
export async function play({ url, baseUrl }, width, height, live, output, continueScenario) {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const name = width + '-' + (live ? 'bridge' : 'browser');
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(45000);
  const errors = [];
  const registrations = [];
  let snapshots = 0;
  page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text())) errors.push(m.text());
  });
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/unity-bridge/walk')) registrations.push(r.postDataJSON());
    if (r.url().endsWith('/unity-bridge/rack-snapshot?rack=0')) snapshots++;
  });
  const shot = async label => {
    await page.screenshot({ path: join(output, name + '-' + label + '.png') });
    if (label !== 'failure') await fit(label);
  };
  const click = selector => page.locator(selector).click();
  async function step(id) {
    await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
    console.log(name, 'step', id);
    await fit(id);
  }
  async function fit(id) {
    const problems = await page.evaluate(() => {
      const bad = [];
      const doc = document.documentElement;
      if (doc.scrollWidth > innerWidth || document.body.scrollWidth > innerWidth ||
          doc.scrollHeight > innerHeight || scrollX || scrollY) bad.push('page');
      // These panes can scroll vertically. Their text and badges must fit across.
      const selectors = ['#learn-step', '#history-then-now', '#history-detail-pane', '.pj-badge', '#pj-heading',
        '#plant-panel', '#juvenile-panel', '#plan-sheet-body', '.plan-commit-bar', '.stage-name', '.comp-id',
        '.growth-label', '.growth-value', '.wp-status', '.tn-value', '#demo1-body'];
      for (const el of document.querySelectorAll(selectors.join(','))) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) bad.push(el.id || el.className);
      }
      const tip = document.querySelector('#history-tutorial-tip').getBoundingClientRect();
      if (tip.height && tip.bottom > document.querySelector('.history-drawer-body').getBoundingClientRect().top + 1) {
        bad.push('History instructions overlap charts');
      }
      return bad;
    });
    assert.deepEqual(problems, [], id + ' layout: ' + problems.join(', '));
  }
  async function api(path, body) {
    const response = await fetch(new URL(path, baseUrl + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + data.error?.code);
    return data;
  }
  const rack = () => api('rack-snapshot?rack=0');
  const view = async () => (await api('../multi/view')).view;
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);
  async function add(count) {
    const total = (await view()).pending.length + count;
    for (let i = 0; i < count; i++) await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
    await click('#add-button');
    await page.waitForFunction(n => window.store.state.view.pending.length === n, total);
    await idle();
  }
  const free = t => !t.inBuffer && t.isLiving && !t.cropTree && !t.habitatTree && !t.pendingFell;
  // Suggested trees in the first half of Rack 1, for the Crop Trees the player chooses alone.
  const own = [];
  async function ownChoices(count) {
    const chosen = (await rack()).trees.filter(t => free(t) && t.candidate.crop && t.zM >= 20).slice(0, count).map(t => t.treeId);
    own.push(...chosen);
    return chosen;
  }
  async function launch(index, stage) {
    const kind = 'rack';
    await page.waitForFunction(n => window.messages.length === n, index + 1);
    const message = await page.evaluate(() => window.messages.at(-1));
    assert.equal(message.walkKind, kind);
    assert.equal(message.observeOnly, false);
    assert.equal(message.tutorialStage, stage);
    assert.equal(message.rackIndex, 0);
    const registration = registrations[index];
    assert.equal(registration.walkKind, kind);
    assert.equal(registration.mode, 'mark');
    const { leaseId } = await api('lock', {});
    const snapshot = await rack();
    assert.equal(snapshot.observeOnly, message.observeOnly);
    assert.deepEqual(snapshot.objective, registration.objective);
    let fence = snapshot.fence;
    async function propose(treeId, mark, rivalOf) {
      const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(),
        fence, proposals: [{ treeId, mark, rivalOf }] });
      assert.equal(result.accepted, 1, result.results[0].reason);
      fence = result.fence;
      return result.progress;
    }
    return { leaseId, snapshot, propose };
  }
  try {
    if (live) await page.addInitScript(() => {
      window.messages = [];
      window.chrome.webview = { postMessage: value => window.messages.push(value) };
    });
    await applyOpeningMutant(page);
    await page.goto(url);
    await page.locator('#intro-progress').waitFor();
    await page.waitForFunction(() => document.querySelector('#intro-progress').position === 1);
    await throughIntroduction(page, {
      async onPage(n) {
        // The two pages after the title show where the player is with two dots: "page n of 2".
        if (n) assert.deepEqual(await page.locator('[data-intro-page="' + n + '"] .pips i').evaluateAll(dots => dots.map(d => d.className)),
          n === 1 ? ['on', ''] : ['', 'on']);
        await fit('intro ' + n);
        await shot('intro-' + n);
      },
      async finish(begin) {
        await begin.focus();
        await page.keyboard.down('Enter');
        await page.keyboard.down('Enter'); // Simulate key repeat as focus moves to Start.
        await page.keyboard.up('Enter');
      },
    });
    assert.equal(await page.locator('#start-guided-title').innerText(), 'Start Scenario 1 (Guided Tutorial)');
    assert.equal(await page.locator('#woodland-open .btn-title').innerText(), 'Custom Woodland Builder');
    assert.equal(await page.locator('#saves-open .btn-title').innerText(), 'Load / Continue Save');
    await fit('menu');
    await shot('menu');
    await click('#woodland-open');
    const openBuilder = await page.evaluate(async () => (await import('./multi/store.js')).DEMO1_BUILDER_TESTING_UNLOCK);
    await page.locator(openBuilder ? '#demo1-body' : '#demo1-locked').waitFor();
    await click(openBuilder ? '#demo1-cancel' : '#demo1-locked-back');
    await click('#saves-open');
    await page.locator('#saves-dialog').waitFor();
    await click('#saves-close');
    await page.locator('#start-menu').waitFor();
    assert.equal(registrations.length, 0);
    console.log(name, 'loading, three pages, menu, builder access and saves, no unsolicited walk');
    await click('#start-guided');
    await beginFromBriefing(page, { async onBriefing() {
      await fit('briefing');
      await shot('briefing');
      // Back changes nothing: the same menu, and still no walk.
      await click('[data-briefing-back]');
      await page.locator('[data-intro-page="3"]').waitFor({ state: 'hidden' });
      await page.locator('#start-menu').waitFor();
      await click('#start-guided');
      await page.locator('[data-intro-page="3"]').waitFor();
      assert.equal(registrations.length, 0);
      if (live) assert.equal(await page.evaluate(() => window.messages.length), 0);
    } });
    if (live) {
      const { leaseId, snapshot, propose } = await launch(0, 'pocket');
      const targets = { CropTree: 3, HabitatTree: 1, PendingFell: 1 };
      assert.deepEqual(snapshot.objective.completeAt, targets);
      assert.deepEqual(snapshot.objective.targets, targets);
      await fit('pocket');
      await shot('pocket');
      assert.equal((await api('status')).locked, true);
      assert.equal((await propose('MA-A-0099', 'CropTree')).complete, false);
      assert.equal((await propose('MA-A-0093', 'PendingFell', 'MA-A-0099')).complete, false);
      assert.equal((await propose('MA-A-0122', 'HabitatTree')).complete, false);
      const [second, third] = await ownChoices(2);
      assert.equal((await propose(second, 'CropTree')).complete, false);
      assert.deepEqual(await propose(third, 'CropTree'), { ...targets, complete: true });
      await api('unlock', { leaseId });
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      await returnToast(page, '5 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.');
      // The whole first group came back, so the lesson goes on to finding the marks from above.
      await step('marks-above');
      await shot('pocket-toast');
      await toastGone(page);
      assert.match(await page.locator('#learn-step').innerText(), /gold rings show Crop Trees.*green rings show Habitat Trees/s);
      await click('#tutorial-continue');
    } else {
      assert.equal(await page.evaluate(() => window.chrome?.webview), undefined);
      await passFirstCard(page, { async onCard() {
        await fit('first card');
        await shot('first-card');
      } });
    }
    assert.equal((await api('status')).locked, false);
    await step(live ? 'rack1-framework' : 'crop');
    const firstCrop = live ? 'R1-' + Number((await view()).areas[0].cropTreeIds[0].slice(-4)) : 'R1-99';
    await page.locator('#view25d-host canvas').waitFor();
    await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await page.evaluate(async () => {
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
      window.icons = (await import('./multi/map/map-key.js')).FIELD_ICONS;
    });
    const text = () => page.locator('[data-tutorial-step-id]').innerText();
    const id = label => page.evaluate(label => store.treeIdFromLabel(label), label);
    const physical = label => page.evaluate(label => {
      const row = diag().sitka.displaySample.find(t => t.treeId === store.treeIdFromLabel(label));
      const { crop, habitat, ...shape } = row;
      return shape;
    }, label);
    const centred = label => page.waitForFunction(label => {
      const tree = store.treeIn(store.areaOfTree(store.treeIdFromLabel(label)).areaId, store.treeIdFromLabel(label));
      const [x, , z] = diag().camera.target;
      return Math.abs(x - tree.xm) < .02 && Math.abs(z + tree.zm) < .02;
    }, label);
    async function badges() {
      const keys = await page.locator('#insp-form [data-icon-key], .comp-rows [data-icon-key]').evaluateAll(nodes =>
        nodes.map(n => {
          const key = n.dataset.iconKey;
          const title = n.querySelector('title')?.textContent;
          if (!title || title !== n.getAttribute('aria-label') || title !== icons[key]) throw Error('Badge mismatch ' + key);
          return key;
        }));
      assert.ok(keys.length >= 2);
      return keys;
    }
    const toggle = async kind => {
      if (!await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
      await click('#cand-' + kind + '-toggle');
      await page.waitForFunction(kind => diag().management.candidates[kind].length > 0, kind);
    };
    async function exerciseMark(label, kind, before) {
      for (const on of [true, false, true]) {
        await click('#' + kind + '-button');
        await page.waitForFunction(({ label, kind, on }) => {
          const id = store.treeIdFromLabel(label);
          return diag().management[kind].some(t => t.treeId === id) === on;
        }, { label, kind, on });
        await idle();
        assert.deepEqual(await physical(label), before);
      }
      console.log(name, label, kind, 'ring on/off/on, form and transform stable');
    }

    await page.waitForFunction(() => diag()?.sitka?.displaySample?.length === 246);
    const initial = await view();
    assert.equal(initial.source.ecologicalYear, 0);
    assert.equal(initial.source.workRevision, 0);
    assert.deepEqual(initial.areas.map(a => a.trees.filter(t => t.isLiving).length), [123, 123]);
    const shapes = {};
    for (const [label, expected] of Object.entries({ 'R1-99': /^CropInteriorB?$/, 'R1-93': /^Wolf$/, 'R1-122': /^Wolf$/, 'R2-13': /^ForkedB?$/ })) {
      const shape = shapes[label] = await physical(label);
      assert.match(shape.form, expected);
      assert.equal(initial.areas.flatMap(a => a.trees).find(t => t.treeId === shape.treeId).sitkaVisualForm, shape.form);
      console.log(name, label, shape.form);
    }
    if (!live) {
      // The card's own button points to the example tree. No ring marks it on the map.
      assert.equal(await page.locator('#tutorial-find-example').innerText(), 'Find R1-99');
      assert.equal(await page.evaluate(() => store.state.tutorialHalo), null);
      assert.deepEqual(await page.evaluate(() => diag().management.candidates), { crop: [], habitat: [] });
      assert.doesNotMatch(await text(), /\b(G|Tab)\b|[Hh]alo|[Oo]verlay/);
      console.log(name, '246 living stems, 123 per rack, a button to find R1-99, no candidate halos');
      await shot('01-crop');
      await click('#tutorial-find-example');
      await page.waitForFunction(() => store.treeLabel(store.selectedId()) === 'R1-99' && !diag().camera.snap.animating);
      const start = await rack();
      const candidates = start.trees.filter(t => free(t) && t.candidate.crop);
      assert.ok(candidates.length >= 4);
      {
        // The bridge projects this same engine report into rivalsOf only once a candidate is retained.
        const counts = [];
        for (const { areaId, treeId } of candidates) {
          const { competition } = await api('../multi/competition', { fence: start.fence, areaId, treeId });
          counts.push(competition.topFive.length);
        }
        console.log(name, 'Rack 1 candidates', counts.length, 'minimum ranked competitors', Math.min(...counts));
        assert.ok(counts.every(n => n >= 2));
      }
      await exerciseMark('R1-99', 'crop', shapes['R1-99']);
      await step('mark');
      await page.locator('.comp-rows [data-rank="1"] input:enabled').waitFor();

      const first = page.locator('.comp-rows [data-rank="1"]');
      assert.equal(await first.locator('.comp-id').textContent(), 'R1-93');
      assert.equal(await first.locator('[data-stem="coarse"], [data-crown="level"]').count(), 2);
      assert.equal(await first.locator('[data-shield]').count(), 0);
      await badges();
      console.log(name, 'unshielded R1-93 · #1 · coarse branching ● level');
      await shot('02-release');
      await add(1);
      await step('habitat');
      assert.equal((await view()).pending[0].treeId, await id('R1-93'));
      if (width === 1920) {
        await page.locator('#quick-id').fill('R1-122');
        await page.locator('#quick-id').press('Enter');
        await page.waitForFunction(() => store.treeLabel(store.selectedId()) === 'R1-122' && !store.state.busy);
        assert.equal(await page.evaluate(() => store.state.candidateFilter.habitat), false);
        console.log(name, 'direct R1-122 lookup without Tab or candidate filters');
      } else {
        await toggle('habitat');
        await page.waitForFunction(() => store.treeLabel(store.selectedId()) === 'R1-122');
        assert.equal(await page.evaluate(() => diag().management.candidates.habitat.length), 1);
        for (const key of ['Tab', 'Shift+Tab']) {
          const pick = await page.evaluate(() => store.state.mapPick);
          await page.keyboard.press(key);
          await page.waitForFunction(pick => store.state.mapPick > pick && store.treeLabel(store.selectedId()) === 'R1-122' &&
            document.activeElement.id === 'view25d-host', pick);
          await centred('R1-122');
        }
        if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
        console.log(name, 'Tab and Shift+Tab select and centre R1-122');
      }
      assert.ok((await badges()).includes('Habitat'));
      assert.equal(await page.locator('#tutorial-continue').count(), 0);
      await shot('03-habitat');
      await click('[data-encyclopedia-topic="stem-form-icons"]');
      await page.locator('#ency-title').waitFor();
      assert.equal(await page.locator('#ency-title').textContent(), 'Stem Form & Habitat Icons');
      assert.equal(await page.locator('.field-guide li svg').count(), 10);
      assert.ok(await page.locator('.field-guide li').evaluateAll(rows => rows.every(row =>
        row.querySelector('span').textContent === row.querySelector('title').textContent)));
      console.log(name, 'guide opened with ten labelled SVG icons');
      await shot('guide');
      await click('#ency-close');
      assert.equal((await view()).areas[0].habitatTreeIds.length, 0);
      await click('#habitat-button');
      await idle();
      assert.deepEqual(await physical('R1-122'), shapes['R1-122']);
      // Two more Crop Trees of the player's own choice, each on its own card.
      for (const card of ['solo-one', 'solo-two']) {
        await step(card);
        const [tree] = await ownChoices(1);
        const label = await page.evaluate(id => store.treeLabel(id), tree);
        await page.locator('#quick-id').fill(label);
        await page.locator('#quick-id').press('Enter');
        await page.waitForFunction(label => store.treeLabel(store.selectedId()) === label && !store.state.busy, label);
        await click('#crop-button');
        await idle();
      }
      await step('marks-above');
      await click('#tutorial-continue');
    }
    await step('rack1-framework');
    assert.deepEqual((await view()).areas[0].habitatTreeIds, [await id('R1-122')]);

    await page.locator('.tutorial-reserved-label').waitFor();
    // Track B 20261223: without the desktop app the second half is marked on the map, not on a 3D walk.
    assert.equal(await page.locator('.tutorial-reserved-label').innerText(), live ? 'Saved for your 3D walk' : 'Saved for the second half');
    if (continueScenario) {
      await page.mouse.move(width / 2, height * .6);
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(width / 2, height * .3, { steps: 6 });
      await page.mouse.up({ button: 'right' });
      await page.waitForFunction(() => diag().camera.polarAngleDeg > 78);
      const label = await page.locator('.tutorial-reserved-label').boundingBox();
      assert.ok(label && label.x >= 0 && label.x + label.width <= width && label.y >= 0 && label.y + label.height <= height);
      await shot('04-tilt');
      await page.keyboard.press('r');
    }
    await toggle('crop');
    if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
    await click('#view25d-overhead');
    await page.waitForFunction(() => {
      const shown = diag().management.candidates.crop;
      return shown.length && shown.every(t => store.treeIn(store.state.areaId, t.treeId).zm >= 20);
    });
    // Sub-Job 2B 20261225: a plain count, no target. The finish button is the player's from the start.
    assert.match(await text(), /In this half: 3 Crop Trees, 1 with a rival to fell\./);
    assert.ok(await page.locator('#tutorial-half-done').isEnabled());
    await shot('04-half');
    async function markHalf(second, count, propose) {
      for (let i = 0; i < count; i++) {
        const snap = await rack();
        const crop = snap.trees.find(t => free(t) && t.candidate.crop && (t.zM < 20) === second);
        assert.ok(crop, 'a candidate in the requested half');
        console.log(name, 'mark', crop.treeId);
        if (propose) {
          await propose(crop.treeId, 'CropTree');
          const retained = await rack();
          const rival = retained.rivalsOf[crop.treeId].find(r => retained.trees.some(t => t.treeId === r.treeId && free(t)));
          assert.ok(rival);
          const progress = await propose(rival.treeId, 'PendingFell', crop.treeId);
          assert.equal(progress.complete, false, 'the second half has no number to reach: the player says when it is done');
        } else {
          await page.locator('#quick-id').fill('R1-' + Number(crop.treeId.slice(-4)));
          await page.locator('#quick-id').press('Enter');
          await page.waitForFunction(id => store.selectedId() === id && !store.state.busy, crop.treeId);
          await click('#crop-button');
          await page.waitForFunction(id => store.state.view.areas[0].cropTreeIds.includes(id) &&
            store.currentReport()?.targetTreeId === id && !store.state.busy, crop.treeId);
          await add(1);
        }
      }
    }
    await markHalf(false, 3);
    // Track B 20261223: four marks no longer finish Step 5. The first half's rings stay and the player says when they're done.
    await page.locator('#tutorial-half-done:enabled').waitFor();
    assert.equal(await page.locator('[data-tutorial-step-id="rack1-framework"]').count(), 1);
    assert.ok(await page.evaluate(() => {
      const shown = diag().management.candidates.crop;
      return shown.length > 0 && shown.every(t => store.treeIn(store.state.areaId, t.treeId).zm >= 20);
    }));
    await click('#tutorial-half-done');
    await step('walk-mark');
    assert.equal(await page.locator('#walk-rack.tutorial-spotlight').count(), live ? 1 : 0);
    if (live) {
      // The second half's rings wait for the 3D walk of Rack 1.
      assert.equal(await page.locator('.tutorial-reserved-label').innerText(), 'Opens after your 3D walk');
      await page.waitForFunction(() => diag().management.candidates.crop.length === 0);
    } else {
      assert.equal(await page.locator('.tutorial-reserved-label').count(), 0);
      await page.waitForFunction(() => {
        const shown = diag().management.candidates.crop;
        return shown.length && shown.every(t => store.treeIn(store.state.areaId, t.treeId).zm < 20);
      });
    }
    await shot('05-practice');
    const before = await view();
    assert.equal(before.areas[0].cropTreeIds.length, 6);
    assert.equal(before.pending.length, 4);
    if (live) {
      await click('#walk-rack');
      const { leaseId, snapshot, propose } = await launch(1, 'replicate');
      const targets = { CropTree: 1, PendingFell: 1 };
      assert.equal(snapshot.objective.completeAt, undefined);
      assert.deepEqual(snapshot.objective.targets, targets);
      assert.equal(snapshot.trees.filter(t => t.cropTree && t.zM >= 20).length, 6);
      assert.equal(snapshot.trees.filter(t => t.pendingFell).length, 4);
      assert.equal(snapshot.trees.filter(t => t.habitatTree).length, 1);
      await markHalf(true, 4, propose);
      await api('unlock', { leaseId });
    } else {
      assert.match(await text(), /Review the second half of Rack 1 on the Woodland Map\./);
      await markHalf(true, 4);
      await click('#tutorial-half-done'); // the toast sums up the half when the player ends it
    }
    await returnToast(page, live ? '8 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.'
      : '8 draft marks added in 2.5D to Rack 1. Nothing was approved or felled.');
    await shot('toast');
    await toastGone(page);
    // Back from 3D the player still says when the half is done (four stages, 2026-12-27). Then the two racks are compared.
    if (live) {
      await step('walk-mark');
      assert.match(await text(), /Are you happy with the second half\?/);
      await click('#tutorial-half-done');
    }
    await step('rack-overview');
    const synced = await page.evaluate(() => window.store.state.view);
    assert.equal(synced.approved, null);
    assert.deepEqual(synced.source, before.source);
    assert.deepEqual(synced.pending, (await view()).pending);
    assert.equal(synced.pending.filter(o => o.reason.includes('marked in 3D')).length, live ? 5 : 0);
    assert.equal((await api('status')).locked, false);
    await click('#workplan-open');
    await page.locator('#pane-plan').waitFor();
    const reviewed = await view();
    assert.equal(reviewed.pending.length, 8);
    // What the old receipt counted, now tree by tree: 4 new Crop Trees, 4 new rivals and no Habitat Tree.
    const added = [...reviewed.areas[0].cropTreeIds.filter(id => !before.areas[0].cropTreeIds.includes(id)).map(id => [id, 'Crop Tree']),
      ...reviewed.pending.filter(o => !before.pending.some(p => p.treeId === o.treeId)).map(o => [o.treeId, 'Pending Fell'])];
    assert.deepEqual(['Crop Tree', 'Pending Fell'].map(kind => added.filter(row => row[1] === kind).length), [4, 4]);
    assert.deepEqual((await page.locator('#walk-marks li').allTextContents()).sort(),
      (await page.evaluate(rows => rows.map(([id, kind]) => store.treeLabel(id) + ' · ' + kind), added)).sort());
    const ranked = (await rack()).rivalsOf;
    // Every Crop Tree marked with a rival still has it. The two chosen alone on their own cards were given none.
    assert.equal(own.length, 2);
    for (const crop of reviewed.areas[0].cropTreeIds.filter(id => !own.includes(id))) {
      assert.ok(ranked[crop].some(r => reviewed.pending.some(o => o.treeId === r.treeId)), crop + ' has a rival');
    }
    await fit('draft');
    await shot('draft');
    await click('#tutorial-continue');
    // Sub-Job 2B 20261225: Rack 2's Habitat Tree is its own card. Extend then has none left to propose and needs no inspection.
    // (The inspection route is still played by tests/s1-tutorial-pacing-20261225/drive-pacing.mjs, as an older save.)
    await step('rack2-habitat');
    await page.keyboard.press('e');
    await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
    if (!await page.evaluate(() => store.state.candidateFilter.habitat)) await toggle('habitat');
    if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
    // Cycle the three suggestions so this also tests centring on the forked tree.
    for (let i = 0; i < 3; i++) {
      const pick = await page.evaluate(() => store.state.mapPick);
      await page.keyboard.press('Tab');
      await page.waitForFunction(pick => store.state.mapPick > pick && !store.state.busy, pick);
      if (await page.evaluate(() => store.treeLabel(store.selectedId()) === 'R2-13')) break;
    }
    assert.equal(await page.evaluate(() => store.treeLabel(store.selectedId())), 'R2-13');
    await centred('R2-13');
    assert.match(await page.locator('#pane-tree').innerText(), /Forked stem/);
    await shot('rack2-habitat');
    await click('#habitat-button');
    await step('rack2-thinning');
    assert.ok(snapshots > 0);
    const draft = await view();
    await click('#extend-tab');
    await page.locator('#extend-accept:enabled').waitFor();
    assert.equal(await page.locator('[data-inspect-proposal]').count(), 0);
    const rings = await page.evaluate(() => diag().management.extendPreview);
    assert.deepEqual(rings.habitat.map(t => t.treeId), []);
    assert.ok(rings.crop.length > 0);
    assert.deepEqual((await view()).pending, draft.pending);
    console.log(name, rings.crop.length, 'Crop proposals, R2-13 protected on its own card, draft intact');
    await shot('06-extend');
    await click('#extend-accept');
    await step('thinning-execute');
    await shot('review');
    const staged = await view();
    assert.equal(staged.approved, null);
    assert.deepEqual(staged.source, draft.source);
    assert.deepEqual(staged.areas[1].habitatTreeIds, [await id('R2-13')]);
    assert.deepEqual(await physical('R2-13'), shapes['R2-13']);
    assert.ok(rings.crop.every(t => staged.areas[1].cropTreeIds.includes(t.treeId)));
    assert.ok(rings.removal.length > 0 && rings.removal.every(t => staged.pending.some(o => o.treeId === t.treeId)));
    await click('#approve');
    await page.locator('#execute:enabled').waitFor();
    assert.ok((await view()).approved);
    if (live) {
      // No walk belongs to this card, so the page offers an ordinary one without marking, and opens nothing by itself.
      await click('#walk-rack');
      await page.locator('#walk-title').filter({ hasText: 'Your Work Plan is approved' }).waitFor();
      assert.match(await page.locator('#walk-status').innerText(), /you cannot add marks until you cancel the approved Work Plan/);
      assert.equal(registrations.length, 2);
      assert.equal(await page.evaluate(() => window.messages.length), 2);
      await click('#walk-back');
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    }
    await click('#execute');
    await step('rack2-walk'); // Rack 2 after the cut: a visit for looking only, or the same look on the map without the desktop app
    if (live) {
      assert.equal(await page.locator('#tutorial-continue').isVisible(), false, 'the visit, not a Continue button, finishes this card');
      await click('#walk-rack');
      await page.waitForFunction(() => window.messages.length === 3);
      const message = await page.evaluate(() => window.messages.at(-1));
      assert.deepEqual([message.rackIndex, message.observeOnly, 'tutorialStage' in message], [1, true, false]);
      assert.deepEqual([registrations[2].mode, registrations[2].objective.id], ['observe', 's1-after-thinning']);
      const { leaseId } = await api('lock', {});
      await api('unlock', { leaseId });
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    } else await click('#tutorial-continue');
    await step('advance1');
    const executed = await view();
    assert.equal(executed.source.workRevision, 1);
    assert.equal(executed.approved, null);
    assert.equal(executed.pending.length, 0);
    assert.deepEqual(executed.events.at(-1).areas.flatMap(a => a.fells.map(f => f.treeId)).sort(),
      staged.pending.map(f => f.treeId).sort());
    await shot('executed');
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    // Year 4 closes the stage. The Review Snapshot opens by itself. History stays there for a player who opens it, with no
    // tutorial tip.
    const complete = page.locator('[data-tutorial-state="complete"]');
    await complete.waitFor();
    assert.equal((await view()).source.ecologicalYear, 4);
    assert.ok(await snapshotOnScreen(page), 'the Review Snapshot is on screen');
    assert.match(await complete.innerText(), /Return to your Crop Trees and see how their crowns responded\./);
    assert.doesNotMatch(await complete.innerText(), /History|Then vs/);
    await shot('year-4');
    await click('#history-open');
    await page.locator('#history-then-now').waitFor();
    assert.ok(await page.locator('#history-tutorial-tip').isHidden());
    // The comparison follows the first Crop Tree of the stage. A walk brings three back at once: then it is the first the woodland lists.
    assert.match(await page.locator('#history-then-now').textContent(), new RegExp('Crop Tree ' + firstCrop + ' '));
    const years = await page.locator('#history-then-now tbody tr:first-child td').allTextContents();
    assert.deepEqual(years, ['0', '4']);
    await page.locator('#history-then-now').scrollIntoViewIfNeeded();
    await fit('history');
    await shot('history');
    await click('#history-close');
    await complete.waitFor();
    await fit('complete');
    await shot('complete');
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    await step('follow-up');
    assert.equal((await view()).source.ecologicalYear, 4);
    assert.equal(registrations.length, live ? 3 : 0);
    assert.equal(await page.evaluate(() => {
      const canvas = document.querySelector('#view25d-host canvas');
      const gl = canvas.getContext('webgl2');
      return Boolean(gl && !gl.isContextLost() && gl.getError() === gl.NO_ERROR);
    }), true);
    if (live) {
      // A missing desktop player cancels its own opening registration. Reuse the same browser fallback.
      await click('#menu-open');
      await click('#start-restart');
      await click('#app-confirm-do');
      await beginFromBriefing(page); // Restart shows the briefing again
      await page.waitForFunction(() => window.messages.length === 4);
      const pending = await api('walk');
      assert.equal(pending.state, 'opening');
      assert.equal(pending.mode, 'mark');
      await api('walk/cancel', { walkId: pending.walkId });
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      await step('look-around'); // a cancelled opening leaves its card to do
      assert.equal((await api('status')).locked, false);
      assert.equal(await page.evaluate(() => window.messages.length), 4);
      assert.equal((await view()).source.ecologicalYear, 0);
      await page.route('**/api/unity-bridge/status', route =>
        route.fulfill({ json: { contract: 1, liveMarking: true } }), { times: 1 });
      await click('#walk-rack');
      await page.locator('#walk-result').filter({ hasText: 'This walk is unavailable. Try again or use the Woodland Map.' }).waitFor();
      assert.equal(registrations.length, 4);
      assert.equal(await page.evaluate(() => window.messages.length), 4);
      console.log(name, 'legacy bridge refused without opening a new walk');
      console.log(name, 'cancelled opening returned to the 2.5D view without relaunching');
    }
    if (continueScenario) {
      await continueScenario({ page, click, step, shot, idle, view, add, fit, initial });
      assert.equal(registrations.length, 0);
    }
    assert.deepEqual(errors, []);
    console.log('PASS', name, 'zero console/page/HTTP/WebGL errors, zero overflow');
  } catch (e) {
    await shot('failure');
    console.error(e.stack?.split('\n').filter(l => /drive-(flow-a|50yr).mjs/.test(l)).map(l => l.split('/').at(-1)));
    console.error(name, await page.locator('[data-tutorial-step-id]').getAttribute('data-tutorial-step-id', { timeout: 500 }).catch(() => null), errors);
    throw e;
  } finally { await browser.close(); }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  assert.ok(output, 'provide an external screenshot directory');
  await mkdir(output, { recursive: true });
  let passed = 0;
  try {
    const sizes = [[1920, 1080], [1280, 720]].filter(([width]) => !process.argv[3] || width === Number(process.argv[3]));
    assert.ok(sizes.length, 'optional width must be 1920 or 1280');
    for (const [width, height] of sizes) {
      for (const live of [false, true]) {
        await withFreshServer(server => play(server, width, height, live, output), { label: 'flow-a' });
        passed++;
      }
    }
    console.log(passed + ' PASS, 0 FAIL');
  } catch (error) {
    console.error(passed + ' PASS, 1 FAIL', error.message.replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/'));
    process.exitCode = 1;
  }
}
