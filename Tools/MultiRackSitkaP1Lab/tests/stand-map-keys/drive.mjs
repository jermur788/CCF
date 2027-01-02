// From the lab after a Release build. An optional output directory captures the three screens and cursor rendering.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { TREE_LIST_CSV } from '../local-survey-upload/fixtures.mjs';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2];

// Headless screenshots omit the OS pointer. Draw the browser's computed URL at both scales.
async function renderPin(browser, url, size) {
  const page = await browser.newPage({ viewport: { width: 540, height: 380 } });
  try {
    await page.setContent(`<style>
      body { margin: 20px; background: #355144; color: #fffef3; font: 16px system-ui; text-align: center }
      h1 { font-size: 20px; margin: 0 0 5px }
      main { display: flex; justify-content: space-evenly; align-items: center; margin-top: 12px }
      figure { margin: 0 } div { position: relative; margin: auto }
      img { display: block; width: 100% }
      i { position: absolute; left: 50%; top: 84.375%; width: 8px; height: 8px;
          transform: translate(-50%, -50%); border: 1px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px #13221a }
      i::after { content: ''; display: block; margin: 2px; width: 4px; height: 4px; background: #ff584a; border-radius: 50% }
    </style>
    <h1>Plant cursor rendering</h1>Red dot marks the hotspot at (16, 27)
    <main>${[1, 8].map(scale => `<figure><div style="width:${32 * scale}px"><img><i></i></div>
      <figcaption>${scale === 1 ? 'Actual size' : '8× enlargement'}</figcaption></figure>`).join('')}</main>`);
    await page.locator('img').evaluateAll((images, src) => Promise.all(images.map(img => {
      img.src = src;
      return img.decode();
    })), url);
    await page.screenshot({ path: join(output, size + '-cursor-rendering.png') });
  } finally { await page.close(); }
}

