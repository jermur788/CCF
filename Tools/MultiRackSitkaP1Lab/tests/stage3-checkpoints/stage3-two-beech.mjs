// From the lab after a Release build. Optional arguments: evidence directory and 1280 or 1920.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction } from '../shared/opening-flow.mjs';
import { firstBeech, pinBeech, queueBeech, square } from './beech-map.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2], width = Number(process.argv[3] || 1280), height = width * 9 / 16;
assert.ok([1280, 1920].includes(width));
if (output) await mkdir(output, { recursive: true });

await withFreshServer(async ({ baseUrl, url }) => {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
    args: chromiumLaunchArgs(width, height) });
  const errors = [];
  async function api(route, body) {
    const response = await fetch(baseUrl + 'api/' + route, body ? { method: 'POST',
      headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    const data = await response.json();
    assert.equal(response.status, 200, route + ' ' + JSON.stringify(data.refusal ?? data.error));
    return data;
  }

  async function play(desktop) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const requests = [];
    page.on('request', r => {
      if (r.method() === 'POST' && r.url().endsWith('/unity-bridge/walk')) requests.push(r.postDataJSON());
    });
    if (desktop) await page.addInitScript(() => {
      window.launches = [];
      window.chrome.webview = { postMessage: m => {
        if (m.type !== 'ccf-walk-rack-3d') return;
        window.launches.push(m);
        if (window.launches.length === 1) throw Error('Desktop could not open the first walk');
      } };
    });
    const click = selector => page.locator(selector).click();
    const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
    async function step(id) {
      await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
      await idle();
      console.log(id);
    }
    async function shot(name) {
      if (!output) return;
      const issues = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const issues = [], boxes = [];
        for (const id of ['tutorial-dock', 'side', 'menu-open', 'walk-rack', 'lens-dock', 'view25d-tools', 'woodland-minimap']) {
          const n = document.getElementById(id);
          if (!n?.offsetHeight) continue;
          const { left, top, bottom, right } = n.getBoundingClientRect();
          if (left < 0 || top < 0 || right > innerWidth + 1 || bottom > innerHeight + 1 ||
              n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1) issues.push('clipped ' + id);
          for (const b of boxes) if (Math.min(right, b.right) - Math.max(left, b.left) > 1 &&
            Math.min(bottom, b.bottom) - Math.max(top, b.top) > 1) issues.push(id + ' overlaps ' + b.id);
          boxes.push({ id, left, top, right, bottom });
        }
        return issues;
      });
      await page.screenshot({ path: join(output, name + '-' + width + '.png') });
      assert.deepEqual(issues, [], name + ': ' + issues.join(', '));
    }
    async function checkOverlays() {
      await click('#overlays-toggle');
      await page.locator('#overlays-panel').waitFor();
      await shot('overlays');
      // Check clipping before Playwright has a chance to scroll a button into view.
      for (const kind of ['crop', 'habitat']) {
        const button = page.locator('#cand-' + kind + '-toggle');
        assert.ok(await button.isVisible());
        assert.ok(await button.evaluate(el => {
          const r = el.getBoundingClientRect();
          const panel = el.closest('#overlays-panel').getBoundingClientRect();
          return r.top >= Math.max(0, panel.top) && r.bottom <= Math.min(innerHeight, panel.bottom) &&
            r.left >= Math.max(0, panel.left) && r.right <= Math.min(innerWidth, panel.right) &&
            el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }), kind + ' switch fully visible and reachable');
      }
      for (const kind of ['crop', 'habitat']) {
        // Selecting a candidate can close the panel to reveal its crown.
        if (!await page.isVisible('#overlays-panel')) await click('#overlays-toggle');
        const button = page.locator('#cand-' + kind + '-toggle');
        assert.equal(await button.getAttribute('aria-pressed'), 'false');
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        // The first selection leaves Inspect Cell. Its id is set before the competitor
        // reply redraws the tools and moves Overlays. Let that layout settle before aiming again.
        await page.waitForFunction(k => store.state.candidates?.[k]?.some(t => t.treeId === store.selectedId()) &&
          store.currentReport()?.targetTreeId === store.selectedId(), kind);
        await idle();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
      }
    }
    async function occupiedPin() {
      await idle();
      assert.equal(await page.locator('#learn-step [data-tutorial-step-id]').getAttribute('data-tutorial-step-id'), 'pin-beech');
      assert.ok(await page.isVisible('#tutorial-how'));
      assert.match(await page.innerText('#tutorial-how'), /second, empty square in dappled shade/i);
      assert.equal(await page.locator('#cell-pin[data-next-action], #map-clear-pin[data-next-action]').count(), 0);
      if (await page.locator('#cell-pin.is-pinned').count() && !await page.evaluate(() => store.state.view.approved)) {
        await page.locator('#mode-cell[data-next-action]').waitFor();
      }
    }
    async function pinFirstSquare() {
      if (!await page.evaluate(() => store.state.mapMode === 'cell')) await click('#mode-cell');
      await square(page, 4);
      await page.waitForFunction(() => store.state.cellDetail?.row === 4 && !store.state.cellLoading);
      await click('#cell-pin');
      await occupiedPin();
    }
    async function plan() {
      if (!await page.isVisible('#pane-plan')) await click('#workplan-open');
      await idle();
    }
    try {
      await page.goto(url);
      await throughIntroduction(page, { onPage: async n => {
        if (n !== 0 || !desktop) return;
        const title = page.locator('[data-intro-page="0"]');
        await title.locator('img[src]').evaluate(img => img.decode());
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
        });
        const version = title.locator('.title-version');
        assert.ok(await version.isVisible());
        assert.equal(await version.innerText(), 'v0.1.5');
        assert.equal(await page.textContent('#opening-veil .title-version'), 'v0.1.5');
        assert.doesNotMatch(await page.title() + await title.innerText(), /CCF-S1-/);
        if (output) await page.screenshot({ path: join(output, 'opening-' + width + '.png') });
      } });
      await click('#saves-open');
      if (!await page.isVisible('#checkpoint-agent')) await click('#playtest-checkpoints summary');
      await click('#checkpoint-agent');
      if (!desktop) await click('#app-confirm-do');
      await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
      await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
      await page.evaluate(async () => {
        window.store = await import('./multi/store.js');
        window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
      });
      await firstBeech(page, step, desktop ? shot : undefined);
      const orders = async () => (await api('multi/view')).ecology.pendingPlanting.filter(o => o.kind === 'Plant');
      assert.deepEqual((await orders()).map(o => o.speciesId), ['beech']);
      if (!desktop) {
        assert.match(await page.innerText('#learn-step'), /3D is unavailable.*Stand Map/s);
        await shot('10-fallback');
        await queueBeech(page, 8);
        await step('review-plant-plan');
        assert.equal(requests.length, 0);
        await plan();
        await page.locator('#pane-plan [data-planting-remove]').first().click();
        await step('pin-beech');
        await page.locator('#pane-plan [data-planting-remove]').first().click();
        await step('choose-planting');
        await click('[data-pane-button="tree"]');
        await queueBeech(page, 4);
        await step('pin-beech');
        await plan();
        await click('#approve');
        await page.locator('#execute:enabled').waitFor();
        await pinFirstSquare();
        assert.match(await page.innerText('#tutorial-how'), /Edit plan/);
        await plan();
        await click('#execute:enabled');
        await page.waitForFunction(() => store.state.ecology.planted.some(t => t.isActive) && !store.state.busy);
        await occupiedPin();
        await click('[data-pane-button="tree"]');
        await pinBeech(page, step);
        return;
      }

      await pinFirstSquare();
      await shot('same-square');
      const original = await pinBeech(page, step, 6);
      await pinFirstSquare();
      await pinBeech(page, step, 6);
      await click('#cell-pin');
      await step('pin-beech');
      await pinBeech(page, step, 6);
      const pin = await pinBeech(page, step);
      assert.notDeepEqual(pin, original);
      await shot('05-pin-set');
      await plan();
      await click('#approve');
      await page.locator('#edit-approved:visible').waitFor();
      await step('plant-beech');
      assert.match(await page.innerText('#tutorial-how'), /Edit plan/);
      await click('#walk-rack');
      await page.locator('#walk-banner:visible').waitFor();
      assert.equal(requests.length, 0);
      assert.equal(await page.evaluate(() => launches.length), 0);
      assert.equal(await page.isVisible('#walk-dialog'), false);
      await click('#walk-dismiss');
      await click('#edit-approved');
      await page.waitForFunction(() => !store.state.view.approved && !store.state.busy);
      await page.focus('#view25d-host');
      await page.keyboard.press('e');
      await page.waitForFunction(id => store.state.areaId !== id && !store.state.busy, pin.rackId);
      assert.deepEqual(await page.evaluate(() => store.readGroundPin()), pin);
      await shot('06-walk');
      const index = (await api('multi/view')).view.areas.findIndex(a => a.areaId === pin.rackId);
      assert.ok(index >= 0);
      const lesson = { id: '02-bringing-on-next-generation', stage: 3, plantSpeciesId: 'beech' };
      let group;
      for (const attempt of ['failed', 'cancel', 'empty', 'refused', 'oak', 'beech']) {
        const previous = requests.length;
        const registration = page.waitForResponse(r => r.url().endsWith('/unity-bridge/walk') && r.request().method() === 'POST');
        const status = page.waitForResponse(r => r.url().endsWith('/unity-bridge/status'));
        await click('#walk-rack');
        const flags = await (await status).json();
        assert.equal(flags.walkLesson, true);
        assert.ok(!('lesson' in flags));
        assert.equal(flags.draftPlanting, true);
        assert.equal(flags.draftPlantingRemoval, true);
        assert.equal(flags.draftSpotClear, true);
        await page.waitForFunction(n => launches.length > n, previous);
        const request = requests[previous], message = await page.evaluate(() => launches.at(-1));
        const opened = await (await registration).json();
        assert.deepEqual(request.lesson, lesson);
        assert.deepEqual(opened.lesson, lesson);
        assert.equal(opened.objective, null);
        assert.deepEqual(request.groundPin, pin);
        assert.equal(request.rackIndex, index);
        assert.equal(request.walkKind, 'rack');
        assert.equal(request.mode, 'mark');
        assert.equal(request.objective, null);
        assert.deepEqual(message, { type: 'ccf-walk-rack-3d', bridgeUrl: baseUrl + 'api/unity-bridge/',
          rackIndex: index, observeOnly: false, walkKind: 'rack' });
        const walk = await api('unity-bridge/walk');
        assert.equal(walk.mode, 'mark');
        assert.equal(walk.objective ?? null, null);
        assert.deepEqual(walk.groundPin, pin);
        if (attempt === 'beech') console.log('Launch', JSON.stringify({ request, reply: opened, message: { ...message, bridgeUrl: '<session>/api/unity-bridge/' } }));
        if (attempt === 'failed') {
          await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
          await step('plant-beech');
          assert.match(await page.innerText('#learn-step'), /3D is unavailable.*Stand Map/s);
          continue;
        }
        assert.deepEqual(walk.lesson, lesson);
        assert.deepEqual((await api('unity-bridge/status')).lesson, lesson);
        if (attempt === 'cancel') await click('#walk-cancel');
        else {
          const { leaseId } = await api('unity-bridge/lock', {});
          try {
            const snap = await api('unity-bridge/rack-snapshot?rack=' + index);
            assert.equal(snap.rack.areaId, pin.rackId);
            assert.deepEqual(snap.walk.lesson, lesson);
            assert.deepEqual((await api('unity-bridge/status')).lesson, lesson);
            assert.equal(snap.objective, null);
            if (attempt !== 'empty') {
              const first = (await orders())[0];
              const item = { kind: 'Plant', areaId: pin.rackId, speciesId: attempt === 'oak' ? 'sessile-oak' : 'beech',
                xM: attempt === 'refused' ? first.xm : pin.x, zM: attempt === 'refused' ? first.zm : pin.z };
              const planting = [item];
              if (attempt === 'beech') {
                for (const kind of ['Shelter', 'SpotClear']) planting.push({ kind, areaId: pin.rackId, xM: pin.x, zM: pin.z });
              }
              const body = { walkId: walk.walkId, fence: snap.fence, requestId: crypto.randomUUID(), planting };
              const reply = await api('unity-bridge/proposals', { ...body, leaseId });
              if (attempt === 'beech') {
                group = reply.planting.results;
                assert.deepEqual(group.map(r => [r.kind, r.accepted]), planting.map(p => [p.kind, true]));
                console.log('Group', JSON.stringify({ request: { ...body, leaseId: '<redacted>' }, reply }));
              }
              const result = reply.planting.results[0];
              console.log(attempt, result.code);
              assert.equal(result.accepted, attempt !== 'refused');
            }
          } finally { await api('unity-bridge/unlock', { leaseId }); }
        }
        await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
        assert.ok(!('lesson' in await api('unity-bridge/status')));
        if (attempt === 'beech') break;
        if (attempt === 'oak') await occupiedPin();
        else {
          await step('plant-beech');
          assert.match(await page.innerText('#tutorial-how'), /second European beech.*try again/s);
        }
        assert.ok(await page.isEnabled('#walk-rack'));
        assert.equal((await orders()).filter(o => o.speciesId === 'beech').length, 1);
        if (attempt === 'oak') {
          const oak = (await orders()).find(o => o.speciesId === 'sessile-oak');
          await plan();
          await click('#pane-plan [data-planting-remove="' + oak.orderId + '"]');
          await step('plant-beech');
          assert.match(await page.innerText('#tutorial-how'), /second European beech.*try again/s);
          await click('[data-pane-button="tree"]');
        }
      }
      await step('review-plant-plan');
      await page.locator('#opening-veil').waitFor({ state: 'hidden' });
      await page.locator('#walk-toast').filter({ hasText: '3 draft orders in Work Plan, including Clear undergrowth' }).waitFor();
      await shot('07-returned');
      await plan();
      const spot = group[2];
      assert.deepEqual(await page.locator('#walk-marks li').allTextContents(),
        group.map((r, i) => r.orderId + ' · ' + ['Plant', 'Tree shelter', 'Clear undergrowth'][i]));
      for (const { orderId } of group) assert.ok(await page.isVisible('#pane-plan [data-planting-remove="' + orderId + '"]'));
      await page.waitForFunction(id => diag().management.spot.orders.some(o => o.orderId === id && o.state === 'Pending'), spot.orderId);
      assert.deepEqual((await orders()).map(o => o.speciesId), ['beech', 'beech']);
      await shot('08-work-plan');
      await click('#approve');
      await click('#execute:enabled');
      await step('advance-regen');
      const { view, ecology } = await api('multi/view');
      assert.ok(ecology.patches.some(p => p.areaId === pin.rackId && p.xm === pin.x && p.zm === pin.z &&
        p.bramble === 0 && p.bracken === 0));
      await page.waitForFunction(pin => diag().management.spot.patches.some(p => p.xM === pin.x && p.zM === pin.z), pin);
      const living = ecology.planted.filter(t => t.isActive && t.speciesId === 'beech');
      assert.ok(living.length >= 2);
      assert.ok(!view.approved && !view.pending.length && !ecology.pendingPlanting.length && !ecology.approvedPlanting.length);
      console.log('Living beech', living.map(t => t.juvenileId));
      await shot('09-executed');
      await checkOverlays();
      if (await page.isVisible('#overlays-panel')) await click('#overlays-close');
      await page.focus('#view25d-host');
      await page.keyboard.press('q');
      await page.waitForFunction(id => store.state.areaId === id && !store.state.busy, living[0].areaId);
      await click('#side-more');
      await click('#side-more-menu [data-pane-button="trees"]');
      await click('[data-pj-select="' + living[0].juvenileId + '"]');
      await page.locator('#pj-facts').waitFor();
      await shot('planted');
      const planted = page.locator('#pj-facts div').filter({ hasText: 'Planted' });
      assert.equal(await planted.locator('dt').innerText(), 'Planted');
      assert.equal(await planted.locator('dd').innerText(), 'Year ' + living[0].plantingYear);

      await click('#tutorial-dock-lessons');
      await click('#tutorial-menu-pause');
      await idle();
      const paused = page.waitForResponse(r => r.url().endsWith('/unity-bridge/walk') && r.request().method() === 'POST');
      await click('#walk-rack');
      const response = await paused;
      assert.equal(response.status(), 200);
      assert.ok(!('lesson' in response.request().postDataJSON()));
      assert.ok(!('lesson' in await response.json()));
      assert.ok(!('lesson' in await api('unity-bridge/status')));
      await click('#walk-cancel');
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    } catch (error) {
      console.error(await page.locator('#learn-step').textContent(), errors);
      if (output) await page.screenshot({ path: join(output, 'failure-' + width + '.png') });
      throw error;
    } finally { await page.close(); }
  }
  try {
    await play(true);
    await play(false);
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'two beech, 0 console or page errors');
  } finally { await browser.close(); }
});
