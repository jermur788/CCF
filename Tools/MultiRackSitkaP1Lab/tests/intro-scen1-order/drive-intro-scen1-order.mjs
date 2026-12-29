// The opening order, the Scenario 1 briefing and the observe-only walks, in headless Chromium with real clicks and routes.
// Run from the lab after a Release UI build:
//   PLAYWRIGHT_MODULE=<playwright entry> node tests/intro-scen1-order/drive-intro-scen1-order.mjs <screenshot dir> [width] [scenario]
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { withFreshServer, chromiumLaunchArgs, defaultChromiumExecutable } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { lessonById, scenarioOneLessonIds } from '../../src/Ui/multi/tutorial/curriculum.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [output, onlyWidth, onlyScenario] = process.argv.slice(2);
assert.ok(output, 'provide a screenshot directory');
await mkdir(output, { recursive: true });

const PROGRESS = 'ccf.multi.tutorial.v1';
const STEP1 = '#learn-step [data-tutorial-step-id="camera"]';
const completed = JSON.stringify({ schemaVersion: 1, opening: 'guided', activeLessonId: null, simplifyOverride: false,
  lessons: Object.fromEntries(scenarioOneLessonIds().map(id => [id, { completed: true, activeStepId: null, baselines: {},
    thenSnapshot: null, completedStepIds: lessonById(id).steps.map(step => step.id) }])) });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let checks = 0;
const ok = (value, what = 'expected true') => { checks++; assert.ok(value, what); };
const same = (actual, expected, what = `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`) => {
  checks++;
  assert.deepEqual(actual, expected, what);
};

