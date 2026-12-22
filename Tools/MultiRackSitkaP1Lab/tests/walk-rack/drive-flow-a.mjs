// Run from the lab after the Release UI build. Only the desktop message receiver is simulated.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2];
assert.ok(output, 'provide an external screenshot directory');
await mkdir(output, { recursive: true });
let passed = 0;
async function play({ url, baseUrl }, width, height, live) {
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
  const shot = label => page.screenshot({ path: join(output, name + '-' + label + '.png') });
  const click = selector => page.locator(selector).click();
  async function step(id) {
    await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
    console.log(name, 'step', id);
    await fit(id);
  }
  async function fit(id) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      document.body.scrollWidth <= innerWidth && !scrollX), id + ' horizontal fit');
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
  const candidate = async kind => {
    const trees = (await rack()).trees.filter(free);
    const highlighted = trees.find(t => t.candidate[kind]);
    return highlighted || (kind === 'habitat' && trees.find(t => !t.candidate.crop));
  };
  async function launch(index, kind) {
    await page.waitForFunction(n => window.messages.length === n, index + 1);
    const message = await page.evaluate(() => window.messages.at(-1));
    assert.equal(message.walkKind, kind);
    assert.equal(message.observeOnly, kind === 'intro');
    assert.equal(message.rackIndex, 0);
    const registration = registrations[index];
    assert.equal(registration.walkKind, kind);
    assert.equal(registration.mode, kind === 'intro' ? 'observe' : 'mark');
    const { leaseId } = await api('lock', {});
    const snapshot = await rack();
    assert.equal(snapshot.observeOnly, message.observeOnly);
    assert.deepEqual(snapshot.objective, registration.objective);
    return { leaseId, snapshot };
  }
  try {
    if (live) await page.addInitScript(() => {
      window.messages = [];
      window.chrome.webview = { postMessage: value => window.messages.push(value) };
    });
    await page.goto(url);
    await page.locator('#intro-progress').waitFor();
    await page.waitForFunction(() => document.querySelector('#intro-progress').position === 1);
    for (let n = 0; n <= 3; n++) {
      const current = page.locator('[data-intro-page="' + n + '"]');
      await current.waitFor();
      if (n) assert.equal(await current.locator('.page-count').innerText(), n + ' of 3');
      await fit('intro ' + n);
      await shot('intro-' + n);
      if (n === 3) {
        await current.locator('[data-intro-begin]').focus();
        await page.keyboard.down('Enter');
        await page.keyboard.down('Enter'); // Simulate key repeat as focus moves to Start.
        await page.keyboard.up('Enter');
      } else await current.locator('[data-intro-next]').click();
    }
    await page.locator('#start-menu').waitFor();
    assert.equal(await page.locator('#start-guided-title').innerText(), 'Start Scenario 1 (Guided Tutorial)');
    assert.equal(await page.locator('#woodland-open .btn-title').innerText(), 'Custom Woodland Builder');
    assert.equal(await page.locator('#saves-open .btn-title').innerText(), 'Load / Continue Save');
    await fit('menu');
    await shot('menu');
    await click('#woodland-open');
    await page.locator('#demo1-locked').waitFor();
    await click('#demo1-locked-back');
    await click('#saves-open');
    await page.locator('#saves-dialog').waitFor();
    await click('#saves-close');
    await page.locator('#start-menu').waitFor();
    assert.equal(registrations.length, 0);
    console.log(name, 'loading, three pages, menu, builder lock and saves, no unsolicited walk');
    if (live) assert.equal(await page.evaluate(() => window.messages.length), 0);
    await click('#start-guided');
    if (live) {
      const { leaseId, snapshot } = await launch(0, 'intro');
      assert.equal(snapshot.objective, null);
      await fit('observe');
      await shot('observe');
      assert.equal((await api('status')).locked, true);
      await api('unlock', { leaseId });
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      await click('#walk-dismiss');
    } else {
      assert.equal(await page.evaluate(() => window.chrome?.webview), undefined);
      await page.locator('#observe-return').waitFor();
      await page.locator('#view25d-host canvas').waitFor();
      await page.locator('.view25d-veil').waitFor({ state: 'hidden' });
      await fit('observe');
      await shot('observe');
      const original = await view();
      await page.keyboard.press('c');
      await page.keyboard.press('h');
      assert.equal(await page.locator('#workplan-open').isVisible(), false);
      assert.equal((await view()).planStateRevision, original.planStateRevision);
      await click('#observe-return');
    }
    await page.locator('#opening-veil').waitFor({ state: 'hidden' });
    await step('stand-metrics');
    assert.equal((await api('status')).locked, false);
    assert.match(await page.locator('#learn-step').innerText(), /Average DBH.*breast height.*Basal Area.*per hectare/s);
    await shot('metrics');
    await click('#tutorial-continue');
    await step('crop');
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
    await page.locator('.tutorial-example-marker').waitFor();
    await page.waitForFunction(() => diag()?.sitka?.displaySample?.length === 246);
    const initial = await view();
    assert.deepEqual(initial.areas.map(a => a.trees.filter(t => t.isLiving).length), [123, 123]);
    const shapes = {};
    for (const [label, expected] of Object.entries({ 'R1-99': /^CropInteriorB?$/, 'R1-93': /^Wolf$/, 'R1-122': /^Wolf$/, 'R2-13': /^ForkedB?$/ })) {
      const shape = shapes[label] = await physical(label);
      assert.match(shape.form, expected);
      assert.equal(initial.areas.flatMap(a => a.trees).find(t => t.treeId === shape.treeId).sitkaVisualForm, shape.form);
      console.log(name, label, shape.form);
    }
    assert.equal(await page.evaluate(() => store.treeLabel(store.state.tutorialHalo.treeId)), 'R1-99');
    assert.deepEqual(await page.evaluate(() => diag().management.candidates), { crop: [], habitat: [] });
    assert.doesNotMatch(await text(), /\b(G|Tab)\b|[Hh]alo|[Oo]verlay/);
    console.log(name, '246 living stems, 123 per rack, R1-99 highlighted without candidate halos');
    await shot('01-crop');
    await click('#tutorial-example');
    await page.waitForFunction(() => store.treeLabel(store.selectedId()) === 'R1-99' && !diag().camera.snap.animating);
    const start = await rack();
    const candidates = start.trees.filter(t => free(t) && t.candidate.crop);
    assert.ok(candidates.length >= 4);
    if (live) {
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
    await page.locator('.tutorial-example p').waitFor();
    assert.match(await text(), /R1-93 · #1 · coarse branching ● level/);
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
    assert.ok(await page.locator('#tutorial-continue').isDisabled());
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
    assert.ok((await badges()).includes('Habitat'));
    console.log(name, 'Tab and Shift+Tab select and centre R1-122, badge titles match');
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
    await click('#tutorial-continue');
    await step('walk-mark');
    assert.equal(await page.locator('#walk-rack.tutorial-spotlight').count(), live ? 1 : 0);
    await shot('05-practice');
    const before = await view();
    const crop = await candidate('crop');
    if (live) {
      await click('#walk-rack');
      const { leaseId, snapshot } = await launch(1, 'rack');
      const targets = { CropTree: 1, HabitatTree: 1, PendingFell: 2 };
      assert.deepEqual(snapshot.objective.completeAt, targets);
      assert.deepEqual(snapshot.objective.targets, targets);
      let fence = snapshot.fence;
      async function propose(treeId, mark, rivalOf) {
        const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(),
          fence, proposals: [{ treeId, mark, rivalOf }] });
        assert.equal(result.accepted, 1, result.results[0].reason);
        fence = result.fence;
        return result.progress;
      }
      assert.equal((await propose(await id('R1-122'), 'HabitatTree')).complete, false);
      await propose(crop.treeId, 'CropTree');
      const retained = await rack();
      const rivals = retained.rivalsOf[crop.treeId].filter(r => retained.trees.some(t => t.treeId === r.treeId && free(t)));
      assert.ok(rivals.length >= 2);
      assert.equal((await propose(rivals[0].treeId, 'PendingFell', crop.treeId)).complete, false);
      assert.deepEqual(await propose(rivals[1].treeId, 'PendingFell', crop.treeId), { ...targets, complete: true });
      await api('unlock', { leaseId });
      await page.locator('#walk-banner').waitFor();
      await step('draft-review');
      const receipt = await page.locator('#walk-result').textContent();
      assert.match(receipt, /3D Return Receipt.*4 marks staged.*Crop Trees: 1 · Habitat Trees: 1 · Pending Fell proposals: 2.*awaiting your approval.*Nothing was automatically approved or felled/s);
      assert.equal(await page.locator('#walk-marks li').count(), 4);
      const synced = await page.evaluate(() => window.store.state.view);
      assert.equal(synced.approved, null);
      assert.deepEqual(synced.source, before.source);
      assert.ok(synced.areas[0].cropTreeIds.includes(crop.treeId) && synced.areas[0].habitatTreeIds.includes(await id('R1-122')));
      assert.deepEqual(synced.pending, (await view()).pending);
      assert.equal(synced.pending.filter(o => o.reason.includes('marked in 3D')).length, 2);
      const layout = await page.evaluate(() => {
        const banner = document.querySelector('#walk-banner');
        const text = document.querySelector('#walk-result');
        const box = banner.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(text);
        const inside = r => r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
        const visible = [...range.getClientRects()].every(r => inside(r) && [r.left + 1, r.right - 1].every(x =>
          banner.contains(document.elementFromPoint(x, r.top + r.height / 2))));
        const clear = ['#side', '#pane-plan', '#tutorial-dock'].every(id => {
          const r = document.querySelector(id).getBoundingClientRect();
          return r.left >= box.right || r.right <= box.left || r.top >= box.bottom || r.bottom <= box.top;
        });
        return { visible, clear, fits: box.left >= 0 && box.top >= 0 && box.bottom <= innerHeight && box.right <= innerWidth &&
          [text, banner].every(n => n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight) };
      });
      await shot('receipt');
      console.log(name, 'receipt', layout);
      assert.deepEqual(layout, { visible: true, clear: true, fits: true });
      await click('#walk-dismiss');
    } else {
      assert.match(await text(), /Mark Rack 1 in 2.5D/);
      await exerciseMark('R1-122', 'habitat', shapes['R1-122']);
      await toggle('crop');
      if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
      await page.keyboard.press('Tab');
      const chosen = await page.evaluate(() => store.selectedId());
      await page.keyboard.press('c');
      await page.waitForFunction(chosen => store.state.view.areas[0].cropTreeIds.includes(chosen) &&
        store.currentReport()?.targetTreeId === chosen && !store.state.busy, chosen);
      await add(2);
      await step('draft-review');
      await page.locator('#walk-banner').waitFor();
      assert.match(await page.locator('#walk-result').textContent(), /2.5D Draft Return Receipt.*4 marks staged.*Crop Trees: 1 · Habitat Trees: 1 · Pending Fell proposals: 2/s);
      await shot('receipt');
      await click('#walk-dismiss');
    }
    assert.equal((await api('status')).locked, false);
    assert.ok(await page.locator('#tutorial-continue').isDisabled());
    await click('#workplan-open');
    await page.locator('#pane-plan').waitFor();
    assert.equal(await page.locator('#walk-marks li').count(), 4);
    const reviewed = await view();
    assert.equal(reviewed.pending.length, 3);
    const newCrop = reviewed.areas[0].cropTreeIds.find(treeId => !before.areas[0].cropTreeIds.includes(treeId));
    const ranks = (await rack()).rivalsOf[newCrop].map(rival => rival.treeId);
    const additions = reviewed.pending.filter(order => !before.pending.some(old => old.treeId === order.treeId));
    assert.equal(additions.length, 2);
    assert.ok(additions.every(order => ranks.includes(order.treeId)), 'both additions compete with the newly marked Crop Tree');
    await fit('draft');
    await shot('draft');
    await click('#tutorial-continue');
    await step('rack2-thinning');
    assert.ok(snapshots > 0);
    const draft = await view();
    await click('#extend-tab');
    await page.locator('[data-inspect-proposal]').waitFor();
    assert.match(await page.locator('.extend-habitat-reason').first().textContent(), /R2-13 · Forked stem/);
    assert.ok(await page.locator('#extend-accept').isDisabled());
    await click('[data-inspect-proposal]');
    await centred('R2-13');
    const rings = await page.evaluate(() => diag().management.extendPreview);
    assert.deepEqual(rings.habitat.map(t => t.treeId), [await id('R2-13')]);
    assert.ok(rings.crop.length > 0);
    assert.deepEqual((await view()).pending, draft.pending);
    console.log(name, rings.crop.length, 'Crop proposals, R2-13 Forked stem preview centred, draft intact');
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
    await click('#execute');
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
    await step('historyOpen');
    assert.equal((await view()).source.ecologicalYear, 4);
    await shot('year-4');
    await click('#history-open');
    await page.locator('#history-then-now').waitFor();
    await step('growthResponse');
    assert.match(await page.locator('#history-then-now').textContent(), /R1-99/);
    const years = await page.locator('#history-then-now tbody tr:first-child td').allTextContents();
    assert.deepEqual(years, ['0', '4']);
    await page.locator('#history-then-now').scrollIntoViewIfNeeded();
    await fit('history');
    await shot('history');
    await click('#history-close');
    await click('#tutorial-continue');
    await page.locator('[data-tutorial-state="complete"]').waitFor();
    await fit('complete');
    await shot('complete');
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    await step('review');
    assert.equal((await view()).source.ecologicalYear, 4);
    assert.equal(registrations.length, live ? 2 : 0);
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
      await page.waitForFunction(() => window.messages.length === 3);
      const pending = await api('walk');
      assert.equal(pending.state, 'opening');
      assert.equal(pending.mode, 'observe');
      await api('walk/cancel', { walkId: pending.walkId });
      await click('#observe-return');
      await step('stand-metrics');
      assert.equal((await api('status')).locked, false);
      assert.equal(await page.evaluate(() => window.messages.length), 3);
      assert.equal((await view()).source.ecologicalYear, 0);
      console.log(name, 'cancelled opening returned to the 2.5D view without relaunching');
    }
    assert.deepEqual(errors, []);
    console.log('PASS', name, 'through History and Stage 2, zero console/page/HTTP/WebGL errors, zero horizontal overflow');
    passed++;
  } catch (e) {
    await shot('failure');
    console.error(name, await page.locator('[data-tutorial-step-id]').getAttribute('data-tutorial-step-id', { timeout: 500 }).catch(() => null), errors);
    throw e;
  } finally { await browser.close(); }
}

try {
  const sizes = [[1920, 1080], [1280, 720]].filter(([width]) => !process.argv[3] || width === Number(process.argv[3]));
  assert.ok(sizes.length, 'optional width must be 1920 or 1280');
  for (const [width, height] of sizes) {
    for (const live of [false, true]) await withFreshServer(server => play(server, width, height, live), { label: 'flow-a' });
  }
  console.log(passed + ' PASS, 0 FAIL');
} catch (error) {
  console.error(passed + ' PASS, 1 FAIL', error.message.replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/'));
  process.exitCode = 1;
}
