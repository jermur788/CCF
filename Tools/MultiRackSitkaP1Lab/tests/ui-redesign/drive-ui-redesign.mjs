// CCF-2D-UI-REDESIGN-20261202 (spec multi-2d-ui-redesign-v1): targeted real-server browser checks.
// Drives Playwright Chromium against a running /multi server (real engine, disposable state) at one viewport and prints
// "PASS [id] ..." / "FAIL [id] ..." gate lines plus a JSON summary. Screenshots go to --out (must be outside the repository).
// Usage: node drive-ui-redesign.mjs --url <server>/multi --out <dir> --viewport 1920x1080 [--phases plan,history,tutorial,deadwood]
// Environment: PLAYWRIGHT_MODULE (path to playwright's index.mjs), CHROMIUM (browser executable).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CURRENT_PLAN_READS, NO_EXECUTE_MODAL, NO_EXECUTE_MODAL_LABEL } from '../shared/direct-execute.mjs';
import { defaultAngleBackend, defaultChromiumExecutable, noOverflowExpr, withFreshServer } from '../shared/chromium-boot.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? acc.concat([[a.slice(2), all[i + 1]]]) : acc), []));
let url = args.url || null;
const out = args.out || process.argv[2];
const [W, H] = (args.viewport || '1920x1080').split('x').map(Number);
const phases = (args.phases || 'plan,history,tutorial,deadwood').split(',');
if (!out) { console.error('usage: [--url <multi url>] --out <dir> [--viewport 1920x1080] [--phases plan,history,tutorial,deadwood]'); process.exit(64); }
mkdirSync(out, { recursive: true });
const tag = W + 'x' + H;
// Repair 1 (F-003): every console entry and every HTTP error is recorded verbatim with its time. Deliberate negative probes
// (stale / foreign fences) open an "expected 409" window; only a 409 inside such a window is classified EXPECTED.
const summary = { viewport: tag, startedUtc: new Date().toISOString(), gates: [], notes: [], console: [], network: [], screenshots: [], expected409Windows: [], requests: [], draftRestores: [] };
const expectWindows = summary.expected409Windows;
// kind '409': a deliberate stale/foreign-fence refusal; kind 'abort': a request the harness aborts on purpose (F-005 retry tests).
async function expectedWindow(name, kind, fn) {
  const w = { name, kind, start: Date.now(), end: null };
  expectWindows.push(w);
  try { return await fn(); } finally { await new Promise((r) => setTimeout(r, 400)); w.end = Date.now(); }
}
const expected409 = (name, fn) => expectedWindow(name, '409', fn);
const inWindow = (t) => expectWindows.find((w) => t >= w.start && t <= (w.end || Date.now()) + 600) || null;
const consoleExpected = (w, text) => Boolean(w) && (w.kind === '409' ? /status of 409/.test(text) : /net::ERR_FAILED/.test(text));
let failures = 0;
const gate = (id, name, ok, detail) => {
  summary.gates.push({ id, name, ok: Boolean(ok), detail });
  if (!ok) failures++;
  console.log((ok ? 'PASS' : 'FAIL') + ' [' + tag + ' ' + id + '] ' + name + (detail ? ' — ' + detail : ''));
};
const note = (text) => { summary.notes.push(text); console.log('INFO [' + tag + '] ' + text); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  executablePath: defaultChromiumExecutable(), headless: true, chromiumSandbox: true,
  args: ['--use-gl=angle', '--use-angle=' + defaultAngleBackend(), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const SEED_NONE = `(() => { try {
  if (!window.__ccfContextSeeded) {
    window.__ccfContextSeeded = true;
    localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify({ schemaVersion: 1, opening: 'none', activeLessonId: null, lessons: {}, simplifyOverride: false }));
  }
  localStorage.setItem('ccf.multi.demo1.builder-unlock.v1', 'scenario-1-complete');
} catch {} })();`;
const SEED_CLEAN = `(() => { try {
  if (!sessionStorage.getItem('ccf.test.clean')) {
    sessionStorage.setItem('ccf.test.clean', '1');
    localStorage.removeItem('ccf.multi.tutorial.v1');
  }
} catch {} })();`;

async function newPage(seedNone) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await context.addInitScript(seedNone ? SEED_NONE : SEED_CLEAN);
  const page = await context.newPage();
  const red = (u) => u.replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/');
  page.on('console', (m) => { if (m.type() === 'error') { const t = Date.now(); const w = inWindow(t); summary.console.push({ t, text: m.text(), at: red(page.url()), window: consoleExpected(w, m.text()) ? w.name : null }); } });
  page.on('pageerror', (e) => summary.console.push({ t: Date.now(), text: 'pageerror: ' + e.message, window: null }));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith('data:')) summary.requests.push(red(u)); });
  page.on('requestfailed', (r) => { const t = Date.now(); const w = inWindow(t); summary.network.push({ t, url: red(r.url()), failure: r.failure() && r.failure().errorText, window: w && w.kind === 'abort' ? w.name : null }); });
  page.on('response', (r) => { if (r.status() >= 400) { const t = Date.now(); const w = inWindow(t); summary.network.push({ t, url: red(r.url()), status: r.status(), window: w && w.kind === '409' && r.status() === 409 ? w.name : null }); } });
  // Projection, pruning and inspector requests share a revision with the next write.
  // Wait for their bodies and the following paint without masking any failed requests.
  // Each return to draft sends multiple writes from a single click. Record
  // request order and plan revisions, without storing session keys or bodies.
  const restoreRequests = new WeakMap();
  let restore = null;
  const traceRestore = name => { restore = name; };
  page.on('response', response => {
    const row = restoreRequests.get(response.request());
    if (row) {
      row.status = response.status();
      row.received = Date.now();
      if (row.status >= 400) note('Return to draft HTTP error ' + JSON.stringify(row));
    }
  });
  const active = new Set();
  let started = 0;
  page.on('request', request => {
    if (request.url().includes('/api/multi/')) {
      if (restore) {
        const revision = request.postDataJSON()?.fence?.planStateRevision;
        const row = { action: restore, path: request.url().split('/api/multi/')[1], revision, sent: Date.now() };
        restoreRequests.set(request, row);
        summary.draftRestores.push(row);
      }
      active.add(request);
      started++;
    }
  });
  page.on('requestfinished', request => active.delete(request));
  page.on('requestfailed', request => active.delete(request));
  async function settleReads() {
    const end = Date.now() + 45000;
    while (Date.now() < end) {
      const before = started;
      if (!active.size) {
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        if (before === started && !active.size) return;
      }
      await sleep(50);
    }
    throw new Error('Pending page requests: ' + [...active].map(r => red(r.url())).join(', '));
  }
  return { context, page, settleReads, traceRestore };
}
const shot = async (page, name) => {
  const file = join(out, tag + '-' + name + '.png');
  await page.screenshot({ path: file });
  summary.screenshots.push(file);
  return file;
};
// Same-origin fetch from inside the page (the server's Origin guard needs the page origin).
const api = (page, path, body) => page.evaluate(async ([p, b]) => {
  const r = await fetch(p, b == null ? { cache: 'no-store' } : { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  let payload = null; try { payload = await r.json(); } catch {}
  return { status: r.status, payload };
}, [path, body]);
const view = async (page) => (await api(page, 'api/multi/view')).payload.view;
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
const STORE = `(await import(new URL('multi/store.js', location.href).href))`;
const storeEval = (page, body) => page.evaluate(new Function('return (async () => { const st = ' + STORE + '; ' + body + ' })();'));
async function waitReady(page, what, afterNavigation = true) {
  if (afterNavigation) {
    for (let i = 0; i < 3; i++) {
      const button = i === 2 ? 'begin' : 'next';
      await page.click(`#intro-screen [data-intro-page="${i}"] [data-intro-${button}]`);
    }
    await page.click('#start-resume');
  }
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#view25d-host canvas');
    return document.getElementById('start-menu').hidden && canvas?.clientWidth > 100 && canvas.clientHeight > 100 &&
      Boolean(canvas.getContext('webgl2')) && !document.documentElement.classList.contains('busy');
  }, null, { timeout: 45000 }).catch((error) => { throw new Error(what + ': map not drawn', { cause: error }); });
}
async function newWoodland(page, body) {
  const v = await view(page);
  const made = await api(page, 'api/multi/woodland/new', { ...body, fence: fenceOf(v), confirmDiscardUnsaved: true });
  if (made.status !== 200) throw new Error('woodland/new HTTP ' + made.status + ' ' + JSON.stringify(made.payload).slice(0, 200));
  await page.goto(url);
  await waitReady(page, 'new woodland');
  return made.payload.view;
}
const STARTER_RECIPE = { widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 };
async function queueFells(page, perArea, reason) {
  let v = await view(page);
  const queued = [];
  for (const area of v.areas) {
    const crops = new Set(area.cropTreeIds || []);
    // Never re-propose a tree that is already pending or approved (that would be a deliberate refusal, not setup).
    const planned = new Set([...v.pending, ...(v.approved ? v.approved.orders : [])].map((o) => o.areaId + '/' + o.treeId));
    const candidates = area.trees.filter((t) => t.isLiving && !crops.has(t.treeId) && !planned.has(area.areaId + '/' + t.treeId)).sort((a, b) => b.dbhCm - a.dbhCm);
    let n = 0;
    for (const t of candidates) {
      if (n >= perArea) break;
      const r = await api(page, 'api/multi/pending/add', { fence: fenceOf(v), areaId: area.areaId, treeId: t.treeId, reason });
      v = r.payload && r.payload.view ? r.payload.view : await view(page);
      if (r.status === 200) { n++; queued.push({ areaId: area.areaId, treeId: t.treeId }); }
    }
  }
  return queued;
}
async function planSnapshot(page) {
  const v = await view(page);
  const econ = (await api(page, 'api/multi/economy/view')).payload;
  return JSON.stringify({ rev: v.planStateRevision, src: v.source, pending: v.pending.map((o) => o.areaId + '/' + o.treeId), approved: v.approved ? v.approved.planId : null,
    cash: econ && econ.economy ? econ.economy.cashBalanceDisplay : (econ ? econ.cashBalanceDisplay : null) });
}
const waitForCompetition = (page) => page.waitForFunction(async () => {
  const { state: s } = await import(new URL('multi/store.js', location.href));
  const { competitionTag } = await import(new URL('multi/panels/fell-draft.js', location.href));
  return !s.busy && !s.lock && !s.batch && s.competition && s.competitionTag === competitionTag();
}, null, { timeout: 30000 });
const selectTreeViaQuickId = async (page, treeId) => {
  const label = await storeEval(page, `return st.treeLabel(${JSON.stringify(treeId)});`);
  await page.click('[data-pane-button="tree"]');
  await page.fill('#quick-id', label);
  await page.press('#quick-id', 'Enter');
  await page.waitForFunction(async (id) => (await import(new URL('multi/store.js', location.href).href)).selectedId() === id, treeId, { timeout: 10000 });
  await waitForCompetition(page);
};
async function openPlan(page) {
  await page.click('[data-pane-button="plan"]');
  await page.waitForFunction(() => document.body.getAttribute('data-plan-overlay') === 'open', null, { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]') !== null, null, { timeout: 10000 });
  const collapsed = await page.evaluate(() => {
    const d = document.querySelector('.work-plan-orders-collapse');
    const s = document.getElementById('pending-orders-summary');
    return Boolean(d && !d.open && s && s.getBoundingClientRect().height > 0);
  });
  if (collapsed) await page.click('#pending-orders-summary');
  await sleep(600);
}

// ---------------------------------------------------------------- Work Plan (R1–R6) ----------------------------------------
async function phasePlan() {
  const { context, page, settleReads, traceRestore } = await newPage(true);
  try {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: true });
    const queued = await queueFells(page, 7, 'ui-redesign check: fourteen-tree plan');
    note('queued ' + queued.length + ' pending Fell orders across ' + new Set(queued.map((q) => q.areaId)).size + ' racks');
    await page.goto(url);
    await waitReady(page, 'woodland with 14 pending');
    const before = await planSnapshot(page);
    await openPlan(page);
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 10000 });
    const geo = await page.evaluate(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right }; };
      const pane = document.getElementById('pane-plan');
      const body = document.getElementById('plan-sheet-body');
      const rows = [...document.querySelectorAll('#pending-areas tr[data-plan-row]')];
      const bodyBox = body.getBoundingClientRect();
      const rowsInView = rows.filter((row) => { const b = row.getBoundingClientRect(); return b.top >= bodyBox.top - 1 && b.bottom <= bodyBox.bottom + 1; }).length;
      const bar = document.querySelector('.plan-commit-bar');
      const metrics = document.querySelectorAll('#plan-metrics .plan-metric').length;
      const tutorialActive = document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true';
      const ids = ['pane-plan', 'plan-heading', 'pending-areas', 'approved-box', 'approved-areas', 'approve', 'execute', 'cancel-approved', 'economy-quote-panel', 'economy-quote-body']
        .map((id) => [id, document.querySelectorAll('#' + id).length]);
      // UI Redesign Slice 2: the Work Plan is a tab of the floating right-hand panel; the old backdrop element is gone.
      const backdrop = document.getElementById('plan-backdrop') ? getComputedStyle(document.getElementById('plan-backdrop')).display : 'absent';
      const side = r(document.getElementById('side'));
      const centre = document.elementFromPoint(10, Math.round(innerHeight / 2));
      return { side, pane: r(pane), body: r(body), bar: r(bar), rows: rows.length, rowsInView, bodyScrolls: body.scrollHeight > body.clientHeight + 1, metrics,
        tutorialActive, ids, backdrop, leftEdgeHit: centre ? (centre.id || centre.className) : null, racks: document.querySelectorAll('#pending-areas .plan-area').length,
        approveVisible: !document.getElementById('approve').hidden && document.getElementById('approve').getBoundingClientRect().bottom <= innerHeight,
        executeHidden: document.getElementById('execute').hidden };
    });
    // Wave 2A panel widths: 380 px at desktop (>= 1600 px), 320 px at 1280x720.
    const panelW = W >= 1600 ? 380 : 320;
    gate('R1-a', 'Work Plan is a tab inside the floating right-hand panel (' + panelW + ' px), no backdrop over the map',
      Math.abs(geo.side.w - panelW) <= 2 && geo.pane.x >= geo.side.x - 0.5 && geo.pane.right <= geo.side.right + 0.5 && geo.backdrop === 'absent',
      'panel ' + geo.side.w.toFixed(0) + ' px at ' + geo.side.x.toFixed(0) + ', tab ' + geo.pane.x.toFixed(0) + '–' + geo.pane.right.toFixed(0) + ', backdrop ' + geo.backdrop);
    const clipped = await page.evaluate(() => [...document.querySelectorAll('#pending-areas tr[data-plan-row] button[data-remove]')].filter((b) => {
      const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(hit && b.contains(hit)); }).length);
    // Repair 1 (F-001): no horizontal overflow in any rack card, every header cell and every Remove button fully inside its
    // card, and every Remove button keeps a full accessible name.
    const fit = await page.evaluate(() => [...document.querySelectorAll('#pending-areas .plan-area')].map((area) => {
      const a = area.getBoundingClientRect();
      const table = area.querySelector('table.plan-table');
      const inside = (n) => { const r = n.getBoundingClientRect(); return r.left >= a.left - 0.5 && r.right <= a.right + 0.5; };
      const removes = [...area.querySelectorAll('[data-remove]')];
      return { rack: area.getAttribute('aria-label'), clientWidth: area.clientWidth, scrollWidth: area.scrollWidth,
        tableScroll: table ? table.scrollWidth : 0, tableClient: table ? table.clientWidth : 0,
        headersInside: [...area.querySelectorAll('thead th')].filter((th) => th.getBoundingClientRect().width > 0).every(inside), removesInside: removes.every(inside), removes: removes.length,
        names: removes.every((b) => /^Remove from Work Plan: R\d+-\d+$/.test(b.getAttribute('aria-label') || '')) };
    }));
    gate('F001', 'Rack tables fit their cards: no horizontal overflow, headers and Remove inside, Remove names intact',
      fit.length === 2 && fit.every((f) => f.scrollWidth <= f.clientWidth && f.tableScroll <= f.clientWidth && f.headersInside && f.removesInside && f.removes === 7 && f.names),
      JSON.stringify(fit));
    // In the narrower tab the 14 rows scroll inside the plan body; every Remove must be reachable once scrolled into view.
    const reach = await page.evaluate(() => [...document.querySelectorAll('#pending-areas tr[data-plan-row] button[data-remove]')].filter((b) => {
      b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(hit && b.contains(hit)); }).length);
    gate('R1-b', '14 Fell rows across 2 racks in the Work Plan tab; every Remove reachable (the plan body scrolls, the foot stays)', geo.rows === 14 && geo.racks === 2 && reach === 0,
      geo.rows + ' rows, ' + geo.rowsInView + ' in view before scrolling, unreachable Remove buttons ' + reach + ', rack sections ' + geo.racks + (geo.bodyScrolls ? ', body scrolls' : ', body does not scroll'));
    // Demo 1 pure-forestry scope displays 2 stand-focused metrics (Trees marked for Fell + Basal area before → after) and keeps money hidden.
    gate('R1-c', 'Summary (2 Demo 1 stand metrics) and commitment bar on screen', geo.metrics === 2 && geo.bar.bottom <= H && geo.pane.bottom <= H && geo.approveVisible,
      'metrics ' + geo.metrics + ', bar bottom ' + geo.bar.bottom.toFixed(0) + '/' + H + ', Approve visible ' + geo.approveVisible);
    gate('R1-d', 'Existing Work Plan IDs present exactly once', geo.ids.every(([, n]) => n === 1), JSON.stringify(geo.ids.filter(([, n]) => n !== 1)));
    gate('R1-e', 'The map stays live beside the Work Plan tab (no backdrop at the left edge)', geo.leftEdgeHit !== 'plan-backdrop' && geo.backdrop === 'absent', 'element at left edge: ' + geo.leftEdgeHit);
    gate('R5-a', 'Execute not available before approval', geo.executeHidden, '');
    await shot(page, 'plan-overlay-14-pending');
    // R2: Demo 1 pure-forestry boundary hides currency metrics on screen while the server quote API still computes engine figures.
    const m = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#plan-metrics [data-metric]')].map((n) => [n.getAttribute('data-metric'), n.querySelector('.plan-metric-value').textContent + ' | ' + ((n.querySelector('.plan-metric-note') || {}).textContent || '')])));
    const quoteHidden = await page.evaluate(() => getComputedStyle(document.getElementById('plan-quote-details')).display === 'none');
    const econ = (await api(page, 'api/multi/economy/view')).payload;
    const q = econ && (econ.economy || econ).activeQuote;
    const e2 = econ && (econ.economy || econ);
    const h = q && q.harvestJob;
    gate('R2-a', 'Demo 1 Work Plan shows pure-forestry metrics (no money on screen) while engine quote API remains intact',
      Boolean(q && h && m.fells.startsWith('14') && m.basal && !m.contractor && !m.income && !m.net && quoteHidden && !/€/.test(JSON.stringify(m))),
      JSON.stringify({ ui: m, quoteHidden, serverContractor: q?.contractorHarvestCostDisplay, serverIncome: q?.timberSaleRevenueDisplay }).slice(0, 400));
    gate('R2-b', 'Engine quote API carries harvest floor metadata cleanly', !h || (typeof h.minimumJobFloorApplied === 'boolean' && Boolean(e2.minimumHarvestFloorDisplay)),
      h ? 'floorApplied=' + h.minimumJobFloorApplied + ' floor=' + e2.minimumHarvestFloorDisplay : 'no harvest job in quote');
    // R3: projection equals an independent API read.
    const v1 = await view(page);
    const proj = await api(page, 'api/multi/plan/projection', { fence: fenceOf(v1) });
    const expectBa = proj.payload ? proj.payload.before.basalAreaM2PerHa.toFixed(1) + ' → ' + proj.payload.after.basalAreaM2PerHa.toFixed(1) : null;
    gate('R3-a', 'Projected basal area equals the server projection for the pending set', proj.status === 200 && m.basal.startsWith(expectBa) && proj.payload.fellCount === 14 && proj.payload.fellSet === 'Pending',
      'page "' + m.basal + '" vs api "' + expectBa + '" (fellCount ' + (proj.payload && proj.payload.fellCount) + ')');
    const v1b = await view(page);
    gate('R3-b', 'Projection read changes nothing', v1b.planStateRevision === v1.planStateRevision && JSON.stringify(v1b.source) === JSON.stringify(v1.source), '');
    const stale = await expected409('R3-c stale projection fence', () => api(page, 'api/multi/plan/projection', { fence: { ...fenceOf(v1), planStateRevision: v1.planStateRevision - 1 } }));
    gate('R3-c', 'Stale fence refused (409)', stale.status === 409 && stale.payload.refusal && stale.payload.refusal.code === 'PlayerPlanStateStale', 'HTTP ' + stale.status);
    // R4: disposition change goes through the server and updates server quote (in Demo 1, currency metrics stay hidden on screen).
    const firstRow = await page.$eval('#pending-areas tr[data-plan-row]', (r) => ({ tree: r.getAttribute('data-plan-row'), area: r.getAttribute('data-area') }));
    const incomeBefore = q.timberSaleRevenueDisplay;
    await settleReads();
    await page.click(`#pending-areas button[data-disposition-tree="${firstRow.tree}"][data-disposition-value="LeaveAsDeadwood"]`);
    await page.waitForFunction((t) => { const b = document.querySelector(`button[data-disposition-tree="${t}"][data-disposition-value="LeaveAsDeadwood"]`); return b && b.getAttribute('aria-pressed') === 'true'; }, firstRow.tree, { timeout: 10000 });
    await sleep(500);
    const econ2 = (await api(page, 'api/multi/economy/view')).payload;
    const pendDisp = ((econ2.economy || econ2).pendingFellDispositions || []).find((d) => d.treeId === firstRow.tree);
    const incomeAfter = (econ2.economy || econ2).activeQuote.timberSaleRevenueDisplay;
    gate('R4-a', 'Disposition change goes through the server and refreshes the quote', pendDisp && pendDisp.disposition === 'LeaveAsDeadwood' && incomeAfter !== incomeBefore,
      'server disposition ' + (pendDisp && pendDisp.disposition) + '; server income ' + incomeBefore + ' → ' + incomeAfter);
    const rowCells = await page.$eval('#pending-areas tr[data-plan-row]', (r) => [...r.children].map((c) => c.textContent.trim()));
    gate('R4-b', 'Compact row: label, species, DBH, disposition, executor, Remove', rowCells.length === 6 && /^R\d+-/.test(rowCells[0]) && /Sitka/.test(rowCells[1]) && /^\d+\.\d$/.test(rowCells[2]) && /Contractor/.test(rowCells[4]) && /Remove/.test(rowCells[5]),
      JSON.stringify(rowCells));
    // R4: Remove one tree -> order changes and projection updates.
    const revBefore = (await view(page)).planStateRevision;
    await settleReads();
    await page.click(`#pending-areas button[data-remove="${firstRow.tree}"]`);
    await page.waitForFunction((n) => document.querySelectorAll('#pending-areas tr[data-plan-row]').length === n, 13, { timeout: 10000 });
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 10000 });
    await sleep(400);
    const v2 = await view(page);
    const proj2 = await api(page, 'api/multi/plan/projection', { fence: fenceOf(v2) });
    const after = await page.evaluate(() => ({ rows: document.querySelectorAll('#pending-areas tr[data-plan-row]').length,
      basal: document.querySelector('#plan-metrics [data-metric="basal"] .plan-metric-value').textContent,
      fells: document.querySelector('#plan-metrics [data-metric="fells"] .plan-metric-value').textContent }));
    gate('R4-c', 'Remove changes orders and projection', after.rows === 13 && v2.pending.length === 13 && v2.planStateRevision !== revBefore && after.fells === '13' &&
      after.basal.startsWith(proj2.payload.after ? proj2.payload.before.basalAreaM2PerHa.toFixed(1) + ' → ' + proj2.payload.after.basalAreaM2PerHa.toFixed(1) : '?'),
      'rows ' + after.rows + ', basal ' + after.basal);
    // UI Redesign Slice 2 + Wave 4: Work Plan is a tab, not a modal; switching tabs preserves the plan and F6 escapes to the map.
    const s0 = await planSnapshot(page);
    await page.click('[data-pane-button="tree"]');
    const closed1 = await page.evaluate(() => document.body.getAttribute('data-plan-overlay'));
    await page.click('#workplan-open');
    const reopened = await page.evaluate(() => ({ overlay: document.body.getAttribute('data-plan-overlay'), pane: document.getElementById('side').dataset.pane }));
    const s1 = await planSnapshot(page);
    gate('R6-a', 'Tree tab / Work Plan button switch the panel without changing the plan', closed1 === 'closed' && reopened.overlay === 'open' && reopened.pane === 'plan' && s0 === s1,
      'after Tree ' + closed1 + ', after Work Plan ' + JSON.stringify(reopened) + '; plan unchanged ' + (s0 === s1));
    await page.keyboard.press('F6');
    await sleep(150);
    const leftPanelViaF6 = await page.evaluate(() => Boolean(document.activeElement && !document.activeElement.closest('#side')));
    gate('F002', 'Work Plan tab is not modal: F6 moves focus out of the panel to the map', leftPanelViaF6, 'focus left #side on F6: ' + leftPanelViaF6);
    await page.click('#workplan-open');
    // Repair 1 (F-005): a failed projection read is retried when the overlay is closed and reopened (no state change needed).
    const failedText = await expectedWindow('F005-a aborted projection', 'abort', async () => {
      // A new plan revision (one more pending Fell, added out of band and re-read) needs a new projection; that read fails.
      await page.route('**/api/multi/plan/projection', (route) => route.abort());
      await queueFells(page, 1, 'ui-redesign check: projection retry');
      await storeEval(page, 'await st.hooks.reread(false); return true;');
      await page.click('[data-pane-button="plan"]');
      await page.waitForFunction(() => /Not current/.test(document.querySelector('#plan-metrics [data-metric="basal"]').textContent), null, { timeout: 8000 });
      const text = await page.$eval('#plan-metrics [data-metric="basal"]', (n) => n.textContent);
      await page.click('[data-pane-button="tree"]');
      await page.unroute('**/api/multi/plan/projection');
      return text;
    });
    await page.click('[data-pane-button="plan"]');
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 8000 });
    const retried = await page.$eval('#plan-metrics [data-metric="basal"]', (n) => n.getAttribute('data-projection'));
    await page.click('[data-pane-button="tree"]');
    const abortedProjection = summary.network.filter((n) => n.window === 'F005-a aborted projection').length;
    gate('F005-a', 'Failed projection read retries when the Work Plan tab is shown again (once, no retry storm)', /Projection unavailable/.test(failedText) && retried === 'current' && abortedProjection > 0 && abortedProjection <= 2,
      'after abort "' + failedText.replace(/\s+/g, ' ') + '"; aborted requests ' + abortedProjection + '; after reopen ' + retried);
    note('initial 14-order plan snapshot ' + (before.length > 0 ? 'captured' : 'missing') + '; open/close compared per action in R6-a');
    // Keyboard shortcut W opens; before approving, set both a non-default felling disposition (LeaveAsDeadwood) and a
    // non-Fell Prune order with a non-default worker choice (Landowner), so both approved-to-draft paths below verify
    // that every order, felling disposition and worker choice returns intact with zero work executed.
    await settleReads();
    let vPre = await view(page);
    const livingCountOf = (vw) => vw.areas.reduce((sum, a) => sum + a.trees.filter((t) => t.isLiving !== false).length, 0);
    const plannedSet = new Set(vPre.pending.map((o) => o.areaId + '/' + o.treeId));
    let editPruneTree = null;
    for (const t of vPre.areas[0].trees.filter((x) => x.isLiving && !plannedSet.has(vPre.areas[0].areaId + '/' + x.treeId)).slice(0, 80)) {
      const r = await api(page, 'api/multi/prune/add', { fence: fenceOf(vPre), areaId: vPre.areas[0].areaId, treeId: t.treeId });
      vPre = await view(page);
      if (r.status === 200) { editPruneTree = { areaId: vPre.areas[0].areaId, treeId: t.treeId }; break; }
    }
    if (!editPruneTree) throw new Error('No eligible Prune order for the approved-plan checks');
    const cropArea = vPre.areas[0];
    let cropId = (cropArea.cropTreeIds || []).find((id) => !plannedSet.has(cropArea.areaId + '/' + id) && (!editPruneTree || id !== editPruneTree.treeId)) || null;
    if (!cropId) {
      const candidate = cropArea.trees.find((t) => t.isLiving && !plannedSet.has(cropArea.areaId + '/' + t.treeId) && (!editPruneTree || t.treeId !== editPruneTree.treeId));
      if (candidate) {
        const res = await api(page, 'api/multi/crop/mark', { fence: fenceOf(vPre), areaId: cropArea.areaId, treeId: candidate.treeId });
        vPre = await view(page);
        if (res.status === 200) cropId = candidate.treeId;
      }
    }
    await storeEval(page, 'await st.hooks.reread(false); return true;');
    await page.waitForFunction(() => !document.documentElement.classList.contains('busy'), null, { timeout: 15000 });
    await openPlan(page);
    await sleep(300);
    const dispRow = await page.$eval('#pending-areas tr[data-plan-row]', (r) => ({ tree: r.getAttribute('data-plan-row'), area: r.getAttribute('data-area') }));
    await settleReads();
    await page.click(`#pending-areas button[data-disposition-tree="${dispRow.tree}"][data-disposition-value="LeaveAsDeadwood"]`);
    await page.waitForFunction((t) => { const b = document.querySelector(`button[data-disposition-tree="${t}"][data-disposition-value="LeaveAsDeadwood"]`); return b && b.getAttribute('aria-pressed') === 'true'; }, dispRow.tree, { timeout: 10000 });
    if (editPruneTree) {
      await settleReads();
      await page.click(`#pending-areas button[data-executor-kind="Prune"][data-executor-target="${editPruneTree.treeId}"][data-executor-value="Landowner"]`);
      await page.waitForFunction((t) => { const b = document.querySelector(`button[data-executor-kind="Prune"][data-executor-target="${t}"][data-executor-value="Landowner"]`); return b && b.getAttribute('aria-pressed') === 'true'; }, editPruneTree.treeId, { timeout: 10000 });
    }
    await sleep(300);
    const readDraftChoices = async () => {
      const vw = await view(page);
      const ecPayload = (await api(page, 'api/multi/economy/view')).payload;
      const ec = ecPayload && (ecPayload.economy || ecPayload);
      const stPrunes = await storeEval(page, 'return (st.state.stage4 && Array.isArray(st.state.stage4.pendingPrunes) ? st.state.stage4.pendingPrunes : []).map((o) => o.areaId + "/" + o.treeId).sort();');
      const disp = (ec && Array.isArray(ec.pendingFellDispositions) ? ec.pendingFellDispositions : []).find((d) => d.areaId === dispRow.area && d.treeId === dispRow.tree);
      const execLine = editPruneTree && ec && ec.activeQuote && Array.isArray(ec.activeQuote.nonHarvestLines)
        ? ec.activeQuote.nonHarvestLines.find((l) => l.kind === 'Prune' && l.areaId === editPruneTree.areaId && l.targetKey === editPruneTree.treeId)
        : null;
      const execPending = editPruneTree && ec && Array.isArray(ec.pendingOrderExecutors)
        ? ec.pendingOrderExecutors.find((e) => e.kind === 'Prune' && e.areaId === editPruneTree.areaId && e.targetKey === editPruneTree.treeId)
        : null;
      return {
        approved: vw.approved,
        fells: vw.pending.map((o) => o.areaId + '/' + o.treeId).sort(),
        prunes: stPrunes,
        disposition: disp ? disp.disposition : null,
        executor: (execLine && execLine.executor) || (execPending && execPending.executor) || null,
        events: vw.events.length,
        workRevision: vw.source.workRevision,
        year: vw.source.ecologicalYear,
        living: livingCountOf(vw),
      };
    };
    const draftSnap = await readDraftChoices();
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    await settleReads();
    await page.click('#approve');
    await page.waitForFunction(() => !document.getElementById('execute').hidden, null, { timeout: 15000 });
    await sleep(500);
    const ap = await page.evaluate(() => ({ removes: document.querySelectorAll('#pane-plan [data-remove]').length, dispButtons: document.querySelectorAll('#pane-plan [data-disposition-value]').length,
      execute: !document.getElementById('execute').hidden, edit: !document.getElementById('edit-approved').hidden, cancel: !document.getElementById('cancel-approved').hidden, approveHidden: document.getElementById('approve').hidden,
      status: document.getElementById('plan-commit-status').textContent, rows: document.querySelectorAll('#approved-areas tr[data-plan-row]').length }));
    const v3 = await view(page);
    gate('R5-b', 'Approve locks editing; Execute, Edit plan and Cancel appear; status reflects approval', v3.approved && ap.removes === 0 && ap.dispButtons === 0 && ap.execute && ap.edit && ap.cancel && ap.approveHidden && ap.rows === v3.approved.orders.length && /^Approved · /.test(ap.status),
      JSON.stringify(ap));
    await shot(page, 'plan-overlay-approved');

    // Approved-to-draft path 1: Edit plan (#edit-approved) returns the exact same orders with felling dispositions and
    // worker choices intact, and executes no work.
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    await settleReads();
    traceRestore('R5-edit');
    await page.click('#edit-approved');
    await page.waitForFunction(() => !document.documentElement.classList.contains('busy') && !document.getElementById('approve').hidden && document.getElementById('execute').hidden, null, { timeout: 30000 });
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    await settleReads();
    traceRestore(null);
    const afterEdit = await readDraftChoices();
    const editOk = !afterEdit.approved &&
      JSON.stringify(afterEdit.fells) === JSON.stringify(draftSnap.fells) &&
      JSON.stringify(afterEdit.prunes) === JSON.stringify(draftSnap.prunes) &&
      afterEdit.disposition === 'LeaveAsDeadwood' &&
      (!editPruneTree || afterEdit.executor === 'Landowner') &&
      afterEdit.events === draftSnap.events && afterEdit.workRevision === draftSnap.workRevision &&
      afterEdit.year === draftSnap.year && afterEdit.living === draftSnap.living;
    gate('R5-edit', 'Edit plan returns approved orders to draft with dispositions and worker choices intact, zero work executed', editOk,
      JSON.stringify({ fells: afterEdit.fells.length + '/' + draftSnap.fells.length, prunes: afterEdit.prunes, disposition: afterEdit.disposition, executor: afterEdit.executor, events: afterEdit.events + '/' + draftSnap.events, workRev: afterEdit.workRevision + '/' + draftSnap.workRevision }));

    // Approved-to-draft path 2: re-approve, then click a competitor checkbox on a Crop Tree -> returns the same approved
    // orders to draft with dispositions and worker choices intact, checks the competitor in draft, and executes no work.
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    await settleReads();
    await page.click('#approve');
    await page.waitForFunction(() => !document.getElementById('execute').hidden && !document.documentElement.classList.contains('busy'), null, { timeout: 15000 });
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    await settleReads();
    await selectTreeViaQuickId(page, cropId);
    await page.waitForFunction(() => Boolean(document.getElementById('competitor-plan-locked') && document.querySelector('#competition-content input[data-draft]:not(:disabled)')), null, { timeout: 20000 });
    const tickId = await page.$eval('#competition-content input[data-draft]:not(:disabled)', (el) => el.dataset.draft);
    await settleReads();
    traceRestore('R5-tick');
    await page.click(`#competition-content input[data-draft="${tickId}"]`);
    await page.waitForFunction((id) => {
      const box = document.querySelector(`#competition-content input[data-draft="${id}"]`);
      return !document.documentElement.classList.contains('busy') && !document.getElementById('competitor-plan-locked') && box && box.checked;
    }, tickId, { timeout: 30000 });
    await waitForCompetition(page);
    await settleReads();
    traceRestore(null);
    const afterTick = await readDraftChoices();
    const tickBanner = await page.evaluate(() => Boolean(document.getElementById('competitor-plan-draft')));
    const tickOk = !afterTick.approved && tickBanner &&
      JSON.stringify(afterTick.fells) === JSON.stringify(draftSnap.fells) &&
      JSON.stringify(afterTick.prunes) === JSON.stringify(draftSnap.prunes) &&
      afterTick.disposition === 'LeaveAsDeadwood' &&
      (!editPruneTree || afterTick.executor === 'Landowner') &&
      afterTick.events === draftSnap.events && afterTick.workRevision === draftSnap.workRevision &&
      afterTick.year === draftSnap.year && afterTick.living === draftSnap.living;
    gate('R5-tick', 'Competitor checkbox from an approved plan returns orders to draft with dispositions and worker choices intact, zero work executed', tickOk,
      JSON.stringify({ tickId, tickBanner, fells: afterTick.fells.length + '/' + draftSnap.fells.length, prunes: afterTick.prunes, disposition: afterTick.disposition, executor: afterTick.executor, events: afterTick.events + '/' + draftSnap.events, workRev: afterTick.workRevision + '/' + draftSnap.workRevision }));

    // Close the inspection before re-approving. Its rival report belongs to the old plan revision.
    await page.click('#inspect-close');
    await page.waitForFunction(async () => !(await import(new URL('multi/store.js', location.href))).state.competitionTarget);
    // Re-approve for the direct Execute and double-click checks.
    await openPlan(page);
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    await settleReads();
    await page.click('#approve');
    await page.waitForFunction(() => !document.getElementById('execute').hidden && !document.documentElement.classList.contains('busy'), null, { timeout: 15000 });
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    const v3Exec = await view(page);
    // R5 (Wave 4: direct Execute): Approve is the confirmation, so Execute carries out the approved plan at once with no
    // second dialog. A double click executes exactly once, and Execute never advances the year.
    const yearBefore = v3Exec.source.ecologicalYear;
    const noDialogBefore = Boolean(await page.evaluate(NO_EXECUTE_MODAL));
    await settleReads();
    const execBox = await page.locator('#execute').boundingBox();
    await page.mouse.click(execBox.x + execBox.width / 2, execBox.y + execBox.height / 2);
    await page.mouse.click(execBox.x + execBox.width / 2, execBox.y + execBox.height / 2);
    const noModal = Boolean(await page.evaluate(NO_EXECUTE_MODAL));
    await shot(page, 'plan-execute-direct');
    let v4 = null;
    for (let i = 0; i < 40; i++) { v4 = await view(page); if (v4.events.length > v3Exec.events.length && !v4.approved) break; await sleep(250); }
    await sleep(800);
    v4 = await view(page);
    gate('R5-c', 'Execute runs directly (no confirmation dialog), executes once on a double click and does not advance the year',
      noDialogBefore && noModal && v4.events.length === v3Exec.events.length + 1 && v4.source.ecologicalYear === yearBefore && !v4.approved,
      'no dialog ' + noDialogBefore + '/' + noModal + '; events ' + v3Exec.events.length + ' → ' + v4.events.length + '; year ' + yearBefore + ' → ' + v4.source.ecologicalYear);
    // Cancel approved keeps server semantics (orders are not restored to pending).
    await page.goto(url); await waitReady(page, 'after execute');
    await settleReads();
    const queued2 = await queueFells(page, 1, 'ui-redesign check: cancel semantics');
    let v5 = await view(page);
    await api(page, 'api/multi/plan/approve', { fence: fenceOf(v5) });
    await page.goto(url); await waitReady(page, 'approved for cancel');
    await openPlan(page);
    await page.waitForFunction(CURRENT_PLAN_READS, null, { timeout: 45000 });
    await settleReads();
    await page.click('#cancel-approved');
    for (let i = 0; i < 20; i++) { v5 = await view(page); if (!v5.approved) break; await sleep(250); }
    gate('R5-d', 'Cancel approved withdraws the plan with existing server semantics', !v5.approved && queued2.length === 2, 'approved ' + Boolean(v5.approved) + ', pending after cancel ' + v5.pending.length);
    // Mixed-work plan: Prune + Fell rows both kept.
    await page.goto(url); await waitReady(page, 'mixed');
    await settleReads();
    let v6 = await view(page);
    let pruned = null;
    for (const t of v6.areas[0].trees.filter((x) => x.isLiving && (!editPruneTree || x.treeId !== editPruneTree.treeId)).slice(0, 80)) {
      const r = await api(page, 'api/multi/prune/add', { fence: fenceOf(v6), areaId: v6.areas[0].areaId, treeId: t.treeId });
      v6 = await view(page);
      if (r.status === 200) { pruned = t.treeId; break; }
    }
    await queueFells(page, 1, 'ui-redesign check: mixed plan');
    await page.goto(url); await waitReady(page, 'mixed plan');
    await openPlan(page);
    const mixed = await page.evaluate(() => ({ prune: document.querySelectorAll('#pending-areas .prune-orders li').length, fell: document.querySelectorAll('#pending-areas tr[data-plan-row]').length }));
    gate('R4-d', 'Mixed-work plan keeps non-Fell work beside Fell rows', pruned && mixed.prune >= 1 && mixed.fell >= 1, 'prune rows ' + mixed.prune + ', fell rows ' + mixed.fell);
    await shot(page, 'plan-overlay-mixed');
    await settleReads();
    // Economy Off under Demo 1 pure-forestry scope: no invented zero money and no "Not quoted" money row on screen.
    await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: false });
    await queueFells(page, 2, 'ui-redesign check: Money Off');
    await page.goto(url); await waitReady(page, 'money off');
    await openPlan(page);
    const off = await page.evaluate(() => ({ text: document.getElementById('plan-metrics').innerText, quoteHidden: document.getElementById('plan-quote-details').hidden, metrics: document.querySelectorAll('#plan-metrics [data-metric]').length }));
    gate('R2-c', 'Demo 1 Money Off shows stand metrics only, never €0 or Not quoted', off.metrics === 2 && !/€|Not quoted/i.test(off.text) && off.quoteHidden, off.text.replace(/\s+/g, ' ').slice(0, 300));
    await shot(page, 'plan-overlay-money-off');
    const ovPlan = await page.evaluate(noOverflowExpr(W));
    gate('OV-plan', 'Zero horizontal overflow in Work Plan phase', ovPlan.ok, JSON.stringify(ovPlan));
    await checkMoneyDisplay(page, settleReads);
  } finally { await context.close(); }
}

