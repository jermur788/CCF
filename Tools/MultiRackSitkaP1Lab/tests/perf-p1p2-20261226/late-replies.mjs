// Late, reordered and held-back replies in a real browser (perf-p1p2 repair after review).
// Usage: node late-replies.mjs [--only name] [--stand starter|racks5|scenario2] [--late ms] [--half 1|2] [--ui-dll <dll>]
// Run one-draw, cell-readings and panel-clicks once per --stand (and --late), as separate processes, to keep each short;
// --half splits the last two again.
//   site-readings   Scenario 2 slope, exposure and aspect survive every short-reply action and undo
//   cell-readings   an Inspect Cell reply from an earlier woodland state is dropped cleanly, whatever it says (--stand starter|racks5)
//   panel-clicks    one renderAll per tree click whichever panel is open (--stand starter|racks5, --late ms)
//   contours        each camera view keeps its own contour choice, and Inspect Cell its ground height, while clicks and marks
//                   only update the 3D view in place (Scenario 2)
//   old-replies     a reply from before an action never replaces what the action showed
//   one-draw        one renderAll per action whatever the network timing, and the page still ends up complete
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from './stands.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const { findVisibleStandTree, withFreshServer } = await import('../shared/chromium-boot.mjs');
const { COUNTING_EDITS, NET_CONTROL, clickAt, evalJs, interceptScripts, launchBrowser, liveRings, pressKey, sleep, switchWoodlandApi, waitFor,
  waitIdle } = await import('./browser-kit.mjs');

const STANDS = {
  starter: BENCH_STANDS[0].newWoodlandBody,
  racks5: BENCH_STANDS[1].newWoodlandBody,
  scenario2: { choice: 'preset', presetId: 'working-mixed-forest-v2', economyEnabled: true, confirmDiscardUnsaved: true },
};
const half = (n) => !opt('half') || Number(opt('half')) === n;
const results = [];
async function check(name, work) {
  try { await work(); results.push([true, name]); console.log('PASS  ' + name); }
  catch (error) { results.push([false, name]); console.log('FAIL  ' + name + '\n        ' + String(error.message).split('\n').slice(0, 14).join('\n        ')); }
}

