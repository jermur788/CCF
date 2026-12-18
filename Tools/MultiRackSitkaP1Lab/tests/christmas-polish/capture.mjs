import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { withFreshServer, chromiumLaunchArgs, defaultChromiumExecutable } from '../shared/chromium-boot.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [output, only] = process.argv.slice(2);
await mkdir(output, { recursive: true });

async function scenarioTwo(url) {
  async function api(path, body) {
    const response = await fetch(new URL('api/multi/' + path, url), {
      method: body ? 'POST' : 'GET', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 200, path);
    return response.json();
  }
  const fence = ({ sessionId, source, planStateRevision }) => ({ sessionId, source, planStateRevision });
  await api('woodland/new', { fence: fence((await api('view')).view), confirmDiscardUnsaved: true,
    choice: 'preset', presetId: 'working-mixed-forest-v1', economyEnabled: true, standingDeadwood: true,
    jayAcornDispersal: true, nearbyOakWoodland: false, stormModel: 0 });
  let { view } = await api('view');
  for (let i = 0; i < 5; i++) view = (await api('year/advance', { fence: fence(view), consentToCancelWork: false })).view;
  assert.equal(view.source.ecologicalYear, 5);
}

async function capture(browser, url, width, height, scene) {
  if (scene === 'rings') await scenarioTwo(url);
  const errors = [];
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().split('/').at(-1)); });
  await page.addInitScript(() => {
    window.violations = [];
    addEventListener('securitypolicyviolation', e => window.violations.push(e.violatedDirective));
  });
  const click = selector => page.locator(selector).click();
  const ready = async () => {
    await page.locator('#view25d-host canvas').waitFor({ timeout: 45000 });
    await page.locator('.view25d-veil:not(.is-ready)').waitFor({ state: 'hidden', timeout: 60000 });
    await page.waitForFunction(() => !window.store.state.busy && window.diag()?.species?.length);
  };
  const shot = async (name, region) => {
    await page.mouse.move(2, 2);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await (region ? page.locator(region) : page).screenshot({ path: join(output, name + '-' + width + '.png') });
    console.log('Captured', name, width);
  };
  try {
    await page.goto(url + (scene === 'builder' ? '?unlock=builder' : ''));
    for (let i = 0; i < 2; i++) await click('[data-intro-page="' + i + '"] [data-intro-next]');
    await click('[data-intro-page="2"] [data-intro-begin]');
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    await page.waitForFunction(() => window.store.state.view && !window.store.state.busy);
    if (scene === 'mark') {
      await click('#start-guided');
      await click('[data-briefing-begin]');
      await ready();
      for (const id of ['camera', 'observe', 'trees']) {
        await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
        await click('#tutorial-continue');
      }
      await click('#tutorial-example');
      await click('#crop-button');
      const mark = page.locator('[data-tutorial-step-id="mark"]');
      await mark.waitFor();
      assert.match(await mark.innerText(), /wolf tree/);
      await shot('wolf-tree', '#tutorial-dock');
    } else if (scene === 'builder') {
      await click('#woodland-open');
      await click('#demo1-custom');
      await page.locator('#woodland-create:enabled').waitFor();
      const fill = (id, value) => page.locator('#cwb-' + id).fill(String(value));
      await fill('shape-widthM', 112);
      await fill('shape-depthM', 40);
      await fill('lanes', 8);
      const preview = page.locator('#woodland-preview.ok').filter({ hasText: '8 racks' });
      await preview.waitFor();
      assert.match(await preview.innerText(), /a deeper field or fewer racks/);
      await preview.scrollIntoViewIfNeeded();
      await shot('narrow-field', '#woodland-dialog');
      await fill('shape-widthM', 40);
      await fill('shape-depthM', 112);
      await page.waitForFunction(() => document.querySelectorAll('.cwb-rack').length === 7);
      await page.locator('#woodland-create').evaluate(button => button.click());
      if (await page.locator('#woodland-confirm-discard').isVisible()) await click('#woodland-confirm-discard');
      await ready();
      await click('#view25d-overhead');
      assert.ok(await page.evaluate(() => !store.STAND_INSPECTION_ENABLED && document.getElementById('crop-inspect-open').hidden &&
        store.state.recipe.surroundAnchors.extractionCorridors.length === 7));
      await shot('west-road');
    } else {
      await click('#start-resume');
      await ready();
      await page.locator('#quick-id').fill('MA-C-0234');
      await page.locator('#quick-id').press('Enter');
      await page.waitForFunction(() => store.selectedId() === 'MA-C-0234');
      await click('#overlays-toggle');
      await click('#cand-crop-toggle');
      await page.waitForFunction(() => diag()?.management?.candidates.crop.some(c => c.treeId === 'MA-C-0234'));
      await page.keyboard.press('Escape');
      await click('#view25d-overhead');
      await page.evaluate(() => {
        const c = diag().management.candidates.crop.find(t => t.treeId === 'MA-C-0234');
        diag().frameWorldPoint(c.xM, 0, c.zM, { polarDeg: 0, zoom: 3 });
      });
      assert.equal(await page.evaluate(() => diag().management.candidates.crop.length), 36);
      await shot('rack-c-year5');
    }
    assert.deepEqual([...errors, ...await page.evaluate(() => window.violations)], []);
    console.log('PASS', width, scene, 'zero console, page, CSP and HTTP errors');
  } catch (error) {
    console.error(scene, errors);
    await page.screenshot({ path: join(output, 'failure-' + scene + '.png') });
    throw error;
  } finally { await page.close(); }
}

for (const [width, height] of [[1280, 720], [1920, 1080]]) {
  if (only && Number(only) !== width) continue;
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  try {
    for (const scene of ['mark', 'builder', 'rings']) {
      await withFreshServer(({ url }) => capture(browser, url, width, height, scene));
    }
  } finally { await browser.close(); }
}