// Exercise the gated money display on this page only. Keep the unmodified Demo 1 checks above.
async function checkMoneyDisplay(page, settleReads) {
  await settleReads();
  await page.route('**/multi/store.js', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace("export const ACTIVE_SCENARIO_SCOPE = 'demo1';",
      "export const ACTIVE_SCENARIO_SCOPE = 'scenario-2';");
    await route.fulfill({ response, body });
  });
  const showPlan = async () => {
    await page.goto(url);
    await waitReady(page, 'money display');
    await openPlan(page);
    await page.waitForFunction(CURRENT_PLAN_READS);
  };
  const metrics = () => page.evaluate(() => {
    const box = document.getElementById('plan-metrics');
    const shown = node => node?.checkVisibility({ visibilityProperty: true }) && node.getBoundingClientRect().height > 0;
    const values = [...box.querySelectorAll('[data-metric] .plan-metric-value')].filter(shown)
      .map(node => [node.parentElement.dataset.metric, node.innerText]);
    const note = box.querySelector('[data-metric="contractor"] .plan-metric-note');
    return { ...Object.fromEntries(values), note: shown(note) ? note.innerText : null, text: box.innerText };
  });
  await showPlan();
  const off = await metrics();
  gate('R2-c-money', 'Money Off labels all unquoted figures and shows no currency',
    ['contractor', 'income', 'net', 'volume'].every(k => off[k] === 'Not quoted') && !/€/.test(off.text) &&
    await page.locator('#plan-quote-details').isHidden(), JSON.stringify(off));
  await shot(page, 'scope-money-off');

  await settleReads();
  await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: true });
  const orders = await queueFells(page, 7, 'Work Plan money display');
  await showPlan();
  async function checkQuote(id, count, previous) {
    await page.waitForFunction(CURRENT_PLAN_READS);
    const ui = await metrics();
    const { payload } = await api(page, 'api/multi/economy/view');
    const economy = payload.economy || payload;
    const q = economy.activeQuote;
    const floor = q.harvestJob.minimumJobFloorApplied;
    const expected = floor ? 'Minimum fee applied (' + economy.minimumHarvestFloorDisplay + ')' : 'Minimum fee not applied';
    gate(id + '-money', 'Visible Work Plan figures match the engine quote',
      ui.fells === String(count) && ui.contractor === q.contractorHarvestCostDisplay &&
      ui.income === q.timberSaleRevenueDisplay && ui.net === q.netCashDeltaDisplay &&
      ui.volume === q.harvestJob.totalStemVolumeDisplay && (!previous || ui.income !== previous.income),
      JSON.stringify(ui));
    gate('R2-b-' + id, 'Minimum fee note matches the engine', typeof floor === 'boolean' && ui.note === expected, expected);
    await shot(page, 'scope-' + id);
    return ui;
  }
  const initial = await checkQuote('R2-a', 14);
  const disposition = page.locator('button[data-disposition-tree="' + orders[0].treeId + '"][data-disposition-value="LeaveAsDeadwood"]');
  await disposition.click();
  await page.waitForSelector('[data-disposition-tree="' + orders[0].treeId + '"][data-disposition-value="LeaveAsDeadwood"][aria-pressed="true"]');
  const changed = await checkQuote('R4-a', 14, initial);
  // Remove a different, still saleable tree so the quoted income has to move again.
  await page.click('#pending-areas button[data-remove="' + orders[1].treeId + '"]');
  await page.waitForFunction(() => document.querySelectorAll('#pending-areas tr[data-plan-row]').length === 13);
  const draft = await checkQuote('R4-c', 13, changed);
  await page.click('#approve');
  await page.waitForSelector('#execute:visible');
  const approved = await checkQuote('R5-b', 13);
  const status = await page.locator('#plan-commit-status').innerText();
  gate('R5-b-frozen', 'Approved quote stays frozen', /quote frozen/.test(status) &&
    ['contractor', 'income', 'net', 'volume'].every(k => draft[k] === approved[k]), status);
  const overflow = await page.evaluate(noOverflowExpr(W));
  gate('OV-money', 'No horizontal overflow with money shown', overflow.ok, JSON.stringify(overflow));
  await settleReads();
}

