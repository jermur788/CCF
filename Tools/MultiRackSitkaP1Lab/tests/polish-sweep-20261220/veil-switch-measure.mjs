// 2D polish sweep (2026-12-20) item 2: loading-veil time when switching between non-Sitka and Sitka / Scots pine stands.
// Real headless Chromium over CDP (CCF_ANGLE=gl for the real GPU), real Woodland Builder clicks, one fresh sitkap1-ui server.
//   CCF_ANGLE=gl CHROMIUM=/usr/bin/chromium-browser DOTNET=$(command -v dotnet) \
//     timeout 180s node tests/polish-sweep-20261220/veil-switch-measure.mjs [1280x720] [--assert-preload]
// Sequence: Starting Menu -> custom oak -> idle -> custom Scots pine -> custom Sitka spruce -> custom oak -> custom Scots pine.
// For each switch it records how long the loading veil was in the page, which woodland packs (.bin) were fetched after the
// click, and every animation frame where the stand drew a living species as 'hidden' with no veil over it (a bare-ground
// frame). With --assert-preload it fails unless the Scots pine and Sitka switches show no veil, fetch no pack, and no switch
// has a bare-ground frame. Without it, it only measures (use it on an older build for the before figures).
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { makeScratch, pause, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';

const args = process.argv.slice(2);
const [width, height] = (args.find((a) => /^\d+x\d+$/.test(a)) || '1280x720').split('x').map(Number);
const assertPreload = args.includes('--assert-preload');
const IDLE_MS = 8000; // time on each stand before the next switch (a player reading the stand)
const PROTECTED_PORTS = [33767, 43649, 46593];

const PROBE = `(async () => {
  window.id = (n) => document.getElementById(n);
  window.s = (await import('./multi/store.js')).state;
  window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
  window.input = (name, value) => { const f = id(name); f.value = value; f.dispatchEvent(new Event('input', { bubbles: true })); };
  window.vp = { veils: [], bare: [] };
  const host = id('view25d-host');
  new MutationObserver((records) => {
    for (const r of records) {
      for (const n of r.addedNodes) if (n.classList?.contains('view25d-veil')) vp.veils.push({ on: performance.now(), off: null });
      for (const n of r.removedNodes) if (n.classList?.contains('view25d-veil')) {
        const open = vp.veils.findLast((v) => v.off === null);
        if (open) open.off = performance.now();
      }
    }
  }).observe(host, { childList: true });
  (function tick() {
    const d = diag && diag();
    const veil = document.querySelector('.view25d-veil');
    const hidden = d && d.species ? d.species.filter((x) => x.renderPath === 'hidden').map((x) => x.speciesId) : [];
    if (!veil && hidden.length && d.mounted) vp.bare.push({ t: performance.now(), hidden });
    requestAnimationFrame(tick);
  })();
  return true;
})()`;

const PACKS_SINCE = (t0) => `performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.bin') && e.startTime >= ${t0})
  .map((e) => e.name.split('/').pop())`;

async function dismissIntro(p) {
  await p.wait("document.getElementById('intro-screen').open", 'introduction', 30000);
  for (let i = 0; i < 8 && await p.js("document.getElementById('intro-screen').open"); i++) {
    await p.click("[data-intro-page]:not([hidden]) :is([data-intro-next],[data-intro-begin])");
  }
  await p.wait("!document.getElementById('intro-screen').open", 'introduction closed');
  await p.js(PROBE);
}

const settled = (p, label) => p.wait("s.view && diag() && diag().species && diag().species.length && !document.querySelector('.view25d-veil') && !s.busy",
  label + ' drawn', 90000);

// The same player path as tests/custom-woodland-builder-e2e/e2e.mjs createCustom (Rectangle, 45 x 50 m, 3 racks, one species).
async function createCustom(p, label, speciesIndex) {
  const { js, wait, click } = p;
  const old = await js('s.view ? s.view.sessionId : null');
  if (await js("id('start-menu').hidden")) await click('#menu-open');
  await click('#woodland-open');
  await wait("id('demo1-builder').open && id('demo1-body').checkVisibility()", 'Woodland Builder');
  await click('#demo1-custom');
  await wait("id('woodland-dialog').open && !id('woodland-create').disabled", 'full custom builder');
  if (await js("id('cwb-template').value") !== 'Rectangle') {
    await js("(() => { const t = id('cwb-template'); t.value = 'Rectangle'; t.onchange(); })()");
  }
  await js(`(() => {
    input('cwb-shape-widthM', 45); input('cwb-shape-depthM', 50);
    for (const k of ['sw', 'se', 'ne', 'nw']) input('cwb-corner-' + k, 0);
    input('cwb-lanes', 3); input('cwb-stocking', 800); input('cwb-edge', 0);
    for (const [i, el] of [...document.querySelectorAll('#cwb-mix input')].entries()) input(el.id, i === ${speciesIndex} ? 100 : 0);
    if (id('woodland-economy').checked) id('woodland-economy').click();
  })()`);
  await wait("!id('woodland-create').disabled && document.querySelectorAll('#cwb-preview-map .cwb-lane-outline').length === 3",
    'builder preview for ' + label, 60000);
  const t0 = await js('performance.now()');
  await click('#woodland-create');
  if (await js("!id('woodland-confirm-box').hidden")) await click('#woodland-confirm-discard');
  await wait(`s.view && s.view.sessionId !== ${JSON.stringify(old)} && !id('woodland-dialog').open && id('start-menu').hidden`,
    label + ' created', 90000);
  return t0;
}

// Builder mix order: sitka-spruce, sessile-oak, european-beech, scots-pine, downy-birch, common-alder.
const SWITCHES = [['custom sessile oak', 1], ['custom Scots pine', 3], ['custom Sitka spruce', 0], ['custom sessile oak again', 1],
  ['custom Scots pine again', 3]];

const output = join(process.env.TMPDIR || '/tmp', 'ccf-veil-switch-' + process.pid);
await mkdir(output, { recursive: true });
const scratch = await makeScratch();
const results = { viewport: width + 'x' + height, angle: process.env.CCF_ANGLE || null, idleMs: IDLE_MS, switches: [], failures: [] };
let serverClean = true;
try {
  await withServer(scratch, 'veil', async (url) => {
    const port = Number(new URL(url).port);
    if (PROTECTED_PORTS.includes(port)) throw new Error('server landed on a protected port');
    await withPage(scratch, width, height, 'veil', url + '?unlock=builder', async (p) => {
      await dismissIntro(p);
      await pause(IDLE_MS);
      results.startMenuPacks = await p.js(PACKS_SINCE(0));
      results.gpu = await p.js(`(() => { const gl = document.createElement('canvas').getContext('webgl2');
        const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); return gl ? gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : null; })()`);
      for (const [label, index] of SWITCHES) {
        const veilsBefore = await p.js('vp.veils.length');
        const bareBefore = await p.js('vp.bare.length');
        const t0 = await createCustom(p, label, index);
        await settled(p, label);
        await pause(1500);
        const r = await p.js(`(() => {
          const veils = vp.veils.slice(${veilsBefore});
          return { veils: veils.length, veilMs: Math.round(veils.reduce((sum, v) => sum + ((v.off ?? performance.now()) - v.on), 0)),
            bareFrames: vp.bare.length - ${bareBefore}, bareSpecies: [...new Set(vp.bare.slice(${bareBefore}).flatMap((b) => b.hidden))] };
        })()`);
        r.packs = await p.js(PACKS_SINCE(t0));
        r.label = label;
        results.switches.push(r);
        console.log(`  [${width}x${height}] ${label}: ${JSON.stringify(r)}`);
        await pause(IDLE_MS);
      }
      results.afterIdlePacks = await p.js(PACKS_SINCE(0));
      results.pageProblems = p.problems();
      const d = await p.js('(() => { const d = diag(); return d && d.memory ? d.memory : null; })()');
      results.gpuMemory = d;
    }, output, { webgl: true });
  }, (ok) => { serverClean = ok; });
} finally {
  await rm(scratch, { recursive: true, force: true }).catch(() => {});
  await rm(output, { recursive: true, force: true }).catch(() => {});
}

const fail = (cond, msg) => { if (!cond) results.failures.push(msg); };
fail(serverClean, 'server stopped cleanly');
fail(results.pageProblems.length === 0, 'no console/page errors: ' + JSON.stringify(results.pageProblems));
for (const r of results.switches) fail(r.bareFrames === 0, r.label + ': no bare-ground frame (' + r.bareFrames + ')');
if (assertPreload) {
  for (const r of results.switches.filter((x) => /Scots pine|Sitka/.test(x.label))) {
    fail(r.veils === 0, r.label + ': no loading veil (' + r.veils + ', ' + r.veilMs + ' ms)');
    fail(!r.packs.some((name) => /^(pine|sitka-spruce|sitkaforms)\.bin$/.test(name)), r.label + ': no Sitka / pine pack fetched on the switch');
  }
}
console.log(JSON.stringify(results, null, 2));
console.log(results.failures.length ? 'VEIL-SWITCH FAIL: ' + results.failures.join('; ') : 'VEIL-SWITCH ' + (assertPreload ? 'PASS' : 'MEASURED'));
process.exitCode = results.failures.length ? 1 : 0;
