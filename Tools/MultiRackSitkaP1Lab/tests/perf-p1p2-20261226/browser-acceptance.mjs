// Real-browser acceptance suite for perf-p1p2-20261226.
// Runs at --viewport 1920x1080 or 1280x720 under real Intel UHD 630 WebGL2 (aborts on SwiftShader/llvmpipe).
// Asserts 0 console errors, 0 page errors, 0 CSP violations across:
//   - Scenario 1 opening, tree selection, competitor rings, Crop/Habitat/Fell mark + unmark, Work Plan sync
//   - Opening previously hidden/collapsed panels after clicks (inspector collapse/expand, Tree Table, Shift+R Work Plan,
//     History tab + History drawer, Details, Learn button/tab)
//   - New woodland (5-rack), 5-rack switching, year advance after marks, Save + Load
//   - Scenario 2 (Working Mixed Forest v2 hillside) opening
//   - After clicks, every pane opened by button, key, collapse/expand and drawer, plus the mini-map, holds exactly what a
//     forced full redraw gives; Tab still steps the trees after a mouse click on a tick box or a card button
//   - Every ring over a tree (Crop selected and unselected, Habitat, pending, approved and draft Fell, selection brackets,
//     competitors, Crop and Habitat candidates) is in the live 3D scene over exactly the right trees
// --ui-dll <dll> runs the same checks against another build (used to confirm them on BASE).
// --rings-only runs just the ring checks; --drop <kind> (see DROPS) first removes one kind of ring from the page, so the
// run must fail. --prove-rings does that for every kind and passes only if each run fails on its own ring.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll')); // read by chromium-boot.mjs when it loads
const { findVisibleStandTree, withFreshServer } = await import('../shared/chromium-boot.mjs');
const { COUNTING_EDITS, assertPaneFresh, clickAt, clickEl, evalJs, interceptScripts, launchBrowser, liveRings, mouseClickEl, pressKey, selectedTree, sleep, switchWoodlandApi, waitFor,
  waitIdle } = await import('./browser-kit.mjs');
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);

// One way to lose each kind of ring: [text in view25d/geometry.js, replacement, the check that must notice].
const DROPS = {
  'crop-selected': ['isSelected ? cropRingsSelected :', 'isSelected ? [] :', 'mg-crop-ring-selected'],
  'crop-soft': ['cropRingsSelected : cropRingsSoft)', 'cropRingsSelected : [])', 'mg-crop-ring-soft'],
  habitat: ['habitatRings.push(', '[].push(', 'mg-habitat-ring'],
  'fell-pending': ['workRing(dashedRingsTop, yFellRing, ', 'workRing([], yFellRing, ', 'mg-overhead-marker-dashed'],
  'fell-approved': ['workRing(solidRingsTop, yFellRing, ', 'workRing([], yFellRing, ', 'mg-overhead-marker-solid'],
  'fell-draft': ['workRing(dashedRingsTop, yFellRing + 0.005, ', 'workRing([], yFellRing + 0.005, ', 'mg-overhead-marker-dashed'],
  selection: ['bracketsTop.push(', '[].push(', 'mg-overhead-brackets'],
  competitors: ['dottedRingsTop.push(', '[].push(', 'mg-overhead-marker-dotted'],
  'crop-candidates': ['candidateCropHalos.push(', '[].push(', 'mg-candidate-crop-halo'],
  'habitat-candidates': ['candidateHabitatHalos.push(', '[].push(', 'mg-candidate-habitat-halo'],
};
const dropped = opt('drop') ? DROPS[opt('drop')] : null;
if (opt('drop')) assert.ok(dropped, 'unknown --drop; one of ' + Object.keys(DROPS).join(', '));
if (args.includes('--prove-rings')) {
  const kinds = Object.keys(DROPS);
  let bad = 0;
  const run = (kind) => new Promise((done) => execFile(process.execPath, [process.argv[1], '--rings-only', '--drop', kind], (error, out, err) => {
    const noticed = Boolean(error) && err.includes('FAIL: ring check ' + DROPS[kind][2]);
    if (!noticed) bad += 1;
    console.log(`${noticed ? 'PASS' : 'FAIL'}  without ${kind} rings: ${(err.match(/FAIL: .*/) || ['the run passed'])[0].slice(0, 150)}`);
    done();
  }));
  const next = async () => { for (let kind; (kind = kinds.shift());) await run(kind); };
  await Promise.all([next(), next()]); // two browsers at a time: more would overload the GPU
  process.exit(bad ? 1 : 0);
}

