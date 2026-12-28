// Run once per size after a Release build: timeout 180s node tests/playtest-overhaul-20261228/drive.mjs 1280
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { beginFromBriefing, throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const width = Number(process.argv[2]);
const height = ({ 1280: 720, 1920: 1080 })[width];
assert.ok(height);
const handoff = "Return to the 3D woodland to finish marking the second half of Rack 1. After that, you'll use the Extend tool to carry your Rack 1 treatment straight over to Rack 2.";
const errors = [];
let checks = 0;
function check(condition, message) {
  assert.ok(condition, message);
  checks++;
}

await withFreshServer(async ({ url }) => {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(18000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname.split('/').at(-1)); });
  const click = selector => page.locator(selector).click();
  const step = async id => {
    await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
    check(await page.evaluate(wanted => {
      const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1'));
      return p.lessons[p.activeLessonId].activeStepId === wanted;
    }, id), 'visible and saved step agree on ' + id);
  };
  const key = async name => {
    await page.locator('#view25d-host').focus();
    await page.keyboard.press(name);
  };
  const select = async label => {
    if (!await page.locator('#quick-id').isVisible()) await click('[data-pane-button="tree"]');
    await page.fill('#quick-id', label);
    await page.press('#quick-id', 'Enter');
    await page.waitForFunction(want => !store.state.busy && store.selectedId() && store.treeLabel(store.selectedId()) === want, label);
  };
  const count = async (c, h, f) => {
    const text = await page.locator('[data-progress-key="objectives"]').innerText();
    check(text === 'Rack 1 objectives · Crop Trees ' + c + '/3 · Habitat Trees ' + h + '/1 · Rivals to fell ' + f + '/1', text);
  };
  const cue = async selector => {
    const target = page.locator(selector + '[data-next-action]');
    await target.waitFor();
    check(await target.evaluate(node => {
      const b = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    }), 'highlight is clickable ' + selector);
  };
  async function checkLayout() {
    const boxes = await page.evaluate(() => {
      const nodes = ['tutorial-dock', 'tools-rail', 'side', 'overlays-panel'];
      return nodes.map(id => {
        const node = document.getElementById(id);
        const { left, right, top, bottom } = node.getBoundingClientRect();
        return { id, left, right, top, bottom, overflow: node.scrollWidth - node.clientWidth };
      });
    });
    console.log('rectangles', JSON.stringify(boxes));
    const [dock, tools, side, menu] = boxes;
    check(tools.top >= dock.bottom + 4 && tools.right <= dock.right, 'tools below the lesson');
    check(menu.left >= dock.right && menu.right <= side.left && menu.top >= height * 0.55, 'low overlay between panels');
    check(boxes.every(b => b.overflow <= 1 && b.left >= 0 && b.top >= 0 && b.right <= width && b.bottom <= height &&
      (b.right <= width * 0.4 || b.left >= width * 0.6 || b.top >= height * 0.55)), 'centre clear, controls fit');
    check(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.tagName === 'CANVAS'), 'centre reaches the map');
  }
  async function advance(stage) {
    await click('#advance-more');
    await click('#skip-review');
    await click('#skip-confirm');
    await page.getByRole('button', { name: 'Start Stage ' + stage, exact: true }).click();
  }
  try {
    await page.goto(url);
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    await step('look-around');
    check(await page.locator('#tutorial-step-prompt').innerText() === 'Welcome to the Stand Map.', 'welcome');
    await count(0, 0, 0);
    await click('#map-key-toggle');
    await step('look-around');
    await click('#map-key-toggle');
    await key('o');
    await step('crop');
    await click('#tutorial-find-example');
    await page.locator('#crop-button:enabled').waitFor();
    await step('crop');
    await click('#crop-button');
    await step('mark');
    await count(1, 0, 0);
    await page.locator('.comp-rows input[data-draft]:enabled').first().click();
    await click('#add-button');
    await step('habitat');
    await count(1, 0, 1);
    await select('R1-122');
    await click('#habitat-button');
    await step('solo-one');
    await count(1, 1, 1);
    for (const [label, next] of [['R1-15', 'solo-two'], ['R1-4', 'marks-above']]) {
      await select(label);
      await click('#crop-button');
      await step(next);
    }
    await count(3, 1, 1);
    await click('#view25d-overhead');
    await step('rack1-framework');
    // Expose the desktop-host card without launching any desktop application.
    await page.evaluate(() => { window.chrome.webview = { postMessage() {} }; });
    await click('#tutorial-half-done');
    await step('walk-mark');
    assert.equal(await page.locator('#tutorial-how').innerText(), handoff);
    checks++;
    await page.evaluate(() => { delete window.chrome.webview; store.hooks.renderAll(); });
    await click('#tutorial-half-done');
    await step('rack-overview');
    await click('#workplan-open');
    await step('rack-overview');
    await click('[data-pane-button="rack"]');
    await step('rack2-habitat');
    const racks = await page.evaluate(() => store.state.view.areas.map(a => [a.stand.livingCount, a.stand.quadraticMeanDbhCm]));
    console.log('rack readings', JSON.stringify(racks));
    check(racks.every(([n, d]) => n === 123 && d.toFixed(1) === '20.4') && racks[0][1] !== racks[1][1], 'same rounding, separate measurements');
    await select('R2-13');
    await click('#habitat-button');
    await step('rack2-thinning');
    await select('R2-12');
    await click('#add-reference');
    await step('thinning-execute');
    await click('#workplan-open');
    await step('thinning-execute');
    await click('#approve');
    await click('#execute:enabled');
    await step('advance1');
    await advance(2);
    await step('follow-up');
    await select('R1-99');
    await step('review');
    await click('#tutorial-continue');
    await step('wave2');
    await click('#tutorial-continue');
    await step('stand-scan');
    await key('Shift+r');
    await step('execute');
    await click('#tutorial-no-work');
    await step('advance2');
    await advance(3);
    await step('gap');
    await cue('#overlays-toggle');
    await click('#overlays-toggle');
    await step('inspect-gap');
    const light = '[data-overlay-choice="light"]';
    for (const lens of ['woodland', 'regeneration']) {
      if (lens === 'regeneration') {
        await click('#overlays-close');
        await key('Shift+2');
        await cue('#overlays-toggle');
        await click('#overlays-toggle');
      }
      check(await page.evaluate(() => store.state.lens) === lens, 'preserves ' + lens);
      await cue(light);
      await checkLayout();
    }
    await click('[data-overlay-choice="undergrowth"]');
    await step('inspect-gap');
    await cue(light);
    await click(light);
    await cue('#mode-cell');
    await click('#overlays-close');
    await click('#mode-cell');
    await step('inspect-gap');
    check(/light level first/.test(await page.innerText('#tutorial-how')), 'inspect light first');
    await click('#zoom-fit');
    await page.waitForFunction(() => !diag().camera.snap.animating);
    const point = await page.evaluate(() => {
      const area = store.currentArea();
      for (const cell of store.s4Area(area.areaId).ground) {
        const p = diag().projectWorldToClient(area.extent.minXM + cell.centreU, cell.elevationM || 0,
          area.extent.minZM + area.extent.sideM - cell.centreV);
        if (!p || document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') continue;
        const hit = diag().hitTestClientPoint(p.clientX, p.clientY);
        if (hit?.hitKind === 'ground' && hit.areaId === area.areaId) return [p.clientX, p.clientY];
      }
    });
    assert.ok(point);
    await page.mouse.click(...point);
    await step('choose-planting');
    check(await page.evaluate(() => !!store.state.cellDetail?.cohorts), 'real cell detail');
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, checks, 'checks, zero console, page and HTTP errors');
  } catch (error) {
    console.error('Current card', await page.locator('#learn-step').innerText().catch(() => ''), errors);
    throw error;
  } finally { await browser.close(); }
});
