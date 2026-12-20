// 2D polish sweep (2026-12-20) item 4: wall-clock pause of Money On, Money Off and Re-read on a mixed multi-rack stand,
// split into server time (the page's api/ requests) and page time (main-thread work, long tasks, drawing).
// Real headless Chromium over CDP on the real GPU (CCF_ANGLE=gl), one fresh sitkap1-ui server with --multi-experiment=ma-1-mixed.
//   CCF_ANGLE=gl CHROMIUM=/usr/bin/chromium-browser DOTNET=$(command -v dotnet) \
//     timeout 180s node tests/polish-sweep-20261220/gpu-money-reread-measure.mjs [1920x1080] [--reps=5] [--json=out.json]
//       [--stand=ma-1-mixed | --stand=custom-5rack]
// ma-1-mixed (default) is the built-in two-rack mixed stand. custom-5rack is the custom-builder E2E's CWB-01 woodland
// (80 x 70 m, 5 racks, 1500 stems/ha, Sitka 50 / oak 20 / beech 10 / Scots pine 10 / birch 5 / alder 5), which takes the
// page's three-or-more-rack read path (refreshMultiStandFrame).
// Each step starts at the in-page click on the control the player uses (#economy-toggle-confirm in the Money dialog, or
// #reread) and ends when the page is idle again (no busy flag), the expected state is shown (Money mode / fresh session),
// the stand view has drawn after the click, and two further animation frames have run (the new frame is on screen).
// Server time = union of the api/ request intervals (Resource Timing requestStart..responseEnd) inside the step.
// Page time = wall clock - server time. Main-thread busy time comes from CDP Performance.getMetrics (TaskDuration delta),
// and long tasks (>= 50 ms) from a PerformanceObserver.
import { writeFileSync } from 'node:fs';
import { withFreshServer } from '../shared/chromium-boot.mjs';
import { launchChrome, evaluate, fetchJson, newWoodland, waitFor, waitWoodlandReady, wait25DReady, sleep, median } from '../view25d-management-graphics/mg-cdp.mjs';

const args = process.argv.slice(2);
const [width, height] = (args.find((a) => /^\d+x\d+$/.test(a)) || '1920x1080').split('x').map(Number);
const reps = Number((args.find((a) => a.startsWith('--reps=')) || '--reps=5').slice(7));
const jsonOut = (args.find((a) => a.startsWith('--json=')) || '').slice(7) || null;
const standChoice = (args.find((a) => a.startsWith('--stand=')) || '--stand=ma-1-mixed').slice(8);
if (!['ma-1-mixed', 'custom-5rack'].includes(standChoice)) throw new Error('unknown --stand: ' + standChoice);
const chrome = process.env.CHROMIUM || process.env.CHROME || '/usr/bin/chromium-browser';
const PROTECTED_PORTS = [33767, 43649, 46593];
const PAUSE_THRESHOLD_MS = 300;

