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
//
// Mutation self-test (review B4): S2_MUTATE=<name> breaks one thing on purpose, from the driver only, and the matching check
// must then FAIL. Names: amount (the chosen position's visible contractor cost reads €1.00, data attributes kept), fee-hidden
// (the chooser's minimum-fee highlight hidden), plan-fee-hidden (the Work Plan's minimum-fee note hidden), event-during-staging
// (an outside Approve + Execute lands while the stage request is answered), no-diag (the 2.5D diagnostics lose their
// management report), no-cut-mesh / no-preview-mesh / no-staged-mesh (the overlay builds no mesh for that strip), no-snag-mesh
// (no snag marker mesh), spacing-hidden (the too-close spacing advice text blanked in 7a). Review round 2 (R2-4) adds:
// hide-amounts (stems, income, net and cash hidden at once), hide-stems / hide-cost / hide-income / hide-net / hide-cash (one
// amount hidden), transparent-parent (the Work Plan contractor metric's parent at opacity 0), narrow-rect (every strip drawn 3 m
// narrower on its west edge), staged-narrow / staged-shift and cut-narrow / cut-shift (only that strip drawn 1 m narrower or
// 2 m east). S2_STOP_AFTER=<section> ends a run early (the mutation runs use it to save time); the result line then says so.
// Neither is set in a normal run.
//
// Review round 2 rules for every assertion: a value the player is said to SEE is read through one helper (shownText /
// isShown, window.__ccfShown) that requires the element and every ancestor to be laid out (not display:none), the element's
// computed visibility to be visible, its own and every ancestor's opacity above zero, a non-zero box, and, once scrolled to,
// a box inside the viewport and inside every clipping scroll area around it. Strip edges come from the 2.5D view's
// diagnostics, which read them back from each built mesh's own vertices. No confirmation is ever clicked through: every
// click that could open one asserts that none opened (noDialog) or asserts the one that did, with its exact text.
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
const MUTATE = process.env.S2_MUTATE || '';
const STOP_AFTER = Number(process.env.S2_STOP_AFTER || 99);
class StopEarly extends Error {}
// Source patches for the overlay mutations: [module path, exact text, replacement].
const OVERLAY_MUTATIONS = {
  'no-cut-mesh': ['extraction-rack-overlay.js', 'ctx.addDrapedRects(cut, EXTRACTION_RACK_MESH_NAMES.cut, 2)', 'null'],
  'no-preview-mesh': ['extraction-rack-overlay.js', 'ctx.addDrapedRects([rectOf(racks.preview, PREVIEW.colour, PREVIEW.alpha, PREVIEW.liftM)], EXTRACTION_RACK_MESH_NAMES.preview, 3)', 'null'],
  'no-staged-mesh': ['extraction-rack-overlay.js', 'ctx.addDrapedRects([rectOf(racks.staged, STAGED.colour, STAGED.alpha, STAGED.liftM)], EXTRACTION_RACK_MESH_NAMES.staged, 3)', 'null'],
  'no-snag-mesh': ['snag-marker-overlay.js', 'mesh = ctx.addOverhead(', 'mesh = null && ctx.addOverhead('],
  // The reviewer's round 2 mutation: every rectangle handed to the mesh builder is 3 m narrower (a 1 m strip).
  'narrow-rect': ['extraction-rack-overlay.js', 'x0: r.westXM,', 'x0: r.westXM + 3,'],
  'staged-narrow': ['extraction-rack-overlay.js', 'rectOf(racks.staged, STAGED.colour', 'rectOf({ ...racks.staged, eastXM: racks.staged.eastXM - 1 }, STAGED.colour'],
  'staged-shift': ['extraction-rack-overlay.js', 'rectOf(racks.staged, STAGED.colour', 'rectOf({ ...racks.staged, westXM: racks.staged.westXM + 2, eastXM: racks.staged.eastXM + 2 }, STAGED.colour'],
  'cut-narrow': ['extraction-rack-overlay.js', 'rectOf(rack, CUT.floor', 'rectOf({ ...rack, eastXM: rack.eastXM - 1 }, CUT.floor'],
  'cut-shift': ['extraction-rack-overlay.js', 'rectOf(rack, CUT.floor', 'rectOf({ ...rack, westXM: rack.westXM + 2, eastXM: rack.eastXM + 2 }, CUT.floor'],
  // Repair round 3: the rack-choice question bypassed (no tree is ever treated as unknown), the N6 rule and the N8 count undone.
  'rack-choice-bypassed': ['store.js', 'return items.filter((i) => listed.some(', 'return [] || items.filter((i) => listed.some('],
  'n6-note-returns': ['saves.js', 'if (r.loaded.size === 0) {', 'if (false) {'],
  'n8-all-racks': ['commands.js', "'all ' + n + ' racks'", "'all racks'"],
};
// Round 3 page mutations (R3-4) on the chosen position's contractor cost value: each hides it from the player a different way
// (applied in the page by applyValueMutation; 'covered' lays an element over it with pointer-events off).
const VALUE_MUTATIONS = new Set(['font-size-0', 'clip-path', 'transparent-colour', 'text-fill-transparent', 'opacity-0', 'opacity-0-parent',
  'display-none', 'collapse-transform', 'covered']);
const applyValueMutation = ([name, selector]) => {
  const n = document.querySelector(selector);
  if (name === 'font-size-0') n.style.fontSize = '0';
  if (name === 'clip-path') n.style.clipPath = 'inset(100%)';
  if (name === 'transparent-colour') n.style.color = 'transparent';
  if (name === 'text-fill-transparent') n.style.webkitTextFillColor = 'transparent';
  if (name === 'opacity-0') n.style.opacity = '0';
  if (name === 'opacity-0-parent') n.parentElement.style.opacity = '0';
  if (name === 'display-none') n.style.display = 'none';
  if (name === 'collapse-transform') n.style.transform = 'scale(0.01)';
  if (name === 'covered') {
    // The cover is placed in the value's own parent, so it scrolls with the value inside the Work Plan panel.
    const parent = n.parentElement;
    if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
    const cover = document.createElement('div');
    cover.style.cssText = 'position:absolute;background:#1b1f1b;z-index:5;pointer-events:none;left:' + n.offsetLeft + 'px;top:' + n.offsetTop +
      'px;width:' + n.offsetWidth + 'px;height:' + n.offsetHeight + 'px';
    parent.appendChild(cover);
  }
};
// Page mutations hiding chooser amounts (review R2-4): the data attribute's element is display:none, its text still present.
const HIDE_AMOUNTS = { 'hide-amounts': ['stems', 'income', 'net', 'cash'], 'hide-stems': ['stems'], 'hide-cost': ['cost'],
  'hide-income': ['income'], 'hide-net': ['net'], 'hide-cash': ['cash'] };
// Strip edges read back from a mesh are float32 vertex positions in world metres.
const EDGES = ['westXM', 'eastXM', 'southZM', 'northZM'];
const sameEdges = (a, b) => Boolean(a && b) && EDGES.every(k => Math.abs(a[k] - b[k]) < 1e-3);
// The one visibility test (review R2-4, extended in round 3 for R3-4), installed in every page before its own scripts run.
// An element is shown only when it and every ancestor are laid out and not transparent, it is in the viewport and inside every
// clipping scroll area, and its text is really PAINTED: every text run in view has a readable box (not collapsed by a
// transform), an opacity along its own path to the root (opacity and filter: opacity(), multiplied) above 0.05 (round 4,
// R4-3), a font size of at least 6 px, a text colour and text-fill colour that are not (nearly) transparent, and the
// topmost element hit at the run's centre is the element itself or one of its descendants, so text under a cover, a clip-path
// or a clip is rejected. The hit test runs with pointer-events forced on for its duration, so a cover cannot hide from it.
const INSTALL_SHOWN = () => {
  const alphaOf = (colour) => {
    if (!colour || /transparent/.test(colour)) return 0;
    const m = colour.match(/\(([^)]*)\)/);
    if (!m) return 1;
    const parts = m[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 4) return 1;
    const a = parts[parts.length - 1];
    return a.endsWith('%') ? parseFloat(a) / 100 : parseFloat(a);
  };
  // How opaque one element makes everything inside it: its opacity times every opacity() in its filter (review R4-3).
  const ownOpacity = (es) => {
    let o = Number(es.opacity);
    for (const m of String(es.filter || '').matchAll(/opacity\(\s*([\d.]+)(%?)\s*\)/g)) o *= m[2] ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
    return o;
  };
  const painted = (node) => {
    const runs = [];
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) if (t.nodeValue.trim()) runs.push(t);
    // A constructed style sheet (CSSOM): the page's Content Security Policy forbids injected <style> elements.
    const force = new CSSStyleSheet();
    force.replaceSync('* { pointer-events: auto !important; }');
    const sheets = document.adoptedStyleSheets;
    document.adoptedStyleSheets = [...sheets, force];
    try {
      const hitInside = (x, y) => { const hit = document.elementFromPoint(x, y); return Boolean(hit) && node.contains(hit); };
      if (runs.length === 0) {
        const b = node.getBoundingClientRect();
        return hitInside(b.left + b.width / 2, b.top + b.height / 2) ? null : 'covered (no text)';
      }
      let inView = 0;
      for (const run of runs) {
        const holder = run.parentElement;
        // Not rendered at all (inside a hidden part of a larger element), or the page's own screen-reader-only text: not
        // something the player is meant to see, so not judged. A node whose text is all like this is not shown (below).
        if (!holder.getClientRects().length || holder.closest('.sr-only')) continue;
        const s = getComputedStyle(holder);
        if (s.visibility !== 'visible') continue;
        const range = document.createRange();
        range.selectNodeContents(run);
        const rects = [...range.getClientRects()].filter(r => r.width > 0 || r.height > 0);
        for (const r of rects.length ? rects : [range.getBoundingClientRect()]) {
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          // A run scrolled out of view (inside a scroll area or past the viewport) is not judged here.
          if (cx < 0 || cy < 0 || cx >= window.innerWidth || cy >= window.innerHeight) continue;
          let clipped = false;
          for (let e = holder; e && e !== document.documentElement; e = e.parentElement) {
            const es = getComputedStyle(e);
            if (es.overflowX === 'visible' && es.overflowY === 'visible') continue;
            const c = e.getBoundingClientRect();
            if (cy < c.top || cy > c.bottom || cx < c.left || cx > c.right) { clipped = true; break; }
          }
          if (clipped) continue;
          const words = '"' + run.nodeValue.trim().slice(0, 30) + '"';
          // R4-3: opacity is judged along the run's OWN path up to the root (a transparent child span inside the value, or
          // filter: opacity() on any element of the path), multiplied together as the browser paints it.
          let opacity = 1;
          for (let e = holder; e; e = e.parentElement) opacity *= ownOpacity(getComputedStyle(e));
          if (opacity <= 0.05) return 'transparent (opacity ' + opacity.toFixed(2) + ' along its path) at ' + words;
          if (parseFloat(s.fontSize) < 6) return 'font size ' + s.fontSize + ' at ' + words;
          if (alphaOf(s.color) <= 0.1 || alphaOf(s.webkitTextFillColor || s.color) <= 0.1) return 'transparent text at ' + words;
          if (r.width < 2 || r.height < 4) return 'collapsed text box ' + r.width.toFixed(1) + 'x' + r.height.toFixed(1) + ' at ' + words;
          if (!hitInside(cx, cy)) {
            const hit = document.elementFromPoint(cx, cy);
            return 'covered or clipped at ' + words + ' (top element ' + (hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') : 'none') + ')';
          }
          inView++;
        }
      }
      return inView > 0 ? null : 'no painted text in view';
    } finally {
      document.adoptedStyleSheets = sheets;
    }
  };
  window.__ccfShown = (node) => {
    if (!node || node.nodeType !== 1 || !node.isConnected) return false;
    for (let e = node; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || ownOpacity(s) <= 0.05) return false;
      if (e.tagName === 'DETAILS' && !e.open && e !== node && !(node.closest('summary') && node.closest('details') === e)) return false;
    }
    const own = getComputedStyle(node);
    if (own.visibility !== 'visible' || own.contentVisibility === 'hidden') return false;
    if (!node.getClientRects().length) return false;
    node.scrollIntoView({ block: 'center', inline: 'nearest' });
    const b = node.getBoundingClientRect();
    if (!(b.width > 0 && b.height > 0)) return false;
    if (b.bottom <= 0 || b.right <= 0 || b.top >= window.innerHeight || b.left >= window.innerWidth) return false;
    for (let e = node.parentElement; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const c = e.getBoundingClientRect();
      if (b.bottom <= c.top || b.top >= c.bottom || b.right <= c.left || b.left >= c.right) return false;
    }
    const why = painted(node);
    window.__ccfWhy = why;
    return why === null;
  };
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const redact = text => String(text).replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/').replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:<port>');
// Words that must never reach the screen: internal ids, calibration tags, engine reason strings and host details.
// The Work Plan's after-Load note and the Approve question's text (dialogs/saves.js CHOICES_RESET_BY_LOAD_TEXT).
const CHOICES_RESET_TEXT = 'Saves do not keep felling choices, so every felling job in this plan is now Sell & Extract. ' +
  'If you chose Keep for Own Use or Leave as Fallen Deadwood before saving, set those choices again in the Work Plan before you approve.';
