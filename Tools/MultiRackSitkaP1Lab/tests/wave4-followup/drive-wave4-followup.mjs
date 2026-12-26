// From the lab, run with PLAYWRIGHT_MODULE set and pass OUT and a viewport, e.g. 1280x720.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultAngleBackend, defaultChromiumExecutable, noOverflowExpr, withFreshServer } from '../shared/chromium-boot.mjs';
import { CURRENT_PLAN_READS } from '../shared/direct-execute.mjs';

const [out, size] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
await mkdir(out, { recursive: true });

async function play({ url }) {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), chromiumSandbox: true,
    args: ['--use-gl=angle', '--use-angle=' + defaultAngleBackend(), '--ignore-gpu-blocklist'] });
  const errors = [], conflicts = [];
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', r => errors.push(new URL(r.url()).pathname.split('/').pop() + ' failed'));
    page.on('response', r => {
      if (r.status() >= 400 && !(r.status() === 409 && r.url().endsWith('/extend-treatment/preview'))) errors.push(r.status());
    });
    page.on('console', m => {
      if (m.type() !== 'error') return;
      if (m.location().url?.endsWith('/extend-treatment/preview') && /status of 409\b/.test(m.text())) conflicts.push(m.text());
      else errors.push(m.text());
    });
    const check = async label => {
      assert.ok((await page.evaluate(noOverflowExpr(width))).ok);
      assert.deepEqual(errors, []);
      await page.screenshot({ path: join(out, label + '.png') });
      console.log('PASS', size, label);
    };
    await page.addInitScript(() => localStorage.setItem('ccf.multi.tutorial.v1',
      JSON.stringify({ schemaVersion: 1, opening: 'none', activeLessonId: null, lessons: {} })));
    await page.goto(url);
    const trees = await page.evaluate(async () => {
      const request = async (path, body) => {
        const response = await fetch('api/multi/' + path, body && { method: 'POST',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
        return (await response.json()).view;
      };
      const fence = ({ sessionId, source, planStateRevision }) => ({ sessionId, source, planStateRevision });
      await request('woodland/new', { choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1',
        economyEnabled: true, confirmDiscardUnsaved: true, fence: fence(await request('view')) });
      let view = await request('stand?lanes=MA-A');
      const ids = view.areas[0].trees.filter(t => t.isLiving).slice(0, 5).map(t => t.treeId);
      for (const treeId of ids.slice(0, 4)) view = await request('pending/add', {
        areaId: 'MA-A', treeId, reason: 'Follow-up sample', fence: fence(view) });
      return ids;
    });
    await page.goto(url);
    for (let i = 0; i < 2; i++) await page.click('[data-intro-page="' + i + '"] [data-intro-next]');
    await page.click('[data-intro-page="2"] [data-intro-begin]');
    await page.click('#start-resume');
    await page.waitForSelector('#view25d-host canvas');
    await page.waitForSelector('.view25d-veil', { state: 'hidden', timeout: 60000 });
    await page.click('#inspector-toggle');
    await page.waitForSelector('#workspace[data-inspector="collapsed"]', { state: 'attached' });
    assert.deepEqual(await page.evaluate(() => [false, true].map(shiftKey =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', shiftKey, bubbles: true, cancelable: true })))), [true, true]);
    await check('browser-keeps-F6');
    await page.click('#inspector-toggle');
    // Lose the first two readings without changing the plan, then use Woodland details → Re-read.
    await page.evaluate(() => {
      const native = window.fetch;
      const attempts = window.readAttempts = { 'plan/projection': [], 'prune/batch/quote': [] };
      window.fetch = (path, init) => {
        const revisions = attempts[String(path).split('api/multi/')[1]];
        if (revisions) {
          revisions.push(JSON.parse(init.body).fence.planStateRevision);
          if (revisions.length === 1) return Promise.reject(new Error('Cancelled reading'));
        }
        return native(path, init);
      };
      window.restoreFetch = () => { window.fetch = native; };
    });
    await page.click('[data-pane-button="plan"]');
    await page.waitForFunction(() => /could not be read/.test(document.querySelector('#plan-metrics').innerText) &&
      /Quote unavailable|could not be read/.test(document.querySelector('#batch-prune-metrics').innerText));
    await page.click('#side-more');
    await page.click('#details-open');
    await page.click('#reread');
    await page.waitForSelector('[data-metric="basal"][data-projection="current"]');
    await page.waitForSelector('#batch-prune-metrics [data-batch-count]');
    await page.waitForFunction(CURRENT_PLAN_READS);
    const attempts = await page.evaluate(() => { restoreFetch(); return readAttempts; });
    const revision = attempts['plan/projection'][0];
    for (const reads of Object.values(attempts)) assert.deepEqual(reads, [revision, revision]);
    const basal = page.locator('[data-metric="basal"][data-projection="current"]');
    const eligible = page.locator('#batch-prune-metrics [data-batch-count]');
    await eligible.scrollIntoViewIfNeeded();
    for (const figure of [basal, eligible]) {
      assert.match(await figure.innerText(), /\d/);
      assert.ok(await figure.evaluate(el => el.checkVisibility() && el.getBoundingClientRect().top >= 0 &&
        el.getBoundingClientRect().bottom <= innerHeight));
    }
    await check('reread-recovered');
    const summary = page.locator('#pending-orders-summary');
    if (await summary.isVisible() && !await page.locator('.work-plan-orders-collapse[open]').count()) await summary.click();

    // Hold the real fetch before or after the server sees it. Log issuance synchronously so an early edit cannot hide.
    await page.evaluate(async () => {
      const native = window.fetch;
      const store = await import(new URL('multi/store.js', location.href));
      const p = window.probe = { store, hold: {}, requests: [], last: {} };
      window.fetch = async (path, init) => {
        const route = String(path).split('api/multi/')[1];
        const gate = p.hold[route];
        delete p.hold[route];
        const body = JSON.parse(init?.body ?? '{}');
        const row = { route, rev: body.fence?.planStateRevision, treeId: body.treeId, source: body.sourceRackId, ids: body.targetRackIds };
        p.requests.push(row);
        if (gate?.before) { gate.ready = true; await gate.promise; }
        const response = await native(path, init);
        row.status = response.status;
        if (gate && !gate.before) { gate.ready = true; await gate.promise; }
        if (['plan/projection', 'prune/batch/quote'].includes(route)) p.last[route] = await response.clone().json();
        row.returned = true;
        return response;
      };
    });
    const hold = (routes, before = false) => page.evaluate(([names, before]) => {
      window.gates = names.map(name => (probe.hold[name] = { ...Promise.withResolvers(), before }));
    }, [routes, before]);
    const held = () => page.waitForFunction(() => gates.every(g => g.ready));
    const release = i => page.evaluate(i => gates[i].resolve(), i);
    const projection = 'plan/projection', quote = 'prune/batch/quote', edit = 'economy/disposition';
    const button = i => page.locator('[data-disposition-tree="' + trees[i] + '"][data-disposition-value="' +
      (i ? 'LeaveAsDeadwood' : 'KeepForUse') + '"]');
    await hold([projection, quote]);
    await button(0).click();
    await held();
    await button(1).click();
    for (const index of [1, 0]) {
      assert.deepEqual(await page.evaluate(path => [probe.store.state.busy,
        probe.requests.filter(r => r.route === path).length], edit), [true, 1]);
      await release(index);
    }
    await page.waitForFunction(CURRENT_PLAN_READS);
    // The old pair can still match the old view until the second command publishes its rack frame.
    await page.waitForFunction(() => {
      const { state: s, rootKey } = probe.store;
      const expected = probe.requests.find(r => r.route).rev + 2;
      return !s.busy && s.view.planStateRevision === expected && s.planProjection?.planStateRevision === expected &&
        s.batchPruneQuote?.key === rootKey() && Boolean(s.batchPruneQuote.quote);
    });
    const log = await page.evaluate(([projection, quote, edit]) => {
      const { state: s, rootKey } = probe.store;
      if (s.lock || s.planProjectionError || s.batchPruneQuote.key !== rootKey() ||
          JSON.stringify(s.planProjection) !== JSON.stringify(probe.last[projection]) ||
          JSON.stringify(s.batchPruneQuote.quote) !== JSON.stringify(probe.last[quote].quote)) throw Error('Wrong final readings');
      return probe.requests.filter(r => [projection, quote, edit].includes(r.route));
    }, [projection, quote, edit]);
    console.log('Work Plan', JSON.stringify(log));
    for (const route of [projection, quote, edit]) {
      const offset = route === edit ? 0 : 1;
      assert.deepEqual(log.filter(r => r.route === route).map(r => [r.rev, r.status]),
        [[log[0].rev + offset, 200], [log[0].rev + offset + 1, 200]]);
    }
    for (const i of [0, 1]) assert.equal(await button(i).getAttribute('aria-pressed'), 'true');
    const planText = await page.locator('#pane-plan').innerText();
    // This permanent rule explains the safeguard even when no command has been refused.
    const rule = 'A batch that would leave any populated rack with no living tree is refused as a whole.';
    assert.doesNotMatch(planText.replace(rule, ''), /not current|refused|could not be read|quote unavailable/i);
    assert.equal(await page.locator('[data-refusal-code]:visible').count(), 0);
    await check('ordered-edits');

    // A read can also finish *between* pointer down and up. Replacing the order table then loses the click.
    await hold([projection, quote]);
    await button(2).click();
    await held();
    const target = button(3);
    await target.scrollIntoViewIfNeeded();
    const pressed = await target.elementHandle();
    const box = await pressed.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await release(0);
    await release(1);
    await page.waitForFunction(() => {
      const { state: s, rootKey } = probe.store;
      return s.planProjection?.planStateRevision === s.view.planStateRevision &&
        s.batchPruneQuote?.key === rootKey() && Boolean(s.batchPruneQuote.quote);
    });
    const stillPressed = await pressed.evaluate(node => node.isConnected && node.matches(':active'));
    await page.mouse.up();
    assert.ok(stillPressed, 'read detached or moved the pressed disposition button');
    await page.waitForFunction(() => !probe.store.state.busy);
    assert.equal(await target.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(path => probe.requests.filter(r => r.route === path).length, edit), 4);
    await check('click-across-repaint');

    // The second edit waits for the projection. The last two clicks arrive while that edit is busy.
    const sell = i => page.locator('[data-disposition-tree="' + trees[i] + '"][data-disposition-value="SellAndExtract"]');
    const edits = () => page.evaluate(path => probe.requests.filter(r => r.route === path), edit);
    const before = (await edits()).length;
    await hold([projection]);
    await sell(0).click();
    await held();
    for (const i of [1, 2, 3]) await sell(i).click();
    assert.equal((await edits()).length, before + 1);
    assert.ok(await page.evaluate(() => probe.store.state.busy));
    await release(0);
    await page.waitForFunction(() => !probe.store.state.busy);
    const saved = (await edits()).slice(before);
    console.log('Clicks while saving', JSON.stringify(saved));
    assert.deepEqual(saved.map(r => r.treeId), trees.slice(0, 4));
    assert.deepEqual(saved.map(r => r.status), [200, 200, 200, 200]);
    assert.deepEqual(saved.map(r => r.rev - saved[0].rev), [0, 1, 2, 3]);
    for (const i of [0, 1, 2, 3]) assert.equal(await sell(i).getAttribute('aria-pressed'), 'true');
    await check('clicks-while-saving');

    // Keep the first removal in flight until both clicks have landed on the same button.
    const remove = page.locator('#pending-areas [data-remove="' + trees[3] + '"]');
    await hold(['pending/remove'], true);
    await remove.dblclick();
    await held();
    await release(0);
    await page.waitForFunction(() => !probe.store.state.busy);
    const removals = await page.evaluate(() => probe.requests.filter(r => r.route === 'pending/remove'));
    console.log('Double Remove', JSON.stringify(removals));
    assert.deepEqual(removals.map(r => [r.treeId, r.status]), [[trees[3], 200]]);
    assert.equal(await remove.count(), 0);
    assert.equal(await page.locator('[data-refusal-code]:visible').count(), 0);
    await check('double-remove');

    const preview = 'extend-treatment/preview';
    const ready = () => page.waitForFunction(() => {
      const { state, rootKey } = probe.store, et = state.extendTreatment;
      return et?.preview && !et.pending && !et.refusal && et.key === rootKey() && et.sourceRackId === 'MA-A' &&
        JSON.stringify(et.preview.targets.map(t => t.rackId)) === JSON.stringify(et.ids) &&
        document.querySelectorAll('[data-target-card="graphic"]').length === 4 && document.querySelector('#extend-preview').hidden;
    });
    const select = id => page.selectOption('#extend-source', id);
    // No tree is ordered in MA-B. The page answers that itself when it holds the rack's trees (tests/extend-compare-20261225).
    // Take them away, as in a woodland too large to load whole, so the engine is still asked and refuses.
    const unloadB = () => page.evaluate(() => {
      const { state } = probe.store;
      state.view = { ...state.view, areas: state.view.areas.filter(a => a.areaId !== 'MA-B') };
    });
    const previews = () => page.evaluate(path => probe.requests.filter(r => r.route === path), preview);
    const drain = () => page.waitForFunction(path => probe.requests.filter(r => r.route === path).every(r => r.returned), preview);
    await page.click('#extend-tab');
    await ready();
    await unloadB();
    await hold([preview]);
    await select('MA-B');
    await held();
    await select('MA-A');
    await ready();
    await release(0);
    await drain();
    await ready();
    assert.deepEqual((await previews()).map(r => r.status), [200, 200, 409, 200, 200]);
    await check('latest-source');

    const boxes = page.locator('[data-include-rack]');
    assert.ok(await boxes.count() >= 3);
    await hold([preview]);
    await boxes.nth(0).uncheck();
    await held();
    await boxes.nth(1).uncheck();
    await ready();
    await release(0);
    await drain();
    await ready();
    const included = () => page.locator('[data-include-rack]:checked').evaluateAll(nodes => nodes.map(n => n.value));
    assert.deepEqual(await included(), (await previews()).at(-1).ids);
    assert.equal((await previews()).length, 7);
    await check('latest-racks');

    // Simulate another client changing a mark before the old preview reaches the server. Re-read the new frame first.
    await hold([preview], true);
    await boxes.nth(0).check();
    await held();
    const wanted = await included();
    await page.evaluate(async treeId => {
      const { hooks } = probe.store;
      const { currentFence } = await import(new URL('multi/api.js', location.href));
      const response = await fetch('api/multi/crop/mark', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ areaId: 'MA-A', treeId, fence: currentFence() }) });
      if (!response.ok) throw Error('Mark HTTP ' + response.status);
      await hooks.reread(false);
    }, trees[4]);
    await release(0);
    await drain();
    await ready();
    assert.deepEqual((await previews()).slice(7).map(r => r.status), [409, 200, 200]);
    assert.deepEqual(await included(), wanted);
    await check('overtaken-refusal');

    await unloadB();
    await hold([preview]);
    await select('MA-B');
    await held();
    await release(0);
    await page.waitForSelector('#extend-treatment[data-extend-state="refused"]');
    assert.equal(await page.locator('#extend-preview').innerText(), 'Try again');
    const refusal = await page.evaluate(() => probe.store.state.extendTreatment.refusal);
    assert.ok(refusal && (await page.locator('#extend-totals').innerText()).includes(refusal));
    await page.evaluate(() => { for (let i = 0; i < 5; i++) probe.store.hooks.renderAll(); });
    await page.waitForLoadState('networkidle');
    const sent = await previews();
    console.log('Extend', JSON.stringify(sent));
    assert.equal(sent.length, 11);
    assert.equal(sent.at(-1).status, 409);
    assert.equal(conflicts.length, 3, 'only the three deliberate Extend refusals');
    await check('current-refusal-no-loop');
  } finally { await browser.close(); }
}

await withFreshServer(play, { label: 'wave4-followup' });
