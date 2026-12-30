// Run from the lab after a Release build. All woodland and save data are disposable.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';
import { LESSON, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as third } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
const scratch = join(homedir(), 'ccf-scratch');
const output = join(scratch, '2d-s1-paintings-proof-20261229');
await mkdir(output, { recursive: true });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const viewport = { width: 1920, height: 1080 };
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM || chromium.executablePath(),
  args: chromiumLaunchArgs(viewport.width, viewport.height) });

async function run({ url, baseUrl }, planting) {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(12000);
  const errors = [];
  const art = new Map();
  page.on('response', r => {
    const route = r.url().slice(baseUrl.length);
    if (route.startsWith('multi/intro/art/')) art.set(route, r);
    if (r.status() >= 400 && !(r.status() === 409 && route === 'api/multi/plant/add')) errors.push([route, r.status()]);
  });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !(planting && m.location().url.endsWith('/plant/add') && m.text().includes('409')))
      errors.push(m.text());
  });
  await page.addInitScript(() => {
    window.csp = [];
    // Chromium can discard large response bodies before Playwright reads them. Hash the original fetch in flight.
    const request = window.fetch;
    window.paintingHashes = {};
    window.fetch = async (...args) => {
      const response = await request(...args);
      if (response.url.includes('/multi/intro/art/')) {
        paintingHashes[response.url] = response.clone().arrayBuffer().then(bytes => crypto.subtle.digest('SHA-256', bytes))
          .then(hash => Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join(''));
      }
      return response;
    };
    document.addEventListener('securitypolicyviolation', e => csp.push(e.violatedDirective));
  });
  const click = selector => page.locator(selector).click();
  const shot = async name => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.screenshot({ path: join(output, name + '.png') });
    console.log(name);
  };
  const step = id => page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
  const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const select = async label => {
    await idle();
    await page.fill('#quick-id', label);
    await page.press('#quick-id', 'Enter');
    await page.waitForFunction(want => !store.state.busy && store.selectedId() &&
      store.treeLabel(store.selectedId()) === want && store.currentReport()?.targetTreeId === store.selectedId(), label);
  };
  async function painting(n) {
    if (!n) return;
    const screen = page.locator('[data-intro-page="' + n + '"]');
    await screen.locator('img[src]').waitFor();
    const result = await screen.evaluate(async node => {
      const img = node.querySelector('img');
      await Promise.all([img.decode(), document.fonts.ready]);
      const bounds = node.getBoundingClientRect();
      const clipped = [];
      let lines = 0;
      function check(box, label) {
        if (box.left < Math.max(0, bounds.left) - 1 || box.right > Math.min(innerWidth, bounds.right) + 1 ||
            box.top < Math.max(0, bounds.top) - 1 || box.bottom > Math.min(innerHeight, bounds.bottom) + 1)
          clipped.push(label);
      }
      check(img.getBoundingClientRect(), 'art');
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const t = walker.currentNode;
        if (!t.textContent.trim()) continue;
        const range = new Range();
        range.selectNodeContents(t);
        for (const rect of range.getClientRects()) { lines++; check(rect, t.textContent); }
      }
      const buttons = node.querySelectorAll('button');
      for (const b of buttons) check(b.getBoundingClientRect(), b.textContent);
      for (const el of [node, ...node.querySelectorAll('*')]) {
        if (el.textContent.trim() && el.clientWidth && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
          clipped.push(el.className || el.tagName);
      }
      const [scheme, data] = img.currentSrc.split(',');
      const digest = await crypto.subtle.digest('SHA-256', Uint8Array.from(atob(data), c => c.charCodeAt(0)));
      const painted = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      return { scheme, painted, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight,
        lines, buttons: buttons.length, clipped, csp, loadMs: Math.round(performance.now()) };
    });
    const route = 'multi/intro/art/ccf-intro-page-' + n + '-2560x1440.webp?v=' + (n === 2 ? '20261230' : '20261229');
    const response = art.get(route);
    assert.ok(response);
    const served = await page.evaluate(url => paintingHashes[url], response.url());
    const approved = n === 2 ? '2490e82518348787b88e27814ed02bdcad8f4f2869786fb863087ddd0b3d2f08' : sha(await readFile(join(scratch, '2d-design-mockups-20261228',
      'ccf-intro-page-' + n + '-monsted-2560x1440.webp')));
    const fetchMs = await page.evaluate(url => Math.round(performance.getEntriesByName(url)[0].duration), response.url());
    console.log({ route, status: response.status(), fetchMs, served, approved, ...result, errors });
    await shot('intro-' + n);
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['content-type'], 'image/webp');
    assert.equal(result.scheme, 'data:image/webp;base64');
    assert.equal(result.painted, served);
    assert.equal(served, approved);
    assert.deepEqual([result.naturalWidth, result.naturalHeight], [2560, 1440]);
    assert.ok(result.lines && result.buttons);
    assert.deepEqual([...result.clipped, ...result.csp, ...errors], []);
  }
  try {
    if (planting) await seedYearEight(page, baseUrl);
    await page.goto(url);
    await throughIntroduction(page, planting ? {} : { onPage: painting });
    if (planting) {
      await click('#saves-open');
      await click('[data-load="year8"]');
      await click('#load-do');
      await step('choose-planting');
    } else {
      await click('#start-guided');
      await beginFromBriefing(page, { onBriefing: () => painting(3) });
    }
    await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    if (planting) {
      assert.equal(await page.evaluate(() => store.state.view.source.ecologicalYear), 8);
      await click('[data-lens-btn="regeneration"]');
      await click('#view25d-overhead');
      await click('#mode-plant');
      // Click at the foot of a living tree, so the real Plant command refuses it.
      const canvas = page.locator('#view25d-host canvas');
      const target = await (await page.waitForFunction(() => {
        const choices = [];
        for (const t of store.currentArea().trees.filter(t => t.isLiving)) {
          const p = diag().projectWorldToClient(t.xm, t.elevationM || 0, t.zm);
          if (!p || document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') continue;
          const hit = diag().hitTestClientPoint(p.clientX, p.clientY);
          if (hit?.hitKind === 'ground' && Math.hypot(hit.xM - t.xm, hit.zM - t.zm) < 0.1)
            choices.push({ tree: t.treeId, distance: Math.hypot(p.clientX - innerWidth / 2, p.clientY - innerHeight / 2) });
        }
        return choices.sort((a, b) => a.distance - b.distance)[0]?.tree;
      })).jsonValue();
      // The camera can still be settling into Overhead. Check the preview before submitting the order.
      for (let attempt = 0; attempt < 3; attempt++) {
        const position = await canvas.evaluate((el, id) => {
          const t = store.currentArea().trees.find(t => t.treeId === id);
          const p = diag().projectWorldToClient(t.xm, t.elevationM || 0, t.zm);
          const b = el.getBoundingClientRect();
          return { x: p.clientX - b.left, y: p.clientY - b.top };
        }, target);
        await canvas.click({ position });
        const offset = await page.evaluate(id => {
          const t = store.currentArea().trees.find(t => t.treeId === id);
          const d = store.state.plantDraft;
          return d && Math.hypot(d.xM - t.xm, d.zM - t.zm);
        }, target);
        console.log('Preview offset (m)', offset);
        if (offset != null && offset < 0.4) break;
        assert.ok(attempt < 2, 'preview at adult stem');
      }
      await page.selectOption('#plant-species', 'beech');
      await click('#plant-queue');
      await page.waitForFunction(() => store.state.plantResult);
      await idle();
      const code = await page.evaluate(() => store.state.plantResult?.refused?.code);
      console.log('Year 8 refusal', code);
      assert.equal(code, 'PlantTooCloseToAdult');
      const how = await page.innerText('#tutorial-how');
      assert.match(how, /no room in that square/);
      assert.ok(how.includes(await page.evaluate(() => store.PLANTING_LIGHT_GUIDE)));
      await shot('stage3-refusal');
    } else {
      await step('look-around');
      assert.equal(await page.innerText('#tutorial-step-prompt'), 'Welcome to the Stand Map.');
      await click('#view25d-overhead');
      await step('crop');
      await click('#tutorial-find-example');
      await click('#crop-button');
      await step('mark');
      await page.locator('.comp-rows input[data-draft]:enabled').first().click();
      await click('#add-button');
      await step('habitat');
      await select('R1-122');
      await click('#habitat-button');
      for (const [id, label] of [['solo-one', 'R1-15'], ['solo-two', 'R1-4']]) {
        await step(id);
        await select(label);
        await click('#crop-button');
      }
      await step('marks-above');
      assert.equal(await page.getAttribute('.tutorial-progress', 'data-step-index'), '7');
      assert.equal(await page.getAttribute('.tutorial-progress', 'data-step-total'), '15');
      assert.equal(await page.innerText('#tutorial-step-prompt'), 'Find your marks on the Stand Map.');
      await shot('stage1-step7');
      // Test the live migration against copies of the old course before and after the inserted read.
      const migration = await page.evaluate(async () => {
        const { migrateLessonEntry } = await import('./multi/tutorial/runner.js');
        const { LESSON } = await import('./multi/tutorial/lessons/01-reading-releasing.js');
        const ids = LESSON.steps.map(s => s.id).filter(id => id !== 'competitor-icons');
        return ['marks-above', 'rack1-framework', 'walk-mark', 'advance1', null].map(activeStepId => {
          const entry = { course: 4, completed: !activeStepId, activeStepId, baselines: {},
            completedStepIds: activeStepId ? ids.slice(0, ids.indexOf(activeStepId)) : ids.slice() };
          migrateLessonEntry(LESSON, entry);
          return [entry.activeStepId, entry.completedStepIds.includes('competitor-icons'), migrateLessonEntry(LESSON, entry)];
        });
      });
      assert.deepEqual(migration, [['marks-above', false, false], ['rack1-framework', true, false],
        ['walk-mark', true, false], ['advance1', true, false], [null, true, false]]);
      console.log('Stage 1 migration', migration);
      await click('[data-pane-button="rack"]');
      await click('#view25d-overhead');
      await step('competitor-icons');
      await page.locator('#pane-tree .comp-row [data-crown]').first().waitFor();
      assert.equal(await page.locator('.comp-row [data-stem]').count(), 5);
      assert.equal(await page.locator('.comp-row [data-crown]').count(), 5);
      await shot('stage1-competitors');
      await select('R1-118');
      assert.ok(await page.locator('.comp-row [data-shield="Crop Candidate"]').count());
      await page.evaluate(() => store.hooks.focusTutorialExample({ areaId: store.state.areaId, treeId: store.selectedId() }));
      await page.locator('.comp-row [data-shield="Crop Candidate"]').first().waitFor();
      await shot('stage1-shields');
      await click('#tutorial-continue');
      await step('rack1-framework');
      await click('#overlays-toggle');
      if (!await page.evaluate(() => store.state.candidateFilter.crop)) await click('#cand-crop-toggle');
      await click('#overlays-close');
      await page.waitForFunction(() => diag().management.candidates.crop.length > 0);
      await select('R1-124');
      await page.evaluate(() => store.hooks.focusTutorialExample({ areaId: store.state.areaId, treeId: store.selectedId() }));
      await page.waitForFunction(() => store.currentReport()?.targetTreeId === store.selectedId());
      const pocket = await page.evaluate(() => ({
        selected: store.treeLabel(store.selectedId()),
        marks: store.currentArea().cropTreeIds.map(id => store.treeLabel(id)),
        fell: store.state.view.pending.map(o => store.treeLabel(o.treeId)),
        rings: diag().management.candidates.crop.map(t => store.treeLabel(t.treeId)),
      }));
      console.log(pocket);
      assert.deepEqual(pocket.marks, ['R1-4', 'R1-15', 'R1-99']);
      assert.deepEqual(pocket.fell, ['R1-93']);
      assert.equal(pocket.selected, 'R1-124');
      assert.ok(pocket.rings.includes('R1-110') && pocket.rings.includes('R1-121') && !pocket.rings.includes('R1-124'));
      await shot('rack1-pocket');
    }
    assert.deepEqual([...errors, ...await page.evaluate(() => csp)], []);
  } catch (e) {
    console.error('Card', await page.locator('#learn-step').textContent().catch(() => ''), errors);
    throw e;
  } finally { await page.close(); }
}