// The Load question inside the Saved games dialog (MultiAreaContracts MultiSavesLoadConfirm).
const LOAD_CONFIRM = slot => "Load '" + slot + "' and replace the forest on screen now? Unsaved changes to the current forest are lost, and any " +
  'previously approved but unexecuted work comes back as a pending draft you must approve again.';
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
  const stopAfter = (n) => { if (STOP_AFTER <= n) throw new StopEarly('stopped after section ' + n); };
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
    await context.addInitScript(INSTALL_SHOWN);
    const patch = OVERLAY_MUTATIONS[MUTATE];
    if (patch) {
      await context.route('**/' + patch[0], async (route) => {
        const response = await route.fetch();
        const body = await response.text();
        assert.ok(body.includes(patch[1]), 'mutation anchor missing: ' + MUTATE);
        await route.fulfill({ response, body: body.replace(patch[1], patch[2]) });
      });
    }
    page = await context.newPage();
    page.setDefaultTimeout(45000);
    // A refusal the driver provokes on purpose answers 409/423; any other 4xx/5xx (and every 404) is an error.
    // Each error is tagged with the check it followed, so a failure can be placed in the run.
    const at = () => ' (after check ' + (results.passed + results.failed.length) + ')';
    page.on('response', r => {
      const s = r.status();
      if (s >= 400 && !(expectRefusal && (s === 409 || s === 423))) errors.push(label + ' HTTP ' + s + ' ' + redact(r.url()) + at());
    });
    page.on('pageerror', e => errors.push(label + ' page ' + e.message + at()));
    page.on('console', m => {
      const text = m.text();
      if (m.type() === 'error' && expectRefusal && /status of (409|423)/.test(text)) return;
      if (m.type() === 'error' || /WebGL.*(INVALID_|CONTEXT_LOST|error)|Content Security Policy/i.test(text)) errors.push(label + ' console ' + text + at());
    });
    await page.goto(address.page);
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
    if (MUTATE === 'no-diag') await page.evaluate(() => { const real = window.diag; window.diag = () => { const d = real(); return d && { ...d, management: {} }; }; });
    console.log(label, 'view opened with the launcher bootstrap');
  }
  let expectRefusal = false;
  const r3 = { keep: [] }; // R3-1: the trees whose destination was confirmed after the Load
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
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth &&
    document.body.scrollWidth <= window.innerWidth);
  const overlayRacks = () => page.evaluate(() => window.diag()?.management?.extractionRacks ?? null);
  async function approveAndExecute() {
    await openPlan();
    await page.locator('#approve:enabled').waitFor();
    await click('#approve');
    await noDialog('Approve');
    await page.locator('#execute:enabled').waitFor();
    await click('#execute');
    await noDialog('Execute');
    await page.waitForFunction(() => window.store.state.view.pending.length === 0 && !window.store.state.view.approved);
    await idle();
  }
  async function saveSlot(slot) {
    await click('#menu-open');
    await page.locator('#start-menu').waitFor();
    await click('#saves-open');
    await dialogIs('Saved games', 'saves-dialog', 'Saved games');
    await page.locator('#save-slot').fill(slot);
    await click('#save-do');
    await page.locator('#saves-status.ok').filter({ hasText: 'Saved "' + slot + '"' }).waitFor();
    await click('#saves-close');
    await click('#start-resume');
    await page.locator('#start-menu').waitFor({ state: 'hidden' });
  }
  async function loadSlot(slot, preset = PRESET) {
    await click('#saves-open');
    await dialogIs('Saved games', 'saves-dialog', 'Saved games');
    await click('[data-load="' + slot + '"]');
    // The Load question inside it (R3-3): exactly its words and buttons, or the run stops before Load is clicked.
    const ask = await page.evaluate(() => ({ text: document.getElementById('load-confirm-text')?.innerText.trim() ?? null,
      shown: window.__ccfShown(document.getElementById('load-confirm-text')),
      buttons: [...document.querySelectorAll('#load-confirm button')].filter(b => window.__ccfShown(b)).map(b => b.innerText.trim()) }));
    const same = ask.shown && ask.text === LOAD_CONFIRM(slot) && JSON.stringify(ask.buttons) === JSON.stringify(['Cancel', 'Load this slot']);
    check(same, 'Load "' + slot + '": asks exactly the Load question with Cancel / Load this slot' + (same ? '' : ' — saw ' + JSON.stringify(ask)));
    if (!same) throw new Error('wrong Load question for ' + slot + ': nothing was clicked');
    await click('#load-do');
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    await noDialog('Load "' + slot + '"');
    await page.waitForFunction(p => window.store.state.recipe?.presetId === p && !window.store.state.busy, preset);
    await idle();
    // The Starting Menu closes by itself after a Load; if it is still up, go back to the woodland.
    await sleep(500);
    if (await page.locator('#start-resume').isVisible()) await click('#start-resume');
  }
  const tutorialShown = () => page.locator('[data-tutorial-step-id]').count();
  // What the player sees (review R2-4): the visible text of the first match, or null when it is absent or not really shown.
  // A value that is not shown is logged with the helper's reason (window.__ccfWhy), so a failure says what hid it.
  const shownText = async sel => {
    const r = await page.evaluate(s => { const n = document.querySelector(s); return window.__ccfShown(n) ? { text: n.innerText.trim() } : { why: n ? window.__ccfWhy : 'absent' }; }, sel);
    if (r.why !== undefined) console.log('  not shown: ' + sel + ': ' + (r.why ?? 'laid out hidden, transparent or outside the view'));
    return r.why !== undefined ? null : r.text;
  };
  const isShown = async sel => (await shownText(sel)) !== null;
  // The open dialog, if any, with every word of it.
  const dialogNow = () => page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const t = n => (n ? n.innerText.trim() : null);
    const shown = d ? window.__ccfShown(d) : false;
    return d ? { open: true, id: d.id, title: t(d.querySelector('h2')), text: t(d.querySelector('p')), shown, why: window.__ccfWhy,
      buttons: [...d.querySelectorAll('button')].filter(b => window.__ccfShown(b)).map(b => b.innerText.trim()) } : { open: false };
  });
  // After a click that must NOT ask anything: no dialog may be open. An unexpected one is never clicked through: the run stops.
  async function noDialog(label) {
    await sleep(400);
    const d = await dialogNow();
    check(!d.open, label + ': no confirmation is asked' + (d.open ? ' (but "' + d.title + '" opened)' : ''));
    if (d.open) throw new Error('unexpected dialog after ' + label + ': ' + d.title);
  }
  // What the server holds that a question could change: orders, approval, marks and felling choices.
  const serverMarks = p => JSON.stringify([p.view.pending.map(o => [o.areaId, o.treeId, o.reason]), Boolean(p.view.approved),
    p.view.areas.map(a => [a.areaId, a.cropTreeIds, a.habitatTreeIds ?? []]), choicesOf(p), p.view.source.ecologicalYear]);
  // A dialog that MUST open, exactly as expected (R3-3): its identity, title, text (exact, or a pattern) and visible buttons.
  // A wrong, unexpected or changed question stops the run at once, before any button is clicked. before: the server state
  // taken before the click that opened it; on a stop the driver then checks that nothing was changed on the server.
  async function dialogAsks(label, expect, before = null) {
    const opened = await until(() => Boolean(document.querySelector('dialog[open]')));
    const d = await dialogNow();
    const matches = (want, got) => want instanceof RegExp ? want.test(got ?? '') : got === want;
    const textOk = matches(expect.text, d.text);
    const same = opened && d.shown && d.id === expect.id && matches(expect.title, d.title) && textOk &&
      JSON.stringify(d.buttons) === JSON.stringify(expect.buttons);
    check(same, label + ': asks exactly "' + expect.title + '" (' + expect.id + ') with ' + expect.buttons.join(' / ') +
      (same ? '' : ' — saw ' + JSON.stringify({ id: d.id, title: d.title, text: d.text, buttons: d.buttons })));
    if (!same) {
      if (before !== null) {
        await sleep(800);
        check(serverMarks(await payload()) === before, label + ': stopped at the question with nothing clicked, and the server is unchanged');
      }
      throw new Error('wrong or unexpected question after ' + label + ': nothing was clicked');
    }
    return d;
  }
  // The felling choice inside an open question (review R4-2) is a hard gate too, checked before any click: the destination
  // text, the legend, exactly the three offered destinations, none chosen and the confirm button disabled. want.text null:
  // no choice may be asked and the confirm button must be ready. A mismatch stops the run at once with nothing clicked;
  // before: the server state taken before the click that opened the question, checked unchanged on a stop.
  const RACK_CHOICES = ['Sell & Extract', 'Keep for Own Use', 'Leave as Fallen Deadwood'];
  async function choiceAsks(label, want, before = null) {
    const got = await page.evaluate(w => {
      const shownText = n => (n && window.__ccfShown(n) ? n.innerText.trim() : null);
      const box = document.querySelector(w.box);
      const confirm = document.querySelector(w.confirm);
      const asked = Boolean(box) && !box.hidden && window.__ccfShown(box);
      if (!asked) return { asked, confirmDisabled: Boolean(confirm?.disabled) };
      const labels = [...box.querySelectorAll('label.rack-choice-option')];
      return { asked, text: shownText(document.querySelector(w.textSel)), why: window.__ccfWhy, legend: shownText(box.querySelector('legend')),
        offered: labels.filter(l => window.__ccfShown(l)).map(l => l.innerText.trim()), options: labels.length,
        checked: box.querySelectorAll('input:checked').length, confirmDisabled: Boolean(confirm?.disabled) };
    }, want);
    const ok = want.text === null ? !got.asked && !got.confirmDisabled
      : got.asked && got.text === want.text && got.legend === want.legend && JSON.stringify(got.offered) === JSON.stringify(RACK_CHOICES) &&
        got.options === RACK_CHOICES.length && got.checked === 0 && got.confirmDisabled;
    check(ok, label + (want.text === null ? ': the question asks no felling choice and its confirm button is ready'
      : ': the question VISIBLY asks exactly "' + want.text + '" with ' + RACK_CHOICES.join(' / ') + ', none chosen, confirm waiting') +
      (ok ? '' : ' — saw ' + JSON.stringify(got)));
    if (!ok) {
      if (before !== null) {
        await sleep(800);
        check(serverMarks(await payload()) === before, label + ': stopped at the felling choice with nothing clicked, and the server is unchanged');
      }
      throw new Error('wrong or changed felling choice after ' + label + ': nothing was clicked');
    }
  }
  // A dialog the player opens on purpose (the Saved games dialog): the open one must be exactly it, or the run stops.
  async function dialogIs(label, id, title) {
    await page.locator('#' + id + '[open]').waitFor({ timeout: 8000 }).catch(() => {});
    const d = await dialogNow();
    const same = d.open && d.shown && d.id === id && d.title === title;
    check(same, label + ': the "' + title + '" dialog is the one open' + (same ? '' : ' — saw ' + JSON.stringify({ id: d.id, title: d.title, shown: d.shown, why: d.why })));
    if (!same) throw new Error('wrong dialog after ' + label + ': nothing was clicked');
  }
  // The cut strip as the 2.5D view DREW it: a built mesh (the overlay's count) whose own vertices span the server's edges.
  const cutStripDrawn = rack => until(([r, edges]) => {
    const d = window.diag();
    const e = d?.management?.extractionRacks?.executed;
    return d?.counts?.extractionRacksCut === 1 && Array.isArray(e) && e.length === 1 && edges.every(k => Math.abs(e[0][k] - r[k]) < 1e-3);
  }, [rack, EDGES], 15000);
  const choicesOf = p => Object.fromEntries((p.economy.pendingFellDispositions ?? []).map(d => [d.treeId, d.disposition]));
  const livingCount = p => p.view.areas.reduce((n, a) => n + a.trees.filter(t => t.isLiving).length, 0);
  async function selectTree(treeId) {
    await page.locator('[data-pane-button="tree"]').first().click();
    const name = await page.evaluate(id => window.store.treeLabel(id), treeId);
    await page.locator('#quick-id').fill(name);
    await page.locator('#quick-id').press('Enter');
    await page.waitForFunction(id => window.store.selectedId() === id && !window.store.state.busy, treeId);
    await page.evaluate(() => document.activeElement?.blur());
    return name;
  }
  async function key(k) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press(k);
    await sleep(400);
    await idle();
  }
  const announced = () => page.locator('#announce').innerText().catch(() => '');
  // The screen-reader announcement (#announce is a polite live region, sr-only: spoken, not shown). It is written a moment
  // after the command, so wait (up to 6 s) for the words expected, then return whatever it says.
  const saidMatching = async (re) => {
    await until(src => new RegExp(src).test(document.getElementById('announce')?.textContent ?? ''), re.source, 6000);
    return announced();
  };
  // Money strip: the status pill's cash, hours and retained timber against the server's economy readout.
  async function moneyStrip() {
    return page.evaluate(() => {
      const text = id => document.getElementById(id)?.textContent?.trim() ?? null;
      const shown = id => window.__ccfShown(document.getElementById(id + '-value'));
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
        .map(id => [id, window.__ccfShown(document.getElementById(id))])));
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
      const lenses = await isShown('[data-lens-btn="harvesting"]') && await isShown('[data-lens-btn="habitat"]');
      check(lenses, 'Scenario 2 shows the Harvesting and Habitat lenses');
      // The status bar shows the woodland's name only from 1600 px wide (multi.css hides .st-name below that, for every woodland).
      const name = await shownText('#status-woodland-name');
      const held = await page.locator('#status-woodland-name').textContent();
      if (width >= 1600) check(name !== null && !LEAKS.test(name) && /Working Mixed Forest/.test(name), 'status bar VISIBLY names the woodland in plain words: ' + name);
      else check(name === null && /Working Mixed Forest/.test(held) && !LEAKS.test(held),
        'below 1600 px the status bar hides the woodland name (shared layout); the name it holds is plain words: ' + held);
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
      await page.locator('[data-extension-slot="standing-deadwood"]').waitFor();
      const text = await shownText('[data-extension-slot="standing-deadwood"]') ?? '';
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
      const text = await shownText('#rack-cut') ?? '';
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
      if (MUTATE === 'amount') {
        await page.evaluate(() => { const span = document.querySelector('[data-rack-cut-cost] dd > span'); span.firstChild.textContent = '€1.00'; });
      }
      if (MUTATE === 'fee-hidden') await page.evaluate(() => { document.querySelector('[data-rack-cut-floor]').style.display = 'none'; });
      if (VALUE_MUTATIONS.has(MUTATE)) await page.evaluate(applyValueMutation, [MUTATE, '[data-rack-cut-cost] dd']);
      // The reviewer's round 4 cases (R4-3): the timber income's text wrapped in a transparent child span, and the net cash
      // value made transparent by filter: opacity(0).
      if (MUTATE === 'income-child-opacity-0') {
        await page.evaluate(() => {
          const dd = document.querySelector('[data-rack-cut-income] dd');
          const span = document.createElement('span');
          span.style.opacity = '0';
          span.append(...dd.childNodes);
          dd.append(span);
        });
      }
      if (MUTATE === 'net-filter-opacity-0') await page.evaluate(() => { document.querySelector('[data-rack-cut-net] dd').style.filter = 'opacity(0)'; });
      if (HIDE_AMOUNTS[MUTATE]) {
        await page.evaluate(names => { for (const n of names) document.querySelector('[data-rack-cut-' + n + ']').style.display = 'none'; }, HIDE_AMOUNTS[MUTATE]);
      }
      // What the player SEES: each value's visible text (null when it is not really shown), one check per amount.
      const seen = {};
      for (const k of ['stems', 'cost', 'income', 'net', 'cash']) seen[k] = await shownText('[data-rack-cut-' + k + '] dd');
      const floorText = await shownText('[data-rack-cut-floor="applied"]');
      check(seen.stems === c.quote.stemCount + ' · ' + c.quote.totalStemVolumeDisplay,
        'the chosen position VISIBLY shows the server\'s trees and volume (' + seen.stems + ')');
      check(seen.cost === c.quote.contractorCostDisplay + (floorText === null ? '' : ' ' + floorText),
        'the chosen position VISIBLY shows the server\'s contractor cost (' + seen.cost + ')');
      check(seen.income === c.quote.timberIncomeDisplay + ' (if every tree is sold)',
        'the chosen position VISIBLY shows the server\'s timber income (' + seen.income + ')');
      check(seen.net === c.quote.netCashDisplay, 'the chosen position VISIBLY shows the server\'s net cash (' + seen.net + ')');
      check(seen.cash === c.quote.verdict, 'the chosen position VISIBLY shows the server\'s cash check (' + seen.cash + ')');
      check(c.quote.minimumFeeApplied && floorText !== null && floorText.includes(c.quote.minimumFeeDisplay),
        'the minimum call-out fee highlight is visible on the choice (' + floorText + ')');
      const spacingShown = await shownText('[data-rack-cut-spacing] dd');
      check(c.spacingAdvice ? spacingShown === c.spacingAdvice : spacingShown === null,
        'the visible spacing advice is the server\'s (' + (spacingShown ?? 'none on a woodland with no rack yet') + ')');
      check(await until(n => { const r = window.diag()?.management?.extractionRacks; return r && r.preview && r.previewRings.length === n; }, c.trees.length),
        'the 2.5D view previews the strip and rings exactly the ' + c.trees.length + ' trees it removes');
      const rings = (await overlayRacks()).previewRings.map(r => r.treeId).sort();
      check(JSON.stringify(rings) === JSON.stringify(c.trees.map(t => t.treeId).sort()), 'preview rings are the server\'s trees');
      const previewDrawn = (await overlayRacks()).preview;
      check(sameEdges(previewDrawn, c), 'the preview strip as drawn spans the server\'s edges (' +
        EDGES.map(k => previewDrawn?.[k]).join(', ') + ')');
      check(await until(([cand, edges]) => { const d = window.diag(); const r = d?.management?.extractionRacks;
        return d?.counts?.extractionRackPreview === 1 && d.counts.extractionRackPreviewRings === cand.trees.length && r?.preview &&
          edges.every(k => Math.abs(r.preview[k] - cand[k]) < 1e-3); }, [c, EDGES]),
        'the preview strip and its rings are DRAWN, the mesh spanning all four of the server\'s edges');
      await shot('03-preview');
      // N1: the preview belongs to the chooser. Leaving the Work Plan or switching lens takes it off the map.
      await page.locator('[data-pane-button="tree"]').first().click();
      check(await until(() => { const r = window.diag()?.management?.extractionRacks; return r && r.preview === null && r.previewRings.length === 0; }),
        'leaving the Work Plan clears the preview strip and rings');
      await openChooser();
      check(await page.locator('[data-rack-cut-selected]').count() === 0, 'back in the chooser, no position is still chosen');
      await choose(FIRST_RACK);
      await page.locator('[data-lens-btn="harvesting"]').click();
      check(await until(() => { const r = window.diag()?.management?.extractionRacks; return r && r.preview === null && r.previewRings.length === 0; }),
        'switching lens clears the preview strip and rings');
      await page.locator('[data-lens-btn="woodland"]').click();
      await openChooser();
      await choose(FIRST_RACK);
      stopAfter(4);
    }

    // ---- 5. Stage → pending orders; three destinations; €2,500 highlight on the quote -------------------------------------
    {
      const prior = await payload();
      const before = prior.view.planStateRevision;
      if (MUTATE === 'event-during-staging') {
        await page.route('**/api/multi/extraction-rack/stage', async (route) => {
          const response = await route.fetch();
          const json = await response.json();
          const v = (await call('api/multi/plan/approve', { fence: fenceOf(json.view) })).json.view;
          await call('api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey });
          await route.fulfill({ response, json });
        }, { times: 1 });
      }
      // Sync on the stage reply and the page going idle, not on the outcome, so a broken run reaches the checks below.
      const answered = page.waitForResponse(r => r.url().endsWith('/api/multi/extraction-rack/stage'));
      await click('#rack-cut-stage');
      await answered;
      await idle();
      await until(() => window.store.state.view.pending.length > 0);
      const p = await payload();
      const staged = p.economy.extractionRacks.staged;
      check(staged && p.view.pending.length === staged.expectedCount && staged.isComplete && !staged.approved && p.view.planStateRevision > before,
        'Add to Work Plan stages ' + (staged ? staged.expectedCount : 0) + ' ordinary Pending Fell orders; nothing is felled');
      check(p.view.events.length === (await payload()).view.events.length && !p.view.approved, 'staging executes nothing');
      // Counted BEFORE the click and after it: no work event and no felled tree.
      check(p.view.events.length === prior.view.events.length && livingCount(p) === livingCount(prior) && !p.view.approved,
        'staging executes nothing: ' + prior.view.events.length + ' work events and ' + livingCount(prior) + ' living trees, before and after');
      check(await isShown('[data-rack-cut-staged="pending"]'), 'the chooser VISIBLY says the rack is pending in the Work Plan');
      check(await until(() => window.diag()?.management?.extractionRacks?.staged != null), 'the 2.5D view marks the staged strip');
      check(await until(([s, edges]) => { const d = window.diag(); const r = d?.management?.extractionRacks?.staged;
        return Boolean(s) && d?.counts?.extractionRackStaged === 1 && r && edges.every(k => Math.abs(r[k] - s[k]) < 1e-3); }, [staged ?? null, EDGES]),
        'the staged strip is DRAWN, the mesh spanning the server\'s four edges');
      await page.locator('#pending-orders-summary').click();
      const first = p.view.pending[0];
      const row = page.locator('[data-disposition-row="' + first.treeId + '"]').first();
      await row.waitFor();
      const labels = await row.locator('[data-disposition-value]').evaluateAll(n => n.map(b => b.title || b.innerText));
      const buttonsShown = await row.locator('[data-disposition-value]').evaluateAll(n => n.every(b => window.__ccfShown(b)));
      check(buttonsShown && labels.length === 3 && labels[0] === 'Sell & Extract' && labels[1] === 'Keep for Own Use' && labels[2] === 'Leave as Fallen Deadwood' &&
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
      if (MUTATE === 'plan-fee-hidden') await page.evaluate(() => { document.querySelector('[data-metric="contractor"] .plan-metric-note').style.visibility = 'hidden'; });
      if (MUTATE === 'transparent-parent') await page.evaluate(() => { document.querySelector('[data-metric="contractor"]').parentElement.style.opacity = '0'; });
      const metric = { value: await shownText('[data-metric="contractor"] .plan-metric-value'), note: await shownText('[data-metric="contractor"] .plan-metric-note') };
      check(metric.value === econ.activeQuote.contractorHarvestCostDisplay &&
        metric.note === 'Minimum fee applied (' + econ.minimumHarvestFloorDisplay + ')',
        'the Work Plan VISIBLY shows the server\'s contractor cost and the minimum fee note (' + metric.value + ' · ' + metric.note + ')');
      check(await noHorizontalScroll(), 'Work Plan open: no horizontal scroll');
      const planText = (await isShown('#plan-sheet-body') ? await page.locator('#plan-sheet-body').evaluate(n => n.innerText + ' ' +
        [...n.querySelectorAll('[title]')].map(e => e.getAttribute('title')).join(' ')) : '');
      check(!LEAKS.test(planText) && /Extraction rack 34 m from the west edge/.test(planText),
        'Work Plan names the rack orders in plain words, no engine tags (' + (planText.match(LEAKS) || ['clean'])[0] + ')');
      await shot('04-staged');
      stopAfter(5);
    }

    // ---- 5b. Edit plan, the save / load choice warnings, then every page control that puts a removed rack tree back ----------
    // Review B1-B3 and round 2 (R2-1 to R2-3): each put-back keeps the felling choice the order had, the rack stays whole, and
    // the after-Load note and Approve question are true when shown and end once the player reviews or changes a choice.
    {
      const openPendingOrders = () => page.evaluate(() => {
        const d = document.getElementById('pending-orders-summary')?.closest('details');
        if (d) d.open = true;
      });
      const pendingIs = n => until(k => window.store.state.view.pending.length === k && !window.store.state.busy, n, 12000);
      const setChoice = async (id, value) => {
        await openPlan();
        await openPendingOrders();
        await page.locator('[data-disposition-tree="' + id + '"][data-disposition-value="' + value + '"]').first().click();
        await idle();
      };
      let p = await payload();
      const n = p.view.pending.length;
      const reason = p.view.pending[0].reason;
      const keepIds = Object.entries(choicesOf(p)).filter(([, d]) => d === 'KeepForUse').map(([id]) => id);
      const nameOf = id => page.evaluate(t => window.store.treeLabel(t), id);
      // B1: a mixed plan (Keep, Leave, Sell on the rack plus an ordinary thinning order kept for own use), approved, then Edit plan.
      const leave = p.view.pending.find(o => !keepIds.includes(o.treeId));
      await setChoice(leave.treeId, 'LeaveAsDeadwood');
      const area = p.view.areas[0];
      const thin = area.trees.find(t => t.isLiving && !area.cropTreeIds.includes(t.treeId) && !(area.habitatTreeIds ?? []).includes(t.treeId));
      await selectTree(thin.treeId);
      await click('#add-reference');
      await pendingIs(n + 1);
      await setChoice(thin.treeId, 'KeepForUse');
      p = await payload();
      const draftIds = JSON.stringify(p.view.pending.map(o => o.treeId).sort());
      const draftChoices = choicesOf(p);
      check(Object.keys(draftChoices).length === keepIds.length + 2 && draftChoices[leave.treeId] === 'LeaveAsDeadwood' && draftChoices[thin.treeId] === 'KeepForUse',
        'a mixed plan: the rack with Keep, Leave and Sell choices plus an ordinary thinning order kept for own use');
      await click('#approve');
      await noDialog('Approve a mixed plan');
      await page.waitForFunction(() => window.store.state.view.approved && !window.store.state.busy);
      await idle();
      await page.locator('#edit-approved:enabled').click();
      await noDialog('Edit plan');
      const returned = await until(k => !window.store.state.view.approved && window.store.state.view.pending.length === k && !window.store.state.busy, n + 1, 15000);
      await idle();
      p = await payload();
      const back = choicesOf(p);
      check(returned && !p.view.approved && JSON.stringify(p.view.pending.map(o => o.treeId).sort()) === draftIds &&
        p.view.pending.filter(o => o.reason === reason).length === n && p.economy.extractionRacks.staged?.isComplete === true,
        'Edit plan: every rack order and the thinning order are back in draft, and the rack is whole (' + p.view.pending.length + ' orders)');
      check(Object.keys(back).length === Object.keys(draftChoices).length && Object.entries(draftChoices).every(([id, d]) => back[id] === d),
        'Edit plan: every felling choice is back (' + Object.values(back).join(', ') + ')');
      await openPlan();
      await openPendingOrders();
      const pressedSel = '[data-disposition-tree="' + leave.treeId + '"][aria-pressed="true"]';
      const pressed = await isShown(pressedSel) ? await page.locator(pressedSel).first().getAttribute('data-disposition-value') : null;
      check(pressed === 'LeaveAsDeadwood', 'the Work Plan VISIBLY shows the restored Leave as Fallen Deadwood choice');
      await shot('04b-edit-plan');
      await selectTree(thin.treeId);
      await click('#insp-remove');
      await pendingIs(n);

      // B3 / R2-3 and R3-1: three rack trees taken out before saving: one Keep (re-added later with Fell this tree), one Leave
      // (later with Put back) and one Keep then marked H (later through the Habitat question). Before the save the server knows
      // each destination, and Put back would bring them back with no question.
      const outBeforeSave = keepIds[2];
      const habBeforeSave = keepIds[1];
      const outName = await nameOf(outBeforeSave);
      const habName = await nameOf(habBeforeSave);
      const leaveName = await nameOf(leave.treeId);
      for (const [id, left] of [[outBeforeSave, n - 1], [leave.treeId, n - 2], [habBeforeSave, n - 3]]) {
        await selectTree(id);
        await click('#insp-remove');
        await pendingIs(left);
      }
      await key('h');
      check(await until(id => window.store.state.view.areas.some(a => (a.habitatTreeIds ?? []).includes(id)), habBeforeSave), 'H marks a removed Keep tree as a Habitat Tree before saving');
      await openChooser();
      check(await isShown('[data-rack-cut-put-back="2"]') &&
        await shownText('[data-rack-cut-put-back-choices="0"]') === 'They come back with the felling choices they had.' &&
        await shownText('[data-rack-cut-held="1"]') === habName + ' is now kept as a Habitat Tree. Remove that mark first if you want the whole rack again.',
        'before saving: the partial rack note VISIBLY offers the two removed trees back with the choices they had and names the Habitat Tree');
      let staged = (await payload()).economy.extractionRacks.staged;
      const knownOf = (st, list, id) => (st[list] ?? []).find(t => t.treeId === id)?.knownDisposition ?? null;
      check(knownOf(staged, 'returnableTrees', outBeforeSave) === 'KeepForUse' && knownOf(staged, 'returnableTrees', leave.treeId) === 'LeaveAsDeadwood' &&
        knownOf(staged, 'heldTrees', habBeforeSave) === 'KeepForUse', 'before saving: the server knows each removed tree\'s destination (Keep, Leave, held Keep)');
      const econ = await economy();
      const nonSale = econ.activeQuote.harvestJob.stemDispositions.filter(d => d.disposition !== 'SellAndExtract').length;
      await click('#menu-open');
      await page.locator('#start-menu').waitFor();
      await click('#saves-open');
      await dialogIs('Saved games', 'saves-dialog', 'Saved games');
      const warnText = await shownText('#save-choices-warning') ?? '';
      check(nonSale === keepIds.length + 1 - 3 && nonSale > 0 && await page.locator('#save-choices-warning').getAttribute('data-save-choices') === String(nonSale) &&
        /Saves do not keep felling choices/.test(warnText) && warnText.includes(String(nonSale)),
        'before saving: a VISIBLE warning that the ' + nonSale + ' Keep / Leave choices are not kept');
      await shot('04d-save-warning');
      await page.locator('#save-slot').fill('s2-choices');
      await click('#save-do');
      await page.locator('#saves-status.ok').filter({ hasText: 'Saved "s2-choices"' }).waitFor();
      await click('#saves-close');
      await loadSlot('s2-choices');
      await sleep(800);
      p = await payload();
      staged = p.economy.extractionRacks.staged;
      check(p.view.pending.length === n - 3 && !p.view.approved && Object.keys(choicesOf(p)).length === 0,
        'after Load: every order is back as a draft and the server holds no felling choice');
      check(knownOf(staged, 'returnableTrees', outBeforeSave) === null && knownOf(staged, 'returnableTrees', leave.treeId) === null &&
        knownOf(staged, 'heldTrees', habBeforeSave) === null, 'after Load: the server no longer knows the removed trees\' destinations (save format unchanged)');
      await openPlan();
      check(await shownText('#plan-choices-reset') === CHOICES_RESET_TEXT, 'after Load: the Work Plan VISIBLY says every felling job is now Sell & Extract');
      await openChooser();
      check(await shownText('[data-rack-cut-put-back-choices="2"]') === 'Their earlier felling choices were not kept by the save, so you choose them before anything is put back.',
        'after Load: Put back says beforehand that the choices were not kept and will be asked for');
      await shot('04e-loaded-choices');
      await openPlan();
      const approveBefore = serverMarks(await payload());
      await click('#approve');
      const asked = await dialogAsks('Approve after the Load', { id: 'app-confirm-dialog', title: 'Approve with every felling job as Sell & Extract?',
        text: CHOICES_RESET_TEXT, buttons: ['Review choices first', 'Approve as shown'] }, approveBefore);
      check(asked.text === CHOICES_RESET_TEXT, 'the question says what the server holds: every felling job is Sell & Extract');
      await click('#app-confirm-cancel');
      await idle();
      p = await payload();
      check(!p.view.approved && await page.evaluate(() => document.getElementById('pending-orders-summary')?.closest('details')?.open === true),
        '"Review choices first" approves nothing and opens the pending orders');
      check(await shownText('#plan-choices-reset') === null, '"Review choices first" ends the after-Load note');
      // A second Load of the same save brings the note back; changing a felling choice ends it too.
      await click('#menu-open');
      await page.locator('#start-menu').waitFor();
      await loadSlot('s2-choices');
      await sleep(500);
      await openPlan();
      check(await shownText('#plan-choices-reset') === CHOICES_RESET_TEXT, 'a second Load: the note is back');
      await setChoice(keepIds[0], 'KeepForUse');
      check(await shownText('#plan-choices-reset') === null && choicesOf(await payload())[keepIds[0]] === 'KeepForUse',
        'setting a felling choice after the Load ends the note');

      // R3-1, the owner's regression: Fell this tree on the Keep tree taken out before saving. Before anything is sent the
      // page says the earlier choice was not kept and asks for it; Cancel changes nothing; the server then holds exactly the
      // destination confirmed; Approve → Execute (section 6) retains exactly the Keep volume.
      const choiceButtons = confirm => ['Cancel', confirm];
      const choiceText = name => name + ' goes back into the extraction rack. Its earlier felling choice was not kept by the save, so choose it now. ' +
        'Nothing is sent until you confirm.';
      const dialogChoice = name => ({ box: '#rack-choice-box', textSel: '#rack-choice-text', confirm: '#rack-choice-confirm',
        text: choiceText(name), legend: 'Felling choice for ' + name });
      let before = serverMarks(await payload());
      await selectTree(outBeforeSave);
      if (MUTATE === 'rack-choice-hidden') await page.evaluate(() => { document.getElementById('rack-choice-text').style.color = 'transparent'; });
      await click('#add-reference');
      const fellAsk = { id: 'rack-choice-dialog', title: 'Choose the felling choice for ' + outName, text: choiceText(outName),
        buttons: choiceButtons('Add to Fell Plan with this choice') };
      await dialogAsks('Fell this tree on a rack tree whose choice the save did not keep', fellAsk, before);
      await choiceAsks('Fell this tree on a rack tree whose choice the save did not keep', dialogChoice(outName), before);
      await shot('04f-rack-choice');
      await click('#rack-choice-cancel');
      await noDialog('Cancel the felling choice question');
      check(serverMarks(await payload()) === before && /Cancelled: nothing was sent/.test(await saidMatching(/Cancelled: nothing was sent/)),
        'Cancel sends nothing: the server is unchanged and the page says so');
      await selectTree(outBeforeSave);
      await click('#add-reference');
      await dialogAsks('Fell this tree again', fellAsk, before);
      await choiceAsks('Fell this tree again', dialogChoice(outName), before);
      await page.locator('#rack-choice-box [data-rack-choice-value="KeepForUse"]').check();
      check(await page.locator('#rack-choice-confirm').isEnabled(), 'choosing Keep for Own Use enables the confirm button');
      await click('#rack-choice-confirm');
      await noDialog('Confirm Keep for Own Use');
      await pendingIs(n - 2);
      await idle();
      p = await payload();
      check(p.view.pending.find(o => o.treeId === outBeforeSave)?.reason === reason && choicesOf(p)[outBeforeSave] === 'KeepForUse',
        'Fell this tree after the Load: the server holds the confirmed Keep for Own Use and the tree is back in the rack');
      check(/back in the extraction rack as pending, felling choice Keep for Own Use/.test(await saidMatching(/felling choice Keep for Own Use/)),
        'Fell this tree after the Load says Keep for Own Use');
      // Put back the Leave tree: the same question, answered with Leave as Fallen Deadwood.
      await openChooser();
      check(await shownText('[data-rack-cut-put-back-choices="1"]') === 'Its earlier felling choice was not kept by the save, so you choose it before anything is put back.',
        'after one is back: Put back says the remaining tree\'s choice will be asked for');
      before = serverMarks(await payload());
      await click('[data-rack-cut-put-back="1"]');
      await dialogAsks('Put back after the Load', { id: 'rack-choice-dialog', title: 'Choose the felling choice for ' + leaveName, text: choiceText(leaveName),
        buttons: choiceButtons('Put back with this choice') }, before);
      await choiceAsks('Put back after the Load', dialogChoice(leaveName), before);
      await page.locator('#rack-choice-box [data-rack-choice-value="LeaveAsDeadwood"]').check();
      await click('#rack-choice-confirm');
      await noDialog('Confirm Leave as Fallen Deadwood');
      await pendingIs(n - 1);
      await idle();
      p = await payload();
      check(p.view.pending.find(o => o.treeId === leave.treeId)?.reason === reason && choicesOf(p)[leave.treeId] === 'LeaveAsDeadwood',
        'Put back after the Load: the server holds the confirmed Leave as Fallen Deadwood');
      // The Habitat variant: the existing Habitat question carries the choice (asked once).
      before = serverMarks(await payload());
      await selectTree(habBeforeSave);
      if (MUTATE === 'habitat-heading-changed') await page.evaluate(() => { document.getElementById('habitat-fell-title').textContent = 'Fell this Habitat Tree?'; });
      await click('#add-reference');
      const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      await dialogAsks('Fell this tree on the Habitat Tree taken out before saving', { id: 'habitat-fell-dialog', title: 'Fell a Habitat Tree?',
        text: new RegExp('^' + esc(habName) + ' in .+ is a retained Habitat Tree\\. To add it to the Fell Plan, its Habitat designation is removed first\\. ' +
          'Nothing is cut until you approve and execute the Work Plan\\.$'), buttons: ['Keep it as a Habitat Tree', 'Remove designation and add to Fell Plan'] }, before);
      // R4-2 mutations: the Habitat question's timber wording changed, or a destination already chosen, after it opened.
      if (MUTATE === 'habitat-choice-changed') {
        await page.evaluate(() => { document.querySelector('#habitat-fell-choice [data-rack-choice-text]').textContent = 'Sell all the timber from this tree?'; });
      }
      if (MUTATE === 'habitat-choice-preselected') {
        await page.evaluate(() => { document.querySelector('#habitat-fell-choice [data-rack-choice-value="SellAndExtract"]').checked = true; });
      }
      await choiceAsks('the Habitat question carries the felling choice (asked once)', { box: '#habitat-fell-choice',
        textSel: '#habitat-fell-choice [data-rack-choice-text]', confirm: '#habitat-fell-confirm', text: choiceText(habName),
        legend: 'Felling choice for ' + habName }, before);
      await shot('04g-habitat-choice');
      await page.locator('#habitat-fell-choice [data-rack-choice-value="KeepForUse"]').check();
      await click('#habitat-fell-confirm');
      await pendingIs(n);
      await idle();
      p = await payload();
      check(p.view.pending.find(o => o.treeId === habBeforeSave)?.reason === reason && choicesOf(p)[habBeforeSave] === 'KeepForUse' &&
        !p.view.areas.some(a => (a.habitatTreeIds ?? []).includes(habBeforeSave)) && p.economy.extractionRacks.staged?.isComplete === true,
        'the Habitat variant: designation removed, the server holds the confirmed Keep for Own Use and the rack is whole');
      r3.keep = [outBeforeSave, habBeforeSave];
      // Any Keep tree not yet set again (none here: one was set above and two were confirmed in the questions).
      for (const id of keepIds) if (choicesOf(await payload())[id] !== 'KeepForUse') await setChoice(id, 'KeepForUse');
      p = await payload();
      check(keepIds.every(id => choicesOf(p)[id] === 'KeepForUse') && choicesOf(p)[leave.treeId] === 'LeaveAsDeadwood' && Object.keys(choicesOf(p)).length === 4,
        'the choices can be set again after the Load (3 Keep, 1 Leave)');

      // R2-1 / R2-2: every page control that puts a removed rack tree back. Each keeps the order's choice and the rack whole.
      const backIn = async (id, choice, label) => {
        await pendingIs(n);
        await idle();
        p = await payload();
        check(p.view.pending.find(o => o.treeId === id)?.reason === reason && (choicesOf(p)[id] ?? 'SellAndExtract') === choice &&
          p.view.pending.length === n && p.view.pending.every(o => o.reason === reason) && p.economy.extractionRacks.staged?.isComplete === true,
          label + ': back in the extraction rack with ' + choice + ', the rack whole');
        return saidMatching(/back in the extraction rack/i);
      };
      // a. Remove Fell Mark & Set as Crop Tree on a Keep tree: the chooser names the Crop Tree; Z puts the order back.
      const kept = keepIds[0];
      await selectTree(kept);
      await key('c');
      await page.locator('[data-focus-key="crop-conflict-fix"]').click();
      await until(id => window.store.state.view.areas.some(a => a.cropTreeIds.includes(id)) && !window.store.state.busy, kept);
      await idle();
      p = await payload();
      check(p.view.pending.length === n - 1 && p.economy.extractionRacks.staged?.isComplete === false, 'Remove Fell Mark & Set as Crop Tree: the rack is partial');
      await openChooser();
      check(await shownText('[data-rack-cut-held="1"]') === (await nameOf(kept)) + ' is now kept as a Crop Tree. Remove that mark first if you want the whole rack again.' &&
        await shownText('[data-rack-cut-put-back]') === null, 'the chooser names the Crop Tree that is really kept, and offers nothing to put back');
      await selectTree(kept);
      await key('z');
      let said = await backIn(kept, 'KeepForUse', 'Z after Set as Crop Tree');
      check(!(await payload()).view.areas.some(a => a.cropTreeIds.includes(kept)) && /back in the extraction rack as pending, felling choice Keep for Own Use/.test(said) &&
        /complete again/.test(said) && !LEAKS.test(said), 'Z takes the Crop mark off and says so in plain words (' + said.split('. ')[0] + ')');
      // b. The Habitat equivalent on the Leave tree: Remove from Fell Plan, H, then Z twice (the Habitat mark, then the order).
      await selectTree(leave.treeId);
      await click('#insp-remove');
      await pendingIs(n - 1);
      await key('h');
      const habOn = await until(id => window.store.state.view.areas.some(a => (a.habitatTreeIds ?? []).includes(id)), leave.treeId);
      await openChooser();
      check(habOn && await shownText('[data-rack-cut-held="1"]') === (await nameOf(leave.treeId)) + ' is now kept as a Habitat Tree. Remove that mark first if you want the whole rack again.',
        'the chooser names the Habitat Tree that is really kept');
      await selectTree(leave.treeId);
      await key('z');
      const habOff = await until(id => !window.store.state.view.areas.some(a => (a.habitatTreeIds ?? []).includes(id)), leave.treeId);
      await key('z');
      check(habOff, 'Z takes the Habitat mark off first');
      await backIn(leave.treeId, 'LeaveAsDeadwood', 'Habitat: Remove from Fell Plan, H, Z, Z');
      // c. R2-1: H on a removed Keep tree, then Fell this tree and confirm "Remove designation and add to Fell Plan".
      const habKeep = keepIds[1];
      await selectTree(habKeep);
      await click('#insp-remove');
      await pendingIs(n - 1);
      await key('h');
      check(await until(id => window.store.state.view.areas.some(a => (a.habitatTreeIds ?? []).includes(id)), habKeep), 'H marks the removed tree as a Habitat Tree');
      await selectTree(habKeep);
      const habKeepBefore = serverMarks(await payload());
      await click('#add-reference');
      const fellHab = await dialogAsks('Fell this tree on a Habitat Tree', { id: 'habitat-fell-dialog', title: 'Fell a Habitat Tree?',
        text: /^.+ in .+ is a retained Habitat Tree\. To add it to the Fell Plan, its Habitat designation is removed first\. Nothing is cut until you approve and execute the Work Plan\.$/,
        buttons: ['Keep it as a Habitat Tree', 'Remove designation and add to Fell Plan'] }, habKeepBefore);
      check(fellHab.id === 'habitat-fell-dialog' && fellHab.text.startsWith((await nameOf(habKeep)) + ' in ') && /retained Habitat Tree/.test(fellHab.text),
        'the Habitat question names the tree (' + fellHab.text.split('. ')[0] + ')');
      // R3-1: a destination known this session keeps today's behaviour: the question asks nothing more.
      await choiceAsks('a destination known this session', { box: '#habitat-fell-choice', confirm: '#habitat-fell-confirm', text: null }, habKeepBefore);
      await click('#habitat-fell-confirm');
      said = await backIn(habKeep, 'KeepForUse', 'Habitat designation removed and added to the Fell Plan');
      check(said.includes('Back in the extraction rack it was taken out of: ' + (await nameOf(habKeep)) + ' (Keep for Own Use).') &&
        said.includes('The extraction rack is complete again'), 'the Habitat confirm says the tree went back into the rack with its choice');
      // d. Fell this tree by hand on a removed Keep tree.
      const byHand = keepIds[2];
      await selectTree(byHand);
      await click('#insp-remove');
      await pendingIs(n - 1);
      await selectTree(byHand);
      await click('#add-reference');
      await noDialog('Fell this tree on a removed rack tree');
      said = await backIn(byHand, 'KeepForUse', 'Fell this tree by hand');
      check(/back in the extraction rack as pending, felling choice Keep for Own Use/.test(said), 'Fell this tree says it went back with Keep for Own Use');
      // e. A Crop Tree's competitor tick and Space on a removed Leave tree (the ordinary add sequence, pending/add).
      await selectTree(leave.treeId);
      await click('#insp-remove');
      await pendingIs(n - 1);
      p = await payload();
      const rackArea = p.view.areas.find(a => a.areaId === leave.areaId);
      const lt = rackArea.trees.find(t => t.treeId === leave.treeId);
      const busy = new Set([...p.view.pending.map(o => o.treeId), ...rackArea.cropTreeIds, ...(rackArea.habitatTreeIds ?? [])]);
      const near = rackArea.trees.filter(t => t.isLiving && t.treeId !== leave.treeId && !busy.has(t.treeId))
        .sort((a, b) => Math.hypot(a.xm - lt.xm, a.zm - lt.zm) - Math.hypot(b.xm - lt.xm, b.zm - lt.zm)).slice(0, 6);
      let crop = null, rank = 0;
      for (const t of near) {
        await selectTree(t.treeId);
        await key('c');
        await until(id => window.store.state.competition?.report?.targetTreeId === id && !window.store.state.busy, t.treeId, 10000);
        rank = await page.evaluate(id => (window.store.state.competition?.report?.topFive ?? []).findIndex(c => c.treeId === id) + 1, leave.treeId);
        if (rank > 0) { crop = t.treeId; break; }
        await key('c'); // not a competitor of this one: take its Crop mark off again
        await until(id => !window.store.state.view.areas.some(a => a.cropTreeIds.includes(id)) && !window.store.state.busy, t.treeId);
      }
      check(crop !== null, 'a nearby Crop Tree lists the removed rack tree among its competitors (rank ' + rank + ')');
      if (crop) {
        await key(String(rank));
        await key(' ');
        said = await backIn(leave.treeId, 'LeaveAsDeadwood', 'a competitor tick and Space');
        check(said.includes('Back in the extraction rack it was taken out of: ' + (await nameOf(leave.treeId)) + ' (Leave as Deadwood).'),
          'the competitor add says the tree went back into the rack with its choice (' + said.slice(0, 160) + ')');
        await selectTree(crop);
        await key('c');
        check(await until(id => !window.store.state.view.areas.some(a => a.cropTreeIds.includes(id)) && !window.store.state.busy, crop), 'the helper Crop Tree mark is taken off again');
      }
      // f. Put back: two trees taken out (one Keep, one Sell), one button, each with its own choice.
      p = await payload();
      const sell = p.view.pending.find(o => !(o.treeId in choicesOf(p)));
      for (const id of [kept, sell.treeId]) { await selectTree(id); await click('#insp-remove'); await idle(); }
      await pendingIs(n - 2);
      await openChooser();
      check(await isShown('[data-rack-cut-put-back="2"]') &&
        await shownText('[data-rack-cut-put-back-choices="0"]') === 'They come back with the felling choices they had.',
        'the partial rack note VISIBLY offers both removed trees back with the choices they had');
      await shot('04c-partial-put-back');
      await click('[data-rack-cut-put-back="2"]');
      said = await backIn(kept, 'KeepForUse', 'Put back (two trees)');
      check((choicesOf(await payload())[sell.treeId] ?? 'SellAndExtract') === 'SellAndExtract' &&
        /felling choices: (1 Keep for Own Use, 1 Sell & Extract|1 Sell & Extract, 1 Keep for Own Use)/.test(said),
        'Put back returns both trees with their own choices and says which (' + (said.match(/felling choices: [^)]*/) || [''])[0] + ')');
    }

    // ---- 6. Approve → Execute → cleared strip; retained m³ and the ledger ---------------------------------------------------
    {
      const before = await payload();
      const cashBefore = before.economy.cashBalanceDisplay;
      const job = before.economy.activeQuote.harvestJob;
      const keepVolume = job.stemDispositions.filter(d => d.disposition === 'KeepForUse').reduce((v, d) => v + d.stemVolumeCm3, 0);
      const felling = before.view.pending.length;
      check(job.retainedStemVolumeCm3 === keepVolume && keepVolume > 0 && job.stemDispositions.filter(d => d.disposition === 'LeaveAsDeadwood').length === 1,
        'the quote retains exactly the Keep for Own Use volume and leaves one stem as deadwood');
      check(r3.keep.length === 2 && r3.keep.every(id => job.stemDispositions.find(d => d.treeId === id)?.disposition === 'KeepForUse'),
        'R3-1: the quote keeps both trees whose destination was confirmed after the Load (Fell this tree and the Habitat question)');
      // No question on this Approve: the note ended when the choices were reviewed and set again (R2-3).
      await approveAndExecute();
      const p = await payload();
      const racks = p.economy.extractionRacks;
      check(racks.executed.length === 1 && racks.executed[0].centreXM === FIRST_RACK && racks.executed[0].fellCount === felling && !racks.staged,
        'Execute records the extraction rack ' + FIRST_RACK + ' m from the west edge with all ' + felling + ' trees');
      check(livingCount(p) === livingCount(before) - felling, 'Execute fells every tree of the rack (' + felling + ')');
      check(p.economy.retainedTimber.retainedTimberCm3 - before.economy.retainedTimber.retainedTimberCm3 === keepVolume,
        'Execute retains exactly the Keep for Own Use volume (' + keepVolume + ' cm³)');
      check(await until(() => window.diag()?.management?.extractionRacks?.executed?.length === 1), 'the 2.5D view draws the cleared strip from engine state');
      check(await cutStripDrawn(racks.executed[0]), 'the cleared strip is DRAWN, the mesh spanning the server\'s four edges');
      const strip = await moneyStrip();
      check(strip.cash === p.economy.cashBalanceDisplay && strip.cash !== cashBefore, 'cash after Execute is the server\'s (' + strip.cash + ')');
      check(strip.retained === p.economy.retainedTimber.volumeDisplay && p.economy.retainedTimber.volumeDisplay !== '0.000 m³',
        'retained timber is the engine\'s (' + strip.retained + ')');
      await openChooser();
      const text = await shownText('#rack-cut') ?? '';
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
      const cardText = ok ? await shownText('[data-history-section="financial-ledger"]') ?? '' : '';
      const rows = ledger.economyHistory?.ledger ?? ledger.ledger ?? [];
      check(ok && /Financial Ledger — Year/.test(cardText) && rows.length > 0 && rows.every(r => cardText.includes(r.categoryLabel)),
        'History shows the financial ledger with the server\'s recorded entries (' + rows.length + ')');
      check(ok && rows.every(r => cardText.includes(r.cashDeltaDisplay)), 'History shows each ledger entry\'s server amount (' +
        rows.map(r => r.cashDeltaDisplay).join(', ') + ')');
      const detail = await page.locator('#history-drawer').innerText();
      check(!LEAKS.test(detail), 'History detail: no engine tags (' + (detail.match(LEAKS) || ['clean'])[0] + ')');
      await card.scrollIntoViewIfNeeded().catch(() => {});
      await shot('06-history');
      await click('#history-close');
      stopAfter(6);
    }

    // ---- 7. Refusals ------------------------------------------------------------------------------------------------------------
    // 7a. Too close to the cut rack (46 m is 12 m from 34 m).
    {
      const o = await options();
      const c = candidateOf(o, 46);
      await openChooser();
      await choose(46);
      const reason = await shownText('[data-rack-cut-reason]') ?? '';
      check(c.allowed === false && reason.startsWith(c.reason) && await page.locator('#rack-cut-stage').isDisabled(),
        'too close to an existing rack: refused in plain words (' + reason + ')');
      check(!LEAKS.test(reason), 'refusal copy has no internal ids');
      if (MUTATE === 'spacing-hidden') await page.evaluate(() => { const n = document.querySelector('[data-rack-cut-spacing] dd'); if (n) n.textContent = ''; });
      const spacingShown = await shownText('[data-rack-cut-spacing] dd');
      check(Boolean(c.spacingAdvice) && spacingShown === c.spacingAdvice, 'too close: the visible spacing advice is the server\'s (' + spacingShown + ')');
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
      const reason = await shownText('[data-rack-cut-reason]') ?? '';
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
      const note = await shownText('[data-rack-cut-plan-note]');
      const o = await options();
      check(note === o.planNote && o.sections.flatMap(s => s.candidates).every(c => !c.allowed), 'a non-empty Work Plan: every position refused, said plainly (' + note + ')');
      await choose(50);
      check(await page.locator('#rack-cut-stage').isDisabled(), 'a non-empty Work Plan: Add to Work Plan is disabled');
      // N8: Advance Year names this woodland's real rack count, heading and button included. Keep orders changes nothing.
      const racks = p.view.areas.length;
      const year = p.view.source.ecologicalYear;
      check(racks >= 3 && await page.evaluate(() => document.getElementById('advance-sub').textContent) ===
        ' · Advance one ecological year (all ' + racks + ' racks) · does not execute work', 'N8: the Advance Year label names all ' + racks + ' racks');
      let before = serverMarks(await payload());
      await click('#advance');
      await dialogAsks('Advance Year with work in the plan', { id: 'consent-dialog', title: 'Advance one ecological year (all ' + racks + ' racks)',
        text: 'The Work Plan has unexecuted work. Advancing the year needs your explicit choice; cancelling removes ALL pending and approved orders in ALL ' +
          racks + ' RACKS and executes nothing.', buttons: ['Keep orders — stay in Year ' + year, 'Cancel ALL unexecuted work in all ' + racks + ' racks and advance one year'] }, before);
      await click('#consent-keep');
      await noDialog('Keep orders');
      check(serverMarks(await payload()) === before, 'Keep orders: nothing changed on the server');
      // N6: a Load brings the note for the order it restored; once that order is gone, newly staged work never brings it back.
      await saveSlot('s2-n6');
      await click('#menu-open');
      await page.locator('#start-menu').waitFor();
      await loadSlot('s2-n6');
      await sleep(500);
      await openPlan();
      check(await shownText('#plan-choices-reset') === CHOICES_RESET_TEXT, 'N6 set-up: after the Load the note shows for the restored order');
      await selectTree(free.treeId);
      await click('#insp-remove');
      await page.waitForFunction(() => window.store.state.view.pending.length === 0 && !window.store.state.busy);
      const loaded = await payload();
      const a0 = loaded.view.areas[0];
      const fresh = a0.trees.find(t => t.isLiving && t.treeId !== free.treeId && !a0.cropTreeIds.includes(t.treeId) && !(a0.habitatTreeIds ?? []).includes(t.treeId));
      await selectTree(fresh.treeId);
      await click('#add-reference');
      await noDialog('Fell this tree on an ordinary tree after the Load');
      await page.waitForFunction(() => window.store.state.view.pending.length === 1 && !window.store.state.busy);
      await idle();
      await openPlan();
      check(await shownText('#plan-choices-reset') === null && (await payload()).view.pending[0].treeId === fresh.treeId,
        'N6: with the loaded order gone, newly staged work shows no load warning');
      await selectTree(fresh.treeId);
      await click('#insp-remove');
      await page.waitForFunction(() => window.store.state.view.pending.length === 0 && !window.store.state.busy);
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
      const alert = await shownText('#alert') ?? '';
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
      // The page answers the lock with its 3D-walk dialog over everything (round 3: the stricter helper showed that the alert
      // behind it is covered). That dialog is asserted exactly; it is never clicked: unlocking from outside closes it.
      const walk = await dialogAsks('Add to Work Plan while a 3D walk holds the woodland', { id: 'walk-dialog',
        title: /^(Walking|Opening) (the woodland|Rack \d) in 3D…$/, text: /^(Press Esc \(or F10\) → Return to Management when finished\.|The 3D view is opening\. You can cancel at any time\.)$/,
        buttons: ['Unlock & Cancel Walk'] });
      check(p.view.pending.length === 0 && !LEAKS.test(walk.title + walk.text), 'walk lock: nothing staged, and the page VISIBLY says a 3D walk holds the woodland (' + walk.title + ')');
      const direct = await call('api/multi/extraction-rack/stage', { fence: fenceOf(p.view), centreXM: 50 }, null);
      check(direct.status === 423 || direct.status === 409, 'walk lock: the stage route itself refuses (' + direct.status + ')');
      await bridge('unlock', { leaseId });
      check(await until(() => !document.querySelector('dialog[open]'), null, 15000), 'unlocking the walk closes its dialog');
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
    // 7f2. N4: removing the last order of a staged rack promises no undo; Z then puts nothing back and the server refuses nothing.
    {
      await openChooser();
      await choose(50);
      await click('#rack-cut-stage');
      await page.waitForFunction(() => window.store.state.view.pending.length > 0);
      await idle();
      let p = await payload();
      for (const o of p.view.pending.slice(1)) {
        p = await payload();
        await call('api/multi/pending/remove', { fence: fenceOf(p.view), areaId: o.areaId, treeId: o.treeId });
      }
      await page.locator('#reread').evaluate(b => b.click());
      await page.waitForFunction(() => window.store.state.view.pending.length === 1);
      await idle();
      const last = (await payload()).view.pending[0];
      await selectTree(last.treeId);
      await click('#insp-remove');
      await page.waitForFunction(() => window.store.state.view.pending.length === 0 && !window.store.state.busy);
      const said = await saidMatching(/It was the last tree/);
      check(said.includes('It was the last tree of the extraction rack, so no extraction rack is in your Work Plan now and this cannot be undone.') &&
        said.includes('choose its position again under Cut New Extraction Rack') && !/Press Z/.test(said),
        'the last rack order removed: the message promises no undo and says how to choose the rack again');
      await key('z');
      const undoSaid = await saidMatching(/Nothing to undo/);
      p = await payload();
      check(p.view.pending.length === 0 && !p.economy.extractionRacks.staged && /Nothing to undo/.test(undoSaid),
        'Z after the last rack order: nothing is put back and no request is refused (' + (await announced()).split('. ')[0] + ')');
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
      const note = await shownText('[data-rack-cut-staged="partial"]') ?? '';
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
      const reason = await shownText('[data-rack-cut-reason]') ?? '';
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
      await noDialog('Advance Year with an empty Work Plan');
      await page.waitForFunction(y => window.store.state.view.source.ecologicalYear === y + 1 && !window.store.state.busy, yearBefore);
      await idle();
      await sleep(1500);
      check(await until(() => { const r = window.diag()?.management?.extractionRacks; return r && r.preview === null && r.previewRings.length === 0; }),
        'advancing the year clears the blocked position\'s preview strip and rings');
      const p = await payload();
      const dl = p.stage4.deadwoodLifecycle;
      // The engine's own deadwood records: a natural death that still stands is a snag.
      const standing = p.stage4.areas.flatMap(a => (a.canopy?.fallenDeadwood ?? []).filter(d => d.life?.posture === 'Standing'));
      check(dl.woodland.standingCount > 0, 'the engine reports ' + dl.woodland.standingCount + ' standing snags after a year of natural deaths');
      await click('[data-lens-btn="habitat"]');
      const card = await shownText('[data-extension-slot="standing-deadwood"]') ?? '';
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
      check(markers.length > 0 && await page.evaluate(n => window.diag()?.counts?.snagMarkers === n, markers.length),
        'the snag markers are DRAWN (one ring per reported snag)');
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
        const chip = await shownText('#insp-chip[data-standing-snag]') ?? '';
        const facts = await page.locator('#insp-facts').evaluate(n => n.textContent).catch(() => ''); // inside the folded Tree record
        check(/^Standing snag/.test(chip) && /Cause of death/.test(facts) && facts.includes(dl.postureLabels.Standing),
          'Tree Inspector names the engine\'s standing snag (' + chip + ')');
        await shot('12-snag-inspector');
      }
      await click('[data-lens-btn="woodland"]');
      check(await until(() => window.diag()?.management?.snagMarkers == null), 'snag markers leave with the Habitat lens');
      stopAfter(8);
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
      check(await cutStripDrawn(p.economy.extractionRacks.executed[0]), 'reload: the cleared strip is DRAWN with the server\'s four edges');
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
      check(await cutStripDrawn(p.economy.extractionRacks.executed[0]), 'fresh server + Load: the cleared strip is DRAWN with the server\'s four edges');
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
      await noDialog('Start Scenario 1');
      await page.waitForFunction(() => window.store.state.recipe && window.store.state.recipe.presetId !== 'working-mixed-forest-v1' && !window.store.state.busy, null, { timeout: 60000 });
      await idle();
      const p = await payload();
      const money = await page.evaluate(() => ['status-cash', 'status-hours', 'status-retained', 'economy-strip', 'rack-cut'].some(id =>
        window.__ccfShown(document.getElementById(id)) || document.getElementById(id)?.getClientRects().length > 0));
      check(p.economyEnabled === false && !p.economy?.extractionRacks && !money, 'Scenario 1: Money off, no money strip and no extraction rack chooser');
      const s1Sub = await page.evaluate(() => document.getElementById('advance-sub').textContent);
      check(p.view.areas.length === 2 && s1Sub === ' · Advance one ecological year (both racks) · does not execute work',
        'N8: Scenario 1 keeps its two-rack Advance Year wording exactly (' + s1Sub + ')');
      await shot('14-scenario-one');
      // A recorded year (an outside Advance Year, after the screen checks) carries the History disclosures.
      const advanced = await call('api/multi/year/advance', { fence: fenceOf(p.view), consentToCancelWork: false });
      const year = await call('api/multi/history/year', { fence: fenceOf(advanced.json.view), year: p.view.source.ecologicalYear }, null);
      const ledger = JSON.stringify(year.json).match(/"fieldKey":"FinancialLedger"[^}]*/);
      check(ledger && /NOT RECORDED|NotRecorded/i.test(ledger[0]), 'Scenario 1: the financial ledger is NOT RECORDED');
    }

    // ---- 11. R2-3: in any other Money-on woodland there is no save warning, no after-Load note and no Approve question ---------
    {
      const OTHER = 'fm-064-sitka-edge-broadleaves-v1';
      // The set-up is written from outside the page (a second writer), so a read the page has in flight can be refused as
      // stale (409) until it re-reads; that refusal is expected here, as in 7d.
      expectRefusal = true;
      await call('api/multi/woodland/new', { fence: await fence(), choice: 'preset', presetId: OTHER, economyEnabled: true, confirmDiscardUnsaved: true });
      await page.locator('#reread').evaluate(b => b.click());
      await page.waitForFunction(o => window.store.state.recipe?.presetId === o && !window.store.state.busy, OTHER);
      await idle();
      let p = await payload();
      const area = p.view.areas[0];
      const t = area.trees.find(x => x.isLiving && !area.cropTreeIds.includes(x.treeId));
      const added = await call('api/multi/pending/add', { fence: fenceOf(p.view), areaId: area.areaId, treeId: t.treeId, reason: 'Thinning' });
      await call('api/multi/economy/disposition', { fence: fenceOf(added.json.view), areaId: area.areaId, treeId: t.treeId, disposition: 'KeepForUse' });
      await page.locator('#reread').evaluate(b => b.click());
      await page.waitForFunction(() => window.store.state.view.pending.length === 1 && !window.store.state.busy);
      await idle();
      await sleep(800);
      expectRefusal = false;
      p = await payload();
      check(p.economyEnabled === true && !p.economy.extractionRacks && choicesOf(p)[t.treeId] === 'KeepForUse',
        'another Money-on woodland with a Keep for Own Use order');
      await click('#menu-open');
      await page.locator('#start-menu').waitFor();
      await click('#saves-open');
      await dialogIs('Saved games', 'saves-dialog', 'Saved games');
      check(await shownText('#save-choices-warning') === null, 'another Money-on woodland: no save warning');
      await page.locator('#save-slot').fill('s2-other');
      await click('#save-do');
      await page.locator('#saves-status.ok').filter({ hasText: 'Saved "s2-other"' }).waitFor();
      await click('#saves-close');
      await loadSlot('s2-other', OTHER);
      await sleep(500);
      await openPlan();
      const alerts = await page.locator('#alert').innerText().catch(() => '');
      check(await shownText('#plan-choices-reset') === null && !/Saves do not keep felling choices/.test(alerts),
        'another Money-on woodland: no after-Load note or message');
      await click('#approve');
      await noDialog('Approve in another Money-on woodland');
      check(await until(() => Boolean(window.store.state.view.approved) && !window.store.state.busy), 'another Money-on woodland: Approve approves at once');
    }

    check(errors.length === 0, 'zero console, page, 404 and CSP errors');
    if (errors.length) console.error('errors seen:', errors.map(redact).slice(0, 10));
  } catch (error) {
    if (error instanceof StopEarly) {
      results.stopped = error.message;
      console.log(error.message);
    } else {
    if (page) await shot('failure').catch(() => {});
    results.failed.push('aborted: ' + redact(error.message).split('\n')[0]);
    console.error('ABORTED', redact(error.message).split('\n').slice(0, 8).join('\n'));
    if (errors.length) console.error('errors seen:', errors.map(redact).slice(0, 10));
    }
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
    const { passed, failed, stopped } = await run(output, w, h);
    console.log('s2-playable-screen ' + size + ': ' + passed + ' passed, ' + failed.length + ' failed' + (MUTATE ? ' (mutation ' + MUTATE + ')' : '') +
      (stopped ? ' (' + stopped + ')' : ''));
    for (const label of failed) console.log('  failed: ' + label);
    failures += failed.length;
  }
  if (failures) process.exitCode = 1;
}
