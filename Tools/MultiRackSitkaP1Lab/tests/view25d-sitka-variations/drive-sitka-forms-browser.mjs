#!/usr/bin/env node
// Sitka display forms: real-browser telemetry and checks on the Scenario 1 replica (fresh isolated server per viewport).
// Per viewport (1920x1080 and 1280x720), headless Chromium with WebGL2 on ANGLE (CCF_ANGLE, default gl):
//   - exact packed bytes fetched (every packs/*.bin response body), WebGL draw calls and triangles of one frame, renderer.info
//     geometries / textures / programs, and the median of 31 GPU-synchronised frames at the opening camera;
//   - five forced stand rebuilds, a Crop Tree designation, a Habitat Tree designation (both through the page's own commands
//     and the engine), an unmark / re-mark cycle and a year advance: the GPU resource counts must return to the same values
//     after repeated rebuilds of the same stand, and teardown must release every geometry and texture;
//   - (after only) all eleven forms draw in a spaced probe stand, and a click at 1.3 m on the trunk and one on the crown of
//     each form resolve to that tree through the page's own hit test;
//   - zero console errors, page errors, CSP violations and HTTP >= 400 responses.
// The same script runs against the base checkout ("before" skips the new form checks).
// Usage: PLAYWRIGHT=<playwright index.mjs> CHROME=/usr/bin/chromium NODE_OPTIONS=--no-warnings \
//   node tests/view25d-sitka-variations/drive-sitka-forms-browser.mjs <out dir> [--label before|after] [--screenshots <dir>]
// Writes <out dir>/telemetry-<label>.json and prints one PASS / FAIL line per check.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultAngleBackend, withFreshServer } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { findVisibleStandTree } from '../shared/chromium-boot.mjs';
import { seedStand } from '../perf-2d-cold-load-20261226/seed-stand.mjs';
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
      window.__sf = { api, renderer: () => renderer, frame: () => lastFrame, build: () => currentBuild, warmed: () => installed.has('pine') && installed.has('sitka-spruce') };`);
    await route.fulfill({ response, body });
  });
}

function initScript() {
  // Track live WebGL allocations, including mip levels, across switches in one context.
  const allocations = new Map(), bindings = new Map();
  const gl2 = WebGL2RenderingContext.prototype;
  window.__memory = () => [...allocations.values()].reduce((a,b) => a+b, 0);
  for (const kind of ['Texture','Buffer']) {
    const bind = gl2['bind'+kind], drop = gl2['delete'+kind];
    gl2['bind'+kind] = function (target, obj) {
      bindings.set(target, obj);
      return bind.call(this, target, obj);
    };
    gl2['delete'+kind] = function (obj) {
      allocations.delete(obj);
      return drop.call(this, obj);
    };
  }
  const store = gl2.texStorage2D, allocate = gl2.bufferData;
  gl2.texStorage2D = function (target, levels, format, w, h) {
    const bytes = format === this.RGBA32F ? 16 : format === this.RGBA16F ? 8 : format === this.R8 ? 1 : 4;
    let size = 0;
    for (let i=0; i<levels; i++) size += bytes*Math.max(1,w>>i)*Math.max(1,h>>i);
    allocations.set(bindings.get(target), size);
    return store.apply(this, arguments);
  };
  gl2.bufferData = function (target, data) {
    allocations.set(bindings.get(target), typeof data === 'number' ? data : data.byteLength);
    return allocate.apply(this, arguments);
  };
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
    allocated: window.__memory(), calls: info.render.calls, triangles: info.render.triangles,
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
  window.__sf.api.render({ ...f, structuralRevision: t, sceneRevision: String(f.sceneRevision) + ':' + t });
}, tag);
const command = (page, name, ...args) => page.evaluate(async ([n, a]) => {
  const C = await import(new URL('multi/commands.js', location.href).href);
  await C[n](...a);
}, [name, args]);

// Measure the composited Stand Map, including shading, cut-outs and texture filtering.
// In the fixed year-zero overview each row locates two visible crown interiors at the
// same screen height (coarse x, neighbouring ordinary x, y), in 1280x720 pixels.
async function crownBrightness(page, png) {
  return page.evaluate(async data => {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const scale = image.width / 1280;
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    image.close();
    const pairs = [[481, 449, 224], [535, 567, 232], [557, 525, 312], [713, 681, 209],
      [921, 953, 336], [744, 712, 462], [793, 825, 439]];
    function meanLuma(column) {
      let sum = 0, count = 0;
      for (const pair of pairs) {
        const { data } = ctx.getImageData(Math.round((pair[column] - 8) * scale),
          Math.round((pair[2] - 18) * scale), 16 * scale, 36 * scale);
        for (let i = 0; i < data.length; i += 4) {
          sum += .2126 * data[i] + .7152 * data[i+1] + .0722 * data[i+2];
          count++;
        }
      }
      return sum / count;
    }
    const coarse = meanLuma(0), ordinary = meanLuma(1);
    return { coarse, ordinary, ratio: coarse / ordinary };
  }, png.toString('base64'));
}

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
      page.on('console', (m) => { if (m.type() === 'error' || /WebGL|GL_|THREE/.test(m.text())) errors.push('console ' + m.text()); });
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
      const cdp = await page.context().newCDPSession(page);
      await dismissIntroOpening(cdp);
      await closeStartMenuToWoodland(cdp);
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
      console.log('OPEN', result.gpu, s0);
      check(!/swiftshader|llvmpipe/i.test(result.gpu) && s0.sitkaDraws === 'sitka-forms', 'hardware Sitka draw');
      const photo = async (name, x, y, z, zoom, polarDeg, azimuthDeg) => {
        if (!shotDir && name !== 'overview') return;
        await page.evaluate(a => window.__sf.api.getDiagnostics().frameWorldPoint(...a),
          [x, y, z, { zoom, polarDeg, azimuthDeg }]);
        await settle(page);
        return page.screenshot(shotDir ? { path: join(shotDir, name + '-' + height + 'p.png') } : {});
      };
      const initial = await page.evaluate(() => window.__sf.frame().visibleAreas.flatMap(a => a.items)
        .filter(t => t.status === 'Living' && t.speciesId === 'sitka-spruce'));
      check(initial.every(t => t.sitkaVisualForm), 'every living Sitka has an engine form');
      writeFileSync(join(outDir, 'sizes.json'), JSON.stringify(initial.map(({ treeId, sitkaVisualForm, heightM, dbhCm, radiusM }) =>
        ({ treeId, sitkaVisualForm, heightM, dbhCm, radiusM }))));
      await page.locator('#inspector-toggle').click();
      await settle(page);
      const overview = await photo('overview', 18, 8, 26, 1.65, 50, 25);
      result.brightness = await crownBrightness(page, overview);
      const { ratio } = result.brightness;
      // Workshop stand render 03 is near parity. Allow for mip levels and host variation.
      check(ratio >= .88 && ratio <= 1.12, 'Scenario 1 coarse / ordinary crown brightness ' + ratio.toFixed(3));
      const point = await findVisibleStandTree(cdp, 'MA-A', "t.isLiving && !['MA-A-0001','MA-A-0003'].includes(t.treeId)");
      check(point, 'visible tree for interaction');
      await page.mouse.move(point.x, point.y);
      await page.waitForFunction(id => window.__sf.api.getDiagnostics().hover.treeId === id, point.treeId, { timeout: 5000 });
      check(await page.evaluate(() => window.__sf.api.getDiagnostics().hover.visible), 'hover tag');
      const tint = () => page.evaluate(id => Array.from(window.__sf.build().assetLayer.records.find(r => r.treeId === id).foliageColor), point.treeId);
      const shape = () => page.evaluate(id => window.__sf.api.getDiagnostics().assetTierOf(id).growthForm, point.treeId);
      const plain = await shape();
      await page.mouse.click(point.x, point.y);
      await settle(page);
      const selected = await tint();
      await command(page, 'onAddReference');
      await page.waitForFunction(id => window.__sf.api.getDiagnostics().management.workRings.some(r => r.treeId === id), point.treeId, { timeout: 8000 });
      check(await shape() === plain && JSON.stringify(selected) !== JSON.stringify(await tint()), 'selection and Fell preserve shape, Fell ring and tint change');
      await command(page, 'removePending', point.areaId, point.treeId, false);
      await settle(page);
      // The product flag hides Stand Inspection. Exercise its real adapter without changing that flag.
      await page.evaluate(async id => {
        const { buildTurntableModel } = await import(new URL('multi/map/view25d/turntable.js', location.href));
        const items = window.__sf.frame().visibleAreas.flatMap(a => a.items);
        window.__sf.api.openCropInspection({ model: buildTurntableModel({ items }, id), reducedMotion: true });
      }, point.treeId);
      await page.waitForFunction(() => window.__sf.api.getDiagnostics().cropInspection.layer, null, { timeout: 8000 });
      check(await page.evaluate(id => window.__sf.api.getDiagnostics().cropInspection.cropTreeId === id, point.treeId), 'Stand Inspection');
      await page.evaluate(() => window.__sf.api.closeCropInspection({ immediate: true }));
      await page.waitForFunction(() => !window.__sf.api.getDiagnostics().cropInspection.active, null, { timeout: 8000 });
      await settle(page);
      result.packs = { ...packs };
      result.packedBytes = Object.values(packs).reduce((a, b) => a + b, 0);
      result.opening = s0;
      result.frameMs = await page.evaluate(() => window.__sf.api.getDiagnostics().benchmarkFrames(31));
      result.frameMedianMs = Number(median(result.frameMs).toFixed(2));


      // Both idle packs upload textures a few seconds after the first frame.
      // Compare only like-for-like rebuilds after those uploads finish.
      await page.waitForFunction(() => window.__sf.warmed());
      await rebuild(page, 'warm');
      const settled = await snapshot(page);
      // Five forced rebuilds of the same stand.
      const rebuilds = [];
      for (let i = 0; i < 5; i++) {
        await rebuild(page, 'r' + i);
        rebuilds.push(await snapshot(page));
      }
      result.rebuilds = rebuilds;
      const same = (a, b) => a.geometries === b.geometries && a.textures === b.textures && a.programs === b.programs && a.calls === b.calls;
      check(rebuilds.every((s) => same(s, settled)),
        `${label} ${width}x${height}: 5 rebuilds keep geometries ${settled.geometries}, textures ${settled.textures}, programs ${settled.programs}, draw calls ${settled.calls}`);

      // Designations through the page's own commands (engine round trip), an unmark / re-mark cycle and a year advance.
      const areaId = 'MA-A';
      const cropId = 'MA-A-0001';
      const habitatId = 'MA-A-0003';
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
        check(before.crop && before.habitat && before.crop === designated.crop && before.habitat === designated.habitat &&
          unmarked === before.crop, 'crop, habitat and unmark preserve both forms');
        check(await page.evaluate(() => {
          const m = window.__sf.api.getDiagnostics().management;
          return m.crop.length && m.habitat.length;
        }), 'Crop and Habitat rings');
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
        sYear.sitkaDraws === 'sitka-forms',
        `${label} ${width}x${height}: year ${yearBefore} -> ${yearAfter}, forms loaded, 5 rebuilds keep geometries ${sYear.geometries}, textures ${sYear.textures}, programs ${sYear.programs}`);

      if (label === 'after') {
        await probeStand(page, photo, result);
        await switchStands(page, result);
        if (shotDir) {
          await seedStand(baseUrl, { choice: 'preset', presetId: 'working-mixed-forest-v2', economyEnabled: true, confirmDiscardUnsaved: true });
          await page.reload({ waitUntil: 'domcontentloaded' });
          await dismissIntroOpening(cdp);
          await closeStartMenuToWoodland(cdp);
          await page.waitForFunction(() => window.__sf?.api.getDiagnostics().sitka?.draws === 'sitka-forms');
          await settle(page);
          if (await page.locator('#inspector-toggle').getAttribute('aria-expanded') === 'true') await page.locator('#inspector-toggle').click();
          await settle(page);
          const mixed = await page.evaluate(() => window.__sf.api.getDiagnostics().assetTreeSample(5000));
          console.log('mixed', Object.fromEntries(Object.entries(Object.groupBy(mixed, t => t.speciesId)).map(([k, v]) => [k, [v.length, v[0].trunkTranslation]])));
          check(['scots-pine','sitka-spruce','beech','sessile-oak'].every(id => mixed.some(t => t.speciesId === id)), 'mixed stand assets');
          await photo('mixed', 34, 12, 42, 1.07, 52, 124);
          await photo('mixed-edge', 24, 14, 46, 1.6, 58, 122);
        }
      }
      check(await page.evaluate(() => {
        const gl = window.__sf.renderer().getContext();
        return !gl.isContextLost() && gl.getError() === 0;
      }), 'WebGL error flag clear');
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
for (const [w, h] of [[1920, 1080], [1280, 720]]) if (arg('--width', String(w)) === String(w)) results.push(await runViewport(w, h));
writeFileSync(join(outDir, `telemetry-${label}.json`), JSON.stringify(results, null, 1) + '\n');
for (const r of results) {
  console.log(`INFO ${label} ${r.viewport} gpu="${r.gpu}" angle=${r.angle} packs=${r.packedBytes} B ${JSON.stringify(r.packs)} calls=${r.opening.calls} tris=${r.opening.triangles} ` +
    `geometries=${r.opening.geometries} textures=${r.opening.textures} programs=${r.opening.programs} frameMedianMs=${r.frameMedianMs} sitka=${r.opening.sitkaDraws}`);
}
console.log(failures === 0 ? `SITKA-FORMS-BROWSER PASS (${label})` : `SITKA-FORMS-BROWSER FAIL (${label}): ${failures}`);
process.exitCode = failures === 0 ? 0 : 1;

async function probeStand(page, photo, result) {
  const probe = await page.evaluate(async () => {
    const sf = window.__sf;
    const G = await import(new URL('multi/map/view25d/geometry.js', location.href));
    const f = window.__original = sf.frame();
    const area = f.visibleAreas[0];
    const template = area.items.find(i => i.status === 'Living');
    const forms = ['CropInterior', 'GentleSweep', 'HeavySide', 'HighFork', 'Wolf', 'Forked',
      'CropInteriorB', 'ForkedB', 'Habitat', 'CropReleased', 'BrokenTop'];
    const items = forms.map((form, k) => {
      const engine = ({ GentleSweep: 'CropInteriorB', HeavySide: 'CropReleased', HighFork: 'CropInterior' })[form] || form;
      let id;
      for (let n = 0; n < 1000; n++) {
        id = 'PROBE-' + k + '-' + n;
        if (G.pickSitkaForm(id, false, false, engine) === form && Math.abs(G.sitkaFormUnityYawDeg(id) - 180) < 6) break;
      }
      return { ...template, treeId: id, sitkaVisualForm: engine, isCrop: false, isHabitat: false,
        xM: 7.6 + (k % 6) * 4.7, zM: k < 6 ? 8 : 30, u: undefined, v: undefined, elevationM: 0,
        dbhCm: form === 'Wolf' ? 25.5 : 23, heightM: form === 'Wolf' ? 18 : 17.3, radiusM: form === 'Wolf' ? 2.14 : form === 'HeavySide' ? 1.9 : 1.8 };
    });
    const areas = f.visibleAreas.map(a => ({ ...a, items: a === area ? items : [] }));
    window.__probe = { ...f, visibleAreas: areas, activeArea: areas[0], structuralRevision: 'probe', sceneRevision: 'probe', selection: { kind: 'none' }, mapMode: 'tree' };
    sf.api.render(window.__probe);
    return forms;
  });
  await settle(page);
  const snap = await snapshot(page);
  console.log('PROBE', snap.displayForms);
  check(probe.every(f => snap.displayForms[f] === 1), 'all eleven forms drawn');
  result.picks = await page.evaluate(async () => {
    const d = window.__sf.api.getDiagnostics();
    const G = await import(new URL('multi/map/view25d/geometry.js', location.href));
    const recs = d.assetTreeSample(50);
    return window.__probe.activeArea.items.map(t => {
      const rec = recs.find(r => r.treeId === t.treeId);
      const model = G.decodeSitkaFormsPayload().models['sitka-spruce:' + rec.variant];
      const at = (x, y, z) => {
        const h = rec.trunkTranslation[1] + y;
        d.frameWorldPoint(x, h, z, { zoom: 6, polarDeg: 79, azimuthDeg: t.zM > 20 ? 180 : 0, render: false });
        const p = d.projectWorldToClient(x, h, z);
        return d.hitTestClientPoint(p.clientX, p.clientY)?.treeId === t.treeId;
      };
      const hits = { form: rec.growthForm, stem: at(t.xM, 1.3, t.zM), crown: at(t.xM, 11, t.zM) };
      if (['GentleSweep', 'HighFork'].includes(rec.growthForm)) {
        const xyz = model.primitives[0].position;
        const sweep = rec.growthForm === 'GentleSweep';
        // Cut the actual morphed stem across A's bow and C's shorter, positive-X leader.
        const h = sweep ? 6.5 : 19.5;
        const { geometry } = window.__sf.build().assetLayer.meshes.find(m =>
          m.userData.growthForm === rec.growthForm && m.userData.node === 'Trunk');
        const influence = window.__sf.build().assetLayer.records.find(r => r.treeId === t.treeId).stemMorph.morphTargetInfluences[0];
        const idx = geometry.index.array, delta = geometry.morphAttributes.position[0].array;
        const pos = j => xyz[j] + influence * delta[j];
        const points = [];
        for (let i = 0; i < idx.length; i++) {
          const a = 3*idx[i], b = 3*idx[i%3 === 2 ? i-2 : i+1];
          if ((xyz[a+1] < h) === (xyz[b+1] < h) || (!sweep && xyz[a] < 0)) continue;
          const u = (h-xyz[a+1])/(xyz[b+1]-xyz[a+1]);
          points.push([0,2].map(k => pos(a+k) + u*(pos(b+k)-pos(a+k))));
        }
        const yaw = G.sitkaFormYawRad(t.treeId), scale = t.radiusM / model.reference.crownRadiusM;
        const [x,z] = [0,1].map(k => scale * points.reduce((v,p) => v+p[k], 0)/points.length);
        hits.extremity = Math.abs(x) > .3 && at(t.xM + x*Math.cos(yaw) + z*Math.sin(yaw), h*t.heightM/model.reference.heightM,
          t.zM + x*Math.sin(yaw) - z*Math.cos(yaw));
      }
      return hits;
    });
  });
  console.log('PICKS', result.picks);
  if (await page.locator('#inspector-toggle').getAttribute('aria-expanded') === 'true') await page.locator('#inspector-toggle').click();
  await settle(page);
  await page.evaluate(() => {
    const f = window.__probe, area = { ...f.activeArea, items: f.activeArea.items.slice(0,5).map(t => ({ ...t, zM: 15, xM: t.xM - 5 })) };
    window.__sf.api.render({ ...f, structuralRevision: 'lineup', activeArea: area, visibleAreas: [area, ...f.visibleAreas.slice(1)] });
  });
  await settle(page);
  await photo('lineup', 12, 9, 15, 2.38, 79, 0);
  await photo('branches', 7.3, 5, 15, 8, 69, 0);
  await photo('crowns', 12, 12, 15, 3.4, 79, 0);
  await photo('close', 12, 7.8, 15, 5.2, 73, 0);
  await photo('lineup-alt', 12, 9, 15, 2.38, 77, 7);
  check(result.picks.every(t => t.stem && t.crown && t.extremity !== false), 'trunks, crowns, sweep and second leader pick');
}

async function switchStands(page, result) {
  result.switches = [];
  for (let i = 0; i < 8; i++) {
    await page.evaluate(n => {
      const f = n % 2 ? window.__probe : window.__original;
      window.__sf.api.render({ ...f, structuralRevision: 'switch-' + n, sceneRevision: 'switch-' + n });
    }, i);
    await settle(page);
    result.switches.push(await snapshot(page));
  }
  const memory = result.switches.map(s => [s.geometries, s.textures, s.programs, s.allocated].join('/'));
  console.log('MEMORY', memory);
  check(memory.slice(2).every((m, i) => m === memory[i % 2]), 'eight stand switches return to stable texture and buffer bytes and renderer counts');
}