const PROBE = `(async () => {
  window.pm = { long: [] };
  window.pm.s = (await import(new URL('multi/store.js', location.href).href)).state;
  window.pm.diag = (await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics;
  new PerformanceObserver((list) => { for (const e of list.getEntries()) pm.long.push([e.startTime, e.duration]); })
    .observe({ type: 'longtask', buffered: true });
  performance.setResourceTimingBufferSize(5000);
  pm.frames = (n) => new Promise((done) => { const step = () => (--n <= 0 ? done(performance.now()) : requestAnimationFrame(step)); requestAnimationFrame(step); });
  // Clicks the control, then resolves with timings once ready() holds, the stand has drawn after the click and two frames ran.
  pm.step = async (selector, ready) => {
    const renders = pm.diag() ? pm.diag().renderCount : 0;
    const t0 = performance.now();
    document.querySelector(selector).click();
    let tReady = null;
    while (performance.now() - t0 < 30000) {
      const d = pm.diag();
      if (!document.documentElement.classList.contains('busy') && !pm.s.busy && ready() && d && d.renderCount > renders &&
          !document.querySelector('.view25d-veil')) { tReady = performance.now(); break; }
      await new Promise((r) => setTimeout(r, 4));
    }
    if (tReady === null) throw new Error('step did not settle: ' + selector);
    const tEnd = await pm.frames(2);
    const api = performance.getEntriesByType('resource')
      .filter((e) => e.name.includes('/api/') && e.startTime >= t0 - 1 && e.startTime <= tEnd)
      .map((e) => ({ path: new URL(e.name).pathname.replace(/^.*\\/api\\//, ''), start: e.startTime - t0,
        server: (e.responseStart || e.startTime) - (e.requestStart || e.startTime), end: e.responseEnd - t0, bytes: e.encodedBodySize }));
    const spans = api.map((r) => [Math.max(0, r.start), r.end]).sort((a, b) => a[0] - b[0]);
    let union = 0, cur = null;
    for (const [a, b] of spans) {
      if (!cur || a > cur[1]) { if (cur) union += cur[1] - cur[0]; cur = [a, b]; } else cur[1] = Math.max(cur[1], b);
    }
    if (cur) union += cur[1] - cur[0];
    const long = pm.long.filter(([s]) => s >= t0 && s <= tEnd).map(([s, d]) => [Math.round(s - t0), Math.round(d)]);
    return { wallMs: tEnd - t0, readyMs: tReady - t0, networkMs: union, api, long, renders: pm.diag().renderCount - renders };
  };
  return true;
})()`;

const r1 = (x) => Math.round(x * 10) / 10;
const stats = (xs) => ({ min: r1(Math.min(...xs)), median: r1(median(xs)), max: r1(Math.max(...xs)) });

async function metrics(cdp) {
  const { metrics: list } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(list.map((m) => [m.name, m.value]));
}

async function step(cdp, label, selector, readyExpr, before) {
  if (before) await before();
  const m0 = await metrics(cdp);
  const r = await evaluate(cdp, `pm.step(${JSON.stringify(selector)}, () => (${readyExpr}))`, { timeoutMs: 40000 });
  const m1 = await metrics(cdp);
  r.label = label;
  r.mainThreadMs = (m1.TaskDuration - m0.TaskDuration) * 1000;
  r.scriptMs = (m1.ScriptDuration - m0.ScriptDuration) * 1000;
  r.layoutStyleMs = ((m1.LayoutDuration - m0.LayoutDuration) + (m1.RecalcStyleDuration - m0.RecalcStyleDuration)) * 1000;
  r.pageMs = r.wallMs - r.networkMs;
  return r;
}

