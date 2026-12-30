// Photographs and times the Stand Map (2.5D) from fixed cameras, so two UI builds can be compared picture for picture.
// Real Chromium on the real graphics card. Every run checks: hardware WebGL, no console, HTTP, CSP or WebGL errors, every
// living tree drawn with its real model, and that clicking a pine crown still picks that pine.
//   node tests/wave3-25d-visuals-20261230/drive.mjs --scene s1|pine|hill --size 1920x1080 [--mode shots|bench|both]
//        [--build before=<sitkap1-ui.dll> --build after=<sitkap1-ui.dll>] [--rounds 3] [--frames 60] [--out dir] [--only view,view]
// Without --build it uses the Release build in this checkout. Builds run in turn (A B A B ...), one browser at a time.
// It waits while a Unity player (CCF.x86_64) is running, and repeats a timing run if one started meanwhile.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromiumLaunchArgs, DEFAULT_UI_DLL, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { dismissIntroOpening } from '../shared/intro-opening.mjs';
import { closeStartMenuToWoodland } from '../shared/start-menu.mjs';
import { seedStand } from '../perf-2d-cold-load-20261226/seed-stand.mjs';

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = createRequire(import.meta.url)(modulePath ? join(modulePath, 'index.js') : 'playwright');
const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
const scene = opt('scene', 's1');
const size = opt('size', '1280x720');
const [width, height] = size.split('x').map(Number);
const mode = opt('mode', 'both');
const rounds = Number(opt('rounds', '1'));
const frames = Number(opt('frames', '60'));
const only = opt('only', '').split(',').filter(Boolean);
const out = resolve(opt('out', join(homedir(), 'ccf-scratch', 'wave3-25d-visuals')));
const builds = args.flatMap((a, i) => (a === '--build' ? [args[i + 1]] : [])).map((s) => ({ label: s.split('=')[0], dll: resolve(s.slice(s.indexOf('=') + 1)) }));
if (!builds.length) builds.push({ label: 'after', dll: DEFAULT_UI_DLL });
mkdirSync(out, { recursive: true });

const custom = (recipe) => ({ choice: 'custom', economyEnabled: false, confirmDiscardUnsaved: true,
  recipe: { generatorId: 'ccf-2d-forest-maker', generatorVersion: 1, presetId: null, oakPercent: 0, beechPercent: 0, ...recipe } });
