// CCF Multi-2D — Angled 2.5D management graphics MG-13: dense-stand performance of one build (run once for the baseline
// build and once for the candidate, same fixture, same management state, same camera and viewport).
// Fixture: forest-maker 120 x 120 m, 2 racks (both visible at 1920x1080), age 40, 1,000 stems/ha, 20 % oak / 20 % beech,
// seed 20261202. Management state applied through the documented API on both builds: 12 Crop Trees, 24 Pending Fells,
// one selected Crop Tree. Measures the drawn tree count, draw calls, triangles, GPU geometries/textures, instanced-mesh
// count and instances, DOM node counts, and per-frame GPU-synced render times (benchmarkFrames, 1-pixel readback).
// Usage: node perf-mg.mjs --url <flat /multi URL> --label <baseline|candidate> --out <dir> [--chrome <path>] [--frames 24]
'use strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedTutorialOpeningNone } from '../shared/tutorial-opening.mjs';
import { DIAG, STORE, apiCommand, clickEl, evaluate, launchChrome, newWoodland, reread, sleep, wait25DReady, waitFor } from './mg-cdp.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => { const i = args.indexOf('--' + name); return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback; };
const url = opt('url');
const label = opt('label', 'build');
const outDir = opt('out', '.');
const frames = Number(opt('frames', '24'));
const CHROME = opt('chrome', process.env.CHROME || (process.env.HOME + '/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome'));
const W = 1920, H = 1080;
if (!url) { console.error('Usage: node perf-mg.mjs --url <flatUrl> --label <name> --out <dir>'); process.exit(2); }

const recipe = { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, widthM: 120, lengthM: 120, laneCount: 2,
  startAgeYears: 40, stemsPerHa: 1000, seed: 20261202, speciesMix: 'CustomSplit', oakPercent: 20, beechPercent: 20 };

async function snapshot(cdp, tag) {
  return evaluate(cdp, `(async () => {
    const d = ${DIAG};
    d.setCamera({ kind: 'fit' });
    d.setCamera({ kind: 'set', zoom: 1.0 });
    const warm = d.benchmarkFrames(4);
    const t = d.benchmarkFrames(${frames});
    const inst = d.meshes.filter((m) => typeof m.count === 'number');
    const s = t.slice().sort((a, b) => a - b);
    return { tag: ${JSON.stringify(tag)}, trees: d.counts.living, assetTrees: d.counts.assetTrees, stumps: d.counts.stumps, renderInfo: d.renderInfo, memory: d.memory,
      // Asset tree tier (every living stand tree draws its single LOD0 model since 2026-12-11; no LOD counts any more).
      camera: d.camera, lod: d.assets && d.assets.treeLayer ? { treeLod: d.assets.treeLayer.treeLod, drawnTrees: d.assets.treeLayer.drawnTrees,
        triangles: d.assets.treeLayer.triangles, tierLods: [...new Set(d.assets.treeLayer.tiers.map((x) => x.lod))] } : null,
      meshes: d.meshes.length, instancedInstances: inst.reduce((a, m) => a + m.count, 0),
      managementMeshes: d.meshes.filter((m) => /^mg-|crop-halo|marker-/.test(m.name)).map((m) => m.name + ':' + (m.count === undefined ? 1 : m.count)),
      dom: { all: document.querySelectorAll('*').length, host: document.getElementById('view25d-host').querySelectorAll('*').length },
      overlay: d.overlay ? { total: d.overlay.total, placed: d.overlay.placed, occluded: d.overlay.occluded, suppressed: d.overlay.suppressed, placeMs: d.overlay.placeMs } : null,
      lastRenderMs: d.lastRenderMs,
      frameMs: { n: t.length, median: s[Math.floor(s.length / 2)], p90: s[Math.floor(s.length * 0.9)], p99: s[Math.min(s.length - 1, Math.floor(s.length * 0.99))], min: s[0], max: s[s.length - 1], warmMedian: warm.slice().sort((a, b) => a - b)[2] } };
  })()`);
}

