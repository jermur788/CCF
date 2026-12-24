// Import Local Survey / Drone-LiDAR Woodland in a real browser: a fresh sitkap1-ui server and headless Chromium per screen
// size, real clicks, wheel, drags and key presses. Checks are soft: every failure is listed and the run exits 1 at the end.
//
// Run from the lab after a Release build of the UI:
//   DOTNET=<dotnet> CHROMIUM=/usr/bin/chromium-browser CCF_ANGLE=gl PLAYWRIGHT_MODULE=<playwright>/index.js \
//     timeout 180s node tests/local-survey-upload/e2e.mjs [--shots <dir>] [--sizes 1920x1080,1280x720]
//
// Mutation self-test: SURVEY_MUTATE=<name> breaks one thing in the served page, from this driver only; the run must then fail.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import * as files from './fixtures.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const SHOTS = opt('shots', '');
const SIZES = opt('sizes', '1920x1080,1280x720').split(',').map((s) => s.split('x').map(Number));
const LOAD = '/api/multi/woodland/inspection/load';

// [served module, exact text, replacement, …more text and replacements]: each undoes one promise this feature makes.
const MUTATIONS = {
  'stale-reply': ['dialogs/survey-upload.js', "if (mine !== request) return; // the player has already chosen another file or closed the window", '',
    'if (checking) checking.abort();', ''],
  'no-zoom': ['dialogs/survey-map.js', 'map.zoom = clamp(map.zoom * factor, 1, MAX_ZOOM);', ''],
  'no-pan': ['dialogs/survey-map.js', 'panBy(-dx, -dy);', ''],
  'lens-stuck': ['dialogs/survey-map.js', 'map.lens = button.dataset.surveyLens;', ''],
  'no-estimate-badge': ['dialogs/woodland-inspection.js', 'plot.estimates.length > 0 ? badge(', 'false ? badge('],
  'refusal-hidden': ['dialogs/survey-upload.js', 'box.hidden = !problem;', 'box.hidden = true;'],
  'html-names': ['dom.js', 'node.append(child instanceof Node ? child : String(child));',
    "if (child instanceof Node) node.append(child); else node.insertAdjacentHTML('beforeend', String(child));"],
};
const MUTATE = process.env.SURVEY_MUTATE || '';
if (MUTATE && !MUTATIONS[MUTATE]) throw new Error('unknown SURVEY_MUTATE ' + MUTATE);

let passes = 0;
const failures = [];
let size = '';
function check(ok, title, detail) {
  if (ok) { passes++; console.log(`PASS [${size}] ${title}`); return; }
  failures.push(`[${size}] ${title}`);
  console.log(`FAIL [${size}] ${title}${detail === undefined ? '' : ' — ' + JSON.stringify(detail).slice(0, 500)}`);
}