const stands = {
  s1: async () => ({ choice: 'scenario-1-replica', economyEnabled: false, confirmDiscardUnsaved: true }),
  pine: async () => custom({ widthM: 80, lengthM: 80, laneCount: 5, startAgeYears: 45, stemsPerHa: 1000, seed: 6400303, speciesMix: 'ScotsPineSitkaTwoZone' }),
  hill: async (api) => ({ choice: 'custom', economyEnabled: false, confirmDiscardUnsaved: true,
    builder: { ...(await api('woodland/options')).builder.defaultRecipe, template: 'Rectangle', widthM: 60, depthM: 60, laneCount: 3,
      southWest: 0, southEast: 3, northEast: 12, northWest: 8, seed: 26, clearRacks: false, stockingStemsPerHectare: 900, startAgeYears: 25, edgeSeedTreeCount: 0 } }),
};
// at: 'middle' of the stand, [metres east of it, metres south of it as a negative], 'sitka' (one southern Sitka) or 'pair' (a Scots pine with a Sitka beside it).
const views = {
  s1: {
    default: null,
    overhead: { key: 'o' },
    'far-default': { at: 'middle', polarDeg: 52, azimuthDeg: 30, zoom: 0.45 },
    'far-overhead': { at: 'middle', polarDeg: 2, azimuthDeg: 0, zoom: 0.45 },
    low: { at: 'middle', polarDeg: 80, azimuthDeg: 20, zoom: 0.8 },
    'field-near': { at: [0, -24], polarDeg: 50, azimuthDeg: 10, zoom: 3 },
    'field-close': { at: [0, -20], polarDeg: 45, azimuthDeg: 25, zoom: 8 },
    'east-verge': { at: [10, 0], polarDeg: 60, azimuthDeg: 60, zoom: 2 },
    'sitka-close': { at: 'sitka', polarDeg: 65, azimuthDeg: 25, zoom: 6 },
  },
  pine: {
    default: null,
    overhead: { key: 'o' },
    normal: { at: 'pair', polarDeg: 60, azimuthDeg: 25, zoom: 2 },
    zoomed: { at: 'pair', polarDeg: 62, azimuthDeg: 25, zoom: 5 },
    close: { at: 'pair', polarDeg: 66, azimuthDeg: 25, zoom: 8 },
    'zoomed-overhead': { at: 'pair', polarDeg: 3, azimuthDeg: 0, zoom: 5 },
  },
  hill: { default: null, overhead: { key: 'o' }, low: { at: 'middle', polarDeg: 78, azimuthDeg: 200, zoom: 0.7 } },
}[scene];
const benchViews = { s1: ['default', 'field-near'], pine: ['default', 'zoomed'], hill: ['default'] }[scene];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const unityRunning = (editorToo) => {
  try { return execFileSync('pgrep', ['-f', editorToo ? 'CCF[.]x86_64|Editor/Unity ' : 'CCF[.]x86_64'], { encoding: 'utf8' }).trim() !== ''; } catch { return false; }
};
async function waitForQuiet(editorToo) {
  for (let i = 0; i < 180 && unityRunning(editorToo); i++) {
    if (i === 0) console.log('waiting: a Unity player is using the graphics card');
    await sleep(10000);
  }
  assert.ok(!unityRunning(editorToo), 'a Unity player was still running after 30 minutes');
}
let checks = 0;
const check = (ok, what) => { assert.ok(ok, what); checks++; console.log('ok', what); };
const quantile = (list, q) => { const s = list.slice().sort((a, b) => a - b); return Number(s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(2)); };

// Counts the bytes of every texture WebGL is given (mip chains included) and the renderer's name.
function probe() {
  const g = window.__gpu = { name: '', bytes: 0, csp: [], shown: null };
  document.addEventListener('securitypolicyviolation', (e) => g.csp.push(e.violatedDirective + ' ' + e.blockedURI));
  const gl = WebGL2RenderingContext.prototype;
  const held = new WeakMap(), bound = new WeakMap();
  const bind = gl.bindTexture, storage = gl.texStorage2D, image = gl.texImage2D, mip = gl.generateMipmap, drop = gl.deleteTexture;
  const set = (tex, n) => { if (!tex) return; g.bytes += n - (held.get(tex) || 0); held.set(tex, n); };
  const now = (ctx, target) => (bound.get(ctx) || {})[target >= 0x8515 && target <= 0x851A ? 0x8513 : target];
  gl.bindTexture = function (t, tex) { const b = bound.get(this) || {}; b[t] = tex; bound.set(this, b); return bind.call(this, t, tex); };
  gl.texStorage2D = function (t, levels, f, w, h) {
    let n = 0; for (let i = 0; i < levels; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i) * (f === 0x8229 || f === 0x8D48 ? 1 : 4);
    set(now(this, t), n); return storage.call(this, t, levels, f, w, h);
  };
  gl.texImage2D = function (...a) {
    if (a[1] === 0) { const s = a.length > 6 ? [a[3], a[4]] : [a[5]?.width || 0, a[5]?.height || 0]; set(now(this, a[0]), s[0] * s[1] * 4); }
    return image.apply(this, a);
  };
  gl.generateMipmap = function (t) { const tex = now(this, t); if (tex && !this.getTexParameter(t, 0x912F)) set(tex, Math.round((held.get(tex) || 0) * 4 / 3)); return mip.call(this, t); };
  gl.deleteTexture = function (tex) { set(tex, 0); return drop.call(this, tex); };
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) {
    const c = context.apply(this, a);
    if (a[0] === 'webgl2' && c && !g.name) { const e = c.getExtension('WEBGL_debug_renderer_info'); g.name = c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER); g.gl = c; }
    return c;
  };
}

