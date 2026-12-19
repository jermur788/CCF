#!/usr/bin/env node
// Sitka display forms: real-browser telemetry and checks on the Scenario 1 replica (fresh isolated server per viewport).
// Per viewport (1920x1080 and 1280x720), headless Chromium with WebGL2 on ANGLE (CCF_ANGLE, default gl):
//   - exact packed bytes fetched (every packs/*.bin response body), WebGL draw calls and triangles of one frame, renderer.info
//     geometries / textures / programs, and the median of 31 GPU-synchronised frames at the opening camera;
//   - five forced stand rebuilds, a Crop Tree designation, a Habitat Tree designation (both through the page's own commands
//     and the engine), an unmark / re-mark cycle and a year advance: the GPU resource counts must return to the same values
//     after repeated rebuilds of the same stand, and teardown must release every geometry and texture;
//   - (after only) all eight forms draw in a spaced probe stand, and a click at 1.3 m on the trunk and one on the crown of
//     each form resolve to that tree through the page's own hit test;
//   - zero console errors, page errors, CSP violations and HTTP >= 400 responses.
// The same script runs against the base checkout ("before": living Sitka draws Pass 7; the form checks are skipped).
// Usage: PLAYWRIGHT=<playwright index.mjs> CHROME=/usr/bin/chromium NODE_OPTIONS=--no-warnings \
//   node tests/view25d-sitka-variations/drive-sitka-forms-browser.mjs <out dir> [--label before|after] [--screenshots <dir>]
// Writes <out dir>/telemetry-<label>.json and prints one PASS / FAIL line per check.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultAngleBackend, withFreshServer } from '../shared/chromium-boot.mjs';
import { prepare } from '../startup-perf/stand.mjs';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));
const outDir = process.argv[2];
if (!outDir) throw new Error('usage: drive-sitka-forms-browser.mjs <out dir> [--label before|after] [--screenshots <dir>]');
const arg = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const label = arg('--label', 'after');
const shotDir = arg('--screenshots', null);
mkdirSync(outDir, { recursive: true });
if (shotDir) mkdirSync(shotDir, { recursive: true });

let failures = 0;
function check(cond, msg) {
  if (cond) console.log('PASS ' + msg);
  else {
    failures += 1;
    console.log('FAIL ' + msg);
  }
}
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// Expose the mounted renderer API, the WebGLRenderer and the last frame to the page (test hook; the served file is unchanged).
async function hookAdapter(page) {
  await page.route('**/map/view25d/adapter.js', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('activeInstance = api;', `activeInstance = api;
      window.__sf = { api, renderer: () => renderer, frame: () => lastFrame };`);
    await route.fulfill({ response, body });
  });
}

function initScript() {
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const gl = context.apply(this, args);
    if (args[0] === 'webgl2' && gl && !window.__gpu) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      window.__gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    }
    return gl;
  };
}

// Resource counts and one frame's draw statistics (the frame is drawn synchronously first).
const snapshot = (page) => page.evaluate(() => {
  const api = window.__sf.api;
  const d = api.getDiagnostics();
  d.benchmarkFrames(1);
  const info = window.__sf.renderer().info;
  const sitka = d.sitka || {};
  return {
    calls: info.render.calls, triangles: info.render.triangles,
    geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs.length,
    sitkaDraws: sitka.draws || null, displayForms: sitka.displayForms ? { ...sitka.displayForms } : null,
    sitkaBatches: d.assets && d.assets.treeLayer && d.assets.treeLayer.bySpecies['sitka-spruce'] ? d.assets.treeLayer.bySpecies['sitka-spruce'].drawnBatches : null,
    renders: d.renderCount,
  };
});
const settle = async (page) => {
  await page.locator('.view25d-veil').waitFor({ state: 'detached', timeout: 60000 });
  await page.waitForTimeout(250);
};
const rebuild = (page, tag) => page.evaluate((t) => {
  const f = window.__sf.frame();
  window.__sf.api.render({ ...f, sceneRevision: String(f.sceneRevision) + ':' + t });
}, tag);
const command = (page, name, ...args) => page.evaluate(async ([n, a]) => {
  const C = await import(new URL('multi/commands.js', location.href).href);
  await C[n](...a);
}, [name, args]);

