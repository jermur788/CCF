// Late, reordered and held-back replies in a real browser (perf-p1p2 repair after review).
// Usage: node late-replies.mjs [--only name] [--stand starter|racks5|scenario2] [--late ms] [--ui-dll <dll>]
// one-draw takes about half a minute per stand and delay, so run it once per --stand and --late.
//   site-readings   Scenario 2 slope, exposure and aspect survive every short-reply action and undo
//   old-replies     a reply from before an action never replaces what the action showed
//   one-draw        one renderAll per action whatever the network timing, and the page still ends up complete
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from './stands.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const { withFreshServer } = await import('../shared/chromium-boot.mjs');
const { COUNTING_EDITS, NET_CONTROL, evalJs, interceptScripts, launchBrowser, liveRings, pressKey, sleep, switchWoodlandApi, waitFor,
  waitIdle } = await import('./browser-kit.mjs');

const STANDS = {
  starter: BENCH_STANDS[0].newWoodlandBody,
  racks5: BENCH_STANDS[1].newWoodlandBody,
  scenario2: { choice: 'preset', presetId: 'working-mixed-forest-v2', economyEnabled: true, confirmDiscardUnsaved: true },
};
const results = [];
async function check(name, work) {
  try { await work(); results.push([true, name]); console.log('PASS  ' + name); }
  catch (error) { results.push([false, name]); console.log('FAIL  ' + name + '\n        ' + String(error.message).split('\n').slice(0, 6).join('\n        ')); }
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
      await js(`const m = await import(new URL('multi/modes/interactive.js', location.href)); m.setMapMode('cell'); const t = s.itemOf(state.areaId, ${JSON.stringify(t5)}); void m.inspectCellAtPoint(state.areaId, t.u, t.v);`);
      await sleep(300);
      assert.ok(await evalJs(send, `window.__sent.includes('api/multi/cell')`), 'the cell was read');
      await js(`hooks.clearCompetition();`); // a competition read would notice the old plan and hide the fault
      const before = await js(`return state.view.planStateRevision;`);
      await js(`state.selected[state.areaId] = ${JSON.stringify(t2)}; const c = await import(new URL('multi/commands.js', location.href)); await c.sendCropMark(state.areaId, ${JSON.stringify(t2)}, true, true);`);
      await release('cell');
      await quiet();
      await check('an older cell reading does not put the previous plan back', async () =>
        assert.deepEqual(await js(`return [state.view.planStateRevision, s.areaView(state.areaId).cropTreeIds.includes(${JSON.stringify(t2)})];`), [before + 1, true]));

      // A rack switch still being read when a mark commits: the older racks must not replace the marked ones, and the racks
      // asked for must still arrive.
      await open('racks5');
      await js(`state.singleLaneMode = true; const f = await api.refreshMultiStandFrame(state.areaId, true, 'one rack');`);
      await quiet();
      const [r1] = await trees();
      await net('stand?lanes', { hold: true });
      await js(`void api.refreshMultiStandFrame('MA-C', true, 'other rack');`);
      await sleep(400);
      await js(`const c = await import(new URL('multi/commands.js', location.href)); window.__mark = c.sendHabitatMark('MA-A', ${JSON.stringify(r1)}, true, true);`);
      await sleep(400);
      await release('stand?lanes');
      await js(`await window.__mark;`);
      await quiet(1200);
      await check('a rack read from before a mark does not put the old plan back', async () => {
        const got = await js(`const v = await (await fetch('api/multi/view')).json(); return [state.view.planStateRevision, v.view.planStateRevision, state.view.areas.map((a) => a.areaId).join()];`);
        assert.equal(got[0], got[1], 'the page is on the current plan');
      });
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
          const counted = async (name, act, wait = delay ? 900 : 450, draws = 1) => {
            await evalJs(send, `(window.__count = {}, window.__sent.length = 0, 1)`);
            await act();
            await quiet(wait);
            const c = await evalJs(send, `({ ...window.__count, sent: window.__sent.join(' ').replaceAll('api/multi/', '') })`);
            await check(`${stand}, replies ${delay} ms late, ${name}: ${draws === 1 ? 'one renderAll' : draws + ' renderAlls, as designed'}`, async () =>
              assert.equal(c.renderAll || 0, draws, `renderAll ran ${c.renderAll || 0} times; requests: ${c.sent}`));
            // Everything on screen must equal a full redraw from the data the page now holds.
            const drawn = () => js(`const d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics();
              const pane = document.getElementById('pane-' + document.getElementById('side').dataset.pane);
              return { pane: pane.innerHTML, map: document.getElementById('woodland-minimap').innerHTML, management: JSON.stringify(d.management),
                tools: document.getElementById('cand-crop-toggle').title, key: document.getElementById('map-key')?.innerHTML || '', status: document.querySelector('header')?.innerHTML || '' };`);
            const was = { ...await drawn(), rings: await liveRings(send) };
            await js(`document.getElementById('woodland-minimap').replaceChildren(); hooks.renderAll();`);
            const now = { ...await drawn(), rings: await liveRings(send) };
            await check(`${stand}, replies ${delay} ms late, ${name}: screen equals a full redraw`, async () => {
              for (const part of Object.keys(now)) assert.deepEqual(was[part], now[part], part);
            });
          };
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