async function run(build, round) {
  const shots = mode !== 'bench' && round === 0;
  const result = { build: build.label, round, scene, size };
  await waitForQuiet(!shots);
  process.env.UI_DLL = build.dll;
  await withFreshServer(async ({ baseUrl, url }) => {
    const api = async (path) => (await fetch(baseUrl + 'api/multi/' + path)).json();
    await seedStand(baseUrl, await stands[scene](api));
    const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
    try {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', (e) => errors.push('page ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error' || /WebGL|GL_|THREE/.test(m.text())) errors.push('console ' + m.text()); });
      page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname.split('/').pop()); });
      await page.addInitScript(probe);
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelector('#view25d-host canvas') && !document.querySelector('.view25d-veil'));
      result.openedMs = await page.evaluate(() => Math.round(performance.now()));
      const cdp = await page.context().newCDPSession(page);
      await dismissIntroOpening(cdp);
      await closeStartMenuToWoodland(cdp);
      await page.evaluate(async () => { window.__d = (await import(new URL('multi/map/view25d/adapter.js', location.href))).getActiveView25dDiagnostics; window.__s = await import(new URL('multi/store.js', location.href)); });
      await sleep(1200);
      result.gpu = await page.evaluate(() => window.__gpu.name);
      assert.ok(!/swiftshader|llvmpipe|software/i.test(result.gpu) && result.gpu, 'hardware WebGL, not ' + result.gpu);
      const species = await page.evaluate(() => window.__d().species.map((s) => [s.speciesId, s.renderPath]));
      check(species.every(([id, path]) => path === 'asset' || !['sitka-spruce', 'scots-pine'].includes(id)), build.label + ' Sitka and Scots pine draw their real models ' + JSON.stringify(species));

      const aim = (view) => page.evaluate(({ view, scene }) => {
        const d = window.__d(), areas = window.__s.state.view.areas;
        const pts = areas.flatMap((a) => a.trees.filter((t) => t.isLiving));
        const xs = pts.map((t) => t.xm), zs = pts.map((t) => t.zm);
        const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
        const half = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...zs) - Math.min(...zs)) / 2];
        let x = mid[0], y = 0, z = mid[1];
        if (view.at === 'sitka' || view.at === 'pair') {
          const pines = pts.filter((t) => window.__s.speciesOf(t.treeId) === (view.at === 'sitka' ? 'sitka-spruce' : 'scots-pine'));
          const others = pts.filter((t) => window.__s.speciesOf(t.treeId) === 'sitka-spruce');
          // The southernmost edge pine that has a Sitka closest beside it (east or west), so neither hides the other.
          const score = (p) => p.zm * 0.6 + (view.at === 'sitka' ? 0 : Math.min(...others.map((s) => Math.abs(Math.hypot(s.xm - p.xm, s.zm - p.zm) - 4) + Math.abs(s.zm - p.zm))));
          const p = pines.slice().sort((a, b) => score(a) - score(b))[0];
          const s = view.at === 'pair' ? others.slice().sort((a, b) => Math.hypot(a.xm - p.xm, a.zm - p.zm) - Math.hypot(b.xm - p.xm, b.zm - p.zm))[0] : p;
          x = (p.xm + s.xm) / 2; z = (p.zm + s.zm) / 2; y = (p.elevationM || 0) + p.heightM * 0.78;
        } else if (Array.isArray(view.at)) {
          // Metres outside the stand: positive x east of the east edge, negative z south of the south edge.
          x = view.at[0] > 0 ? mid[0] + half[0] + view.at[0] : mid[0]; z = view.at[1] < 0 ? mid[1] - half[1] + view.at[1] : mid[1];
        }
        d.frameWorldPoint(x, y, z, view);
      }, { view, scene });

      const press = async (key) => { await page.locator('#view25d-host').focus(); await page.keyboard.press(key); await sleep(900); };
      for (const [name, view] of Object.entries(views)) {
        const wanted = !only.length || only.includes(name);
        const timed = mode !== 'shots' && benchViews.includes(name);
        if (!wanted || (!shots && !timed)) continue;
        if (view?.key) await press(view.key);
        else if (view) await aim(view);
        await sleep(150);
        if (shots) await page.screenshot({ path: join(out, `${scene}-${name}-${size}-${build.label}.png`) });
        if (timed) {
          const times = await page.evaluate((n) => { const d = window.__d(); d.benchmarkFrames(15); return d.benchmarkFrames(n); }, frames);
          (result.frames ??= {})[name] = times;
        }
        if (view?.key) await press(view.key);
      }
      if (scene === 'pine' && round === 0) {
        await aim(views.zoomed);
        const picked = await page.evaluate(() => {
          const d = window.__d(), pines = window.__s.state.view.areas.flatMap((a) => a.trees.filter((t) => t.isLiving && window.__s.speciesOf(t.treeId) === 'scots-pine'));
          let seen = 0, right = 0;
          for (const t of pines) {
            const p = d.projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * 0.85, t.zm);
            if (document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') continue;
            seen++;
            if (d.hitTestClientPoint(p.clientX, p.clientY)?.treeId === t.treeId) right++;
          }
          return { seen, right };
        });
        check(picked.right > 0, `${build.label} pine crowns can be picked (${picked.right} of ${picked.seen} on screen; the rest stand behind another tree)`);
      }
      const end = await page.evaluate(() => ({ bytes: window.__gpu.bytes, csp: window.__gpu.csp, gl: window.__gpu.gl.getError(), lost: window.__gpu.gl.isContextLost() }));
      result.textureMB = Number((end.bytes / 1048576).toFixed(1));
      check(errors.length === 0 && end.csp.length === 0 && end.gl === 0 && !end.lost, `${build.label} no console, HTTP, CSP or WebGL errors ${JSON.stringify([errors, end.csp, end.gl])}`);
    } finally { await browser.close(); }
  }, { label: 'wave3', dll: build.dll });
  if (mode !== 'shots' && unityRunning(true)) return null;
  return result;
}

