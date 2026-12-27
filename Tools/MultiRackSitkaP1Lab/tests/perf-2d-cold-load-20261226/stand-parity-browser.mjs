// Real browser, old build against new build: the same woodland must look the same however old it is and whatever has been
// done to it (2026-12-27). For every stand the two builds run side by side through the same stages, and every stage opens the
// page again from cold: as made | after felling and planting | ten years later (dead trees, logs, young trees) | that save
// loaded into a page that was opened on a pure Sitka stand, so the other species' models are fetched then.
// Each stage takes pictures of the 2.5D canvas (as opened, one tree selected, another rack) and records what the renderer says
// it drew. All of it must be equal. The turntable (Inspect in the stand) is switched off in the shipped page
// (STAND_INSPECTION_ENABLED in store.js); --turntable switches it on in both builds and adds a picture of it.
// Usage: node stand-parity-browser.mjs --base <sitkap1-ui.dll> [--ui-dll <dll>] [--viewport 1920x1080] [--stand sitka-10,...] [--turntable] [--notes]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';
import { DEFAULT_UI_DLL, findVisibleStandTree, withFreshServer } from '../shared/chromium-boot.mjs';
import { clickAt, evalJs, launchBrowser, sleep, waitFor } from '../perf-p1p2-20261226/browser-kit.mjs';
import { seedStand } from './seed-stand.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);
const builds = { base: resolve(opt('base')), new: resolve(opt('ui-dll', DEFAULT_UI_DLL)) };

const turntable = args.includes('--turntable');

const starter = BENCH_STANDS[0].newWoodlandBody;
const sitka = (startAgeYears) => ({ ...starter, recipe: { ...starter.recipe, startAgeYears } });
const preset = (presetId) => ({ choice: 'preset', presetId, economyEnabled: false, confirmDiscardUnsaved: true });
const STANDS = {
  'sitka-10': sitka(10), 'sitka-20': sitka(20), 'sitka-40': sitka(40), 'sitka-60': sitka(60),
  'edge-broadleaves': preset('fm-064-sitka-edge-broadleaves-v1'), 'pine-two-zone': preset('fm-064-scots-pine-sitka-two-zone-v1'),
  'birch-alder': preset('fm-064-wet-valley-birch-alder-v1'), 'mixed-1': preset('working-mixed-forest-v1'), 'mixed-2': preset('working-mixed-forest-v2'),
};

async function api(baseUrl) {
  const get = async () => (await (await fetch(baseUrl + 'api/multi/view', { cache: 'no-store' })).json()).view;
  const post = async (path, body = {}) => {
    const view = await get();
    const res = await fetch(baseUrl + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: new URL(baseUrl).origin },
      body: JSON.stringify({ fence: { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision }, ...body }) });
    const text = await res.text();
    return { ok: res.status === 200, status: res.status, text: text.slice(0, 300) };
  };
  const must = async (path, body) => { const r = await post(path, body); assert.ok(r.ok, `${path}: ${r.status} ${r.text}`); };
  return { get, post, must };
}

// Fells six trees spread over the first rack and plants two species in the gaps, then carries the plan out.
async function work({ get, post, must }, notes) {
  const area = (await get()).areas[0];
  const living = area.trees.filter((t) => t.isLiving);
  const chosen = [1, 2, 3, 4, 5, 6].map((i) => living[Math.floor((i * living.length) / 7)]);
  for (const t of chosen) await must('api/multi/pending/add', { areaId: area.areaId, treeId: t.treeId, reason: 'StandReferenceFell' });
  let planted = 0;
  for (const [i, t] of chosen.entries()) {
    const r = await post('api/multi/plant/add', { areaId: area.areaId, speciesId: i % 2 ? 'beech' : 'sessile-oak', xM: t.xm + 0.9, zM: t.zm + 0.9 });
    if (r.ok) planted++; else notes.push('one planting point was refused');
  }
  await must('api/multi/plan/approve');
  const plan = (await get()).approved;
  await must('api/multi/plan/execute', { planId: plan.planId, executionKey: plan.executionKey });
  return planted;
}