(async () => {
  const b = await launchChrome(CHROME, 'swiftshader', W, H);
  const out = { label, viewport: `${W}x${H}`, recipe, frames };
  let code = 0;
  try {
    const { cdp } = b;
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await seedTutorialOpeningNone(cdp);
    await cdp.send('Page.navigate', { url });
    await sleep(800);
    await waitFor(cdp, "document.readyState === 'complete'", 'first load');
    await newWoodland(cdp, url, { choice: 'custom', recipe, standingDeadwood: true });
    // Same management state on both builds: 12 Crop Trees spread through rack 1, then 24 Pending Fells among the others.
    const plan = await evaluate(cdp, `(async () => { const st = ${STORE}; const a = st.state.view.areas[0]; const liv = a.trees.filter((t) => t.isLiving).sort((p, q) => (p.zm - q.zm) || (p.xm - q.xm));
      const step = Math.floor(liv.length / 13); const crop = []; for (let i = 1; i <= 12; i++) crop.push(liv[i * step].treeId);
      const cs = new Set(crop); const fell = liv.filter((t) => !cs.has(t.treeId)).filter((_, i) => i % 9 === 4).slice(0, 24).map((t) => t.treeId);
      return { areaId: a.areaId, crop, fell }; })()`);
    const res = { crop: 0, fell: 0, refused: [] };
    for (const id of plan.crop) { const r = await apiCommand(cdp, 'api/multi/crop/mark', { areaId: plan.areaId, treeId: id }); if (r.ok) res.crop += 1; else res.refused.push('crop ' + id + ' ' + r.status); }
    for (const id of plan.fell) { const r = await apiCommand(cdp, 'api/multi/pending/add', { areaId: plan.areaId, treeId: id, reason: 'Owner-selected felling' }); if (r.ok) res.fell += 1; else res.refused.push('fell ' + id + ' ' + r.status); }
    await reread(cdp);
    out.management = { ...plan, applied: res };
    await clickEl(cdp, '#inspector-toggle').catch(() => {});
    await sleep(400);
    await wait25DReady(cdp, 'perf 2.5D');
    await sleep(1500);
    out.gpu = await evaluate(cdp, "(() => { const c = document.querySelector('#view25d-host canvas.view25d-canvas'); const gl = c.getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })()");
    out.userAgent = await evaluate(cdp, 'navigator.userAgent');
    out.unselected = await snapshot(cdp, 'no selection');
    // Select one Crop Tree through the page's own exact-label search (brackets, 10 m ring and competitor links on the candidate).
    const lbl = await evaluate(cdp, `(async () => (${STORE}).treeLabel(${JSON.stringify(plan.crop[5])}))()`);
    await evaluate(cdp, `(() => { const el = document.getElementById('quick-id'); el.value = ${JSON.stringify(lbl)}; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
    await waitFor(cdp, `(async () => (${STORE}).selectedId() === ${JSON.stringify(plan.crop[5])})()`, 'select crop');
    await sleep(1500);
    await clickEl(cdp, '#inspector-toggle').catch(() => {});
    await sleep(600);
    out.selected = await snapshot(cdp, 'Crop Tree selected');
    const hasToggle = await evaluate(cdp, "(() => { const b = document.getElementById('view25d-crown-opacity'); return Boolean(b && b.getBoundingClientRect().width > 0); })()");
    if (hasToggle) {
      await clickEl(cdp, '#view25d-crown-opacity');
      await sleep(400);
      out.selectedReducedCrowns = await snapshot(cdp, 'Crop Tree selected, crowns reduced');
      await clickEl(cdp, '#view25d-crown-opacity');
    }
    const f = (s) => `trees=${s.trees} calls=${s.renderInfo.calls} tris=${s.renderInfo.triangles} geo/tex=${s.memory.geometries}/${s.memory.textures} meshes=${s.meshes} instances=${s.instancedInstances} dom=${s.dom.all}/${s.dom.host} frame median=${s.frameMs.median.toFixed(2)} p90=${s.frameMs.p90.toFixed(2)} p99=${s.frameMs.p99.toFixed(2)} ms`;
    console.log(`PERF ${label} GPU ${out.gpu}`);
    console.log(`PERF ${label} management applied: crop ${res.crop}/12, pending fell ${res.fell}/24${res.refused.length ? ' refused ' + JSON.stringify(res.refused.slice(0, 3)) : ''}`);
    for (const k of ['unselected', 'selected', 'selectedReducedCrowns']) if (out[k]) console.log(`PERF ${label} [${out[k].tag}] ${f(out[k])}`);
    if (out.unselected.trees < 1300) { console.log(`FAIL PERF ${label}: only ${out.unselected.trees} trees drawn (< 1,300)`); code = 1; }
    else console.log(`PASS PERF ${label}: ${out.unselected.trees} trees drawn in the 2.5D scene (>= 1,300)`);
  } catch (err) {
    console.log(`FAIL PERF ${label} error: ${err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err}`);
    code = 1;
  } finally {
    await b.close();
  }
  writeFileSync(join(outDir, `perf-mg-${label}.json`), JSON.stringify(out, null, 2) + '\n');
  process.stdout.write(`PERF-DRIVER ${label}: ${code === 0 ? 'PASS' : 'FAIL'}\n`, () => process.exit(code));
  setTimeout(() => process.exit(code), 5000).unref();
})();