// ---------------------------------------------------------------- History (R7–R10) -----------------------------------------
async function phaseHistory() {
  const { context, page } = await newPage(true);
  try {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: true });
    // Empty / new woodland.
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelector('#history-detail-pane [data-history-empty], #history-detail-pane .tl-overview'), null, { timeout: 15000 });
    const empty = await page.evaluate(() => ({ empty: Boolean(document.querySelector('[data-history-empty]')), mode: document.getElementById('history-detail-pane').getAttribute('data-history-mode') }));
    gate('R7-a', 'New woodland: History opens on the overview and says only the start is recorded', empty.empty && empty.mode === 'overview', JSON.stringify(empty));
    await shot(page, 'history-empty');
    await page.click('#history-close');
    // Real run: thin in Year 0 and Year 6, advance to Year 16.
    const thin = async () => {
      await queueFells(page, 3, 'ui-redesign check: thinning');
      let v = await view(page);
      const ap = await api(page, 'api/multi/plan/approve', { fence: fenceOf(v) });
      if (ap.status !== 200) { note('approve refused: ' + JSON.stringify(ap.payload && ap.payload.refusal)); v = await view(page); await api(page, 'api/multi/plan/cancel', { fence: fenceOf(v) }); return false; }
      v = ap.payload.view;
      const ex = await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey });
      return ex.status === 200;
    };
    const thin0 = await thin();
    let v = await view(page);
    const thinYears = thin0 ? [0] : [];
    while (v.source.ecologicalYear < 16) {
      if (v.source.ecologicalYear === 6) { if (await thin()) thinYears.push(6); v = await view(page); }
      const adv = await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true });
      if (adv.status !== 200) throw new Error('advance HTTP ' + adv.status);
      v = adv.payload.view;
    }
    note('recorded run to Year ' + v.source.ecologicalYear + ' with executed thinning in years ' + JSON.stringify(thinYears));
    await page.goto(url); await waitReady(page, 'Year 16');
    const before = JSON.stringify([(await view(page)).source, (await view(page)).planStateRevision]);
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelectorAll('#history-detail-pane .tl-chart').length >= 5, null, { timeout: 20000 });
    await sleep(400);
    const ov = await page.evaluate(() => ({ charts: [...document.querySelectorAll('#history-detail-pane .tl-chart')].map((c) => c.getAttribute('data-chart')),
      thinMarks: document.querySelectorAll('#history-detail-pane .tl-chart[data-chart="basal"] .tl-thin').length,
      qmdTitle: document.querySelector('.tl-chart[data-chart="qmd"] figcaption').textContent,
      avgDbhInCharts: /average DBH/i.test([...document.querySelectorAll('.tl-chart figcaption, .tl-key')].map((n) => n.textContent).join(' ')),
      regen: document.querySelector('.tl-chart[data-chart="regen"]').textContent.slice(0, 120),
      hits: document.querySelectorAll('.tl-chart[data-chart="basal"] .tl-hit').length,
      ticks: [...document.querySelectorAll('.tl-chart[data-chart="basal"] .tl-tick')].map((t) => t.textContent) }));
    const tl = await api(page, 'api/multi/history/timeline', { fence: fenceOf(await view(page)) });
    gate('R7-b', 'Overview charts over the recorded extent (≥ Year 15) with executed thinning marked', ov.charts.length >= 5 && ov.hits === 17 && ov.thinMarks === thinYears.length && tl.payload.endYear === 16,
      'charts ' + ov.charts.join(',') + '; year columns ' + ov.hits + '; thinning marks ' + ov.thinMarks + ' for ' + JSON.stringify(thinYears));
    // Wave 4 display wording: Mean DBH (no "Quadratic" and no "average DBH" in charts).
    gate('R9-a', 'Diameter labelled Mean DBH (no Quadratic or average DBH in charts)', /Mean DBH/.test(ov.qmdTitle) && !/Quadratic/i.test(ov.qmdTitle) && !ov.avgDbhInCharts, ov.qmdTitle);
    await shot(page, 'history-overview');
    // R8: timeline values against recorded per-year engine responses.
    const years = tl.payload.years;
    const areaHa = Object.fromEntries((await view(page)).areas.map((a) => [a.areaId, a.areaHa]));
    const checks = [];
    for (const y of [3, 9, 16]) {
      const d = await api(page, 'api/multi/history/year', { fence: fenceOf(await view(page)), year: y - 1 });
      const out = d.payload.annualOutcomeNextYear;
      const living = out.areas.reduce((s, a) => s + a.after.livingCount, 0);
      const ha = out.areas.reduce((s, a) => s + areaHa[a.areaId], 0);
      const ba = out.areas.reduce((s, a) => s + a.after.basalAreaM2PerHa * areaHa[a.areaId], 0) / ha;
      const t = years.find((r) => r.year === y);
      checks.push({ y, living, tlLiving: t.start.livingCount, ba: ba.toFixed(4), tlBa: t.start.basalAreaM2PerHa.toFixed(4), prov: t.start.provenance });
    }
    const ev0 = (await view(page)).events.find((e) => e.ecologicalYear === 0);
    const y0 = years.find((r) => r.year === 0);
    const workOk = !ev0 || (y0.afterWork && y0.afterWork.livingCount === ev0.areas.reduce((s, a) => s + a.after.livingCount, 0) && y0.start.livingCount === ev0.areas.reduce((s, a) => s + a.before.livingCount, 0));
    gate('R8-a', 'Timeline equals recorded engine values (living stems, area-weighted BA) and Year 0 work receipt', checks.every((c) => c.living === c.tlLiving && c.ba === c.tlBa && c.prov === 'RECORDED') && workOk,
      JSON.stringify(checks) + ' work0 ' + workOk);
    const foreignFence = { ...fenceOf(await view(page)), sessionId: '0'.repeat(32) };
    const staleTl = await expected409('R8-b foreign timeline fence', () => api(page, 'api/multi/history/timeline', { fence: foreignFence }));
    gate('R8-b', 'Timeline refuses a foreign session fence (409)', staleTl.status === 409, 'HTTP ' + staleTl.status);
    gate('R9-b', 'Money series come from recorded settlements; regeneration labelled as abundance', tl.payload.economyActive && years.some((r) => r.economy && r.economy.cumulativeSoldVolumeM3 >= 0) && /abundance/i.test(tl.payload.regenerationLabel),
      'economyActive ' + tl.payload.economyActive + ', regen "' + ov.regen.replace(/\s+/g, ' ').slice(0, 80) + '"');
    // R10: thinning year and quiet year.
    const pick = async (y) => {
      const row = page.locator(`#history-year-list [data-history-year="${y}"]`);
      if (!await row.count()) await page.click('#history-load-older');
      await row.click();
      await page.waitForFunction((yy) => { const s = document.querySelector('[data-history-section="year-graph"] h3'); return s && s.textContent.includes('Year ' + yy); }, y, { timeout: 15000 });
      await sleep(400);
      return page.evaluate(() => ({ text: document.querySelector('[data-history-section="year-graph"]').innerText, bars: document.querySelectorAll('.yr-bar').length,
        details: Boolean(document.querySelector('details.history-full-detail')), back: Boolean(document.querySelector('[data-history-overview]')), mode: document.getElementById('history-detail-pane').getAttribute('data-history-mode') }));
    };
    const ty = thinYears.includes(6) ? 6 : 0;
    const thinView = await pick(ty);
    gate('R10-a', 'Thinning year: paired bars, Work Year Y vs Observed Year Y+1, detail kept', thinView.mode === 'year' && thinView.bars >= 9 && /Work Executed in Year/.test(thinView.text) && /Observed Year/.test(thinView.text) && thinView.details && thinView.back,
      'bars ' + thinView.bars + '; ' + thinView.text.replace(/\s+/g, ' ').slice(0, 220));
    await shot(page, 'history-year-thinning');
    const quiet = await pick(10);
    gate('R10-b', 'Quiet year says no Fell work was executed', /No Fell work was executed in Year 10/.test(quiet.text) && quiet.bars >= 6, 'bars ' + quiet.bars);
    const last = await pick(16);
    gate('R10-c', 'Latest year states the observed year has not happened yet', /Observed Year 17 has not happened yet/.test(last.text), '');
    await page.click('[data-history-overview]');
    const back = await page.evaluate(() => document.getElementById('history-detail-pane').getAttribute('data-history-mode'));
    gate('R10-d', 'Overview is one action away', back === 'overview', back);
    const after = JSON.stringify([(await view(page)).source, (await view(page)).planStateRevision]);
    gate('R8-c', 'History never mutates the session', before === after, '');
    // Hold a real Year 16 response until the next year's timeline is on screen.
    // Fixed delays can reverse the intended order on a busy machine.
    await page.click('#history-close');
    await page.goto(url);
    await waitReady(page, 'fresh page for the stale race');
    const timeline = '**/api/multi/history/timeline';
    const raceLog = [];
    const firstFetched = Promise.withResolvers();
    const releaseFirst = Promise.withResolvers();
    let raceIndex = 0;
    await page.route(timeline, async (route) => {
      const i = ++raceIndex;
      const response = await route.fetch();
      const json = await response.json();
      if (i === 1) {
        firstFetched.resolve();
        await releaseFirst.promise;
      }
      raceLog.push({ i, status: response.status(), endYear: json.endYear });
      await route.fulfill({ response, json });
    });
    let timer;
    let staleResponse;
    try {
      await page.click('#history-open');
      await Promise.race([firstFetched.promise, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Year 16 timeline never arrived')), 45000);
      })]);
      const vRace = await view(page);
      const advance = await api(page, 'api/multi/year/advance', { fence: fenceOf(vRace), consentToCancelWork: true });
      if (advance.status !== 200 || advance.payload.view.source.ecologicalYear !== 17) {
        throw new Error('Year 17 advance failed, HTTP ' + advance.status);
      }
      await storeEval(page, 'await st.hooks.reread(false); return true;');
      await page.waitForFunction(() => /Year 0 to Year 17/.test(document.querySelector('#history-detail-pane .history-card-head h3')?.textContent), null, { timeout: 45000 });
      staleResponse = page.waitForResponse(timeline, { timeout: 45000 });
    } finally {
      clearTimeout(timer);
      releaseFirst.resolve();
    }
    await (await staleResponse).finished();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const shown = await page.evaluate(() => (document.querySelector('#history-detail-pane .history-card-head h3') || {}).textContent);
    const stateKey = await storeEval(page, 'return { end: st.state.historyTimeline && st.state.historyTimeline.endYear, year: st.state.view.source.ecologicalYear };');
    await page.unroute(timeline);
    const order = raceLog.map((r) => r.i);
    const [current, stale] = raceLog;
    gate('R8-d', 'Genuine out-of-order race: older timeline response resolves last and is discarded',
      raceIndex === 2 && current.i === 2 && current.status === 200 && current.endYear === 17 &&
      stale.i === 1 && stale.status === 200 && stale.endYear === 16 &&
      /Year 0 to Year 17/.test(shown || '') && stateKey.end === 17 && stateKey.year === 17,
      'requests ' + raceIndex + ', resolve order ' + JSON.stringify(order) + ', stale response HTTP ' + (stale && stale.status) + ' endYear ' + (stale && stale.endYear) +
      '; heading after stale arrival "' + shown + '"; state ' + JSON.stringify(stateKey));
    // Repair 1 (F-005): a failed timeline read is retried on close/reopen without any state change.
    await page.click('#history-close');
    await page.goto(url);
    await waitReady(page, 'fresh page for the timeline retry');
    const tlFail = await expectedWindow('F005-b aborted timeline', 'abort', async () => {
      await page.route('**/api/multi/history/timeline', (route) => route.abort());
      await page.click('#history-open');
      await page.waitForFunction(() => /Charts unavailable/.test(document.getElementById('history-detail-pane').textContent), null, { timeout: 8000 });
      const text = await page.evaluate(() => document.getElementById('history-detail-pane').textContent.slice(0, 80));
      await page.click('#history-close');
      await page.unroute('**/api/multi/history/timeline');
      return text;
    });
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelectorAll('#history-detail-pane .tl-chart').length >= 5, null, { timeout: 15000 });
    const tlRetry = await page.evaluate(() => document.querySelectorAll('#history-detail-pane .tl-chart').length);
    const abortedTimeline = summary.network.filter((n) => n.window === 'F005-b aborted timeline').length;
    gate('F005-b', 'Failed timeline read retries on close/reopen (once, no retry storm)', /Charts unavailable/.test(tlFail) && tlRetry >= 5 && abortedTimeline > 0 && abortedTimeline <= 2,
      'after abort "' + tlFail.replace(/\s+/g, ' ') + '"; aborted requests ' + abortedTimeline + '; charts after reopen ' + tlRetry);
    const overflow = await page.evaluate(noOverflowExpr(W));
    gate('OV-history', 'Zero horizontal overflow in history phase', overflow.ok, JSON.stringify(overflow));
  } finally { await context.close(); }
}

