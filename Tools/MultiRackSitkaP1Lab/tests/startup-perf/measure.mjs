// Run from the lab with CHROME and PLAYWRIGHT (an existing playwright/index.mjs) set.
// Use the same probe against both Release builds. Only the small adapter response is instrumented.
import { prepare } from './stand.mjs';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));
const [out, count = 3, first = 0] = process.argv.slice(2);
await mkdir(out, { recursive: true });

function probe() {
  performance.setResourceTimingBufferSize(1000);
  const stats = window.stats = { build: 0, builds: 0, render: 0, draws: 0, images: 0 };
  const now = () => performance.now();
  function start() {
    stats.start ??= now();
    stats.images++;
    return () => { stats.end = now(); };
  }
  const decode = HTMLImageElement.prototype.decode;
  const textures = new WeakMap();
  HTMLImageElement.prototype.decode = function () {
    const done = textures.get(this);
    const promise = decode.call(this);
    return done ? promise.finally(done) : promise;
  };
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(value) {
    if (/^data:image\/(png|jpeg);/.test(value) && this.decoding === 'async') textures.set(this, start());
    src.set.call(this, value);
  } });
  const bitmap = window.createImageBitmap;
  window.createImageBitmap = (...args) => bitmap(...args).finally(start());
  window.measureBuild = fn => {
    const t = now();
    const result = fn();
    stats.build += now() - t;
    return result;
  };
  window.draw = (renderer, scene, camera, p) => {
    const t = now();
    renderer.render(scene, camera);
    if (stats.total) return;
    stats.firstDraw ??= now() - t;
    stats.draws++;
    stats.render += now() - t;
    const a = p.assets;
    stats.states = [a.treesState, a.pineState, p.hedgerow.state, p.hedgebank.state, p.pathsRoad.state, a.deadwoodPack.state, a.regenPack.state];
    if (!scene.getObjectByName('surround-hedgerow-trees') || !scene.getObjectByName('surround-hedgerow-banks') || !a.ready || !a.settled || stats.states.some(s => s === 'pending' || s === 'failed')) return;
    const gl = renderer.getContext();
    // Force queued uploads and the shadow + colour passes to finish on both builds.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    stats.total = now();
    stats.finalDraw = stats.total - t;
    stats.gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    stats.decode = stats.end - stats.start;
    const files = performance.getEntriesByType('resource').filter(r => /\/(geometry.js|paths-road.js|packs.js|[^/]+\.bin)$/.test(r.name));
    stats.files = files.map(r => [r.name.split('/').pop(), Math.round(r.startTime), Math.round(r.responseEnd), r.decodedBodySize]);
    stats.fetch = Math.max(...files.map(r => r.responseEnd)) - Math.min(...files.map(r => r.startTime));
    stats.bytes = files.reduce((n, r) => n + r.decodedBodySize, 0);
    stats.graph = stats.module - Math.min(...files.map(r => r.startTime));
  };
}

function instrument(js) {
  return 'window.stats.module = performance.now();\n' + js
    .replace('primitives = createSharedPrimitives();', 'primitives = window.measureBuild(() => createSharedPrimitives());')
    .replace('currentBuild = buildStandScene(frame, primitives);', 'window.stats.builds++; currentBuild = window.measureBuild(() => buildStandScene(frame, primitives));')
    .replace('    updateSurround(frame);', '    window.measureBuild(() => updateSurround(frame));')
    .replace('renderer.compile(scene, camera);', 'window.measureBuild(() => renderer.compile(scene, camera));')
    .replace('renderer.render(scene, camera);', 'window.draw(renderer, scene, camera, primitives);');
}

async function run({ baseUrl, url }, stand, width, i) {
  await prepare(baseUrl, stand === 'mixed');
  const height = width * 9 / 16;
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: chromiumLaunchArgs(width, height) });
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', r => errors.push(r.failure().errorText));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status()); });
    await page.addInitScript(probe);
    await page.route('**/map/view25d/adapter.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: instrument(await response.text()) });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.getElementById('intro-screen').close());
    await page.waitForFunction(() => window.stats.total, null, { timeout: 60000 }).catch(async e => {
      console.log(await page.evaluate(() => window.stats), errors);
      throw e;
    });
    await page.waitForTimeout(600);
    const result = await page.evaluate(() => window.stats);
    if (!i) await page.screenshot({ path: out + '/' + stand + width + '.png' });
    console.log(stand, width, result, errors);
    if (errors.length) throw Error('Browser errors');
    await writeFile(out + '/' + stand + width + '-' + i + '.json', JSON.stringify(result, null, 2));
  } finally { await browser.close(); }
}

for (const stand of ['scenario', 'mixed']) {
  for (const width of [1920, 1280]) {
    for (let i = Number(first); i < (width === 1920 ? Number(first) + Number(count) : 1); i++) await withFreshServer(s => run(s, stand, width, i));
  }
}