async function openGame(server, width, height, { webview = false, progress = null, query = '' } = {}) {
  const bridgeUrl = server.baseUrl + 'api/unity-bridge/';
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(({ webview, progress, key }) => {
    if (progress && localStorage.getItem(key) === null) localStorage.setItem(key, progress);
    if (!webview) return;
    window.sent = [];
    Object.defineProperty(window.chrome ??= {}, 'webview', { configurable: true, value: { postMessage(message) {
      window.sent.push({ message, session: window.store?.state.view?.sessionId, recipe: window.store?.state.recipe });
      if (window.refuseMessage) throw Error('refused');
    } } });
  }, { webview, progress, key: PROGRESS });
  const page = await context.newPage();
  const errors = [], posts = [];
  page.on('pageerror', error => errors.push('page: ' + error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + new URL(response.url()).pathname.split('/').slice(3).join('/')); });
  page.on('request', request => { if (request.method() === 'POST') posts.push(new URL(request.url()).pathname.split('/api/')[1]); });

  const api = async (path, body) => {
    const response = await fetch(new URL(path, bridgeUrl), body === undefined ? {} : { method: 'POST',
      headers: { Origin: new URL(server.url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + JSON.stringify(data.error));
    return data;
  };
  const game = {
    page, errors, posts, api, bridgeUrl, width, height, webview,
    shot: name => page.screenshot({ path: join(output, width + '-' + name + '.png') }),
    click: selector => page.locator(selector).click(),
    visible: selector => page.locator(selector).isVisible(),
    text: async selector => (await page.locator(selector).innerText()).replace(/\s+/g, ' ').trim(),
    waitText: (selector, part, timeout = 20000) => page.locator(selector).filter({ hasText: part }).waitFor({ timeout }),
    focused: () => page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent.trim()),
    progress: () => page.evaluate(key => localStorage.getItem(key), PROGRESS),
    session: async () => (await api('../multi/view')).view.sessionId,
    count: path => posts.filter(post => post === path).length,
    sent: () => page.evaluate(() => window.sent.map(entry => entry.message)),
    async goto() {
      await page.goto(server.url + query);
      await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    },
    // The painted pages a player sees, until the Starting Menu.
    async passOpening() {
      const seen = [];
      while (await page.evaluate(() => document.querySelector('#intro-screen').open)) {
        seen.push(await page.locator('[data-intro-page]:visible').getAttribute('data-intro-page'));
        assert.ok(seen.length <= 4, 'the opening ends');
        await game.click('[data-intro-page]:visible :is([data-intro-next], [data-intro-begin])');
      }
      ok(await game.visible('#start-menu'), 'the opening ends at the Starting Menu');
      return seen;
    },
    briefingOpen: () => page.evaluate(() => document.querySelector('#intro-screen').open &&
      !document.querySelector('[data-intro-page="3"]').hidden),
    async toBriefing() {
      await game.click('#start-guided');
      ok(await game.briefingOpen(), 'the Scenario 1 button shows the briefing');
    },
    // Scenario 1, first step, ready to use.
    async inStep1(focus) {
      await page.locator(STEP1).waitFor({ timeout: 60000 });
      await page.waitForFunction(() => !window.store.state.busy);
      same(await page.locator('dialog[open]').count(), 0, 'no dialog is left over Step 1');
      same(await game.visible('#start-menu'), false);
      same(await game.text('#status-woodland-name'), 'Tutorial woodland');
      same((await api('status')).locked, false, 'no 3D lock is left');
      same(await page.evaluate(() => window.store.state.lock), null);
      same(await page.locator('#alert .alert-title').count(), 0, 'no alert is left');
      if (focus) same(await game.focused(), focus, 'focus in Step 1');
      ok(await page.locator('#tutorial-continue').isEnabled());
    },
    // A walk returning marks rebuilds the stand before closing, as on first entry.
    async walkClosed() { await page.locator('#walk-dialog').waitFor({ state: 'hidden', timeout: 90000 }); },
    async returnFrom3d() {
      const { leaseId } = await api('lock', {});
      await page.waitForFunction(() => document.querySelector('#walk-title').textContent.startsWith('Walking '));
      await api('unlock', { leaseId });
      await game.walkClosed();
    },
    async nextMessage(already) {
      await page.waitForFunction(count => window.sent.length > count, already, { timeout: 60000 });
      return (await game.sent())[already];
    },
    // Real unsaved work on the open woodland.
    async markATree() {
      const id = await page.evaluate(async () => {
        const { sendCropMark } = await import('./multi/commands.js');
        const area = window.store.state.view.areas[0];
        const tree = area.trees.find(t => t.isLiving && !area.cropTreeIds.includes(t.treeId));
        sendCropMark(area.areaId, tree.treeId, true);
        return tree.treeId;
      });
      await page.waitForFunction(tree => window.store.state.view.areas[0].cropTreeIds.includes(tree) &&
        !window.store.state.busy, id);
      return id;
    },
    // A woodland of the player's own from the builder, with a mark not saved yet. Returns its session.
    async customWork(stages) {
      await page.evaluate(([key, value]) => value ? localStorage.setItem(key, value) : localStorage.removeItem(key), [PROGRESS, stages]);
      await game.goto();
      await game.waitText('#intro-progress-label', 'Ready');
      await game.passOpening();
      await game.click('#woodland-open');
      await page.locator('#demo1-create:enabled').waitFor({ timeout: 30000 });
      const old = await game.session();
      await game.click('#demo1-create');
      if (await page.evaluate(() => window.store.state.hasUnsavedProgress)) await game.click('#demo1-replace');
      await page.waitForFunction(id => window.store.state.view.sessionId !== id && !window.store.state.busy, old, { timeout: 60000 });
      await game.markATree();
      return game.session();
    },
    // Begin Scenario 1 over unsaved work, as far as the discard question.
    async askToDiscard() {
      await game.click('#menu-open');
      await game.toBriefing();
      await game.click('[data-briefing-begin]');
      await page.locator('#woodland-confirm-box').waitFor({ timeout: 30000 });
    },
    // Agrees to discard, then closes the dialog while the answer is held back. Returns the function that lets it through.
    async discardThenClose(leave, answer) {
      let release, sent;
      const held = new Promise(resolve => { release = resolve; });
      const asked = new Promise(resolve => { sent = resolve; });
      await page.route('**/api/multi/woodland/new', async route => {
        const response = answer === 'created' ? await route.fetch() : null;
        sent();
        await held;
        await (response ? route.fulfill({ response }) : route.abort());
      }, { times: 1 });
      await game.click('#woodland-confirm-discard');
      await asked;
      if (leave === 'Escape') await page.keyboard.press('Escape');
      else await game.click('#woodland-cancel');
      await page.locator('#woodland-dialog').waitFor({ state: 'hidden' });
      await sleep(300);
      ok(await page.evaluate(() => { window.store.hooks.renderAll(); return window.store.state.busy; }), 'the create is still on its way');
      return release;
    },
    close: () => browser.close(),
  };
  return game;
}

const introMessage = bridgeUrl => ({ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex: 0, observeOnly: true, walkKind: 'intro' });

const scenarios = {
  // Title, loading bar, page order, and everything that must leave the simulator untouched. No desktop app.
  async opening(g) {
    const { page } = g;
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/ccf-intro-page-2-*.webp*', async route => { await held; await route.continue(); });
    await g.goto();
    const titleBoxes = () => page.evaluate(() => {
      const box = node => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect().toJSON(); };
      return { lines: [...document.querySelectorAll('#intro-screen .title0 > span')].map(node => ({ text: node.textContent.trim(), ...box(node) })),
        label: document.querySelector('#intro-progress-label').getBoundingClientRect().toJSON(),
        bar: document.querySelector('#intro-progress').getBoundingClientRect().toJSON(),
        next: document.querySelector('.foot0 button').getBoundingClientRect().toJSON() };
    });
    const bar = () => page.locator('#intro-progress').evaluate(node => ({ value: node.value, max: node.max }));
    await page.waitForFunction(() => document.querySelector('#intro-progress').value === 5 && document.fonts.size > 0);
    same(await bar(), { value: 5, max: 6 }, 'the bar waits for the one painting still loading');
    same(await g.text('#intro-progress-label'), 'Loading the simulator…');
    const loading = await titleBoxes();
    await page.locator('[data-intro-art="0"]').evaluate(image => image.decode());
    await sleep(500);
    await g.shot('title-loading');
    same(loading.lines.map(line => line.text), ['The', 'Continuous', 'Cover', 'Forester']);
    // THE has a small inset. The 4.2% staircase starts at Continuous.
    const offsets = [0.113, 0.11, 0.152, 0.1955];
    for (const [i, line] of loading.lines.entries()) {
      ok(Math.abs(line.left - g.width * offsets[i]) < 2, line.text + ' starts at its intended position');
      if (i) ok(line.top > loading.lines[i - 1].top, line.text + ' is on a lower line');
    }
    const last = loading.lines[3];
    const labelLeft = last.left + g.width * 0.0015;
    ok(Math.abs(loading.label.left - labelLeft) < 2 && Math.abs(loading.bar.left - labelLeft) < 2, 'label and bar align under FORESTER');
    ok(loading.label.top >= last.bottom && loading.label.top - last.bottom < g.height * 0.06, 'label straight under FORESTER');
    ok(loading.bar.top >= loading.label.bottom && loading.bar.bottom < loading.next.top && loading.bar.right < loading.next.left);
    ok(loading.lines.every(line => line.left >= 0 && line.right < g.width && line.top >= 0), 'nothing clipped');
    same(await page.getByRole('heading', { name: 'The Continuous Cover Forester', exact: true }).count(), 1);
    same(await page.getByRole('progressbar', { name: 'Loading the simulator…' }).count(), 1);
    // Continue works while the bar is still filling.
    await g.click('[data-intro-page="0"] [data-intro-next]');
    ok(await g.visible('[data-intro-page="1"]'));
    release();
    await page.waitForFunction(() => document.querySelector('#intro-progress').value === 6);

    await page.reload();
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await g.waitText('#intro-progress-label', 'Ready');
    const ready = await titleBoxes();
    same(ready.bar, loading.bar, 'nothing moves when loading finishes');
    same(ready.lines, loading.lines);
    await page.locator('[data-intro-art="0"]').evaluate(image => image.decode());
    await sleep(500);
    await g.shot('title');

    for (const [number, name] of [['1', 'What is Continuous-Cover Forestry?'], ['2', 'How CCF works over time']]) {
      await g.click('[data-intro-page]:visible [data-intro-next]');
      same(await page.locator('[data-intro-page]:visible').getAttribute('data-intro-page'), number);
      same(await g.text('[data-intro-page]:visible h3'), name);
      same(await g.text('[data-intro-page]:visible .page-count'), number + ' of 2');
      same(await page.locator('[data-intro-page]:visible .pips i').count(), 2, 'two dots');
      same(await page.locator('[data-intro-page]:visible .pips i.on').count(), 1);
      await page.locator('[data-intro-page]:visible .art').evaluate(image => image.decode());
      await sleep(300);
      await g.shot('page-' + number);
    }
    await page.keyboard.press('Escape');
    ok(await g.visible('[data-intro-page="1"]'), 'Escape goes back a page');
    await g.click('[data-intro-page="1"] [data-intro-next]');
    await g.click('[data-intro-page="2"] [data-intro-begin]');
    ok(await g.visible('#start-menu') && !(await g.briefingOpen()), 'page 2 leads to the Starting Menu, with no briefing');
    same(await g.focused(), 'start-guided');
    ok(!/of 3/.test(await page.evaluate(() => document.querySelector('#intro-screen').textContent)));

    // The briefing, and both ways back.
    const before = [await g.progress(), await g.session()];
    for (const leave of [() => g.click('[data-briefing-back]'), () => page.keyboard.press('Escape')]) {
      await g.toBriefing();
      same(await g.text('[data-intro-page="3"] h3'), 'Scenario One — Transforming a Sitka Plantation');
      same(await page.locator('[data-intro-page="3"] :is(.pips, .page-count)').count(), 0, 'no page count on the briefing');
      same(await page.getByRole('dialog', { name: 'Scenario 1 briefing' }).count(), 1);
      same(await g.focused(), 'Begin Scenario 1');
      await page.locator('[data-intro-art="3"]').evaluate(image => image.decode());
      await sleep(300);
      await g.shot('briefing');
      await leave();
      ok(!(await g.briefingOpen()) && await g.visible('#start-menu'), 'back at the Starting Menu');
      same(await g.focused(), 'start-guided');
      same([await g.progress(), await g.session()], before, 'nothing changed');
    }
    same(g.posts, [], 'nothing was sent');

    // The Enter that opens the briefing must not also begin Scenario 1 when it is held down.
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    ok(await g.briefingOpen(), 'a held Enter stops at the briefing');

    await g.click('[data-briefing-begin]');
    await g.inStep1('map-heading');
    same(g.count('multi/woodland/new'), 1);
    same(g.count('unity-bridge/walk'), 0, 'no walk without the desktop app');
    same(await g.api('walk'), { state: 'idle' });
    same(await g.visible('#walk-banner'), false, 'and no notice');
    await g.shot('step1-browser');

    // Nothing traps a player who comes back later.
    await g.click('#menu-open');
    await g.toBriefing();
    await page.keyboard.press('Escape');
    ok(await g.visible('#start-menu'), 'Escape leaves only the briefing, not the menu under it');
    await g.click('#start-resume');
    await g.inStep1();
    await g.click('#learn-open');
    await page.getByRole('button', { name: 'Open the Starting Menu' }).click();
    ok(await g.visible('#start-menu') && !(await g.briefingOpen()), 'Learn opens the menu, not the introduction');
    await g.click('#start-replay-intro');
    same(await g.text('#intro-progress-label'), 'Ready');
    same(await g.passOpening(), ['0', '1', '2'], 'the replay is the title and two pages');
    await g.click('#start-resume');
    await g.inStep1();
    await g.click('#tutorial-continue');
    await page.locator('#learn-step [data-tutorial-step-id="observe"]').waitFor();
    await g.click('#menu-open');
    same(await page.locator('#start-guided').getAttribute('data-scenario-one'), 'continue');
    await g.click('#start-guided');
    ok(!(await g.briefingOpen()) && await g.visible('#learn-step [data-tutorial-step-id="observe"]'), 'Continue resumes directly');
    same(g.count('multi/woodland/new'), 1);
  },

  // The shared helper other drivers use, and a painting that fails to load.
  async helper(g) {
    await g.page.route('**/ccf-intro-page-3-*.webp*', route => route.fulfill({ status: 404, body: '' }));
    await g.goto();
    await g.waitText('#intro-progress-label', 'Ready');
    const result = await dismissIntroOpening(await g.page.context().newCDPSession(g.page));
    same(result.pages, ['0', '1', '2']);
    ok(await g.visible('#start-menu'));
    same(g.errors.splice(0).filter(error => !/404/.test(error)), [], 'only the painting this scenario refused');
  },

  // The whole desktop path: briefing, woodland, intro walk, Step 1, then ordinary rack walks.
  async walk(g) {
    const { page, api, bridgeUrl } = g;
    await g.goto();
    same(await g.passOpening(), ['0', '1', '2']);
    let created = false;
    await page.route('**/api/multi/woodland/new', async route => { await sleep(1200); created = true; await route.continue(); });
    const old = await g.session();
    await g.toBriefing();
    await page.locator('[data-briefing-begin]').dblclick();
    await sleep(600);
    same([created, await g.sent(), g.count('unity-bridge/walk')], [false, [], 0], 'no walk before the woodland is open');
    same(await g.nextMessage(0), introMessage(bridgeUrl));
    const open = await page.evaluate(() => window.sent[0]);
    ok(open.session !== old && open.session === await g.session(), 'sent for the new woodland');
    same([open.recipe.widthM, open.recipe.laneCount, open.recipe.seed], [40, 2, 20261130]);
    const registered = await api('walk');
    same([registered.state, registered.rackIndex], ['opening', 0]);
    await g.waitText('#opening-veil-status', 'Opening the woodland in 3D');
    ok(await page.locator('#walk-cancel').isEnabled(), 'the walk can be cancelled while it opens');
    await g.shot('intro-walk-opening');
    await g.returnFrom3d();
    await g.inStep1('map-heading');
    same(await g.text('#walk-result'), 'Returned from 3D walk');
    await g.shot('step1-after-return');
    same([g.count('multi/woodland/new'), g.count('unity-bridge/walk'), (await g.sent()).length], [1, 1, 1], 'a double click starts once');

    // Walk This Rack in 3D, on Rack 2.
    await g.click('#tutorial-continue');
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.store.rackIndex(window.store.state.areaId) === 1);
    const rackMessage = { ...introMessage(bridgeUrl), rackIndex: 1, walkKind: 'rack' };
    await g.click('#walk-rack');
    same(await g.nextMessage(1), rackMessage);
    await g.returnFrom3d();
    same(await g.text('#walk-result'), 'Returned from 3D walk', 'a calm return with no marks');
    same([await g.focused(), (await api('status')).locked, await g.visible('#walk-changes')], ['walk-rack', false, false]);
    await g.shot('rack-return');
    await g.markATree(); // editing is unlocked again

    await g.click('#walk-rack');
    same(await g.nextMessage(2), rackMessage);
    const { leaseId } = await api('lock', {});
    const rack = await api('rack-snapshot?rack=1&bufferM=25');
    const trees = rack.trees.filter(t => t.isLiving && !t.inBuffer).slice(0, 2).map(t => t.treeId);
    const result = await api('proposals', { leaseId, fence: rack.fence,
      proposals: [{ treeId: trees[0], mark: 'CropTree' }, { treeId: trees[1], mark: 'PendingFell' }] });
    same(result.accepted, 2);
    await api('unlock', { leaseId });
    await g.walkClosed();
    same(await g.text('#walk-result'), 'Returned from 3D walk — 2 marks added to your draft Work Plan');
    await g.click('#workplan-open');
    same(await page.locator('#walk-marks li').count(), 2, 'marks that come back are still listed');

    // Cancelled walk: truthful, and Continue never opens another one.
    await g.click('#walk-rack');
    await g.nextMessage(3);
    await g.click('#walk-cancel');
    await g.walkClosed();
    same(await g.text('#walk-result'), '3D walk cancelled');
    await g.click('#menu-open');
    same(await page.locator('#start-guided').getAttribute('data-scenario-one'), 'continue');
    await g.click('#start-guided');
    await sleep(800);
    ok(!(await g.briefingOpen()));
    same([(await g.sent()).length, g.count('unity-bridge/walk'), g.count('multi/woodland/new')], [4, 4, 1], 'Continue opens no walk');
  },

  // Every other way the opening walk can end.
  async endings(g) {
    const { page, api, bridgeUrl } = g;
    await g.goto();
    await g.passOpening();
    const begin = async () => { await g.toBriefing(); await g.click('[data-briefing-begin]'); };
    await begin();
    same(await g.nextMessage(0), introMessage(bridgeUrl));
    await page.keyboard.press('Escape');
    ok(await g.visible('#walk-dialog'), 'a stray Escape does not close the walk');
    await g.click('#walk-cancel');
    await g.walkClosed();
    await g.inStep1('map-heading');
    same(await g.text('#walk-result'), '3D walk cancelled');
    await g.shot('step1-after-cancel');

    // Begin again on the same untouched woodland, look at another rack first, then reload the page during the walk.
    const session = await g.session();
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.store.rackIndex(window.store.state.areaId) === 1);
    await g.click('#menu-open');
    await begin();
    same(await g.nextMessage(1), introMessage(bridgeUrl), 'always the first rack');
    const lease = await api('lock', {});
    await page.waitForFunction(() => document.querySelector('#walk-title').textContent.startsWith('Walking the woodland'));
    await page.reload();
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await page.waitForFunction(() => document.querySelector('#walk-title').textContent.startsWith('Walking the woodland'));
    same(await page.evaluate(() => document.querySelector('#intro-screen').open), false);
    await api('unlock', { leaseId: lease.leaseId });
    await g.walkClosed();
    await g.inStep1('map-heading');
    same([await g.session(), g.count('multi/woodland/new')], [session, 1], 'the same woodland throughout');

    // The desktop app refuses the message.
    await page.evaluate(() => { window.refuseMessage = true; });
    await g.click('#menu-open');
    await begin();
    await g.waitText('#walk-result', 'You can start Scenario 1 here.');
    await g.inStep1('map-heading');
    await page.evaluate(() => { window.refuseMessage = false; });

    // The page server refuses the walk.
    await page.route('**/api/unity-bridge/walk', route => route.request().method() === 'POST'
      ? route.fulfill({ status: 409, json: { error: { code: 'UnityBridgeBusy', message: 'Busy' } } }) : route.continue());
    await g.click('#menu-open');
    await begin();
    await g.waitText('#walk-result', 'Could not start the walk. You can start Scenario 1 here.');
    await g.inStep1('map-heading');
    await page.unroute('**/api/unity-bridge/walk');
    same(g.errors.splice(0).filter(error => !/409/.test(error)), [], 'only the refusal this scenario made');

    // The 3D view dies. The lease runs out after 60 seconds.
    if (g.width === 1280) {
      const already = (await g.sent()).length;
      await g.click('#menu-open');
      await begin();
      await g.nextMessage(already);
      await api('lock', {});
      await g.waitText('#walk-result', 'The 3D view stopped responding', 75000);
      await g.inStep1('map-heading');
    }
  },

  // Other woodlands: New Woodland and Load never show the briefing, and unsaved work is never lost to a walk.
  async unsaved(g) {
    const { page, bridgeUrl } = g;
    await g.goto();
    await g.waitText('#intro-progress-label', 'Ready'); // the builder button does nothing until the first read has arrived
    await g.passOpening();
    await g.click('#woodland-open');
    ok(await g.visible('#demo1-builder') && !(await g.briefingOpen()), 'New Woodland opens the builder directly');
    await page.locator('#demo1-create:enabled').waitFor({ timeout: 30000 });
    await g.click('#demo1-create');
    await page.locator('#demo1-builder').waitFor({ state: 'hidden', timeout: 60000 });
    await page.waitForFunction(() => window.store.state.woodlandChosen && !window.store.state.busy);
    ok(!(await g.briefingOpen()) && !(await g.visible('#start-menu')), 'and then the new woodland');
    await g.click('#menu-open');
    await g.click('#saves-open');
    ok(!(await g.briefingOpen()), 'Load Saved Woodland opens the saves directly');
    await page.fill('#save-slot', 'mine');
    await g.click('#save-do');
    await g.waitText('#saves-status', 'Saved "mine"');
    await page.locator('#saves-rows').getByRole('button', { name: /^Load/ }).click();
    const beforeLoad = await g.session();
    await g.click('#load-confirm button:not(#load-cancel)');
    await page.locator('#saves-dialog').waitFor({ state: 'hidden', timeout: 60000 });
    ok(await g.session() !== beforeLoad && !(await g.briefingOpen()) && !(await g.visible('#start-menu')), 'a loaded woodland opens directly');
    same([await g.sent(), g.count('unity-bridge/walk')], [[], 0], 'no walk for other woodlands');

    const marked = await g.markATree();
    const mine = await g.session(), progress = await g.progress();
    const askToReplace = async () => {
      await g.click('#menu-open');
      await g.toBriefing();
      await g.click('[data-briefing-begin]');
      await page.locator('#woodland-confirm-box').waitFor({ timeout: 30000 });
    };
    await askToReplace();
    await g.click('#woodland-confirm-cancel');
    await g.click('#woodland-cancel');
    await askToReplace();
    await page.keyboard.press('Escape'); // closes the question without an answer
    await page.locator('#woodland-dialog').waitFor({ state: 'hidden' });
    same([await g.session(), await g.progress()], [mine, progress], 'Cancel keeps the woodland and the progress');
    ok((await g.api('../multi/view')).view.areas[0].cropTreeIds.includes(marked), 'and the unsaved mark');

    // A later Scenario 1 woodland, opened another way (Stage 1 from Learn), must not set off the walk that was cancelled.
    await g.click('#learn-open');
    await g.click('[data-tutorial-start="01-reading-releasing"]');
    await page.getByRole('button', { name: 'Create the starter woodland' }).click();
    await page.locator('#woodland-confirm-box').waitFor({ timeout: 30000 });
    await g.click('#woodland-confirm-discard');
    await page.waitForFunction(old => window.store.state.view.sessionId !== old && !window.store.state.busy, mine, { timeout: 60000 });
    await sleep(800);
    same([await g.sent(), g.count('unity-bridge/walk')], [[], 0], 'no walk after Cancel');

    await g.markATree();
    await g.click('#menu-open');
    await g.click('#woodland-open');
    await page.locator('#demo1-create:enabled').waitFor({ timeout: 30000 });
    const tutorial = await g.session();
    await g.click('#demo1-create');
    await g.click('#demo1-replace');
    await page.waitForFunction(old => window.store.state.view.sessionId !== old && !window.store.state.busy, tutorial, { timeout: 60000 });
    await g.markATree();
    const work = await g.session();
    await askToReplace();
    same(await g.sent(), [], 'no walk while the question is open');
    await g.click('#woodland-confirm-discard');
    same(await g.nextMessage(0), introMessage(bridgeUrl), 'agreeing opens the Scenario 1 woodland and its walk');
    ok(await g.session() !== work);
    await g.returnFrom3d();
    await g.inStep1('map-heading');
  },

  // The discard question closed while its create is on its way, and the create then fails: the start ends there, whatever is
  // opened next. (closing-* below are the same with a create that succeeds.)
  async closingFailed(g) {
    const { page, bridgeUrl } = g;
    await g.goto();
    await g.passOpening();
    await g.toBriefing();
    await g.click('[data-briefing-begin]');
    await g.nextMessage(0);
    await g.returnFrom3d();
    await g.inStep1('map-heading');
    await g.click('#menu-open');
    await g.click('#saves-open');
    await page.fill('#save-slot', 'scenario-one');
    await g.click('#save-do');
    await g.waitText('#saves-status', 'Saved "scenario-one"');
    for (const [stages, leave] of [[null, 'Escape'], [completed, 'Cancel']]) {
      const what = (stages ? 'Replay' : 'Start') + ', ' + leave + ': ';
      const mine = await g.customWork(stages);
      const progress = await g.progress(), walks = g.count('unity-bridge/walk');
      await g.askToDiscard();
      (await g.discardThenClose(leave, 'failed'))();
      await page.waitForFunction(() => !window.store.state.busy);
      await sleep(500);
      same([await g.session(), await g.progress()], [mine, progress], what + 'the woodland and the progress are kept');
      same(g.errors.splice(0).filter(error => !/ERR_FAILED/.test(error)), [], 'only the request this scenario dropped');
      await g.click('#menu-open');
      await g.click('#saves-open');
      await page.locator('#saves-rows').getByRole('button', { name: /^Load/ }).click();
      await g.click('#load-confirm button:not(#load-cancel)');
      await page.waitForFunction(id => window.store.state.view.sessionId !== id && !window.store.state.busy, mine, { timeout: 60000 });
      await sleep(1000);
      same(await g.text('#status-woodland-name'), 'Tutorial woodland');
      same([await g.progress(), await g.sent(), g.count('unity-bridge/walk')], [progress, [], walks], what + 'a Scenario 1 woodland loaded later starts nothing');
      // Nothing is stuck: closing after a failure with the question still open, then a normal Begin.
      const again = await g.customWork(stages);
      await g.askToDiscard();
      await page.route('**/api/multi/woodland/new', route => route.abort(), { times: 1 });
      await g.click('#woodland-confirm-discard');
      await g.waitText('#woodland-status', 'Refused');
      await g.click('#woodland-cancel');
      same(g.errors.splice(0).filter(error => !/ERR_FAILED/.test(error)), [], 'only the request this scenario dropped');
      same([await g.session(), await g.progress(), await g.sent()], [again, progress, []], what + 'closing after a failure drops the start');
      await g.askToDiscard();
      await g.click('#woodland-confirm-discard');
      same(await g.nextMessage(0), introMessage(bridgeUrl), what + 'a later Begin works as usual');
      await g.returnFrom3d();
      await g.inStep1('map-heading');
    }
  },

  // The woodland cannot be created: Step 1 offers its usual retry, and that retry opens no late walk.
  async failure(g) {
    const { page } = g;
    await g.goto();
    await g.passOpening();
    await page.route('**/api/multi/woodland/new', route => route.abort(), { times: 1 });
    await g.toBriefing();
    await g.click('[data-briefing-begin]');
    await page.locator('[data-tutorial-starter-error="transport"]').waitFor({ timeout: 30000 });
    same(g.errors.splice(0).filter(error => !/ERR_FAILED/.test(error)), [], 'only the request this scenario dropped');
    await page.getByRole('button', { name: 'Create the starter woodland' }).click();
    await g.inStep1();
    await sleep(800);
    same([await g.sent(), g.count('unity-bridge/walk'), await g.visible('#walk-banner')], [[], 0, false]);
  },

  // Replay over an existing Scenario 1 woodland, then a Replay begun before the page has its first read.
  async replay(g) {
    const { page, bridgeUrl } = g;
    await g.goto();
    await g.passOpening();
    same(await page.locator('#start-guided').getAttribute('data-scenario-one'), 'replay');
    let old = await g.session();
    const replay = async already => {
      await g.toBriefing();
      await g.click('[data-briefing-begin]');
      same(await g.nextMessage(already), introMessage(bridgeUrl));
      const open = await page.evaluate(() => window.sent.at(-1).session);
      ok(open !== old && open === await g.session(), 'a fresh woodland');
      await g.returnFrom3d();
      await g.inStep1('map-heading');
      same(JSON.parse(await g.progress()).lessons['s1-02-second-thinning'], undefined, 'the stages start again');
      old = open;
    };
    await replay(0);
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [PROGRESS, completed]);
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const hold = async route => { await held; await route.continue(); };
    await page.route(/\/api\/multi\/(view|stand)/, hold);
    await page.reload();
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await g.passOpening();
    same(await page.evaluate(() => window.store.state.view), null, 'no woodland read yet');
    setTimeout(release, 2000);
    await replay(0);
  },
};

