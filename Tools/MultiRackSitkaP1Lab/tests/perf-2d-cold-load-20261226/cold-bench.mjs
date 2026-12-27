// Cold-load timing for one or more UI builds, run in turn (A B A B ...): a new server and a new browser profile for every run.
// Nothing in the page's own scripts is rewritten. Every moment is read from the browser itself (navigation start, network
// requests, image decodes, WebGL calls, and the .view25d-veil element that covers the stand until it is drawn), so the same
// events are measured in every build:
//   page and scripts   navigation start -> the 2.5D stand starts preparing (veil added; includes the stand data)
//   stand data         first stand/view request sent -> last one answered
//   models, textures   navigation start -> the last image decode asked for before the first draw has finished
//   materials to scene from there -> the first WebGL draw call
//   first draw         first WebGL draw call -> the GPU has finished the frame (veil gets is-ready)
//   total              navigation start -> the veil is gone, i.e. the woodland is shown
// Usage: node cold-bench.mjs --build base=<sitkap1-ui.dll> --build new=<sitkap1-ui.dll> [--runs 3] [--stand 2-rack,5-rack]
//        [--viewport 1920x1080] [--cold-driver] [--out file.json]
// --cold-driver also gives each run an empty Mesa shader cache (the first time this computer ever opens the page).
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { BENCH_STANDS } from '../perf-p1p2-20261226/stands.mjs';
import { withFreshServer } from '../shared/chromium-boot.mjs';
import { evalJs, launchBrowser, sleep, waitFor } from '../perf-p1p2-20261226/browser-kit.mjs';
import { seedStand } from './seed-stand.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
const builds = args.flatMap((a, i) => (a === '--build' ? [args[i + 1]] : [])).map((s) => {
  const at = s.indexOf('=');
  const dll = resolve(s.slice(at + 1));
  // The page's scripts are embedded in this DLL, so its hash says which page was measured.
  return { label: s.slice(0, at), dll, sha256: createHash('sha256').update(readFileSync(dll)).digest('hex') };
});
if (!builds.length) throw new Error('Give at least one --build label=<sitkap1-ui.dll>');
const runs = Number(opt('runs', '3'));
const stands = BENCH_STANDS.filter((s) => opt('stand', '2-rack,5-rack').split(',').includes(s.id));
const [W, H] = opt('viewport', '1920x1080').split('x').map(Number);

