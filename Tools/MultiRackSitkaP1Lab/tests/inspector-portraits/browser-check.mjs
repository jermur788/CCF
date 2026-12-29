// Run against the built /multi host. PLAYWRIGHT_MODULE points to an existing Playwright installation.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';

const [size, output] = process.argv.slice(2);
assert.ok(['1920x1080', '1280x720'].includes(size) && output,
  'Usage: node tests/inspector-portraits/browser-check.mjs <1920x1080|1280x720> <evidence directory>');
assert.ok(process.env.PLAYWRIGHT_MODULE && process.env.BROWSER,
  'Set PLAYWRIGHT_MODULE to an existing Playwright entry point and BROWSER to the Chromium executable');
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const [width, height] = size.split('x').map(Number);
const frame = width === 1920 ? [64, 76] : [56, 66];
const species = ['sitka-spruce', 'sessile-oak', 'beech'];
const colors = {
  crop: ['rgb(228, 195, 132)', 'rgba(165, 137, 85, 0.667)'],
  habitat: ['rgb(63, 155, 84)', 'rgb(111, 191, 115)'],
};
const scratch = await mkdtemp(join(tmpdir(), 'ccf-portrait-browser-'));
const saveHome = join(scratch, 'data');
const fixture = join(scratch, 'fixture');
const fixtureFile = 'p1d-30m-sitka-adult-v1.sitkap1fx.json';
const consoleErrors = [], pageErrors = [], badResponses = [];
let passed = 0, failed = 0;
let server, browser, page;

function report(label, error) {
  const detail = error ? String(error.message || error).replace(/\/s\/[0-9a-f]{64}(?=\/)/g, '/s/<capability>') : '';
  if (error) failed += 1;
  else passed += 1;
  console.log(`${error ? 'FAIL' : 'PASS'} ${size} ${label}${detail ? '\n' + detail : ''}`);
}

async function check(label, run) {
  try { await run(); report(label); }
  catch (error) { report(label, error); }
}

async function launchServer() {
  await mkdir(fixture);
  await mkdir(saveHome);
  await copyFile(join('fixtures', 'derived', fixtureFile), join(fixture, fixtureFile));
  server = spawn(process.env.DOTNET || 'dotnet', ['src/Ui/bin/Release/net8.0/sitkap1-ui.dll', fixture, '--multi-experiment=ma-1-mixed'], {
    env: { ...process.env, XDG_DATA_HOME: saveHome }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const lines = createInterface({ input: server.stdout });
  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for MA-1-MIXED URL')), 20000);
    function done(callback, value) { clearTimeout(timer); callback(value); }
    server.once('error', (error) => done(reject, error));
    server.once('exit', (code) => done(reject, new Error('UI server stopped with code ' + code)));
    lines.on('line', (line) => {
      const address = line.match(/^Two-area MA-1-MIXED simulator: (http:\/\/127\.0\.0\.1:(\d+)\/s\/[0-9a-f]{64}\/multi)$/);
      if (!address) return;
      if ([5187, 33767, 43649, 46593].includes(Number(address[2]))) {
        done(reject, new Error('OS assigned a reserved port'));
      } else done(resolve, address[1]);
    });
  });
}

