// Run from the lab after a Release UI build:  node tests/walk-rack/drive-walk.mjs <external screenshot dir> [1280|1920]
// Rack walks on the real /multi page: the live opening into Scenario 1 (tests/shared/opening-flow.mjs), then return toasts,
// cancelled, expired and refused walks, old leases and reloads. The desktop shell and the 3D player are simulated.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { withFreshServer, chromiumLaunchArgs, defaultChromiumExecutable } from '../shared/chromium-boot.mjs';
import { applyOpeningMutant, beginFromBriefing, noSidewaysOverflow, passFirstCard, returnToast, throughIntroduction,
  toastGone } from '../shared/opening-flow.mjs';

import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2];
assert.ok(output, 'provide a screenshot directory');
await mkdir(output, { recursive: true });

async function play({ url, baseUrl }, width, height) {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const bridgeUrl = baseUrl + 'api/unity-bridge/';
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const errors = [];
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text() + ' ' + (msg.location().url || '').replace(/^.*\/s\/[0-9a-f]{64}\//, '')); });
  const shot = async name => {
    await page.screenshot({ path: join(output, width + '-' + name + '.png') });
    if (name !== 'failure') await noSidewaysOverflow(page, width, name);
  };
  const click = selector => page.locator(selector).click();
  const key = name => page.keyboard.press(name);
  const text = (selector, part, timeout = 20000) => page.locator(selector).filter({ hasText: part }).waitFor({ timeout });
  // Since the one loading screen (303bed0c1) that screen names the walk; the dialog keeps the same title for screen readers.
  async function walkTitle(part) {
    await text('#opening-veil-status', part);
    assert.ok((await page.locator('#walk-title').textContent()).includes(part), 'the walk dialog has the same title');
    assert.ok(await page.locator(dialog).isVisible());
  }
  const walk = '#walk-rack';
  const dialog = '#walk-dialog';
  const origin = new URL(url).origin;
  async function api(path, body, expected = 200) {
    const response = await fetch(new URL(path, bridgeUrl), body === undefined ? {} : {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, expected, path + ' ' + data.error?.code);
    return data;
  }
  const snapshot = () => api('rack-snapshot?rack=1&bufferM=25');
  const view = async () => (await api('../multi/view')).view;
  async function edit(treeId) {
    const before = await view();
    const areaId = before.areas[1].areaId;
    await page.evaluate(async ({ areaId, treeId }) => {
      const commands = await import('./multi/commands.js');
      commands.sendCropMark(areaId, treeId, true);
    }, { areaId, treeId });
    await page.waitForFunction(id => window.store.state.view.areas[1].cropTreeIds.includes(id), treeId);
    assert.ok((await view()).areas[1].cropTreeIds.includes(treeId));
  }
  let messages = 0;
  async function open() {
    if (!messages) {
      await page.focus(walk);
      await key('Enter');
    } else await click(walk);
    await page.waitForFunction(n => window.sent.length === n, ++messages);
    // Only the two marking walks of Rack 1 belong to the lesson. A walk of Rack 2 at this step is an ordinary one, with no stage.
    assert.deepEqual(await page.evaluate(() => window.sent.at(-1)), { type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex: 1, observeOnly: false, walkKind: 'rack' });
    const registered = await api('walk');
    assert.equal(registered.state, 'opening');
    assert.equal(registered.rackIndex, 1);
    assert.equal(registered.bufferM, 25);
    await walkTitle('Opening Rack 2');
    return registered;
  }
  async function lock() {
    const { leaseId } = await api('lock', {});
    await walkTitle('Walking Rack 2');
    return leaseId;
  }
  // Focus must go back to the walk button (walk.js close()). A miss is recorded and fails the run at the end, so that it does
  // not hide the checks after it.
  const focusMisses = [];
  async function handedBack(message) {
    assert.equal(await page.locator(dialog).isVisible(), false);
    await page.locator('#opening-veil').waitFor({ state: 'hidden' });
    const focused = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
    if (focused !== 'walk-rack') focusMisses.push(message + ' → ' + focused);
    assert.equal((await api('status')).locked, false);
  }
  // A cancelled, expired or refused walk leaves a notice that the player dismisses.
  async function noticed(message, timeout) {
    await text('#walk-banner', message, timeout);
    assert.equal(await page.locator('#walk-toast').isVisible(), false, 'a notice never comes with a return toast');
    assert.ok(await page.evaluate(() => {
      const banner = document.querySelector('#walk-banner').getBoundingClientRect();
      return ['#map-status', '#tutorial-dock', '#side', '#inspector-toggle'].every(selector => {
        const node = document.querySelector(selector);
        if (!node.checkVisibility()) return true;
        const rect = node.getBoundingClientRect();
        return rect.right <= banner.left || rect.left >= banner.right || rect.bottom <= banner.top || rect.top >= banner.bottom;
      });
    }), 'walk banner clears the map status, tutorial and inspector');
    await handedBack(message);
  }
  // A normal return shows a toast that fades by itself.
  async function returned(message) {
    await returnToast(page, message);
    await handedBack(message);
  }
  const mark = async (leaseId, proposals) => {
    const rack = await snapshot();
    return api('proposals', { leaseId, fence: rack.fence, proposals });
  };
  // The Work Plan's list of what the walk changed: exactly these trees with exactly these words.
  async function listed(...rows) {
    const expected = await page.evaluate(rows => rows.map(([id, words]) => window.store.treeLabel(id) + ' · ' + words), rows);
    assert.deepEqual((await page.locator('#walk-marks li').allTextContents()).sort(), expected.sort());
    assert.equal(await page.locator('#walk-changes').evaluate(node => node.hidden), rows.length === 0);
  }
  // Rack 2's designations and the Fell orders, the same on the server and in the page.
  async function designated(crop, habitat, pending) {
    const read = v => ({ crop: [...v.areas[1].cropTreeIds].sort(), habitat: [...v.areas[1].habitatTreeIds].sort(), pending: v.pending.map(o => o.treeId).sort() });
    const expected = { crop: [...crop].sort(), habitat: [...habitat].sort(), pending: [...pending].sort() };
    assert.deepEqual(read(await view()), expected);
    assert.deepEqual(read(await page.evaluate(() => window.store.state.view)), expected);
  }
  try {
    await applyOpeningMutant(page);
    await page.goto(url);
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    await passFirstCard(page);
    await page.locator('#view25d-host canvas').waitFor();
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await page.locator(walk).focus();
    assert.ok(await page.evaluate(() => {
      const bar = document.querySelector('.ov-top-right').getBoundingClientRect();
      return document.querySelector('.ov-status').getBoundingClientRect().right < bar.left &&
        bar.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth;
    }), 'workspace bars fit');
    await shot('tutorial');

    await click('[data-pane-button="rack"]');
    await key('e');
    await page.waitForFunction(() => window.store.rackIndex(window.store.state.areaId) === 1);
    const before = await snapshot();
    const ids = before.trees.filter(t => t.isLiving && !t.inBuffer).map(t => t.treeId);
    await click(walk);
    await text('#walk-banner', 'CCFSimulator.exe');
    assert.deepEqual(await api('walk'), { state: 'idle' });
    await shot('standalone');
    await edit(ids[3]);
    await click('#history-open');
    assert.ok(await page.locator(walk).isDisabled());
    await click('#history-close');
    await page.evaluate(() => {
      window.sent = [];
      window.chrome.webview = { postMessage: value => window.sent.push(value) };
    });
    await open();
    await key('Escape');
    await key('q');
    await key('Tab');
    await key('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'walk-cancel');
    assert.equal(await page.evaluate(() => window.store.rackIndex(window.store.state.areaId)), 1);
    await shot('opening');
    const leaseId = await lock();
    await shot('walking');
    const snap = await snapshot();
    assert.equal(snap.rack.index, 1);
    const proposals = ['CropTree', 'HabitatTree', 'PendingFell'].map((mark, i) => ({ treeId: ids[i], mark }));
    const result = await api('proposals', { leaseId, fence: snap.fence, proposals });
    assert.equal(result.accepted, 3, JSON.stringify(result.results));
    await api('unlock', { leaseId });
    await returned('3 draft marks arrived from your 3D walk of Rack 2. Nothing was approved or felled.');
    await shot('return-toast');
    await toastGone(page);
    await listed([ids[0], 'Crop Tree'], [ids[1], 'Habitat Tree'], [ids[2], 'Pending Fell']);
    await designated([ids[3], ids[0]], [ids[1]], [ids[2]]);
    await click('#workplan-open');
    await text('#walk-marks', 'Crop Tree');
    await text('#walk-marks', 'Habitat Tree');
    await text('#walk-marks', 'Pending Fell');
    assert.match(await page.locator('#pending-total').textContent(), /1 pending Fell/);
    await shot('draft');
    const live = await view();
    assert.equal(live.approved, null);
    assert.equal(live.source.ecologicalYear, before.stand.year);
    assert.deepEqual(live.pending.map(o => o.treeId), [ids[2]]);
    assert.ok(live.areas[1].cropTreeIds.includes(ids[0]) && live.areas[1].habitatTreeIds.includes(ids[1]));
    assert.deepEqual((await snapshot()).trees.map(t => [t.treeId, t.isLiving]), before.trees.map(t => [t.treeId, t.isLiving]));
    assert.ok(await page.evaluate(ids => {
      const v = window.store.state.view;
      return !v.approved && v.pending[0].treeId === ids[2] && v.areas[1].cropTreeIds.includes(ids[0]) &&
        v.areas[1].habitatTreeIds.includes(ids[1]);
    }, ids));
    console.log(width, 'PASS tutorial, standalone, message, modal, three draft marks, year and living trees');
    await open();
    await api('unlock', { leaseId: await lock() });
    await returned('Back from your 3D walk of Rack 2. No draft marks came back.');
    await toastGone(page);
    await listed();
    await open();
    if (width === 1280) {
      await text('#walk-status', 'has not opened yet', 30000);
      await shot('waiting');
      // A broken status response must leave the independent cancellation request usable.
      await page.route(bridgeUrl + 'walk', route => route.fulfill({ status: 200, body: '{' }), { times: 1 });
      await text('#walk-status', 'Retrying');
      console.log(width, 'PASS ignored launcher and unreadable status, cancel available');
    }
    await click('#walk-cancel');
    await noticed('3D walk cancelled');
    await edit(ids[4]);
    await open();
    const old = await lock();
    assert.equal((await mark(old, [{ treeId: ids[5], mark: 'HabitatTree' }])).accepted, 1);
    await click('#walk-cancel');
    await noticed('1 mark stays in your draft Work Plan');
    await listed([ids[5], 'Habitat Tree']);
    await api('lock', { leaseId: old }, 409);
    await api('proposals', { leaseId: old, fence: (await snapshot()).fence, proposals }, 409);
    await edit(ids[6]);
    assert.ok((await view()).areas[1].habitatTreeIds.includes(ids[5]));
    await open();
    const swap = await lock();
    assert.equal((await mark(swap, [{ treeId: ids[0], mark: 'HabitatTree' }, { treeId: ids[1], mark: 'ClearMark' }])).accepted, 2);
    await api('unlock', { leaseId: swap });
    await returned('1 draft mark arrived from your 3D walk of Rack 2. 1 mark was removed. Nothing was approved or felled.');
    // The toast only counts. Which tree changed to what: ids[0] from Crop to Habitat Tree, ids[1] no longer a Habitat Tree.
    await listed([ids[0], 'Crop Tree → Habitat Tree'], [ids[1], 'Removed Habitat Tree']);
    await designated([ids[3], ids[4], ids[6]], [ids[0], ids[5]], [ids[2]]);
    await click('#approve');
    await page.waitForFunction(() => Boolean(window.store.state.view.approved));
    await click(walk);
    // An ordinary walk of Rack 2 offers to look around without marking. Nothing opens until the player chooses.
    await page.locator('#walk-title').filter({ hasText: 'Your Work Plan is approved' }).waitFor();
    assert.equal(await page.locator('#walk-status').innerText(), 'You can walk this rack, but you cannot add marks until you cancel the approved Work Plan.');
    assert.deepEqual(await page.locator(dialog + ' button:visible').allInnerTexts(), ['Back to the Woodland Map', 'Walk without marking']);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'walk-back');
    await click('#walk-back');
    await page.locator(dialog).waitFor({ state: 'hidden' });
    assert.deepEqual([await page.evaluate(() => window.sent.length), (await api('walk')).state], [messages, 'returned']);
    // Even an older client bypassing the page guard receives only an observe lease.
    const registration = await api('walk', { fence: (await snapshot()).fence, rackIndex: 1, walkKind: 'rack', mode: 'mark' });
    assert.equal(registration.mode, 'observe');
    await page.evaluate(() => window.store.hooks.checkWalk());
    const approved = await lock();
    const refusal = await api('proposals', { leaseId: approved, fence: (await snapshot()).fence,
      proposals: [{ treeId: ids[7], mark: 'CropTree' }] }, 409);
    assert.equal(refusal.error.code, 'WalkObserveOnly');
    await api('unlock', { leaseId: approved });
    await returned('Returned from 3D walk');
    assert.ok((await view()).approved);
    console.log(width, 'PASS empty return, cancel before/during, ordinary edits, old lease, swap, removal and approved plan');
    await api('walk', { fence: (await snapshot()).fence, rackIndex: 1, walkKind: 'rack', mode: 'mark' });
    await page.evaluate(() => window.store.hooks.checkWalk());
    const crash = await lock();
    await noticed('stopped responding', 75000);
    await api('lock', { leaseId: crash }, 409);
    await shot('expired');
    const independent = await api('lock', {});
    await page.reload();
    await walkTitle('Walking the woodland');
    await click('#walk-cancel');
    await noticed('3D walk cancelled');
    await api('unlock', { leaseId: independent.leaseId }, 409);
    assert.deepEqual(errors, []);
    await noSidewaysOverflow(page, width, 'end');
    console.log(width, 'PASS real 60-second expiry and reload during independent lock, zero console/page errors, zero horizontal overflow');
    assert.deepEqual(focusMisses, [], 'after every walk the keyboard focus is back on the walk button');
  } catch (error) {
    await shot('failure');
    console.error(width, errors, await page.locator('dialog[open], #walk-banner:not([hidden])').allTextContents());
    throw error;
  } finally { await browser.close(); }
}

const sizes = [[1280, 720], [1920, 1080]].filter(([width]) => !process.argv[3] || Number(process.argv[3]) === width);
assert.ok(sizes.length, 'optional width must be 1280 or 1920');
for (const [width, height] of sizes) {
  await withFreshServer(server => play(server, width, height), { label: 'walk-' + width });
}
