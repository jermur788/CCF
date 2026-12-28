// Import Local Survey / Drone-LiDAR Woodland in a real browser: real clicks, wheel, drags and key presses. Both screen sizes run
// side by side in one headless Chromium; each part has its own fresh sitkap1-ui server and its own private browser context.
// Checks are soft: every failure is listed and the run exits 1 at the end.
//
// Run from the lab after a Release build of the UI:
//   DOTNET=<dotnet> CHROMIUM=/usr/bin/chromium-browser CCF_ANGLE=gl PLAYWRIGHT_MODULE=<playwright>/index.js \
//     timeout 180s node tests/local-survey-upload/e2e.mjs [--shots <dir>] [--sizes 1920x1080,1280x720] [--parts import,return,handover]
//
// Mutation self-test: SURVEY_MUTATE=<name> breaks one thing in the served page, from this driver only; the run must then fail.
// Paint self-test: SURVEY_PAINT_FAULT=covered with --parts paint runs just the drone display checks under a served CSS fault.
// Timing self-test: SURVEY_LATE_CLOSE=<ms> makes the import window's close event arrive that much later; the run must still pass.
import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import * as files from './fixtures.mjs';
import { painted } from './painted.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const SHOTS = opt('shots', '');
const SIZES = opt('sizes', '1920x1080,1280x720').split(',').map((s) => s.split('x').map(Number));
const PARTS = opt('parts', 'import,return,handover').split(',');
const LOAD = '/api/multi/woodland/inspection/load';

// [served module, exact text, replacement, …more text and replacements]: each undoes one promise this feature makes.
const MUTATIONS = {
  'inspect-upload-disconnected': ['dialogs/survey-upload.js', "upload.addEventListener('click'", "upload.addEventListener('dblclick'"],
  'stale-reply': ['dialogs/survey-upload.js', "if (mine !== request) return; // the player has already chosen another file or closed the window", '',
    'if (checking) checking.abort();', ''],
  'no-zoom': ['dialogs/survey-map.js', 'map.zoom = clamp(map.zoom * factor, 1, map.maxZoom);', ''],
  'no-pan': ['dialogs/survey-map.js', 'panBy(-dx, -dy);', ''],
  'lens-stuck': ['dialogs/survey-map.js', 'map.lens = button.dataset.surveyLens;', ''],
  'no-estimate-badge': ['dialogs/woodland-inspection.js', 'plot.estimates.length > 0 ? badge(', 'false ? badge('],
  'refusal-hidden': ['dialogs/survey-upload.js', 'box.hidden = !problem;', 'box.hidden = true;'],
  'reload-forgets-menu': ['main.js', 'if (woodlandBeforeReload !== state.view.sessionId) menuBehindSurvey',
    "if (performance.getEntriesByType('navigation')[0].type !== 'reload') menuBehindSurvey"],
  'reload-forgets-woodland': ['main.js', 'let woodlandNote = readWoodlandNote();', 'let woodlandNote = null;'],
  'old-note-trusted': ['main.js', 'if (woodlandBeforeReload !== state.view.sessionId)', 'if (!woodlandBeforeReload)'],
  'menu-waits-for-read': ['dialogs/woodland-inspection.js', "if (typeof hooks.afterInspectionExit", "await hooks.reread(false);\n  if (typeof hooks.afterInspectionExit"],
  'restore-unguarded': ['dialogs/survey-map.js', "if (!(span <= MAX_SPAN_M)) { clearSurveyMap(); return 'not-drawn'; }", '', 'Math.min(MAX_GRID_LINES, ', '('],
  'grid-step-capped': ['dialogs/survey-map.js', 'const step = roundStep(70 * scale);', 'const step = Math.min(10000, roundStep(70 * scale));'],
  'zoom-stops-early': ['dialogs/survey-map.js', 'maxZoom: Math.max(MAX_ZOOM, span / CLOSE_VIEW_M)', 'maxZoom: MAX_ZOOM'],
  'edge-tree-moves-map': ['dialogs/survey-map.js', 'Math.min(24 * scale, map.pad / 2)', '24 * scale'],
  'file-kept': ['dialogs/survey-upload.js', "  onScreen = null;\n  byId('survey-upload-switch').hidden = true;", ''],
  'input-kept': ['dialogs/survey-upload.js', "chosen = null;\n    byId('survey-upload-file').value = '';", 'chosen = null;'],
  'focus-not-returned': ['main.js', "byId('survey-upload-dialog').addEventListener('close', returnFocus);", ''],
  'html-names': ['dom.js', 'node.append(child instanceof Node ? child : String(child));',
    "if (child instanceof Node) node.append(child); else node.insertAdjacentHTML('beforeend', String(child));"],
};
const MUTATE = process.env.SURVEY_MUTATE || '';
// Serve the same fault on independent labels in the list, species mapping and tree details.
const PAINT_FAULTS = {
  hidden: 'display: none',
  invisible: 'visibility: hidden',
  opacity: 'opacity: 0',
  transparent: 'color: transparent',
  contrast: 'color: #3a3018 !important; background: #3a3018',
  displaced: 'text-indent: -5000px',
  offscreen: 'transform: translateX(5000px)',
  covered: 'position: relative',
};
const PAINT_FAULT = process.env.SURVEY_PAINT_FAULT;
if (PAINT_FAULT && !Object.hasOwn(PAINT_FAULTS, PAINT_FAULT)) throw new Error('unknown paint fault ' + PAINT_FAULT);
const LATE_CLOSE_MS = Number(process.env.SURVEY_LATE_CLOSE || 0);
if (MUTATE && !MUTATIONS[MUTATE]) throw new Error('unknown SURVEY_MUTATE ' + MUTATE);

let passes = 0;
const failures = [];
const lane = new AsyncLocalStorage(); // the screen size of the run that is making a check
function check(ok, title, detail) {
  const size = lane.getStore();
  if (ok) { passes++; console.log(`PASS [${size}] ${title}`); return; }
  failures.push(`[${size}] ${title}`);
  console.log(`FAIL [${size}] ${title}${detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 500)}`);
}