const options = { walk: { webview: true }, endings: { webview: true }, unsaved: { webview: true, query: '?unlock=builder' },
  closingFailed: { webview: true, query: '?unlock=builder' }, failure: { webview: true }, replay: { webview: true, progress: completed } };

// Closing the discard question after agreeing to it does not stop the create, so Scenario 1 still starts, once. Each way of
// closing is its own scenario, with and without the desktop app.
async function closing(g, stages, leave, beginAgain) {
  const { page, bridgeUrl } = g;
  await g.goto();
  const mine = await g.customWork(stages);
  const creates = g.count('multi/woodland/new');
  await g.askToDiscard();
  const release = await g.discardThenClose(leave, 'created');
  if (beginAgain) { // while the first one is on its way
    await g.click('#menu-open');
    await g.toBriefing();
    await g.click('[data-briefing-begin]');
  }
  release();
  await page.waitForFunction(id => window.store.state.view.sessionId !== id && !window.store.state.busy, mine, { timeout: 60000 });
  await sleep(1500);
  ok(await g.visible(STEP1), 'Step 1 arrives');
  same([g.count('multi/woodland/new') - creates, g.count('unity-bridge/walk')], [1, g.webview ? 1 : 0], 'one create, and one walk with the app');
  if (g.webview) {
    same(await g.sent(), [introMessage(bridgeUrl)], 'one intro message');
    await g.returnFrom3d();
  } else same(await g.visible('#walk-banner'), false, 'silent without the app');
  await g.inStep1('map-heading');
  const progress = JSON.parse(await g.progress());
  same([progress.activeLessonId, progress.lessons['s1-02-second-thinning']], ['01-reading-releasing', undefined], 'Stage 1 from the start');
}
for (const webview of [true, false]) {
  for (const [mode, stages] of [['start', null], ['replay', completed]]) {
    for (const leave of ['Escape', 'Cancel']) {
      const name = ['closing', mode, leave.toLowerCase(), webview ? 'app' : 'browser'].join('-');
      scenarios[name] = g => closing(g, stages, leave);
      options[name] = { webview, query: '?unlock=builder' };
    }
  }
}
scenarios['closing-begin-again'] = g => closing(g, completed, 'Escape', true);
options['closing-begin-again'] = { webview: true, query: '?unlock=builder' };
const sizes = [[1920, 1080], [1280, 720]].filter(([width]) => !onlyWidth || Number(onlyWidth) === width);
assert.ok(sizes.length, 'width is 1920 or 1280');
let failed = 0;
for (const [width, height] of sizes) {
  for (const [name, play] of Object.entries(scenarios)) {
    if (onlyScenario && onlyScenario !== name) continue;
    const from = checks;
    try {
      await withFreshServer(async server => {
        const game = await openGame(server, width, height, options[name]);
        try {
          await play(game);
          same(game.errors, [], 'no console, network, policy or page errors');
        } catch (error) {
          await game.shot('failure-' + name);
          console.error(game.errors);
          throw error;
        } finally { await game.close(); }
      }, { label: 'intro-' + name });
      console.log(`${width}x${height} PASS ${name}: ${checks - from} checks`);
    } catch (error) {
      failed++;
      console.error(`${width}x${height} FAIL ${name}:`, error);
    }
  }
}
console.log(failed ? failed + ' scenario(s) failed' : `ALL PASS: ${checks} checks`);
process.exit(failed ? 1 : 0);