// ---------------------------------------------------------------- Tutorial preservation + Then vs. Now (R11/R12) ------------
async function phaseTutorial() {
  const { context, page, settleReads } = await newPage(false);
  try {
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('intro-screen') && document.getElementById('intro-screen').open, null, { timeout: 20000 });
    const pages = [];
    await page.click('#intro-screen [data-intro-page="0"] [data-intro-next]'); // Continue on the opening title
    for (let i = 1; i <= 2; i++) {
      pages.push(await page.$eval('#intro-screen [data-intro-page="' + i + '"] .title', (n) => n.textContent));
      await page.click('#intro-screen [data-intro-page="' + i + '"] ' + (i < 2 ? '[data-intro-next]' : '[data-intro-begin]'));
    }
    await page.waitForFunction(() => !document.getElementById('start-menu').hidden, null, { timeout: 10000 });
    gate('P4', 'Painted title and two introduction pages lead to Starting Menu', pages.every(Boolean) && pages.length === 2 && await page.locator('#intro-screen .page-count').count() === 2, pages.join('|'));
    await page.click('#start-guided');
    await page.click('[data-briefing-begin]');
    await waitReady(page, 'starter woodland', false);
    await page.waitForFunction(() => document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true', null, { timeout: 15000 });
    const dock = await page.evaluate(() => { const b = document.getElementById('tutorial-dock').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width }; });
    await page.click('#tutorial-dock-toggle');
    const collapsed = await page.evaluate(() => document.getElementById('tutorial-dock').getAttribute('data-collapsed'));
    await page.click('#tutorial-dock-toggle');
    const restored = await page.evaluate(() => document.getElementById('tutorial-dock').getAttribute('data-collapsed'));
    gate('P2', 'Floating tutorial card at the left margin of the map; minimise and restore', dock.x >= 0 && dock.x <= 16 && dock.y < 200 && collapsed === 'true' && restored === 'false', JSON.stringify({ dock, collapsed, restored }));
    // Wave 4 Stage 1 starts at camera -> observe -> trees -> crop (3 Continue clicks). Verify gold highlight on observe (#stand-chip).
    await page.click('#tutorial-continue');
    await page.waitForFunction(() => document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId === 'observe', null, { timeout: 15000 });
    const gold = await page.evaluate(() => { const n = document.querySelector('[data-next-action]'); return n ? getComputedStyle(n).outlineColor : null; });
    gate('P3', 'Yellow-gold next-action highlight present', Boolean(gold) && /241, 213, 142/.test(gold), 'outline ' + gold);
    for (const nextId of ['trees', 'crop']) {
      await page.click('#tutorial-continue');
      await page.waitForFunction((id) => document.querySelector('#learn-step [data-tutorial-step-id]')?.dataset.tutorialStepId === id, nextId, { timeout: 15000 });
    }
    // Wait for the starter's separate rival search before changing the first Crop designation.
    await page.waitForSelector('[data-tutorial-step-id="crop"] #tutorial-example', { timeout: 45000 });
    // Pick a visible living Rack 1 tree on the real 2.5D WebGL2 stand canvas (not under the floating card), then click it.
    const findTreePoint25d = (areaId, treeId) => page.evaluate(async ([aid, tid]) => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const ad = await import(new URL('multi/map/view25d/adapter.js', location.href).href);
      const d = ad.getActiveView25dDiagnostics?.();
      const canvas = document.querySelector('#view25d-host canvas');
      const a = st.state.view?.areas?.find((x) => x.areaId === aid);
      const t = a?.trees?.find((x) => x.treeId === tid);
      if (!d || !canvas || !t) return null;
      for (const f of [0.75, 0.60, 0.86, 0.48]) {
        const pt = d.projectWorldToClient(t.xm, (t.elevationM || 0) + (t.heightM || 14) * f, t.zm);
        if (!pt) continue;
        for (const [dx, dy] of [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
          const x = pt.clientX + dx, y = pt.clientY + dy;
          if (document.elementFromPoint(x, y) !== canvas) continue;
          const hit = d.hitTestClientPoint(x, y);
          if (hit && hit.hitKind === 'tree' && hit.areaId === aid && hit.treeId === tid) return { x, y };
        }
      }
      return null;
    }, [areaId, treeId]);
    const target = await page.evaluate(async () => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const ad = await import(new URL('multi/map/view25d/adapter.js', location.href).href);
      const d = ad.getActiveView25dDiagnostics?.();
      const canvas = document.querySelector('#view25d-host canvas');
      const a = st.state.view.areas[0];
      if (!d || !canvas) return null;
      for (const t of a.trees.filter((x) => x.isLiving).sort((p, q) => q.dbhCm - p.dbhCm)) {
        for (const f of [0.75, 0.62, 0.86]) {
          const pt = d.projectWorldToClient(t.xm, (t.elevationM || 0) + (t.heightM || 14) * f, t.zm);
          if (!pt) continue;
          if (document.elementFromPoint(pt.clientX, pt.clientY) !== canvas) continue;
          const hit = d.hitTestClientPoint(pt.clientX, pt.clientY);
          if (hit && hit.hitKind === 'tree' && hit.areaId === a.areaId && hit.treeId === t.treeId) {
            return { areaId: a.areaId, treeId: t.treeId, x: pt.clientX, y: pt.clientY };
          }
        }
      }
      return null;
    });
    if (!target) throw new Error('no clickable Rack 1 tree on 2.5D canvas');
    await page.mouse.click(target.x, target.y);
    await page.waitForFunction(() => !document.getElementById('inspector-body').hidden, null, { timeout: 10000 });
    await waitForCompetition(page);
    const gate1 = await page.evaluate(() => ({ gated: Boolean(document.querySelector('.comp-rows.crop-gated')) || Boolean(document.querySelector('.comp-gate-note')),
      fellSelf: !document.getElementById('add-reference-wrap').hidden, crop: document.getElementById('crop-button').textContent }));
    gate('P5/P6', 'Crop-Tree competitor gate before marking; separate "Fell this tree" button', gate1.gated && gate1.fellSelf, JSON.stringify(gate1));
    await settleReads();
    await page.click('#crop-button');
    await page.waitForFunction(() => document.querySelector('.comp-rows') && !document.querySelector('.comp-rows.crop-gated'), null, { timeout: 15000 });
    await sleep(600);
    const cropRingState = (tid) => page.evaluate(async (id) => {
      const ad = await import(new URL('multi/map/view25d/adapter.js', location.href).href);
      const d = ad.getActiveView25dDiagnostics?.();
      const entry = (d?.management?.crop || []).find((c) => c.treeId === id);
      return entry ? { selected: Boolean(entry.selected), opacity: entry.ringOpacity } : null;
    }, tid);
    const ringSel = await cropRingState(target.treeId);
    // Select a different living tree so the Crop Tree becomes unselected and its 2.5D ring softens.
    const otherTree = await page.evaluate(async (excludeId) => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const ad = await import(new URL('multi/map/view25d/adapter.js', location.href).href);
      const d = ad.getActiveView25dDiagnostics?.();
      const canvas = document.querySelector('#view25d-host canvas');
      const a = st.state.view.areas[0];
      for (const t of a.trees.filter((x) => x.isLiving && x.treeId !== excludeId)) {
        const pt = d.projectWorldToClient(t.xm, (t.elevationM || 0) + (t.heightM || 14) * 0.72, t.zm);
        if (!pt || document.elementFromPoint(pt.clientX, pt.clientY) !== canvas) continue;
        const hit = d.hitTestClientPoint(pt.clientX, pt.clientY);
        if (hit && hit.hitKind === 'tree' && hit.treeId === t.treeId) return { x: pt.clientX, y: pt.clientY };
      }
      return null;
    }, target.treeId);
    if (otherTree) { await page.mouse.click(otherTree.x, otherTree.y); await sleep(500); }
    const ringSoft = await cropRingState(target.treeId);
    gate('P8', '2.5D Crop-Tree ring emphasised when selected and softened when unselected',
      Boolean(ringSel && ringSoft && ringSel.selected && ringSel.opacity === 1 && !ringSoft.selected && ringSoft.opacity > 0 && ringSoft.opacity < 1),
      'selected ' + JSON.stringify(ringSel) + ', ordinary ' + JSON.stringify(ringSoft));
    const snap = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); const e = p.lessons['01-reading-releasing']; return e && e.thenSnapshot; });
    note('Then snapshot: tree ' + (snap && snap.treeId) + ', year ' + (snap && snap.then.year) + ', competition ' + JSON.stringify(snap && snap.then.competition) + ', stand ' + JSON.stringify(snap && snap.then.stand));
    // Drive the real Stage 1 UI steps (first release -> 1 Habitat Tree -> 3 more Rack 1 Crop Trees with rivals -> Extend Rack 2)
    // so rack1ReleaseLinks populates genuinely and Stage 1 reaches thinning-execute, where Approve carries the gold highlight.
    const queueOneRivalForSelectedCrop = async () => {
      await page.waitForFunction(() => Boolean(document.querySelector('#competition-content input[data-draft]:not(:disabled)')), null, { timeout: 15000 });
      const rivalId = await page.$eval('#competition-content input[data-draft]:not(:disabled)', (el) => el.dataset.draft);
      await page.click(`#competition-content input[data-draft="${rivalId}"]`);
      await page.waitForFunction((id) => document.querySelector(`#competition-content input[data-draft="${id}"]`)?.checked &&
        !document.getElementById('add-form').hidden, rivalId, { timeout: 15000 });
      const before = (await view(page)).pending.length;
      await settleReads();
      await page.click('#add-button');
      // The report disappears briefly during refresh. A queued rival can remain in the top five as a disabled row.
      await page.waitForFunction(async ({ id, count }) => {
        const { state: s } = await import(new URL('multi/store.js', location.href));
        return !s.busy && !s.batch && s.view.pending.length === count && s.view.pending.some(order => order.treeId === id);
      }, { id: rivalId, count: before + 1 }, { timeout: 30000 });
      await waitForCompetition(page);
      const selectable = await page.locator(`#competition-content input[data-draft="${rivalId}"]:enabled`).count();
      if (selectable) throw new Error('Pending rival still available to add: ' + rivalId);
    };
    await selectTreeViaQuickId(page, target.treeId);
    await queueOneRivalForSelectedCrop();
    await page.waitForFunction(() => document.querySelector('#learn-step [data-tutorial-step-id="habitat"]') !== null, null, { timeout: 12000 });
    // Pick a Rack 1 living tree not marked Crop/Pending and designate as Habitat Tree via real button.
    let v = await view(page);
    const plannedSet = () => new Set(v.pending.map((o) => o.treeId));
    const r1Living = () => v.areas[0].trees.filter((t) => t.isLiving && !v.areas[0].cropTreeIds.includes(t.treeId) && !(v.areas[0].habitatTreeIds || []).includes(t.treeId) && !plannedSet().has(t.treeId)).sort((a, b) => b.dbhCm - a.dbhCm);
    const habCandidate = r1Living().pop();
    await selectTreeViaQuickId(page, habCandidate.treeId);
    await settleReads();
    await page.click('#habitat-button');
    await page.waitForFunction(() => !document.documentElement.classList.contains('busy') && document.querySelector('#learn-step [data-tutorial-step-id="rack1-framework"]') !== null, null, { timeout: 12000 });
    // Mark 3 more Rack 1 Crop Trees and queue 1 rival each via real UI.
    for (let k = 0; k < 3; k++) {
      v = await view(page);
      const nextCrop = r1Living()[0];
      await selectTreeViaQuickId(page, nextCrop.treeId);
      await settleReads();
      await page.click('#crop-button');
      await page.waitForFunction(() => !document.documentElement.classList.contains('busy'), null, { timeout: 12000 });
      await queueOneRivalForSelectedCrop();
    }
    await page.waitForFunction(() => document.querySelector('#learn-step [data-tutorial-step-id="rack2-thinning"]') !== null, null, { timeout: 12000 });
    // Carry across to Rack 2 via the real Extend tab.
    await page.click('[data-pane-button="extend"]');
    await page.waitForFunction(() => { const b = document.getElementById('extend-accept'); return Boolean(b && !b.hidden && !b.disabled); }, null, { timeout: 20000 });
    await settleReads();
    await page.click('#extend-accept');
    await page.waitForSelector('#learn-step [data-tutorial-step-id="prune"]');
    await page.click('#tutorial-continue');
    await page.waitForFunction(() => !document.documentElement.classList.contains('busy') && document.querySelector('#learn-step [data-tutorial-step-id="thinning-execute"]') !== null, null, { timeout: 20000 });
    // R6-c: with Stage 1 at thinning-execute, the Work Plan tab sits beside the floating card and the gold highlight lands on Approve.
    await page.click('[data-pane-button="plan"]');
    await page.waitForFunction(() => document.body.getAttribute('data-plan-overlay') === 'open', null, { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('approve').hasAttribute('data-next-action'), null, { timeout: 15000 });
    const tut = await page.evaluate(() => {
      const dock = document.getElementById('tutorial-dock').getBoundingClientRect();
      const pane = document.getElementById('pane-plan').getBoundingClientRect();
      const hit = document.elementFromPoint(dock.x + dock.width / 2, dock.y + 12);
      return { approveHighlighted: document.getElementById('approve').hasAttribute('data-next-action'), step: (document.querySelector('#learn-step [data-tutorial-step-id]') || {}).getAttribute?.('data-tutorial-step-id'),
        cardOnTop: Boolean(hit && hit.closest('#tutorial-dock')), overlap: dock.right > pane.left, paneLeft: Math.round(pane.left), dockRight: Math.round(dock.right) };
    });
    gate('R6-c', 'Tutorial: Work Plan tab clear of the floating card; gold highlight on the real Approve', tut.approveHighlighted && tut.cardOnTop && !tut.overlap, JSON.stringify(tut));
    await shot(page, 'tutorial-plan-tab');
    await page.click('[data-pane-button="tree"]');
    v = await view(page);
    await settleReads();
    const ap = await api(page, 'api/multi/plan/approve', { fence: fenceOf(v) });
    if (ap.status !== 200) throw new Error('approve HTTP ' + ap.status);
    v = ap.payload.view;
    const receipt = await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey });
    if (receipt.status !== 200) throw new Error('execute HTTP ' + receipt.status);
    for (let i = 0; i < 3; i++) {
      v = await view(page);
      const advanced = await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true });
      if (advanced.status !== 200 || advanced.payload.view.source.ecologicalYear !== i + 1) throw new Error('Failed to advance year ' + (i + 1));
    }
    await page.goto(url);
    await waitReady(page, 'after 3 years');
    // Then vs. Now lives in History (#history-then-now) and Results (#learn-then-now). Open History to verify.
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelector('#history-then-now [data-then-now="graph"]'), null, { timeout: 15000 });
    const tn = await page.evaluate(() => {
      const box = document.getElementById('history-then-now');
      const val = (metric, cls) => { const n = box.querySelector(`[data-tn-metric="${metric}"] [data-tn-value="${cls}"]`); return n ? n.textContent : null; };
      return { graph: Boolean(box.querySelector('[data-then-now="graph"]')), table: Boolean(box.querySelector('[data-then-now="table"]')),
        dbhThen: val('dbh', 'tn-then'), dbhNow: val('dbh', 'tn-now'), baThen: val('basal', 'tn-then'), baNow: val('basal', 'tn-now'),
        comp: box.querySelector('[data-tn-metric="competition"]')?.textContent || '', head: box.querySelector('.tn-head')?.textContent || '',
        labels: [...box.querySelectorAll('.tn-label')].map((n) => n.textContent).slice(0, 2) };
    });
    const vNow = await view(page);
    const treeNow = vNow.areas.find((a) => a.areaId === target.areaId).trees.find((t) => t.treeId === target.treeId);
    gate('R11-a', 'Then vs. Now bars for the captured focal tree and actual years', tn.graph && tn.table && snap && snap.treeId === target.treeId && tn.dbhThen === snap.then.tree.dbhCm.toFixed(1) + ' cm' && tn.dbhNow === treeNow.dbhCm.toFixed(1) + ' cm' &&
      tn.labels[0] === 'Then · Yr ' + snap.then.year && tn.labels[1] === 'Now · Yr ' + vNow.source.ecologicalYear,
      JSON.stringify(tn).slice(0, 400));
    gate('R12-a', 'Competition: two genuine readings or an honest "not recorded"', snap && (snap.then.competition ? /crowding|Select/.test(tn.comp) : /Earlier competition not recorded/.test(tn.comp)), tn.comp.slice(0, 160));
    await page.click('#history-close');
    // Select the focal Crop Tree on the 2.5D canvas so its CURRENT competition is read, then compare in History.
    const focalPoint = await findTreePoint25d(target.areaId, target.treeId);
    if (focalPoint) await page.mouse.click(focalPoint.x, focalPoint.y);
    await page.waitForFunction(async (id) => { const st = await import(new URL('multi/store.js', location.href).href); return st.state.competition && st.state.competition.report && st.state.competition.report.targetTreeId === id; }, target.treeId, { timeout: 15000 });
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelector('#history-then-now [data-tn-metric="competition"] [data-tn-value="tn-now"]'), null, { timeout: 10000 });
    const two = await page.evaluate(async () => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const box = document.getElementById('history-then-now');
      const v = (cls) => { const n = box.querySelector(`[data-tn-metric="competition"] [data-tn-value="${cls}"]`); return n ? n.textContent : null; };
      return { then: v('tn-then'), now: v('tn-now'), engineNow: st.state.competition && st.state.competition.report ? st.state.competition.report.currentTotal : null,
        hypothetical: st.state.competition && st.state.competition.report ? st.state.competition.report.hypotheticalTotal : null };
    });
    gate('R12-c', 'With the focal tree read now, two genuine current-total readings are compared', snap && snap.then.competition && two.then === snap.then.competition.currentTotal.toFixed(3) && two.now === (two.engineNow !== null ? two.engineNow.toFixed(3) : 'x'),
      JSON.stringify(two));
    await shot(page, 'tutorial-then-now');
    await page.click('#history-close');
    // Older snapshot without competition (existing progress) still works and is honest.
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); const e = p.lessons['01-reading-releasing']; delete e.thenSnapshot.then.competition; delete e.thenSnapshot.then.stand; localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify(p)); });
    await page.goto(url);
    await waitReady(page, 'legacy snapshot');
    await page.click('#history-open');
    await page.waitForFunction(() => document.querySelector('#history-then-now [data-tn-metric="competition"]'), null, { timeout: 15000 });
    const legacy = await page.evaluate(() => { const n = document.querySelector('#history-then-now [data-tn-metric="competition"]'); return n ? n.textContent : null; });
    const legacyStored = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); return p.schemaVersion; });
    gate('R12-b', 'Snapshot without a competition baseline shows "Earlier competition not recorded"', /Earlier competition not recorded/.test(legacy || '') && legacyStored === 1, legacy);
    const overflow = await page.evaluate(noOverflowExpr(W));
    gate('OV-tutorial', 'Zero horizontal overflow in tutorial phase', overflow.ok, JSON.stringify(overflow));
  } finally { await context.close(); }
}