// One browser page with the helpers and the error accounting that both parts below share.
async function run(browser, steps, width, height, baseUrl) {
  const context = await browser.newContext({ viewport: { width, height } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const consoleErrors = [], pageErrors = [], httpErrors = [];
    const outside = [];
    page.on('request', (r) => { if (new URL(r.url()).origin !== new URL(baseUrl).origin) outside.push(r.url()); });
    const expected = { http: 0, drops: 0 }; // refusals this test causes on purpose; each is also asserted where it happens
    page.on('pageerror', (error) => pageErrors.push(String(error)));
    page.on('response', (r) => { if (r.status() >= 400) httpErrors.push(r.status() + ' ' + new URL(r.url()).pathname.split('/').slice(3).join('/')); });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    if (PAINT_FAULT) {
      const labels = ':is(#inspection-tree-list .survey-badge, #inspection-species .survey-badge, #inspection-tree [data-insp-field="ageYears"] .not-recorded)';
      let css = labels + ' { ' + PAINT_FAULTS[PAINT_FAULT] + ' !important; }';
      if (PAINT_FAULT === 'covered') css += labels + '::after { content: ""; position: absolute; inset: 0; background: #142a21; z-index: 20; pointer-events: none; }';
      await page.route('**/multi.css', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: await response.text() + '\n' + css });
        console.log('Served paint fault: ' + PAINT_FAULT);
      });
    }
    if (MUTATE) {
      const [module, ...edits] = MUTATIONS[MUTATE];
      await page.route('**/multi/' + module, async (route) => {
        const response = await route.fetch();
        let body = await response.text();
        for (let i = 0; i < edits.length; i += 2) {
          if (!body.includes(edits[i])) throw new Error('mutation text not found: ' + MUTATE);
          body = body.replace(edits[i], edits[i + 1]);
        }
        await route.fulfill({ response, body });
      });
    }

    // A grid that never ends must fail this test, not use up the computer's memory: stop after 2,000 lines drawn in one go.
    // The second part keeps weak references to the file bytes the page reads, so the test can see when the page lets go of them.
    await page.addInitScript(() => {
      const create = document.createElementNS.bind(document);
      let burst = 0;
      window.__mostLines = 0;
      document.createElementNS = (space, tag, ...rest) => {
        if (tag === 'line') {
          if (burst === 0) queueMicrotask(() => { burst = 0; });
          window.__mostLines = Math.max(window.__mostLines, ++burst);
          if (burst > 2000) throw new Error('test stop: more than 2,000 grid lines');
        }
        return create(space, tag, ...rest);
      };
      const read = Blob.prototype.arrayBuffer;
      window.__fileBytes = [];
      Blob.prototype.arrayBuffer = async function () { const bytes = await read.call(this); window.__fileBytes.push(new WeakRef(bytes)); return bytes; };
    });

    // A window is hidden first and tells the page so a moment later, in its close event. That event empties the import window and
    // gives the keyboard back, so closed() below waits for it: __awaitingClose holds each window until the page has handled it.
    await page.addInitScript((lateMs) => {
      if (lateMs > 0) window.addEventListener('close', (event) => {
        if (!event.isTrusted || event.target.id !== 'survey-upload-dialog') return;
        event.stopImmediatePropagation();
        setTimeout(() => event.target.dispatchEvent(new Event('close')), lateMs);
      }, true);
      window.__awaitingClose = new Set();
      const show = HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal = function () { show.call(this); window.__awaitingClose.add(this.id); };
      document.addEventListener('close', (event) => setTimeout(() => window.__awaitingClose.delete(event.target.id), 0), true);
    }, LATE_CLOSE_MS);

    const $ = (id) => page.locator('#' + id);
    const shown = async (target, words) => {
      const ok = await painted(page, target, words);
      if (!ok) console.log('Not painted: ' + target + ' ' + (words || ''));
      return ok;
    };
    const field = (name, column, words) => shown(`#inspection-tree [data-insp-field="${name}"] td:${column}-of-type`, words);
    const missing = async name => await field(name, 'first', 'Not recorded') && await field(name, 'last', 'Not recorded in the file');
    const sourceShown = words => shown('#inspection-source', words);
    const display = { page, $, shown, field, missing, sourceShown };
    // Reads until the value is the wanted one, for at most five seconds, and returns the last value read for the check to judge.
    const eventually = async (read, wanted) => {
      const until = Date.now() + 5000;
      let value = await read();
      while (!wanted(value) && Date.now() < until) { await page.waitForTimeout(50); value = await read(); }
      return value;
    };
    const closed = () => page.waitForFunction(() => !document.getElementById('survey-upload-dialog').open && !window.__awaitingClose.has('survey-upload-dialog'));
    const openImport = async (buttonId) => { await $(buttonId).click(); await $('survey-upload-dialog').waitFor(); };
    // While the page waits for the server it ignores the buttons that open a window. This only reads the page's own flag.
    const pageFree = () => page.waitForFunction(async (store) => {
      const { state } = await import(store);
      return Boolean(state.view) && !state.busy && !state.batch && !state.queueRunning;
    }, baseUrl + 'multi/store.js');
    // The map is framed again one frame after its panel changes size. It is settled when its frame has the panel's shape and has
    // stayed the same for two frames. If it never settles, the check that reads it next judges what is there.
    const mapSettled = () => page.waitForFunction(() => {
      const node = document.getElementById('inspection-map'), box = node.getBoundingClientRect(), frame = node.getAttribute('viewBox') || '';
      const [, , w, h] = frame.split(' ').map(Number);
      const now = [frame, box.width, box.height].join('|'), same = window.__mapBefore === now;
      window.__mapBefore = now;
      return same && Math.abs((w / h) / (box.width / box.height) - 1) < 0.02;
    }, null, { timeout: 5000 }).catch(() => {});
    const shot = async (name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${width}x${height}.png`) }); };
    const noOverflow = async (where) => {
      const o = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, inner: innerWidth,
        // An open window, or a table wider than its own panel, hides text at its right edge without widening the page.
        dialog: [...document.querySelectorAll('dialog[open], #inspection-tree')].map((d) => d.scrollWidth - d.clientWidth) }));
      check(o.doc <= width && o.body <= width && o.dialog.every((d) => d <= 0), 'no sideways scrolling: ' + where, o);
    };
    const give = (name, buffer) => $('survey-upload-file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
    const problem = async () => { await $('survey-upload-problem').waitFor({ state: 'visible' }); return $('survey-upload-problem').innerText(); };
    const answered = () => page.waitForResponse((r) => r.url().includes(LOAD));
    const plots = () => page.locator('#survey-upload-plots label');
    const serverSays = () => page.evaluate(async () => (await fetch('api/multi/woodland/inspection/current')).json());
    const woodland = () => page.evaluate(async () => (await fetch('api/multi/view')).text());
    const saves = () => page.evaluate(async () => (await fetch('api/multi/saves')).text());
    const open = async () => { await $('survey-upload-open').click(); await closed(); };
    const viewBox = async () => { await mapSettled(); return (await $('inspection-map').getAttribute('viewBox')).split(' ').map(Number); };
    const mapCentre = async () => { const b = await $('inspection-map').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const enter = async () => {
      await page.waitForFunction(() => { const v = document.getElementById('opening-veil'); return !v || v.hidden || v.getAttribute('aria-busy') !== 'true'; });
      await dismissIntroOpening(await page.context().newCDPSession(page));
      await pageFree();
    };

    const lens = (id) => page.locator(`[data-survey-lens="${id}"]`);
    const importFile = async (name, bytes) => { await give(name, bytes); await plots().first().waitFor(); await open(); };
    const openFromDetails = async () => {
      await pageFree();
      await $('side-more').click();
      await $('details-open').click();
      await $('survey-upload-menu').focus();
      await page.keyboard.press('Enter');
      await $('survey-upload-dialog').waitFor();
    };
    const reloadPage = async () => { await page.reload(); await enter(); };
    const reloadDuringSurvey = async () => { await reloadPage(); await $('inspection-view').waitFor(); };
    const leave = async () => { await $('inspection-exit').click(); await $('inspection-view').waitFor({ state: 'hidden' }); };
    // Which screen the player really has: the menu with nothing behind it, or a woodland they can use.
    const place = () => page.evaluate(() => {
      const shown = (id) => document.getElementById(id).getClientRects().length > 0;
      const menu = shown('start-menu'), pane = document.getElementById('map-pane');
      const blank = document.getElementById('workspace').getAttribute('data-blank-start') === 'true';
      if (menu && blank && pane.inert && !shown('start-resume')) return 'menu';
      return !menu && !blank && shown('workspace') && !pane.inert ? 'woodland' : JSON.stringify({ menu, blank, inert: pane.inert, resume: shown('start-resume') });
    });
    const arrivesAt = async (where, title) => {
      const at = await eventually(place, (now) => now === where);
      check(at === where, title, at);
    };

    const response = await page.goto(baseUrl + 'multi');
    const policy = response.headers()['content-security-policy'] || '';
    check(/script-src 'self'(?:;|$)/.test(policy) && /style-src 'self'(?:;|$)/.test(policy), 'only local scripts and styles are allowed', policy);
    await enter();
    await steps({ display, page, width, height, expected, $, shot, noOverflow, give, problem, answered, plots, serverSays, woodland, saves, open, viewBox, mapCentre,
      lens, importFile, openFromDetails, enter, reloadPage, reloadDuringSurvey, leave, arrivesAt, eventually, closed, openImport, mapSettled });

    check(outside.length === 0, 'all page requests stay on the local server', outside);
    check(pageErrors.length === 0, 'no page errors', pageErrors);
    check(httpErrors.length === expected.http && httpErrors.every((e) => e.startsWith('409 ')), 'no unexpected HTTP errors', { httpErrors, expected });
    const refusedLines = consoleErrors.filter((t) => /status of 409/.test(t)).length;
    const droppedLines = consoleErrors.filter((t) => /ERR_FAILED/.test(t)).length;
    check(refusedLines === expected.http && droppedLines === expected.drops && consoleErrors.length === expected.http + expected.drops,
      'no console errors beyond the refusals asserted above', consoleErrors);
  } finally {
    await context.close();
  }
}

// Exercise the gap between a native dialog closing and its queued close event.
async function handoverSteps({ page, $, closed, give, plots, leave, openImport }) {
  const catalogue = async () => {
    await $('start-inspect').evaluate(button => button.click());
    await $('inspect-choice-1').waitFor();
  };
  await catalogue();
  for (const delay of [0, 100]) {
    await $('inspect-upload').evaluate((button, delay) => {
      window.menuHits = [];
      const record = e => {
        if (e.isTrusted && e.target.closest('#start-menu')) {
          window.menuHits.push(e.target.closest('button')?.id || e.target.tagName);
          e.stopImmediatePropagation(); // report a leaked click without starting a game
        }
      };
      document.addEventListener('click', record, true);
      button.addEventListener('click', () => {
        window.pickerAtClick = document.getElementById('survey-upload-dialog').open;
        // Hold the page's main thread while the second physical click arrives.
        if (delay) { const until = performance.now() + 300; while (performance.now() < until) {} }
      }, { once: true });
      window.stopRecording = () => document.removeEventListener('click', record, true);
    }, delay);
    const box = await $('inspect-upload').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    if (delay === 0) await page.mouse.dblclick(x, y);
    else {
      // Schedule the second click from the driver, without waiting for the browser to finish the first.
      await Promise.all([page.mouse.click(x, y), page.waitForTimeout(delay).then(() => page.mouse.click(x, y))]);
    }
    await $('survey-upload-dialog').waitFor();
    const result = await page.evaluate(() => { window.stopRecording(); return [window.pickerAtClick, window.menuHits]; });
    check(result[0] && !result[1].length, 'double click with ' + delay + ' ms delay never exposes the Starting Menu', result);
    await $('survey-upload-cancel').click();
    await closed();
  }
  for (const from of ['Inspect', 'menu']) {
    await openImport(from === 'Inspect' ? 'inspect-upload' : 'start-survey-upload');
    await give('flight.geojson', files.DRONE_GEOJSON);
    await plots().first().waitFor();
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    const path = '**/inspection/load?step=open*';
    await page.route(path, async route => {
      const response = await route.fetch();
      await hold;
      await route.fulfill({ response });
    });
    try {
      const sent = page.waitForRequest(path);
      await $('survey-upload-open').click();
      await sent;
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      check(await painted(page, '#survey-upload-status', 'Opening the survey'), from + ': repeated Escape keeps the pending upload open');
    } finally { release(); }
    await $('inspection-view').waitFor();
    await closed();
    await page.unroute(path);
    await $('opening-veil').waitFor({ state: 'hidden' });
    check(await page.locator('dialog[open]').count() === 0 && await $('inspection-banner-title').evaluate(n => n === document.activeElement)
      && await painted(page, '#inspection-banner-title', 'read-only'), from + ': the loaded survey has focus and no catalogue on top');
    if (await $('inspect-dialog').isVisible()) await $('inspect-cancel').click();
    await leave();
    await $('start-menu').waitFor();
  }
}

// A short path for deliberate stylesheet faults. It shares the import journey's actual checks.
async function paintSteps({ display, openImport, importFile }) {
  await openImport('start-survey-upload');
  await importFile('drone.geojson', files.DRONE_GEOJSON);
  await display.$('opening-veil').waitFor({ state: 'hidden' });
  await checkDroneDisplay(display);
}

async function checkDroneDisplay({ page, $, field, missing, sourceShown, shown }) {
  check(await missing('dbhCm') && await missing('ageYears'), 'L1 shows no invented stem diameter or age', await $('inspection-tree').innerText());
  check(await field('heightM', 'first', '21 m') && await field('heightM', 'last', 'Recorded in the file')
    && await field('crownRadiusM', 'first', 'Estimated') && await field('crownRadiusM', 'last', 'Estimated, not measured'),
    'L1 distinguishes recorded height from radius estimated from crown area', await $('inspection-tree').innerText());
  const listRow = page.locator('#inspection-tree-list tr').filter({ has: page.locator('[data-insp-select="L2"]') });
  const speciesBadge = await shown(listRow.locator('td:nth-child(2) .estimated'), 'Estimated');
  const diameterBadge = await shown(listRow.locator('td:nth-child(4) .estimated'), 'Estimated');
  check(speciesBadge && diameterBadge && await listRow.locator('.estimated').count() === 2
    && await shown(listRow.locator('td:nth-child(2)'), 'Picea sitchensis') && await shown(listRow.locator('td:nth-child(4)'), '25 cm')
    && await shown(listRow.locator('td:nth-child(5)'), '17.5 m'),
    'the list marks L2 species and diameter as estimated, leaving recorded height unmarked', await listRow.innerText());
  const species = page.locator('#inspection-species th').filter({ hasText: 'Picea sitchensis' });
  check(await shown(species.locator('em'), 'Picea sitchensis') && await shown(species.locator('.estimated'), 'Estimated'),
    'species mapping flags the inferred species');
  check(await sourceShown('drone.geojson') && await sourceShown('SHA-256') && await sourceShown('small trees under it are usually missed'),
    'the drone source identifies the file and warns about missed trees below the canopy');
  check(await shown('#insp-lock-advance', 'Advance one year') && await $('insp-lock-advance').isDisabled()
    && await shown('#inspection-map-heading', 'Year-0') && await shown('#inspection-banner-title', 'read-only')
    && await shown('#inspection-blockers li:first-child strong', 'diameter'),
    'read-only Year 0 shows disabled Advance and the diameter blocker', await $('inspection-banner').innerText());
}

// Choosing a file, its plots, the map, and the read-only rule.
async function importSteps({ display, page, width, height, expected, $, shot, noOverflow, give, problem, answered, plots, serverSays, woodland, saves, open, viewBox, mapCentre,
  lens, openFromDetails, reloadPage, leave, arrivesAt, eventually, closed, openImport }) {
  const { shown, sourceShown, missing } = display;
  const woodlandBefore = await woodland();
  const savesBefore = await saves();

  // ---- the window and the checks made before anything is sent
  await noOverflow('Starting Menu');
  const menu = await page.locator('.start-menu-panel').boundingBox();
  check(menu.y >= 0 && menu.y + menu.height <= height, 'the Starting Menu still fits the screen', menu);
  await shot('0-starting-menu');
  // Demo 1 hides both catalogue launchers in every mode. Invoke the existing handler without changing the scope.
  check(await page.evaluate(() => ['start-inspect', 'inspect-open'].every(id =>
    getComputedStyle(document.getElementById(id)).display === 'none')), 'the two Inspect entries stay hidden');
  await $('start-survey-upload').focus();
  await $('start-inspect').evaluate(button => button.click());
  await $('inspect-choice-1').check();
  const upload = page.getByRole('button', { name: 'Upload Local Survey or Drone/LiDAR File', exact: true });
  const catalogue = await $('inspect-choices').innerText();
  check(/Donadea/.test(catalogue) && /Mersch/.test(catalogue) && await shown('#inspect-choices label:nth-child(1) strong', 'Donadea')
    && await shown('#inspect-choices label:nth-child(2) strong', 'Mersch') && await shown(upload), 'upload sits beside both built-in plots', catalogue);
  await noOverflow('Inspect a real woodland');
  if (SHOTS) await $('inspect-dialog').screenshot({ path: join(SHOTS, `14-inspect-${width}x${height}.png`) });
  const oneWindow = async (id, focus) => page.evaluate(([id, focus]) => {
    const windows = document.querySelectorAll('dialog[open]');
    return windows.length === 1 && windows[0].id === id && document.activeElement.id === focus;
  }, [id, focus]);
  for (const action of ['mouse', 'keyboard']) {
    if (action === 'mouse') await upload.click();
    else await page.keyboard.press('Enter');
    const opened = await eventually(() => oneWindow('survey-upload-dialog', 'survey-upload-file'), Boolean);
    check(opened && await shown('label[for="survey-upload-file"]', 'Survey file'), action + ' opens only the import window with focus on the file');
    if (!opened) return;
    if (action === 'mouse') await $('survey-upload-cancel').click();
    else await page.keyboard.press('Escape');
    await closed();
    check(await oneWindow('inspect-dialog', 'inspect-upload') && await $('inspect-choice-1').isChecked() && await shown(upload),
      action + ' returns to the upload button with Mersch still selected');
  }
  await page.keyboard.press('Escape');
  await $('inspect-dialog').waitFor({ state: 'hidden' });
  check(await eventually(() => page.evaluate(() => document.activeElement.id), id => id === 'start-survey-upload') === 'start-survey-upload',
    'leaving the catalogue returns focus to the original menu control');
  await $('start-inspect').evaluate(button => button.click());
  await upload.click();
  await $('survey-upload-dialog').waitFor();
  await give('catalogue.csv', files.TREE_LIST_CSV);
  await plots().first().waitFor();
  await open();
  // On a cold start the woodland loading screen can still cover the first survey.
  await $('opening-veil').waitFor({ state: 'hidden' });
  check(await page.locator('dialog[open]').count() === 0 && await $('inspection-banner-title').evaluate(n => n === document.activeElement)
    && await shown('#inspection-banner-title', 'read-only') && await shown('[data-insp-tree="S1"] .insp-marker'), 'opening from Inspect goes straight to the survey with focus on the banner');
  await leave();
  await arrivesAt('menu', 'leaving the survey opened from Inspect returns to the menu');
  await openImport('start-survey-upload');
  check(await shown('label[for="survey-upload-file"]', 'up to 16 MB'), 'the window states the size limit up front');
  for (const ending of ['.csv', '.tsv', '.geojson', '.json', '.zip']) check(await shown('#survey-upload-types', ending), 'the window names ' + ending + ' files up front');
  check(await $('survey-upload-open').isDisabled(), 'nothing can be opened before a file is chosen');
  await noOverflow('import window');
  await shot('1-import-window');
  let sent = 0;
  page.on('request', (r) => { if (r.url().includes(LOAD)) sent++; });
  for (const [name, bytes, words] of [
    ['trees.xlsx', Buffer.from('x'), /type of file is not supported/], ['scan.laz', files.LAS_BYTES, /raw LiDAR point cloud/],
    ['nothing.csv', Buffer.alloc(0), /file is empty/], ['huge.csv', Buffer.alloc(16 * 1024 * 1024 + 1, 65), /too large/]]) {
    await give(name, bytes);
    check(words.test(await problem()), 'the page refuses ' + name + ' in plain words', await problem());
  }
  check(sent === 0, 'files refused by the page are never sent', sent);

  // ---- refusals from the server, and no answer at all
  for (const [name, bytes, words] of [['drone.geojson', files.GEOJSON_NO_UNITS, /does not say its positions are in metres/],
    ['living.csv', files.manyTreesCsv(3001, 3001), /3,000 living trees[\s\S]*Export a smaller part/],
    ['records.csv', files.manyTreesCsv(20001), /20,000 tree records[\s\S]*Export fewer records/],
    ['large.zip', files.sizeLimitArchive(true), /64 MiB after unzipping[\s\S]*Export a smaller archive/],
    ['broken.csv', Buffer.from('tree_id,x_m,z_m\nA,1\n'), /row does not match/]]) {
    const reply = answered();
    await give(name, bytes);
    check((await reply).status() === 409, 'EXPECTED refusal: the server answers 409 for ' + name);
    expected.http++;
    const text = await problem();
    check(words.test(text) && await shown('#survey-upload-problem strong') && await shown('#survey-upload-problem p:first-of-type')
      && await $('survey-upload-open').isDisabled() && await shown('#survey-upload-open'), name + ' is explained in plain words and cannot open', text);
    if (SHOTS && name === 'large.zip') await $('survey-upload-dialog').screenshot({ path: join(SHOTS, `16-limit-${width}x${height}.png`) });
    check(!/[a-z][A-Z][a-z]+[A-Z]|Exception|409/.test(text), name + ' shows no code', text);
  }
  await shot('2-refused-file');
  await noOverflow('refused file');
  await page.route('**' + LOAD + '*', (route) => route.abort());
  await give('trees.csv', files.TREE_LIST_CSV);
  check(/did not answer/.test(await problem()), 'a lost connection is explained', await problem());
  expected.drops++;
  await page.unroute('**' + LOAD + '*');
  check((await serverSays()).inspection.active === false, 'no refused file opened anything');

  // ---- two overlapping uploads: the slow first answer must not appear under the second name
  let release, delivered;
  const answeredLate = new Promise((resolve) => { delivered = resolve; });
  const held = new Promise((resolve) => { release = resolve; });
  await page.route('**' + LOAD + '*first.csv*', async (route) => { const response = await route.fetch(); await held; await route.fulfill({ response }).catch(() => {}); delivered(); });
  await give('first.csv', Buffer.from('tree_id,x_m,z_m\nONLY-FIRST,1,1\n'));
  await give('second.zip', files.TWO_PLOT_ZIP);
  await plots().first().waitFor();
  release();
  await answeredLate; // the page has had the slow answer, or had already given it up
  await page.waitForTimeout(300);
  check((await $('survey-upload-file-summary').innerText()).startsWith('second.zip') && await plots().count() === 2,
    'the newest file wins when two overlap', await $('survey-upload-file-summary').innerText());
  check(!(await $('survey-upload-problem').isVisible()), 'the replaced upload leaves no error message behind');
  await page.unroute('**' + LOAD + '*first.csv*');

  // ---- the plot list
  const list = await $('survey-upload-plots').innerText();
  for (const text of ['IPlus_Alderwood', 'IPlus_Birchfield', '3 trees (2 living, 1 dead)', '2 trees (2 living)', 'Alnus glutinosa 2', 'Not recorded (the file has no plot boundary)']) {
    check(list.includes(text), 'the plot list shows “' + text + '”', list);
  }
  check(await page.locator('#survey-upload-plots .survey-badge.locked').count() === 2, 'each plot is marked read-only');
  check(await page.locator('#survey-upload-plots .survey-badge.estimated').count() === 0, 'no estimate mark where the engine flags none');
  check(await $('survey-upload-open').isDisabled(), 'a plot must be chosen first');
  await noOverflow('plot list');
  await shot('3-plot-list');
  await plots().nth(1).click();
  await open();
  check((await $('inspection-banner-plot').innerText()).includes('IPlus_Birchfield — second.zip'), 'the banner names the plot and its file');
  check(await page.locator('#inspection-map .insp-tree').count() === 2, 'the chosen plot’s two trees are drawn');
  const credit = await $('inspection-source').innerText();
  check(await sourceShown('second.zip') && await sourceShown('Publisher') && await sourceShown('INRAE') && await sourceShown('Licence')
    && await sourceShown('Citation') && await sourceShown('does not read them from your file'), 'archive credit explains its source and limits', credit);
  check(!(await $('start-menu').isVisible()), 'the Starting Menu steps aside');
  await openImport('survey-upload-switch');
  check((await $('survey-upload-plots').innerText()).includes('IPlus_Birchfield (on screen now)'), 'the open plot is marked in the list');
  await plots().nth(0).click();
  await open();
  check(await page.locator('#inspection-map .insp-tree').count() === 3 && (await serverSays()).upload.plot.label === 'IPlus_Alderwood', 'another plot of the same file opens');

  // ---- a refused second file leaves the survey as it was
  const before = JSON.stringify(await serverSays());
  await openImport('survey-upload-another');
  let reply = answered();
  await give('degrees.geojson', files.GEOJSON_DEGREES);
  check((await reply).status() === 409, 'EXPECTED refusal: degrees');
  expected.http++;
  check(/still open/.test(await problem()), 'the player is told the open survey stays');
  await page.keyboard.press('Escape');
  await closed();
  check(JSON.stringify(await serverSays()) === before && await page.locator('#inspection-map .insp-tree').count() === 3, 'a refused second file changes nothing');

  // ---- looking around a drone file with estimated values
  await openImport('survey-upload-another');
  await give('drone.geojson', files.DRONE_GEOJSON);
  await plots().first().waitFor();
  const drone = await $('survey-upload-plots').innerText();
  check(/Some values are estimated/.test(drone) && /Detected from the air/.test(drone), 'the drone file is marked as estimated and seen from the air', drone);
  check(drone.includes('Stem diameter (DBH) (1 tree)') && drone.includes('Crown radius (1 tree)') && drone.includes('0.25 ha (2,500 m²)'), 'which values are estimated, and the plot size', drone);
  await shot('4-drone-file');
  await open();
  check(await page.locator('.insp-boundary').count() === 1, 'the plot boundary from the file is drawn');
  check(await shown('#inspection-banner-plot .survey-badge.estimated', 'Some values are estimated'), 'the banner keeps the estimate mark');
  await checkDroneDisplay(display);
  if (SHOTS) {
    // Show all three kinds of measurement below the sticky table heading, keeping the map in view.
    await page.locator('#inspection-tree [data-insp-field="dbhCm"]').evaluate(row => {
      const side = row.closest('.inspection-side');
      side.scrollTop += row.getBoundingClientRect().top - side.getBoundingClientRect().top - row.closest('table').tHead.offsetHeight - 4;
    });
    await shot('15-drone-missing');
  }
  const start = await viewBox();
  await $('inspection-zoom-in').click();
  check((await viewBox())[2] < start[2] * 0.8, 'the + button zooms in');
  const [cx, cy] = await mapCentre();
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -240);
  await page.waitForFunction((w) => Number(document.getElementById('inspection-map').getAttribute('viewBox').split(' ')[2]) < w, start[2] / 1.6).catch(() => {});
  const zoomed = await viewBox();
  check(zoomed[2] < start[2] / 1.6, 'the wheel zooms in', { start, zoomed });
  await page.mouse.down();
  await page.mouse.move(cx + 90, cy + 40, { steps: 5 });
  await page.mouse.up();
  const panned = await viewBox();
  check(panned[0] < zoomed[0] && panned[1] < zoomed[1] && panned[2] === zoomed[2], 'dragging moves the map', { zoomed, panned });
  await $('inspection-map').focus();
  await page.keyboard.press('ArrowRight');
  check((await viewBox())[0] > panned[0], 'the arrow keys move the map');
  await page.keyboard.press('0');
  check(JSON.stringify(await viewBox()) === JSON.stringify(start), '0 shows the whole plot again');
  await page.keyboard.press('+');
  check((await viewBox())[2] < start[2], 'the + key zooms in');
  await $('inspection-zoom-all').click();
  check(await lens('status').isDisabled(), 'a lens is off when the file never recorded that value');
  const classOf = (id) => page.locator(`[data-insp-tree="${id}"]`).getAttribute('class');
  await lens('height').click();
  check(await classOf('L2') !== null && /lens-b3/.test(await classOf('L2')) && /lens-b4/.test(await classOf('L3')), 'the height lens colours trees by recorded height', [await classOf('L2'), await classOf('L3')]);
  await lens('dbh').click();
  check(/lens-b2.*estimated/.test(await classOf('L2')) && /lens-none/.test(await classOf('L1')), 'the stem size lens marks estimates and leaves missing values grey', [await classOf('L2'), await classOf('L1')]);
  check((await $('inspection-legend').innerText()).includes('estimated, not measured'), 'the key explains the dashed outline');
  await page.locator('[data-insp-tree="L2"]').click();
  const tree = await $('inspection-tree').innerText();
  check(/L2/.test(tree) && /25 cm\s*ESTIMATED/i.test(tree) && /Not recorded/.test(tree), 'a chosen tree shows its values and what was estimated', tree);
  check(await page.locator('[data-insp-tree="L2"]').getAttribute('aria-pressed') === 'true', 'the chosen tree is marked on the map');
  await noOverflow('survey screen');
  await shot('5-survey-screen');

  const reasons = await $('inspection-banner').innerText();
  check(!/: ,|: \.|, ,/.test(reasons), 'trees with no species name leave no gap in the reasons', reasons);

  // ---- read-only while a survey is on screen
  const advance = await page.evaluate(async () => { const r = await fetch('api/multi/year/advance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); return [r.status, (await r.json()).refusal.code]; });
  expected.http++;
  check(advance[0] === 409 && advance[1] === 'WoodlandInspectionReadOnly', 'EXPECTED refusal: time cannot advance while looking', advance);

  // ---- a complete file, which the engine itself could simulate
  await openImport('survey-upload-another');
  await give('complete.geojson', files.COMPLETE_CSV_AS_GEOJSON);
  await plots().first().waitFor();
  await open();
  const complete = await $('inspection-banner').innerText();
  check(/not part of this read-only inspection/.test(complete) && await page.locator('.inspection-blocker').count() === 0, 'a complete file still says time cannot advance here', complete);
  await shot('8-complete-file');

  // ---- untrusted text
  await openImport('survey-upload-another');
  await give('<img src=x onerror=window.__pwned=1>.csv', files.HOSTILE_CSV);
  await plots().first().waitFor();
  await open();
  check((await $('inspection-view').innerText()).includes('<script>window.__pwned=1</script>'), 'odd text in a file is shown as text');
  check(await page.evaluate(() => window.__pwned === undefined && !document.querySelector('#inspection-view img, #inspection-view script, #inspection-banner img')), 'nothing in a file name or file runs as HTML');

  // ---- leaving, and reloading during a survey
  await $('inspection-exit').click();
  await $('start-menu').waitFor();
  check(!(await $('inspection-view').isVisible()) && (await serverSays()).inspection.active === false, 'leaving returns to the Starting Menu');
  await openImport('start-survey-upload');
  await give('my survey.csv', files.TREE_LIST_CSV);
  await plots().first().waitFor();
  await open();
  await page.locator('[data-insp-tree="S3"]').click();
  check(await missing('heightM') && await missing('crownRadiusM'),
    'a CSV tree with no height or crown radius keeps both missing');
  await reloadPage();
  await $('inspection-view').waitFor();
  check((await $('inspection-banner-plot').innerText()).includes('my survey.csv') && await $('survey-upload-another').isVisible() && !(await $('survey-upload-switch').isVisible()),
    'a reload brings the same survey back');
  check((await $('inspection-map-note').innerText()).includes('measured from X 2, Y 3 in your file'), 'the map says where its zero is in the file', await $('inspection-map-note').innerText());
  check((await $('inspection-unplotted').innerText()).includes('5 of 6'), 'a tree with no position is reported, not drawn');
  await leave();
  await arrivesAt('menu', 'leaving after a reload returns to the Starting Menu, not to a woodland nobody chose');
  check(await woodland() === woodlandBefore && await saves() === savesBefore, 'the player’s woodland and saves are byte for byte the same');

  // ---- built-in plots use the same map tools
  await page.evaluate(async () => {
    await fetch('api/multi/woodland/inspection/load', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"plotId":"IPlus_Donadea_MHF_2"}' });
  });
  await reloadPage();
  await $('inspection-view').waitFor();
  check(await page.locator('#inspection-map .insp-tree').count() === 20 && await $('inspection-map').getAttribute('data-lens') === 'support' && !(await $('survey-upload-actions').isVisible()),
    'a built-in plot still opens as before');
  const builtIn = await viewBox();
  await $('inspection-zoom-in').click();
  await lens('species').click();
  check((await viewBox())[2] < builtIn[2] && /Fagus sylvatica \(12\)/.test(await $('inspection-legend').innerText()), 'built-in plots can be zoomed and coloured by species');
  await noOverflow('built-in plot');
  await shot('6-built-in-plot');

  // ---- from an open woodland: a large file, by keyboard, then back to that same woodland
  await leave();
  await arrivesAt('menu', 'leaving a built-in plot after a reload returns to the Starting Menu');
  await $('start-scenario-two').click();
  await $('start-menu').waitFor({ state: 'hidden' });
  const played = await woodland();
  check(played !== woodlandBefore, 'a woodland is open for the next checks');
  await openFromDetails();
  await page.keyboard.press('Escape');
  await closed();
  const keyboardAt = await eventually(() => page.evaluate(() => document.activeElement.id), (id) => id === 'side-more');
  check(keyboardAt === 'side-more', 'closing the window gives the keyboard back to the More button that led there', keyboardAt);
  await openFromDetails();
  await give('large.csv', files.manyTreesCsv(3000));
  await plots().first().waitFor();
  check((await $('survey-upload-plots').innerText()).includes('3000 trees (2900 living, 100 dead)'), 'a large file is counted', await $('survey-upload-plots').innerText());
  const began = Date.now();
  await open();
  await page.locator('#inspection-map .insp-tree').nth(2999).waitFor({ state: 'attached' });
  await lens('height').click();
  check(await page.locator('#inspection-map .insp-tree[class*="lens-b"]').count() === 3000 && Date.now() - began < 10000, '3,000 trees open and recolour within ten seconds', Date.now() - began);
  await noOverflow('large survey');
  await shot('7-large-file');
  await $('inspection-exit').click();
  await $('inspection-view').waitFor({ state: 'hidden' });
  check(await woodland() === played && !(await $('start-menu').isVisible()), 'leaving returns to the same woodland, byte for byte');
}

// Leaving a survey after a reload, positions that are hard to draw, and letting go of the file.
async function returnSteps({ page, expected, $, shot, noOverflow, give, problem, answered, plots, serverSays, woodland, viewBox, lens, open,
  importFile, openFromDetails, enter, reloadDuringSurvey, leave, arrivesAt, eventually, closed, openImport, mapSettled }) {
  const { TREE_LIST_CSV, TWO_PLOT_ZIP, positionsCsv } = files;
  const lines = () => page.locator('#inspection-map .insp-grid').count();
  const map = async () => { await mapSettled(); return page.evaluate(() => {
    const box = document.getElementById('inspection-map').getBoundingClientRect();
    return { box: [box.x, box.y, box.right, box.bottom], trees: [...document.querySelectorAll('#inspection-map .insp-marker')].map((m) => {
      const b = m.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }) };
  }); };
  const inside = ({ box }, [x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3];
  const wholePlotShown = async () => {
    const all = (now) => now.trees.length === 3 && now.trees.every((tree) => inside(now, tree));
    return all(await eventually(map, all));
  };
  const filesHeld = async () => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    return page.evaluate(() => [window.__fileBytes.filter((ref) => ref.deref()).length, window.__fileBytes.length, document.getElementById('survey-upload-file').files.length]);
  };

  // ---- damaged positions are refused before anything opens, and the menu is still there
  await openImport('start-survey-upload');
  for (const [title, at] of [['a damaged exponent', '1e24'], ['a finite range far too wide to draw', '1e9']]) {
    const reply = answered();
    await give('damaged.csv', positionsCsv('a,1,1', `b,${at},2`));
    check((await reply).status() === 409, 'EXPECTED refusal: ' + title);
    expected.http++;
    const text = await problem();
    check(/too far apart to draw/.test(text) && text.includes(`Tree b, recorded at ${at},2`) && await $('survey-upload-open').isDisabled(), title + ' is refused and the tree is named', text);
  }
  await noOverflow('damaged positions');
  await shot('9-damaged-positions');
  check((await serverSays()).inspection.active === false, 'a damaged file opens nothing');

  // ---- unusual positions that are not damaged give a map the player can use
  for (const [title, rows] of [
    ['large projected coordinates', ['a,32612345.67,5987654.32', 'b,32612360.1,5987670.9', 'c,32612350,5987660']],
    ['every tree at one point', ['a,5,5', 'b,5,5', 'c,5,5']],
    ['trees less than a millimetre apart', ['a,5,5', 'b,5.0004,5', 'c,5,5.0004']]]) {
    if (await $('inspection-view').isVisible()) await openImport('survey-upload-another');
    await importFile('odd.csv', positionsCsv(...rows));
    check(await wholePlotShown() && await lines() > 2 && await lines() < 60, title + ': all three trees and a normal grid are drawn', [await map(), await lines()]);
    await $('inspection-map').focus();
    for (let i = 0; i < 12; i++) await page.keyboard.press('+');
    check((await viewBox()).every(Number.isFinite) && (await viewBox())[2] > 0 && await $('inspection-zoom-in').isDisabled() && await lines() > 0 && await lines() < 60, title + ': it can be zoomed right in', [await viewBox(), await lines()]);
  }

  // ---- 700 km across: drawn, explained, and the neighbours can be told apart by zooming in
  await openImport('survey-upload-another');
  await importFile('wide.csv', positionsCsv('a,0,0', 'c,6,8', 'b,700000,2'));
  check(await wholePlotShown() && await lines() > 2 && await lines() < 60, '700 km across: every tree is drawn with a normal grid', [await map(), await lines()]);
  check(/very wide area/.test(await $('inspection-unplotted').innerText()), '700 km across: the player is told to zoom in', await $('inspection-unplotted').innerText());
  await shot('10-wide-survey');
  await $('inspection-map').focus();
  await page.keyboard.press('+');
  await page.locator('[data-insp-select="c"]').click();
  await $('inspection-map').focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press('+');
  const near = await map(); // trees are drawn in ID order: a, b, c
  check(Math.hypot(near.trees[0][0] - near.trees[2][0], near.trees[0][1] - near.trees[2][1]) > 40 && inside(near, near.trees[2]),
    '700 km across: zooming in separates two trees 10 m apart', near);
  await noOverflow('wide survey zoomed in');

  // ---- a survey the server already holds is guarded too when the page is reloaded
  for (const [title, far] of [['a damaged exponent', 1e24], ['a finite range far too wide', 5e7], ['a position that is not a number', 'NaN']]) {
    await page.route('**/inspection/current', async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      if (body.current) body.current.view.observedYear0.trees[1].positionLocalM.value.xM = far;
      await route.fulfill({ response, json: body });
    });
    // The introduction over the page does not matter for reading it, and is closed once below.
    await page.reload();
    await $('inspection-view').waitFor();
    const note = await $('inspection-map-note').innerText();
    check(/cannot draw this map/.test(note) && /Nothing was removed/.test(note) && await lines() === 0, title + ' already open: a reload explains why there is no map', note);
    check(await page.locator('#inspection-tree-list [data-insp-select]').count() === 3 && /Not drawn/.test(await $('inspection-tree-list').innerText())
      && await $('inspection-zoom-in').isDisabled() && await lens('species').count() === 0, title + ' already open: every tree is still listed and the map buttons are off');
    await page.unroute('**/inspection/current');
  }
  await enter();
  await shot('11-map-not-drawn');
  await noOverflow('map not drawn');
  await leave();
  await arrivesAt('menu', 'the way out still works from there, back to the Starting Menu');

  // ---- where leaving goes after a reload, when no woodland was chosen
  const startUp = await woodland();
  await openImport('start-survey-upload');
  await importFile('first.csv', TREE_LIST_CSV);
  await reloadDuringSurvey();
  await openImport('survey-upload-another');
  await page.keyboard.press('Escape');
  await closed();
  await openImport('survey-upload-another');
  await importFile('second.zip.csv', positionsCsv('n,1,1', 'm,4,5'));
  // If the page asked for the woodland first, a slow answer must not show the start-up woodland meanwhile.
  let letThrough;
  const waiting = new Promise((resolve) => { letThrough = resolve; });
  await page.route(/\/api\/multi\/(view|stand|woodland\/options)/, async (route) => { await waiting; await route.continue().catch(() => {}); });
  await leave();
  await arrivesAt('menu', 'after a reload, a cancelled import and a second file, leaving returns to the Starting Menu at once');
  await shot('12-menu-after-reload');
  letThrough();
  await page.waitForLoadState('networkidle');
  await arrivesAt('menu', 'and the player stays there when the woodland has been read');
  await page.unroute(/\/api\/multi\/(view|stand|woodland\/options)/);
  check(await page.evaluate(() => document.activeElement.id) === 'start-guided', 'the keyboard is on the menu’s first button', await page.evaluate(() => document.activeElement.id));

  // ---- the file is let go when its survey closes
  await openImport('start-survey-upload');
  await give('two.zip', TWO_PLOT_ZIP);
  await plots().nth(1).click();
  await open();
  // The browser may need more than one clean-up before it lets go of bytes nobody uses.
  const during = await eventually(filesHeld, ([held]) => held === 1);
  check(during[0] === 1 && during[2] === 0, 'while a survey is open the page holds its file once, for choosing another plot', during);
  await leave();
  await arrivesAt('menu', 'leaving without a reload returns to the Starting Menu');
  const after = await eventually(filesHeld, ([held]) => held === 0);
  check(after[0] === 0 && after[1] > 0 && after[2] === 0, 'after leaving the page holds no file', after);

  // ---- a woodland the server cannot show was chosen: the controls lesson uses the start-up woodland at Year 0
  await $('start-controls').click();
  await arrivesAt('woodland', 'the controls lesson opens the start-up woodland');
  await openFromDetails();
  await importFile('during lesson.csv', TREE_LIST_CSV);
  await reloadDuringSurvey();
  await leave();
  await arrivesAt('woodland', 'after a reload, leaving returns to that chosen woodland');
  check(await woodland() === startUp, 'and it is byte for byte the same');

  // ---- a note that is not about this woodland is ignored
  await openFromDetails();
  await importFile('note.csv', TREE_LIST_CSV);
  await page.evaluate(() => {
    if (sessionStorage.length === 0) throw new Error('no note to replace');
    sessionStorage.setItem('ccf.multi.surveyOverWoodland', 'a-session-from-an-earlier-server');
  });
  await reloadDuringSurvey();
  await leave();
  await arrivesAt('menu', 'a note left by an earlier server session is not trusted');

  // ---- a real game in progress
  await $('start-scenario-two').click();
  await $('start-menu').waitFor({ state: 'hidden' });
  const game = await woodland();
  check(game !== startUp, 'Scenario 2 is open');
  await openFromDetails();
  await importFile('during game.csv', TREE_LIST_CSV);
  await page.evaluate(() => sessionStorage.clear()); // as in a second tab, which has no note
  await reloadDuringSurvey();
  await openImport('survey-upload-another');
  await importFile('second during game.csv', positionsCsv('n,1,1', 'm,4,5'));
  await leave();
  await arrivesAt('woodland', 'with a game in progress, leaving after a reload returns to the game');
  check(await woodland() === game, 'and the game is byte for byte the same');
  await shot('13-game-after-reload');
}

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const largest = [Math.max(...SIZES.map(([w]) => w)), Math.max(...SIZES.map(([, h]) => h))];
const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true, args: chromiumLaunchArgs(...largest) });
try {
  await Promise.all(SIZES.map(([width, height]) => lane.run(width + 'x' + height, async () => {
    for (const part of PARTS) {
      const steps = { import: importSteps, return: returnSteps, handover: handoverSteps, paint: paintSteps }[part];
      try { await withFreshServer(({ baseUrl }) => run(browser, steps, width, height, baseUrl), { label: 'survey-e2e' }); } catch (error) {
        check(false, 'the ' + part + ' part finished', String(error && error.message || error).replace(/\/s\/[0-9a-f]{64}/g, '/s/<cap>').slice(0, 480));
      }
    }
  })));
} finally {
  await browser.close();
}
console.log(`\nSURVEY-UPLOAD-E2E ${failures.length === 0 ? 'PASS' : 'FAIL'}: ${passes} passed, ${failures.length} failed${MUTATE ? ' (mutation ' + MUTATE + ')' : ''}`);
for (const failure of failures) console.log('  ' + failure);
process.exit(failures.length === 0 ? 0 : 1);