async function select(tree) {
  const search = page.locator('#quick-id');
  if (!await search.isVisible()) await page.locator('[data-pane-button="tree"]').click();
  await search.evaluate((el, treeId) => {
    el.value = treeId;
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }, tree.treeId);
  await page.locator('#pane-tree:not([hidden]) #insp-id').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#insp-id').textContent(), tree.title);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function snapshot() {
  return page.evaluate(async () => {
    const { state, itemOf, isHabitatTree, selectedId, treeIn } = window.portraitTestStore;
    const portrait = document.querySelector('#insp-portrait');
    const svg = portrait?.querySelector('svg');
    const styles = portrait && getComputedStyle(portrait);
    const head = document.querySelector('#inspector-body .ref-head');
    const id = selectedId();
    const tree = treeIn(state.areaId, id);
    const item = itemOf(state.areaId, id);
    const bounds = (el) => el.getBoundingClientRect().toJSON();
    const sizes = {};
    const measured = ['#pane-tree', '#tree-panel', '.ref-card', '.ref-head', '.ref-id', '.ref-top', '#insp-role', '.ref-title', '#insp-id', '#insp-chip'];
    for (const selector of measured) {
      const el = ['#pane-tree', '#tree-panel'].includes(selector)
        ? document.querySelector(selector) : document.querySelector('#inspector-body ' + selector);
      // The Close button extends into the grid gap. Its right edge is the only permitted overhang.
      const close = selector === '.ref-head' ? bounds(document.querySelector('#inspect-close')) : null;
      const limit = close ? Math.ceil(close.right - bounds(el).left) : 0;
      sizes[selector] = { rect: bounds(el), view: Math.max(el.clientWidth, limit), content: el.scrollWidth };
    }
    const definitions = svg ? [...svg.querySelectorAll('[id]')].map((el) => el.id) : [];
    const references = svg ? [...svg.querySelectorAll('*'), svg].flatMap((el) => [...el.attributes].flatMap(({ name, value }) => {
      if (name === 'aria-labelledby') return value.split(/\s+/);
      if (name === 'href' || name === 'xlink:href') return [value.slice(1)];
      return [...value.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]);
    })) : [];
    return {
      id, living: tree?.isLiving, crop: item?.isCrop, habitat: isHabitatTree(state.areaId, id), status: item?.status,
      slot: Boolean(portrait), key: portrait?.dataset.portrait, state: portrait?.dataset.portraitState,
      count: head.querySelectorAll('.tree-portrait svg').length,
      viewport: [innerWidth, innerHeight, document.documentElement.scrollWidth], sizes,
      cardRadius: getComputedStyle(document.querySelector('#inspector-body .ref-card')).borderRadius,
      art: svg && {
        frame: bounds(portrait), svg: bounds(svg), radius: styles.borderRadius,
        color: styles.borderTopColor, outline: styles.outlineColor, outlineWidth: styles.outlineWidth,
        viewBox: svg.getAttribute('viewBox'), aspect: [svg.preserveAspectRatio.baseVal.align, svg.preserveAspectRatio.baseVal.meetOrSlice],
        hidden: [portrait.getAttribute('aria-hidden'), svg.getAttribute('aria-hidden')], focusable: svg.getAttribute('focusable'),
        definitions, references, local: references.every((id) => svg.contains(document.getElementById(id))),
        unique: definitions.every((id) => document.querySelectorAll('[id="' + id + '"]').length === 1),
      },
    };
  });
}

function assertLayout(view, hasPortrait) {
  assert.deepEqual(view.viewport, [width, height, width], 'viewport and document width');
  assert.equal(view.cardRadius, '12px');
  for (const [selector, { rect, view: client, content }] of Object.entries(view.sizes)) {
    if (!rect.width) continue;
    assert.ok(content <= client, `${selector} horizontal overflow: ${content} > ${client}`);
    assert.ok(rect.x >= 0 && rect.right <= width, `${selector} sits outside the viewport`);
  }
  const head = view.sizes['.ref-head'].rect;
  const title = view.sizes['.ref-id'].rect;
  if (!hasPortrait) {
    assert.equal(title.x, head.x, 'title starts at the header edge with no portrait gap');
    return;
  }
  const { frame: box, svg } = view.art;
  assert.deepEqual([box.width, box.height], frame);
  assert.equal(view.art.radius, '12px');
  assert.ok(box.x === head.x && box.right < title.x && box.y >= head.y && box.bottom <= head.bottom,
    'portrait fits before the title and inside the header ' + JSON.stringify({ box, head, title }));
  assert.deepEqual([svg.x - box.x, svg.y - box.y, box.right - svg.right, box.bottom - svg.bottom], [1, 1, 1, 1],
    'SVG sits fully inside the one-pixel frame');
}

