// Run from the lab after a Release UI build:  node tests/walk-rack/drive-walk-focus.mjs [1280|1920]
// Where the keyboard focus is once the loading screen comes down. A 3D walk gives it back to Walk This Rack in 3D. Scenario 1's
// opening walk focuses Continue and then the lesson. Cancelled openings and unavailable buttons use the map heading.
// The desktop shell and the 3D player are simulated.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { withFreshServer, chromiumLaunchArgs, defaultChromiumExecutable } from '../shared/chromium-boot.mjs';
import { beginFromBriefing, throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function play({ url, baseUrl }, width, height) {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(45000);
  const errors = [];
  let refusing = false; // this driver's own failed read is on: its console line is expected
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !refusing) errors.push(m.text() + ' ' + (m.location().url || '').replace(/^.*\/s\/[0-9a-f]{64}\//, ''));
  });
  const origin = new URL(url).origin;
  async function api(path, body) {
    const response = await fetch(new URL(path, baseUrl + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + data.error?.code);
    return data;
  }
  const step = id => page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
  let passed = 0;
  const missed = [];
  async function focusIs(expected, label) {
    await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    await page.locator('#opening-veil').waitFor({ state: 'hidden' });
    const focused = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
    console.log(width, focused === expected ? 'PASS' : 'FAIL', label + ':', focused);
    if (focused === expected) passed++;
    else missed.push(label + ' → ' + focused);
  }
  // The 3D view opens and is closed again by the player.
  async function walkAndReturn() {
    await page.locator('#walk-dialog').waitFor();
    while ((await api('walk')).state !== 'opening') await page.waitForTimeout(50); // until the page has registered its walk
    const { leaseId } = await api('lock', {});
    await page.locator('#walk-title').filter({ hasText: 'Walking' }).waitFor({ state: 'attached' });
    await api('unlock', { leaseId });
  }
  async function clickWalk() {
    await page.locator('#walk-rack').click();
    await walkAndReturn();
  }
  // A walk that is already under way when the page loads. The player cancels it there.
  async function reloadDuringWalk() {
    await api('walk', { fence: (await api('rack-snapshot?rack=0')).fence, rackIndex: 0, walkKind: 'rack', mode: 'mark' });
    await page.reload();
    await page.locator('#walk-cancel').click();
  }
  try {
    await page.addInitScript(() => { window.chrome.webview = { postMessage() {} }; });
    await page.goto(url);
    await throughIntroduction(page);
    await page.locator('#start-guided').click();
    await beginFromBriefing(page);
    await walkAndReturn();
    await page.evaluate(() => {
      document.querySelector('#tutorial-dock').addEventListener('click', () => window.lessonClicks++);
    });
    for (const key of ['Enter', 'Space']) {
      if (key === 'Space') {
        await page.click('#menu-open');
        await page.click('#start-restart');
        await page.click('#app-confirm-do');
        await beginFromBriefing(page);
        await walkAndReturn();
      }
      await page.locator('#tutorial-map-welcome button:focus').waitFor();
      await page.evaluate(() => { window.lessonClicks = 0; });
      await page.keyboard.down(key);
      // Allow the native dialog close event and focus change to run before auto-repeat.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      for (let i = 0; i < 4; i++) await page.keyboard.down(key);
      await page.keyboard.up(key);
      await page.locator('#tutorial-map-welcome').waitFor({ state: 'detached' });
      await focusIs('tutorial-find-example', 'opening walk, held ' + key);
      const clicks = await page.evaluate(() => window.lessonClicks);
      if (clicks) missed.push(key + ' also activated the lesson ' + clicks + ' times');
      console.log(width, clicks ? 'FAIL' : 'PASS', key, 'lesson clicks', clicks);
    }
    await step('crop'); // the walk was the first card's visit, so the lesson is under way
    await clickWalk();
    await focusIs('walk-rack', 'walk on the second card');

    // Restart: a reload in the middle of the opening walk, which the player then cancels, is still the opening.
    await page.locator('#menu-open').click();
    await page.locator('#start-restart').click();
    await page.locator('#app-confirm-do').click();
    await beginFromBriefing(page);
    await page.locator('#walk-dialog').waitFor();
    while ((await api('walk')).state !== 'opening') await page.waitForTimeout(50);
    await page.reload();
    await page.locator('#walk-cancel').click();
    await focusIs('map-heading', 'opening walk found after a reload');
    await step('look-around');
    assert.equal(await page.innerText('#tutorial-step-prompt'), 'Welcome to the Stand Map.');
    await page.reload();
    await throughIntroduction(page);
    await page.click('#start-resume');
    await step('look-around');
    await clickWalk();
    await focusIs('walk-rack', 'walk started from the button on the first card');
    assert.equal(await page.locator('#tutorial-map-welcome').count(), 0, 'no second welcome after cancel, reload and retry');
    await step('crop');
    await clickWalk();
    await focusIs('walk-rack', 'ordinary walk');
    await reloadDuringWalk();
    await focusIs('walk-rack', 'walk found after a reload');

    await page.evaluate(() => { document.querySelector('#walk-rack').style.display = 'none'; });
    await page.evaluate(() => document.querySelector('#walk-rack').click());
    await walkAndReturn();
    await focusIs('map-heading', 'button hidden when the walk ends');
    await page.evaluate(() => { document.querySelector('#walk-rack').style.display = ''; });

    // Editing is locked (an earlier change was never confirmed) and the woodland cannot be read again after the walk, so the
    // lock stays, and with it the walk button stays disabled.
    await page.locator('#walk-rack').click();
    await page.locator('#walk-dialog').waitFor();
    await page.evaluate(async () => {
      const { state, hooks } = await import('./multi/store.js');
      state.lock = { title: 'Editing locked', detail: 'Test' };
      hooks.renderAll();
    });
    refusing = true;
    await page.route(/\/api\/multi\/(view|stand)/, route => route.fulfill({ status: 500, body: '' }));
    await walkAndReturn();
    await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    assert.ok(await page.locator('#walk-rack').isDisabled(), 'the walk button is disabled after the failed read');
    assert.match(await page.innerText('#walk-result'), /Re-read the woodland/);
    await focusIs('map-heading', 'button disabled when the walk ends');
    await page.unrouteAll({ behavior: 'wait' });
    refusing = false;

    await page.reload();
    await throughIntroduction(page);
    // Step 2 is reading competition for its example tree. A new woodland would overtake those reads (HTTP 409, see the handoff).
    await page.waitForLoadState('networkidle');
    await page.locator('#start-scenario-two').click();
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
    await page.locator('#view25d-host canvas').waitFor();
    await focusIs('map-heading', 'Scenario 2 loaded, no walk');
    assert.deepEqual(errors, []);
    assert.deepEqual(missed, []);
    console.log(width, passed + ' PASS, 0 FAIL');
  } catch (error) {
    console.error(width, passed + ' PASS, FAILED', errors);
    throw error;
  } finally { await browser.close(); }
}

const sizes = [[1280, 720], [1920, 1080]].filter(([width]) => !process.argv[2] || Number(process.argv[2]) === width);
assert.ok(sizes.length, 'optional width must be 1280 or 1920');
for (const [width, height] of sizes) await withFreshServer(server => play(server, width, height), { label: 'walk-focus-' + width });
