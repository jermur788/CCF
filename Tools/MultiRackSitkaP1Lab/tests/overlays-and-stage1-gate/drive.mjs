// From the lab after a Release build: pass an evidence directory, viewport (e.g. 1280x720) and one mode below.
// The two ring arrays log switch, eligible trees, placements, valid IDs, mesh instances and best clear outline percentage.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing, passFirstCard } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const [out, size, mode] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const failures = [];
assert.ok(['builder', 'step10', 'gate', 'stages', 'skip', 'save', 'cut', 'early', 'paused', 'loadbypass', 'lesson-habitat', 'lesson-crop', 'builder-habitat', 'builder-crop'].includes(mode));
await withFreshServer(async ({ url }) => {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  // Inspect the mounted mesh as well as the renderer’s per-tree placement records.
  await page.route('**/map/view25d/adapter.js', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('function getDiagnostics() {',
      '$& window.standRoot = currentBuild?.rootGroup;')
      .replace(/function candidateObstruction\([^)]*\) \{/, '$& window.clearanceCalls = (window.clearanceCalls || 0) + 1;');
    await route.fulfill({ response, body });
  });
  const click = selector => page.locator(selector).click();
  const key = value => page.keyboard.press(value);
  const shot = label => page.screenshot({ path: join(out, size + '-' + label + '.png') });
  const card = () => page.locator('[data-tutorial-step-id]').getAttribute('data-tutorial-step-id');
  const step = id => page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
  const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const marks = () => page.evaluate(() => {
    const rack = store.state.view.areas[0];
    return [rack.cropTreeIds.length, rack.habitatTreeIds.length, store.state.view.pending.length];
  });
  const settle = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
  async function measure(label, route, kind) {
    await page.waitForFunction(() => store.state.candidates?.key === store.rootKey());
    await idle();
    await page.locator('#opening-veil, .view25d-veil:not(.is-ready)').first().waitFor({ state: 'hidden' });
    await page.waitForFunction(() => !diag().camera.snap.animating);
    await settle();
    const info = await page.evaluate(() => {
      const s = store.state, rack = store.currentArea(), scene = diag();
      return ['crop', 'habitat'].map(k => {
        const active = s.candidates[k].filter(t => t.areaId === s.areaId && store.treeIn(t.areaId, t.treeId)?.isLiving &&
          !rack.cropTreeIds.includes(t.treeId) && !rack.habitatTreeIds.includes(t.treeId));
        const drawn = scene.management.candidates[k];
        const mesh = standRoot.getObjectByName('mg-candidate-' + k + '-halo');
        // Sample the projected circumference against real hit targets AND visual
        // labels that accept no pointer events. Require at least 75% of one ring.
        const covers = [...document.querySelectorAll('.map-overlay > *, .ov-pill, .map-status, .ground-pin')]
          .filter(el => el.checkVisibility() && getComputedStyle(el).pointerEvents === 'none' &&
            (el.matches('.ground-pin') || getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'))
          .map(el => el.getBoundingClientRect());
        const clear = drawn.map(t => {
          let hits = 0;
          for (let i = 0; i < 72; i++) {
            const a = i * Math.PI / 36;
            const { clientX: x, clientY: y } = scene.projectWorldToClient(
              t.xM + t.radiusM * Math.cos(a), t.overheadY, t.zM + t.radiusM * Math.sin(a));
            if (!covers.some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) &&
                document.elementFromPoint(x, y)?.matches('.view25d-canvas')) hits++;
          }
          return Math.floor(100 * hits / 72);
        });
        return [document.querySelector('#cand-' + k + '-toggle').ariaPressed, active.length, drawn.length,
          drawn.every(t => active.some(a => a.treeId === t.treeId && a.areaId === t.areaId)),
          mesh?.visible && mesh.material.visible && mesh.material.opacity > 0 ? mesh.count : 0, Math.max(0, ...clear)];
      });
    });
    console.log(label, route, kind, JSON.stringify(info));
    for (const [i, k] of ['crop', 'habitat'].entries()) {
      const [on, available, count, valid, instances, visible] = info[i];
      if (on !== String(kind === k) || (count > 0) !== (kind === k && available > 0) || !valid || count !== instances || (count && visible < 75))
        failures.push([label, route, kind, k, info[i]]);
    }
  }

  async function rings(label) {
    for (const route of ['overlays', 'f']) {
      for (const kind of ['crop', 'habitat', 'off']) {
        if (route === 'overlays' && !await page.isVisible('#overlays-panel')) await click('#overlays-toggle');
        if (route === 'f') await key('f');
        else await click('#cand-' + (kind === 'off' ? 'habitat' : kind) + '-toggle');
        await measure(label, route, kind);
        if (kind !== 'off') await shot(label + '-' + kind + '-' + route);
      }
      if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
    }
  }

  async function openingMarks() {
    await step('crop');
    await click('#tutorial-find-example');
    await click('#crop-button:enabled');
    await step('mark');
    await page.locator('.comp-rows input[data-draft]:enabled').first().check();
    await click('#add-button');
    await step('habitat');
    await click('#tutorial-find-example');
    await click('#habitat-button:enabled');
    for (const id of ['solo-one', 'solo-two']) {
      await step(id);
      const label = await page.evaluate(() => store.treeLabel(store.currentArea().trees.find(t =>
        t.isCropCandidate && t.zm >= 20 && !store.currentArea().cropTreeIds.includes(t.treeId) &&
        !store.currentArea().habitatTreeIds.includes(t.treeId) && !store.state.view.pending.some(p => p.treeId === t.treeId)).treeId));
      await page.fill('#quick-id', label);
      await page.press('#quick-id', 'Enter');
      await page.waitForFunction(label => store.treeLabel(store.selectedId()) === label && !store.state.busy, label);
      await click('#crop-button:enabled');
    }
    await page.locator('[data-tutorial-step-id="rack1-framework"], [data-tutorial-step-id="marks-above"]').waitFor();
    assert.deepEqual(await marks(), [3, 1, 1]);
    if (await card() === 'rack1-framework') return;
    await step('marks-above');
    await key('o');
    await step('competitor-icons');
    await click('#tutorial-continue');
    await step('rack1-framework');
    assert.deepEqual(await marks(), [3, 1, 1]);
  }

  async function select(label) {
    await click('[data-pane-button="tree"]');
    await page.fill('#quick-id', label);
    await page.press('#quick-id', 'Enter');
    await page.waitForFunction(label => store.treeLabel(store.selectedId()) === label && !store.state.busy, label);
  }
  async function fell(label) {
    await select(label);
    await click('#add-reference');
    await idle();
  }
  async function pause() {
    await click('#tutorial-dock-lessons');
    await click('#tutorial-menu-pause');
    await page.locator('[data-tutorial-step-id]').waitFor({ state: 'hidden' });
  }
  async function skip(year) {
    if (year > 4) await pause();
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await page.waitForFunction(year => store.state.view.source.ecologicalYear === year && !store.state.busy, year);
  }
  async function chooseStage(id) {
    await click('#learn-open');
    const start = page.locator('[data-tutorial-start="' + id + '"]');
    await start.waitFor();
    if (await start.isEnabled()) await start.click();
    await idle();
    console.log('stage choice', id, await page.locator('[data-tutorial-step-id]').count(), await marks());
  }
  async function stages() {
    await click('#tutorial-half-done');
    await step('walk-mark');
    await click('#tutorial-half-done');
    await step('rack-overview');
    await click('#tutorial-continue');
    await step('rack2-habitat');
    await key('e');
    await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
    await key('f');
    await key('f');
    await page.waitForFunction(() => store.state.candidates?.habitat?.some(t => t.treeId === store.selectedId()));
    await click('#habitat-button');
    await step('rack2-thinning');
    await click('#extend-tab');
    await page.locator('#extend-accept:enabled').waitFor();
    assert.ok(await page.evaluate(() => store.state.candidateFilter.habitat &&
      diag().management.candidates.habitat.length > 0), 'Extend retains the enabled overlay');
    await click('[data-pane-button="tree"]');
    await key('f');
    await fell('R2-12');
    await step('thinning-execute');
    await click('#workplan-open');
    await click('#approve');
    await click('#execute:enabled');
    await step('advance1');
    await skip(4);
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    await step('review');
    await rings('stage2');
    await skip(8);
    await chooseStage('02-bringing-on-next-generation');
    await step('gap');
    await rings('stage3');
    // Later management can change the original trees without revoking Stage 1.
    await select(await page.evaluate(() => store.treeLabel(store.state.view.areas[0].cropTreeIds[0])));
    await click('#crop-button:enabled');
    await idle();
    assert.equal((await marks())[0], 2);
    await save('year8');
    await load('year8');
    assert.ok(['gap', 'inspect-gap'].includes(await card()), 'still in Stage 3 after changing the original trees');
    assert.equal((await marks())[0], 2);
    await skip(12);
    await chooseStage('s1-04-expanding-light');
    await step('cycle-rhythm');
    await rings('stage4');
  }
  async function save(slot) {
    await click('#menu-open');
    await click('#saves-open');
    await page.fill('#save-slot', slot);
    await click('#save-do');
    await page.locator('[data-load="' + slot + '"]').waitFor();
    await click('#saves-close');
    await click('#start-resume');
  }
  async function load(slot) {
    await click('#menu-open');
    await click('#saves-open');
    await click('[data-load="' + slot + '"]');
    await click('#load-do');
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
    await idle();
    console.log('load', slot, await page.locator('[data-tutorial-step-id]').count() ? await card() : 'paused', await marks());
  }
  try {
    await page.goto(url);
    await throughIntroduction(page);
    if (mode.startsWith('builder')) {
      await click('#woodland-open');
      await click('[data-d1-preset="scenario-1-replica"]');
      await click('#demo1-create');
    } else {
      await click('#start-guided');
      await beginFromBriefing(page);
      await passFirstCard(page);
    }
    await page.locator('#view25d-host canvas').waitFor();
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    await page.waitForFunction(() => diag()?.management);
    if (mode.includes('-')) {
      const [context, kind] = mode.split('-');
      const trees = kind === 'habitat' ? ['R1-75', 'R1-96'] : ['R1-99', 'R1-15'];
      const markButton = '#' + kind + '-button:enabled';
      const check = async (label, normal = false) => {
        await measure(label, 'left-on', kind);
        const layout = await page.evaluate(() => {
          const stack = document.querySelector('.ov-top-centre');
          const canvas = document.querySelector('.view25d-canvas').getBoundingClientRect();
          const blocks = [...document.querySelectorAll('#side, #tutorial-dock, #woodland-minimap, .map-tool-row, .ov-foot-row, .ov-pop, .ground-pin')]
            .filter(el => el.checkVisibility()).map(el => el.getBoundingClientRect());
          const fits = [...stack.children].filter(el => el.checkVisibility() && !el.classList.contains('sr-only')).every(el => {
            const r = el.getBoundingClientRect();
            return r.left >= canvas.left && r.right <= canvas.right && r.top >= canvas.top && r.bottom <= canvas.bottom &&
              !blocks.some(b => r.right > b.left && r.left < b.right && r.top < b.bottom && r.bottom > b.top);
          });
          return { fits, shifted: getComputedStyle(stack).translate !== 'none' };
        });
        console.log('labels', label, layout);
        if (!layout.fits || (normal && layout.shifted)) failures.push([label, layout]);
      };
      if (context === 'lesson') await step('crop');
      await key('f');
      if (kind === 'habitat') await key('f');
      await check('start', true);
      if (context === 'lesson') {
        await select('R1-99');
        await click('#crop-button:enabled');
        await step('mark');
        await check('first-crop');
        await page.locator('.comp-rows input[data-draft]:enabled').first().check();
        await click('#add-button');
        await step('habitat');
        await check('step4');
      } else {
        for (const tree of trees) {
          await select(tree);
          await click(markButton);
          await page.waitForFunction(k => store.currentArea()[k + 'TreeIds'].includes(store.selectedId()), kind);
          await check(tree);
        }
      }
      await shot(mode + '-left-on');
      // Exercise the same clearance with a real ground-cell centre near the shifted labels.
      if (mode === 'builder-habitat' && width === 1280) {
        const pin = await page.evaluate(() => {
          const label = document.querySelector('#map-status').getBoundingClientRect();
          const cells = store.state.view.areas.flatMap(rack => store.s4Area(rack.areaId).ground.map(cell => {
            const x = rack.extent.minXM + cell.centreU;
            const z = rack.extent.minZM + rack.extent.sideM - cell.centreV;
            const p = diag().projectWorldToClient(x, 0, z);
            return { x, z, rackId: rack.areaId, distance: Math.hypot(p.clientX - label.x - label.width / 2, p.clientY - label.bottom) };
          }));
          const nearest = cells.sort((a, b) => a.distance - b.distance)[0];
          store.setGroundPin(nearest);
          store.hooks.renderAll();
          return nearest;
        });
        console.log('pin beside labels', pin);
        await check('pinned');
        await shot('builder-habitat-pinned');
        await click('#map-clear-pin');
        await check('cleared');
      }
      const calls = () => page.evaluate(() => window.clearanceCalls);
      const before = await calls();
      await settle();
      await settle();
      console.log('idle checks', before, await calls());
      assert.ok(before > 0);
      assert.equal(await calls(), before, 'idle frames never repeat clearance');
      // Re-render the same view with the menu open. It must remain usable.
      await click('#overlays-toggle');
      await page.evaluate(() => window.dispatchEvent(new Event('resize')));
      await settle();
      assert.ok(await page.isVisible('#overlays-panel'));
      assert.equal(await calls(), before, 'identical frame reuses the clearance result');
      await click('#overlays-toggle');
      for (const w of width === 1280 ? [1920, 1280] : [1280, 1920]) {
        await page.setViewportSize({ width: w, height: w * 9 / 16 });
        await check('resize-' + w, w === 1920);
      }
      await click('#inspector-toggle');
      await check('collapsed', true);
      await click('#inspector-toggle');
      await check('expanded');
      if (context === 'builder') {
        for (const [command, rack] of [['e', 'MA-B'], ['q', 'MA-A']]) {
          await key(command);
          await page.waitForFunction(id => store.state.areaId === id, rack);
          await check(rack, command === 'e');
        }
        await key('z');
        await page.waitForFunction(k => store.currentArea()[k + 'TreeIds'].length === 1, kind);
        await check('undo', true);
        await select(trees[0]);
        await click(markButton);
        await page.waitForFunction(k => store.currentArea()[k + 'TreeIds'].length === 0, kind);
        await check('unmark', true);
        await save('switch');
        await load('switch');
        await check('load');
        await fell('R1-93');
        await click('#workplan-open');
        await click('#approve');
        await click('#execute:enabled');
        await page.waitForFunction(() => store.state.view.source.workRevision === 1 && !store.state.busy);
        await check('execute');
        await skip(4);
        await check('year4');
      } else {
        await click('#tutorial-find-example');
        await check('camera', true);
        await key('z');
        await step('mark');
        await check('undo', true);
      }
    } else if (mode === 'builder') {
      await rings('builder');
      // Deliberately use the real suggestions up. Keep the switch on through each revision.
      await key('f');
      await key('f');
      const labels = await page.evaluate(() => store.state.candidates.habitat
        .filter(t => t.areaId === store.state.areaId).map(t => store.treeLabel(t.treeId)));
      assert.ok(labels.length);
      for (const label of labels) {
        await page.fill('#quick-id', label);
        await page.press('#quick-id', 'Enter');
        await page.waitForFunction(label => store.treeLabel(store.selectedId()) === label && !store.state.busy, label);
        await click('#habitat-button:enabled');
        await page.waitForFunction(() => !store.state.busy && store.currentArea().habitatTreeIds.includes(store.selectedId()) &&
          store.state.candidates?.key === store.rootKey());
      }
      const left = await page.evaluate(() => store.state.candidates.habitat.filter(t => t.areaId === store.state.areaId &&
        !store.currentArea().habitatTreeIds.includes(t.treeId)).length);
      console.log('Builder Rack 1 Habitat remaining', left, 'after marking', labels);
      assert.equal(left, 0);
      assert.equal(await page.evaluate(() => diag().management.candidates.habitat.length), 0);
    } else if (mode === 'early') {
      await step('crop');
      await rings('step2');
      await select('R1-99');
      await click('#crop-button:enabled');
      await step('mark');
      await page.locator('.comp-rows input[data-draft]:enabled').first().check();
      await click('#add-button');
      await step('habitat');
      await rings('step4');
    } else if (mode === 'paused' || mode === 'loadbypass') {
      const genuine = mode === 'paused';
      const crop = async label => {
        await select(label);
        await click('#crop-button:enabled');
        await idle();
      };
      await step('crop');
      if (genuine) {
        await crop('R1-15');
        await step('mark');
      }
      await pause();
      if (genuine) {
        await select('R1-15');
        await page.locator('.comp-rows input[data-draft]:enabled').first().check();
        await click('#add-button');
        await idle();
        await select('R1-122');
        await click('#habitat-button:enabled');
        await idle();
        await crop('R1-42');
        await crop('R1-60');
      } else await fell('R1-93');
      await fell('R2-12');
      await click('#workplan-open');
      await click('#approve');
      await click('#execute:enabled');
      await page.waitForFunction(() => store.state.view.source.workRevision === 1 && !store.state.busy);
      assert.deepEqual(await marks(), genuine ? [3, 1, 0] : [0, 0, 0]);
      await skip(4);
      await save('year4');
      const stage2 = async label => {
        await chooseStage('s1-02-second-thinning');
        await shot(mode + '-' + label);
        const allowed = await page.isVisible('[data-tutorial-step-id="review"]');
        console.log(label, 'Stage 2 open', allowed);
        if (allowed !== genuine) failures.push(label);
        if (!allowed) await click('#learn-open');
      };
      await stage2('before-load');
      if (await page.isVisible('[data-tutorial-step-id="review"]')) await pause();
      await load('year4');
      await stage2('after-load');
      if (genuine && !failures.length) {
        await crop('R1-42');
        assert.equal((await marks())[0], 2);
        await step('review');
      }
    } else if (mode === 'cut') {
      await fell('R1-93');
      await fell('R2-12');
      await click('#workplan-open');
      await click('#approve');
      await click('#execute:enabled');
      await page.waitForFunction(() => store.state.view.source.workRevision === 1 && !store.state.busy);
      console.log('early execution', await card(), await marks());
      await shot('early-cut');
      assert.equal(await card(), 'crop');
    } else if (mode === 'skip') {
      await click('#advance-more');
      await click('#skip-review');
      await page.locator('#lesson-refusal').waitFor();
      await pause();
      await skip(4);
      await chooseStage('s1-02-second-thinning');
      await shot('skip');
      if (await page.isVisible('[data-tutorial-step-id="review"]')) failures.push('stage jump');
      else {
        await click('[data-tutorial-start="01-reading-releasing"]');
        await step('crop');
      }
    } else if (mode === 'stages') {
      await openingMarks();
      await stages();
    } else if (mode === 'save') {
      await save('empty');
      await openingMarks();
      await click('#tutorial-half-done');
      await step('walk-mark');
      await save('marked');
      await load('empty');
      await shot('empty');
      if (await card() !== 'crop') failures.push('empty save');
      await page.evaluate(() => {
        window.seen = [];
        new MutationObserver(() => {
          const id = document.querySelector('[data-tutorial-step-id]')?.dataset.tutorialStepId;
          if (id && seen.at(-1) !== id) seen.push(id);
        }).observe(document.querySelector('#learn-step'), { childList: true, subtree: true });
      });
      // A transient failure must leave the bookmark alone until the fenced retry.
      // An empty reply takes jsonCall's transport failure path without generating an HTTP console error.
      let reads = 0;
      await page.route('**/rack-snapshot?rack=0', route => ++reads === 1
        ? route.fulfill({ status: 204 }) : route.continue());
      await load('marked');
      await step('walk-mark');
      const cards = await page.evaluate(() => seen);
      console.log('pending save cards', cards, 'ranking requests', reads);
      assert.ok(reads >= 2);
      assert.ok(!cards.includes('mark'));
      assert.deepEqual(await marks(), [3, 1, 1]);
    } else {
      await openingMarks();
      if (mode === 'gate') {
        for (let i = 0; i < 5; i++) {
          await key('z');
          await idle();
          console.log('undo', await marks(), await card());
        }
        assert.deepEqual(await marks(), [0, 0, 0]);
        if (await page.locator('#tutorial-half-done').isVisible()) await click('#tutorial-half-done');
        await idle();
        await shot('gate-blocked');
        console.log('after attempted finish', await card(), await marks());
        if (await card() !== 'crop') failures.push('zero marks');
        else await openingMarks();
      } else {
        // The desktop host advertises a walk receiver. No walk is launched.
        await page.evaluate(() => { window.chrome.webview = { postMessage() {} }; });
      }
      if (await card() === 'rack1-framework') {
        await click('#tutorial-half-done');
        await step('walk-mark');
        await shot(mode === 'gate' ? 'gate-opened' : 'step10');
      }
      if (mode === 'gate') {
        if (!failures.length) assert.equal(await card(), 'walk-mark');
      } else await rings('step10');
    }
  } catch (error) {
    console.log(await page.locator('#learn-step').innerText());
    await shot('error-' + mode);
    throw error;
  } finally { await browser.close(); }
});
assert.deepEqual(failures, []);