async function round(dll, name) {
  const out = [], notes = [];
  await withFreshServer(async ({ baseUrl }) => {
    const server = await api(baseUrl);
    await seedStand(baseUrl, STANDS[name]);
    const { send, on, close } = await launchBrowser(W, H);
    const errors = [];
    try {
      await send('Page.enable');
      await send('Runtime.enable');
      await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      await seedTutorialOpeningNone({ send });
      if (turntable) {
        on('Fetch.requestPaused', async ({ requestId, responseHeaders }) => {
          const { body, base64Encoded } = await send('Fetch.getResponseBody', { requestId });
          const text = base64Encoded ? Buffer.from(body, 'base64').toString() : body;
          const enabled = text.replace('STAND_INSPECTION_ENABLED = false', 'STAND_INSPECTION_ENABLED = true');
          if (enabled === text) errors.push('the turntable switch was not found');
          await send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: Buffer.from(enabled).toString('base64'),
            responseHeaders: responseHeaders.filter((h) => !/^content-(length|encoding)$/i.test(h.name)) });
        });
        await send('Fetch.enable', { patterns: [{ urlPattern: '*/multi/store.js', requestStage: 'Response' }] });
      }
      on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails.exception?.description || ev.exceptionDetails.text));
      on('Runtime.consoleAPICalled', (ev) => { if (ev.type === 'error') errors.push(ev.args.map((a) => a.value ?? a.description).join(' ')); });
      const read = (x) => evalJs(send, `(async () => { const s = await import(new URL('multi/store.js', location.href));
        const a = await import(new URL('multi/map/view25d/adapter.js', location.href)); const d = a.getActiveView25dDiagnostics(); return (${x}); })()`);
      const settled = async () => {
        for (const end = Date.now() + 40000; ; await sleep(60)) {
          if (await read(`Boolean(d) && !s.state.busy && !document.querySelector('.view25d-veil') && Boolean(document.querySelector('#view25d-host canvas.view25d-canvas'))`)) break;
          assert.ok(Date.now() < end, 'page settled');
        }
        await sleep(300);
      };
      const open = async () => {
        await send('Page.navigate', { url: 'about:blank' });
        await send('Page.navigate', { url: baseUrl + 'multi' });
        await waitFor(send, `Boolean(document.querySelector('#view25d-host canvas.view25d-canvas')) && !document.querySelector('.view25d-veil')`, 'woodland shown');
        assert.match(await evalJs(send, `(() => { const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
          return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`), /UHD.*630/, 'real GPU');
        await dismissIntroOpening({ send }, { appearMs: 400 }).catch(() => {});
        await closeStartMenuToWoodland({ send }, { timeoutMs: 10000 }).catch(() => {});
        await settled();
      };
      const shot = async (step) => {
        const [url, drawn] = await read(`(d.readCanvasPixels([]), [document.querySelector('#view25d-host canvas').toDataURL(),
          { counts: d.counts, species: d.species, deadwood: d.deadwood }])`);
        out.push({ step, hash: createHash('sha256').update(url).digest('hex'), drawn: JSON.stringify(drawn) });
        return drawn;
      };
      const click = async (selector) => {
        assert.ok(await evalJs(send, `(() => { const n = document.querySelector(${JSON.stringify(selector)}); if (!n || n.disabled) return false;
          n.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; })()`), 'could not click ' + selector);
        await sleep(30);
        await settled();
      };
      const pictures = async (stage) => {
        const drawn = await shot(stage + ': as opened');
        assert.ok(drawn.species.every((s) => !['hidden', 'none'].includes(s.renderPath)), stage + ': every species drawn ' + JSON.stringify(drawn.species.map((s) => [s.speciesId, s.renderPath])));
        const t = await findVisibleStandTree({ send }, 'MA-A');
        assert.ok(t, stage + ': a visible tree');
        await clickAt(send, t.x, t.y);
        await waitFor(send, `(async () => (await import(new URL('multi/store.js', location.href))).selectedId() === '${t.treeId}')()`, 'selected');
        await settled();
        await shot(stage + ': selected ' + t.treeId);
        if (turntable) {
          await click('#crop-inspect-open');
          await waitFor(send, `document.getElementById('crop-inspect-bar').hidden === false`, 'inspection open');
          await sleep(2500);
          await shot(stage + ': on the turntable');
          await click('#crop-inspect-close');
          await sleep(1500);
        }
        if (await evalJs(send, `Boolean(document.querySelector('[data-minimap-lane="MA-B"]'))`)) {
          await click('[data-minimap-lane="MA-B"]');
          await shot(stage + ': rack B');
        }
        return drawn;
      };
      const say = (stage, d) => notes.push(stage + ' ' + JSON.stringify({ ...Object.fromEntries(Object.entries(d.counts).filter(([, n]) => n)), species: d.species.map((s) => s.speciesId + ':' + s.renderPath).join(' ') }));
      await open();
      say('made', await pictures('as made'));
      notes.push('planted ' + await work(server, notes));
      await open();
      say('worked', await pictures('felled and planted'));
      for (let i = 0; i < 2; i++) await server.must('api/multi/year/skip', { targetYear: (await server.get()).source.ecologicalYear + 5 });
      await open();
      say('later', await pictures('ten years later'));
      await server.must('api/multi/save', { slot: 'parity', replaceExisting: false });
      await seedStand(baseUrl, sitka(25));
      await open();
      await evalJs(send, `(async () => { const m = await import(new URL('multi/dialogs/saves.js', location.href));
        await m.openSaves(); m.askLoad('parity'); await m.onLoadConfirmed(); return true; })()`);
      await waitFor(send, `(async () => (await import(new URL('multi/store.js', location.href))).state.view.source.ecologicalYear >= 10)()`, 'save loaded');
      await settled();
      await sleep(1500);
      say('loaded', await pictures('save loaded'));
      assert.deepEqual(errors, [], 'no page errors');
      const opened = out.filter((s) => s.step.endsWith('as opened')).slice(0, 3);
      assert.equal(new Set(opened.map((s) => s.hash)).size, 3, 'the first three stages look different from each other');
    } finally {
      await close();
    }
  }, { label: 'parity', dll });
  return { out, notes };
}

