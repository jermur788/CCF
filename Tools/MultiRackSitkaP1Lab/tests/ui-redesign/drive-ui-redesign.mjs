// CCF-2D-UI-REDESIGN-20261202 (spec multi-2d-ui-redesign-v1): targeted real-server browser checks.
// Drives Playwright Chromium against a running /multi server (real engine, disposable state) at one viewport and prints
// "PASS [id] ..." / "FAIL [id] ..." gate lines plus a JSON summary. Screenshots go to --out (must be outside the repository).
// Usage: node drive-ui-redesign.mjs --url <server>/multi --out <dir> --viewport 1920x1080 [--phases plan,history,tutorial,deadwood]
// Environment: PLAYWRIGHT_MODULE (path to playwright's index.mjs), CHROMIUM (browser executable).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? acc.concat([[a.slice(2), all[i + 1]]]) : acc), []));
const url = args.url;
const out = args.out;
const [W, H] = (args.viewport || '1920x1080').split('x').map(Number);
const phases = (args.phases || 'plan,history,tutorial,deadwood').split(',');
if (!url || !out) { console.error('usage: --url <multi url> --out <dir>'); process.exit(64); }
mkdirSync(out, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
const tag = W + 'x' + H;
const summary = { viewport: tag, startedUtc: new Date().toISOString(), gates: [], notes: [], console: [], network: [], screenshots: [] };
let failures = 0;
const gate = (id, name, ok, detail) => {
  summary.gates.push({ id, name, ok: Boolean(ok), detail });
  if (!ok) failures++;
  console.log((ok ? 'PASS' : 'FAIL') + ' [' + tag + ' ' + id + '] ' + name + (detail ? ' — ' + detail : ''));
};
const note = (text) => { summary.notes.push(text); console.log('INFO [' + tag + '] ' + text); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, headless: true });
const SEED_NONE = `(() => { try { if (localStorage.getItem('ccf.multi.tutorial.v1') === null) localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify({ schemaVersion: 1, opening: 'none', activeLessonId: null, lessons: {}, simplifyOverride: false })); } catch {} })();`;