const results = { viewport: width + 'x' + height, angle: process.env.CCF_ANGLE || null, reps, standChoice, steps: [] };
await withFreshServer(async ({ url }) => {
  if (PROTECTED_PORTS.includes(Number(new URL(url).port))) throw new Error('server landed on a protected port');
  const browser = await launchChrome(chrome, process.env.CCF_ANGLE || 'gl', width, height);
  try {
    const { cdp } = browser;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Performance.enable', { timeDomain: 'threadTicks' }).catch(() => cdp.send('Performance.enable'));
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url });
    await sleep(400);
    await waitWoodlandReady(cdp, 'ma-1-mixed');
    await wait25DReady(cdp, 'ma-1-mixed');
    if (standChoice === 'custom-5rack') {
      const options = (await fetchJson(cdp, 'api/multi/woodland/options')).payload;
      const mix = { 'sitka-spruce': 50, 'sessile-oak': 20, 'european-beech': 10, 'scots-pine': 10, 'downy-birch': 5, 'common-alder': 5 };
      const builder = { ...options.builder.defaultRecipe, template: 'Rectangle', clearRacks: true, widthM: 80, depthM: 70,
        southWest: 0, southEast: 0, northEast: 0, northWest: 0, laneCount: 5, paintOverrides: [],
        speciesMix: options.builder.species.map((sp) => ({ speciesId: sp.value, percent: mix[sp.value] ?? 0 })),
        stockingStemsPerHectare: 1500, edgeSeedTreeCount: 0 };
      await newWoodland(cdp, url, { choice: 'custom', builder });
      await wait25DReady(cdp, 'custom 5-rack');
      await sleep(5000); // let the idle-time pack preload finish before timing
    }
    await evaluate(cdp, PROBE);
    results.gpu = await evaluate(cdp, `(() => { const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); return gl ? gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : null; })()`);
    results.stand = await evaluate(cdp, `({ racks: pm.s.view.areas.length, living: pm.s.view.areas.reduce((n, a) => n + a.trees.filter((t) => t.isLiving).length, 0),
      experiment: pm.s.view.experiment && pm.s.view.experiment.experimentId, money: pm.s.economyEnabled })`);
    // The Money button opens its confirmation dialog; the measured click is the dialog's confirm button.
    const openMoneyDialog = async () => {
      await evaluate(cdp, "document.getElementById('economy-toggle').click(), true");
      await waitFor(cdp, "document.getElementById('economy-toggle-dialog').open", 'Money dialog open', 10000);
    };
    // Warm-up cycle (first-use shader / code paths), not reported.
    for (let i = 0; i <= reps; i++) {
      const on = await step(cdp, 'Money on', '#economy-toggle-confirm', 'pm.s.economyEnabled === true', openMoneyDialog);
      await sleep(400);
      const off = await step(cdp, 'Money off', '#economy-toggle-confirm', 'pm.s.economyEnabled === false', openMoneyDialog);
      await sleep(400);
      const reread = await step(cdp, 'Re-read', '#reread', 'true');
      await sleep(400);
      if (i === 0) continue;
      results.steps.push(on, off, reread);
      for (const r of [on, off, reread]) {
        console.log(`  rep ${i} ${r.label.padEnd(9)} wall ${r1(r.wallMs)} ms | server ${r1(r.networkMs)} | page ${r1(r.pageMs)} | main-thread ${r1(r.mainThreadMs)} ` +
          `(script ${r1(r.scriptMs)}, layout+style ${r1(r.layoutStyleMs)}) | long tasks ${JSON.stringify(r.long)} | api ${r.api.map((a) => a.path + ' ' + r1(a.end - a.start)).join(', ')}`);
      }
    }
    results.pageProblems = await evaluate(cdp, "document.getElementById('alert') && !document.getElementById('alert').hidden ? document.getElementById('alert').textContent.slice(0, 200) : ''");
  } finally {
    await browser.close();
  }
}, { extraArgs: ['--multi-experiment=ma-1-mixed'], label: 'gpu-money' });

results.summary = {};
for (const label of ['Money on', 'Money off', 'Re-read']) {
  const rows = results.steps.filter((r) => r.label === label);
  results.summary[label] = {
    wallMs: stats(rows.map((r) => r.wallMs)), serverMs: stats(rows.map((r) => r.networkMs)), pageMs: stats(rows.map((r) => r.pageMs)),
    mainThreadMs: stats(rows.map((r) => r.mainThreadMs)), longestTaskMs: stats(rows.map((r) => Math.max(0, ...r.long.map(([, d]) => d)))),
    apiCalls: [...new Set(rows.flatMap((r) => r.api.map((a) => a.path)))],
  };
}
results.pauseReproduces = Object.values(results.summary).some((s) => s.wallMs.median >= PAUSE_THRESHOLD_MS);
console.log(JSON.stringify({ gpu: results.gpu, stand: results.stand, summary: results.summary, pauseReproduces: results.pauseReproduces,
  alert: results.pageProblems }, null, 2));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 2) + '\n');
console.log('GPU-MONEY-REREAD MEASURED (' + reps + ' reps, threshold ' + PAUSE_THRESHOLD_MS + ' ms: ' + (results.pauseReproduces ? 'pause reproduces' : 'no pause >= threshold') + ')');
