// Scenario 2 — Working Mixed Forest: the playable screen and Cut New Extraction Rack (2026-12-22).
//
// Real parts: the Release UI server (started by the launcher's Children.StartServerAsync through the test-only LauncherHost
// from tests/s1-save-continuity), the /multi page in headless Chromium, real clicks on the Starting Menu, the Work Plan, the
// History drawer and the lens bar, and the Unity bridge lock route for the walk lock. Simulated: the WebView2 shell (a fresh
// private browser context per opened view). Some refusal set-ups (a pending order, a Crop Tree mark, cheap Keep for Own Use
// jobs that spend the cash) are made through the same HTTP routes the page uses, from outside the page, as a second writer.
//
// Every number the screen shows is compared with the server's own payload (view, economy, options); the page computes none.
// Checks are soft: a failed check is recorded and the run fails at the end, so one failure does not hide the next.
//
// Run from the lab after the Release UI build and the LauncherHost build:
//   dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
//   dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj -c Release
//   PLAYWRIGHT_MODULE=<path to a playwright package> node tests/s2-playable-screen/drive-s2.mjs <output dir> [WIDTHxHEIGHT ...]
// With no size given it runs 1920x1080 and then 1280x720. Linux only. Chromium needs a short TMPDIR for its sockets.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultChromiumExecutable } from '../shared/chromium-boot.mjs';
import { prepareInstall, startHost } from '../s1-save-continuity/drive-save-continuity.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const PROTECTED_PORTS = ['34567', '33767', '43649', '46593'];
const PRESET = 'working-mixed-forest-v1';
const TUTORIAL_KEY = 'ccf.multi.tutorial.v1';
const FIRST_RACK = 34; // leaves Rack 3's 46 m position 12 m away: too close
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const redact = text => String(text).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>');
// Words that must never reach the screen: internal ids, calibration tags, engine reason strings and host details.
const LEAKS = /Extraction rack v1|\bv1\b|Calibration|MA-[ABC]\b|127\.0\.0\.1|localhost|working-mixed|RackSpacingTooClose|RackRequiresEmptyPlan|CropTreeRetained|HabitatTreeRetained|EconomyInsufficientCash|ExtractionRack[A-Z]\w+|\/home\//;