// The rings in the live 3D scene, against the trees the page's own state says must have them.
async function checkRings(send) {
  const js = (body) => evalJs(send, `(async () => { const s = await import(new URL('multi/store.js', location.href)); const { state } = s; const area = s.areaView('MA-A'); ${body} })()`);
  const at = await js(`return Object.fromEntries(area.trees.map((t) => [t.treeId, [t.xm, t.zm]]));`);
  const settle = async () => {
    await waitIdle(send);
    await waitFor(send, `(async () => { const s = await import(new URL('multi/store.js', location.href)); const c = s.state.candidates;
      return (!s.state.competitionTarget || s.currentReport()) && !c?.pending; })()`, 'late replies');
    await waitIdle(send);
  };
  const expectRings = async (label, mesh, treeIds) => {
    const got = ((await liveRings(send))[mesh] || []).map(([x, z]) =>
      Object.keys(at).find((id) => Math.hypot(at[id][0] - x, at[id][1] - z) < 0.01) || `${x},${z}`);
    assert.deepEqual(got.sort(), [...treeIds].sort(), `ring check ${mesh}, ${label}`);
  };
  const select = async (id) => { await js(`document.querySelector('[data-pane-button="trees"]').click(); const b = document.querySelector('#pane-trees [data-select="${id}"]');
    if (!b) throw new Error('no ${id} in the table: ' + state.areaId + ' ' + document.getElementById('pane-trees').innerText.slice(0, 300)); b.click();`); await settle(); };
  const press = async (selector) => { await clickEl(send, selector); await settle(); };
  // A has competitors; B, C and D are none of them, nor of each other's.
  const free = await js(`return area.trees.filter((t) => t.isLiving).map((t) => t.treeId);`);
  const a = free[0];
  await select(a);
  const near = await js(`return s.currentReport().topFive.map((t) => t.treeId);`);
  assert.ok(near.length > 1, 'the first tree has competitors');
  const [b, c, d] = free.filter((id) => Math.hypot(at[id][0] - at[a][0], at[id][1] - at[a][1]) > 10);
  await expectRings('a tree is selected', 'mg-overhead-brackets', [a]);
  await expectRings('nothing is marked', 'mg-crop-ring-selected', []);
  await press('#crop-button');
  await expectRings('the selected tree is marked Crop', 'mg-crop-ring-selected', [a]);
  await expectRings('the selected tree is marked Crop', 'mg-crop-ring-soft', []);
  await expectRings('the selected Crop Tree', 'mg-overhead-marker-dotted', near);
  await clickEl(send, `#competition-content input[data-draft="${near[0]}"]`);
  await settle();
  await expectRings('one competitor is ticked', 'mg-overhead-marker-dashed', [near[0]]);
  await expectRings('one competitor is ticked', 'mg-overhead-marker-dotted', near.slice(1));
  await clickEl(send, `#competition-content input[data-draft="${near[0]}"]`);
  await select(b);
  await expectRings('another tree is selected', 'mg-crop-ring-soft', [a]);
  await expectRings('another tree is selected', 'mg-crop-ring-selected', []);
  await expectRings('another tree is selected', 'mg-overhead-brackets', [b]);
  await press('#crop-button');
  await expectRings('two Crop Trees', 'mg-crop-ring-soft', [a]);
  await expectRings('two Crop Trees', 'mg-crop-ring-selected', [b]);
  await select(c);
  await press('#habitat-button');
  await expectRings('a Habitat Tree', 'mg-habitat-ring', [c]);
  await select(d);
  await press('#add-reference');
  await expectRings('a pending Fell', 'mg-overhead-marker-dashed', [d]);
  for (const kind of ['crop', 'habitat']) {
    await press(`#cand-${kind}-toggle`);
    const wanted = await js(`return state.candidates.${kind}.filter((t) => t.areaId === 'MA-A' && s.livingIn('MA-A', t.treeId) && !area.cropTreeIds.includes(t.treeId) &&
      !area.habitatTreeIds.includes(t.treeId)).map((t) => t.treeId);`);
    assert.ok(wanted.length > 0, 'the engine suggests ' + kind + ' candidates');
    await expectRings(kind + ' candidates on', `mg-candidate-${kind}-halo`, wanted);
    await press(`#cand-${kind}-toggle`);
    await expectRings(kind + ' candidates off', `mg-candidate-${kind}-halo`, []);
  }
  await press('#workplan-open');
  await press('#approve');
  await expectRings('an approved Fell', 'mg-overhead-marker-solid', [d]);
  await expectRings('an approved Fell', 'mg-overhead-marker-dashed', []);
  await press('#edit-approved');
  await expectRings('the plan is open again', 'mg-overhead-marker-solid', []);
  await expectRings('the plan is open again', 'mg-overhead-marker-dashed', [d]);
  await js(`document.querySelector('#pane-plan [data-remove]').click();`);
  await settle();
  await expectRings('the Fell is removed', 'mg-overhead-marker-dashed', []);
  await select(b);
  await press('#crop-button');
  await expectRings('one Crop mark is removed', 'mg-crop-ring-selected', []);
  await expectRings('one Crop mark is removed', 'mg-crop-ring-soft', [a]);
  await select(c);
  await press('#habitat-button');
  await expectRings('the Habitat mark is removed', 'mg-habitat-ring', []);
}

