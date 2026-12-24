// From the lab after the Release build, with PLAYWRIGHT_MODULE pointing at playwright-core:
// timeout 1200 node tests/s1-continue-20261224/drive.mjs
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction } from '../shared/opening-flow.mjs';
import { LESSON as first, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as third, STAGE_4, STAGE_5 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = await mkdtemp(join(tmpdir(), 's1-'));
const slots = 'ccf-multi-2d-saves';
const stages = [first, STAGE_2, third, STAGE_4, STAGE_5];
const step = { 3: 'inspect-gap', 4: 'wave3', 5: 'advance1' };

// Tutorial progress lives in browser preferences, independently of the server's woodland files.
function progress(stage, paused) {
  const lessons = {};
  for (const lesson of stages.slice(0, stage)) {
    const completed = lesson.stage < stage;
    const ids = lesson.steps.map(s => s.id);
    lessons[lesson.lessonId] = { completed, completedStepIds: completed ? ids : ids.slice(0, ids.indexOf(step[stage])),
      activeStepId: completed ? null : step[stage], baselines: {}, thenSnapshot: null };
  }
  return { schemaVersion: 1, opening: 'guided', activeLessonId: paused ? null : stages[stage - 1].lessonId,
    lessons, simplifyOverride: false };
}

// Make genuine saves in a separate process, so the servers used below start on a blank woodland.
async function seed({ baseUrl }) {
  async function api(path, body) {
    const response = await fetch(baseUrl + 'api/multi/' + path, { method: body ? 'POST' : 'GET',
      headers: { Origin: new URL(baseUrl).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.ok(response.ok, path + ' HTTP ' + response.status);
    return response.json();
  }
  let { fence } = await api('stand');
  const { economyEnabled, siteMoisture, jayAcornDispersal, stormModel, standingDeadwood, ...recipe } = first.starter;
  await api('woodland/new', { fence, choice: 'custom', presetId: null, builder: null, recipe, economyEnabled,
    confirmDiscardUnsaved: false, jayAcornDispersal, nearbyOakWoodland: false, stormModel, standingDeadwood, siteMoisture });
  for (const targetYear of [4, 8, 12, 16, 20, 24]) {
    ({ fence } = await api('stand'));
    const { view } = await api('year/skip', { fence, targetYear });
    assert.equal(view.source.ecologicalYear, targetYear);
    if ([8, 12, 24].includes(targetYear)) {
      ({ fence } = await api('stand'));
      await api('save', { fence, slot: 'year' + targetYear, replaceExisting: false });
    }
  }
  for (const choice of ['demo1', 'scenario-1-replica', 'scenario-2']) {
    ({ fence } = await api('stand'));
    const demo1 = choice === 'demo1' ? { widthM: 40, lengthM: 40, rackCount: 2, oakPercent: 20,
      beechPercent: 10, matureEdge: false, seed: 11 } : undefined;
    await api('woodland/new', { fence, choice, demo1, economyEnabled: false, confirmDiscardUnsaved: true });
    ({ fence } = await api('stand'));
    await api('save', { fence, slot: choice, replaceExisting: false });
  }
}

async function prepare(xdg, count) {
  const folder = join(xdg, slots);
  await mkdir(folder, { recursive: true });
  for (let i = 0; i < count; i++) {
    const source = ['year12', 'year8', 'year24'][i] || 'year12';
    const name = i < 3 ? source : 'copy' + i;
    await copyFile(join(root, slots, source + '.ccf2d.json'), join(folder, name + '.ccf2d.json'));
  }
}

let passed = 0, failed = 0;
async function run(browser, width, address, name, test, stage = 3, paused = false) {
  const page = await browser.newPage({ viewport: { width, height: width * 9 / 16 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(p => {
      if (!localStorage.getItem('ccf.multi.tutorial.v1')) localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify(p));
      window.spoken = [];
      document.addEventListener('DOMContentLoaded', () => {
        const region = document.querySelector('#announce');
        new MutationObserver(() => window.spoken.push(region.textContent)).observe(region, { childList: true, subtree: true });
      });
    }, progress(stage, paused));
    const menu = async () => {
      await page.goto(address.url);
      await throughIntroduction(page);
      await page.waitForSelector('#opening-veil', { state: 'hidden', timeout: 40000 });
    };
    await test(page, menu);
    assert.deepEqual(errors, []);
    passed++;
    console.log('PASS', width, name);
  } catch (e) {
    failed++;
    console.error('FAIL', width, name, e.message.replaceAll(/\/s\/[a-f0-9]+\//g, '/s/.../').slice(0, 400));
  } finally { await page.close(); }
}

async function list(page, count) {
  await page.waitForSelector('#saves-dialog [data-load="year12"], body:not([data-start-menu]) #year-value:visible');
  assert.ok(await page.isVisible('#saves-dialog'), 'opened the woodland before choosing a save');
  assert.equal(await page.locator('#saves-rows [data-load]').count(), count);
}

async function load(page, year, slot = 'year' + year) {
  await page.click('[data-load="' + slot + '"]');
  await page.click('#load-do');
  await page.waitForSelector('#start-menu', { state: 'hidden' });
  await page.waitForSelector('#year-value');
  assert.equal(await page.innerText('#year-value'), String(year));
}

async function card(page, stage) {
  await page.waitForSelector('[data-tutorial-step-id="' + step[stage] + '"]', { timeout: 5000 });
  assert.match(await page.innerText('.tutorial-dock'), new RegExp('Stage ' + stage, 'i'));
}

// Inspect Cell gets its cue from the lesson. Exercise the same selector on every other rail tool too.
async function contrast(page) {
  await page.click('[data-lens-btn="regeneration"]');
  await page.click('#overlays-toggle');
  await page.click('[data-overlay-choice="light"]');
  await page.waitForSelector('#mode-cell[data-next-action]');
  for (const pressed of [false, true]) {
    if (pressed) await page.click('#mode-cell');
    await page.waitForSelector('#mode-cell[data-next-action][aria-pressed="' + pressed + '"]');
    const ratios = await page.evaluate(async pressed => {
      function luminance(rgb) {
        const [r, g, b] = rgb.map(n => n / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
        return .2126 * r + .7152 * g + .0722 * b;
      }
      function colour(css) {
        if (!css.startsWith('rgb(')) throw Error('Expected an opaque tool colour, got ' + css);
        return luminance(css.match(/[\d.]+/g).map(Number));
      }
      function ratio(a, b) {
        return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      }
      // Plant and Spot Clear are full-colour PNG badges, not foreground strokes. Sample their own
      // light and dark detail at displayed size, excluding transparent edges and isolated extremes.
      async function badgeContrast(svg, use) {
        const image = new Image();
        image.src = document.querySelector(use.getAttribute('href') + ' image').getAttribute('href');
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = svg.clientWidth;
        canvas.height = svg.clientHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const values = [];
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] === 255) values.push(luminance([pixels[i], pixels[i + 1], pixels[i + 2]]));
        }
        values.sort((a, b) => a - b);
        return ratio(values[Math.floor(.95 * values.length)], values[Math.floor(.05 * values.length)]);
      }
      const result = { ink: [], badges: [] };
      const original = document.documentElement.dataset.theme;
      for (const option of document.querySelectorAll('#theme-select option')) {
        document.documentElement.dataset.theme = option.value;
        for (const button of document.querySelectorAll('.tools-rail .mode-btn')) {
          const hidden = button.hidden, selected = button.getAttribute('aria-pressed');
          const highlighted = button.hasAttribute('data-next-action');
          button.hidden = false;
          button.setAttribute('aria-pressed', String(pressed));
          button.removeAttribute('data-next-action');
          const bounds = () => JSON.stringify(button.getBoundingClientRect());
          const before = bounds();
          button.setAttribute('data-next-action', 'action');
          const css = getComputedStyle(button);
          if (before !== bounds() || css.outlineWidth !== '3px') throw Error(button.id + ' moved or lost its ring');
          const background = colour(css.backgroundColor);
          result.ink.push(ratio(colour(getComputedStyle(button.querySelector('.btn-label')).color), background));
          const svg = button.querySelector('svg');
          const use = svg.querySelector('use');
          if (use) result.badges.push(await badgeContrast(svg, use));
          else result.ink.push(ratio(colour(getComputedStyle(svg).stroke), background));
          button.hidden = hidden;
          button.setAttribute('aria-pressed', selected);
          if (!highlighted) button.removeAttribute('data-next-action');
        }
      }
      document.documentElement.dataset.theme = original;
      return result;
    }, pressed);
    assert.equal(ratios.ink.length, 24);
    assert.equal(ratios.badges.length, 8);
    for (const [part, values] of Object.entries(ratios)) {
      console.log('rail minimum', pressed ? 'pressed' : 'unpressed', part, Math.min(...values).toFixed(2));
      assert.ok(Math.min(...values) >= 4.5);
    }
  }
}

async function cards(browser, width) {
  for (const slot of ['demo1', 'scenario-1-replica', 'scenario-2']) {
    await withFreshServer(async address => {
      await run(browser, width, address, slot, async (page, menu) => {
        await menu();
        await page.locator('#start-guided-sub').filter({ hasText: 'Load your saved woodland' }).waitFor();
        await page.click('#start-guided');
        await load(page, 0, slot);
        assert.equal(await page.isVisible('[data-tutorial-step-id]'), false);
        assert.doesNotMatch(await page.innerText('#status-woodland-name'), /Tutorial woodland/);
      }, 4);
    }, { env: { XDG_DATA_HOME: root } });
  }
  for (const [stage, year, route] of [[4, 12, 'continue'], [4, 12, 'load'], [4, 12, 'paused'], [4, 8, 'earlier'],
    [3, 8, 'contrast'], [5, 24, 'continue']]) {
    await withFreshServer(async address => {
      await prepare(address.xdg, 3);
      await run(browser, width, address, 'Stage ' + stage + ' ' + route, async (page, menu) => {
        await menu();
        await page.locator('#start-guided-sub').filter({ hasText: 'Load your saved woodland' }).waitFor();
        const announcements = await page.evaluate(() => window.spoken);
        await page.click(route === 'load' ? '#saves-open' : '#start-guided');
        await list(page, 3);
        await load(page, year);
        if (route === 'earlier') {
          await page.waitForFunction(() => window.spoken.some(t => /Advance to Year 12 to start Stage 4/.test(t)));
          assert.equal(await page.isVisible('[data-tutorial-step-id]'), false);
        } else {
          await card(page, stage);
          if (route === 'contrast') await contrast(page);
          if (stage === 4 && route === 'continue') {
            await page.reload();
            await page.locator('#intro-progress, #start-menu:not([hidden])').first().waitFor();
            if (await page.isVisible('#intro-progress')) await throughIntroduction(page);
            await page.waitForSelector('#start-resume');
            await page.click('#start-guided');
            await card(page, stage);
            assert.equal(await page.innerText('#year-value'), '12');
            assert.equal(await page.isVisible('#saves-dialog'), false);
          }
        }
        assert.ok(!announcements.some(t => /start Stage 4/.test(t)), 'premature Stage 4 message');
      }, stage, route === 'paused');
    });
  }
}

async function matrix(browser, width) {
  for (const count of [1, 10, 20]) {
    for (const ms of [0, 300, 500, 1000, 3000]) {
      await withFreshServer(async address => {
        await prepare(address.xdg, count);
        await run(browser, width, address, count + ' saves, ' + ms + ' ms', async (page, menu) => {
          await menu();
          await delay(ms);
          await page.click('#start-guided');
          await list(page, count);
        });
      });
    }
  }
}

// A failed boot has neither a view nor the command fence needed by Load. Prove a real
// load after recovery, not just that the saved games window opened.
async function woodlandRetries(browser, width) {
  for (const button of ['start-guided', 'saves-open']) {
    for (const failure of ['once', 'twice', 'network', 'never', 'late']) {
      await withFreshServer(async address => {
        await prepare(address.xdg, 1);
        await run(browser, width, address, button + ' stand ' + failure, async (page, menu) => {
          const waiting = failure === 'never' || failure === 'late';
          const status = page.locator(button === 'saves-open' ? '#saves-open .start-tile-sub' : '#start-guided-sub');
          const press = () => page.click('#' + button);
          let reads = 0, release;
          const gate = new Promise(resolve => { release = resolve; });
          await page.route('**/api/multi/stand', async route => {
            if (++reads > (failure === 'twice' ? 2 : 1)) return route.continue();
            if (failure === 'network') return route.abort('connectionrefused');
            if (failure === 'never') return;
            if (failure === 'late') { await gate; return route.continue(); }
            return route.fulfill({ status: 503, json: {} });
          });
          if (waiting) {
            await page.clock.install();
            await page.goto(address.url);
            await throughIntroduction(page);
            await page.clock.fastForward(31000); // existing startup veil gives way after 30 seconds
            await page.waitForSelector('#opening-veil', { state: 'hidden' });
          } else await menu();
          await press();
          if (waiting) {
            await page.clock.fastForward(11000);
            await status.filter({ hasText: /still.*woodland/i }).waitFor({ timeout: 2000 });
            assert.equal(await page.isVisible('#saves-dialog'), false);
            if (failure === 'never') {
              await press();
              await page.clock.fastForward(11000);
              await status.filter({ hasText: /still.*woodland/i }).waitFor();
              assert.equal(reads, 1);
              await page.click('#start-settings');
              await page.waitForSelector('#start-menu-settings');
              return;
            }
            release();
            await page.locator('#start-guided-sub').filter({ hasText: 'Load your saved woodland' }).waitFor();
            assert.doesNotMatch(await status.innerText(), /still|could not/i);
            assert.equal(await page.isVisible('#saves-dialog'), false);
            await press();
          }
          if (failure === 'twice') {
            await status.filter({ hasText: /could not read/i }).waitFor({ timeout: 3000 });
            await press();
          }
          await page.waitForSelector('#saves-dialog [data-load="year12"]', { timeout: 5000 });
          await load(page, 12);
          await card(page, 3);
          assert.equal(reads, waiting ? 1 : failure === 'twice' ? 3 : 2);
        });
      });
    }
  }
}

async function slowChecks(browser, width) {
  for (const kind of ['retry', 'two limits', 'late', 'old answer', 'list status']) {
    await withFreshServer(async address => {
      await prepare(address.xdg, 1);
      await run(browser, width, address, 'saves ' + kind, async (page, menu) => {
        await page.clock.install();
        let reads = 0, release;
        const gate = new Promise(resolve => { release = resolve; });
        // Model a transport that can still deliver a superseded response despite cancellation.
        if (kind === 'old answer') await page.addInitScript(() => {
          const original = window.fetch;
          window.fetch = (url, init) => original(url, String(url).endsWith('api/multi/saves') ? { ...init, signal: undefined } : init);
        });
        await page.route('**/api/multi/saves', async route => {
          if (++reads !== (kind === 'list status' ? 2 : 1)) return route.continue();
          const response = await route.fetch();
          await gate;
          if (kind === 'old answer') return route.fulfill({ json: { slots: [] } });
          await route.fulfill({ response });
        });
        const press = () => page.click('#start-guided');
        const sub = page.locator('#start-guided-sub');
        const ready = sub.filter({ hasText: 'Load your saved woodland' });
        try {
          await menu();
          if (kind === 'list status') {
            await ready.waitFor();
            await page.click('#saves-open');
            await page.locator('#saves-status').filter({ hasText: /Checking saved woodlands/ }).waitFor({ timeout: 2000 });
            release();
            await list(page, 1);
            assert.equal(await page.textContent('#saves-status'), '');
            return;
          }
          await press();
          if (kind === 'old answer') {
            await page.clock.fastForward(65000);
            await press();
            await list(page, 1);
            await page.click('#saves-close');
            const old = page.waitForResponse(r => r.url().endsWith('/api/multi/saves'));
            release();
            await (await old).finished();
            await delay(300);
            assert.match(await page.innerText('#start-guided-title'), /Continue/);
            await press();
            await list(page, 1);
            return;
          }
          for (let n = 0; n < (kind === 'two limits' ? 2 : 1); n++) {
            await page.clock.fastForward(10500);
            await sub.filter({ hasText: /still checking/i }).waitFor({ timeout: 2000 });
            assert.equal(await page.isVisible('#saves-dialog'), false);
            if (kind !== 'late') await press();
          }
          release();
          if (kind === 'late') {
            await ready.waitFor();
            assert.equal(await page.isVisible('#saves-dialog'), false);
            await press();
          }
          await list(page, 1);
          assert.equal(reads, 2, 'one check and one list refresh');
        } finally { release(); }
      });
    });
  }
}

async function surveyAnnouncement(browser, width) {
  await withFreshServer(async address => {
    await prepare(address.xdg, 1);
    await run(browser, width, address, 'spoken survey introduction', async (page, menu) => {
      await menu();
      await page.click('#start-survey-upload');
      await page.locator('#survey-upload-file').setInputFiles({ name: 'trees.csv', mimeType: 'text/csv',
        buffer: Buffer.from('tree_id,x_m,z_m\nA,2,3\nB,4,5\n') });
      await page.click('#survey-upload-open');
      await page.waitForSelector('#inspection-view');
      await page.waitForFunction(() => window.spoken.some(t => /Looking at trees.csv.*read-only/.test(t)), null, { timeout: 3000 });
    }, 4);
  });
}

async function timing(browser, width) {
  for (const kind of ['delayed', 'first read', 'failed', 'never', 'empty', 'corrupt', 'settings', 'restart', 'load', 'quit', 'controls']) {
    await withFreshServer(async address => {
      await prepare(address.xdg, 1);
      await run(browser, width, address, kind, async (page, menu) => {
        if (kind === 'never') await page.clock.install();
        if (kind === 'quit') await page.addInitScript(() => {
          window.chrome.webview = { postMessage: m => { if (m.type === 'ccf-quit-app') window.quit = true; } };
        });
        let reads = 0;
        const path = kind === 'first read' ? 'view' : 'saves';
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        await page.route('**/api/multi/' + path, async route => {
          if (++reads !== 1) return route.continue();
          if (kind === 'never') return;
          const response = await route.fetch();
          await gate;
          if (kind === 'delayed') await delay(3000);
          if (kind === 'failed') return route.fulfill({ status: 503, json: {} });
          if (kind === 'empty' || kind === 'corrupt') {
            return route.fulfill({ json: { slots: kind === 'empty' ? [] : [{ status: 'corrupt', canLoad: false }] } });
          }
          await route.fulfill({ response });
        });
        try {
          await menu();
          await page.click('#start-guided');
          const waiting = page.locator('#start-guided-sub').filter({ hasText: 'Checking' });
          await waiting.waitFor({ timeout: 1500 });
          await page.waitForFunction(() => window.spoken.some(t => /Checking/.test(t)), null, { timeout: 2000 });
          if (kind === 'delayed') await page.locator('#start-guided').dblclick();
          const other = { settings: '#start-settings', restart: '#start-restart', load: '#saves-open',
            quit: '#start-quit', controls: '#start-controls' }[kind];
          if (other) await page.click(other);
          release();
          if (other) {
            if (kind === 'load') { await list(page, 1); await page.click('#saves-close'); }
            if (kind === 'quit') await page.waitForFunction(() => window.quit);
            if (kind === 'controls') await page.waitForSelector('#start-menu', { state: 'hidden' });
            else await page.locator('#start-guided-sub').filter({ hasText: 'Load your saved woodland' }).waitFor({ state: 'attached' });
            if (kind === 'settings') assert.ok(await page.isVisible('#start-menu-settings'));
            if (kind === 'restart') assert.ok(await page.isVisible('#app-confirm-dialog'));
            assert.equal(await page.isVisible('#saves-dialog'), false);
            assert.equal(reads, kind === 'load' ? 2 : 1);
          } else if (kind === 'failed' || kind === 'never') {
            if (kind === 'never') {
              await page.clock.fastForward(65000);
              await page.locator('#start-guided-sub').filter({ hasText: /still checking/i }).waitFor({ timeout: 2000 });
            } else await page.locator('#start-guided-sub').filter({ hasText: /could not check/i }).waitFor({ timeout: 12000 });
            await page.click('#start-guided');
            await list(page, 1);
          } else if (kind === 'empty' || kind === 'corrupt') {
            await page.waitForSelector('[data-intro-page="3"]');
            assert.match(await page.textContent('#start-guided-title'), /^Start Scenario 1/);
          } else {
            await list(page, 1);
            assert.equal(reads, kind === 'first read' ? 1 : 2);
          }
        } finally { release(); }
      });
    });
  }
}

try {
  await withFreshServer(seed, { env: { XDG_DATA_HOME: root } });
  for (const width of [1920, 1280]) {
    const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, width * 9 / 16) });
    try {
      await woodlandRetries(browser, width);
      await slowChecks(browser, width);
      await surveyAnnouncement(browser, width);
      await timing(browser, width);
      await cards(browser, width);
      await matrix(browser, width);
    } finally { await browser.close(); }
  }
} finally { await rm(root, { recursive: true, force: true }); }
console.log({ passed, failed });
assert.equal(passed, 102);