export async function run(output, width = 1280, height = 720) {
  const root = await mkdtemp(join(tmpdir(), 'ccf-s2-'));
  const { install, data } = await prepareInstall(root);
  const host = await startHost(install, data);
  const errors = [];
  const results = { passed: 0, failed: [] };
  function check(ok, label) {
    if (ok) { results.passed++; console.log('ok', results.passed + results.failed.length, label); }
    else { results.failed.push(label); console.log('FAIL', results.passed + results.failed.length, label); }
    return Boolean(ok);
  }
  let browser = null;
  let context = null;
  let page = null;
  let address = null;

  async function startServer(label) {
    const started = await host.request('start');
    assert.ok(started.ok, label + ' server start: ' + started.error);
    assert.ok(!PROTECTED_PORTS.includes(new URL(started.root).port));
    address = started;
    console.log(label, 'server started by Children.StartServerAsync');
  }
  async function stopServer() {
    if (context) { await context.close(); context = null; }
    assert.ok((await host.request('stop')).ok);
    address = null;
  }
  async function openView(label) {
    if (context) await context.close();
    const { script } = await host.request('bootstrap');
    context = await browser.newContext({ viewport: { width, height } });
    await context.exposeBinding('__ccfHostMessage', async ({ frame }, json) => (await host.request('message', { source: frame.url(), json })).kind);
    await context.addInitScript(() => {
      window.chrome = window.chrome || {};
      window.chrome.webview = { postMessage: value => { window.__ccfHostMessage(JSON.stringify(value)); } };
    });
    await context.addInitScript(script);
    page = await context.newPage();
    page.setDefaultTimeout(45000);
    // A refusal the driver provokes on purpose answers 409/423; any other 4xx/5xx (and every 404) is an error.
    page.on('response', r => {
      const s = r.status();
      if (s >= 400 && !(expectRefusal && (s === 409 || s === 423))) errors.push(label + ' HTTP ' + s + ' ' + redact(r.url()));
    });
    page.on('pageerror', e => errors.push(label + ' page ' + e.message));
    page.on('console', m => {
      const text = m.text();
      if (m.type() === 'error' && expectRefusal && /status of (409|423)/.test(text)) return;
      if (m.type() === 'error' || /WebGL.*(INVALID_|CONTEXT_LOST|error)|Content Security Policy/i.test(text)) errors.push(label + ' console ' + text);
    });
    await page.goto(address.page);
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    console.log(label, 'view opened with the launcher bootstrap');
  }
  let expectRefusal = false;
  const drawn = () => page.waitForFunction(() => { const d = window.diag?.(); return d && d.mounted && d.renderCount > 0 && d.counts; }, null, { timeout: 30000 }).catch(() => {});
  const shot = async name => { await drawn(); await sleep(300); return page.screenshot({ path: join(output, width + 'x' + height + '-' + name + '.png') }); };
  const click = selector => page.locator(selector).first().click();
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch && !document.documentElement.classList.contains('busy'));
  const until = (fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);

  // ---- the server's own values (the same routes the page reads) ------------------------------------------------------------
  async function call(path, body, okStatus = 200) {
    const response = await fetch(new URL(path, address.root), body === undefined ? { cache: 'no-store' } : {
      method: 'POST', headers: { Origin: new URL(address.root).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const json = await response.json();
    if (okStatus !== null) assert.equal(response.status, okStatus, path + ' ' + response.status + ' ' + (json.error?.code || json.refusal?.code || ''));
    return { status: response.status, json };
  }
  const payload = async () => (await call('api/multi/view')).json;
  const fenceOf = v => ({ sessionId: v.sessionId, planStateRevision: v.planStateRevision, source: v.source });
  const fence = async () => fenceOf((await payload()).view);
  const economy = async () => (await call('api/multi/economy/view')).json.economy ?? (await payload()).economy;
  const options = async () => (await call('api/multi/extraction-rack/options', { fence: await fence() })).json;
  const candidateOf = (o, centre) => o.sections.flatMap(s => s.candidates).find(c => c.centreXM === centre);
  const bridge = (path, body) => call('api/unity-bridge/' + path, body);
  const preferences = async () => (await host.request('preferences')).values;

  // ---- page helpers ---------------------------------------------------------------------------------------------------------
  async function throughIntroToMenu() {
    await page.locator('#intro-progress, #start-menu:not([hidden])').first().waitFor();
    if (await page.locator('#intro-progress').isVisible().catch(() => false)) {
      for (let n = 0; n <= 3; n++) {
        const current = page.locator('[data-intro-page="' + n + '"]');
        await current.waitFor();
        if (n === 3) await current.locator('[data-intro-begin]').click();
        else await current.locator('[data-intro-next]').click();
      }
    }
    await page.locator('#start-menu').waitFor();
  }
  async function confirmIfAsked() {
    await sleep(300);
    if (await page.locator('#app-confirm-dialog[open]').count()) await click('#app-confirm-do');
  }
  async function openPlan() {
    if (!(await page.locator('#rack-cut').isVisible())) await click('#workplan-open');
    await page.locator('#plan-sheet-body').waitFor();
  }
  async function openChooser() {
    await openPlan();
    if (await page.locator('#rack-cut-toggle[aria-expanded="false"]').count()) await click('#rack-cut-toggle');
    await page.locator('#rack-cut-body:not([hidden])').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('[data-rack-cut-centre]').length > 0 ||
      document.querySelector('[data-rack-cut-plan-note]') || document.querySelector('.rack-cut-section-done'));
    await idle();
  }
  async function choose(centre) {
    const button = page.locator('[data-rack-cut-centre="' + centre + '"]');
    if (await button.getAttribute('aria-pressed') !== 'true') await button.click(); // a second press clears the choice
    await page.locator('[data-rack-cut-selected="' + centre + '"]').waitFor();
  }
  const rackText = () => page.locator('#rack-cut').innerText();
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth &&
    document.body.scrollWidth <= window.innerWidth);
  const overlayRacks = () => page.evaluate(() => window.diag()?.management?.extractionRacks ?? null);
  async function approveAndExecute() {
    await openPlan();
    await page.locator('#approve:enabled').waitFor();
    await click('#approve');
    await confirmIfAsked();
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');
    await confirmIfAsked();
    await page.waitForFunction(() => window.store.state.view.pending.length === 0 && !window.store.state.view.approved);
    await idle();
  }
  async function saveSlot(slot) {
    await click('#menu-open');
    await page.locator('#start-menu').waitFor();
    await click('#saves-open');
    await page.locator('#saves-dialog').waitFor();
    await page.locator('#save-slot').fill(slot);
    await click('#save-do');
    await page.locator('#saves-status.ok').filter({ hasText: 'Saved "' + slot + '"' }).waitFor();
    await click('#saves-close');
    await click('#start-resume');
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
  }
  async function loadSlot(slot) {
    await click('#saves-open');
    await page.locator('#saves-dialog').waitFor();
    await click('[data-load="' + slot + '"]');
    await click('#load-do');
    await confirmIfAsked();
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    await page.waitForFunction(p => window.store.state.recipe?.presetId === p && !window.store.state.busy, PRESET);
    await idle();
    // The Starting Menu closes by itself after a Load; if it is still up, go back to the woodland.
    await sleep(500);
    if (await page.locator('#start-resume').isVisible()) await click('#start-resume');
  }
  const tutorialShown = () => page.locator('[data-tutorial-step-id]').count();
  // Money strip: the status pill's cash, hours and retained timber against the server's economy readout.
  async function moneyStrip() {
    return page.evaluate(() => {
      const text = id => document.getElementById(id)?.textContent?.trim() ?? null;
      const shown = id => { const n = document.getElementById(id); return Boolean(n && !n.hidden && n.getClientRects().length); };
      const pill = document.querySelector('.ov-status');
      const a = pill.getBoundingClientRect();
      // Every other top-row control: Walk This Rack, the panel buttons and Advance Year.
      const others = [...document.querySelectorAll('#walk-rack, .ov-panels, .advance-pill')].filter(n => n.getClientRects().length)
        .map(n => n.getBoundingClientRect());
      const hit = b => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      return {
        cash: shown('status-cash') ? text('status-cash-value') : null,
        hours: shown('status-hours') ? text('status-hours-value') : null,
        retained: shown('status-retained') ? text('status-retained-value') : null,
        clipped: pill.scrollWidth > pill.clientWidth + 1,
        overlaps: others.length < 2 || others.some(hit),
        items: [...pill.children].filter(n => n.getClientRects().length).every(n => n.getBoundingClientRect().right <= a.right + 1),
        fitsWindow: a.right <= window.innerWidth,
      };
    });
  }

  try {
    browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
    await startServer('A');
    await openView('A1');
    await throughIntroToMenu();

    // ---- 1. Starting Menu: Scenario 2 beside Scenario 1, Woodland Builder and Load Save --------------------------------------
    {
      const menu = await page.evaluate(() => Object.fromEntries(['start-guided', 'start-scenario-two', 'woodland-open', 'saves-open']
        .map(id => [id, Boolean(document.getElementById(id)?.getClientRects().length)])));
      check(Object.values(menu).every(Boolean), 'Starting Menu offers Scenario 1, Scenario 2, Woodland Builder and Load Save');
      check(await noHorizontalScroll(), 'Starting Menu: no horizontal scroll');
      await shot('01-menu');
    }
    const tutorialBefore = (await preferences())[TUTORIAL_KEY] ?? null;
    await click('#start-scenario-two');
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
    await page.waitForFunction(p => window.store.state.recipe?.presetId === p && !window.store.state.busy, PRESET);
    await idle();
    await sleep(1500);
    {
      const p = await payload();
      const briefing = await page.locator('#walk-dialog[open], #intro-screen[open], .briefing[open], [data-briefing]:not([hidden])').count();
      check(p.recipe?.presetId === PRESET && p.view.areas.length === 3 && p.economyEnabled === true,
        'Scenario 2 launches the engine preset: three racks with Money on');
      check(await tutorialShown() === 0 && briefing === 0, 'Scenario 2 starts with no Scenario 1 briefing or tutorial card');
      check(((await preferences())[TUTORIAL_KEY] ?? null) === tutorialBefore, 'Scenario 2 leaves the Scenario 1 tutorial progress untouched');
      const species = new Set(Object.values(p.ecology?.speciesByTreeId ?? {}));
      check(p.recipe.speciesMix === 'WorkingMixedForest' && species.size >= 3, 'the 3-rack stand is mixed (' + [...species].join(', ') + ')');
      const lenses = await page.evaluate(() => ['harvesting', 'habitat'].every(id =>
        document.querySelector('[data-lens-btn="' + id + '"]')?.getClientRects().length > 0));
      check(lenses, 'Scenario 2 shows the Harvesting and Habitat lenses');
      const name = await page.locator('#status-woodland-name').innerText();
      check(!LEAKS.test(name) && /Scenario 2|Working Mixed Forest/.test(name), 'status bar names the woodland in plain words: ' + name);
    }

    // ---- 2. Money strip ---------------------------------------------------------------------------------------------------------
    {
      const econ = await economy();
      const strip = await moneyStrip();
      check(strip.cash === econ.cashBalanceDisplay && strip.hours === econ.landownerHoursDisplay &&
        strip.retained === econ.retainedTimber.volumeDisplay, 'Money strip shows the server\'s cash, landowner hours and retained m³ (' +
        [strip.cash, strip.hours, strip.retained].join(' · ') + ')');
      check(!strip.clipped && !strip.overlaps && strip.items && strip.fitsWindow, 'Money strip is not crowded: unclipped and clear of the top-row buttons');
      check(await noHorizontalScroll(), 'map screen: no horizontal scroll');
      await shot('02-scenario-two');
    }

    // ---- 3. Snags at Year 0: none, said plainly ----------------------------------------------------------------------------------
    {
      const dl = (await payload()).stage4?.deadwoodLifecycle;
      await click('[data-lens-btn="habitat"]');
      const card = page.locator('[data-extension-slot="standing-deadwood"]');
      await card.waitFor();
      const text = await card.innerText();
      check(dl && dl.woodland.standingCount === 0 && /No standing snags yet/.test(text) && /none is ever invented/.test(text),
        'Year 0: the engine reports no snags and the Habitat card says so plainly');
      await click('[data-lens-btn="woodland"]').catch(() => {});
    }

    // ---- 4. Cut New Extraction Rack: candidates, preview ------------------------------------------------------------------------
    await openChooser();
    {
      const o = await options();
      const all = o.sections.flatMap(s => s.candidates);
      const shown = await page.locator('[data-rack-cut-centre]').evaluateAll(n => n.map(b => [Number(b.dataset.rackCutCentre), b.dataset.rackCutAllowed === 'true']));
      check(shown.length === all.length && shown.every(([c, ok]) => candidateOf(o, c)?.allowed === ok),
        'the chooser shows exactly the server\'s ' + all.length + ' positions and their allowed state');
      const text = await rackText();
      check(/20 m management/.test(text) && /4 m strip/.test(text), 'the chooser explains 20 m management racks versus extraction racks');
      check(!LEAKS.test(text), 'chooser copy: no internal ids, tags or host strings');
      await choose(FIRST_RACK);
      const c = candidateOf(o, FIRST_RACK);
      const detail = await page.evaluate(() => {
        const at = a => document.querySelector('[' + a + ']');
        return { stems: at('data-rack-cut-stems')?.getAttribute('data-rack-cut-stems'), cost: at('data-rack-cut-cost')?.getAttribute('data-rack-cut-cost'),
          floor: Boolean(document.querySelector('[data-rack-cut-floor="applied"]')), net: at('data-rack-cut-net')?.getAttribute('data-rack-cut-net'),
          cash: at('data-rack-cut-cash')?.getAttribute('data-rack-cut-cash'), spacing: at('data-rack-cut-spacing')?.innerText ?? null };
      });
      check(detail.stems === String(c.quote.stemCount) && detail.cost === c.quote.contractorCostDisplay && detail.net === c.quote.netCashDisplay &&
        detail.cash === String(c.quote.cashCovered), 'the chosen position shows the server\'s stems, cost, net cash and cash check (' +
        c.quote.stemCount + ' trees, ' + c.quote.contractorCostDisplay + ')');
      check(detail.floor === c.quote.minimumFeeApplied && c.quote.minimumFeeApplied, 'the €2,500 minimum call-out fee is highlighted on the choice');
      check(detail.spacing === c.spacingAdvice, 'the spacing advice is the server\'s');
      check(await until(n => { const r = window.diag()?.management?.extractionRacks; return r && r.preview && r.previewRings.length === n; }, c.trees.length),
        'the 2.5D view previews the strip and rings exactly the ' + c.trees.length + ' trees it removes');
      const rings = (await overlayRacks()).previewRings.map(r => r.treeId).sort();
      check(JSON.stringify(rings) === JSON.stringify(c.trees.map(t => t.treeId).sort()), 'preview rings are the server\'s trees');
      check(Math.abs((await overlayRacks()).preview.westXM - c.westXM) < 1e-9, 'preview strip edges are the server\'s');
      await shot('03-preview');
    }

    // ---- 5. Stage → pending orders; three destinations; €2,500 highlight on the quote -------------------------------------
    {
      const before = (await payload()).view.planStateRevision;
      await click('#rack-cut-stage');
      await page.waitForFunction(() => window.store.state.view.pending.length > 0);
      await idle();
      const p = await payload();
      const staged = p.economy.extractionRacks.staged;
      check(p.view.pending.length === staged.expectedCount && staged.isComplete && !staged.approved && p.view.planStateRevision > before,
        'Add to Work Plan stages ' + staged.expectedCount + ' ordinary Pending Fell orders; nothing is felled');
      check(p.view.events.length === (await payload()).view.events.length && !p.view.approved, 'staging executes nothing');
      check(await page.locator('[data-rack-cut-staged="pending"]').count() === 1, 'the chooser says the rack is pending in the Work Plan');
      check(await until(() => window.diag()?.management?.extractionRacks?.staged !== null), 'the 2.5D view marks the staged strip');
      await page.locator('#pending-orders-summary').click();
      const first = p.view.pending[0];
      const row = page.locator('[data-disposition-row="' + first.treeId + '"]').first();
      await row.waitFor();
      const labels = await row.locator('[data-disposition-value]').evaluateAll(n => n.map(b => b.title || b.innerText));
      check(labels.length === 3 && labels[0] === 'Sell & Extract' && labels[1] === 'Keep for Own Use' && labels[2] === 'Leave as Fallen Deadwood' &&
        JSON.stringify(await row.locator('[data-disposition-value]').evaluateAll(n => n.map(b => b.dataset.dispositionValue))) ===
        JSON.stringify(['SellAndExtract', 'KeepForUse', 'LeaveAsDeadwood']),
        'each felling job offers Sell & Extract, Keep for Own Use and Leave as Deadwood (' + labels.join(' / ') + ')');
      // Keep for Own Use on three stems, through the Work Plan buttons.
      for (const order of p.view.pending.slice(0, 3)) {
        await page.locator('[data-disposition-tree="' + order.treeId + '"][data-disposition-value="KeepForUse"]').first().click();
        await idle();
      }
      const econ = await economy();
      const kept = econ.activeQuote.harvestJob.stemDispositions.filter(d => d.disposition === 'KeepForUse').map(d => d.treeId).sort();
      check(JSON.stringify(kept) === JSON.stringify(p.view.pending.slice(0, 3).map(o => o.treeId).sort()), 'the server records Keep for Own Use on the three stems');
      const floor = await page.evaluate(() => {
        const m = document.querySelector('[data-metric="contractor"]');
        return m ? m.getAttribute('data-floor-applied') : null;
      });
      check(floor === String(Boolean(econ.activeQuote.harvestJob.minimumJobFloorApplied)) && floor === 'true',
        'the Work Plan quote highlights the €2,500 minimum contractor fee');
      check(await noHorizontalScroll(), 'Work Plan open: no horizontal scroll');
      const planText = await page.locator('#plan-sheet-body').evaluate(n => n.innerText + ' ' +
        [...n.querySelectorAll('[title]')].map(e => e.getAttribute('title')).join(' '));
      check(!LEAKS.test(planText) && /Extraction rack 34 m from the west edge/.test(planText),
        'Work Plan names the rack orders in plain words, no engine tags (' + (planText.match(LEAKS) || ['clean'])[0] + ')');
      await shot('04-staged');
    }

    // ---- 6. Approve → Execute → cleared strip; retained m³ and the ledger ---------------------------------------------------
    {
      const cashBefore = (await economy()).cashBalanceDisplay;
      await approveAndExecute();
      const p = await payload();
      const racks = p.economy.extractionRacks;
      check(racks.executed.length === 1 && racks.executed[0].centreXM === FIRST_RACK && !racks.staged,
        'Execute records the extraction rack ' + FIRST_RACK + ' m from the west edge');
      check(await until(() => window.diag()?.management?.extractionRacks?.executed?.length === 1), 'the 2.5D view draws the cleared strip from engine state');
      const strip = await moneyStrip();
      check(strip.cash === p.economy.cashBalanceDisplay && strip.cash !== cashBefore, 'cash after Execute is the server\'s (' + strip.cash + ')');
      check(strip.retained === p.economy.retainedTimber.volumeDisplay && p.economy.retainedTimber.volumeDisplay !== '0.000 m³',
        'retained timber is the engine\'s (' + strip.retained + ')');
      await openChooser();
      const text = await rackText();
      check(/Has an extraction rack at 34 m/.test(text) && /Extraction racks cut: 34 m/.test(text), 'the chooser shows the cut rack');
      await shot('05-cleared');
      // History: the financial ledger in the Decision → Outcome drawer.
      await click('#history-open');
      await page.locator('#history-drawer').waitFor();
      const year = p.view.source.ecologicalYear;
      const ledger = (await call('api/multi/economy/history/year', { fence: fenceOf(p.view), year })).json;
      const card = page.locator('[data-history-section="financial-ledger"]').first();
      await page.locator('#history-drawer [data-history-year="' + year + '"]').first().click();
      await page.locator('#history-drawer summary').filter({ hasText: 'Detailed records' }).first().click();
      const ok = await card.waitFor({ timeout: 15000 }).then(() => true, () => false);
      const cardText = ok ? await card.innerText() : '';
      const rows = ledger.economyHistory?.ledger ?? ledger.ledger ?? [];
      check(ok && /Financial Ledger — Year/.test(cardText) && rows.length > 0 && rows.every(r => cardText.includes(r.categoryLabel)),
        'History shows the financial ledger with the server\'s recorded entries (' + rows.length + ')');
      const detail = await page.locator('#history-drawer').innerText();
      check(!LEAKS.test(detail), 'History detail: no engine tags (' + (detail.match(LEAKS) || ['clean'])[0] + ')');
      await card.scrollIntoViewIfNeeded().catch(() => {});
      await shot('06-history');
      await click('#history-close');
    }

    // ---- 7. Refusals ------------------------------------------------------------------------------------------------------------
    // 7a. Too close to the cut rack (46 m is 12 m from 34 m).
    {
      const o = await options();
      const c = candidateOf(o, 46);
      await openChooser();
      await choose(46);
      const reason = await page.locator('[data-rack-cut-reason]').innerText().catch(() => '');
      check(c.allowed === false && reason.startsWith(c.reason) && await page.locator('#rack-cut-stage').isDisabled(),
        'too close to an existing rack: refused in plain words (' + reason + ')');
      check(!LEAKS.test(reason), 'refusal copy has no internal ids');
      await shot('07-too-close');
    }
    // 7b. A retained Crop Tree inside the 50 m strip.
    {
      const c = candidateOf(await options(), 50);
      const crop = c.trees[0];
      await call('api/multi/crop/mark', { fence: await fence(), areaId: crop.areaId, treeId: crop.treeId });
      await page.reload();
      await page.evaluate(async () => {
        window.store = await import('./multi/store.js');
        window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
      });
      await throughIntroToMenu();
      await click('#start-resume');
      await idle();
      await openChooser();
      await choose(50);
      const reason = await page.locator('[data-rack-cut-reason]').innerText().catch(() => '');
      const after = candidateOf(await options(), 50);
      check(!after.allowed && /Crop Tree/.test(reason) && reason.startsWith(after.reason) && await page.locator('#rack-cut-stage').isDisabled(),
        'a retained Crop Tree in the strip: refused (' + reason + ')');
      check(await tutorialShown() === 0, 'reload of Scenario 2 starts no Scenario 1 tutorial');
      await call('api/multi/crop/unmark', { fence: await fence(), areaId: crop.areaId, treeId: crop.treeId });
    }
    // 7c. A non-empty Work Plan.
    {
      const p = await payload();
      const free = p.view.areas[0].trees.find(t => t.isLiving && !p.view.areas[0].cropTreeIds.includes(t.treeId));
      await call('api/multi/pending/add', { fence: fenceOf(p.view), areaId: p.view.areas[0].areaId, treeId: free.treeId, reason: 'Thinning' });
      await page.locator('#reread').evaluate(b => b.click());
      await page.waitForFunction(() => window.store.state.view.pending.length === 1);
      await idle();
      await openChooser();
      await page.locator('[data-rack-cut-plan-note]').waitFor();
      const note = await page.locator('[data-rack-cut-plan-note]').innerText();
      const o = await options();
      check(note === o.planNote && o.sections.flatMap(s => s.candidates).every(c => !c.allowed), 'a non-empty Work Plan: every position refused, said plainly (' + note + ')');
      await choose(50);
      check(await page.locator('#rack-cut-stage').isDisabled(), 'a non-empty Work Plan: Add to Work Plan is disabled');
      await call('api/multi/pending/remove', { fence: await fence(), areaId: p.view.areas[0].areaId, treeId: free.treeId });
      await page.locator('#reread').evaluate(b => b.click());
      await page.waitForFunction(() => window.store.state.view.pending.length === 0);
      await idle();
    }
    // 7d. Stale fence: the woodland changes from outside after the page read its choices.
    {
      await openChooser();
      await choose(50);
      const p = await payload();
      const t = p.view.areas[2].trees.find(x => x.isLiving && !p.view.areas[2].cropTreeIds.includes(x.treeId));
      await call('api/multi/habitat/mark', { fence: fenceOf(p.view), areaId: p.view.areas[2].areaId, treeId: t.treeId });
      expectRefusal = true;
      await click('#rack-cut-stage');
      await sleep(1500);
      await idle();
      expectRefusal = false;
      const after = await payload();
      const alert = await page.locator('#alert:not([hidden])').innerText().catch(() => '');
      check(after.view.pending.length === 0 && alert.length > 0 && !LEAKS.test(alert), 'stale fence: nothing staged and the page explains (' + alert.split('\n')[0] + ')');
      await call('api/multi/habitat/unmark', { fence: await fence(), areaId: p.view.areas[2].areaId, treeId: t.treeId });
      await page.locator('#reread').evaluate(b => b.click());
      await idle();
    }
    // 7e. The active 3D-walk lock.
    {
      await openChooser();
      await choose(50);
      const { leaseId } = (await bridge('lock', {})).json;
      expectRefusal = true;
      await click('#rack-cut-stage');
      await sleep(1500);
      expectRefusal = false;
      const p = await payload();
      const alert = await page.locator('#alert:not([hidden])').innerText().catch(() => '');
      check(p.view.pending.length === 0 && alert.length > 0, 'walk lock: nothing staged while the 3D walk holds the woodland (' + alert.split('\n')[0] + ')');
      const direct = await call('api/multi/extraction-rack/stage', { fence: fenceOf(p.view), centreXM: 50 }, null);
      check(direct.status === 423 || direct.status === 409, 'walk lock: the stage route itself refuses (' + direct.status + ')');
      await bridge('unlock', { leaseId });
      await page.locator('#reread').evaluate(b => b.click());
      await idle();
    }
    // 7f. Cancel before approval: no rack recorded.
    {
      await openChooser();
      await choose(50);
      await click('#rack-cut-stage');
      await page.waitForFunction(() => window.store.state.view.pending.length > 0);
      await idle();
      await call('api/multi/plan/cancel', { fence: await fence() }, null);
      if ((await payload()).view.pending.length) {
        for (const o of (await payload()).view.pending) await call('api/multi/pending/remove', { fence: await fence(), areaId: o.areaId, treeId: o.treeId });
      }
      await page.locator('#reread').evaluate(b => b.click());
      await idle();
      const p = await payload();
      check(p.view.pending.length === 0 && !p.economy.extractionRacks.staged && p.economy.extractionRacks.executed.length === 1,
        'cancelled before approval: no staged or recorded rack');
    }
    // 7g. Partial removal before approval: ordinary thinning, no rack recorded.
    {
      await openChooser();
      await choose(50);
      await click('#rack-cut-stage');
      await page.waitForFunction(() => window.store.state.view.pending.length > 0);
      await idle();
      const p = await payload();
      const drop = p.view.pending[0];
      await openPlan();
      await call('api/multi/pending/remove', { fence: fenceOf(p.view), areaId: drop.areaId, treeId: drop.treeId });
      await page.locator('#reread').evaluate(b => b.click());
      await idle();
      await openChooser();
      const note = await page.locator('[data-rack-cut-staged="partial"]').innerText().catch(() => '');
      check(/ordinary thinning and no extraction rack is recorded/.test(note), 'partial removal: the chooser warns it becomes ordinary thinning');
      await shot('08-partial');
      await approveAndExecute();
      const after = await payload();
      check(after.economy.extractionRacks.executed.length === 1 && after.economy.extractionRacks.executed[0].centreXM === FIRST_RACK,
        'partial removal executed: ordinary thinning, no second extraction rack recorded');
    }
    // 7h. Not enough cash: spend it on Keep for Own Use jobs (cost, no income) until a rack can no longer be paid for.
    {
      for (let n = 0; n < 8; n++) {
        const c = candidateOf(await options(), 14);
        if (c && c.quote && !c.quote.cashCovered) break;
        const p = await payload();
        const area = p.view.areas[1];
        const t = area.trees.find(x => x.isLiving && !area.cropTreeIds.includes(x.treeId) && !area.habitatTreeIds.includes(x.treeId) &&
          Math.abs(x.xm - FIRST_RACK) > 3);
        const f1 = fenceOf(p.view);
        const added = await call('api/multi/pending/add', { fence: f1, areaId: area.areaId, treeId: t.treeId, reason: 'Thinning' });
        const f2 = fenceOf(added.json.view);
        const kept = await call('api/multi/economy/disposition', { fence: f2, areaId: area.areaId, treeId: t.treeId, disposition: 'KeepForUse' });
        const approved = await call('api/multi/plan/approve', { fence: fenceOf(kept.json.view) }, null);
        if (approved.status !== 200) break; // the cash check refuses the job itself
        const v = approved.json.view;
        await call('api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey });
      }
      await page.locator('#reread').evaluate(b => b.click());
      await idle();
      const o = await options();
      const c = candidateOf(o, 14);
      await openChooser();
      await choose(14);
      const reason = await page.locator('[data-rack-cut-reason]').innerText().catch(() => '');
      const cash = await page.locator('[data-rack-cut-cash]').getAttribute('data-rack-cut-cash').catch(() => null);
      check(c && !c.allowed && c.quote && !c.quote.cashCovered && cash === 'false' && reason.startsWith(c.reason) &&
        await page.locator('#rack-cut-stage').isDisabled(), 'not enough cash: the upfront cash check refuses the rack (' + reason + ')');
      const strip = await moneyStrip();
      check(strip.cash === (await economy()).cashBalanceDisplay, 'Money strip follows the server after the jobs (' + strip.cash + ')');
      await shot('09-no-cash');
    }

    // ---- 8. Snags after a year of natural deaths --------------------------------------------------------------------------------
    {
      const yearBefore = (await payload()).view.source.ecologicalYear;
      await click('#advance');
      await confirmIfAsked();
      if (await page.locator('#consent-dialog[open]').count()) await click('#consent-advance');
      await page.waitForFunction(y => window.store.state.view.source.ecologicalYear === y + 1 && !window.store.state.busy, yearBefore);
      await idle();
      await sleep(1500);
      const p = await payload();
      const dl = p.stage4.deadwoodLifecycle;
      // The engine's own deadwood records: a natural death that still stands is a snag.
      const standing = p.stage4.areas.flatMap(a => (a.canopy?.fallenDeadwood ?? []).filter(d => d.life?.posture === 'Standing'));
      check(dl.woodland.standingCount > 0, 'the engine reports ' + dl.woodland.standingCount + ' standing snags after a year of natural deaths');
      await click('[data-lens-btn="habitat"]');
      const card = await page.locator('[data-extension-slot="standing-deadwood"]').innerText();
      check(card.includes('(snags): ' + dl.woodland.standingCount + ' ·') && !/No standing snags yet/.test(card),
        'Habitat lens card shows the engine\'s snag count');
      const drawn = await page.evaluate(() => window.diag()?.counts?.snags ?? null);
      check(drawn !== null && drawn > 0, 'the 2.5D view draws snags (' + drawn + ' drawn for the visible racks)');
      // Habitat lens markers: one per engine-reported standing snag in the drawn racks, and nothing else.
      const ids = new Set(standing.map(d => d.treeId));
      const markersOk = await until(() => (window.diag()?.management?.snagMarkers?.length ?? 0) > 0);
      const markers = await page.evaluate(() => window.diag()?.management?.snagMarkers ?? []);
      const drawnAreas = new Set(markers.map(m => m.areaId));
      const expected = p.stage4.areas.filter(a => drawnAreas.has(a.areaId))
        .flatMap(a => a.canopy.fallenDeadwood.filter(d => d.life?.posture === 'Standing')).length;
      check(markersOk && markers.every(m => ids.has(m.treeId)) && markers.length === expected,
        'Habitat lens marks exactly the engine\'s standing snags (' + markers.length + ' in ' + drawnAreas.size + ' racks)');
      await shot('10-snags-habitat');
      const overhead = page.locator('#view25d-overhead');
      if (await overhead.getAttribute('aria-pressed') !== 'true') await overhead.click();
      check(await until(() => window.diag()?.camera?.overhead === true), 'top-down view on the Habitat lens');
      check(await page.evaluate(() => (window.diag()?.management?.snagMarkers?.length ?? 0) > 0), 'top-down view keeps the snag markers');
      await shot('11-snags-top-down');
      if (await overhead.getAttribute('aria-pressed') === 'true') await overhead.click();
      // Tree Inspector: a snag the engine reports.
      const snag = standing.length ? standing[0] : null;
      if (check(snag !== null && standing.length === dl.woodland.standingCount, 'the engine lists each standing snag (' + standing.length + ')')) {
        const label = await page.evaluate(id => window.store.treeLabel(id), snag.treeId);
        await page.locator('#quick-id').fill(label);
        await page.locator('#quick-id').press('Enter');
        await page.waitForFunction(id => window.store.selectedId() === id && !window.store.state.busy, snag.treeId);
        await sleep(800);
        const chip = await page.locator('#insp-chip[data-standing-snag]').innerText().catch(() => '');
        const facts = await page.locator('#insp-facts').evaluate(n => n.textContent).catch(() => ''); // inside the folded Tree record
        check(/^Standing snag/.test(chip) && /Cause of death/.test(facts) && facts.includes(dl.postureLabels.Standing),
          'Tree Inspector names the engine\'s standing snag (' + chip + ')');
        await shot('12-snag-inspector');
      }
      await click('[data-lens-btn="woodland"]');
      check(await until(() => window.diag()?.management?.snagMarkers == null), 'snag markers leave with the Habitat lens');
    }

    // ---- 9. Save → reload → fresh server + Load: the strip is intact --------------------------------------------------------
    {
      await saveSlot('s2-rack');
      await openView('B1');
      await throughIntroToMenu();
      await click('#start-resume');
      await idle();
      await sleep(1500);
      let p = await payload();
      check(p.economy.extractionRacks.executed.length === 1 && await until(() => window.diag()?.management?.extractionRacks?.executed?.length === 1),
        'reload: the cleared strip is still drawn from engine state');
      check(await tutorialShown() === 0, 'reload: no Scenario 1 tutorial');
      await stopServer();
      await startServer('C');
      await openView('C1');
      await throughIntroToMenu();
      await loadSlot('s2-rack');
      await sleep(1500);
      p = await payload();
      check(p.recipe.presetId === PRESET && p.economy.extractionRacks.executed.length === 1 && p.economy.extractionRacks.executed[0].centreXM === FIRST_RACK &&
        await until(() => window.diag()?.management?.extractionRacks?.executed?.length === 1),
      'fresh server + Load: the extraction rack is restored and drawn');
      check(await tutorialShown() === 0, 'Load of a Scenario 2 save starts no Scenario 1 tutorial');
      check(((await preferences())[TUTORIAL_KEY] ?? null) === tutorialBefore, 'Scenario 1 tutorial progress unchanged after the whole run');
      const strip = await moneyStrip();
      check(strip.cash === p.economy.cashBalanceDisplay && strip.retained === p.economy.retainedTimber.volumeDisplay, 'Money strip restored from the save');
      await shot('13-loaded');
    }

    // ---- 10. Scenario 1 is unaffected: Money off, no money on screen ----------------------------------------------------------
    {
      await click('#menu-open');
      await page.locator('#start-menu').waitFor();
      await click('#start-guided');
      await confirmIfAsked();
      await page.waitForFunction(() => window.store.state.recipe && window.store.state.recipe.presetId !== 'working-mixed-forest-v1' && !window.store.state.busy, null, { timeout: 60000 });
      await idle();
      const p = await payload();
      const money = await page.evaluate(() => ['status-cash', 'status-hours', 'status-retained', 'economy-strip', 'rack-cut'].some(id =>
        document.getElementById(id)?.getClientRects().length > 0));
      check(p.economyEnabled === false && !p.economy?.extractionRacks && !money, 'Scenario 1: Money off, no money strip and no extraction rack chooser');
      await shot('14-scenario-one');
      // A recorded year (an outside Advance Year, after the screen checks) carries the History disclosures.
      const advanced = await call('api/multi/year/advance', { fence: fenceOf(p.view), consentToCancelWork: false });
      const year = await call('api/multi/history/year', { fence: fenceOf(advanced.json.view), year: p.view.source.ecologicalYear }, null);
      const ledger = JSON.stringify(year.json).match(/"fieldKey":"FinancialLedger"[^}]*/);
      check(ledger && /NOT RECORDED|NotRecorded/i.test(ledger[0]), 'Scenario 1: the financial ledger is NOT RECORDED');
    }

    check(errors.length === 0, 'zero console, page, 404 and CSP errors');
    if (errors.length) console.error('errors seen:', errors.map(redact).slice(0, 10));
  } catch (error) {
    if (page) await shot('failure').catch(() => {});
    results.failed.push('aborted: ' + redact(error.message).split('\n')[0]);
    console.error('ABORTED', redact(error.message).split('\n').slice(0, 8).join('\n'));
    if (errors.length) console.error('errors seen:', errors.map(redact).slice(0, 10));
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    await host.close();
    await rm(root, { recursive: true, force: true });
  }
  return results;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  assert.ok(output, 'provide an external screenshot directory');
  await mkdir(output, { recursive: true });
  const sizes = process.argv.slice(3).length ? process.argv.slice(3) : ['1920x1080', '1280x720'];
  let failures = 0;
  for (const size of sizes) {
    const [w, h] = size.split('x').map(Number);
    const { passed, failed } = await run(output, w, h);
    console.log('s2-playable-screen ' + size + ': ' + passed + ' passed, ' + failed.length + ' failed');
    for (const label of failed) console.log('  failed: ' + label);
    failures += failed.length;
  }
  if (failures) process.exitCode = 1;
}