async function runViewport(width, height) {
  const result = { viewport: `${width}x${height}`, label };
  await withFreshServer(async ({ baseUrl, url }) => {
    await prepare(baseUrl, false);
    const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: chromiumLaunchArgs(width, height) });
    try {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      page.setDefaultTimeout(60000);
      const errors = [];
      const bad = [];
      const packs = {};
      page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push('console ' + m.text()); });
      page.on('requestfailed', (r) => bad.push('failed ' + r.url().replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/') + ' ' + (r.failure() || {}).errorText));
      page.on('response', async (r) => {
        if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().replace(/\/s\/[0-9a-f]{64}\//, '/s/<cap>/'));
        const m = /\/packs\/([a-z0-9-]+)\.bin$/.exec(new URL(r.url()).pathname);
        // Exact transferred body size: Content-Length (the server sends it for static packs), else the request's measured body size.
        if (m && r.ok()) {
          const length = Number(r.headers()['content-length']);
          packs[m[1]] = Number.isFinite(length) && length > 0 ? length : await r.request().sizes().then((x) => x.responseBodySize, () => -1);
        }
      });
      await page.addInitScript(initScript);
      await hookAdapter(page);
      const t0 = Date.now();
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.getElementById('intro-screen').close());
      await page.waitForFunction(() => window.__sf && window.__sf.frame());
      await settle(page);
      await page.waitForFunction(() => {
        const d = window.__sf.api.getDiagnostics();
        return d.sitka && (d.sitka.draws === 'sitka-forms' || d.sitka.draws === 'pass7');
      });
      result.readyMs = Date.now() - t0;
      result.gpu = await page.evaluate(() => window.__gpu);
      result.angle = defaultAngleBackend();
      const s0 = await snapshot(page);
      result.packs = { ...packs };
      result.packedBytes = Object.values(packs).reduce((a, b) => a + b, 0);
      result.opening = s0;
      result.frameMs = await page.evaluate(() => window.__sf.api.getDiagnostics().benchmarkFrames(31));
      result.frameMedianMs = Number(median(result.frameMs).toFixed(2));
      if (shotDir) await page.screenshot({ path: join(shotDir, `${label}-scenario1-overview-${width}x${height}.png`) });

      // Five forced rebuilds of the same stand.
      const rebuilds = [];
      for (let i = 0; i < 5; i++) {
        await rebuild(page, 'r' + i);
        rebuilds.push(await snapshot(page));
      }
      result.rebuilds = rebuilds;
      const same = (a, b) => a.geometries === b.geometries && a.textures === b.textures && a.programs === b.programs && a.calls === b.calls;
      check(rebuilds.every((s) => same(s, s0)),
        `${label} ${width}x${height}: 5 rebuilds keep geometries ${s0.geometries}, textures ${s0.textures}, programs ${s0.programs}, draw calls ${s0.calls}`);

      // Designations through the page's own commands (engine round trip), an unmark / re-mark cycle and a year advance.
      const areaId = 'MA-A';
      const cropId = 'MA-A-0001'; // hash form CropReleased
      const habitatId = 'MA-A-0003'; // hash form Wolf
      const formOf = (id) => page.evaluate((t) => {
        const tier = window.__sf.api.getDiagnostics().assetTierOf(t);
        return tier ? tier.growthForm || tier.variant : null;
      }, id);
      const before = { crop: await formOf(cropId), habitat: await formOf(habitatId) };
      await command(page, 'sendCropMark', areaId, cropId, true, false);
      await page.waitForFunction((t) => (window.__sf.frame().visibleAreas || []).some((a) => (a.items || []).some((i) => i.treeId === t && i.isCrop)), cropId);
      await settle(page);
      await command(page, 'sendHabitatMark', areaId, habitatId, true, false);
      await page.waitForFunction((t) => (window.__sf.frame().visibleAreas || []).some((a) => (a.items || []).some((i) => i.treeId === t && i.isHabitat)), habitatId);
      await settle(page);
      const designated = { crop: await formOf(cropId), habitat: await formOf(habitatId) };
      const sDesignated = await snapshot(page);
      await command(page, 'sendCropMark', areaId, cropId, false, false);
      await page.waitForFunction((t) => !(window.__sf.frame().visibleAreas || []).some((a) => (a.items || []).some((i) => i.treeId === t && i.isCrop)), cropId);
      await settle(page);
      const unmarked = await formOf(cropId);
      await command(page, 'sendCropMark', areaId, cropId, true, false);
      await page.waitForFunction((t) => (window.__sf.frame().visibleAreas || []).some((a) => (a.items || []).some((i) => i.treeId === t && i.isCrop)), cropId);
      await settle(page);
      const sRemarked = await snapshot(page);
      result.designation = { before, designated, unmarked, sDesignated, sRemarked };
      if (label === 'after') {
        check(before.crop === 'CropReleased' && before.habitat === 'Wolf' && designated.crop === 'CropInterior' && designated.habitat === 'Habitat' &&
          unmarked === 'CropReleased', `${label} ${width}x${height}: Crop mark ${cropId} CropReleased -> CropInterior (unmark -> CropReleased), Habitat mark ${habitatId} Wolf -> Habitat`);
      }
      check(same(sRemarked, sDesignated), `${label} ${width}x${height}: unmark / re-mark returns to the same GPU resources (geometries ${sRemarked.geometries}, textures ${sRemarked.textures}, programs ${sRemarked.programs})`);

      const yearBefore = await page.evaluate(() => window.__sf.frame().ecologicalYear);
      await command(page, 'sendAdvance', false);
      await page.waitForFunction((y) => window.__sf.frame().ecologicalYear !== y, yearBefore, { timeout: 120000 });
      await settle(page);
      const yearAfter = await page.evaluate(() => window.__sf.frame().ecologicalYear);
      const sYear = await snapshot(page);
      const yearRebuilds = [];
      for (let i = 0; i < 5; i++) {
        await rebuild(page, 'y' + i);
        yearRebuilds.push(await snapshot(page));
      }
      result.year = { before: yearBefore, after: yearAfter, formsAfter: { crop: await formOf(cropId), habitat: await formOf(habitatId) }, sYear, yearRebuilds };
      check(yearAfter !== yearBefore && yearRebuilds.every((s) => same(s, sYear)) &&
        (label !== 'after' || (result.year.formsAfter.crop === 'CropInterior' && result.year.formsAfter.habitat === 'Habitat')),
        `${label} ${width}x${height}: year ${yearBefore} -> ${yearAfter}, designated forms kept, 5 rebuilds keep geometries ${sYear.geometries}, textures ${sYear.textures}, programs ${sYear.programs}`);

      if (shotDir && width === 1920) {
        // Close-ups on Scenario 1 trees (the same trees and cameras before and after): the Crop Tree, a Forked (MA-A-0032) and
        // a Wolf (MA-A-0005) hash-form tree, and the Habitat Tree. Each shot is a 960 x 900 clip centred on the tree's mid-height.
        const sample = await page.evaluate(() => window.__sf.api.getDiagnostics().assetTreeSample(400));
        const closeIds = { crop: cropId, forked: 'MA-A-0032', wolf: 'MA-A-0005', habitat: habitatId };
        result.closeups = [];
        for (const [name, id] of Object.entries(closeIds)) {
          const r = sample.find((x) => x.treeId === id);
          if (!r) continue;
          const [x, y, z] = r.trunkTranslation;
          const centre = await page.evaluate(([px, py, pz, h]) => {
            const d = window.__sf.api.getDiagnostics();
            d.frameWorldPoint(px, py + h * 0.5, -pz, { zoom: 4.2, polarDeg: 68 });
            return d.projectWorldToClient(px, py + h * 0.5, -pz);
          }, [x, y, z, r.dims.heightM]);
          await page.waitForTimeout(200);
          const clip = { x: Math.max(0, Math.round(centre.clientX - 480)), y: Math.max(0, Math.round(centre.clientY - 450)), width: 960, height: 900 };
          const file = `${label}-closeup-${name}-${r.growthForm || r.variant}-${width}x${height}.png`;
          await page.screenshot({ path: join(shotDir, file), clip });
          result.closeups.push({ name, treeId: r.treeId, form: r.growthForm, variant: r.variant, file });
        }
      }

      if (label === 'after') {
        // Probe stand: one tree of each form, 18 m apart in the active rack, then clicks on each trunk (1.3 m) and crown.
        const probe = await page.evaluate(async () => {
          const f = window.__sf.frame();
          const area = f.visibleAreas.find((a) => a.areaId === f.activeArea.areaId) || f.visibleAreas[0];
          const template = area.items.find((i) => i.speciesId === 'sitka-spruce' && i.status === 'Living');
          const G = await import(new URL('multi/map/view25d/geometry.js', location.href).href);
          const forms = ['CropInterior', 'CropReleased', 'Forked', 'Wolf', 'BrokenTop', 'CropInteriorB', 'ForkedB', 'Habitat'];
          const idFor = (form) => { for (let n = 1; ; n++) { const id = 'PROBE-' + n; if (G.pickSitkaForm(id, false, false) === form) return id; } };
          const ex = area.extent;
          const items = forms.map((form, k) => ({ ...template, treeId: form === 'Habitat' ? idFor('Wolf') + 'h' : form === 'CropInterior' ? idFor('CropReleased') + 'c' : idFor(form),
            isHabitat: form === 'Habitat', isCrop: form === 'CropInterior', status: 'Living',
            xM: ex.minXM + 12 + (k % 4) * 18, zM: ex.minZM + 14 + Math.floor(k / 4) * 22, u: undefined, v: undefined }));
          const areas = f.visibleAreas.map((a) => (a === area ? { ...a, items } : { ...a, items: [] }));
          window.__sf.api.render({ ...f, visibleAreas: areas, activeArea: areas.find((a) => a.areaId === area.areaId), sceneRevision: 'probe', selection: { kind: 'none' }, mapMode: 'tree' });
          return { areaId: area.areaId, items: items.map((i) => ({ treeId: i.treeId, xM: i.xM, zM: i.zM, heightM: i.heightM, form: forms[items.indexOf(i)] })) };
        });
        await settle(page);
        const probeSnap = await snapshot(page);
        const picks = [];
        for (const t of probe.items) {
          const out = await page.evaluate(([tree]) => {
            const d = window.__sf.api.getDiagnostics();
            const rec = d.assetTreeSample(50).find((r) => r.treeId === tree.treeId);
            const groundY = rec.trunkTranslation[1];
            const at = (y, opts) => {
              d.frameWorldPoint(tree.xM, y, tree.zM, opts);
              const p = d.projectWorldToClient(tree.xM, y, tree.zM);
              const hit = window.__sf.api.hitTestClientPoint(p.clientX, p.clientY);
              return hit ? hit.treeId || null : null;
            };
            return { form: rec.growthForm, trunk: at(groundY + 1.3, { zoom: 6, polarDeg: 80 }), crown: at(groundY + tree.heightM * 0.62, { zoom: 3, polarDeg: 62 }) };
          }, [t]);
          picks.push({ treeId: t.treeId, want: t.form, ...out });
        }
        result.probe = { displayForms: probeSnap.displayForms, picks };
        check(probeSnap.sitkaDraws === 'sitka-forms' && Object.keys(probeSnap.displayForms || {}).length === 8 &&
          Object.values(probeSnap.displayForms).every((n) => n === 1) && picks.every((p) => p.form === p.want),
          `${label} ${width}x${height}: all eight forms render in the probe stand (${JSON.stringify(probeSnap.displayForms)})`);
        check(picks.every((p) => p.trunk === p.treeId && p.crown === p.treeId),
          `${label} ${width}x${height}: trunk (1.3 m) and crown clicks resolve the right tree for every form (${picks.map((p) => p.form + ':' + (p.trunk === p.treeId ? 'T' : 'x') + (p.crown === p.treeId ? 'C' : 'x')).join(' ')})`);
        if (shotDir && width === 1920) {
          // The eight probe trees, clipped to their projected extent.
          const box = await page.evaluate((items) => {
            const d = window.__sf.api.getDiagnostics();
            const cx = items.reduce((a, t) => a + t.xM, 0) / items.length, cz = items.reduce((a, t) => a + t.zM, 0) / items.length;
            const ground = d.assetTreeSample(50)[0].trunkTranslation[1];
            d.frameWorldPoint(cx, ground + 8, cz, { zoom: 2.1, polarDeg: 70 });
            const pts = items.flatMap((t) => [d.projectWorldToClient(t.xM, ground, t.zM), d.projectWorldToClient(t.xM, ground + t.heightM, t.zM)]);
            return { x0: Math.min(...pts.map((p) => p.clientX)), x1: Math.max(...pts.map((p) => p.clientX)), y0: Math.min(...pts.map((p) => p.clientY)), y1: Math.max(...pts.map((p) => p.clientY)) };
          }, probe.items);
          await page.waitForTimeout(200);
          const x = Math.max(0, Math.round(box.x0 - 120)), y = Math.max(0, Math.round(box.y0 - 60));
          await page.screenshot({ path: join(shotDir, `${label}-probe-eight-forms-${width}x${height}.png`),
            clip: { x, y, width: Math.min(width - x, Math.round(box.x1 - box.x0 + 240)), height: Math.min(height - y, Math.round(box.y1 - box.y0 + 120)) } });
        }
      }

      // Teardown releases every geometry and texture the renderer still counts.
      result.teardown = await page.evaluate(() => {
        const r = window.__sf.renderer();
        window.__sf.api.destroy();
        return { geometries: r.info.memory.geometries, textures: r.info.memory.textures };
      });
      check(result.teardown.geometries === 0 && result.teardown.textures === 0,
        `${label} ${width}x${height}: teardown leaves geometries ${result.teardown.geometries}, textures ${result.teardown.textures}`);

      result.csp = await page.evaluate(() => window.__csp.slice());
      result.errors = errors.slice();
      result.badResponses = bad.slice();
      check(result.errors.length === 0 && result.csp.length === 0 && result.badResponses.length === 0,
        `${label} ${width}x${height}: console errors ${result.errors.length}, CSP violations ${result.csp.length}, HTTP >= 400 / failed requests ${result.badResponses.length}`);
      await page.close();
    } finally { await browser.close(); }
  }, { label: 'sitka-forms-' + label });
  return result;
}

const results = [];
for (const [w, h] of [[1920, 1080], [1280, 720]]) results.push(await runViewport(w, h));
writeFileSync(join(outDir, `telemetry-${label}.json`), JSON.stringify(results, null, 1) + '\n');
for (const r of results) {
  console.log(`INFO ${label} ${r.viewport} gpu="${r.gpu}" angle=${r.angle} packs=${r.packedBytes} B ${JSON.stringify(r.packs)} calls=${r.opening.calls} tris=${r.opening.triangles} ` +
    `geometries=${r.opening.geometries} textures=${r.opening.textures} programs=${r.opening.programs} frameMedianMs=${r.frameMedianMs} sitka=${r.opening.sitkaDraws}`);
}
console.log(failures === 0 ? `SITKA-FORMS-BROWSER PASS (${label})` : `SITKA-FORMS-BROWSER FAIL (${label}): ${failures}`);
process.exitCode = failures === 0 ? 0 : 1;