function assertPortrait(view, tree, role) {
  assert.equal(view.id, tree.treeId);
  assert.equal(view.key, `${tree.species}|${role}`);
  assert.equal(view.state, role);
  assert.equal(view.count, 1);
  assert.deepEqual([view.living, view.crop, view.habitat], [true, role === 'crop', role === 'habitat']);
  assert.deepEqual([view.art.color, view.art.outline], colors[role]);
  assert.equal(view.art.outlineWidth, '1px');
  assert.equal(view.art.viewBox, '0 0 112 132');
  assert.deepEqual(view.art.aspect, [6, 1], 'xMidYMid meet preserves the vector aspect');
  assert.deepEqual(view.art.hidden, ['true', 'true']);
  assert.equal(view.art.focusable, 'false');
  assert.ok(view.art.unique && view.art.local && view.art.definitions.length && view.art.references.length,
    'SVG IDs are unique in the document and local references resolve');
  assertLayout(view, true);
}

async function checkBlankTransition(living, blank, status) {
  await select(living);
  const before = await snapshot();
  assertPortrait(before, living, 'habitat');
  await select(blank);
  const missing = await snapshot();
  assert.equal(missing.id, blank.treeId);
  assert.equal(missing.status, status);
  assert.equal(missing.living, false);
  assert.equal(missing.slot, false, 'no portrait element remains mounted');
  assert.equal(missing.count, 0);
  assertLayout(missing, false);
  await screenshot(status.toLowerCase());
  await select(living);
  const after = await snapshot();
  assertPortrait(after, living, 'habitat');
  assert.ok(after.art.definitions.every((id) => !before.art.definitions.includes(id)), 'remounted SVG uses fresh IDs');
  await screenshot(`${status.toLowerCase()}-back-to-habitat`);
}

async function screenshot(name) {
  await page.screenshot({ path: join(output, `${size}-${name}.png`), animations: 'disabled' });
}

async function standTrees() {
  return page.evaluate(async () => {
    const { state, speciesOf, itemOf, treeLabel } = window.portraitTestStore;
    const area = state.view.areas.find((area) => area.areaId === 'MA-B');
    return area.trees.map(({ treeId, isLiving }) => ({
      treeId, isLiving, title: treeLabel(treeId), species: speciesOf(treeId), status: itemOf(area.areaId, treeId)?.status,
    }));
  });
}

