// Run once per scenario (hillside, guided, builder, lessons, planting). CCF_TEST_OUTPUT enables layout evidence.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing, passFirstCard } from '../shared/opening-flow.mjs';
import { idle, settle } from '../stand-map-playtest-ux-20261231/session.mjs';
import { seedYearEight } from '../shared/year-eight-planting.mjs';
import { lessons } from './lessons.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const scenario = process.argv[2] || 'hillside';
assert.ok(['hillside', 'guided', 'builder', 'lessons', 'planting'].includes(scenario));
const output = process.env.CCF_TEST_OUTPUT;
if (output) await mkdir(output, { recursive: true });

function measure() {
  const visible = selector => [...document.querySelectorAll(selector)].filter(n => n.offsetHeight && n.checkVisibility());
  const name = n => n.id || n.dataset.lensBtn || n.className;
  const boxes = {}, hits = {}, issues = [];
  const groups = visible('#mode-cell,#lens-dock,.map-tool-row > *,#map-nav,#woodland-minimap,.ov-pop,#side,#tutorial-dock');
  const controls = visible('.ov-foot-row button,.map-tool-row button,#active-rack');
  for (const n of new Set([...groups, ...controls])) {
    const { x, y, width, height, right, bottom } = n.getBoundingClientRect();
    boxes[name(n)] = [x, y, width, height];
    if (x < 0 || y < 0 || right > innerWidth || bottom > innerHeight) issues.push('outside ' + name(n));
    if (!controls.includes(n)) continue;
    hits[name(n)] = [x + 2, x + width / 2, right - 2].map(px => {
      const hit = document.elementFromPoint(px, y + height / 2);
      if (n.contains(hit)) return true;
      issues.push('covered ' + name(n));
      return hit && name(hit.closest('button') || hit);
    });
  }
  for (const [i, n] of groups.entries()) {
    const a = n.getBoundingClientRect();
    for (const other of groups.slice(0, i)) {
      const b = other.getBoundingClientRect();
      if (a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom) issues.push(name(n) + ' overlaps ' + name(other));
    }
  }
  return { boxes, hits, issues: [...new Set(issues)], mode: store.state.mapMode };
}

await withFreshServer(async ({ url, baseUrl }) => {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(1024, 768) });
  const errors = [], layouts = {};
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    if (scenario === 'lessons' || scenario === 'planting') page.setDefaultTimeout(15000);
    if (scenario === 'planting') await seedYearEight(page, baseUrl);
    await page.goto(url);
    await throughIntroduction(page);
    if (scenario === 'guided') {
      await page.click('#start-guided');
      await beginFromBriefing(page);
      await passFirstCard(page);
    } else if (scenario === 'planting') {
      await page.click('#saves-open');
      await page.click('[data-load="year8"]');
      await page.click('#load-do');
    } else if (scenario === 'hillside' || scenario === 'lessons') await page.click('#start-scenario-two');
    else {
      await page.click('#woodland-open');
      await page.click('[data-d1-preset="scenario-1-replica"]');
      await page.click('#demo1-create');
    }
    await page.waitForSelector('#view25d-host canvas');
    await page.waitForSelector('#opening-veil', { state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await idle(page);
    if (scenario === 'lessons' || scenario === 'planting') {
      await lessons(page, scenario === 'planting', async (key, issues, shot) => {
        const result = layouts[key] = await page.evaluate(measure);
        const { 'tutorial-dock': card, 'mode-cell': bar, 'view25d-tools': display } = result.boxes;
        assert.ok(card && bar && display, key);
        if (key.endsWith('-encyclopedia') && !result.boxes['map-nav'] && bar[1] - display[1] - display[3] !== 8) {
          issues.push('space reserved for hidden navigation');
        }
        result.issues.push(...issues);
        if (result.issues.length) errors.push([key, result.issues]);
        if (output && shot) await page.screenshot({ path: join(output, key + '.png') });
      });
      assert.deepEqual(errors.slice(0, 3), []);
      console.log('PASS', scenario, Object.keys(layouts).length, 'lesson layouts, no console or page errors');
      return;
    }
    // Activate even obstructed controls so a regression reports every affected state.
    const toggle = selector => page.locator(selector).evaluate(n => n.click());
    // The tree inspector widens at 1200, crossing the 780px container threshold a second time.
    const widths = scenario === 'hillside' ? [1024, 1023, 1025, 1147, 1148, 1151, 1152, 1199, 1200, 1271, 1272, 1280, 1372, 1373, 1920] : [1024];
    for (const width of widths) {
      const height = width === 1280 || width === 1920 ? width * 9 / 16 : 768;
      await page.setViewportSize({ width, height });
      const modes = scenario === 'guided' ? ['tree', 'cell'] : ['tree', 'cell', 'plant', 'spot'];
      for (const pin of [false, true]) {
        await page.evaluate(show => {
          const rack = store.currentArea();
          if (show) store.setGroundPin({ rackId: rack.areaId, x: rack.trees[0].xm, z: rack.trees[0].zm });
          else store.clearGroundPin();
          store.hooks.renderAll();
        }, pin);
        for (const mode of modes) {
          if (mode === 'plant') await toggle('[data-lens-btn="regeneration"]');
          if (mode !== 'tree') await toggle('#mode-' + mode);
          for (const open of [false, true]) {
            if (open) await toggle('#overlays-toggle');
            await settle(page);
            const label = [scenario, width + 'x' + height, mode, pin ? 'pin' : 'clear', open ? 'open' : 'closed'].join('-');
            const result = layouts[label] = await page.evaluate(measure);
            assert.equal(result.mode, mode);
            assert.equal(!!result.boxes['map-clear-pin'], pin);
            assert.equal(!!result.boxes['overlays-panel'], open);
            const expected = ['mode-cell', 'woodland', 'overlays-toggle', 'map-key-toggle', 'view25d-crown-opacity',
              'view25d-overhead', 'active-rack', 'zoom-in', 'zoom-out', 'zoom-fit', 'pan-west', 'pan-south', 'pan-north', 'pan-east'];
            if (scenario !== 'guided') expected.push('regeneration');
            if (scenario === 'hillside') expected.push('harvesting', 'habitat', 'view25d-contours');
            if (mode === 'plant' || mode === 'spot') expected.push('mode-plant', 'mode-spot');
            for (const id of expected) assert.ok(result.hits[id], label + ' missing ' + id);
            if (result.issues.length) errors.push([label, result.issues]);
            if (output && width === 1024) await page.screenshot({ path: join(output, label + '.png') });
            if (open) await toggle('#overlays-toggle');
          }
          if (mode !== 'tree') await toggle('#mode-' + mode);
        }
        if (scenario !== 'guided') await toggle('[data-lens-btn="woodland"]');
      }
    }
    assert.deepEqual(errors.slice(0, 3), []);
    console.log('PASS', scenario, Object.keys(layouts).length, 'Stand Map layouts, no console or page errors');
  } finally {
    await browser.close();
    if (output) await writeFile(join(output, scenario + '.json'), JSON.stringify({ layouts, errors }, null, 2));
  }
});
