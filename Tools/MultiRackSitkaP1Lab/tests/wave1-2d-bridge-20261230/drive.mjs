// Real clicks through Scenario 1 Stage 1 → Year 4 → Stage 2, then a Money-on custom woodland. Run from the lab after the
// Release build, one Chromium at a time:
//   node tests/wave1-2d-bridge-20261230/drive.mjs s1 1280      (or 1920)
//   node tests/wave1-2d-bridge-20261230/drive.mjs money 1280
// CCF_WAVE1_BEFORE=1 with UI_DLL=<older build> photographs the behaviour this work replaced and checks that it still fails.
// CCF_WAVE1_OUT sets the folder. The 3D view is played by the driver through the real bridge API. No Unity is started.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const scene = process.argv[2] || 's1';
const width = Number(process.argv[3] || 1280);
const height = width * 9 / 16;
const before = process.env.CCF_WAVE1_BEFORE === '1';
const output = process.env.CCF_WAVE1_OUT || join(homedir(), 'ccf-scratch', 'wave1-2d-bridge');
await mkdir(output, { recursive: true });
let checks = 0;
const check = (ok, what) => { assert.ok(ok, what); checks++; console.log('ok', what); };

async function run({ url, baseUrl }) {
  assert.ok(!['34567', '33767', '43649', '46593'].includes(new URL(url).port));
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().slice(baseUrl.length)); });
  await page.addInitScript(() => {
    window.csp = [];
    document.addEventListener('securitypolicyviolation', e => csp.push(e.violatedDirective));
  });
  const at = selector => page.locator(selector);
  const click = selector => at(selector).click();
  const pane = () => at('#side').getAttribute('data-pane');
  const openPane = async name => {
    if (!await at('#side .view-tabs [data-pane-button="' + name + '"]').isVisible()) await click('#side-more');
    await click('#side .view-tabs [data-pane-button="' + name + '"]');
    await page.waitForFunction(want => document.querySelector('#side').dataset.pane === want, name);
  };
  const step = id => at('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
  const stepNow = () => at('#learn-step [data-tutorial-step-id]').getAttribute('data-tutorial-step-id');
  const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const key = async name => { await at('#view25d-host').focus(); await page.keyboard.press(name); };
  const label = () => page.evaluate(() => store.selectedId() && store.treeLabel(store.selectedId()));
  const pending = () => page.evaluate(() => store.state.view.pending.length);
  const shot = async name => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve => setTimeout(resolve, 350));
    });
    await page.screenshot({ path: join(output, name + '-' + (before ? 'before-' : '') + width + '.png') });
  };
  const select = async wanted => {
    await idle();
    if (!await at('#quick-id').isVisible()) await openPane('tree');
    await at('#quick-id').fill(wanted);
    await at('#quick-id').press('Enter');
    await page.waitForFunction(want => !store.state.busy && store.selectedId() && store.treeLabel(store.selectedId()) === want, wanted);
  };
  const fell = async wanted => {
    const count = await pending();
    await select(wanted);
    await click('#add-reference:enabled');
    await page.waitForFunction(n => store.state.view.pending.length === n && !store.state.busy, count + 1);
  };
  // A real mouse click on a stem the map itself says is there.
  const clickTree = async (rack, crops, not = null) => {
    const found = await page.evaluate(([index, wantCrop, skip]) => {
      const d = diag();
      const canvas = document.querySelector('#view25d-host canvas');
      const area = store.state.view.areas[index];
      for (const tree of area.trees) {
        if (!tree.isLiving || area.cropTreeIds.includes(tree.treeId) !== wantCrop || area.habitatTreeIds.includes(tree.treeId) ||
          store.state.view.pending.some(o => o.treeId === tree.treeId) || store.treeLabel(tree.treeId) === skip) continue;
        for (const f of [0.75, 0.6, 0.88, 0.45, 0.3]) {
          const p = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * f, tree.zm);
          if (!p || document.elementFromPoint(p.clientX, p.clientY) !== canvas) continue;
          const hit = d.hitTestClientPoint(p.clientX, p.clientY);
          if (hit?.hitKind === 'tree' && hit.treeId === tree.treeId) return { x: p.clientX, y: p.clientY, label: store.treeLabel(tree.treeId) };
        }
      }
      return null;
    }, [rack, crops, not]);
    assert.ok(found, 'a clickable tree in Rack ' + (rack + 1));
    await page.mouse.click(found.x, found.y);
    await page.waitForFunction(want => store.selectedId() && store.treeLabel(store.selectedId()) === want && !store.state.busy, found.label);
    return found.label;
  };
  const inView = selector => page.evaluate(sel => {
    const node = document.querySelector(sel);
    if (!node?.checkVisibility()) return false;
    const box = node.getBoundingClientRect();
    const x = box.x + box.width / 2;
    return [box.top + 2, box.bottom - 2].every(y => node.contains(document.elementFromPoint(x, y)));
  }, selector);
  const noOverflow = async what => check(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll(
    '#side, .pane, .plan-sheet, .plan-sheet-body, #tutorial-dock, .tree-order, .plan-table')].every(node =>
    !node.clientWidth || node.scrollWidth <= node.clientWidth + 1)), 'no sideways overflow: ' + what);
  const ready = async () => page.evaluate(async () => {
    window.store = await import('./multi/store.js');
    window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
  });

  async function stageOne() {
    await throughIntroduction(page);
    await click('#start-guided');
    await beginFromBriefing(page);
    await at('#opening-veil').waitFor({ state: 'hidden', timeout: 60000 });
    await ready();
    await step('look-around'); await key('o');
    await step('crop'); await click('#tutorial-find-example'); await click('#crop-button:enabled');
    await step('mark'); await at('.comp-rows input[data-draft]:enabled').first().click(); await click('#add-button');
    await step('habitat'); await select('R1-122'); await click('#habitat-button');
    for (const [id, tree] of [['solo-one', 'R1-15'], ['solo-two', 'R1-4']]) { await step(id); await select(tree); await click('#crop-button'); }
    await step('marks-above'); await click('#view25d-overhead');
    await step('competitor-icons'); await click('#tutorial-continue');
    await step('rack1-framework'); await click('#tutorial-half-done');
    await step('walk-mark'); await click('#tutorial-half-done');
    await step('rack-overview'); await openPane('rack');
    await step('rack2-habitat'); await select('R2-13'); await click('#habitat-button');
    await step('rack2-thinning');
    // The first sample carries Crop marks to Rack 2, so the Stage 2 sample stays inside its one-new-Crop limit.
    await click('#extend-tab'); await click('#extend-accept:enabled');
    await page.waitForFunction(() => !store.state.busy && store.state.view.areas[1].cropTreeIds.length);
    await select('R2-12'); await click('#add-reference');
    await step('thinning-execute'); await click('#workplan-open'); await click('#approve'); await click('#execute:enabled');
    await step('advance1');
    await click('#advance-more'); await click('#skip-review'); await click('#skip-confirm');
    await page.getByRole('button', { name: 'Start Stage 2', exact: true }).click();
    await page.waitForFunction(() => store.state.view.source.ecologicalYear === 4 && !store.state.busy);
  }

  // Item 2. The comparison is on screen; pick another Crop Tree on the map, then with Tab.
  async function thenNow() {
    if (await pane() !== 'history') await openPane('history');
    if (await page.evaluate(() => store.state.areaId !== 'MA-A')) { await key('q'); await page.waitForFunction(() => store.state.areaId === 'MA-A' && !store.state.busy); }
    await at('#learn-then-now [data-tn-metric="dbh"]').waitFor();
    const picked = await clickTree(0, true, 'R1-99');
    if (before) {
      check(await pane() === 'tree' && !await at('#learn-then-now').isVisible(), 'BEFORE: clicking ' + picked + ' leaves Results');
      await shot('item2-thennow-click');
      return;
    }
    const shows = async (tree, how) => {
      check(await pane() === 'history', how + ' keeps Results open');
      await page.waitForFunction(want => document.querySelector('#learn-then-now .tn-head')?.textContent.includes(want), tree);
      const figures = await page.evaluate(() => {
        const text = metric => [...document.querySelectorAll('#learn-then-now [data-tn-metric="' + metric + '"] .tn-value')].map(n => n.textContent);
        const tree = store.treeIn(store.state.areaId, store.selectedId());
        const then = store.hooks.treeReading(store.state.areaId, store.selectedId());
        return { dbh: text('dbh'), crown: text('crown'), want: { dbh: [then.dbhCm, tree.dbhCm].map(v => v.toFixed(1) + ' cm'),
          crown: [then.crownRadiusM, tree.crownRadiusM].map(v => v.toFixed(2) + ' m') } };
      });
      assert.deepEqual([figures.dbh, figures.crown], [figures.want.dbh, figures.want.crown]);
      check(await inView('#learn-then-now [data-tn-metric="dbh"]') && await inView('#learn-then-now [data-tn-metric="crown"]'),
        tree + ' diameter ' + figures.dbh.join(' → ') + ' and crown ' + figures.crown.join(' → ') + ' in view after ' + how);
    };
    await shows(picked, 'a map click');
    await shot('item2-thennow-click');
    await key('Tab');
    await page.waitForFunction(last => store.treeLabel(store.selectedId()) !== last && !store.state.busy, picked);
    await shows(await label(), 'Tab');
    await shot('item2-thennow-tab');
    check(await at('#tutorial-continue').isEnabled() && await stepNow() === 'review', 'Continue is ready on the comparison card');
    await clickTree(0, false);
    check(await pane() === 'tree', 'a tree that is not a Crop Tree still opens the Tree tab');
    await openPane('history');
    await clickTree(0, true);
    check(await pane() === 'history', 'a Crop Tree returns to the comparison');
  }

  // Item 1 and 5. The desktop app is played here: the page registers the walk, this sends the 3D view's own requests.
  async function followUpWalk() {
    await page.evaluate(() => { window.sent = []; window.chrome.webview = { postMessage: m => sent.push(m) }; store.hooks.renderAll(); });
    await shot('item1-second-the-walk');
    await click('#walk-rack');
    await page.waitForFunction(() => sent.length);
    const result = await page.evaluate(async () => {
      const call = async (path, body) => {
        const reply = await fetch('api/unity-bridge/' + path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
        return { ok: reply.ok, body: await reply.json() };
      };
      const status = (await call('status')).body;
      const walk = (await call('walk')).body;
      const lease = (await call('lock', {})).body;
      const snap = (await call('rack-snapshot?rack=0')).body;
      const cells = snap.regeneration.cells.toSorted((a, b) => b.light - a.light);
      let fence = snap.fence;
      const placed = [];
      for (const cell of cells) {
        if (placed.length === 2) break;
        const body = { leaseId: lease.leaseId, walkId: walk.walkId, requestId: 'drive-' + cell.column + '-' + cell.row, fence,
          planting: [{ kind: 'Plant', areaId: 'MA-A', speciesId: 'sessile-oak', xM: cell.centreXM, zM: cell.centreZM },
            ...(placed.length ? [] : [{ kind: 'Shelter', areaId: 'MA-A', xM: cell.centreXM, zM: cell.centreZM }])] };
        const reply = await call('proposals', body);
        if (!reply.ok) return { status, walk, reply };
        fence = reply.body.fence;
        placed.push(...reply.body.planting.results.filter(r => r.accepted));
      }
      const crop = store.state.view.areas[0].cropTreeIds[0];
      const rival = snap.trees.find(t => t.isLiving && !t.isCropTree && !t.isHabitatTree && !t.isPendingFell && !t.isBuffer && !store.state.view.areas[0].cropTreeIds.includes(t.treeId));
      const mark = await call('proposals', { leaseId: lease.leaseId, walkId: walk.walkId, requestId: 'drive-fell', fence, proposals: [{ treeId: rival.treeId, mark: 'PendingFell' }] });
      const unlocked = await call('unlock', { leaseId: lease.leaseId });
      return { draftPlanting: status.draftPlanting, walk, crop, placed, mark: mark.body, unlocked: unlocked.ok, cells: cells.length };
    });
    check(result.draftPlanting === true && result.placed?.length === 2 && result.cells === 128, 'the 3D view placed an oak and its shelter through the bridge: ' + JSON.stringify(result.placed ?? result));
    check(result.mark.accepted === 1, 'and one Fell mark');
    await step('rack1-check');
    check(true, 'the walk returns to the Rack 1 review on the Stand Map');
    await at('#walk-toast:not([hidden])').waitFor();
    const toast = (await at('#walk-toast').textContent()).trim();
    check(/2 planting orders are in Work Plan/.test(toast) && /1 draft mark/.test(toast), 'return message: ' + toast);
    await page.evaluate(() => { delete window.chrome.webview; store.hooks.renderAll(); });
    await shot('item1-third-rack1-review');
    await openPane('plan');
    const rows = at('[data-planting-remove]');
    check(await rows.count() === 2, 'both planting orders are in the Work Plan');
    await rows.first().scrollIntoViewIfNeeded();
    await shot('item5-planting-in-work-plan');
    for (let left = 1; left >= 0; left--) {
      await rows.last().click();
      await page.waitForFunction(n => document.querySelectorAll('[data-planting-remove]').length === n && !store.state.busy, left);
    }
    check(true, 'both planting orders can be removed there');
  }

  // Item 3. Extend Rack 1 to Rack 2 with extra Fell trees marked by hand on the way.
  async function extend() {
    if (before) {
      await openPane('tree');
      await select('R1-99');
      await at('.comp-rows input[data-draft]:enabled').first().click();
      await click('#add-button');
      await page.waitForFunction(() => store.state.view.pending.length && !store.state.busy);
    }
    await step('wave2');
    await click('#extend-tab');
    await at('#extend-accept:enabled').waitFor();
    await key('e');
    await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
    await at('#extend-accept:enabled').waitFor();
    const source = await at('#extend-source').inputValue();
    const picked = await clickTree(1, false, 'R2-99');
    if (before) {
      check(await pane() === 'tree' && await page.evaluate(() => store.state.extendTreatment === null), 'BEFORE: clicking ' + picked + ' closes Extend and drops its proposal');
      await shot('item3-extend-click');
    } else {
      check(await pane() === 'extend' && await at('#extend-accept').isEnabled() && await at('#extend-source').inputValue() === source,
        'clicking ' + picked + ' keeps Extend and its proposal');
      check(await inView('#extend-picked') && (await at('#extend-picked').innerText()).includes(picked), 'the picked tree is named in the panel');
      await shot('item3-extend-click');
      await noOverflow('Extend with a picked tree');
      await page.getByRole('button', { name: 'Open Tree panel', exact: true }).click();
    }
    let count = await pending();
    await click('#add-reference:enabled');
    await page.waitForFunction(n => store.state.view.pending.length === n && !store.state.busy, count + 1);
    const mine = [picked];
    await click('#extend-tab');
    await click('#extend-accept:enabled');
    await page.waitForFunction(() => document.querySelector('#side').dataset.pane === 'plan' && !store.state.busy);
    await openPane('tree');
    const extra = await page.evaluate(() => {
      const area = store.state.view.areas[1];
      const taken = new Set([...area.cropTreeIds, ...area.habitatTreeIds, ...store.state.view.pending.map(o => o.treeId)]);
      return area.trees.filter(t => t.isLiving && !taken.has(t.treeId)).slice(-1).map(t => store.treeLabel(t.treeId));
    });
    for (const tree of extra) { await fell(tree); mine.push(tree); }
    await openPane('plan');
    await at('#plan-sheet-body').evaluate(node => { node.scrollTop = 0; });
    const truth = await page.evaluate(() => store.state.view.pending.map(o => ({ rack: o.areaId, tree: store.treeLabel(o.treeId), extend: o.reason.startsWith('Extend Treatment from ') })));
    console.log('orders', JSON.stringify(truth));
    check(truth.some(o => o.extend) && mine.every(tree => truth.some(o => o.tree === tree && !o.extend)), 'the plan really holds Extend orders and ' + mine.join(', '));
    await at('#pending-areas .plan-area').last().scrollIntoViewIfNeeded();
    if (before) {
      check(!/Extend|Added by you/.test(await at('#pending-areas').innerText()), 'BEFORE: the list does not say which orders were added by hand');
      await at('#pending-areas .plan-area').last().evaluate(node => node.scrollIntoView({ block: 'start' }));
      await shot('item3-work-plan');
      await click('#approve'); await at('#edit-approved').waitFor(); await idle();
      await at('#approved-areas details').last().locator('summary').click();
      await at('#approved-areas .plan-area').last().evaluate(node => node.scrollIntoView({ block: 'start' }));
      await shot('item3-approved');
      return;
    }
    const groupsAddUp = async (box, row) => {
      const line = await at(box + ' .plan-origins').innerText();
      const numbers = line.match(/\d+(?= (?:Fell|added|marked|from))/g).map(Number);
      check(numbers[0] === truth.length && numbers.slice(1).reduce((a, b) => a + b, 0) === truth.length, 'the counts add up: ' + line);
      const byHeading = await page.evaluate(([root, item]) => [...document.querySelectorAll(root + ' .plan-area')].flatMap(area => {
        let origin = null;
        return [...area.querySelectorAll('[data-order-origin], ' + item)].flatMap(node => {
          if (node.dataset.orderOrigin) { origin = node.dataset.orderOrigin; return []; }
          return [{ tree: store.treeLabel(node.dataset.planRow), extend: origin === 'extend', origin }];
        });
      }), [box, row]);
      assert.deepEqual(byHeading.map(o => o.tree + o.extend).sort(), truth.map(o => o.tree + o.extend).sort());
      check(mine.every(tree => byHeading.find(o => o.tree === tree).origin === 'manual') && byHeading.some(o => o.origin === 'walk'),
        'my trees sit under “Added by you”, the 3D mark under its own heading');
    };
    // The box itself scrolls: start at the top for the picture the player sees.
    await at('#plan-sheet-body').evaluate(node => { node.scrollTop = 0; });
    await shot('item3-work-plan-top');
    await groupsAddUp('#pending-areas', '.tree-order');
    await at('#pending-areas .plan-area').last().evaluate(node => node.scrollIntoView({ block: 'start' }));
    await shot('item3-work-plan');
    await noOverflow('grouped Work Plan');
    await click('#approve'); await at('#edit-approved').waitFor(); await idle();
    check(await at('#approved-areas details:not([open])').count() === 1, 'the approved lists are already open (only the technical reference is closed)');
    await groupsAddUp('#approved-areas', '[data-plan-row]');
    await at('#approved-areas .plan-area').last().evaluate(node => node.scrollIntoView({ block: 'start' }));
    await shot('item3-approved');
    await click('#edit-approved');
    await page.waitForFunction(n => !store.state.view.approved && store.state.view.pending.length === n && !store.state.busy, truth.length);
    await groupsAddUp('#pending-areas', '.tree-order');
    // The headings come from the reasons the engine keeps, so they read the same after a reload.
    await page.reload();
    await throughIntroduction(page);
    await click('#start-resume');
    await ready();
    await page.waitForFunction(() => store.state.view && !store.state.busy);
    await openPane('plan');
    await groupsAddUp('#pending-areas', '.tree-order');
    check(await stepNow() === 'execute', 'the reload keeps the tutorial position');
  }

  async function moneyOn() {
    await throughIntroduction(page);
    await ready();
    await click('#woodland-open');
    await click('#demo1-custom');
    await at('#woodland-create:enabled').waitFor();
    await page.evaluate(() => {
      const put = (id, value) => { const f = document.getElementById(id); f.value = value; f.dispatchEvent(new Event('input', { bubbles: true })); };
      put('cwb-lanes', 2);
    });
    if (!await at('#woodland-economy').isChecked()) await click('#woodland-economy');
    await click('#woodland-create:enabled');
    await page.waitForFunction(() => store.state.view && store.state.woodlandChosen && store.state.economyEnabled && !store.state.busy, null, { timeout: 60000 });
    const labels = await page.evaluate(() => {
      const area = store.state.view.areas[0];
      return area.trees.filter(t => t.isLiving).toSorted((a, b) => b.dbhCm - a.dbhCm).slice(0, 9).map(t => store.treeLabel(t.treeId));
    });
    for (const tree of labels.slice(0, 2)) { await select(tree); await click('#crop-button:enabled'); await idle(); }
    for (const tree of labels.slice(2)) await fell(tree);
    await openPane('plan');
    await at('#batch-prune[data-eligible]').waitFor();
    await at('[data-metric="basal"][data-projection="current"]').waitFor();
    await at('#plan-sheet-body').evaluate(node => { node.scrollTop = 0; });
    const measure = selector => page.evaluate(sel => {
      const body = document.querySelector('#plan-sheet-body').getBoundingClientRect();
      const row = document.querySelector(sel)?.getBoundingClientRect();
      return { body: [body.top, body.bottom], row: row && [row.top, row.bottom], inside: Boolean(row && row.top >= body.top - 1 && row.bottom <= body.bottom + 1) };
    }, selector);
    const figures = () => page.evaluate(() => [...document.querySelectorAll('#pane-plan [data-metric]')].filter(n => n.checkVisibility()).map(n => n.dataset.metric).sort());
    const draft = await measure('#pending-areas .tree-order');
    console.log('draft', JSON.stringify(draft), JSON.stringify(await figures()));
    await shot('item4-money-draft');
    // F2 was a short-window fault: the older build already showed the first draft order at 1920x1080.
    if (before) check(draft.inside === (width > 1280), 'BEFORE: the first pending order is ' + (draft.inside ? 'in' : 'out of') + ' view');
    else check(draft.inside, 'the first pending order is in view without scrolling');
    assert.deepEqual(await figures(), ['basal', 'contractor', 'fells', 'income', 'net', 'volume']);
    check(await at('#batch-prune-queue').isVisible(), 'the pruning button is still there');
    await noOverflow('Money-on draft');
    await click('#approve'); await at('#edit-approved').waitFor(); await idle();
    await at('#plan-sheet-body').evaluate(node => { node.scrollTop = 0; });
    const closed = await measure(before ? '#approved-areas details > summary' : '#approved-areas [data-plan-row]');
    console.log('approved', JSON.stringify(closed));
    await shot('item4-money-approved');
    if (before) await at('#approved-areas details > summary').first().click();
    await at('#approved-areas .plan-table').first().evaluate(node => node.scrollIntoView({ block: 'start' }));
    const cells = await page.evaluate(() => {
      const table = document.querySelector('#approved-areas .plan-table');
      const lines = node => { const r = new Range(); r.selectNodeContents(node); return new Set([...r.getClientRects()].map(b => Math.round(b.top))).size; };
      return { heads: [...table.querySelectorAll('thead th')].map(th => [th.textContent, lines(th), th.scrollWidth - th.clientWidth]),
        pills: [...table.querySelectorAll('.disp-pill, .exec-pill')].slice(0, 2).map(pill => {
          const box = pill.getBoundingClientRect(); const r = new Range(); r.selectNodeContents(pill); const text = r.getBoundingClientRect();
          return { text: pill.textContent, lines: lines(pill), left: text.left - box.left, right: box.right - text.right };
        }) };
    });
    console.log('table', JSON.stringify(cells));
    await shot('item4-money-table');
    if (before) check(cells.heads.some(([, n, over]) => n > 1 || over > 0) || cells.pills.some(p => p.left < 3), 'BEFORE: headings or pills are cramped');
    else {
      check(closed.inside, 'the first approved order is in view without scrolling');
      check(cells.heads.every(([, n, over]) => n === 1 && over <= 0), 'every heading fits on one line');
      check(cells.pills.every(p => p.lines === 1 && p.left >= 3 && p.right >= 3), 'pill text is on one line, clear of its border');
      await noOverflow('Money-on approved');
    }
  }

  try {
    await page.goto(url);
    if (scene === 'money') await moneyOn();
    else {
      await stageOne();
      const first = await stepNow();
      if (before) {
        check(first === 'follow-up', 'BEFORE: Stage 2 opens on the 3D walk');
        await shot('item1-stage2-opens');
        await select('R1-99');
        await click('#tutorial-continue');
        await step('review');
        await thenNow();
        await select('R1-99');
        await click('#tutorial-continue');
      } else {
        check(first === 'review', 'Stage 2 opens on Then vs. Now');
        check(await pane() === 'history', 'Results is already open after the four years');
        await shot('item1-stage2-opens');
        await thenNow();
        await click('#tutorial-continue');
        await step('follow-up');
        check(true, 'the 3D walk comes second');
        await followUpWalk();
        await openPane('tree');
        await fell('R1-46').catch(async () => fell('R1-68'));
        await click('#tutorial-continue');
      }
      await extend();
    }
    errors.push(...await page.evaluate(() => csp));
    assert.deepEqual(errors, []);
    console.log('PASS', scene, width + 'x' + height, before ? 'BEFORE' : 'AFTER', checks + ' checks. No console, HTTP or CSP errors.');
  } catch (e) {
    console.error('errors', errors, 'pane', await pane().catch(() => null), 'step', await at('#learn-step [data-tutorial-step-id]').getAttribute('data-tutorial-step-id', { timeout: 500 }).catch(() => null));
    await page.screenshot({ path: join(output, 'failed-' + scene + '-' + width + '.png') }).catch(() => {});
    throw e;
  } finally { await browser.close(); }
}
await withFreshServer(run);
