#!/usr/bin/env node
// Mixed Forest Maker stand. Pass an output directory, optionally --label before or --screenshots DIR.
// Run with PLAYWRIGHT pointing at index.mjs and CHROME at Chromium. Uses the Sitka driver's GPU benchmark.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, defaultAngleBackend, withFreshServer } from '../shared/chromium-boot.mjs';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));
const outDir = process.argv[2];
if (!outDir) throw new Error('usage: drive-broadleaf-forms-browser.mjs <out dir> [--label before|after] [--screenshots <dir>]');
const arg = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const label = arg('--label', 'after');
const shotDir = arg('--screenshots', null);
mkdirSync(outDir, { recursive: true });
if (shotDir) mkdirSync(shotDir, { recursive: true });

let failures = 0, passes = 0;
function check(cond, msg) {
  if (cond) { passes++; console.log('PASS ' + msg); }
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
      const draws = new Set(), materials = new Set();
      const submit = renderer.renderBufferDirect.bind(renderer);
      renderer.renderBufferDirect = (...args) => {
        const [, , , material, mesh] = args;
        const u = mesh.userData;
        // Only track the actual mesh material. Three substitutes its own depth materials during shadow passes.
        if (material === mesh.material && mesh.isInstancedMesh && mesh.count && u.variant?.startsWith('form:')) {
          draws.add([u.speciesId, u.growthForm, u.primitiveRole].join('/'));
          if (!materials.has(material)) {
            materials.add(material);
            material.addEventListener('dispose', () => materials.delete(material));
          }
        }
        return submit(...args);
      };
      window.__sf = { api, renderer: () => renderer, frame: () => lastFrame, draws, materials };`);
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
    sceneMaterials: d.sceneMaterials, materials: window.__sf.materials.size, calls: info.render.calls, triangles: info.render.triangles,
    geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs.length,
    sitkaDraws: sitka.draws || null, displayForms: sitka.displayForms ? { ...sitka.displayForms } : null,
    sitkaBatches: d.assets && d.assets.treeLayer && d.assets.treeLayer.bySpecies['sitka-spruce'] ? d.assets.treeLayer.bySpecies['sitka-spruce'].drawnBatches : null,
    renders: d.renderCount,
  };
});
const settle = async (page) => {
  await page.locator('.view25d-veil').waitFor({ state: 'detached', timeout: 45000 });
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
    const headers = { Origin: new URL(baseUrl).origin, "Content-Type": "application/json" };
    const { sessionId, source, planStateRevision } = (await (await fetch(baseUrl + "api/multi/view", { headers })).json()).view;
    const recipe = { generatorId: "ccf-2d-forest-maker", generatorVersion: 1, presetId: null, widthM: 60, lengthM: 48, laneCount: 3, startAgeYears: 22, stemsPerHa: 900, seed: 20261204, speciesMix: "CustomSplit", oakPercent: 20, beechPercent: 20 };
    const body = { fence: { sessionId, source, planStateRevision }, choice: "custom", recipe, standingDeadwood: true, economyEnabled: false, confirmDiscardUnsaved: true };
    const response = await fetch(baseUrl + "api/multi/woodland/new", { method: "POST", headers, body: JSON.stringify(body) });
    if (!response.ok) throw Error(await response.text());

    const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: chromiumLaunchArgs(width, height) });
    try {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      page.setDefaultTimeout(45000);
      const errors = [];
      const bad = [];
      const packs = {};
      page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error' || /WebGL.*(?:error|INVALID_|CONTEXT_LOST)/i.test(m.text())) errors.push('console ' + m.text()); });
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
      if (shotDir) await page.screenshot({ path: join(shotDir, `${label}-mixed-${width}x${height}.png`) });

      // Five forced rebuilds of the same stand.
      const rebuilds = [];
      for (let i = 0; i < 5; i++) {
        await rebuild(page, 'r' + i);
        rebuilds.push(await snapshot(page));
      }
      result.rebuilds = rebuilds;
      const same = (a, b) => ['geometries', 'textures', 'sceneMaterials', 'materials', 'programs', 'calls']
        .every(key => a[key] === b[key]);
      check(rebuilds.every((s) => same(s, s0)),
        `${label} ${width}x${height}: 5 rebuilds keep geometries ${s0.geometries}, textures ${s0.textures}, programs ${s0.programs}, draw calls ${s0.calls}`);

      const species = ['sessile-oak', 'beech'];
      const opening = await page.evaluate(() => window.__sf.api.getDiagnostics().assetTreeSample(1000));
      check(s0.sitkaDraws === 'sitka-forms' && species.every(sp => opening.some(r => r.speciesId === sp)) &&
        (label === 'before' || (packs.oakforms > 0 && packs.beechforms > 0 &&
          opening.filter(r => species.includes(r.speciesId)).every(r => r.variant === 'form:' + r.growthForm &&
            (r.growthForm !== 'wolf' || r.dims.heightM >= (r.speciesId === 'beech' ? 5 : 8.5))))),
        'mixed stand uses the expected models and respects both wolf height limits');

      if (label === 'after') {
        // This seeded stand keeps the same inventory through years 0–2. Compare across years and after each rebuild.
        result.years = [];
        for (let i = 0; i < 2; i++) {
          const year = await page.evaluate(() => window.__sf.frame().ecologicalYear);
          await command(page, 'sendAdvance', false);
          await page.waitForFunction(y => window.__sf.frame().ecologicalYear > y, year);
          await settle(page);
          const first = await snapshot(page);
          await rebuild(page, 'year');
          const again = await snapshot(page);
          result.years.push({ year, first, again });
          check(same(first, s0) && same(first, again), 'year ' + (year + 1) + ' rebuild retains GPU counts');
        }

        // A spaced three-species MapFrame keeps every trunk and crown exposed, including both retained Habitat forms.
        const items = await page.evaluate(async species => {
          const G = await import(new URL('multi/map/view25d/geometry.js', location.href).href);
          const f = window.__sf.frame();
          const trees = f.visibleAreas.flatMap(a => a.items);
          const rows = [];
          for (const sp of species) {
            const template = trees.find(t => t.speciesId === sp && t.status === 'Living');
            const forms = ['crop_a', 'crop_b', 'forked', 'swept', 'wolf', 'habitat_broken',
              sp === 'beech' ? 'habitat_rot_fungi' : 'habitat_cavity'];
            for (const form of forms) {
              const k = rows.length;
              const t = { ...template, speciesId: sp, isHabitat: form.startsWith('habitat'), isCrop: form.startsWith('crop'),
                xM: 6 + (k % 5) * 12, zM: 7 + Math.floor(k / 5) * 16, heightM: 14, crownBaseM: 5, dbhCm: 45,
                radiusM: 4, u: undefined, v: undefined, elevationM: 0 };
              for (let n = 0; n < 1000; n++) {
                t.treeId = 'PROBE-' + k + '-' + n;
                if (G.pickBroadleafForm(t) === form) break;
              }
              rows.push({ ...t, form });
            }
          }
          const spruce = { ...trees.find(t => t.speciesId === 'sitka-spruce' && t.status === 'Living'),
            xM: 54, zM: 39, u: undefined, v: undefined };
          const areas = f.visibleAreas.map(a => ({ ...a, items: [...rows, spruce].filter(t =>
            t.xM >= a.extent.minXM && t.xM < a.extent.minXM + 20) }));
          const probe = { ...f, visibleAreas: areas, activeArea: areas.find(a => a.areaId === f.areaId),
            sceneRevision: 'probe', selection: { kind: 'none' }, mapMode: 'tree' };
          window.__stands = [f, probe];
          window.__sf.api.render(probe);
          return rows;
        }, species);
        await settle(page);
        result.switches = [];
        for (let i = 0; i < 4; i++) {
          const pair = [];
          for (const index of [0, 1]) {
            await page.evaluate(i => window.__sf.api.render(window.__stands[i]), index);
            pair.push(await snapshot(page));
          }
          result.switches.push(pair);
        }
        check(result.switches.every(pair => pair.every((s, j) => same(s, result.switches[0][j]))) &&
          result.switches[0][0].triangles !== result.switches[0][1].triangles, 'four stand switches return to stable resource counts');
        const draws = await page.evaluate(() => {
          const sf = window.__sf;
          sf.draws.clear();
          sf.api.getDiagnostics().benchmarkFrames(1);
          return [...sf.draws];
        });
        check(items.length === 14 && items.every(t => ['bark', 'foliage'].every(role =>
          draws.includes([t.speciesId, t.form, role].join('/')))), 'all 14 forms submit wood and foliage instanced draws');
        result.picks = [];
        for (const tree of items) {
          const pick = await page.evaluate(t => {
            const d = window.__sf.api.getDiagnostics();
            const r = d.assetTreeSample(50).find(r => r.treeId === t.treeId);
            // Look down between rows, so foreground crowns cannot hide the next row's stem.
            const at = (h, zoom, polarDeg) => {
              const y = r.trunkTranslation[1] + h;
              d.frameWorldPoint(t.xM, y, t.zM, { zoom, polarDeg });
              const p = d.projectWorldToClient(t.xM, y, t.zM);
              return d.hitTestClientPoint(p.clientX, p.clientY)?.treeId;
            };
            return { id: t.treeId, expected: t.form, form: r.growthForm, trunk: at(1.3, 6, 45), crown: at(t.heightM * .68, 3, 62) };
          }, tree);
          result.picks.push(pick);
          const sp = tree.speciesId === 'beech' ? 'beech' : 'oak';
          if (shotDir && width === 1920 && (tree.form === 'crop_a' ||
            (sp === 'oak' ? ['wolf', 'habitat_cavity'] : ['forked', 'habitat_rot_fungi']).includes(tree.form))) {
            // Isolate this exact specimen for the close-up, then restore the full stand for the next pair of picks.
            const clip = await page.evaluate(t => {
              const f = window.__stands[1];
              const areas = f.visibleAreas.map(a => ({ ...a, items: a.items.filter(i => i.treeId === t.treeId) }));
              window.__sf.api.render({ ...f, visibleAreas: areas, activeArea: areas.find(a => a.areaId === f.areaId),
                sceneRevision: t.treeId });
              const d = window.__sf.api.getDiagnostics();
              const y = d.assetTreeSample(50).find(r => r.treeId === t.treeId).trunkTranslation[1] + 7;
              const aim = zoom => d.frameWorldPoint(t.xM, y, t.zM, { zoom, polarDeg: 70, azimuthDeg: 18 });
              aim(1);
              const point = h => d.projectWorldToClient(t.xM, h, t.zM);
              aim(680 / (point(y - 7).clientY - point(y + 7).clientY));
              const c = point(y);
              return { x: Math.round(c.clientX - 330), y: Math.round(c.clientY - 428), width: 660, height: 856 };
            }, tree);
            await page.waitForTimeout(200);
            await page.screenshot({ path: join(shotDir, sp + '-' + tree.form + '.png'), clip });
            await page.evaluate(() => window.__sf.api.render(window.__stands[1]));
          }
        }
        const misses = result.picks.filter(p => p.expected !== p.form || p.trunk !== p.id || p.crown !== p.id);
        check(!misses.length, '28 trunk and crown picks, misses ' + JSON.stringify(misses));
      }
      result.teardown = await page.evaluate(() => {
        const r = window.__sf.renderer();
        const gl = r.getContext();
        const glError = gl.getError();
        const live = window.__sf.materials.size;
        const diagnosticErrors = window.__sf.api.getDiagnostics().webglErrors;
        window.__sf.api.destroy();
        return { live, glError, diagnosticErrors, materials: window.__sf.materials.size, geometries: r.info.memory.geometries, textures: r.info.memory.textures };
      });
      check(result.teardown.live > 0 && !result.teardown.diagnosticErrors && !result.teardown.glError && !result.teardown.materials && result.teardown.geometries === 0 && result.teardown.textures === 0,
        `${label} ${width}x${height}: GL error ${result.teardown.glError}, teardown leaves form materials ${result.teardown.materials}, geometries ${result.teardown.geometries}, textures ${result.teardown.textures}`);

      result.csp = await page.evaluate(() => window.__csp.slice());
      result.errors = errors.slice();
      result.badResponses = bad.slice();
      check(result.errors.length === 0 && result.csp.length === 0 && result.badResponses.length === 0,
        `${label} ${width}x${height}: console errors ${result.errors.length}, CSP violations ${result.csp.length}, HTTP >= 400 / failed requests ${result.badResponses.length}`);
      await page.close();
    } finally { await browser.close(); }
  }, { label: 'broadleaf-forms-' + label });
  return result;
}

const results = [];
for (const [w, h] of [[1920, 1080], [1280, 720]]) results.push(await runViewport(w, h));
writeFileSync(join(outDir, `telemetry-${label}.json`), JSON.stringify(results, null, 1) + '\n');
for (const r of results) {
  console.log(`INFO ${label} ${r.viewport} gpu="${r.gpu}" angle=${r.angle} packs=${r.packedBytes} B ${JSON.stringify(r.packs)} calls=${r.opening.calls} tris=${r.opening.triangles} ` +
    `geometries=${r.opening.geometries} textures=${r.opening.textures} programs=${r.opening.programs} frameMedianMs=${r.frameMedianMs} sitka=${r.opening.sitkaDraws}`);
}
console.log(failures === 0 ? `BROADLEAF-FORMS-BROWSER PASS (${label}): ${passes} passed, 0 failed` : `BROADLEAF-FORMS-BROWSER FAIL (${label}): ${failures}`);
process.exitCode = failures === 0 ? 0 : 1;