// ---------------------------------------------------------------- Deadwood (R13–R15 in 2.5D stand + Map Key) ----------------
async function phaseDeadwood() {
  const { context, page } = await newPage(true);
  try {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await newWoodland(page, { choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1', economyEnabled: true, standingDeadwood: true, stormModel: 1 });
    // Fell three trees in the focused rack with one left as deadwood (stumps + a felled log), then advance to Year 20 (snags + windthrow).
    let v = await view(page);
    const area = v.areas[0];
    const fellIds = area.trees.filter((t) => t.isLiving).sort((a, b) => b.dbhCm - a.dbhCm).slice(0, 3).map((t) => t.treeId);
    for (const id of fellIds) { const r = await api(page, 'api/multi/pending/add', { fence: fenceOf(v), areaId: area.areaId, treeId: id, reason: 'deadwood check' }); v = r.payload.view || await view(page); }
    await api(page, 'api/multi/economy/disposition', { fence: fenceOf(v), areaId: area.areaId, treeId: fellIds[0], disposition: 'LeaveAsDeadwood' });
    v = await view(page);
    const ap = await api(page, 'api/multi/plan/approve', { fence: fenceOf(v) });
    if (ap.status !== 200) throw new Error('approve HTTP ' + ap.status);
    v = ap.payload.view;
    const receipt = await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey });
    if (receipt.status !== 200) throw new Error('execute HTTP ' + receipt.status);
    v = await view(page);
    while (v.source.ecologicalYear < 20) { const adv = await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true }); v = adv.payload.view; }
    await page.goto(url);
    await waitReady(page, 'deadwood Year 20');
    await sleep(1500);
    const d = await page.evaluate(async () => {
      const ad = await import(new URL('multi/map/view25d/adapter.js', location.href).href);
      const st = await import(new URL('multi/store.js', location.href).href);
      const diag = ad.getActiveView25dDiagnostics?.();
      const sym = document.getElementById('ccf-standing-dead');
      const visibleIds = new Set(st.visibleLaneIds(st.allAreas(), st.state.areaId, st.state.singleLaneMode, window.innerWidth));
      let standing = 0, fallen = 0, broken = 0, felledCount = 0;
      for (const a of st.state.stage4.areas) {
        if (!visibleIds.has(a.areaId)) continue;
        felledCount += (st.state.scenes[a.areaId] || []).filter((i) => i.status === 'Felled').length;
        for (const r of a.canopy.fallenDeadwood) {
          if (!r.life) continue;
          if (r.life.stage === 'CompleteBreakdown') { broken++; continue; }
          if (r.life.posture === 'Standing') standing++;
          if (r.life.posture === 'Fallen') fallen++;
        }
      }
      return {
        mounted: Boolean(diag?.mounted),
        counts: diag?.counts || null,
        zoom: diag?.camera?.zoom || null,
        symbolHasImage: Boolean(sym && sym.querySelector('image, use[href="#ccf-deadwood"]')),
        artSource: sym ? sym.getAttribute('data-art-source') : null,
        engine: { visibleRacks: visibleIds.size, felledCount, standing, fallen, broken },
      };
    });
    note('2.5D deadwood diagnostics at Year 20: ' + JSON.stringify(d));
    gate('R13-a', 'Option E snag legend symbol stays vector (no deadwood picture substitution) and 2.5D stand draws snags',
      !d.symbolHasImage && d.artSource === null && d.mounted && d.counts && d.counts.snags > 0, JSON.stringify({ snags: d.counts?.snags, symbolHasImage: d.symbolHasImage }));
    // Repair 1 (F-004): the snag silhouette in the Map Key symbol sheet is measurably irregular.
    const limbs = await page.evaluate(() => [...document.querySelectorAll('#ccf-standing-dead path.snag-limb')].map((p) => {
      const nums = p.getAttribute('d').match(/-?\d+(\.\d+)?/g).map(Number); const x = nums[nums.length - 2], y = nums[nums.length - 1];
      return { angle: Math.atan2(y, x) * 180 / Math.PI, length: Math.hypot(x, y) }; }));
    const stubs = await page.evaluate(() => document.querySelectorAll('#ccf-standing-dead path.snag-stub').length);
    const angles = limbs.map((l) => l.angle).sort((a, b) => a - b);
    const gaps = angles.map((a, i) => (i === angles.length - 1 ? angles[0] + 360 - a : angles[i + 1] - a));
    const lens = limbs.map((l) => l.length);
    const irregular = limbs.length >= 3 && limbs.length <= 6 && stubs >= 2 && Math.max(...gaps) - Math.min(...gaps) >= 25 &&
      Math.max(...lens) / Math.min(...lens) >= 1.8 && Math.max(...lens) <= 100;
    gate('F004', 'Snag branches irregular: unequal gaps (spread ≥ 25°) and lengths (max/min ≥ 1.8), broken stubs, compact', irregular,
      'limbs ' + limbs.length + ', gaps ' + JSON.stringify(gaps.map((g) => Math.round(g))) + ', lengths ' + JSON.stringify(lens.map((l) => Math.round(l))) + ', stubs ' + stubs);
    // Repair 1 (F-006): the unused deadwood picture is no longer fetched and no legacy #ccf-log reference remains.
    const legacy = await page.evaluate(() => ({ ccfLog: Boolean(document.getElementById('ccf-log')) || document.querySelectorAll('use[href="#ccf-log"]').length,
      deadwoodSymbol: Boolean(document.getElementById('ccf-deadwood')) }));
    const pngFetches = summary.requests.filter((u) => /icons\/deadwood\.png/.test(u)).length;
    gate('F006', 'No icons/deadwood.png fetch and no #ccf-log reference', pngFetches === 0 && !legacy.ccfLog && !legacy.deadwoodSymbol, 'deadwood.png requests ' + pngFetches + ', ' + JSON.stringify(legacy));
    gate('R14-a', '2.5D deadwood draws stumps, snags and fallen logs from engine records',
      Boolean(d.counts && d.counts.stumps === d.engine.felledCount && d.counts.snags === d.engine.standing && d.counts.fallenLogs === d.engine.fallen && d.counts.stumps >= 3 && d.counts.fallenLogs > 0),
      JSON.stringify({ drawn: { stumps: d.counts?.stumps, snags: d.counts?.snags, fallenLogs: d.counts?.fallenLogs }, engine: d.engine }));
    await shot(page, 'deadwood-map-fit');
    // Zoom controls zoom the 2.5D camera over the deadwood stand cleanly.
    const zoomBefore = d.zoom;
    for (let i = 0; i < 3; i++) { await page.click('#zoom-in'); await sleep(200); }
    const zoomAfter = await page.evaluate(async () => (await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics?.()?.camera?.zoom || null);
    gate('R14-e', '2.5D zoom controls increase camera zoom over the deadwood stand', Boolean(zoomBefore && zoomAfter && zoomAfter > zoomBefore * 1.2), 'zoom ' + zoomBefore + ' → ' + zoomAfter);
    await shot(page, 'deadwood-map-zoomed');
    // Demo 1 scope boundary: Habitat lens is hidden by data-scope-hide="demo1", while Woodland and Regeneration keep deadwood.
    const habitatHidden = await page.evaluate(() => {
      const btn = document.querySelector('[data-lens-btn="habitat"]');
      return Boolean(btn && getComputedStyle(btn).display === 'none');
    });
    await page.click('[data-lens-btn="regeneration"]');
    await sleep(400);
    const regenDeadwood = await page.evaluate(async () => {
      const ad = await import(new URL('multi/map/view25d/adapter.js', location.href).href);
      const c = ad.getActiveView25dDiagnostics?.()?.counts;
      return { lens: document.querySelector('[data-lens-btn][aria-pressed=true]')?.getAttribute('data-lens-btn'), snags: c?.snags || 0, logs: c?.fallenLogs || 0 };
    });
    gate('R14-f', 'Demo 1 hides Habitat lens; Regeneration lens keeps 2.5D deadwood', habitatHidden && regenDeadwood.lens === 'regeneration' && regenDeadwood.snags > 0 && regenDeadwood.logs > 0, JSON.stringify({ habitatHidden, regenDeadwood }));
    await page.click('#zoom-fit');
    await page.click('[data-lens-btn="woodland"]');
    // Single-rack focus and Map Key legend.
    await page.keyboard.press('m');
    await sleep(1000);
    const single = await page.evaluate(async () => {
      const ad = await import(new URL('multi/map/view25d/adapter.js', location.href).href);
      const c = ad.getActiveView25dDiagnostics?.()?.counts;
      return { snags: c?.snags || 0, stumps: c?.stumps || 0, groundAreas: c?.groundAreas || 0, mode: (await import(new URL('multi/store.js', location.href).href)).state.singleLaneMode };
    });
    gate('R15-a', 'Single-rack and multi-rack 2.5D maps both draw snags and stumps', single.mode === true && single.groundAreas === 1 && single.stumps >= 3 && d.counts.snags > 0, JSON.stringify(single));
    await page.keyboard.press('m');
    await sleep(900);
    if (await page.evaluate(() => document.getElementById('map-key-panel').hidden)) await page.click('#map-key-toggle');
    await page.click('#legend-toggle');
    await sleep(400);
    const legend = await page.evaluate(() => ({ snag: Boolean(document.querySelector('#legend use.snag-branches')), stump: Boolean(document.querySelector('#legend path.dw-stump-cut')), log: Boolean(document.querySelector('#legend path.dw-log-stem')) }));
    gate('R15-b', 'Map Key legend shows snag, stump and fallen-stem samples', legend.snag && legend.stump && legend.log, JSON.stringify(legend));
    await shot(page, 'deadwood-legend');
    const ovDead = await page.evaluate(noOverflowExpr(W));
    gate('OV-deadwood', 'Zero horizontal overflow in Deadwood phase', ovDead.ok, JSON.stringify(ovDead));
  } finally { await context.close(); }
}

