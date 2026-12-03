// Same-machine 2.5D performance probe for R2 (procedural, base a1f7f796) vs V3 (supplied assets).
// Identical method for both builds: same Chromium binary, flags, viewport, fixtures, camera commands and sampling.
// Fixtures: (1) preset fm-064-pure-sitka-v1 (0.64 ha, five racks, ~1,344 living trees; the historical R2 telemetry stand);
//           (2) the R2 screenshot recipe (seed 20261202, 60 x 48 m, three racks, age 40, 650 stems/ha, 20 % oak / 20 % beech).
// Per fixture: mount time, asset-ready time (V3), fit view + zoomed view: visible trees, LOD distribution (V3), draw calls,
// triangles, GPU geometry/texture counts, GPU-synchronised frame times (benchmarkFrames: render + 1-pixel readPixels),
// raycast latency, then 4 view-switch cycles (resource counts per mount). Reports the real WebGL renderer string.
// Usage: node perf-view25d-assets.mjs --url <multi URL> --label R2|V3 --gpu swiftshader|d3d12 --out <dir> [--viewport 1920x1080]
'use strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';

const args = process.argv.slice(2);
const opt = (n, f = null) => { const i = args.indexOf('--' + n); return i >= 0 && i + 1 < args.length ? args[i + 1] : f; };
const url = opt('url');
const label = opt('label', 'run');
const GPU = opt('gpu', 'swiftshader');
const outDir = opt('out', '.');
const [vpW, vpH] = opt('viewport', '1920x1080').split('x').map(Number);
const CHROME = opt('chrome', process.env.CHROME || '/home/jer/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const FRAMES = Number(opt('frames', '30'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stats = (a) => { const s = a.slice().sort((x, y) => x - y); const q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  return { n: s.length, median: +q(0.5).toFixed(2), p90: +q(0.9).toFixed(2), max: +s[s.length - 1].toFixed(2), min: +s[0].toFixed(2) }; };

async function launch() {
  const net = await import('node:net');
  const port = await new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const profile = join(tmpdir(), 'ccf-v25d-perf-' + process.pid + '-' + Date.now());
  mkdirSync(profile, { recursive: true });
  const common = ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${vpW},${vpH}`, '--no-sandbox'];
  const flags = GPU === 'd3d12'
    ? [...common, '--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu', '--window-position=0,0']
    : [...common, '--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const env = { ...process.env };
  if (GPU === 'd3d12') Object.assign(env, { GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: '/usr/lib/wsl/lib', DISPLAY: env.DISPLAY || ':0' });
  const child = spawn(CHROME, [...flags, '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', env });
  let target = null;
  for (let i = 0; i < 200 && !target; i++) { await sleep(100); try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* retry */ } }
  if (!target) throw new Error('no CDP target');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
  let id = 0; const pending = new Map(); const events = [];
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.j(new Error(m.error.message)) : p.r(m.result); } else if (m.method) events.push(m); });
  const send = (method, params = {}) => new Promise((r, j) => { const k = ++id; pending.set(k, { r, j }); ws.send(JSON.stringify({ id: k, method, params })); });
  return { send, events, child, profile, close: () => { try { ws.close(); } catch { /* ignore */ } } };
}

(async () => {
  const cdp = await launch();
  const evaluate = async (expression) => {
    const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error('page error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
    return res.result.value;
  };
  const waitFor = async (expr, what, ms = 40000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await evaluate('(async () => Boolean(await (' + expr + ')))()').catch(() => false)) return; await sleep(100); } throw new Error('timeout ' + what); };
  const clickEl = async (sel) => {
    await waitFor("!document.documentElement.classList.contains('busy')", 'idle');
    const pt = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: pt.x, y: pt.y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'mouse' });
    await sleep(200);
  };
  const STORE = "(await import(new URL('multi/store.js', location.href).href))";
  const DIAG = "(await import(new URL('multi/map/view25d/adapter.js', location.href).href)).getActiveView25dDiagnostics()";
  const wait2D = () => waitFor("document.getElementById('crowns') && document.querySelectorAll('#crowns use').length > 0 && !document.documentElement.classList.contains('busy')", '2D');
  const result = { label, gpuMode: GPU, viewport: `${vpW}x${vpH}`, chrome: CHROME, fixtures: {} };
  try {
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vpW, height: vpH, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    const fixtures = {
      'pure-sitka-0.64ha': { choice: 'preset', presetId: 'fm-064-pure-sitka-v1' },
      'mixed-recipe-20261202': { choice: 'custom', standingDeadwood: true, recipe: { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3, startAgeYears: 40, stemsPerHa: 650, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 } },
    };
    const only = opt('only', '');
    for (const [name, body] of Object.entries(fixtures)) {
      if (only && !name.includes(only)) continue;
      await cdp.send('Page.navigate', { url });
      await sleep(300);
      await wait2D();
      const made = await evaluate(`(async () => {
        const v = (await (await fetch('api/multi/view', { cache: 'no-store' })).json()).view;
        const r = await fetch('api/multi/woodland/new', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...${JSON.stringify(body)}, economyEnabled: false, fence: { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision }, confirmDiscardUnsaved: true }) });
        return r.status;
      })()`);
      if (made !== 200) throw new Error(name + ' woodland/new ' + made);
      await cdp.send('Page.navigate', { url });
      await sleep(300);
      await wait2D();
      const engine = await evaluate(`(async () => { const st = ${STORE}; return { areaHa: +st.state.view.woodlandSummary.areaHa.toFixed(4), living: st.state.view.woodlandSummary.livingCount, racks: st.allAreas().length }; })()`);
      const t0 = Date.now();
      await clickEl('#view-mode-25d');
      await waitFor("Boolean(document.querySelector('#view25d-host canvas.view25d-canvas'))", 'canvas');
      const mountMs = Date.now() - t0;
      let assetReadyMs = null;
      const hasAssets = await evaluate(`(async () => Boolean(${DIAG}.assets))()`);
      if (hasAssets) { await waitFor(`(async () => { const d = ${DIAG}; return d.assets.ready && d.renderPath === 'asset'; })()`, 'assets'); assetReadyMs = Date.now() - t0; }
      await sleep(400);
      const measure = (zoomSteps) => evaluate(`(async () => {
        const d = ${DIAG};
        d.setCamera({ kind: 'fit' });
        for (let i = 0; i < ${zoomSteps}; i++) d.setCamera({ kind: 'zoom', step: 1 });
        const rect = document.querySelector('#view25d-host canvas.view25d-canvas').getBoundingClientRect();
        d.benchmarkFrames(3);
        const frames = d.benchmarkFrames(${FRAMES});
        const picks = [];
        for (let i = 0; i < 20; i++) { const t = performance.now(); d.hitTestClientPoint(rect.left + rect.width * (0.2 + 0.03 * i), rect.top + rect.height * (0.25 + 0.025 * i)); picks.push(performance.now() - t); }
        const f = ${DIAG};
        return { zoom: f.camera.zoom, frames, picks, renderInfo: f.renderInfo, memory: f.memory, visibleLiving: f.counts.living, assetTrees: f.counts.assetTrees ?? null,
          lod: f.assets && f.assets.lod ? { counts: f.assets.lod.lodCounts, tris: f.assets.lod.trianglesByLod, batches: f.assets.lod.drawnBatches } : null, webglErrors: f.webglErrors };
      })()`);
      const fit = await measure(0);
      const zoomed = await measure(6);
      // Optional diagnostic: zoomed frame cost with every asset tree forced to one LOD (V3 only).
      let lodSweep = null;
      if (hasAssets && opt('lod-sweep', '0') === '1') {
        lodSweep = await evaluate(`(async () => {
          const d = ${DIAG};
          const out = {};
          for (const lod of [0, 1, 2]) { d.forceAssetLod(lod); d.benchmarkFrames(3); const f = d.benchmarkFrames(${FRAMES}).sort((a, b) => a - b);
            out['lod' + lod] = { median: +f[Math.floor(f.length / 2)].toFixed(2), tris: ${DIAG}.renderInfo.triangles }; }
          d.forceAssetLod(null);
          return out;
        })()`);
        console.log(`LODSWEEP ${label} ${GPU} ${name}: ${JSON.stringify(lodSweep)}`);
      }
      const env = await evaluate(`(async () => {
        const c = document.querySelector('#view25d-host canvas.view25d-canvas'); const gl = c.getContext('webgl2'); const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const res = performance.getEntriesByType('resource').filter((e) => /view25d\\/(geometry|adapter)\\.js|three\\.(core|module)\\.min\\.js|OrbitControls\\.js/.test(e.name))
          .map((e) => ({ name: e.name.replace(/^.*\\/multi\\//, 'multi/'), transferSize: e.transferSize, decodedBodySize: e.decodedBodySize, durationMs: +e.duration.toFixed(1) }));
        const d = ${DIAG};
        return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), glError: gl.getError(), resources: res,
          assets: d.assets ? { decodeMs: d.assets.decodeMs, binaryBytes: d.assets.binaryBytes, textureReadyMs: d.assets.textureReadyMs, readyAfterMountMs: d.assets.readyAfterMountMs, uniqueGeometries: d.assets.uniqueGeometries } : null };
      })()`);
      const cycles = [];
      for (let i = 0; i < 4; i++) {
        await clickEl('#view-mode-2d');
        await wait2D();
        await clickEl('#view-mode-25d');
        await waitFor("Boolean(document.querySelector('#view25d-host canvas.view25d-canvas'))", 'canvas');
        if (hasAssets) await waitFor(`(async () => { const d = ${DIAG}; return d.assets.ready && d.renderPath === 'asset'; })()`, 'assets');
        await sleep(300);
        cycles.push(await evaluate(`(async () => { const d = ${DIAG}; return { g: d.memory.geometries, t: d.memory.textures, canvases: document.querySelectorAll('canvas.view25d-canvas').length }; })()`));
      }
      const pack = (m) => ({ zoom: m.zoom, visibleLiving: m.visibleLiving, assetTrees: m.assetTrees, lod: m.lod, calls: m.renderInfo.calls, triangles: m.renderInfo.triangles,
        geometries: m.memory.geometries, textures: m.memory.textures, frameMs: stats(m.frames), pickMs: stats(m.picks), webglErrors: m.webglErrors });
      result.fixtures[name] = { engine, mountMs, assetReadyMs, fit: pack(fit), zoomed: pack(zoomed), lodSweep, env, switchCycles: cycles };
      result.renderer = env.renderer;
      console.log(`PERF ${label} ${GPU} ${name}: renderer="${env.renderer}" mount=${mountMs}ms assetsReady=${assetReadyMs}ms | fit: visible=${fit.visibleLiving} lod=${JSON.stringify(fit.lod && fit.lod.counts)} calls=${fit.renderInfo.calls} tris=${fit.renderInfo.triangles} frame median=${stats(fit.frames).median}ms p90=${stats(fit.frames).p90}ms max=${stats(fit.frames).max}ms pick median=${stats(fit.picks).median}ms | zoom ${zoomed.zoom}: lod=${JSON.stringify(zoomed.lod && zoomed.lod.counts)} calls=${zoomed.renderInfo.calls} tris=${zoomed.renderInfo.triangles} frame median=${stats(zoomed.frames).median}ms p90=${stats(zoomed.frames).p90}ms | cycles ${cycles.map((c) => c.g + '/' + c.t).join(',')} glError=${env.glError}`);
    }
    writeFileSync(join(outDir, `perf-${label}-${GPU}-${vpW}x${vpH}.json`), JSON.stringify(result, null, 2) + '\n');
  } catch (err) {
    console.log(`PERF ${label} ${GPU} ERROR ${err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err}`);
    process.exitCode = 1;
  } finally {
    try { await cdp.send('Browser.close'); } catch { /* ignore */ }
    cdp.close();
    await sleep(400);
    try { cdp.child.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(cdp.profile, { recursive: true, force: true }); } catch { /* ignore */ }
    setTimeout(() => process.exit(process.exitCode || 0), 300);
  }
})();