await withFreshServer(async ({ baseUrl }) => {
  const browser = await launchBrowser(vpW, vpH);
  const { send, on, close } = browser;
  const cdp = { send };
  const consoleErrors = [];
  const pageErrors = [];
  const cspViolations = [];
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Security.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.addEventListener('securitypolicyviolation', (e) => {
        window.__cspViolations = window.__cspViolations || [];
        window.__cspViolations.push({ directive: e.violatedDirective, blocked: e.blockedURI });
      });`,
    });
    on('Runtime.consoleAPICalled', (ev) => {
      if (ev.type === 'error') consoleErrors.push(ev.args.map((a) => a.value ?? a.description).join(' '));
    });
    on('Runtime.exceptionThrown', (ev) => {
      pageErrors.push(ev.exceptionDetails?.exception?.description || ev.exceptionDetails?.text || JSON.stringify(ev.exceptionDetails));
    });

    const adapterPath = 'multi/map/view25d/adapter.js';
    const rewriteFailures = await interceptScripts(browser, { [adapterPath]: COUNTING_EDITS[adapterPath],
      ...(dropped ? { 'multi/map/view25d/geometry.js': (source) => source.replaceAll(dropped[0], dropped[1]) } : {}) });

    await send('Page.navigate', { url: baseUrl + 'multi' });
    await waitFor(send, `(() => document.readyState === 'complete')()`, 'initial page complete');
    await dismissIntroOpening(cdp, { appearMs: 1200 }).catch(() => {});

    // 1. Open Scenario 1 starter woodland & verify real Intel UHD 630 GPU
    const starter = {
      choice: 'custom', economyEnabled: false, confirmDiscardUnsaved: true,
      recipe: { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0 },
    };
    await switchWoodlandApi(cdp, baseUrl, starter);

    const gpu = await evalJs(send, `(() => {
      const c = document.querySelector('#view25d-host canvas.view25d-canvas');
      const gl = c && c.getContext('webgl2');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : 'none');
    })()`);
    console.log(`[accept:${vpW}x${vpH}] GPU: ${gpu}`);
    if (!gpu || /swiftshader|llvmpipe|software/i.test(gpu) || !/intel.*uhd.*630/i.test(gpu)) {
      throw new Error('Aborting: unexpected WebGL renderer: ' + gpu);
    }
    await checkRings(send);
    assert.deepEqual(rewriteFailures, [], 'script rewrites');
    if (args.includes('--rings-only')) { console.log('ring checks PASS'); return; }
    await switchWoodlandApi(cdp, baseUrl, starter); // a fresh woodland for everything below

    // 2. Scenario 1 starter: select tree, mark Crop, verify competitor rings & badges, unmark, Habitat mark+unmark, Fell add+remove

    const treeA = await findVisibleStandTree(cdp, 'MA-A', 't.isLiving');
    assert.ok(treeA, 'found visible tree A');
    await clickAt(send, treeA.x, treeA.y);
    await waitFor(send, `(() => {
      const h = document.getElementById('inspector-heading')?.textContent || '';
      const rows = document.querySelectorAll('#competition-content .comp-row').length;
      return h.length > 0 && rows > 0;
    })()`, 'tree A selected + competition loaded');
    await waitIdle(send);

    // Mark Crop Tree -> verify Crop button updates to Unmark AND competitor rows + rings appear!
    await clickEl(send, '#crop-button');
    await waitFor(send, `(() => /Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'Crop marked', 15000);
    await waitIdle(send);
    const cropDiag = await evalJs(send, `(() => {
      const compRows = document.querySelectorAll('#competition-content .comp-row').length;
      const cropText = document.getElementById('crop-button')?.textContent || '';
      return { compRows, cropText };
    })()`);
    assert.match(cropDiag.cropText, /Unmark|Remove/i);
    assert.ok(cropDiag.compRows > 0, 'competitor rows shown');

    // Unmark Crop Tree -> verify unmarked
    await clickEl(send, '#crop-button');
    await waitFor(send, `(() => !/Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'Crop unmarked', 15000);
    await waitIdle(send);

    // Mark Habitat Tree -> verify Habitat pressed
    await clickEl(send, '#habitat-button');
    await waitFor(send, `(() => document.getElementById('habitat-button')?.getAttribute('aria-pressed') === 'true')()`, 'Habitat marked', 15000);
    await waitIdle(send);
    // Unmark Habitat
    await clickEl(send, '#habitat-button');
    await waitFor(send, `(() => document.getElementById('habitat-button')?.getAttribute('aria-pressed') === 'false')()`, 'Habitat unmarked', 15000);
    await waitIdle(send);
    // Re-mark Crop so Tree Table and Work Plan have marks to verify!
    await clickEl(send, '#crop-button');
    await waitFor(send, `(() => /Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'Crop re-marked', 15000);
    await waitIdle(send);

    // Click another living tree outside tree A's competitor neighbourhood and Fell it
    const treeB = await findVisibleStandTree(cdp, 'MA-A', `t.isLiving && t.treeId !== ${JSON.stringify(treeA.treeId)} && Math.hypot((t.xm || 0) - (${Number(treeA.xm) || 0}), (t.zm || 0) - (${Number(treeA.zm) || 0})) > 12`);
    assert.ok(treeB, 'found visible tree B');
    await clickAt(send, treeB.x, treeB.y);
    await waitFor(send, `(() => !/Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'tree B selected', 15000);
    await waitIdle(send);
    await clickEl(send, '#add-reference');
    await waitFor(send, `(() => (document.querySelector('[data-pane-button="plan"]')?.textContent || '').includes('1') || (document.getElementById('workplan-open')?.textContent || '').includes('1'))()`, 'Fell added to Work Plan', 15000);
    await waitIdle(send);

    // 3. Test opening previously hidden panels after several clicks/marks:
    // 3a. Collapse inspector, click tree A, expand inspector -> verify inspector flushed accurately
    await clickEl(send, '#inspector-toggle');
    await waitFor(send, `(() => document.getElementById('workspace')?.getAttribute('data-inspector') === 'collapsed')()`, 'inspector collapsed', 10000);
    await clickAt(send, treeA.x, treeA.y); // auto-expands inspector & selects tree A
    await waitFor(send, `(() => document.getElementById('workspace')?.getAttribute('data-inspector') === 'open' && /Unmark|Remove/i.test(document.getElementById('crop-button')?.textContent || ''))()`, 'inspector expanded with accurate tree A', 15000);
    await waitIdle(send);

    // 3b. Open hidden Tree Table via tab switch -> verify rows are populated and show Crop + Fell marks!
    await clickEl(send, '[data-pane-button="trees"]');
    await waitFor(send, `(() => {
      const side = document.getElementById('side');
      const rows = document.querySelectorAll('#pane-trees tbody tr').length;
      const text = document.getElementById('pane-trees')?.textContent || '';
      return side?.getAttribute('data-pane') === 'trees' && rows >= 50 && /Crop/i.test(text);
    })()`, 'hidden Tree Table flushed accurately on open');

    // 3c. Open hidden Work Plan via keyboard Shift+R -> verify pending Fell is synced and shown!
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'R', code: 'KeyR', modifiers: 8, text: 'R' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'R', code: 'KeyR', modifiers: 8 });
    await waitFor(send, `(() => {
      const side = document.getElementById('side');
      const text = document.getElementById('pane-plan')?.textContent || '';
      return side?.getAttribute('data-pane') === 'plan' && document.querySelectorAll('#pane-plan [data-remove]').length >= 1 && /Pending/i.test(text);
    })()`, 'Work Plan opened via Shift+R and synced');

    // Unmark Fell from Work Plan, then re-add via tree B so we verify both removal and Work Plan sync
    await clickEl(send, '#pane-plan [data-remove]');
    await waitFor(send, `(() => document.querySelectorAll('#pane-plan [data-remove]').length === 0)()`, 'pending Fell removed from Work Plan');
    await waitIdle(send);

    // 3d. Open hidden History tab & History drawer
    await clickEl(send, '[data-pane-button="history"]');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'history' && (document.getElementById('pane-history')?.textContent?.trim().length || 0) > 20)()`, 'History tab flushed');
    await clickEl(send, '#history-open');
    await waitFor(send, `(() => !document.getElementById('history-drawer')?.hidden)()`, 'History drawer opened');
    await clickEl(send, '#history-close');
    await waitFor(send, `(() => document.getElementById('history-drawer')?.hidden)()`, 'History drawer closed');

    // 3e. Open hidden Details tab
    await clickEl(send, '[data-pane-button="details"]');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'details' && (document.getElementById('pane-details')?.textContent?.trim().length || 0) > 20)()`, 'Details tab flushed');

    // 3f. Open hidden Learn tab via top-bar button
    await clickEl(send, '#learn-open');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'learn' && (document.getElementById('pane-learn')?.textContent?.trim().length || 0) > 20)()`, 'Learn drawer flushed');

    // 3g. Stale-screen sweep: change something with the tree pane open, then open each hidden pane and compare with a redraw.
    for (const [i, pane] of ['plan', 'trees', 'history', 'details', 'navigator', 'rack', 'extend', 'learn'].entries()) {
      await clickEl(send, '[data-pane-button="tree"]');
      await clickAt(send, i % 2 ? treeA.x : treeB.x, i % 2 ? treeA.y : treeB.y);
      await waitIdle(send);
      await clickEl(send, i % 2 ? '#crop-button' : '#habitat-button');
      await waitIdle(send);
      const collapsed = i % 3 === 0; // every third pane is brought up while the inspector is collapsed
      if (collapsed) await clickEl(send, '#inspector-toggle');
      if (await evalJs(send, `document.querySelector('[data-pane-button="${pane}"]').disabled`)) {
        assert.equal(pane, 'extend');
        if (collapsed) await clickEl(send, '#inspector-toggle');
        continue;
      }
      await clickEl(send, `[data-pane-button="${pane}"]`);
      if (await evalJs(send, `document.getElementById('workspace').getAttribute('data-inspector') !== 'open'`)) await clickEl(send, '#inspector-toggle');
      await assertPaneFresh(send, pane, 'opened ' + pane);
    }
    // Put tree A back to Crop only and tree B back to unmarked, whatever the sweep left.
    await clickEl(send, '[data-pane-button="tree"]');
    for (const [tree, wantCrop] of [[treeB, false], [treeA, true]]) {
      await clickAt(send, tree.x, tree.y);
      await waitIdle(send);
      if (await evalJs(send, `document.getElementById('habitat-button').getAttribute('aria-pressed') === 'true'`)) { await clickEl(send, '#habitat-button'); await waitIdle(send); }
      if (await evalJs(send, `/Unmark|Remove/i.test(document.getElementById('crop-button').textContent)`) !== wantCrop) { await clickEl(send, '#crop-button'); await waitIdle(send); }
    }
    await assertPaneFresh(send, 'tree', 'tree pane after unmarking');

    // 3h. Owner decision: after a mouse click on a tick box or a card button, Tab keeps stepping the trees.
    await clickEl(send, '#branch-crop');
    await waitIdle(send);
    for (const control of ['#competition-content input[data-draft]:not(:disabled)', '#crop-button']) {
      await clickAt(send, treeA.x, treeA.y);
      await waitIdle(send);
      await mouseClickEl(send, control);
      await waitIdle(send);
      const steps = [await selectedTree(send)];
      for (let i = 0; i < 3; i++) {
        await pressKey(send, 'Tab', 'Tab');
        await waitIdle(send);
        await sleep(120);
        steps.push(await selectedTree(send));
      }
      assert.equal(new Set(steps).size, 4, `Tab after a click on ${control} must step to a new tree each time: ${steps}`);
      assert.equal(await evalJs(send, `Boolean(document.activeElement.closest('#map-pane'))`), true, 'focus is on the map');
      await assertPaneFresh(send, 'tree', 'tree pane after Tab');
    }
    await clickAt(send, treeA.x, treeA.y);
    await waitIdle(send);
    if (!(await evalJs(send, `/Unmark|Remove/i.test(document.getElementById('crop-button').textContent)`))) { await clickEl(send, '#crop-button'); await waitIdle(send); }
    await clickEl(send, '#branch-crop');
    await waitIdle(send);

    // 3i. Picking a tree from the Tree Table while nothing is selected shows it and puts focus on its heading.
    await pressKey(send, 'Escape', 'Escape');
    await waitIdle(send);
    for (let i = 0; i < 3 && await selectedTree(send); i++) { await pressKey(send, 'Escape', 'Escape'); await waitIdle(send); }
    assert.equal(await selectedTree(send), null, 'nothing selected');
    await clickEl(send, '[data-pane-button="trees"]');
    await waitIdle(send);
    // The card must already be the new tree's when the click returns: focus lands on its heading at that moment.
    const card = await evalJs(send, `(() => { const b = document.querySelectorAll('#pane-trees tbody [data-select]')[1]; b.click();
      return [b.getAttribute('data-select'), document.getElementById('insp-id').textContent, document.activeElement.id]; })()`);
    // The heading names the tree with its rack, e.g. R1-2 for MA-A-0002.
    const [, rack, number] = card[0].match(/^MA-([A-Z])-(\d+)$/);
    assert.deepEqual([card[1], card[2]], ['R' + (rack.charCodeAt(0) - 64) + '-' + Number(number), 'inspector-heading'], 'card drawn at once: ' + card);
    await waitIdle(send);
    await sleep(150);
    assert.deepEqual(await evalJs(send, `[document.activeElement.id, document.getElementById('side').getAttribute('data-pane')]`), ['inspector-heading', 'tree']);
    await assertPaneFresh(send, 'tree', 'tree picked from the table');

    // 4. Year advance after marks (add Fell -> Approve -> Execute -> Advance -> Year 1)
    const treeC = await findVisibleStandTree(cdp, 'MA-A', 't.isLiving && (() => { const q = area.trees.find((x) => x.treeId === s.selectedId()); return !q || Math.hypot(t.xm - q.xm, t.zm - q.zm) > 9; })() && !area.cropTreeIds.includes(t.treeId) && !area.habitatTreeIds.includes(t.treeId)'); // the camera has moved; a click on a near competitor would tick it, not select it
    await clickAt(send, treeC.x, treeC.y);
    await waitFor(send, `(async () => (await import(new URL('multi/store.js', location.href))).selectedId() === ${JSON.stringify(treeC.treeId)})()`, 'tree C selected');
    await waitIdle(send);
    await clickEl(send, '#add-reference');
    await waitIdle(send);
    await clickEl(send, '#workplan-open');
    await waitFor(send, `(() => document.getElementById('side')?.getAttribute('data-pane') === 'plan' && !document.getElementById('approve')?.disabled && !document.getElementById('approve')?.hidden)()`, 'Approve ready', 15000);
    await clickEl(send, '#approve');
    await waitFor(send, `(() => !document.getElementById('execute')?.hidden && !document.getElementById('execute')?.disabled)()`, 'Execute ready', 15000);
    await clickEl(send, '#execute');
    await waitFor(send, `(() => Boolean(document.getElementById('execute')?.hidden) && !document.getElementById('advance')?.disabled)()`, 'Execute completed', 20000);
    await waitIdle(send);
    await clickEl(send, '#advance');
    await waitFor(send, `(() => document.getElementById('year-value')?.textContent?.trim() === '1')()`, 'Year advanced to 1', 20000);
    await waitIdle(send);
    const paneNow = await evalJs(send, `document.getElementById('side').getAttribute('data-pane')`);
    await assertPaneFresh(send, paneNow, 'after the year');

    // 5. Save and Load of a save (via real API + UI reload verification)
    const saveSlot = 'accept-slot-' + vpW;
    const saved = await evalJs(send, `(async () => {
      const v = await (await fetch('api/multi/view', { cache: 'no-store' })).json();
      const fence = { sessionId: v.view.sessionId, source: v.view.source, planStateRevision: v.view.planStateRevision };
      const r = await fetch('api/multi/save', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fence, slot: ${JSON.stringify(saveSlot)}, replaceExisting: true }),
      });
      return r.status;
    })()`);
    assert.equal(saved, 200, 'save slot succeeded');

    // Open a fresh 5-rack woodland (New woodland) + test 5-rack switching!
    await switchWoodlandApi(cdp, baseUrl, {
      choice: 'preset', presetId: 'fm-064-sitka-edge-broadleaves-v1', economyEnabled: true, confirmDiscardUnsaved: true,
    });
    const racks5 = await evalJs(send, `document.querySelectorAll('#woodland-minimap [data-minimap-lane]').length`);
    assert.equal(racks5, 5, '5-rack woodland has 5 minimap racks');
    // Switch racks: Rack 1 -> Rack 2 -> Rack 4 -> Rack 1 via minimap clicks
    for (const lane of ['MA-B', 'MA-D', 'MA-A']) {
      await evalJs(send, `(() => {
        const g = document.querySelector('#woodland-minimap [data-minimap-lane="${lane}"]');
        if (!g) throw new Error('missing minimap lane ${lane}');
        g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      })()`);
      await waitFor(send, `(() => document.querySelector('#woodland-minimap [data-minimap-lane="${lane}"]')?.getAttribute('aria-pressed') === 'true')()`, '5-rack switched to ' + lane);
      await waitIdle(send);
      await assertPaneFresh(send, await evalJs(send, `document.getElementById('side').getAttribute('data-pane')`), 'switched to ' + lane);
    }

    // Load the saved Year-1 2-rack slot via API load + verify Year 1 restored!
    const loaded = await evalJs(send, `(async () => {
      const v = await (await fetch('api/multi/view', { cache: 'no-store' })).json();
      const fence = { sessionId: v.view.sessionId, source: v.view.source, planStateRevision: v.view.planStateRevision };
      const r = await fetch('api/multi/load', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fence, slot: ${JSON.stringify(saveSlot)} }),
      });
      return r.status;
    })()`);
    assert.equal(loaded, 200, 'load slot succeeded');
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await sleep(300);
    await waitFor(send, `(() => document.readyState === 'complete')()`, 'reloaded after save load');
    await waitFor(send, `(() => {
      const host = document.querySelector('#view25d-host');
      const c = host && host.querySelector('canvas.view25d-canvas');
      const v = host && host.querySelector('.view25d-veil');
      return Boolean(c) && !v;
    })()`, '2.5D ready after save load', 60000);
    await dismissIntroOpening(cdp, { appearMs: 400 }).catch(() => {});
    await closeStartMenuToWoodland(cdp, { timeoutMs: 10000 }).catch(() => {});
    await waitFor(send, `(() => document.getElementById('year-value')?.textContent?.trim() === '1')()`, 'loaded save restored Year 1');

    // 6. Scenario 2 opening (Working Mixed Forest v2 hillside)
    await switchWoodlandApi(cdp, baseUrl, {
      choice: 'preset', presetId: 'working-mixed-forest-v2', economyEnabled: true, confirmDiscardUnsaved: true,
    });
    const s2Tree = await findVisibleStandTree(cdp, 'MA-A', 't.isLiving');
    assert.ok(s2Tree, 'Scenario 2 visible tree found');
    await clickAt(send, s2Tree.x, s2Tree.y);
    await waitFor(send, `(() => (document.getElementById('inspector-heading')?.textContent || '').length > 0)()`, 'Scenario 2 tree selected');
    await waitIdle(send);

    const csp = await evalJs(send, `window.__cspViolations || []`);
    for (const c of csp) cspViolations.push(c);

    assert.deepEqual(consoleErrors, [], 'console errors: ' + JSON.stringify(consoleErrors));
    assert.deepEqual(pageErrors, [], 'page errors: ' + JSON.stringify(pageErrors));
    assert.deepEqual(cspViolations, [], 'CSP violations: ' + JSON.stringify(cspViolations));
    console.log(`[accept:${vpW}x${vpH}] PASS: all browser acceptance checks passed with 0 console/page/CSP errors`);
  } catch (err) {
    console.error(`[accept:${vpW}x${vpH}] FAIL:`, err?.message || err);
    console.error(`[accept:${vpW}x${vpH}] consoleErrors:`, consoleErrors);
    console.error(`[accept:${vpW}x${vpH}] pageErrors:`, pageErrors);
    throw err;
  } finally {
    await close();
  }
}, { label: `browser-accept-${vpW}x${vpH}` });