async function newPage(seedNone) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  if (seedNone) await context.addInitScript(SEED_NONE);
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') summary.console.push({ text: m.text(), at: page.url().replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/') }); });
  page.on('pageerror', (e) => summary.console.push({ text: 'pageerror: ' + e.message }));
  page.on('requestfailed', (r) => summary.network.push({ url: r.url().replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'), failure: r.failure() && r.failure().errorText }));
  page.on('response', (r) => { if (r.status() >= 400 && r.status() !== 409) summary.network.push({ url: r.url().replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'), status: r.status() }); });
  return { context, page };
}
const shot = async (page, name) => {
  const file = join(out, tag + '-' + name + '.png');
  await page.screenshot({ path: file });
  summary.screenshots.push(file);
  return file;
};
// Same-origin fetch from inside the page (the server's Origin guard needs the page origin).
const api = (page, path, body) => page.evaluate(async ([p, b]) => {
  const r = await fetch(p, b === undefined ? { cache: 'no-store' } : { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  let payload = null; try { payload = await r.json(); } catch {}
  return { status: r.status, payload };
}, [path, body]);
const view = async (page) => (await api(page, 'api/multi/view')).payload.view;
const fenceOf = (v) => ({ sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision });
const STORE = `(await import(new URL('multi/store.js', location.href).href))`;
const storeEval = (page, body) => page.evaluate(new Function('return (async () => { const st = ' + STORE + '; ' + body + ' })();'));
async function waitReady(page, what) {
  await page.waitForFunction(() => document.querySelectorAll('#crowns g[data-tree-id]').length > 0 && !document.documentElement.classList.contains('busy'), null, { timeout: 45000 })
    .catch(() => { throw new Error(what + ': map not drawn'); });
  await sleep(400);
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
    const candidates = area.trees.filter((t) => t.isLiving && !crops.has(t.treeId)).sort((a, b) => b.dbhCm - a.dbhCm);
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
async function openPlan(page) {
  await page.click('[data-pane-button="plan"]');
  await page.waitForFunction(() => document.body.getAttribute('data-plan-overlay') === 'open', null, { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]') !== null, null, { timeout: 10000 });
  await sleep(600);
}

// ---------------------------------------------------------------- Work Plan (R1–R6) ----------------------------------------
async function phasePlan() {
  const { context, page } = await newPage(true);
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
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 10000 }).catch(() => {});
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
      const backdrop = getComputedStyle(document.getElementById('plan-backdrop')).display;
      const centre = document.elementFromPoint(10, Math.round(innerHeight / 2));
      return { pane: r(pane), body: r(body), bar: r(bar), rows: rows.length, rowsInView, bodyScrolls: body.scrollHeight > body.clientHeight + 1, metrics,
        tutorialActive, ids, backdrop, leftEdgeHit: centre ? (centre.id || centre.className) : null, racks: document.querySelectorAll('#pending-areas .plan-area').length,
        approveVisible: !document.getElementById('approve').hidden && document.getElementById('approve').getBoundingClientRect().bottom <= innerHeight,
        executeHidden: document.getElementById('execute').hidden };
    });
    const widthRatio = geo.pane.w / W;
    gate('R1-a', 'Overlay centred ~80–85% width over dimmed map', widthRatio >= 0.78 && widthRatio <= 0.86 && Math.abs((geo.pane.x + geo.pane.w / 2) - W / 2) < 4 && geo.backdrop === 'block',
      'width ' + (widthRatio * 100).toFixed(1) + '%, left ' + geo.pane.x.toFixed(0) + ', backdrop ' + geo.backdrop);
    const clipped = await page.evaluate(() => [...document.querySelectorAll('#pending-areas tr[data-plan-row] button[data-remove]')].filter((b) => {
      const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(hit && b.contains(hit)); }).length);
    gate('R1-b', '14 Fell rows across 2 racks visible without scrolling the tree list (every Remove reachable)', geo.rows === 14 && geo.rowsInView === 14 && geo.racks === 2 && clipped === 0,
      geo.rows + ' rows, ' + geo.rowsInView + ' inside the body box, covered Remove buttons ' + clipped + ', rack sections ' + geo.racks +
      (geo.bodyScrolls ? ' (body scrolls only for notes/receipt below the tables)' : ', body does not scroll'));
    gate('R1-c', 'Summary (6 metrics) and commitment bar on screen', geo.metrics === 6 && geo.bar.bottom <= H && geo.pane.bottom <= H && geo.approveVisible,
      'metrics ' + geo.metrics + ', bar bottom ' + geo.bar.bottom.toFixed(0) + '/' + H + ', Approve visible ' + geo.approveVisible);
    gate('R1-d', 'Existing Work Plan IDs present exactly once', geo.ids.every(([, n]) => n === 1), JSON.stringify(geo.ids.filter(([, n]) => n !== 1)));
    gate('R1-e', 'Dimmed map is not interactable (backdrop takes the click point)', geo.leftEdgeHit === 'plan-backdrop', 'element at left edge: ' + geo.leftEdgeHit);
    gate('R5-a', 'Execute not available before approval', geo.executeHidden, '');
    await shot(page, 'plan-overlay-14-pending');
    // R2: metrics equal the engine display strings.
    const m = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#plan-metrics [data-metric]')].map((n) => [n.getAttribute('data-metric'), n.querySelector('.plan-metric-value').textContent + ' | ' + ((n.querySelector('.plan-metric-note') || {}).textContent || '')])));
    const econ = (await api(page, 'api/multi/economy/view')).payload;
    const q = econ && (econ.economy || econ).activeQuote;
    const e2 = econ && (econ.economy || econ);
    const h = q && q.harvestJob;
    const expectContractor = q ? q.contractorHarvestCostDisplay : null;
    gate('R2-a', 'Metrics reuse engine quote displays', q && m.contractor.startsWith(expectContractor) && m.income.startsWith(q.timberSaleRevenueDisplay) && m.net.startsWith(q.netCashDeltaDisplay) &&
      (!h || m.volume.startsWith(h.totalStemVolumeDisplay)) && m.fells.startsWith('14'),
      JSON.stringify(m).slice(0, 400));
    gate('R2-b', 'Minimum fee note follows engine flag/value', !h || (h.minimumJobFloorApplied ? m.contractor.includes(e2.minimumHarvestFloorDisplay) : m.contractor.includes('not applied')),
      h ? 'floorApplied=' + h.minimumJobFloorApplied + ' floor=' + e2.minimumHarvestFloorDisplay : 'no harvest job in quote');
    // R3: projection equals an independent API read.
    const v1 = await view(page);
    const proj = await api(page, 'api/multi/plan/projection', { fence: fenceOf(v1) });
    const expectBa = proj.payload ? proj.payload.before.basalAreaM2PerHa.toFixed(1) + ' → ' + proj.payload.after.basalAreaM2PerHa.toFixed(1) : null;
    gate('R3-a', 'Projected basal area equals the server projection for the pending set', proj.status === 200 && m.basal.startsWith(expectBa) && proj.payload.fellCount === 14 && proj.payload.fellSet === 'Pending',
      'page "' + m.basal + '" vs api "' + expectBa + '" (fellCount ' + (proj.payload && proj.payload.fellCount) + ')');
    const v1b = await view(page);
    gate('R3-b', 'Projection read changes nothing', v1b.planStateRevision === v1.planStateRevision && JSON.stringify(v1b.source) === JSON.stringify(v1.source), '');
    const stale = await api(page, 'api/multi/plan/projection', { fence: { ...fenceOf(v1), planStateRevision: v1.planStateRevision - 1 } });
    gate('R3-c', 'Stale fence refused (409)', stale.status === 409 && stale.payload.refusal && stale.payload.refusal.code === 'PlayerPlanStateStale', 'HTTP ' + stale.status);
    // R4: disposition change refreshes the quote from the server.
    const firstRow = await page.$eval('#pending-areas tr[data-plan-row]', (r) => ({ tree: r.getAttribute('data-plan-row'), area: r.getAttribute('data-area') }));
    const incomeBefore = m.income;
    await page.click(`#pending-areas button[data-disposition-tree="${firstRow.tree}"][data-disposition-value="LeaveAsDeadwood"]`);
    await page.waitForFunction((t) => { const b = document.querySelector(`button[data-disposition-tree="${t}"][data-disposition-value="LeaveAsDeadwood"]`); return b && b.getAttribute('aria-pressed') === 'true'; }, firstRow.tree, { timeout: 10000 }).catch(() => {});
    await sleep(500);
    const econ2 = (await api(page, 'api/multi/economy/view')).payload;
    const pendDisp = ((econ2.economy || econ2).pendingFellDispositions || []).find((d) => d.treeId === firstRow.tree);
    const incomeAfter = await page.$eval('#plan-metrics [data-metric="income"] .plan-metric-value', (n) => n.textContent);
    gate('R4-a', 'Disposition change goes through the server and refreshes the quote', pendDisp && pendDisp.disposition === 'LeaveAsDeadwood' && incomeAfter === (econ2.economy || econ2).activeQuote.timberSaleRevenueDisplay,
      'server disposition ' + (pendDisp && pendDisp.disposition) + '; income ' + incomeBefore.split(' |')[0] + ' → ' + incomeAfter);
    const rowCells = await page.$eval('#pending-areas tr[data-plan-row]', (r) => [...r.children].map((c) => c.textContent.trim()));
    gate('R4-b', 'Compact row: label, species, DBH, disposition, executor, Remove', rowCells.length === 6 && /^R\d+-/.test(rowCells[0]) && /Sitka/.test(rowCells[1]) && /^\d+\.\d$/.test(rowCells[2]) && /Contractor/.test(rowCells[4]) && /Remove/.test(rowCells[5]),
      JSON.stringify(rowCells));
    // R4: Remove one tree -> order and quote change, projection updates.
    const revBefore = (await view(page)).planStateRevision;
    const contractorBefore = await page.$eval('#plan-metrics [data-metric="contractor"] .plan-metric-value', (n) => n.textContent);
    await page.click(`#pending-areas button[data-remove="${firstRow.tree}"]`);
    await page.waitForFunction((n) => document.querySelectorAll('#pending-areas tr[data-plan-row]').length === n, 13, { timeout: 10000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelector('#plan-metrics [data-metric="basal"]').getAttribute('data-projection') === 'current', null, { timeout: 10000 }).catch(() => {});
    await sleep(400);
    const v2 = await view(page);
    const proj2 = await api(page, 'api/multi/plan/projection', { fence: fenceOf(v2) });
    const after = await page.evaluate(() => ({ rows: document.querySelectorAll('#pending-areas tr[data-plan-row]').length,
      basal: document.querySelector('#plan-metrics [data-metric="basal"] .plan-metric-value').textContent,
      fells: document.querySelector('#plan-metrics [data-metric="fells"] .plan-metric-value').textContent,
      contractor: document.querySelector('#plan-metrics [data-metric="contractor"] .plan-metric-value').textContent }));
    gate('R4-c', 'Remove changes orders, quote and projection', after.rows === 13 && v2.pending.length === 13 && v2.planStateRevision !== revBefore && after.fells === '13' &&
      after.basal.startsWith(proj2.payload.after ? proj2.payload.before.basalAreaM2PerHa.toFixed(1) + ' → ' + proj2.payload.after.basalAreaM2PerHa.toFixed(1) : '?'),
      'rows ' + after.rows + ', contractor ' + contractorBefore + ' → ' + after.contractor + ', basal ' + after.basal);
    // R1/R6: close (button, Escape, backdrop) never mutates the plan; focus returns.
    const s0 = await planSnapshot(page);
    await page.click('#plan-close');
    const closed1 = await page.evaluate(() => document.body.getAttribute('data-plan-overlay'));
    await page.click('[data-pane-button="plan"]');
    await sleep(300);
    await page.keyboard.press('Escape');
    const closed2 = await page.evaluate(() => ({ overlay: document.body.getAttribute('data-plan-overlay'), focus: document.activeElement && document.activeElement.getAttribute('data-pane-button') }));
    await page.click('[data-pane-button="plan"]');
    await sleep(300);
    await page.mouse.click(8, Math.round(H / 2));
    const closed3 = await page.evaluate(() => document.body.getAttribute('data-plan-overlay'));
    const s1 = await planSnapshot(page);
    gate('R6-a', 'Close button / Escape / backdrop close the overlay without changing the plan', closed1 === 'closed' && closed2.overlay === 'closed' && closed3 === 'closed' && s0 === s1,
      'states ' + [closed1, closed2.overlay, closed3].join(',') + '; plan unchanged ' + (s0 === s1) + '; focus after Escape on tab: ' + closed2.focus);
    gate('R6-b', 'Focus returns to the opener after Escape', closed2.focus === 'plan', 'focused tab ' + closed2.focus);
    note('initial 14-order plan snapshot ' + (before.length > 0 ? 'captured' : 'missing') + '; open/close compared per action in R6-a');
    // Keyboard shortcut W opens; R5 approve.
    await page.keyboard.press('w');
    await page.waitForFunction(() => document.body.getAttribute('data-plan-overlay') === 'open', null, { timeout: 5000 });
    await page.click('#approve');
    await page.waitForFunction(() => !document.getElementById('execute').hidden, null, { timeout: 15000 }).catch(() => {});
    await sleep(500);
    const ap = await page.evaluate(() => ({ removes: document.querySelectorAll('#pane-plan [data-remove]').length, dispButtons: document.querySelectorAll('#pane-plan [data-disposition-value]').length,
      execute: !document.getElementById('execute').hidden, cancel: !document.getElementById('cancel-approved').hidden, approveHidden: document.getElementById('approve').hidden,
      status: document.getElementById('plan-commit-status').textContent, rows: document.querySelectorAll('#approved-areas tr[data-plan-row]').length }));
    const v3 = await view(page);
    gate('R5-b', 'Approve locks editing; Execute and Cancel appear; quote frozen', v3.approved && ap.removes === 0 && ap.dispButtons === 0 && ap.execute && ap.cancel && ap.approveHidden && ap.rows === 13 && /frozen/.test(ap.status),
      JSON.stringify(ap));
    await shot(page, 'plan-overlay-approved');
    // R5: Execute opens the existing confirmation dialog; Back leaves everything unchanged; Confirm executes without a year change.
    const yearBefore = v3.source.ecologicalYear;
    await page.click('#execute');
    await page.waitForFunction(() => document.getElementById('execute-dialog').open, null, { timeout: 5000 });
    await shot(page, 'plan-execute-confirm');
    await page.click('#execute-back');
    await sleep(300);
    const vb = await view(page);
    const backOk = vb.approved && vb.events.length === v3.events.length;
    await page.click('#execute');
    await page.waitForFunction(() => document.getElementById('execute-dialog').open, null, { timeout: 5000 });
    await page.click('#execute-confirm');
    await page.waitForFunction((n) => true, null);
    let v4 = null;
    for (let i = 0; i < 40; i++) { v4 = await view(page); if (v4.events.length > v3.events.length) break; await sleep(250); }
    gate('R5-c', 'Execute uses the separate confirmation and does not advance the year', backOk && v4.events.length === v3.events.length + 1 && v4.source.ecologicalYear === yearBefore && !v4.approved,
      'Back kept plan ' + backOk + '; events ' + v3.events.length + ' → ' + v4.events.length + '; year ' + yearBefore + ' → ' + v4.source.ecologicalYear);
    // Cancel approved keeps server semantics (orders are not restored to pending).
    await page.goto(url); await waitReady(page, 'after execute');
    const queued2 = await queueFells(page, 1, 'ui-redesign check: cancel semantics');
    let v5 = await view(page);
    await api(page, 'api/multi/plan/approve', { fence: fenceOf(v5) });
    await page.goto(url); await waitReady(page, 'approved for cancel');
    await openPlan(page);
    await page.click('#cancel-approved');
    for (let i = 0; i < 20; i++) { v5 = await view(page); if (!v5.approved) break; await sleep(250); }
    gate('R5-d', 'Cancel approved withdraws the plan with existing server semantics', !v5.approved && queued2.length === 2, 'approved ' + Boolean(v5.approved) + ', pending after cancel ' + v5.pending.length);
    // Mixed-work plan: Prune + Fell rows both kept.
    await page.goto(url); await waitReady(page, 'mixed');
    let v6 = await view(page);
    let pruned = null;
    for (const t of v6.areas[0].trees.filter((x) => x.isLiving).slice(0, 80)) {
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
    // Economy Off: no invented zero money.
    await newWoodland(page, { choice: 'custom', recipe: STARTER_RECIPE, economyEnabled: false });
    await queueFells(page, 2, 'ui-redesign check: Money Off');
    await page.goto(url); await waitReady(page, 'money off');
    await openPlan(page);
    const off = await page.evaluate(() => ({ text: document.getElementById('plan-metrics').innerText, quoteHidden: document.getElementById('plan-quote-details').hidden }));
    gate('R2-c', 'Money Off shows "Not quoted", never €0', /Not quoted/.test(off.text) && !/€\s?0([.,]00)?\b/.test(off.text) && off.quoteHidden, off.text.replace(/\s+/g, ' ').slice(0, 300));
    await shot(page, 'plan-overlay-money-off');
  } finally { await context.close(); }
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
    gate('R9-a', 'Diameter labelled Quadratic mean DBH, never average DBH', /Quadratic mean DBH/.test(ov.qmdTitle) && !ov.avgDbhInCharts, ov.qmdTitle);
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
    const staleTl = await api(page, 'api/multi/history/timeline', { fence: { ...fenceOf(await view(page)), sessionId: '0'.repeat(32) } });
    gate('R8-b', 'Timeline refuses a foreign session fence (409)', staleTl.status === 409, 'HTTP ' + staleTl.status);
    gate('R9-b', 'Money series come from recorded settlements; regeneration labelled as abundance', tl.payload.economyActive && years.some((r) => r.economy && r.economy.cumulativeSoldVolumeM3 >= 0) && /abundance/i.test(tl.payload.regenerationLabel),
      'economyActive ' + tl.payload.economyActive + ', regen "' + ov.regen.replace(/\s+/g, ' ').slice(0, 80) + '"');
    // R10: thinning year and quiet year.
    const pick = async (y) => {
      await page.click(`#history-year-list [data-history-year="${y}"]`).catch(async () => {
        await page.click('#history-load-older').catch(() => {});
        await sleep(600);
        await page.click(`#history-year-list [data-history-year="${y}"]`);
      });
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
    // Stale discard: delay timeline responses, advance meanwhile, the old series must never show.
    await page.click('#history-close');
    let delayed = 0;
    await page.route('**/api/multi/history/timeline', async (route) => { delayed++; await sleep(1500); await route.continue(); });
    await page.click('#history-open');
    await sleep(200);
    const vNow = await view(page);
    await api(page, 'api/multi/year/advance', { fence: fenceOf(vNow), consentToCancelWork: true });
    await storeEval(page, 'await st.hooks.reread(false); return true;');
    await page.waitForFunction(() => { const h = document.querySelector('#history-detail-pane .history-card-head h3'); return h && /Year 17/.test(h.textContent); }, null, { timeout: 20000 }).catch(() => {});
    const shown = await page.evaluate(() => (document.querySelector('#history-detail-pane .history-card-head h3') || {}).textContent);
    const stateKey = await storeEval(page, 'return { key: st.state.historyTimelineKey, end: st.state.historyTimeline && st.state.historyTimeline.endYear, year: st.state.view.source.ecologicalYear };');
    await page.unroute('**/api/multi/history/timeline');
    gate('R8-d', 'In-flight timeline discarded after Advance; shown series matches the new state', /Year 17/.test(shown || '') && stateKey.end === 17 && stateKey.year === 17,
      'delayed requests ' + delayed + '; heading "' + shown + '"; state ' + JSON.stringify(stateKey).slice(0, 160));
  } finally { await context.close(); }
}

// ---------------------------------------------------------------- Tutorial preservation + Then vs. Now (R11/R12) ------------
async function phaseTutorial() {
  const { context, page } = await newPage(false);
  try {
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('tutorial-opening') && document.getElementById('tutorial-opening').open, null, { timeout: 20000 });
    // Earlier phases leave unsaved progress on this disposable server; start from a clean session so the starter woodland is
    // created without the "discard unsaved progress?" confirmation (test isolation only; the opening dialog is unaffected).
    const v0 = await view(page);
    await api(page, 'api/multi/woodland/new', { choice: 'ma-1', economyEnabled: false, fence: fenceOf(v0), confirmDiscardUnsaved: true });
    await page.reload();
    await page.waitForFunction(() => document.getElementById('tutorial-opening') && document.getElementById('tutorial-opening').open, null, { timeout: 20000 });
    const pages = [];
    for (let i = 0; i < 3; i++) {
      pages.push(await page.$eval('#tutorial-intro-page', (n) => n.textContent).catch(() => null));
      if (i < 2) await page.click('#tutorial-intro-next');
    }
    gate('P4', 'Original three-page introduction intact', pages.join('|') === 'Page 1 of 3|Page 2 of 3|Page 3 of 3', pages.join('|'));
    await page.click('[data-tutorial-opening="guided"]');
    await waitReady(page, 'starter woodland');
    await page.waitForFunction(() => document.getElementById('tutorial-dock').getAttribute('data-tutorial-active') === 'true', null, { timeout: 15000 });
    const dock = await page.evaluate(() => { const b = document.getElementById('tutorial-dock').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width }; });
    await page.click('#tutorial-dock-toggle');
    const collapsed = await page.evaluate(() => document.getElementById('tutorial-dock').getAttribute('data-collapsed'));
    await page.click('#tutorial-dock-toggle');
    const restored = await page.evaluate(() => document.getElementById('tutorial-dock').getAttribute('data-collapsed'));
    gate('P2', 'Floating tutorial card top-left over the map; minimise and restore', dock.x < 40 && dock.y < 200 && collapsed === 'true' && restored === 'false', JSON.stringify({ dock, collapsed, restored }));
    const gold = await page.evaluate(() => { const n = document.querySelector('[data-next-action]'); return n ? getComputedStyle(n).outlineColor : null; });
    gate('P3', 'Yellow-gold next-action highlight present', Boolean(gold) && /241, 213, 142/.test(gold), 'outline ' + gold);
    // Read steps -> crop step.
    for (let i = 0; i < 2; i++) { await page.click('#tutorial-continue').catch(() => {}); await sleep(400); }
    // Select the largest living tree in Rack 1 by a store call (presentation selection), then mark it as Crop Tree via the UI button.
    // Pick the largest living Rack 1 tree whose crown centre is really on screen (not under the floating card), then click it.
    const target = await page.evaluate(async () => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const a = st.state.view.areas[0];
      for (const t of a.trees.filter((x) => x.isLiving).sort((p, q) => q.dbhCm - p.dbhCm)) {
        const c = document.querySelector(`#crowns g[data-tree-id="${t.treeId}"] circle.crown`);
        if (!c) continue;
        const r = c.getBoundingClientRect();
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (hit && hit.closest('#map') && hit.closest(`g[data-tree-id="${t.treeId}"]`)) return { areaId: a.areaId, treeId: t.treeId, x, y };
      }
      return null;
    });
    if (!target) throw new Error('no clickable Rack 1 tree');
    await page.mouse.click(target.x, target.y);
    await page.waitForFunction(() => !document.getElementById('inspector-body').hidden, null, { timeout: 10000 }).catch(() => {});
    await sleep(800);
    const gate1 = await page.evaluate(() => ({ gated: Boolean(document.querySelector('.comp-rows.crop-gated')) || Boolean(document.querySelector('.comp-gate-note')),
      fellSelf: !document.getElementById('add-reference-wrap').hidden, crop: document.getElementById('crop-button').textContent }));
    gate('P5/P6', 'Crop-Tree competitor gate before marking; separate "Fell this tree" button', gate1.gated && gate1.fellSelf, JSON.stringify(gate1));
    await page.click('#crop-button');
    await page.waitForFunction(() => document.querySelector('.comp-rows') && !document.querySelector('.comp-rows.crop-gated'), null, { timeout: 15000 }).catch(() => {});
    await sleep(1200);
    const ring = await page.evaluate(() => { const r = document.querySelector('use.crop-ring'); return r ? r.getAttribute('stroke-opacity') : null; });
    await page.click('#inspect-close').catch(() => {});
    await sleep(500);
    const ringSoft = await page.evaluate(() => { const r = document.querySelector('use.crop-ring'); return r ? r.getAttribute('stroke-opacity') : null; });
    gate('P8', 'Crop-Tree ring 46% when not selected, emphasised when selected', ringSoft === '0.46' && ring !== '0.46', 'selected ' + ring + ', ordinary ' + ringSoft);
    const snap = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); const e = p.lessons['01-reading-releasing']; return e && e.thenSnapshot; });
    note('Then snapshot: tree ' + (snap && snap.treeId) + ', year ' + (snap && snap.then.year) + ', competition ' + JSON.stringify(snap && snap.then.competition) + ', stand ' + JSON.stringify(snap && snap.then.stand));
    // Thin around it, execute, advance 3 years (API), then read Then vs. Now in Learn.
    let v = await view(page);
    const comp = await api(page, 'api/multi/competition', { fence: fenceOf(v), areaId: target.areaId, treeId: target.treeId });
    const competitors = comp.payload && comp.payload.competition ? comp.payload.competition.topFive.map((n) => n.treeId) : [];
    for (const id of competitors.slice(0, 3)) { const r = await api(page, 'api/multi/pending/add', { fence: fenceOf(v), areaId: target.areaId, treeId: id, reason: 'release' }); v = r.payload.view || await view(page); }
    // R6: with a lesson running, the Work Plan overlay sits beside the floating card and the gold highlight lands on the real Approve.
    await page.goto(url);
    await waitReady(page, 'tutorial with pending release');
    await page.click('[data-pane-button="plan"]');
    await page.waitForFunction(() => document.body.getAttribute('data-plan-overlay') === 'open', null, { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('approve').hasAttribute('data-next-action'), null, { timeout: 10000 }).catch(() => {});
    const tut = await page.evaluate(() => {
      const dock = document.getElementById('tutorial-dock').getBoundingClientRect();
      const pane = document.getElementById('pane-plan').getBoundingClientRect();
      const hit = document.elementFromPoint(dock.x + dock.width / 2, dock.y + 12);
      return { approveHighlighted: document.getElementById('approve').hasAttribute('data-next-action'), step: (document.querySelector('#learn-step [data-tutorial-step]') || {}).getAttribute?.('data-tutorial-step'),
        cardOnTop: Boolean(hit && hit.closest('#tutorial-dock')), overlap: dock.right > pane.left, paneLeft: Math.round(pane.left), dockRight: Math.round(dock.right) };
    });
    gate('R6-c', 'Tutorial: overlay beside the floating card; gold highlight on the real Approve', tut.approveHighlighted && tut.cardOnTop && !tut.overlap, JSON.stringify(tut));
    await shot(page, 'tutorial-plan-overlay');
    await page.keyboard.press('Escape');
    v = await view(page);
    const ap = await api(page, 'api/multi/plan/approve', { fence: fenceOf(v) });
    if (ap.status === 200) { v = ap.payload.view; await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey }); }
    for (let i = 0; i < 3; i++) { v = await view(page); await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true }); }
    await page.goto(url);
    await waitReady(page, 'after 3 years');
    await page.click('#learn-open');
    await page.waitForFunction(() => document.querySelector('#learn-then-now [data-then-now="graph"]'), null, { timeout: 15000 }).catch(() => {});
    // Read the focal tree's current competition so the Now bar can be shown when a genuine Then reading exists.
    await storeEval(page, `st.state.areaId = ${JSON.stringify(target.areaId)}; return true;`);
    const tn = await page.evaluate(() => {
      const box = document.getElementById('learn-then-now');
      const val = (metric, cls) => { const n = box.querySelector(`[data-tn-metric="${metric}"] [data-tn-value="${cls}"]`); return n ? n.textContent : null; };
      return { graph: Boolean(box.querySelector('[data-then-now="graph"]')), table: Boolean(box.querySelector('[data-then-now="table"]')),
        dbhThen: val('dbh', 'tn-then'), dbhNow: val('dbh', 'tn-now'), baThen: val('basal', 'tn-then'), baNow: val('basal', 'tn-now'),
        comp: box.querySelector('[data-tn-metric="competition"]').textContent, head: box.querySelector('.tn-head').textContent,
        labels: [...box.querySelectorAll('.tn-label')].map((n) => n.textContent).slice(0, 2) };
    });
    const vNow = await view(page);
    const treeNow = vNow.areas.find((a) => a.areaId === target.areaId).trees.find((t) => t.treeId === target.treeId);
    gate('R11-a', 'Then vs. Now bars for the captured focal tree and actual years', tn.graph && tn.table && snap && snap.treeId === target.treeId && tn.dbhThen === snap.then.tree.dbhCm.toFixed(1) + ' cm' && tn.dbhNow === treeNow.dbhCm.toFixed(1) + ' cm' &&
      tn.labels[0] === 'Then · Yr ' + snap.then.year && tn.labels[1] === 'Now · Yr ' + vNow.source.ecologicalYear,
      JSON.stringify(tn).slice(0, 400));
    gate('R12-a', 'Competition: two genuine readings or an honest "not recorded"', snap && (snap.then.competition ? /crowding|Select/.test(tn.comp) : /Earlier competition not recorded/.test(tn.comp)), tn.comp.slice(0, 160));
    // Select the focal Crop Tree on the map so its CURRENT competition is read, then compare in Learn (two genuine readings).
    const focalPoint = await page.evaluate((id) => { const c = document.querySelector(`#crowns g[data-tree-id="${id}"] circle.crown`); if (!c) return null;
      const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, target.treeId);
    if (focalPoint) await page.mouse.click(focalPoint.x, focalPoint.y);
    await page.waitForFunction(async (id) => { const st = await import(new URL('multi/store.js', location.href).href); return st.state.competition && st.state.competition.report && st.state.competition.report.targetTreeId === id; }, target.treeId, { timeout: 15000 }).catch(() => {});
    await page.click('#learn-open');
    await page.waitForFunction(() => document.querySelector('#learn-then-now [data-tn-metric="competition"] [data-tn-value="tn-now"]'), null, { timeout: 10000 }).catch(() => {});
    const two = await page.evaluate(async (t) => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const box = document.getElementById('learn-then-now');
      const v = (cls) => { const n = box.querySelector(`[data-tn-metric="competition"] [data-tn-value="${cls}"]`); return n ? n.textContent : null; };
      return { then: v('tn-then'), now: v('tn-now'), engineNow: st.state.competition && st.state.competition.report ? st.state.competition.report.currentTotal : null,
        hypothetical: st.state.competition && st.state.competition.report ? st.state.competition.report.hypotheticalTotal : null };
    }, target);
    gate('R12-c', 'With the focal tree read now, two genuine current-total readings are compared', snap && snap.then.competition && two.then === snap.then.competition.currentTotal.toFixed(3) && two.now === (two.engineNow !== null ? two.engineNow.toFixed(3) : 'x'),
      JSON.stringify(two));
    await shot(page, 'tutorial-then-now');
    // Older snapshot without competition (existing progress) still works and is honest.
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); const e = p.lessons['01-reading-releasing']; delete e.thenSnapshot.then.competition; delete e.thenSnapshot.then.stand; localStorage.setItem('ccf.multi.tutorial.v1', JSON.stringify(p)); });
    await page.goto(url);
    await waitReady(page, 'legacy snapshot');
    await page.click('#learn-open');
    await page.waitForFunction(() => document.querySelector('#learn-then-now [data-tn-metric="competition"]'), null, { timeout: 15000 }).catch(() => {});
    const legacy = await page.evaluate(() => { const n = document.querySelector('#learn-then-now [data-tn-metric="competition"]'); return n ? n.textContent : null; });
    const legacyStored = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')); return p.schemaVersion; });
    gate('R12-b', 'Snapshot without a competition baseline shows "Earlier competition not recorded"', /Earlier competition not recorded/.test(legacy || '') && legacyStored === 1, legacy);
  } finally { await context.close(); }
}

