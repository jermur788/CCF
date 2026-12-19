// Exercise the mounted page, including its unavailable-view handler. Only this test exposes the renderer.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { prepare } from './stand.mjs';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));

function inject(mode) {
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const gl = context.apply(this, args);
    if (args[0] === 'webgl2' && gl && !window.gpu) {
      window.gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    }
    return gl;
  };
  const request = window.fetch;
  const timer = window.setTimeout;
  window.attempts = 0;
  window.veils = 0;
  new MutationObserver(records => {
    for (const r of records) for (const n of r.addedNodes) if (n.matches?.('.view25d-veil')) veils++;
  }).observe(document, { childList: true, subtree: true });
  window.fetch = async (url, opts) => {
    const file = String(url).split('/').pop();
    if (file === 'ground.bin' && mode === 'hung') return new Promise(() => {});
    if (file === 'ground.bin' && ['fatal', 'camera', 'first'].includes(mode)) {
      await new Promise(resolve => { window.release = resolve; });
      if (mode === 'fatal') return new Response(null, { status: 503 });
    }
    if (file === 'pine.bin' && mode === 'stale') {
      await new Promise(resolve => { window.release = resolve; });
      return new Response(null, { status: 503 });
    }
    if (file === 'regen.bin' && ++window.attempts === 1) {
      if (mode === 'inspection') await new Promise(resolve => { window.release = resolve; });
      if (mode === 'timeout') return new Promise(() => {});
      if (['later', 'first'].includes(mode)) return new Response(null, { status: 503 });
    }
    return request(url, opts);
  };
  if (mode === 'draw') {
    // Deliver the expired timer after the first synchronous draw, ahead of the first fence poll.
    const fence = WebGL2RenderingContext.prototype.fenceSync;
    const clear = window.clearTimeout;
    const deadlines = new Map();
    window.setTimeout = (fn, ms, ...args) => {
      const id = timer(fn, ms, ...args);
      if (ms === 30000) deadlines.set(id, fn);
      return id;
    };
    window.clearTimeout = id => { deadlines.delete(id); clear(id); };
    WebGL2RenderingContext.prototype.fenceSync = function (...args) {
      window.drawn = true;
      queueMicrotask(() => { for (const fn of [...deadlines.values()]) fn(); });
      return fence.apply(this, args);
    };
  }
  if (mode === 'hung') window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 30000 ? 1200 : ms, ...args);
  if (mode === 'decode') {
    const bitmap = window.createImageBitmap;
    window.createImageBitmap = (blob, opts) => blob.size === 571879 ? Promise.reject(Error('forced decode failure')) : bitmap(blob, opts);
  }
  if (mode === 'fence') WebGL2RenderingContext.prototype.clientWaitSync = function () { return this.WAIT_FAILED; };
  if (mode === 'fallback') {
    window.createImageBitmap = undefined;
    HTMLImageElement.prototype.decode = async () => { throw Error('rejected after load'); };
  }
  if (mode === 'remount') {
    const bitmap = window.createImageBitmap;
    window.createImageBitmap = async (blob, options) => {
      // Hold the Sitka foliage atlas while a second mount asks only for broadleaves.
      if (blob.size === 6649586) await new Promise(resolve => { window.release = resolve; });
      return bitmap(blob, options);
    };
  }
  window.change = kind => {
    const areas = frame.visibleAreas.map(a => kind === 'regen'
      ? { ...a, planted: [{ juvenileId: 'new', u: 0.5, v: 0.5, speciesId: 'beech', heightM: 1 }] }
      : { ...a, items: a.items.map(t => ({ ...t, speciesId: kind })) });
    return { ...frame, visibleAreas: areas, activeArea: areas[0], sceneRevision: kind };
  };
}

