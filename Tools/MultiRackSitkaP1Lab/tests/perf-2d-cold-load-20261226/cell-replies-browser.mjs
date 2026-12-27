// Real browser: every way an Inspect Cell reply can end, with five racks, with five racks shown one at a time and with two
// racks (2026-12-27). After each one the panel must have stopped "Reading", the message must be the right one, the keyboard
// focus must be where a player can go on, and Re-read must bring the page back.
// Usage: node cell-replies-browser.mjs [--ui-dll <dll>] [--viewport 1920x1080] [--out <file.json>] [--record]
//        (the file compares two builds; --record only writes it, for a build that is known to fail)
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';
import { seedStand } from './seed-stand.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
if (opt('ui-dll')) process.env.UI_DLL = resolve(opt('ui-dll'));
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);
const { withFreshServer } = await import('../shared/chromium-boot.mjs');
const { evalJs, launchBrowser, waitFor, waitIdle } = await import('../perf-p1p2-20261226/browser-kit.mjs');

const BUDGET = { status: 503, body: { code: 'MultiViewPayloadBudgetExceeded', bytes: 9, budget: 1 } };
const GUARD = { status: 400, body: { error: { code: 'BadRequest', message: 'test guard' } } };
// stale: another client changes the plan first, so the server itself refuses the reading. cell / stand: what happens to the
// next reply (a swapped reply, 'offline', or 'newer': a newer rack read starts while this one is on its way).
const CASES = {
  ok: {},
  refused: { stale: true },
  'refused, rack read offline': { stale: true, stand: 'offline', racksOnly: true },
  'refused, rack read over budget': { stale: true, stand: BUDGET, racksOnly: true },
  'refused, rack read replaced by a newer one': { stale: true, stand: 'newer', racksOnly: true },
  budget: { cell: BUDGET },
  guard: { cell: GUARD },
  offline: { cell: 'offline' },
  locked: { lock: true },
};
const LAYOUTS = { 'five racks': { stand: 1 }, 'five racks, one shown': { stand: 1, single: true }, 'two racks': { stand: 0 } };

const page = (body) => `(async () => {
  const s = await import(new URL('multi/store.js', location.href));
  const api = await import(new URL('multi/api.js', location.href));
  const m = await import(new URL('multi/modes/interactive.js', location.href));
  const { state } = s;
  ${body}
})()`;