await withFreshServer(async ({ baseUrl }) => {
  const browser = await launchBrowser(1920, 1080);
  const { send, on, close } = browser;
  const errors = [];
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone({ send });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: NET_CONTROL });
    on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails.exception?.description || ev.exceptionDetails.text));
    on('Runtime.consoleAPICalled', (ev) => { if (ev.type === 'error') errors.push(ev.args.map((a) => a.value ?? a.description).join(' ')); });
    const rewriteFailures = await interceptScripts(browser, COUNTING_EDITS);
    await send('Page.navigate', { url: baseUrl + 'multi' });
    await waitFor(send, `document.readyState === 'complete' && document.getElementById('year-value')?.textContent`, 'first page');

    const js = (body) => evalJs(send, `(async () => { const s = await import(new URL('multi/store.js', location.href)); const { state, hooks } = s;
      const api = await import(new URL('multi/api.js', location.href)); ${body} })()`);
    const open = async (id) => {
      await switchWoodlandApi({ send }, baseUrl, STANDS[id]);
      // The pine textures may arrive a few seconds after the page and rebuild the scene once; let that happen first.
      await waitFor(send, `(async () => { const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics();
        return d && (d.renderInfo.triangles === window.__tri ? ++window.__still : (window.__tri = d.renderInfo.triangles, window.__still = 0)) > 50; })()`, 'stand settled');
      assert.match(await evalJs(send, `(() => { const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`), /UHD.*630/, 'real GPU');
    };
    const quiet = async (ms = 500) => { await waitIdle(send); await sleep(ms); await waitIdle(send); };
    const press = (id) => js(`const b = document.getElementById(${JSON.stringify(id)}); if (!b || b.disabled || b.closest('[hidden]')) throw new Error(${JSON.stringify(id)} + ' cannot be pressed'); b.click();`);
    const pick = (treeId) => js(`document.querySelector('[data-pane-button="trees"]').click();
      const b = document.querySelector('#pane-trees [data-select="${treeId}"]'); if (!b) throw new Error('no ${treeId} in the table'); b.click();`);
    const key = async (k) => { await evalJs(send, `document.querySelector('#view25d-host canvas').focus?.()`); await pressKey(send, k, 'Key' + k.toUpperCase()); };
    // Two plain living trees that no other step uses: [near, far].
    const trees = () => js(`const a = s.areaView(state.areaId); return a.trees.filter((t) => t.isLiving && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId) &&
      s.itemOf(a.areaId, t.treeId).status === 'Living').map((t) => t.treeId);`);
    const net = (path, rule) => evalJs(send, `(window.__net['api/multi/' + ${JSON.stringify(path)}] = ${JSON.stringify(rule)}, 1)`);
    const release = (path) => evalJs(send, `(window.__release('api/multi/' + ${JSON.stringify(path)}), 1)`);
    const facts = () => js(`return ['Slope', 'Exposure', 'Downhill aspect'].filter((name) => [...document.querySelectorAll('#insp-facts dt')].some((n) => n.textContent.trim() === name));`);

    // Runs one action, counts its full redraws, and checks the screen it leaves against a fresh full redraw.
    const countDraws = async (name, act, wait, draws = 1) => {
      await evalJs(send, `(window.__count = {}, window.__sent.length = 0, 1)`);
      await act();
      await quiet(wait);
      const c = await evalJs(send, `({ ...window.__count, sent: window.__sent.join(' ').replaceAll('api/multi/', '') })`);
      await check(`${name}: ${draws === 1 ? 'one renderAll' : draws + ' renderAlls, as designed'}`, async () =>
        assert.equal(c.renderAll || 0, draws, `renderAll ran ${c.renderAll || 0} times; requests: ${c.sent}`));
      // Everything on screen must equal a full redraw from the data the page now holds.
      const drawn = () => js(`const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics();
        const pane = document.getElementById('pane-' + document.getElementById('side').dataset.pane);
        return { pane: pane.innerHTML, map: document.getElementById('woodland-minimap').innerHTML, management: JSON.stringify(d.management),
          tools: document.getElementById('cand-crop-toggle').title, key: document.getElementById('map-key')?.innerHTML || '', status: document.querySelector('header')?.innerHTML || '' };`);
      const was = { ...await drawn(), rings: await liveRings(send) };
      await js(`document.getElementById('woodland-minimap').replaceChildren(); hooks.renderAll();`);
      const now = { ...await drawn(), rings: await liveRings(send) };
      await check(`${name}: screen equals a full redraw`, async () => {
        for (const part of Object.keys(now)) assert.deepEqual(was[part], now[part], part);
      });
    };

    if (!opt('only') || opt('only') === 'site-readings') {
      await open('scenario2');
      await pick('MA-A-0001');
      await quiet();
      const all = ['Slope', 'Exposure', 'Downhill aspect'];
      await check('Scenario 2: site readings after selecting a tree', async () => assert.deepEqual(await facts(), all));
      const steps = [['Crop', () => press('crop-button')], ['Z (undo Crop)', () => key('z')], ['Habitat', () => press('habitat-button')],
        ['Habitat off', () => press('habitat-button')], ['Fell this tree', () => press('add-reference')], ['Remove from Fell Plan', () => press('insp-remove')]];
      for (const [name, act] of steps) {
        await act();
        await quiet();
        await check('Scenario 2: site readings after ' + name, async () => assert.deepEqual(await facts(), all));
      }
      // Nothing selected: the Rack tab shows the same readings and must not stay on "Reading…" after a Work Plan edit.
      await press('add-reference');
      await quiet();
      await js(`hooks.clearCompetition(); document.querySelector('[data-pane-button="plan"]').click();`);
      await quiet();
      await js(`document.querySelector('#pane-plan [data-remove]').click();`);
      await quiet();
      await js(`document.querySelector('[data-pane-button="rack"]').click();`);
      await quiet();
      await check('Scenario 2: Rack tab site block after a Work Plan edit with no tree being read', async () =>
        assert.equal(await js(`return Boolean(document.querySelector('[data-s2-species]')) && !document.querySelector('[data-s2-loading]');`), true));
    }

    if (!opt('only') || opt('only') === 'contours') {
      await open('scenario2');
      const contours = async () => { await evalJs(send, `(async () => (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics() && 1)()`); return evalJs(send, `(() => { const g = []; window.__standRoot.traverse((o) => { if (/^terrain-contour/.test(o.name) && !/^terrain-contour/.test(o.parent.name)) g.push(o.visible); });
        const b = document.getElementById('view25d-contours'); return [g.length > 0 && g.every(Boolean), b.getAttribute('aria-pressed') === 'true']; })()`); };
      const works = async (name, shown) => {
        const [a, b] = await trees();
        await evalJs(send, `(window.__count = {}, 1)`);
        await pick(a); await quiet(); await press('habitat-button'); await quiet(); await press('habitat-button'); await quiet(); await pick(b); await quiet();
        await check(`Scenario 2: ${name}, after clicks and marks`, async () => {
          assert.deepEqual(await contours(), [shown, shown]);
          assert.equal((await evalJs(send, `window.__count.renderAll`)), 4);
        });
      };
      await works('contours off in the angled view', false);
      await press('view25d-contours');
      await works('contours turned on in the angled view', true);
      await press('view25d-overhead'); await sleep(900);
      await press('view25d-contours');
      await works('contours turned off in Overhead', false);
      await press('zoom-fit'); await sleep(900); // Fit leaves Overhead, whatever is selected
      await works('back in the angled view, which kept its own choice', true);
      const height = () => js(`const m = await import(new URL('multi/modes/interactive.js', location.href)); if (state.mapMode !== 'cell') { m.setLens('regeneration'); m.setMapMode('cell'); }
        const a = s.areaView(state.areaId); const t = s.itemOf(a.areaId, a.trees[4].treeId); await m.inspectCellAtPoint(a.areaId, t.u, t.v);
        return [document.querySelector('[data-cell-elevation]')?.textContent, state.cellDetail.elevationM.toFixed(1) + ' m'];`);
      const shown = await height();
      await js(`await (await import(new URL('multi/commands.js', location.href))).sendCropMark(state.areaId, s.areaView(state.areaId).trees.find((t) => t.isLiving).treeId, true, true);`);
      await quiet();
      await check('Scenario 2: Inspect Cell keeps showing the engine ground height after a mark', async () => {
        assert.equal(shown[0], shown[1]);
        assert.equal(await js(`return document.querySelector('[data-cell-elevation]')?.textContent;`), shown[1]);
      });
    }

    if (!opt('only') || opt('only') === 'old-replies') {
      await open('starter');
      const [t1, t2, , , t5] = await trees();
      await pick(t1);
      await quiet();
      await net('year/preview-review', { hold: true });
      await js(`hooks.refreshReviewPreview();`);
      await sleep(300);
      await press('add-reference');
      await waitFor(send, `/Work plan open/.test(document.getElementById('skip-review-sub').textContent)`, 'Work plan open', 8000).catch(() => {});
      await release('year/preview-review');
      await quiet();
      await check('an older review preview does not replace "Work plan open" after a Fell order', async () => assert.deepEqual(
        await js(`return [document.getElementById('skip-review-sub').textContent.includes('Work plan open'), state.reviewPreview.eligible, state.view.pending.length];`), [true, false, 1]));

      // A cell reading carries a whole view. Held back past a mark, it must not put the old view back.
      await net('cell', { hold: true });
      await js(`const m = await import(new URL('multi/modes/interactive.js', location.href)); m.setLens('regeneration'); m.setMapMode('cell'); if (state.mapMode !== 'cell') throw new Error('not in Inspect Cell'); const t = s.itemOf(state.areaId, ${JSON.stringify(t5)}); void m.inspectCellAtPoint(state.areaId, t.u, t.v);`);
      await sleep(300);
      assert.ok(await evalJs(send, `window.__sent.includes('api/multi/cell')`), 'the cell was read');
      await js(`hooks.clearCompetition();`); // a competition read would notice the old plan and hide the fault
      const before = await js(`return state.view.planStateRevision;`);
      await js(`state.selected[state.areaId] = ${JSON.stringify(t2)}; const c = await import(new URL('multi/commands.js', location.href)); await c.sendCropMark(state.areaId, ${JSON.stringify(t2)}, true, true);`);
      await release('cell');
      await quiet();
      await check('an older cell reading does not put the previous plan back', async () =>
        assert.deepEqual(await js(`return [state.view.planStateRevision, s.areaView(state.areaId).cropTreeIds.includes(${JSON.stringify(t2)})];`), [before + 1, true]));

      // An unreadable competitor reply makes the page read the whole woodland. Held back past a year, that must be dropped too.
      await js(`(await import(new URL('multi/modes/interactive.js', location.href))).setMapMode('tree');`);
      await net('competition', { hold: true, as: { status: 200, body: { replyMode: 'delta', fence: {} } } });
      await net('view', { hold: true });
      await pick(t1);
      await sleep(200);
      await release('competition');
      await waitFor(send, `window.__sent.includes('api/multi/view')`, 'the whole-woodland read');
      await sleep(200);
      await js(`(await import(new URL('multi/commands.js', location.href))).sendAdvance(true);`);
      await waitFor(send, `(async () => (await import(new URL('multi/store.js', location.href))).state.view.source.ecologicalYear === 1)()`, 'year 1');
      await quiet();
      await release('view');
      await quiet();
      await check('a whole-woodland read from before a year advance does not put the old year back', async () =>
        assert.equal(await js(`return state.view.source.ecologicalYear;`), 1));

      // A rack switch still being read when a mark commits: the older racks must not replace the marked ones, and the racks
      // asked for must still arrive.
      await open('racks5');
      await js(`state.singleLaneMode = true; const f = await api.refreshMultiStandFrame(state.areaId, true, 'one rack');`);
      await quiet();
      const [r1] = await trees();
      await net('stand?lanes', { hold: true });
      // As a click on a tree there does it: the focus moves first, then its racks are read without making the page busy.
      await js(`state.areaId = 'MA-C'; void api.refreshMultiStandFrame('MA-C', true, 'other rack');`);
      await sleep(400);
      await js(`const c = await import(new URL('multi/commands.js', location.href)); window.__mark = c.sendHabitatMark('MA-A', ${JSON.stringify(r1)}, true, true);`);
      await sleep(400);
      await release('stand?lanes');
      await js(`await window.__mark;`);
      await quiet(1200);
      await check('a rack read from before a mark does not put the old plan back', async () => {
        const got = await js(`const v = await (await fetch('api/multi/view')).json(); return [state.view.planStateRevision, v.view.planStateRevision, state.view.areas.map((a) => a.areaId).join()];`);
        assert.equal(got[0], got[1], 'the page is on the current plan');
        assert.equal(got[2], 'MA-C', 'the rack that was asked for is the one loaded');
      });

      // Racks still being read when a two-rack woodland opens belong to the woodland before it.
      await net('stand?lanes', { hold: true });
      await js(`window.__old = api.refreshMultiStandFrame(state.areaId, true, 'racks');`);
      await sleep(400);
      const opened = await js(`const r = await fetch('api/multi/woodland/new', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...${JSON.stringify(STANDS.starter)}, fence: api.currentFence() }) });
        const p = await r.json(); s.resetSessionUiState(); api.applyPayload(p, false); return state.view.sessionId;`);
      await release('stand?lanes');
      await js(`await window.__old;`);
      await quiet();
      await check('racks read for the woodland before do not replace a new one', async () => assert.equal(await js(`return state.view.sessionId;`), opened));
    }

    if (!opt('only') || opt('only') === 'cell-readings') {
      for (const stand of opt('stand') ? [opt('stand')] : ['starter', 'racks5']) {
        // What the player sees and hears about the cell with the Tree tab open (a new year opens another tab), the woodland on
        // the page, and the woodland on the server.
        const seen = () => js(`document.querySelector('[data-pane-button="tree"]').click(); const v = (await (await fetch('api/multi/view')).json()).view; const key = (x) => [x.source.ecologicalYear, x.source.workRevision, x.planStateRevision].join('/');
          return { heading: document.getElementById('cell-heading').textContent, summary: document.getElementById('cell-summary').textContent,
            page: key(state.view), server: key(v), same: state.view.sessionId === v.sessionId, alert: state.manualAlert?.parts.map((p) => p.textContent).join(' ') || '', spoken: window.__spoken.join(' | '),
            crops: state.view.areas.flatMap((a) => a.cropTreeIds).join() };`);
        const cellMode = async () => {
          await js(`const m = await import(new URL('multi/modes/interactive.js', location.href)); if (state.mapMode !== 'cell') { m.setLens('regeneration'); m.setMapMode('cell'); }
            if (state.mapMode !== 'cell') throw new Error('not in Inspect Cell');
            if (!window.__spoken) { window.__spoken = []; new MutationObserver(() => { const t = document.getElementById('announce').textContent; if (t) window.__spoken.push(t); }).observe(document.getElementById('announce'), { childList: true, characterData: true, subtree: true }); }`);
          await quiet(300);
          await js(`window.__spoken.length = 0;`);
        };
        // Reads the ground under a tree. wait: false leaves the reading on its way.
        const readCell = async (n, wait = true) => {
          await js(`const m = await import(new URL('multi/modes/interactive.js', location.href)); const a = s.areaView(state.areaId); const t = s.itemOf(a.areaId, a.trees[${n}].treeId);
            window.__sent.length = 0; window.__cell = m.inspectCellAtPoint(a.areaId, t.u, t.v);${wait ? ' await window.__cell;' : ''}`);
          if (!wait) await waitFor(send, `window.__sent.includes('api/multi/cell')`, 'the cell request');
          await sleep(200);
        };
        const reread = () => js(`await (await import(new URL('multi/commands.js', location.href))).reread(true);`);
        const mark = (treeId, on) => js(`await (await import(new URL('multi/commands.js', location.href))).sendCropMark(state.areaId, ${JSON.stringify(treeId)}, ${on}, true);`);
        const otherClientMarks = (treeId) => js(`const r = await fetch('api/multi/crop/mark', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fence: api.currentFence(), areaId: state.areaId, treeId: ${JSON.stringify(treeId)} }) }); if (r.status !== 200) throw new Error('mark ' + r.status);`);
        const advance = async () => { const y = await js(`return state.view.source.ecologicalYear;`); await js(`(await import(new URL('multi/commands.js', location.href))).sendAdvance(true);`);
          await waitFor(send, `(async () => (await import(new URL('multi/store.js', location.href))).state.view.source.ecologicalYear === ${y + 1})()`, 'the next year'); await quiet(300); };
        const newWoodland = () => js(`const r = await fetch('api/multi/woodland/new', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...${JSON.stringify(STANDS[stand])}, fence: api.currentFence() }) });
          const p = await r.json(); s.resetSessionUiState(); if (p.view.areas.length >= 3) await api.refreshMultiStandFrame(null, false, 'New woodland'); else api.applyPayload(p, false);`);
        const PROMPT = /choose a 2\.5 m cell/;
        // A new year or woodland clears the panel at once. After a plan change alone the reading may still hold, so it waits.
        const READING = /^Reading/;
        // act runs while the reading is held; the page must be the same before and after it lands, and say nothing about it.
        const dropped = async (name, act, { as, shows = PROMPT, meanwhile = shows, before } = {}) => {
          await reread(); // whatever the last check found, start from the server's woodland
          await cellMode();
          if (before) await before();
          await net('cell', { hold: true, ...(as ? { as } : {}) });
          await readCell(4, false);
          await act();
          await quiet(300);
          const was = await seen();
          await js(`window.__spoken.length = 0;`);
          await release('cell');
          await js(`await window.__cell;`);
          await quiet(400);
          await check(`${stand}, ${name}`, async () => {
            const now = await seen();
            assert.equal(now.page, now.server, 'the page is on the server\'s woodland');
            assert.deepEqual([now.page, now.crops, now.alert, now.spoken], [was.page, was.crops, was.alert, ''], 'the late reply changes and announces nothing');
            assert.match(now.heading, shows, 'the panel after the reply: ' + now.heading);
            assert.match(was.heading, meanwhile, 'the panel before the reply: ' + was.heading);
          });
        };
        const BUDGET = { status: 503, body: { code: 'MultiViewPayloadBudgetExceeded', bytes: 9, budget: 1 } };
        const GUARD = { status: 400, body: { error: { code: 'BadRequest', message: 'test guard' } } };
        const LOST = { status: 200, body: null };

        await open(stand);
        const [t1, t2, t3] = await trees();
        if (half(1)) {
          await dropped('a reading held across a year advance', advance);
          await dropped('a refusal held across a re-read and a year advance', async () => { await reread(); await advance(); }, { before: () => otherClientMarks(t1) });
          await dropped('a refusal held across a re-read and an unmark', async () => { await reread(); await mark(t2, false); }, { meanwhile: READING, before: () => otherClientMarks(t2) });
          await dropped('a refusal held across a re-read', reread, { meanwhile: READING, before: () => otherClientMarks(t3) });
          for (const [kind, as] of [['size-limit reply', BUDGET], ['page-server refusal', GUARD], ['lost reply', LOST]]) await dropped(`a ${kind} held across a year advance`, advance, { as });
          await dropped('a lost reply after the page locked', () => js(`api.lockCommands('Test lock', 'Test lock');`), { meanwhile: READING, as: LOST });
          await reread();
          await quiet();
          await dropped('a refusal held across a new woodland', newWoodland, { before: async () => otherClientMarks((await trees())[5]), shows: /./ });

        }
        if (!half(2)) continue;
        // A mark leaves the ground alone, so its reading is still this year's and is shown.
        await cellMode();
        await net('cell', { hold: true });
        await readCell(4, false);
        await mark(t1, true);
        await release('cell');
        await js(`await window.__cell;`);
        await quiet(300);
        const kept = await seen();
        await readCell(4);
        await check(`${stand}, a reading held across a mark is shown and is the current one`, async () => {
          const again = await seen();
          assert.match(kept.heading, /cell \(/);
          assert.deepEqual([kept.page, kept.summary], [kept.server, again.summary]);
          assert.ok(kept.crops.includes(t1));
        });
        await otherClientMarks(t2);
        await reread();
        await readCell(4);
        await js(`await fetch('api/multi/year/advance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fence: api.currentFence(), consentToCancelWork: true }) });`);
        await reread();
        await quiet();
        await check(`${stand}, a reading on screen is cleared when a re-read brings another year`, async () => assert.match((await seen()).heading, PROMPT));

        // A rack switch leaves the older reading behind.
        await net('cell', { hold: true });
        await readCell(4, false);
        await js(`document.querySelector('#woodland-minimap [data-minimap-lane="MA-B"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));`);
        await quiet();
        await js(`window.__spoken.length = 0;`);
        await release('cell');
        await js(`await window.__cell;`);
        await quiet(300);
        await check(`${stand}, a reading held across a rack switch`, async () => {
          const now = await seen();
          assert.match(now.heading, PROMPT);
          assert.deepEqual([now.page, now.spoken], [now.server, '']);
        });

        // Current outcomes are still told to the player, and never leave the panel on "Reading".
        await otherClientMarks((await trees())[5]);
        await readCell(4);
        await quiet();
        await check(`${stand}, a current refusal still brings the current woodland and says so`, async () => {
          const now = await seen();
          assert.equal(now.page, now.server);
          assert.match(now.alert, /^Refused: Inspect cell/);
          assert.match(now.heading, PROMPT);
        });
        for (const [as, says] of [[BUDGET, /^Reply too large: Inspect cell/], [GUARD, /^Refused by the local page server: Inspect cell/], [LOST, /^Cell inspection could not reach/]]) {
          await net('cell', { hold: true, as });
          await readCell(4, false);
          await release('cell');
          await js(`await window.__cell;`);
          await check(`${stand}, a current failure is told: ${says.source}`, async () => {
            const now = await seen();
            assert.match(now.alert, says);
            assert.doesNotMatch(now.heading, /Reading/);
          });
        }
      }
    }

    if (!opt('only') || opt('only') === 'panel-clicks') {
      for (const stand of opt('stand') ? [opt('stand')] : ['starter', 'racks5']) {
        for (const delay of opt('late') ? [Number(opt('late'))] : [0, 200]) {
          await open(stand);
          if (delay) await net('competition', { delay });
          await pick((await trees())[0]);
          await press('add-reference'); // so the Work Plan and its comparison have something to show
          await quiet(delay ? 900 : 450);
          const show = (pane) => js(`document.querySelector('[data-pane-button="${pane}"]').click();`);
          const panels = { extend: () => show('extend'), tree: () => show('tree'), trees: () => show('trees'), plan: () => show('plan'), history: () => show('history'), details: () => show('details'),
            learn: () => show('learn'), rack: () => show('rack'), navigator: () => show('navigator'), 'collapsed inspector': () => press('inspector-toggle'),
            'collapsed Extend': async () => { await show('extend'); await press('inspector-toggle'); },
            'Work Plan comparison': async () => { await show('plan'); await js(`(await import(new URL('multi/panels/work-plan.js', location.href))).togglePlanCompare();`); } };
          const used = [];
          for (const [n, [panel, openPanel]] of Object.entries(panels).entries()) {
            if (!half(n % 2 + 1)) continue;
            for (const rack of ['the same rack', 'another loaded rack']) {
              await openPanel();
              await quiet(panel.includes('xtend') || panel.includes('comparison') ? 1200 : 400);
              const areaId = await js(`return ${rack === 'the same rack'} ? state.areaId : state.view.areas.find((a) => a.areaId !== state.areaId).areaId;`);
              const at = await findVisibleStandTree({ send }, areaId, `t.isLiving && !${JSON.stringify(used)}.includes(t.treeId)`);
              assert.ok(at, 'a tree to click in ' + areaId);
              used.push(at.treeId);
              const name = `${stand}, competitors ${delay} ms late, a click on ${rack} with ${panel} open`;
              await countDraws(name, () => clickAt(send, at.x, at.y), delay ? 700 : 350);
              await check(name + ': the tree is shown and the panel it left is closed', async () => assert.deepEqual(
                await js(`const r = s.currentReport(); return [s.selectedId(), document.getElementById('side').dataset.pane, state.extendTreatment, state.planCompare, document.getElementById('workspace').dataset.inspector, r && r.targetTreeId];`),
                [at.treeId, 'tree', null, null, 'open', at.treeId]));
            }
          }
        }
      }
    }

    if (!opt('only') || opt('only') === 'one-draw') {
      const LATE = ['competition', 'candidates', 'scenario-two', 'plan/projection', 'prune/batch/quote', 'tree/history'];
      for (const stand of opt('stand') ? [opt('stand')] : ['starter', 'racks5', 'scenario2']) {
        for (const delay of opt('late') ? [Number(opt('late'))] : [0, 200]) {
          await open(stand);
          for (const path of LATE) if (delay) await net(path, { delay });
          const [t1, t2, t3] = await trees();
          await js(`document.getElementById('cand-crop-toggle').click();`);
          await quiet(delay ? 900 : 450);
          const counted = (name, act, wait = delay ? 900 : 450, draws = 1) => countDraws(`${stand}, replies ${delay} ms late, ${name}`, act, wait, draws);
          await counted('select a tree', () => pick(t1));
          await counted('select another tree', () => pick(t2));
          await counted('Crop mark from the card', () => press('crop-button'));
          await counted('undo with Z', () => key('z'));
          await counted('Habitat mark', () => press('habitat-button'));
          await counted('Habitat off', () => press('habitat-button'));
          await counted('Fell this tree', () => press('add-reference'));
          await js(`document.querySelector('[data-pane-button="plan"]').click();`);
          await quiet(delay ? 900 : 450);
          await counted('remove the Fell from the Work Plan', () => js(`document.querySelector('#pane-plan [data-remove]').click();`));
          await counted('select a third tree', () => pick(t3));
          if (stand === 'starter') {
            await press('add-reference');
            await quiet();
            await js(`document.querySelector('[data-pane-button="plan"]').click();`);
            await quiet(delay ? 900 : 450);
            await counted('approve the plan', () => press('approve'));
            // Reopening sends several commands (cancel, then add the orders back) and each is drawn; an advance also clears unsent choices.
            await counted('reopen the plan', () => press('edit-approved'), 1800, 4);
            await press('approve');
            await quiet();
            await counted('carry out the plan', () => press('execute'), 1800);
            await counted('advance one year', () => press('advance'), 1800, 2);
            continue;
          }
          const s2 = stand === 'scenario2';
          await press('crop-button');
          await quiet();
          await counted('tick a competitor', () => js(`document.querySelector('#competition-content input[data-draft]:not(:disabled)').click();`));
          await counted('add the ticked competitors', () => press('add-button'));
          await counted('undo the added competitors with Z', () => key('z'));
          if (s2) {
            await js(`document.querySelector('[data-pane-button="trees"]').click();`);
            await pick(await js(`return s.areaView(state.areaId).trees.find((t) => t.isLiving && s.pruneStatusOf(state.areaId, t.treeId)?.eligible && !s.isHabitatTree(state.areaId, t.treeId)).treeId;`));
            await quiet();
            await counted('add a Prune', () => press('prune-add'));
            await counted('remove the Prune', () => press('prune-remove'));
          }
          await js(`document.querySelector('[data-pane-button="extend"]').click();`);
          await quiet(1500);
          await counted('Habitat mark with Extend open', () => js(`const c = await import(new URL('multi/commands.js', location.href)); await c.sendHabitatMark(state.areaId, ${JSON.stringify(t2)}, true, false);`), 1800);
          await js(`document.querySelector('[data-pane-button="tree"]').click();`);
          await quiet();
          await counted('switch to the next rack', () => js(`document.querySelector('#woodland-minimap [data-minimap-lane="MA-B"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));`));
          await counted('switch back to a rack with a selected tree', () => js(`document.querySelector('#woodland-minimap [data-minimap-lane="MA-A"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));`));
        }
      }
    }
    await check('no page errors', async () => { assert.deepEqual(errors, []); assert.deepEqual(rewriteFailures, []); });
  } finally {
    await close();
  }
}, { label: 'late-replies' });
const failed = results.filter(([ok]) => !ok).length;
console.log(`${results.length - failed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