async function check(page, url, mode) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push(r.failure().errorText));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status()); });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(inject, mode);
  await page.route('**/map/view25d/adapter.js', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('activeInstance = api;', `activeInstance = api;
      window.testView = api;
      window.frame = lastFrame;
      window.solids = () => {
        const list = [];
        scene.traverse(o => {
          if (/^inspection-solid:/.test(o.material?.name)) list.push(/foliage/.test(o.material.name) ? 'leaves' : o.material.opacity);
        });
        return [...new Set(list)];
      };`);
    await route.fulfill({ response, body });
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.getElementById('intro-screen').close());
  await page.waitForFunction(() => window.frame);
  const settle = () => page.locator('.view25d-veil').waitFor({ state: 'detached' });
  const canvas = page.locator('.view25d-canvas');
  if (['fatal', 'camera', 'first', 'remount'].includes(mode)) {
    await page.waitForFunction(() => window.release);
    if (mode === 'fatal') await canvas.focus();
    if (mode === 'camera') {
      await page.keyboard.press('e');
      await page.evaluate(() => document.getElementById('zoom-in').click());
    }
    if (mode === 'first') await page.evaluate(() => testView.render(change('regen')));
    if (mode === 'remount') {
      await page.evaluate(() => {
        const initialFrame = change('beech');
        testView.destroy();
        testView.mount(document.querySelector('#view25d-host'), { initialFrame });
      });
    } else await page.evaluate(() => release());
  }
  await settle();
  const fatal = { fatal: /ground.*503/, fence: /WebGL fence/, hung: /timed out/, decode: /forced decode failure/ };
  if (fatal[mode]) {
    assert.equal(await page.locator('#view25d-notice').isVisible(), true);
    assert.equal(await page.locator('#zoom-fit').isDisabled(), true);
    if (mode === 'fatal') assert.equal(await page.evaluate(() => document.activeElement.id), 'view25d-notice');
    assert.match(await page.locator('#view25d-notice').textContent(), /Reload/);
    assert.match(errors.shift() || '', fatal[mode]);
  } else {
    assert.equal(await canvas.count(), 1, 'initial view lost');
    if (mode === 'remount') {
      assert.equal(await page.evaluate(() => {
        testView.render(change('sitka-spruce'));
        return testView.getDiagnostics().species.find(s => s.speciesId === 'sitka-spruce').renderPath;
      }), 'hidden');
      assert.equal(await page.locator('.view25d-veil').count(), 1, 'cover missing Sitka foliage');
      await page.evaluate(() => release());
      await settle();
      await page.waitForFunction(() => testView.getDiagnostics().sitka.draws === 'pass7');
      assert.ok(await page.evaluate(() => testView.getDiagnostics().assets.treeLayer.bySpecies['sitka-spruce'].drawnBatches > 0));
    }
    if (mode === 'draw') assert.equal(await page.evaluate(() => window.drawn), true);
    if (mode === 'camera') {
      const [actual, expected] = await page.evaluate(() => {
        const actual = testView.getDiagnostics().camera;
        testView.setCamera({ kind: 'fit' });
        testView.focusArea(frame.visibleAreas[1].areaId);
        testView.setCamera({ kind: 'zoom', step: 1 });
        return [actual, testView.getDiagnostics().camera];
      });
      assert.equal(expected.zoom, 1.25);
      assert.deepEqual(actual, expected);
    }
    if (mode === 'inspection') {
      await page.evaluate(async () => {
        document.getElementById('view25d-crown-opacity').click();
        const { buildTurntableModel } = await import(new URL('multi/map/view25d/turntable.js', location.href));
        const model = buildTurntableModel({ racks: frame.visibleAreas }, frame.visibleAreas[0].items.find(t => t.status === 'Living').treeId);
        if (!testView.openCropInspection({ model, reducedMotion: true })) throw Error('inspection failed');
      });
      assert.deepEqual(await page.evaluate(() => solids()), [1]);
      await page.evaluate(() => testView.render(change('regen')));
      await page.waitForFunction(() => window.release);
      assert.equal(await page.locator('.view25d-veil').count(), 0);
      assert.ok(await page.evaluate(() => {
        const before = testView.getDiagnostics().camera.zoom;
        testView.setCamera({ kind: 'zoom', step: 1 });
        return testView.getCropInspectionState().active && testView.getDiagnostics().camera.zoom !== before;
      }));
      await page.evaluate(() => release());
      await page.waitForFunction(() => testView.getDiagnostics().workshop.regen.state === 'ready');
      assert.deepEqual(await page.evaluate(() => solids()), [1]);
    }
    if (mode === 'stale') {
      await page.evaluate(() => testView.render(change('scots-pine')));
      await page.waitForFunction(() => window.release);
      assert.equal(await page.locator('.view25d-veil').count(), 1, 'cover pending pine');
      await page.evaluate(() => { testView.render(frame); release(); });
      await settle();
      assert.equal(await canvas.count(), 1, 'return to Sitka lost');
      assert.ok(await page.evaluate(() => testView.getDiagnostics().assets.treeLayer.bySpecies['sitka-spruce'].drawnBatches > 0));
      assert.match(errors.shift() || '', /pine/);
    }
    if (['first', 'later', 'timeout'].includes(mode)) {
      const camera = await page.evaluate(() => testView.getDiagnostics().camera);
      if (mode !== 'first') await page.evaluate(timeout => {
        if (timeout) {
          const timer = window.setTimeout;
          window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 30000 ? 500 : ms, ...args);
        }
        testView.render(change('regen'));
      }, mode === 'timeout');
      await page.waitForFunction(() => testView.getDiagnostics().workshop.regen.state === 'unavailable');
      assert.equal(await canvas.count(), 1, 'fallback view lost');
      assert.equal(await page.evaluate(() => testView.getDiagnostics().workshop.regen.state), 'unavailable');
      assert.equal(await page.evaluate(() => {
        for (let i = 0; i < 5; i++) testView.render(change('regen'));
        return attempts;
      }), 1);
      await page.waitForFunction(() => attempts === 2 && testView.getDiagnostics().workshop.regen.state === 'ready');
      assert.equal(await page.locator('#view25d-notice').isVisible(), false);
      assert.deepEqual(await page.evaluate(() => testView.getDiagnostics().camera), camera);
      assert.ok(await page.evaluate(() => testView.getDiagnostics().workshop.regen.saplings['sapling-beech'] > 0));
      assert.match(errors.shift() || '', /regen/);
    }
  }
  // A new living species gets one extra cover. Optional packs keep the stand visible.
  const mounts = mode === 'remount' ? 2 : 1;
  const switches = mode === 'remount' || mode === 'stale' ? 1 : 0;
  assert.equal(await page.evaluate(() => veils), mounts + switches);
  assert.deepEqual(errors, []);
}

await withFreshServer(async ({ baseUrl, url }) => {
  await prepare(baseUrl, false);
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: chromiumLaunchArgs(1280, 720) });
  try {
    for (const mode of ['fatal', 'hung', 'decode', 'fence', 'draw', 'camera', 'inspection', 'stale', 'first', 'later', 'timeout', 'fallback', 'remount']) {
      if (process.argv.length > 2 && !process.argv.includes(mode)) continue;
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
      page.setDefaultTimeout(15000);
      try {
        await check(page, url, mode);
        console.log('PASS', mode, await page.evaluate(() => window.gpu));
      } catch (error) {
        console.error('FAIL', mode, error);
        process.exitCode = 1;
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
});