const PHASES = { plan: phasePlan, history: phaseHistory, tutorial: phaseTutorial, deadwood: phaseDeadwood };
try {
  for (const phase of phases) {
    try {
      if (args.url) await PHASES[phase]();
      else await withFreshServer(async ({ url: serverUrl }) => {
        url = serverUrl;
        await PHASES[phase]();
      }, { label: 'ui-redesign-' + phase + '-' + tag });
    } catch (error) {
      gate(phase + '-FATAL', 'phase ' + phase + ' completed', false, String(error.stack || error).split('\n').slice(0, 6).join(' | '));
    }
  }
} finally { await browser.close(); }
// Repair 1 (F-003): nothing is filtered away. Entries are classified; only unexpected ones fail the gate.
const expectedConsole = summary.console.filter((c) => c.window);
const unexpectedConsole = summary.console.filter((c) => !c.window);
const expectedNet = summary.network.filter((n) => n.window);
const unexpectedNet = summary.network.filter((n) => !n.window);
const kindOf = (name) => (expectWindows.find((w) => w.name === name) || {}).kind;
const exp409 = expectedConsole.filter((c) => kindOf(c.window) === '409').length;
const expAbort = expectedConsole.filter((c) => kindOf(c.window) === 'abort').length;
summary.consoleClassification = { total: summary.console.length, expected409: exp409, expectedTestAbort: expAbort, unexpected: unexpectedConsole.length };
gate('CONSOLE', 'No unexpected console/page errors (deliberate stale/foreign-fence 409s and test aborts reported separately)', unexpectedConsole.length === 0,
  'total ' + summary.console.length + ' · EXPECTED 409 ' + exp409 + ' · EXPECTED test-abort ' + expAbort + ' ' + JSON.stringify(expectedConsole.map((c) => c.window + ': ' + c.text)) +
  ' · UNEXPECTED ' + unexpectedConsole.length + ' ' + JSON.stringify(unexpectedConsole.map((c) => c.text).slice(0, 5)));
gate('NETWORK', 'No unexpected failed requests or HTTP errors (deliberate 409s / test aborts reported separately)', unexpectedNet.length === 0,
  'total ' + summary.network.length + ' · EXPECTED ' + expectedNet.length + ' ' + JSON.stringify(expectedNet.map((n) => n.window + ': ' + (n.status || n.failure))) +
  ' · UNEXPECTED ' + unexpectedNet.length + ' ' + JSON.stringify(unexpectedNet.slice(0, 5)));
summary.finishedUtc = new Date().toISOString();
summary.failures = failures;
summary.overall = failures === 0 ? 'PASS' : 'FAIL';
writeFileSync(join(out, 'summary-' + tag + '.json'), JSON.stringify(summary, null, 2));
process.stdout.write('OVERALL ' + tag + ' ' + summary.overall + ' (' + failures + ' failed)\n', () => process.exit(failures === 0 ? 0 : 1));