try {
  await mkdir(output, { recursive: true });
  const address = await launchServer();
  browser = await chromium.launch({ executablePath: process.env.BROWSER, headless: true, chromiumSandbox: true,
    args: ['--use-angle=gl', '--ignore-gpu-blocklist'] });
  page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(15000);
  page.on('console', (message) => { if (['error', 'assert'].includes(message.type())) consoleErrors.push(message.text()); });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('response', (response) => { if (response.status() >= 400) badResponses.push(`${response.status()} ${new URL(response.url()).pathname}`); });
  await page.goto(address);
  for (let step = 0; step < 2; step += 1) await page.locator(`[data-intro-page="${step}"] [data-intro-next]`).click();
  await page.locator('[data-intro-page="2"] [data-intro-begin]').click();
  await page.locator('#start-controls').click();
  await page.evaluate(async () => {
    const main = document.querySelector('script[type="module"]').src;
    window.portraitTestStore = await import(new URL('store.js', main).href);
  });
  await page.waitForFunction(() => {
    const { state } = window.portraitTestStore;
    return state.woodlandChosen && state.view?.areas.some((area) => area.areaId === 'MA-B') && Boolean(state.ecology?.speciesByTreeId);
  });
  await page.locator('#view25d-host canvas').waitFor();
  await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 60000 });
  const trees = await standTrees();
  const targets = species.map((sp) => trees.find((tree) => tree.isLiving && tree.status === 'Living' && tree.species === sp));
  assert.ok(targets.every(Boolean), 'MA-B has a living tree of each species');
  console.log(`${size} MA-1-MIXED MA-B targets ${targets.map(({ treeId }) => treeId).join(', ')}`);
  console.log(`${size} initial MA-B living trees ${trees.filter((tree) => tree.isLiving).length}/${trees.length}`);
  assert.ok(await page.locator('#view25d-host canvas').isVisible(), 'the real stand canvas is visible');
  console.log(`${size} stand canvas visible`);

  for (const tree of targets) {
    await select(tree);
    const stem = await page.locator('#insp-form [data-stem]').getAttribute('data-stem');
    const original = ['coarse', 'forked', 'cavity', 'sweep'].includes(stem) ? stem : 'woodland';
    assert.equal((await snapshot()).key, tree.species + '|' + original, 'unmarked portrait follows the stem icon');
    await page.locator('#crop-button').click();
    await page.locator('#insp-portrait[data-portrait-state="crop"]').waitFor();
    await check(`${tree.species} Crop ${tree.treeId}`, async () => {
      assertPortrait(await snapshot(), tree, 'crop');
      await screenshot(`${tree.species}-crop`);
    });
    await page.locator('#crop-button').click();
    await page.locator('#insp-portrait[data-portrait-state="' + original + '"]').waitFor();
    assert.equal((await snapshot()).key, tree.species + '|' + original, 'unmarking restores the original portrait');
    await page.locator('#habitat-button').click();
    await page.locator('#insp-portrait[data-portrait-state="habitat"]').waitFor();
    await check(`${tree.species} Habitat ${tree.treeId}`, async () => {
      assertPortrait(await snapshot(), tree, 'habitat');
      await screenshot(`${tree.species}-habitat`);
    });
  }

  const felled = trees.find((tree) => tree.isLiving && tree.status === 'Living' && !targets.some((target) => target.treeId === tree.treeId));
  assert.ok(felled, 'there is a separate living tree available to fell');
  await select(felled);
  await page.locator('#add-reference').click();
  await page.waitForFunction((id) => window.portraitTestStore.itemOf('MA-B', id)?.status === 'PendingFell', felled.treeId);
  await page.locator('[data-pane-button="plan"]').click();
  await page.locator('#approve').click();
  await page.waitForFunction((id) => window.portraitTestStore.itemOf('MA-B', id)?.status === 'ApprovedFell', felled.treeId);
  await page.locator('#execute').click();
  // Wave 4: Execute on an approved plan runs at once (no Confirm felling dialog); no modal may open.
  assert.ok(await page.evaluate(NO_EXECUTE_MODAL), NO_EXECUTE_MODAL_LABEL);
  await page.waitForFunction((id) => window.portraitTestStore.itemOf('MA-B', id)?.status === 'Felled', felled.treeId);
  const living = targets[2];
  await check(`Habitat → executed Felled ${felled.treeId} → Habitat`, () => checkBlankTransition(living, felled, 'Felled'));

  let year = 0;
  let dead;
  // Wait for a real MA-B natural death through the engine rather than writing a fabricated status into the browser store.
  for (; year < 25 && !dead; year += 1) {
    await page.locator('#advance').click();
    await page.waitForFunction((next) => {
      const { state } = window.portraitTestStore;
      return state.view.source.ecologicalYear === next && !state.busy;
    }, year + 1);
    dead = (await standTrees()).find((tree) => tree.status === 'NaturalDead');
  }
  assert.ok(dead, 'MA-B has a natural death within 25 simulated years');
  const retained = (await standTrees()).find((tree) => tree.isLiving && targets.some((target) => target.treeId === tree.treeId));
  assert.ok(retained, 'a Habitat witness survives');
  await check(`Habitat → NaturalDead ${dead.treeId} in year ${year} → Habitat`, () => checkBlankTransition(retained, dead, 'NaturalDead'));

  await check('zero console errors', () => assert.deepEqual(consoleErrors, []));
  await check('zero page errors', () => assert.deepEqual(pageErrors, []));
  await check('zero HTTP errors', () => assert.deepEqual(badResponses, []));
} catch (error) {
  report('browser setup or interaction', error);
  console.log({ consoleErrors, pageErrors, badResponses });
} finally {
  await browser?.close();
  if (server?.pid && server.exitCode === null && server.signalCode === null) {
    const exit = new Promise((resolve) => server.once('exit', resolve));
    server.kill('SIGTERM');
    await exit;
  }
  await rm(scratch, { recursive: true, force: true });
  console.log(`${size} ${passed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}
