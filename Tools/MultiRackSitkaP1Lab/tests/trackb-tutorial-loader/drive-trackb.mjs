// Track B 20261223: Stage 1 wording, Step 5's first half of Rack 1 and the one shared loading screen, on the real /multi page.
// Run from the lab after the Release UI build:  node tests/trackb-tutorial-loader/drive-trackb.mjs <screenshot dir> [width] [--step5-only]
// Only the desktop app's message receiver (window.chrome.webview) is simulated; the 3D walk is played through the bridge API.
// --step5-only skips the loading-screen and wording checks and plays one browser-only run up to Step 5's marks: on the base
// commit that check fails (four marks used to finish the step and swap the rings to the second half).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { applyOpeningMutant, beginFromBriefing, checkMarksAndContinue, noSidewaysOverflow, passMapWelcome, returnToast,
  throughIntroduction } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const here = dirname(fileURLToPath(import.meta.url));
const ART = join(here, '../../src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp');
const ART_SHA256 = 'fb6d605f2a3394b0733d525a878efce0760df082e48837d168b8c0be7a016118';
const FORBIDDEN = /\bManagement\b|R1-99|thick side branches/;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function play({ url, baseUrl }, width, height, live, output, options = {}) {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const step5Only = Boolean(options.step5Only);
  const walkOutcome = options.walkOutcome || 'return';
  const name = width + '-' + (live ? 'bridge' : 'browser') + (step5Only ? '-step5only' : '');
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url().replace(/\/s\/[0-9a-f]{64}\//, '/s/<capability>/')); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /Content.Security.Policy|Refused to/i.test(m.text()) ||
        /WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text())) errors.push(m.type() + ': ' + m.text());
  });
  const shot = async label => {
    await page.screenshot({ path: join(output, name + '-' + label + '.png') });
    if (label !== 'failure') await noSidewaysOverflow(page, width, label);
  };
  const click = selector => page.locator(selector).click();
  async function step(id) {
    await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
    console.log(name, 'step', id);
    await noSidewaysOverflow(page, width, id);
  }
  const stepId = () => page.locator('[data-tutorial-step-id]').first().getAttribute('data-tutorial-step-id');
  async function api(path, body) {
    const response = await fetch(new URL(path, baseUrl + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + data.error?.code);
    return data;
  }
  const rack = () => api('rack-snapshot?rack=0');
  const view = async () => (await api('../multi/view')).view;
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);
  const free = t => !t.inBuffer && t.isLiving && !t.cropTree && !t.habitatTree && !t.pendingFell;
  async function modules() {
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
  }
  async function add(count) {
    const total = (await view()).pending.length + count;
    for (let i = 0; i < count; i++) await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
    await click('#add-button');
    await page.waitForFunction(n => window.store.state.view.pending.length === n, total);
    await idle();
  }
  // Player-facing tutorial text: the card, the floating prompt, and anything else on the page that mentions the old name.
  async function noForbiddenCopy(label) {
    const texts = await page.evaluate(() => ({
      card: document.querySelector('#learn-step')?.innerText || '',
      dock: document.querySelector('#tutorial-dock')?.innerText || '',
      prompt: document.querySelector('#tutorial-prompt')?.innerText || '',
      management: document.body.innerText.match(/.{0,40}\bManagement\b.{0,40}/g) || [],
    }));
    for (const key of ['card', 'dock', 'prompt']) assert.doesNotMatch(texts[key], FORBIDDEN, label + ' ' + key + ': ' + texts[key]);
    assert.deepEqual(texts.management, [], label + ': "Management" on the page');
    return texts;
  }

  // A reload opens the title, the introduction and the Starting Menu again (as before Track B); Resume goes back to the
  // same woodland and the same tutorial step. The start-up loading screen shows again on the way.
  const timeline = [];
  async function reloadAndResume() {
    timeline.push(...await page.evaluate(() => window.veilLog.slice()), 'reload');
    await page.reload();
    await page.locator('#intro-progress').waitFor();
    await page.waitForFunction(() => document.querySelector('#intro-progress').position === 1);
    assert.ok((await page.evaluate(() => window.veilLog.slice())).some(e => /^shown:startup/.test(e)), 'start-up screen after a reload');
    await throughIntroduction(page);
    await click('#start-resume');
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
    await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await modules();
    await page.waitForFunction(() => diag()?.sitka?.displaySample?.length === 246, null, { timeout: 60000 });
  }

  // ---- The one loading screen -----------------------------------------------------------------------------------------
  // A timeline of every state #opening-veil shows, from the first parse, plus a census of anything else that looks like a
  // loading screen (a visible element announcing "Loading"/"Preparing"/"Opening" that is not inside the shared screen).
  await page.addInitScript(() => {
    window.veilLog = [];
    const watch = () => {
      const veil = document.getElementById('opening-veil');
      if (!veil) return false;
      const note = () => {
        const status = document.getElementById('opening-veil-status')?.textContent || '';
        const entry = (veil.hidden ? 'hidden' : 'shown:' + (veil.dataset.loadingReason || '')) + ' | ' + status;
        if (window.veilLog.at(-1) !== entry) window.veilLog.push(entry);
      };
      note();
      new MutationObserver(note).observe(veil, { attributes: true, subtree: true, childList: true, characterData: true });
      return true;
    };
    if (!watch()) document.addEventListener('readystatechange', function once() {
      if (watch()) document.removeEventListener('readystatechange', once);
    });
  });
  if (live) await page.addInitScript(() => {
    window.messages = [];
    window.chrome.webview = { postMessage: value => window.messages.push(value) };
  });
  const artBytes = await readFile(ART);
  assert.equal(createHash('sha256').update(artBytes).digest('hex'), ART_SHA256, 'the V4e art file is unchanged');
  assert.equal(artBytes.length, 799962);
  async function loadingScreen(label, reason, status) {
    const seen = await page.evaluate(() => {
      const veil = document.getElementById('opening-veil');
      const box = veil.getBoundingClientRect();
      const style = getComputedStyle(veil);
      const img = veil.querySelector('img.art');
      const others = [...document.querySelectorAll('body *')].filter(n => {
        if (veil.contains(n) || n.closest('dialog:not([open])') || n.closest('[hidden]')) return false;
        const r = n.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(n).visibility === 'hidden') return false;
        const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join('').trim();
        return /^(Loading|Preparing|Opening)\b/.test(own);
      }).map(n => n.id || n.className);
      const status = document.getElementById('opening-veil-status');
      return {
        visible: !veil.hidden && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0,
        covers: box.left <= 0 && box.top <= 0 && box.right >= innerWidth && box.bottom >= innerHeight,
        reason: veil.dataset.loadingReason,
        busy: veil.getAttribute('aria-busy'),
        status: status.textContent, live: status.getAttribute('aria-live'), role: status.getAttribute('role'),
        art: img.getAttribute('src') || '', screens: document.querySelectorAll('[data-loading-screen]').length,
        legacyVeilText: [...document.querySelectorAll('.view25d-veil')].map(v => v.textContent.trim()).join(''),
        others,
      };
    });
    assert.ok(seen.visible && seen.covers, label + ': shared loading screen visible and full-window');
    assert.match(seen.reason, reason, label + ' reason');
    if (status) assert.match(seen.status, status, label + ' status');
    assert.equal(seen.busy, 'true');
    assert.equal(seen.role, 'status');
    assert.equal(seen.live, 'polite');
    assert.equal(seen.screens, 1, 'exactly one loading component on the page');
    assert.equal(seen.legacyVeilText, '', 'the 2.5D view veil carries no loading text of its own');
    assert.deepEqual(seen.others, [], label + ': no second loading screen');
    if (seen.art) {
      const [, base64] = seen.art.match(/^data:image\/webp;base64,(.+)$/) || [];
      assert.ok(base64, label + ': art is a WebP data URL');
      assert.equal(createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex'), ART_SHA256, label + ': V4e art');
    }
    return seen;
  }

  try {
    await applyOpeningMutant(page);
    if (!step5Only) {
      // First paint, before any script runs: hold the page module back and look at the page that the HTML alone draws.
      let release;
      const held = new Promise(resolve => { release = resolve; });
      await page.route(/\/multi\/main\.js(\?|$)/, async route => { await held; await route.fallback(); }, { times: 1 });
      await page.goto(url, { waitUntil: 'commit' });
      await page.locator('#opening-veil').waitFor({ state: 'attached' });
      await page.waitForFunction(() => document.readyState !== 'loading');
      await sleep(300);
      const first = await loadingScreen('first paint', /^first-paint$/, /Loading the simulator/);
      assert.equal(first.art, '', 'the painting arrives as a data: URL once scripts run (CSP img-src data:)');
      const stage = await page.evaluate(() => {
        const screen = document.querySelector('#opening-veil [data-loading-screen]');
        const s = getComputedStyle(screen);
        return { image: s.backgroundImage, colour: s.backgroundColor, text: getComputedStyle(document.getElementById('opening-veil-status')).color };
      });
      assert.match(stage.image, /gradient/, 'dark stage behind the status line before the painting loads');
      await shot('loading-0-first-paint');
      release();
    } else {
      await page.goto(url);
    }
    await page.locator('#intro-progress').waitFor();
    await page.waitForFunction(() => document.querySelector('#intro-progress').position === 1);
    if (!step5Only) {
      const startup = await page.evaluate(() => window.veilLog.slice());
      assert.ok(startup.some(e => /^shown:startup/.test(e)), 'start-up used the shared screen: ' + startup.join(' / '));
      // The intro's own page 0 is the same painting and title; it must not be another, different loading screen.
      const pageZero = await page.locator('[data-intro-art="0"]').getAttribute('src');
      const [, base64] = pageZero.match(/^data:image\/webp;base64,(.+)$/);
      assert.equal(createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex'), ART_SHA256);
      await shot('loading-1-startup-title');
      console.log(name, 'start-up timeline', startup.join(' / '));
    }
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    let pocketVeil = null;
    if (live) {
      await page.waitForFunction(() => window.messages.length === 1);
      pocketVeil = await loadingScreen('scenario start', /^(scenario|walk)$/, /Opening the woodland in 3D/);
      await shot('loading-2-scenario-3d');
      const { leaseId } = await api('lock', {});
      const snapshot = await rack();
      let fence = snapshot.fence;
      for (const [treeId, mark, rivalOf] of [['MA-A-0099', 'CropTree'], ['MA-A-0093', 'PendingFell', 'MA-A-0099'], ['MA-A-0122', 'HabitatTree']]) {
        const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(),
          fence, proposals: [{ treeId, mark, rivalOf }] });
        assert.equal(result.accepted, 1);
        fence = result.fence;
      }
      await api('unlock', { leaseId });
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      await returnToast(page, '3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.');
    }
    await passMapWelcome(page, { onWelcome: async () => {
      if (!step5Only) await noForbiddenCopy('map welcome');
    } });
    await step('stand-metrics');
    await modules();
    if (!step5Only) await noForbiddenCopy('stand-metrics');
    // The check names the trees it looked at, R1-99 included: that is the player's own mark, not a spoiler.
    await checkMarksAndContinue(page, live ? /^Checked the 3 marks that came back from your 3D walk: / : /^No 3D walk came back/);
    await page.locator('#view25d-host canvas').waitFor();
    await page.waitForFunction(() => diag()?.sitka?.displaySample?.length === 246, null, { timeout: 60000 });
    await page.locator('#opening-veil').waitFor({ state: 'hidden' });

    if (!live) {
      await step('crop');
      await page.locator('#tutorial-example').waitFor();
      if (!step5Only) await noForbiddenCopy('crop');
      await click('#tutorial-example');
      await page.waitForFunction(() => store.treeLabel(store.selectedId()) === 'R1-99' && !store.state.busy);
      await click('#crop-button');
      await step('mark');
      if (!step5Only) await noForbiddenCopy('mark');
      await page.locator('.comp-rows [data-rank="1"] input:enabled').waitFor();
      await page.locator('.tutorial-example p').waitFor();
      if (!step5Only) await noForbiddenCopy('mark (example shown)');
      await add(1);
      await step('habitat');
      if (!step5Only) {
        const copy = await noForbiddenCopy('habitat');
        // Step 4 teaches what the map can show (ring, crown room, where the tree stands) and leaves bark and branches to 3D.
        assert.match(copy.card, /dashed green ring/);
        assert.match(copy.card, /From above you can’t see bark, branches or holes/);
        assert.match(copy.card, /3D walk/);
        await shot('step4-habitat');
      }
      if (!await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
      await click('#cand-habitat-toggle');
      await page.waitForFunction(() => store.treeLabel(store.selectedId()) === 'R1-122' && !store.state.busy);
      await click('#cand-habitat-toggle');
      await idle();
      await click('#habitat-button');
      await idle();
    }

    // ---- Step 5: the first half of Rack 1 ------------------------------------------------------------------------------
    await step('rack1-framework');
    if (!step5Only) {
      const copy = await noForbiddenCopy('rack1-framework');
      assert.match(copy.card, /first half of Rack 1/);
      assert.match(copy.card, /evenly|even 5 to 7 m/);
    }
    // Show Crop Candidates and Overhead are view settings of this page load (not saved), as before Track B.
    async function ringsOn() {
      if (!await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
      if (await page.locator('#cand-crop-toggle').getAttribute('aria-pressed') !== 'true') await click('#cand-crop-toggle');
      if (await page.locator('#overlays-panel').isVisible()) await click('#overlays-toggle');
      if (!await page.evaluate(() => store.state.overheadView)) await click('#view25d-overhead');
    }
    await sleep(1500);
    console.log(name, 'Step 5 opens, guide cue on', await page.evaluate(() =>
      [...document.querySelectorAll('.tutorial-spotlight')].map(n => n.id || n.className).join(', ') || '(none)'));
    await ringsOn();
    const shown = () => page.evaluate(() => diag().management.candidates.crop.map(t => t.treeId));
    // The rings have been re-read after the last mark. (The base commit has no rack1HalfCandidatesLeft hook: there a short
    // quiet period stands in, so that --step5-only reaches the behaviour check.)
    const settled = async () => {
      if (await page.evaluate(() => typeof store.hooks.rack1HalfCandidatesLeft !== 'function')) {
        await idle();
        return sleep(2500);
      }
      return page.waitForFunction(() => !store.state.busy && !store.state.batch &&
        typeof store.hooks.rack1HalfCandidatesLeft() === 'number' &&
        store.hooks.rack1HalfCandidatesLeft() === diag().management.candidates.crop.length);
    };
    const firstHalfOnly = ids => page.evaluate(ids => ids.every(id => store.treeIn(store.state.areaId, id).zm >= 20), ids);
    await page.waitForFunction(() => diag().management.candidates.crop.length > 0);
    await settled();
    const start = await shown();
    assert.ok(await firstHalfOnly(start), 'Step 5 rings are first-half only');
    console.log(name, 'first-half candidates at the start', start.length);
    if (!step5Only) await shot('step5-before');

    // Tab and Shift+Tab reach exactly the candidates that have rings, and nothing else.
    async function tabCycle() {
      const ids = await shown();
      const seen = new Set();
      await page.locator('#view25d-host').focus();
      for (let i = 0; i < ids.length + 1; i++) {
        const pick = await page.evaluate(() => store.state.mapPick);
        await page.keyboard.press('Tab');
        await page.waitForFunction(pick => store.state.mapPick > pick && !store.state.busy, pick);
        seen.add(await page.evaluate(() => store.selectedId()));
      }
      const pick = await page.evaluate(() => store.state.mapPick);
      await page.keyboard.press('Shift+Tab');
      await page.waitForFunction(pick => store.state.mapPick > pick && !store.state.busy, pick);
      seen.add(await page.evaluate(() => store.selectedId()));
      assert.deepEqual([...seen].sort(), [...ids].sort(), 'Tab reaches every ring and only the rings');
      return ids;
    }
    // Mark one tree the way a player does: Tab to a ring, Retain, tick the strongest free rival, Add 1 to Fell plan. Every
    // other ring stays, except the felled rival and any candidate now within the engine's 5.5 m Crop Tree spacing.
    const marked = [];
    async function markOne() {
      const before = await shown();
      const ids = await tabCycle();
      const target = await page.evaluate(() => store.selectedId());
      assert.ok(ids.includes(target));
      await click('#crop-button');
      await page.waitForFunction(id => store.state.view.areas[0].cropTreeIds.includes(id) &&
        store.currentReport()?.targetTreeId === id && !store.state.busy, target);
      await add(1);
      marked.push(target);
      await settled();
      assert.equal(await stepId(), 'rack1-framework', 'a mark must not finish Step 5 by itself (' + await crops() + ' Crop Trees)');
      const after = await shown();
      const explained = await page.evaluate(({ before, after, target }) => {
        const area = store.state.areaId;
        const t = store.treeIn(area, target);
        const felled = new Set(store.state.view.pending.map(o => o.treeId));
        return before.filter(id => id !== target && !after.includes(id)).map(id => {
          const o = store.treeIn(area, id);
          return { id, felled: felled.has(id), near: Math.hypot(o.xm - t.xm, o.zm - t.zm) < 5.5 };
        }).filter(x => !x.felled && !x.near).map(x => x.id);
      }, { before, after, target });
      assert.deepEqual(explained, [], 'no ring vanished without a reason');
      assert.ok(await firstHalfOnly(after));
      return after;
    }
    // Crop Trees in the first half, R1-99 (from its own card or the pocket walk) included. The step asks for no number.
    const crops = () => page.evaluate(() => store.state.view.areas[0].cropTreeIds
      .filter(id => store.treeIn(store.state.areaId, id).zm >= 20).length);
    assert.equal(await crops(), 1, 'R1-99 is the first Crop Tree');
    // The finish button is new in Track B; --step5-only (run on the base commit) checks only the behaviour.
    // Sub-Job 2B (2026-12-25): the button is the player's from the start, and it looks usable (not the dashed disabled style).
    if (!step5Only) {
      assert.ok(await page.locator('#tutorial-half-done').isEnabled());
      const look = await page.locator('#tutorial-half-done').evaluate(b => getComputedStyle(b).borderStyle + ' ' + getComputedStyle(b).backgroundColor);
      assert.doesNotMatch(look, /^dashed /, 'the finish button looks usable: ' + look);
    }
    let remaining = start;
    while (await crops() < 4) {
      assert.ok(remaining.length >= 1, 'a candidate left for mark ' + (marked.length + 1));
      remaining = await markOne();
      console.log(name, 'Crop Trees', await crops(), 'rings left', remaining.length);
      if (await crops() < 4) {
        assert.equal(await stepId(), 'rack1-framework');
        if (!step5Only) assert.ok(await page.locator('#tutorial-half-done').isEnabled(), 'finish never waits for a number of Crop Trees');
      }
    }
    // The key check (it fails on the base commit): four marks do not end Step 5. The first half's rings stay and Tab still works.
    await sleep(800);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await stepId(), 'rack1-framework', 'four Crop Trees must not finish Step 5 by themselves');
    assert.ok(remaining.length > 0, 'rings remain at four marks');
    assert.deepEqual((await shown()).sort(), [...remaining].sort(), 'first-half rings still shown at four marks');
    await tabCycle();
    if (!step5Only) {
      await page.locator('#tutorial-half-done:enabled').waitFor();
      assert.equal(await page.locator('[data-tutorial-confirm="ready"]').count(), 1);
      // In view without scrolling the card, and not covered by anything. The card redraws when the competitor list arrives, so
      // this reads the button on the page now rather than one held from before the redraw.
      assert.ok(await page.waitForFunction(() => {
        const button = document.querySelector('#tutorial-half-done');
        if (!button) return false;
        const r = button.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && (hit === button || button.contains(hit));
      }, null, { timeout: 5000 }).then(() => true, () => false), 'the finish button is visible');
    }
    console.log(name, 'PASS key check: four Crop Trees keep Step 5 open with', remaining.length, 'first-half rings, Tab-cyclable');
    if (step5Only) {
      assert.deepEqual(errors, []);
      return;
    }
    await shot('step5-at-4-marks');

    if (!live) {
      // Reload in the middle of Step 5: the same step, the same marks, the same rings and the button still on.
      await reloadAndResume();
      await step('rack1-framework');
      console.log(name, 'after reload, guide cue on', await page.evaluate(() =>
        [...document.querySelectorAll('.tutorial-spotlight')].map(n => n.id || n.className).join(', ') || '(none)'));
      await ringsOn();
      await page.waitForFunction(() => diag().management.candidates.crop.length > 0);
      await settled();
      assert.deepEqual((await shown()).sort(), [...remaining].sort(), 'rings survive a reload');
      assert.deepEqual((await view()).areas[0].cropTreeIds.filter(id => marked.includes(id)).sort(), [...marked].sort());
      await page.locator('#tutorial-half-done:enabled').waitFor();
      console.log(name, 'reload mid Step 5 kept the step, marks, rings and finish button');
    }
    // A fifth and, when the half has room, a sixth mark: still Step 5 until the player says so.
    while (await crops() < 6 && remaining.length > 1) {
      remaining = await markOne();
      assert.equal(await stepId(), 'rack1-framework', (await crops()) + ' Crop Trees must not finish Step 5');
      console.log(name, 'Crop Trees', await crops(), 'rings left', remaining.length, 'still Step 5');
    }
    assert.ok(await crops() >= 5, 'at least five Crop Trees were possible in the first half');
    await click('#tutorial-half-done');
    await step('walk-mark');
    await noForbiddenCopy('walk-mark');
    await shot('step5-after-confirm');

    // ---- Step 6: the second half ---------------------------------------------------------------------------------------
    const secondHalfRings = () => page.waitForFunction(() => {
      const crop = diag().management.candidates.crop;
      return crop.length > 0 && crop.every(t => store.treeIn(store.state.areaId, t.treeId).zm < 20) &&
        !document.querySelector('.tutorial-reserved-label');
    });
    if (live) {
      assert.equal(await page.locator('.tutorial-reserved-label').innerText(), 'Opens after your 3D walk');
      await page.waitForFunction(() => diag().management.candidates.crop.length === 0);
      await sleep(500);
      assert.equal((await shown()).length, 0, 'no second-half ring before the walk');
      const card = await page.locator('#learn-step').innerText();
      assert.match(card, /Choose Walk This Rack in 3D\. You will see your map marks painted on the real trunks\./);
      assert.match(card, new RegExp('Your first half of Rack 1 · ' + await crops() + ' Crop Trees'));
      assert.match(card, /Mark it on the Stand Map instead/);
      await click('#walk-rack');
      await page.waitForFunction(() => window.messages.length === 2);
      await loadingScreen('3D entry', /^walk$/, /Rack 1|3D/);
      await shot('loading-3-walk-entry');
      assert.equal((await shown()).length, 0);
      if (walkOutcome === 'cancel') {
        const pending = await api('walk');
        assert.equal(pending.state, 'opening');
        await api('walk/cancel', { walkId: pending.walkId });
      } else {
        const { leaseId } = await api('lock', {});
        const snapshot = await rack();
        let fence = snapshot.fence;
        const propose = async (treeId, mark, rivalOf) => {
          const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(),
            fence, proposals: [{ treeId, mark, rivalOf }] });
          assert.equal(result.accepted, 1, result.results[0].reason);
          fence = result.fence;
        };
        // One Crop Tree and its rival in 3D, then back.
        const crop = snapshot.trees.find(t => free(t) && t.candidate.crop && t.zM < 20);
        await propose(crop.treeId, 'CropTree');
        const retained = await rack();
        const rival = retained.rivalsOf[crop.treeId].find(r => retained.trees.some(t => t.treeId === r.treeId && free(t)));
        await propose(rival.treeId, 'PendingFell', crop.treeId);
        await api('unlock', { leaseId });
      }
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      await page.locator('#opening-veil').waitFor({ state: 'hidden' });
      // A cancelled walk leaves a notice to dismiss. A normal return shows a toast that fades by itself.
      if (walkOutcome === 'cancel') {
        await page.locator('#walk-result').filter({ hasText: /^3D walk cancelled/ }).waitFor();
        await click('#walk-dismiss');
      } else await returnToast(page, '2 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.');
      if (walkOutcome === 'cancel') {
        // S1 reshuffle (2026-12-25): the card asks for the walk again, and the map route opens the half.
        await step('walk-mark');
        await sleep(500);
        assert.equal((await shown()).length, 0, 'a cancelled walk opens nothing by itself');
        assert.match(await page.locator('#learn-step').innerText(), /Choose Walk This Rack in 3D/);
        await click('#tutorial-map-instead');
        await secondHalfRings();
        console.log(name, 'second-half rings from the map route', (await shown()).length);
        // The opened half survives a reload.
        await reloadAndResume();
        await step('walk-mark');
        await ringsOn();
        await secondHalfRings();
        console.log(name, 'second half still open after a reload');
      }
    } else {
      assert.match(await page.locator('#learn-step').innerText(), /second half of Rack 1 in 2\.5D/);
      await secondHalfRings();
      console.log(name, 'browser-only: second half open at once', (await shown()).length);
    }
    // Back from 3D with marks in the second half, the page goes straight on to the review (S1 reshuffle, 2026-12-25).
    const walked = live && walkOutcome === 'return';
    if (!walked) await shot('step6-second-half');
    // Watch for the toast from here: on a slow machine it can be gone again before this loop has noticed that the step is done.
    const returned = walked ? null : returnToast(page, /^\d+ draft marks added on the Stand Map to Rack 1\. Nothing was approved or felled\.$/, 180000);
    returned?.catch(() => {}); // reported below, where it is awaited
    // Mark the second half on the map: Retain each ring's tree and add its strongest free rival. The step stays until the
    // player ends it.
    for (let i = 0; i < 4 && !walked; i++) {
      assert.equal(await stepId(), 'walk-mark');
      const snap = await rack();
      const crop = snap.trees.find(t => free(t) && t.candidate.crop && t.zM < 20);
      assert.ok(crop, 'a second-half candidate');
      await page.locator('#quick-id').fill('R1-' + Number(crop.treeId.slice(-4)));
      await page.locator('#quick-id').press('Enter');
      await page.waitForFunction(id => store.selectedId() === id && !store.state.busy, crop.treeId);
      await click('#crop-button');
      await page.waitForFunction(id => store.state.view.areas[0].cropTreeIds.includes(id) &&
        store.currentReport()?.targetTreeId === id && !store.state.busy, crop.treeId);
      await add(1);
      await sleep(300);
    }
    if (!walked) {
      await click('#tutorial-half-done');
      assert.doesNotMatch(await returned, FORBIDDEN);
    }
    await step('overhead-scan');
    await noForbiddenCopy('overhead-scan');
    await click('#tutorial-continue');
    await step('draft-review');
    await noForbiddenCopy('draft-review');
    const log = [...timeline, ...await page.evaluate(() => window.veilLog.slice())];
    console.log(name, 'loading-screen timeline', log.join(' / '));
    if (live) assert.ok(log.some(e => /^shown:walk/.test(e)), 'the 3D walk used the shared screen');
    assert.ok(!log.at(-1).startsWith('shown'), 'no loading screen left up at the end');
    assert.deepEqual(errors, []);
    console.log('PASS', name, 'Stage 1 to the draft review, zero console/page/HTTP/CSP errors, zero horizontal overflow');
  } catch (e) {
    await shot('failure').catch(() => {});
    console.error(name, await stepId().catch(() => null), errors);
    throw e;
  } finally { await browser.close(); }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const step5Only = args.includes('--step5-only');
  const [output, only] = args.filter(a => !a.startsWith('--'));
  assert.ok(output, 'provide an external screenshot directory');
  await mkdir(output, { recursive: true });
  let passed = 0;
  try {
    const sizes = [[1920, 1080], [1280, 720]].filter(([width]) => !only || width === Number(only));
    assert.ok(sizes.length, 'optional width must be 1920 or 1280');
    for (const [width, height] of sizes) {
      for (const live of step5Only ? [false] : [false, true]) {
        // The 1280 desktop run cancels its walk before Unity opens; the 1920 run returns from it with marks.
        const walkOutcome = width === 1280 ? 'cancel' : 'return';
        await withFreshServer(server => play(server, width, height, live, output, { step5Only, walkOutcome }), { label: 'trackb' });
        passed++;
      }
      if (step5Only) break;
    }
    console.log(passed + ' PASS, 0 FAIL');
  } catch (error) {
    console.error(passed + ' PASS, 1 FAIL', error.message.replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/'));
    process.exitCode = 1;
  }
}