const results = [];
for (let round = 0; round < rounds; round++) for (const build of round % 2 ? builds.slice().reverse() : builds) {
  let result = null;
  for (let attempt = 0; attempt < 6 && !result; attempt++) result = await run(build, round);
  assert.ok(result, 'no quiet run in six attempts');
  results.push(result);
  const line = Object.entries(result.frames || {}).map(([k, t]) => `${k} median ${quantile(t, 0.5)} ms, 95% ${quantile(t, 0.95)} ms`).join('; ');
  console.log(`${build.label} ${scene} ${size} run ${round + 1}: opened ${result.openedMs} ms, textures ${result.textureMB} MB; ${line}`);
}
if (mode !== 'shots') {
  for (const { label } of builds) {
    const mine = results.filter((r) => r.build === label);
    const all = (name) => mine.flatMap((r) => r.frames[name]);
    console.log('SUMMARY', label, scene, size, JSON.stringify({ runs: mine.length, openedMs: quantile(mine.map((r) => r.openedMs), 0.5), textureMB: mine[0].textureMB,
      ...Object.fromEntries(benchViews.map((n) => [n, { median: quantile(all(n), 0.5), p95: quantile(all(n), 0.95), runMedians: mine.map((r) => quantile(r.frames[n], 0.5)) }])) }));
  }
  writeFileSync(join(out, `bench-${scene}-${size}.json`), JSON.stringify(results));
}
console.log(`PASS ${checks} checks on ${results[0].gpu}`);