async function exercise(page, url, size) {
  const click = selector => page.locator(selector).click();
  const key = name => page.keyboard.press(name);
  const esc = () => key('Escape');
  const visible = async (selector, expected = true) => assert.equal(await page.isVisible(selector), expected, selector);
  const noMenu = () => visible('#start-menu', false);
  const shot = name => output && page.screenshot({ path: join(output, size + '-' + name + '.png') });
  const heldEsc = async () => {
    await page.keyboard.down('Escape');
    await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');
  };
  const dismiss = async selector => {
    await page.locator(selector).first().waitFor();
    await esc();
    await page.locator(selector).first().waitFor({ state: 'hidden' });
    await noMenu();
  };

  // Stand in only for the desktop message sink. The server opens a real walk, cancelled through its own dialog.
  await page.addInitScript(() => {
    Object.defineProperty(window.chrome ??= {}, 'webview', { value: { postMessage() {} } });
  });
  await page.goto(url);
  await throughIntroduction(page, { onPage: async n => {
    if (!n) { await esc(); await visible('#intro-screen'); await noMenu(); }
  } });
  await click('#start-guided');
  await esc();
  await visible('#start-menu');
  await click('#start-guided');
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/multi/woodland/new', async route => { await held; await route.continue(); }, { times: 1 });
  try {
    await beginFromBriefing(page);
    await page.locator('#opening-veil').waitFor();
    await esc();
    await noMenu();
  } finally { release(); }
  await page.locator('#walk-dialog[open] #walk-cancel:enabled').waitFor({ timeout: 30000 });
  await heldEsc();
  await visible('#walk-dialog[open]');
  await noMenu();
  await click('#walk-cancel');
  await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 30000 });
  await page.evaluate(async () => {
    window.store = await import('./multi/store.js');
    window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
  });
  await page.locator('[data-tutorial-step-id="look-around"]').waitFor();
  if (await page.isVisible('#walk-dismiss')) await click('#walk-dismiss');
  // Play to the first guided panel cue. Cancelling the walk gives the opening card its Stand Map wording.
  const step = id => page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
  await click('#view25d-overhead');
  await step('crop');
  await click('#tutorial-find-example');
  await click('#crop-button:enabled');
  await step('mark');
  await page.locator('.comp-rows input[data-draft]:enabled').first().click();
  await click('#add-button');
  for (const [id, label, action] of [['habitat', 'R1-122', 'habitat'], ['solo-one', 'R1-15', 'crop'], ['solo-two', 'R1-4', 'crop']]) {
    await step(id);
    await click('#quick-id');
    await key('Control+a');
    await page.keyboard.type(label);
    await key('Enter');
    await page.waitForFunction(name => !store.state.busy && store.treeLabel(store.selectedId()) === name, label);
    await click('#' + action + '-button');
  }
  await step('marks-above');
  await click('#view25d-overhead');
  await step('competitor-icons');
  await dismiss('.tutorial-spotlight');
  await step('competitor-icons');
  await dismiss('#inspect-close');
  await click('#tutorial-dock-lessons');
  await click('#tutorial-menu-pause');
  await click('#side [data-pane-button="tree"]');
  console.log(size, 'intro, loading, walk and tutorial passed');

  const focus = () => page.evaluate(() => document.activeElement.id);
  await click('#map-key-toggle');
  await dismiss('#map-key-panel');
  assert.equal(await focus(), 'map-key-toggle');
  await esc();
  await visible('#start-menu');
  await shot('menu');
  await click('#start-settings');
  await esc();
  await visible('#start-menu-main');
  await heldEsc();
  await noMenu();
  assert.equal(await focus(), 'map-key-toggle');
  await heldEsc();
  await visible('#start-menu');
  await esc();
  await noMenu();

  // An earlier key handler owns this press. A native dialog must receive cancel exactly once.
  await page.evaluate(() => document.activeElement.addEventListener('keydown', e => e.preventDefault(), { once: true }));
  await esc();
  await noMenu();
  await key('?');
  await page.locator('#shortcuts-dialog').evaluate(dialog => {
    dialog.addEventListener('cancel', () => dialog.dataset.cancelled = 'yes', { once: true });
  });
  await heldEsc();
  await page.locator('#shortcuts-dialog[data-cancelled=yes]:not([open])').waitFor({ state: 'attached' });
  await noMenu();
  for (const [button, panel] of [['advance-more', 'advance-menu'], ['side-more', 'side-more-menu'],
    ['history-open', 'history-drawer'], ['encyclopedia-open', 'encyclopedia']]) {
    await click('#' + button);
    await dismiss('#' + panel);
  }
  await click('#quick-id');
  await key('Control+a');
  await key('f');
  assert.equal(await page.inputValue('#quick-id'), 'f');
  await esc();
  assert.equal(await page.inputValue('#quick-id'), '');
  await esc();
  await noMenu();
  await page.keyboard.type('R1-99');
  await key('Enter');
  await dismiss('#inspect-close');
  assert.equal(await page.evaluate(() => store.selectedId() || null), null);
  console.log(size, 'Menu, dialogs, panels, typing and tree inspection passed');

  await click('#overlays-toggle');
  const hint = page.getByText('Press F to cycle candidate overlays.', { exact: true });
  assert.ok(await hint.evaluate(n => {
    const { x, y, width, height } = n.getBoundingClientRect();
    return n.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }));
  await shot('overlays');
  await click('#overlays-panel .pop-help');
  await visible('#explain-popover');
  await visible('#overlays-panel');
  await dismiss('#overlays-panel');
  await dismiss('#explain-popover');
  for (const kind of ['crop', 'habitat', 'off']) {
    await key('f');
    await page.waitForFunction(k => ['crop', 'habitat'].every(name =>
      store.byId('cand-' + name + '-toggle').getAttribute('aria-pressed') === String(k === name)), kind);
    assert.deepEqual(await page.evaluate(() => store.state.candidateFilter), { crop: kind === 'crop', habitat: kind === 'habitat' });
  }
  console.log(size, 'F cycled Crop, Habitat, off');
  await click('[data-lens-btn="regeneration"]');
  const cursor = () => page.locator('.view25d-canvas').evaluate(node => getComputedStyle(node).cursor);
  for (const mode of ['cell', 'spot']) {
    await click('#mode-' + mode);
    await dismiss('#' + mode + '-panel');
    assert.equal(await page.evaluate(() => store.state.mapMode), 'tree');
  }
  await click('#zoom-fit');
  await page.waitForFunction(() => !diag().camera.snap.animating && !store.state.busy);
  // Find real tree pixels before Plant switches picking to the ground. Outside the racks a click must be refused.
  const points = await page.evaluate(() => {
    const canvas = document.querySelector('.view25d-canvas');
    const points = {};
    for (let y = innerHeight / 2; y < innerHeight - 110; y += 14) {
      for (let x = 70; x < innerWidth; x += 16) {
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const hit = diag().hitTestClientPoint(x, y);
        if (hit && hit.areaId !== store.state.areaId) continue;
        const kind = hit?.hitKind || 'outside';
        points[kind] ??= { x, y };
        if (points.tree && points.ground && points.outside) return points;
      }
    }
    return points;
  });
  assert.ok(points.ground && points.outside && points.tree, JSON.stringify(points));
  await click('#mode-plant');
  const pin = await cursor();
  const match = pin.match(/^url\("(data:image\/svg\+xml,.*)"\) 16 27, crosshair$/);
  assert.ok(match, pin);
  assert.match(decodeURIComponent(match[1]), /<path d='M16 27 /, 'pin tip matches the CSS hotspot');
  const move = async ({ x, y }) => {
    await page.mouse.move(x, y);
    assert.equal(await cursor(), pin);
  };
  await move(points.tree);
  await move(points.outside);
  await page.mouse.down();
  assert.equal(await cursor(), pin);
  await page.mouse.up();
  assert.equal(await page.evaluate(() => store.state.plantDraft), null);
  // A point at the foot of an adult is inside the rack but unavailable for planting. Verify the
  // real refusal out of page so the expected HTTP 409 is distinct from browser console errors.
  const stem = await page.evaluate(() => {
    for (const tree of store.currentArea().trees.filter(t => t.isLiving)) {
      const p = diag().projectWorldToClient(tree.xm, tree.elevationM || 0, tree.zm);
      if (p && document.elementFromPoint(p.clientX, p.clientY)?.matches('.view25d-canvas')) {
        return { x: Math.round(p.clientX), y: Math.round(p.clientY) };
      }
    }
  });
  await move(stem);
  await page.mouse.click(stem.x, stem.y);
  const data = await page.evaluate(async () => {
    const { areaId, xM, zM } = store.state.plantDraft;
    return { areaId, xM, zM, speciesId: store.byId('plant-species').value,
      fence: (await import('./multi/api.js')).currentFence() };
  });
  const refusal = await page.request.post(new URL('api/multi/plant/add', url).href,
    { data, headers: { Origin: new URL(url).origin } });
  assert.equal(refusal.status(), 409);
  assert.equal((await refusal.json()).refusal.code, 'PlantTooCloseToAdult');
  assert.equal(await cursor(), pin);
  await click('#plant-clear-draft');
  await move(points.ground);
  await shot('plant');
  await page.mouse.down();
  assert.equal(await cursor(), pin);
  await page.mouse.up();
  const draftPoint = await page.evaluate(() => {
    const draft = store.state.plantDraft;
    return { xM: draft.xM, zM: draft.zM };
  });
  const projected = await page.evaluate(({ xM, zM }) => diag().projectWorldToClient(xM, 0, zM), draftPoint);
  assert.ok(Math.hypot(projected.clientX - points.ground.x, projected.clientY - points.ground.y) < 0.01,
    JSON.stringify({ projected, point: points.ground }));
  await click('#plant-queue');
  await page.waitForFunction(() => !store.state.queueRunning && store.pendingPlantings().length === 1);
  await move(points.ground);
  await page.mouse.down();
  await page.mouse.move(points.ground.x + 20, points.ground.y + 20, { steps: 3 });
  assert.ok([pin, 'grabbing'].includes(await cursor()));
  await page.mouse.up();
  assert.equal(await cursor(), pin);
  assert.equal(await page.evaluate(() => store.state.plantDraft), null);
  await dismiss('#plant-panel');
  assert.equal(await cursor(), 'grab');
  await click('#workplan-open');
  await click('#approve');
  await click('#execute:enabled');
  await page.waitForFunction(() => !store.state.busy && store.state.ecology.planted.length === 1);
  const planted = await page.evaluate(() => {
    const sapling = store.state.ecology.planted[0];
    const { xM, zM } = store.worldFromMap(store.areaView(sapling.areaId), sapling.u, sapling.v);
    return { xM, zM };
  });
  // The Plant endpoint stores each world coordinate as a single-precision float.
  assert.deepEqual(planted, { xM: Math.fround(draftPoint.xM), zM: Math.fround(draftPoint.zM) });
  await click('#side-more');
  await click('#side-more-menu [data-pane-button="trees"]');
  await click('[data-pj-select]');
  await dismiss('#juvenile-panel');
  console.log(size, 'tools, pin, projected ground point, planting and sapling inspection passed');
  await click('#side-more');
  await click('#details-open');
  await click('#survey-upload-menu');
  await page.locator('#survey-upload-file').setInputFiles({ name: 'trees.csv', mimeType: 'text/csv', buffer: TREE_LIST_CSV });
  await click('#survey-upload-open:enabled');
  await page.locator('#inspection-view').waitFor();
  await esc();
  await visible('#inspection-view');
  await noMenu();
  await click('#inspection-exit');
  await page.waitForFunction(() => store.state.inspection === null);
  await visible('#inspection-view', false);
  console.log(size, 'survey inspection passed');
  return match[1];
}

const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
  args: chromiumLaunchArgs(1920, 1080) });
try {
  for (const [width, height] of [[1280, 720], [1920, 1080]]) {
    await withFreshServer(async ({ url }) => {
      assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
      const page = await browser.newPage({ viewport: { width, height } });
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      try {
        const size = width + 'x' + height;
        const pin = await exercise(page, url, size);
        if (output) await renderPin(browser, pin, size);
        assert.deepEqual(errors, []);
        console.log('PASS', width, height, '0 console or page errors');
      } finally { await page.close(); }
    });
  }
} finally { await browser.close(); }