// ---------------------------------------------------------------- Deadwood icons (R13–R15) -----------------------------------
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
    if (ap.status === 200) { v = ap.payload.view; await api(page, 'api/multi/plan/execute', { fence: fenceOf(v), planId: v.approved.planId, executionKey: v.approved.executionKey }); }
    v = await view(page);
    while (v.source.ecologicalYear < 20) { const adv = await api(page, 'api/multi/year/advance', { fence: fenceOf(v), consentToCancelWork: true }); v = adv.payload.view; }
    await page.goto(url);
    await waitReady(page, 'deadwood Year 20');
    await sleep(2500); // async art loads (crowns, icons, the old deadwood picture) settle
    const d = await page.evaluate(() => {
      const snagUses = [...document.querySelectorAll('#crowns use.snag-branches')];
      const stems = [...document.querySelectorAll('#crowns use.snag-stem')];
      const stumps = [...document.querySelectorAll('#crowns path.dw-stump-cut')];
      const logs = [...document.querySelectorAll('#deadwood g.log')];
      const sym = document.getElementById('ccf-standing-dead');
      const snagSmaller = snagUses.every((u) => Number(u.getAttribute('data-snag-reach-m')) < Number(u.getAttribute('data-crown-radius-m')) || Number(u.getAttribute('data-crown-radius-m')) < 0.5);
      const deadGroups = [...document.querySelectorAll('#crowns g.s-NaturalDead')];
      const deadShadows = deadGroups.filter((g) => g.querySelector('circle[fill="url(#canopy-shadow)"]')).length;
      const crossMarks = document.querySelectorAll('.stump-x').length;
      const logDims = logs.slice(0, 5).map((g) => ({ d: g.getAttribute('data-stem-diameter-m'), l: g.getAttribute('data-length-m'), src: g.getAttribute('data-length-source'), bearing: g.getAttribute('data-wind-bearing') }));
      const ids = logs.map((g) => g.getAttribute('data-deadwood-id'));
      return { snags: snagUses.length, stems: stems.length, stumps: stumps.length, logs: logs.length, symbolHasImage: Boolean(sym.querySelector('image, use[href="#ccf-deadwood"]')), artSource: sym.getAttribute('data-art-source'),
        snagSmaller, deadShadows, crossMarks, logDims, dupLogs: ids.length - new Set(ids).size,
        stumpD: stumps.slice(0, 3).map((s) => s.getAttribute('data-stem-diameter-m')), stemD: stems.slice(0, 3).map((s) => s.getAttribute('data-stem-diameter-m')),
        reach: snagUses.slice(0, 3).map((s) => [s.getAttribute('data-snag-reach-m'), s.getAttribute('data-crown-radius-m')]),
        windLogs: logs.filter((g) => g.hasAttribute('data-wind-bearing')).length, decayStaged: logs.filter((g) => /dw-stage-/.test(g.getAttribute('class'))).length,
        dimsUnavailable: document.querySelectorAll('[data-stem-dims="unavailable"]').length,
        ringOpacity: [...document.querySelectorAll('use.crop-ring')].map((r) => r.getAttribute('stroke-opacity')) };
    });
    const st4 = await storeEval(page, `const s = st.state.stage4; const a = s.areas.find((x) => x.areaId === st.state.areaId); const tr = st.state.view.areas.find((x) => x.areaId === st.state.areaId).trees;
      const byId = new Map(tr.map((t) => [t.treeId, t]));
      const felled = st.state.scenes[st.state.areaId].filter((i) => i.status === 'Felled').map((i) => [i.treeId, byId.get(i.treeId).dbhCm]);
      const dead = a.canopy.fallenDeadwood.map((r) => r.life ? r.life.posture + ':' + r.life.stage : 'none');
      return { felled, standing: dead.filter((x) => x.startsWith('Standing')).length, fallen: dead.filter((x) => x.startsWith('Fallen')).length, broken: dead.filter((x) => x.endsWith('CompleteBreakdown')).length };`);
    note('engine deadwood in focused rack: ' + JSON.stringify(st4));
    gate('R13-a', 'Option E snag stays vector after async art load (no deadwood picture substitution)', !d.symbolHasImage && d.artSource === null && d.snags > 0, 'snags ' + d.snags + ', image in symbol ' + d.symbolHasImage);
    gate('R14-a', 'Snag footprint smaller than the former crown, no snag shadow, no stump cross', d.snagSmaller && d.deadShadows === 0 && d.crossMarks === 0, 'reach/crown ' + JSON.stringify(d.reach) + ', shadows ' + d.deadShadows + ', crosses ' + d.crossMarks);
    const stumpOk = st4.felled.length > 0 && d.stumps >= st4.felled.length && d.stumpD.length > 0;
    const sample = st4.felled.length ? (st4.felled[0][1] / 100).toFixed(3) : null;
    gate('R14-b', 'Stump width = recorded stem diameter (dbhCm/100)', stumpOk && d.stumpD.includes(sample), 'stumps ' + d.stumps + ', first felled dbh→m ' + sample + ', drawn ' + JSON.stringify(d.stumpD));
    gate('R14-c', 'Fallen stems use recorded diameter and the disclosed height proxy; wind direction kept; no duplicates', d.logs > 0 && d.logDims.every((x) => x.d && x.l && x.src === 'height-proxy') && d.dupLogs === 0 && d.windLogs > 0,
      'logs ' + d.logs + ', wind-rotated ' + d.windLogs + ', decay-staged ' + d.decayStaged + ', sample ' + JSON.stringify(d.logDims.slice(0, 2)));
    // Exact set comparison over every rack drawn on the map: drawn snag tree IDs = active Standing records, drawn log IDs =
    // active Fallen records (CompleteBreakdown excluded), each exactly once.
    const ghost = await page.evaluate(async () => {
      const st = await import(new URL('multi/store.js', location.href).href);
      const drawnAreas = new Set([...document.querySelectorAll('#crowns g[data-tree-id]')].map((g) => g.getAttribute('data-area-id') || st.state.areaId));
      const standing = new Set(); const fallen = new Set(); let broken = 0;
      for (const a of st.state.stage4.areas) {
        if (!drawnAreas.has(a.areaId)) continue;
        for (const r of a.canopy.fallenDeadwood) {
          if (!r.life) continue;
          if (r.life.stage === 'CompleteBreakdown') { broken++; continue; }
          if (r.life.posture === 'Standing') standing.add(r.treeId);
          if (r.life.posture === 'Fallen') fallen.add(r.deadwoodId);
        }
      }
      const snagIds = [...document.querySelectorAll('#crowns use.snag-branches')].map((u) => u.closest('g[data-tree-id]').getAttribute('data-tree-id'));
      const logIds = [...document.querySelectorAll('#deadwood g.log')].map((g) => g.getAttribute('data-deadwood-id'));
      const same = (arr, set) => arr.length === set.size && new Set(arr).size === arr.length && arr.every((x) => set.has(x));
      return { racks: drawnAreas.size, standing: standing.size, fallen: fallen.size, broken, snags: snagIds.length, logs: logIds.length, snagsMatch: same(snagIds, standing), logsMatch: same(logIds, fallen) };
    });
    gate('R14-d', 'Snags/logs drawn exactly once per active record; fully decayed records draw nothing', ghost.snagsMatch && ghost.logsMatch && d.dimsUnavailable === 0,
      JSON.stringify(ghost) + ', unavailable dims ' + d.dimsUnavailable);
    await shot(page, 'deadwood-map-fit');
    // Zoom: world geometry scales with the map (screen length of a log grows), and zoom controls work.
    const measure = () => page.evaluate(() => { const g = document.querySelector('#deadwood g.log path.dw-log-stem'); const s = document.querySelector('#crowns use.snag-stem');
      return { log: g ? Math.max(g.getBoundingClientRect().width, g.getBoundingClientRect().height) : null, stem: s ? s.getBoundingClientRect().width : null }; });
    const m0 = await measure();
    for (let i = 0; i < 3; i++) { await page.click('#zoom-in'); await sleep(250); }
    const m1 = await measure();
    gate('R14-e', 'Deadwood scales with zoom (zoom controls work)', m0.log && m1.log > m0.log * 1.5 && m1.stem > m0.stem * 1.5, 'log px ' + (m0.log || 0).toFixed(1) + ' → ' + (m1.log || 0).toFixed(1) + ', stem px ' + (m0.stem || 0).toFixed(1) + ' → ' + (m1.stem || 0).toFixed(1));
    // Zoomed inspection screenshot centred on a snag.
    await page.evaluate(() => { const s = document.querySelector('#crowns use.snag-stem'); if (s) s.scrollIntoView(); });
    await shot(page, 'deadwood-map-zoomed');
    // Habitat lens still works.
    await page.click('[data-lens-btn="habitat"]');
    await sleep(500);
    const habitat = await page.evaluate(() => ({ lens: document.getElementById('workspace').getAttribute('data-lens'), snags: document.querySelectorAll('#crowns use.snag-branches').length, logs: document.querySelectorAll('#deadwood g.log').length }));
    gate('R14-f', 'Habitat lens keeps deadwood symbols', habitat.lens === 'habitat' && habitat.snags > 0 && habitat.logs > 0, JSON.stringify(habitat));
    await shot(page, 'deadwood-habitat-lens');
    await page.click('#zoom-fit');
    await page.click('[data-lens-btn="woodland"]');
    // Single-rack focus and legend.
    await page.keyboard.press('m');
    await sleep(1500);
    const single = await page.evaluate(() => ({ snags: document.querySelectorAll('#crowns use.snag-branches').length, stumps: document.querySelectorAll('#crowns path.dw-stump-cut').length, mode: document.getElementById('lane-mode-toggle').getAttribute('aria-pressed') }));
    gate('R15-a', 'Single-rack and multi-rack maps both draw the new symbols', single.snags > 0 && d.snags > 0, 'multi-rack snags ' + d.snags + ', single-rack ' + JSON.stringify(single));
    await page.keyboard.press('m');
    await sleep(1200);
    await page.click('#legend-toggle');
    await sleep(400);
    const legend = await page.evaluate(() => ({ snag: Boolean(document.querySelector('#legend use.snag-branches')), stump: Boolean(document.querySelector('#legend path.dw-stump-cut')), log: Boolean(document.querySelector('#legend path.dw-log-stem')) }));
    gate('R15-b', 'Legend shows the new snag, stump and fallen-stem samples', legend.snag && legend.stump && legend.log, JSON.stringify(legend));
    await shot(page, 'deadwood-legend');
  } finally { await context.close(); }
}

const PHASES = { plan: phasePlan, history: phaseHistory, tutorial: phaseTutorial, deadwood: phaseDeadwood };
for (const p of phases) {
  try { await PHASES[p](); } catch (error) { gate(p + '-FATAL', 'phase ' + p + ' completed', false, String(error && error.stack || error).split('\n').slice(0, 3).join(' | ')); }
}
await browser.close();
const consoleErrors = summary.console.filter((c) => !/409 \(Conflict\)/.test(c.text));
gate('CONSOLE', 'No console/page errors', consoleErrors.length === 0, JSON.stringify(consoleErrors.slice(0, 5)));
gate('NETWORK', 'No failed requests or unexpected HTTP errors', summary.network.length === 0, JSON.stringify(summary.network.slice(0, 5)));
summary.finishedUtc = new Date().toISOString();
summary.failures = failures;
summary.overall = failures === 0 ? 'PASS' : 'FAIL';
writeFileSync(join(out, 'summary-' + tag + '.json'), JSON.stringify(summary, null, 2));
process.stdout.write('OVERALL ' + tag + ' ' + summary.overall + ' (' + failures + ' failed)\n', () => process.exit(failures === 0 ? 0 : 1));