// Use the simulator's year skip and save routes, then resume at the planting card via browser progress.
async function seedYearEight(page, baseUrl) {
  async function api(route, body) {
    const r = await fetch(baseUrl + 'api/multi/' + route, { method: body ? 'POST' : 'GET',
      headers: { Origin: new URL(baseUrl).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.ok(r.ok, route + ' HTTP ' + r.status);
    return r.json();
  }
  const fence = async () => (await api('stand')).fence;
  const { economyEnabled, siteMoisture, jayAcornDispersal, stormModel, standingDeadwood, ...recipe } = LESSON.starter;
  await api('woodland/new', { fence: await fence(), choice: 'custom', presetId: null, builder: null, recipe, economyEnabled,
    confirmDiscardUnsaved: false, jayAcornDispersal, nearbyOakWoodland: false, stormModel, standingDeadwood, siteMoisture });
  for (const targetYear of [4, 8]) await api('year/skip', { fence: await fence(), targetYear });
  await api('save', { fence: await fence(), slot: 'year8', replaceExisting: false });
  const lessons = {};
  for (const lesson of [LESSON, STAGE_2, third]) {
    const ids = lesson.steps.map(s => s.id);
    const completed = lesson.stage < 3;
    lessons[lesson.lessonId] = { completed, course: 4, completedStepIds: completed ? ids : ids.slice(0, ids.indexOf('choose-planting')),
      activeStepId: completed ? null : 'choose-planting', baselines: {}, thenSnapshot: null };
  }
  await page.addInitScript(p => localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify(p)),
    { schemaVersion: 1, opening: 'guided', activeLessonId: third.lessonId, lessons, simplifyOverride: false });
}

try {
  assert.doesNotMatch(JSON.stringify(STAGE_2.steps), /\bT\b/);
  await withFreshServer(address => run(address, false));
  await withFreshServer(address => run(address, true));
  console.log('PASS Scenario 1 at 1920x1080');
} finally { await browser.close(); }
