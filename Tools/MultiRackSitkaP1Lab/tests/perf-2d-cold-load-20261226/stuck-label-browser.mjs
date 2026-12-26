// Browser regression test for the stuck "Reading cell detail…" label on consecutive
// Inspect Cell 409 refusal + failed multi-rack refresh (Lane 1, 2026-12-26).
// Repro: five-rack preset, Tree open in Inspect Cell; mark a living tree Crop through a second client;
// inspect a cell, let the real 409 through, then reject only the next GET to api/multi/stand as offline.
// Usage: node stuck-label-browser.mjs [--ui-dll <dll>] [--viewport 1920x1080]
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);

const { withFreshServer } = await import('../shared/chromium-boot.mjs');
const { evalJs, launchBrowser, sleep, switchWoodlandApi, waitFor, waitIdle } = await import('../perf-p1p2-20261226/browser-kit.mjs');

const RACKS5 = BENCH_STANDS[1].newWoodlandBody;

await withFreshServer(async ({ baseUrl }) => {
  const browser = await launchBrowser(W, H);
  const { send, on, close } = browser;
  const errors = [];
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone({ send });
    on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails.exception?.description || ev.exceptionDetails.text));
    on('Runtime.consoleAPICalled', (ev) => { if (ev.type === 'error') errors.push(ev.args.map((a) => a.value ?? a.description).join(' ')); });

    await send('Page.navigate', { url: baseUrl + 'multi' });
    await waitFor(send, `document.readyState === 'complete' && document.getElementById('year-value')?.textContent`, 'first page');

    await switchWoodlandApi({ send }, baseUrl, RACKS5);
    assert.match(await evalJs(send, `(() => { const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`), /UHD.*630/, 'real GPU');

    const js = (body) => evalJs(send, `(async () => {
      const s = await import(new URL('multi/store.js', location.href));
      const api = await import(new URL('multi/api.js', location.href));
      const m = await import(new URL('multi/modes/interactive.js', location.href));
      const { state } = s;
      ${body}
    })()`);

    // 1. Open Tree pane in Inspect Cell mode on the 5-rack preset.
    await js(`
      document.querySelector('[data-pane-button="tree"]').click();
      m.setLens('regeneration');
      m.setMapMode('cell');
      if (state.mapMode !== 'cell') throw new Error('failed to enter Inspect Cell mode');
    `);
    await waitIdle(send);

    // 2. Mark a living tree Crop through a second client so the page's fence becomes stale.
    const markedId = await js(`
      const a = s.areaView(state.areaId);
      const target = a.trees.find((t) => t.isLiving && !a.cropTreeIds.includes(t.treeId) && !a.habitatTreeIds.includes(t.treeId));
      if (!target) throw new Error('no unmarked living tree');
      const r = await fetch('api/multi/crop/mark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fence: api.currentFence(), areaId: state.areaId, treeId: target.treeId }),
      });
      if (r.status !== 200) throw new Error('second client mark failed: ' + r.status);
      return target.treeId;
    `);

    // 3. Intercept window.fetch to observe the real 409 on api/multi/cell and reject ONLY the next GET to api/multi/stand as offline.
    const outcome = await js(`
      const origFetch = window.fetch.bind(window);
      let cellStatus = null;
      let rejectedStand = false;
      window.fetch = async (input, init) => {
        const url = typeof input === 'string' ? input : input.url;
        const method = ((init && init.method) || 'GET').toUpperCase();
        if (method === 'GET' && url.includes('api/multi/stand') && !rejectedStand) {
          rejectedStand = true;
          throw new TypeError('Failed to fetch (simulated offline)');
        }
        const res = await origFetch(input, init);
        if (url.includes('api/multi/cell')) cellStatus = res.status;
        return res;
      };
      try {
        const a = s.areaView(state.areaId);
        const t = s.itemOf(a.areaId, a.trees[4].treeId);
        await m.inspectCellAtPoint(a.areaId, t.u, t.v);
      } finally {
        window.fetch = origFetch;
      }
      const heading = document.getElementById('cell-heading')?.textContent || '';
      const summary = document.getElementById('cell-summary')?.textContent || '';
      const alertEl = document.getElementById('alert');
      const alertText = (state.manualAlert?.parts || []).map((p) => p.textContent).join(' ') || alertEl?.textContent || '';
      const hasRereadBtn = Boolean((state.manualAlert?.parts || []).some((p) => p.getAttribute?.('data-focus-key') === 'alert-reread') ||
        document.querySelector('[data-focus-key="alert-reread"]'));
      const refusalCode = (state.manualAlert?.parts || []).map((p) => p.getAttribute?.('data-refusal-code')).find(Boolean) ||
        document.querySelector('[data-refusal-code]')?.getAttribute('data-refusal-code') || null;
      return { cellStatus, rejectedStand, heading, summary, alertText, hasRereadBtn, refusalCode, cellLoading: state.cellLoading };
    `);

    console.log(`[stuck-label:${W}x${H}] marked=${markedId}`, JSON.stringify(outcome));

    assert.equal(outcome.cellStatus, 409, 'expected real 409 refusal from api/multi/cell');
    assert.equal(outcome.rejectedStand, true, 'expected the next GET to api/multi/stand to be rejected as offline');
    assert.equal(outcome.cellLoading, false, 'cellLoading must be false');
    assert.doesNotMatch(outcome.heading, /Reading/, 'heading must not remain stuck on "Reading cell detail…": ' + outcome.heading);
    assert.match(outcome.heading, /choose a 2\.5 m cell/, 'cleared cell panel prompt must be shown: ' + outcome.heading);
    assert.match(outcome.alertText, /^Refused: Inspect cell/, 'alert must keep the refusal title: ' + outcome.alertText);
    assert.ok(outcome.refusalCode, 'alert must keep the refusal code');
    assert.doesNotMatch(outcome.alertText, /page now shows the current view/i, 'alert must NOT claim the page is current: ' + outcome.alertText);
    assert.equal(outcome.hasRereadBtn, true, 'alert must offer Re-read button');

    // 4. Pressing Re-read recovers cleanly and normal Inspect Cell works afterwards.
    await js(`document.querySelector('[data-focus-key="alert-reread"]').click();`);
    await waitIdle(send);
    await sleep(300);
    const recovered = await js(`
      const a = s.areaView(state.areaId);
      const t = s.itemOf(a.areaId, a.trees[4].treeId);
      await m.inspectCellAtPoint(a.areaId, t.u, t.v);
      return {
        heading: document.getElementById('cell-heading')?.textContent || '',
        cropsHasMarked: s.areaView(state.areaId).cropTreeIds.includes(${JSON.stringify(markedId)}),
      };
    `);
    assert.equal(recovered.cropsHasMarked, true, 'Re-read must bring in the second client crop mark');
    assert.match(recovered.heading, /cell \(\d+, \d+\)/, 'normal Inspect Cell must work after recovery: ' + recovered.heading);
    assert.deepEqual(errors, [], 'zero console/page errors: ' + errors.join(' | '));
    console.log(`PASS stuck-label-browser (${W}x${H}), 0 console/page errors`);
  } finally {
    await close();
  }
}, { label: 'stuck-label' });