let failed = 0;
for (const name of opt('stand', Object.keys(STANDS).join()).split(',')) {
  // Both sides end, and close their browser and server, before a failure on either is reported.
  const ended = await Promise.allSettled([round(builds.base, name), round(builds.new, name)]);
  for (const side of ended) if (side.status === 'rejected') throw side.reason;
  const [a, b] = ended.map((side) => side.value);
  const differ = b.out.filter((s, i) => s.step !== a.out[i]?.step || s.hash !== a.out[i].hash || s.drawn !== a.out[i].drawn)
    .map((s) => { const o = a.out.find((x) => x.step === s.step); return `${s.step} (${o ? (o.hash === s.hash ? 'picture same' : 'PICTURE') + (o.drawn === s.drawn ? '' : ', DRAWN LIST') : 'step missing in base'})`; });
  if (args.includes('--notes')) for (const n of b.notes) console.log('  ' + n);
  if (differ.length || a.out.length !== b.out.length) { failed++; console.error(`FAIL ${name}: ${differ.length} of ${b.out.length} differ: ${differ.join('; ')}`); }
  else console.log(`PASS [${W}x${H}] ${name}: ${b.out.length} pictures and drawn lists equal the base`);
}
if (failed) process.exit(1);
console.log(`STAND-PARITY PASS (${W}x${H})`);