async function run(width, height, baseUrl) {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true, args: chromiumLaunchArgs(width, height) });
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(15000);
    const consoleErrors = [], pageErrors = [], httpErrors = [];
    let expectedHttp = 0; // refusals this test causes on purpose; each is also asserted where it happens
    let expectedDrops = 0;
    page.on('pageerror', (error) => pageErrors.push(String(error)));
    page.on('response', (r) => { if (r.status() >= 400) httpErrors.push(r.status() + ' ' + new URL(r.url()).pathname.split('/').slice(3).join('/')); });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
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

    const $ = (id) => page.locator('#' + id);
    const shot = async (name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${size}.png`) }); };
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
    const open = async () => { await $('survey-upload-open').click(); await $('survey-upload-dialog').waitFor({ state: 'hidden' }); };
    const viewBox = async () => (await $('inspection-map').getAttribute('viewBox')).split(' ').map(Number);
    const mapCentre = async () => { const b = await $('inspection-map').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const enter = async () => {
      await page.waitForFunction(() => { const v = document.getElementById('opening-veil'); return !v || v.hidden || v.getAttribute('aria-busy') !== 'true'; });
      await dismissIntroOpening(await page.context().newCDPSession(page));
    };

    await page.goto(baseUrl + 'multi');
    await enter();
    const woodlandBefore = await woodland();
    const savesBefore = await saves();

    // ---- the window and the checks made before anything is sent
    await noOverflow('Starting Menu');
    const menu = await page.locator('.start-menu-panel').boundingBox();
    check(menu.y >= 0 && menu.y + menu.height <= height, 'the Starting Menu still fits the screen', menu);
    await shot('0-starting-menu');
    await $('start-survey-upload').click();
    await $('survey-upload-dialog').waitFor();
    check(/up to 16 MB/.test(await $('survey-upload-dialog').innerText()), 'the window states the size limit up front');
    for (const ending of ['.csv', '.tsv', '.geojson', '.zip']) check((await $('survey-upload-types').innerText()).includes(ending), 'the window names ' + ending + ' files up front');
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
      ['broken.csv', Buffer.from('tree_id,x_m,z_m\nA,1\n'), /row does not match/]]) {
      const reply = answered();
      await give(name, bytes);
      check((await reply).status() === 409, 'EXPECTED refusal: the server answers 409 for ' + name);
      expectedHttp++;
      const text = await problem();
      check(words.test(text), name + ' is explained in plain words', text);
      check(!/[a-z][A-Z][a-z]+[A-Z]|Exception|409/.test(text), name + ' shows no code', text);
    }
    await shot('2-refused-file');
    await noOverflow('refused file');
    await page.route('**' + LOAD + '*', (route) => route.abort());
    await give('trees.csv', files.TREE_LIST_CSV);
    check(/did not answer/.test(await problem()), 'a lost connection is explained', await problem());
    expectedDrops++;
    await page.unroute('**' + LOAD + '*');
    check((await serverSays()).inspection.active === false, 'no refused file opened anything');

    // ---- two overlapping uploads: the slow first answer must not appear under the second name
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    await page.route('**' + LOAD + '*first.csv*', async (route) => { const response = await route.fetch(); await held; await route.fulfill({ response }).catch(() => {}); });
    await give('first.csv', Buffer.from('tree_id,x_m,z_m\nONLY-FIRST,1,1\n'));
    await give('second.zip', files.TWO_PLOT_ZIP);
    await plots().first().waitFor();
    release();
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
    check(!(await $('start-menu').isVisible()), 'the Starting Menu steps aside');
    await $('survey-upload-switch').click();
    check((await $('survey-upload-plots').innerText()).includes('IPlus_Birchfield (on screen now)'), 'the open plot is marked in the list');
    await plots().nth(0).click();
    await open();
    check(await page.locator('#inspection-map .insp-tree').count() === 3 && (await serverSays()).upload.plot.label === 'IPlus_Alderwood', 'another plot of the same file opens');

    // ---- a refused second file leaves the survey as it was
    const before = JSON.stringify(await serverSays());
    await $('survey-upload-another').click();
    let reply = answered();
    await give('degrees.geojson', files.GEOJSON_DEGREES);
    check((await reply).status() === 409, 'EXPECTED refusal: degrees');
    expectedHttp++;
    check(/still open/.test(await problem()), 'the player is told the open survey stays');
    await page.keyboard.press('Escape');
    check(JSON.stringify(await serverSays()) === before && await page.locator('#inspection-map .insp-tree').count() === 3, 'a refused second file changes nothing');

    // ---- looking around a drone file with estimated values
    await $('survey-upload-another').click();
    await give('drone.geojson', files.DRONE_GEOJSON);
    await plots().first().waitFor();
    const drone = await $('survey-upload-plots').innerText();
    check(/Some values are estimated/.test(drone) && /Detected from the air/.test(drone), 'the drone file is marked as estimated and seen from the air', drone);
    check(drone.includes('Stem diameter (DBH) (1 tree)') && drone.includes('Crown radius (1 tree)') && drone.includes('0.25 ha (2,500 m²)'), 'which values are estimated, and the plot size', drone);
    await shot('4-drone-file');
    await open();
    check(await page.locator('.insp-boundary').count() === 1, 'the plot boundary from the file is drawn');
    check(await page.locator('#inspection-banner-plot .survey-badge.estimated').count() === 1, 'the banner keeps the estimate mark');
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
    const lens = (id) => page.locator(`[data-survey-lens="${id}"]`);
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
    expectedHttp++;
    check(advance[0] === 409 && advance[1] === 'WoodlandInspectionReadOnly', 'EXPECTED refusal: time cannot advance while looking', advance);

    // ---- a complete file, which the engine itself could simulate
    await $('survey-upload-another').click();
    await give('complete.geojson', files.COMPLETE_CSV_AS_GEOJSON);
    await plots().first().waitFor();
    await open();
    const complete = await $('inspection-banner').innerText();
    check(/not part of this read-only inspection/.test(complete) && await page.locator('.inspection-blocker').count() === 0, 'a complete file still says time cannot advance here', complete);
    await shot('8-complete-file');

    // ---- untrusted text
    await $('survey-upload-another').click();
    await give('<img src=x onerror=window.__pwned=1>.csv', files.HOSTILE_CSV);
    await plots().first().waitFor();
    await open();
    check((await $('inspection-view').innerText()).includes('<script>window.__pwned=1</script>'), 'odd text in a file is shown as text');
    check(await page.evaluate(() => window.__pwned === undefined && !document.querySelector('#inspection-view img, #inspection-view script, #inspection-banner img')), 'nothing in a file name or file runs as HTML');

    // ---- leaving, and reloading during a survey
    await $('inspection-exit').click();
    await $('start-menu').waitFor();
    check(!(await $('inspection-view').isVisible()) && (await serverSays()).inspection.active === false, 'leaving returns to the Starting Menu');
    await $('start-survey-upload').click();
    await give('my survey.csv', files.TREE_LIST_CSV);
    await plots().first().waitFor();
    await open();
    await page.reload();
    await enter();
    await $('inspection-view').waitFor();
    check((await $('inspection-banner-plot').innerText()).includes('my survey.csv') && await $('survey-upload-another').isVisible() && !(await $('survey-upload-switch').isVisible()),
      'a reload brings the same survey back');
    check((await $('inspection-map-note').innerText()).includes('measured from X 2, Y 3 in your file'), 'the map says where its zero is in the file', await $('inspection-map-note').innerText());
    check((await $('inspection-unplotted').innerText()).includes('5 of 6'), 'a tree with no position is reported, not drawn');
    await $('inspection-exit').click();
    await $('inspection-view').waitFor({ state: 'hidden' });
    check(await woodland() === woodlandBefore && await saves() === savesBefore, 'the player’s woodland and saves are byte for byte the same');

    // ---- built-in plots use the same map tools
    await page.evaluate(async () => {
      await fetch('api/multi/woodland/inspection/load', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"plotId":"IPlus_Donadea_MHF_2"}' });
    });
    await page.reload();
    await enter();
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
    await $('inspection-exit').click();
    await $('inspection-view').waitFor({ state: 'hidden' });
    if (!(await $('start-menu').isVisible())) { await page.reload(); await enter(); }
    await $('start-scenario-two').click();
    await $('start-menu').waitFor({ state: 'hidden' });
    const played = await woodland();
    check(played !== woodlandBefore, 'a woodland is open for the next checks');
    const openFromDetails = async () => {
      await $('side-more').click();
      await $('details-open').click();
      await $('survey-upload-menu').focus();
      await page.keyboard.press('Enter');
      await $('survey-upload-dialog').waitFor();
    };
    await openFromDetails();
    await page.keyboard.press('Escape');
    await $('survey-upload-dialog').waitFor({ state: 'hidden' });
    check(await page.evaluate(() => document.activeElement.id) === 'side-more', 'closing the window gives the keyboard back to the More button that led there',
      await page.evaluate(() => document.activeElement.id));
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

    check(pageErrors.length === 0, 'no page errors', pageErrors);
    check(httpErrors.length === expectedHttp && httpErrors.every((e) => e.startsWith('409 ')), 'no unexpected HTTP errors', { httpErrors, expectedHttp });
    const refusedLines = consoleErrors.filter((t) => /status of 409/.test(t)).length;
    const droppedLines = consoleErrors.filter((t) => /ERR_FAILED/.test(t)).length;
    check(refusedLines === expectedHttp && droppedLines === expectedDrops && consoleErrors.length === expectedHttp + expectedDrops,
      'no console errors beyond the refusals asserted above', consoleErrors);
  } finally {
    await browser.close();
  }
}

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
for (const [width, height] of SIZES) {
  size = width + 'x' + height;
  try { await withFreshServer(({ baseUrl }) => run(width, height, baseUrl), { label: 'survey-e2e' }); } catch (error) {
    check(false, 'the run finished', String(error && error.message || error).replace(/\/s\/[0-9a-f]{64}/g, '/s/<cap>').slice(0, 480));
  }
}
console.log(`\nSURVEY-UPLOAD-E2E ${failures.length === 0 ? 'PASS' : 'FAIL'}: ${passes} passed, ${failures.length} failed${MUTATE ? ' (mutation ' + MUTATE + ')' : ''}`);
for (const failure of failures) console.log('  ' + failure);
process.exit(failures.length === 0 ? 0 : 1);