function probe() {
  const c = globalThis.__coldLoad = { tasks: [], decodes: [], firstDraw: null, fence: null, prepare: null, ready: null, shown: null };
  const now = () => performance.now();
  new PerformanceObserver((list) => { for (const e of list.getEntries()) c.tasks.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] });
  const decode = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async function (...a) {
    const start = now();
    const image = await decode.apply(this, a);
    c.decodes.push([start, now()]);
    return image;
  };
  const gl = WebGL2RenderingContext.prototype;
  const draws = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].map((name) => [name, gl[name]]);
  for (const [name, real] of draws) gl[name] = function (...a) {
    c.firstDraw = now();
    for (const [n, f] of draws) gl[n] = f;
    return real.apply(this, a);
  };
  const fence = gl.fenceSync;
  gl.fenceSync = function (...a) { c.fence ??= now(); return fence.apply(this, a); };
  new MutationObserver(() => {
    const veil = document.querySelector('.view25d-veil');
    if (veil) c.prepare ??= now();
    if (veil?.classList.contains('is-ready')) c.ready ??= now();
    if (!veil && c.prepare !== null) c.shown ??= now();
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
}

async function once(build, stand) {
  const driverCache = args.includes('--cold-driver') ? mkdtempSync(join(tmpdir(), 'ccf-mesa-')) : null;
  if (driverCache) process.env.MESA_SHADER_CACHE_DIR = driverCache;
  try {
    return await withFreshServer(async ({ baseUrl }) => {
      await seedStand(baseUrl, stand.newWoodlandBody);
      const { send, close } = await launchBrowser(W, H);
      try {
        await send('Page.enable');
        await send('Runtime.enable');
        await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
        await seedTutorialOpeningNone({ send });
        await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${probe})()` });
        const load = loadavg()[0];
        await send('Page.navigate', { url: baseUrl + 'multi' });
        await waitFor(send, 'globalThis.__coldLoad?.shown', 'woodland shown', 60000);
        await sleep(500);
        const r = await evalJs(send, `(() => {
          const c = globalThis.__coldLoad;
          const gl = document.querySelector('#view25d-host canvas').getContext('webgl2');
          const res = performance.getEntriesByType('resource').filter((e) => e.startTime < c.shown);
          const of = (part) => res.filter((e) => e.name.includes(part));
          const data = res.filter((e) => /\\/api\\/multi\\/(stand|view)/.test(e.name));
          return { ...c, gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
            scripts: of('.js').length, scriptKB: of('.js').reduce((t, e) => t + e.decodedBodySize, 0) / 1024,
            packs: of('/packs/').map((e) => e.name.split('/packs/')[1]), packMB: of('/packs/').reduce((t, e) => t + e.decodedBodySize, 0) / 1048576,
            data: [Math.min(...data.map((e) => e.startTime)), Math.max(...data.map((e) => e.responseEnd))] };
        })()`);
        if (!/UHD Graphics 630/.test(r.gpu)) throw new Error('Not the real GPU: ' + r.gpu);
        const assets = Math.max(...r.decodes.filter(([start]) => start < r.firstDraw).map(([, end]) => Math.min(end, r.firstDraw)));
        const before = r.tasks.filter(([start]) => start < r.shown);
        const longest = before.reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0]);
        return {
          pageAndScripts: r.prepare, standData: r.data[1] - r.data[0], modelsAndTextures: assets, materialsToScene: r.firstDraw - assets,
          firstDraw: r.ready - r.firstDraw, total: r.shown, longestFreeze: longest[1], longestFreezeAt: longest[0],
          frozen: before.reduce((t, [, ms]) => t + ms, 0), scripts: r.scripts, scriptKB: r.scriptKB, packs: r.packs.length, packMB: r.packMB, load,
        };
      } finally {
        await close();
      }
    }, { label: 'cold', dll: build.dll });
  } finally {
    if (driverCache) { delete process.env.MESA_SHADER_CACHE_DIR; rmSync(driverCache, { recursive: true, force: true }); }
  }
}

const samples = Object.fromEntries(stands.map((s) => [s.id, Object.fromEntries(builds.map((b) => [b.label, []]))]));
for (const b of builds) console.log(`${b.label}: sha256 ${b.sha256.slice(0, 16)}`);
for (let run = 0; run < runs; run++) for (const stand of stands) for (const b of run % 2 ? [...builds].reverse() : builds) {
  const r = await once(b, stand);
  samples[stand.id][b.label].push(r);
  console.log(`${stand.id} ${b.label} #${run + 1}: total ${r.total.toFixed(0)} freeze ${r.longestFreeze.toFixed(0)}@${r.longestFreezeAt.toFixed(0)} load ${r.load.toFixed(2)}`);
}
const median = (v) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const keys = ['pageAndScripts', 'standData', 'modelsAndTextures', 'materialsToScene', 'firstDraw', 'total', 'longestFreeze', 'frozen', 'scripts', 'scriptKB', 'packs', 'packMB'];
for (const stand of stands) {
  console.log(`\n${stand.id}, median (worst)`);
  for (const key of keys) console.log('  ' + key.padEnd(18) + builds.map((b) => {
    const v = samples[stand.id][b.label].map((r) => r[key]);
    return `${b.label} ${median(v).toFixed(0)} (${Math.max(...v).toFixed(0)})`.padEnd(24);
  }).join(''));
}
if (opt('out')) writeFileSync(opt('out'), JSON.stringify({ viewport: `${W}x${H}`, coldDriver: args.includes('--cold-driver'), builds: builds.map(({ label, sha256 }) => ({ label, sha256 })), samples }, null, 1));