async function layout(label, { stand, single }) {
  const seen = {};
  await withFreshServer(async ({ baseUrl }) => {
    await seedStand(baseUrl, BENCH_STANDS[stand].newWoodlandBody);
    const { send, on, close } = await launchBrowser(W, H);
    const errors = [];
    try {
      await send('Page.enable');
      await send('Runtime.enable');
      await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      await seedTutorialOpeningNone({ send });
      on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails.exception?.description || ev.exceptionDetails.text));
      on('Runtime.consoleAPICalled', (ev) => { if (ev.type === 'error') errors.push(ev.args.map((a) => a.value ?? a.description).join(' ')); });
      await send('Page.navigate', { url: baseUrl + 'multi' });
      await waitFor(send, `Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && !document.querySelector('.view25d-veil')`, 'woodland shown');
      await dismissIntroOpening({ send }, { appearMs: 400 }).catch(() => {});
      await closeStartMenuToWoodland({ send }, { timeoutMs: 10000 }).catch(() => {});
      const js = (body) => evalJs(send, page(body));
      if (single) {
        await js(`state.singleLaneMode = true; await api.refreshMultiStandFrame(state.areaId, true, 'one rack'); s.hooks.renderAll();`);
        assert.equal(await js('return s.hooks.buildMapFrame ? s.hooks.buildMapFrame().visibleAreas.length : 1;'), 1);
      }
      for (const [name, rule] of Object.entries(CASES)) {
        if (rule.racksOnly && stand === 0) continue; // two racks come with the refusal itself
        await js(`document.querySelector('[data-pane-button="tree"]').click(); m.setLens('regeneration'); if (state.mapMode !== 'cell') m.setMapMode('cell');`);
        await waitIdle(send);
        const r = await js(`
          const rule = ${JSON.stringify(rule)};
          const a = s.areaView(state.areaId);
          const at = s.itemOf(a.areaId, a.trees[4].treeId);
          if (rule.stale) {
            const t = a.trees.find((x) => x.isLiving && !a.cropTreeIds.includes(x.treeId) && !a.habitatTreeIds.includes(x.treeId));
            const mark = await fetch('api/multi/crop/mark', { method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ fence: api.currentFence(), areaId: a.areaId, treeId: t.treeId }) });
            if (mark.status !== 200) throw new Error('second client ' + mark.status);
          }
          document.getElementById('view25d-host').focus();
          const real = window.fetch;
          const statuses = [];
          window.fetch = async (input, init) => {
            const path = String(input);
            const part = path.includes('api/multi/cell') ? 'cell' : path.includes('api/multi/stand') ? 'stand' : null;
            const what = part && rule[part];
            if (what) delete rule[part];
            if (what === 'offline') throw new TypeError('Failed to fetch');
            if (what === 'newer') api.refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'newer');
            const reply = what && what.status ? { status: what.status, ok: false, json: async () => what.body } : await real(input, init);
            if (part === 'cell') statuses.push(reply.status);
            return reply;
          };
          const lock = state.lock;
          const reading = [];
          const watch = setInterval(() => reading.push(document.getElementById('cell-heading').textContent), 1);
          try {
            if (rule.lock) state.lock = { code: 'TestLock', message: 'test lock' };
            await m.inspectCellAtPoint(a.areaId, at.u, at.v);
            await new Promise((r) => setTimeout(r, 400));
          } finally { window.fetch = real; clearInterval(watch); state.lock = lock; }
          const active = document.activeElement;
          const alert = document.getElementById('alert');
          return { statuses, heading: document.getElementById('cell-heading').textContent, loading: state.cellLoading, busy: state.busy,
            alert: alert.hidden ? '' : alert.textContent, code: alert.querySelector('[data-refusal-code]')?.getAttribute('data-refusal-code') || null,
            reread: Boolean(alert.querySelector('[data-focus-key="alert-reread"]')),
            focus: active ? (active.id || active.getAttribute('data-focus-key') || active.tagName) : null };`);
        seen[name] = r;
        if (!args.includes('--record')) {
          assert.ok(!/Reading/.test(r.heading) && r.loading === false && r.busy === false, `${label}, ${name}: stopped reading ${JSON.stringify(r)}`);
          assert.notEqual(r.focus, 'BODY', `${label}, ${name}: the keyboard focus is not lost`);
          if (name === 'ok') assert.ok(/cell \(\d+, \d+\)/.test(r.heading) && !r.alert && r.focus === 'cell-heading', `${label}: a normal reading ${JSON.stringify(r)}`);
          else if (name.endsWith('newer one')) assert.equal(r.statuses[0], 409);
          else assert.ok(r.alert, `${label}, ${name}: says what happened`);
          if (rule.stale && !name.endsWith('newer one')) assert.ok(r.statuses[0] === 409 && r.code && /Refused: Inspect cell/.test(r.alert), `${label}, ${name}: keeps the refusal ${JSON.stringify(r)}`);
          if (/offline|budget/.test(name) && rule.stale) assert.ok(r.reread && !/now shows the current view/.test(r.alert), `${label}, ${name}: offers Re-read ${JSON.stringify(r)}`);
        }
        // Re-read, then a normal reading must work.
        await js(`(document.querySelector('[data-focus-key="alert-reread"]') || { click() { s.hooks.reread(); } }).click();`);
        await waitIdle(send);
        const again = await js(`
          if (state.mapMode !== 'cell') m.setMapMode('cell');
          const a = s.areaView(state.areaId); const at = s.itemOf(a.areaId, a.trees[4].treeId);
          await m.inspectCellAtPoint(a.areaId, at.u, at.v);
          return { heading: document.getElementById('cell-heading').textContent, crops: a.cropTreeIds.length };`);
        assert.match(again.heading, /cell \(\d+, \d+\)/, `${label}, ${name}: normal afterwards`);
        seen[name].crops = again.crops;
      }
      assert.deepEqual(errors, [], label + ': no page errors');
      console.log(`PASS [${W}x${H}] ${label}: ${Object.keys(seen).length} replies`);
    } finally {
      await close();
    }
  }, { label: 'cell-replies' });
  return seen;
}
const out = {}, failures = [], queue = Object.keys(LAYOUTS);
await Promise.all([0, 1].map(async () => {
  for (let label; (label = queue.shift());) await layout(label, LAYOUTS[label]).then((r) => { out[label] = r; }, (e) => { failures.push(label); console.error('FAIL ' + e.message); });
}));
if (opt('out')) writeFileSync(opt('out'), JSON.stringify(out, null, 1));
if (failures.length) process.exit(1);
console.log(`CELL-REPLIES PASS (${W}x${H})`);
