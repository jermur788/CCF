// Same environment as measure.mjs, with a scratch output directory as the sole argument.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { prepare } from './stand.mjs';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));
const out = process.argv[2];
await mkdir(out, { recursive: true });

function inject(mode) {
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const gl = context.apply(this, args);
    if (args[0] === 'webgl2' && gl && !window.gpu) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      window.gpu = gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL || gl.RENDERER);
    }
    return gl;
  };
  const fetchBytes = window.fetch;
  const timer = window.setTimeout;
  if (mode === 'timeout') window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 30000 ? 1200 : ms, ...args);
  if (mode === 'fallback') window.createImageBitmap = undefined;
  if (mode === 'decode') window.createImageBitmap = () => Promise.reject(new Error('forced decode failure'));
  window.events = [];
  window.packs = [];
  window.fetch = async (url, opts) => {
    if (String(url).endsWith('.bin')) {
      const file = String(url).split('/').pop();
      packs.push(file);
      if (mode === 'fetch') return new Response(null, { status: 503 });
      if (mode === 'lost' || mode === 'timeout') return new Promise(() => {});
      if (mode === 'switch' && ['sitka-spruce.bin', 'pine.bin'].includes(file)) {
        await new Promise(resolve => { window.release = resolve; });
      }
    }
    return fetchBytes(url, opts);
  };
  const host = () => document.querySelector('#view25d-host');
  const veil = () => host()?.querySelector('.view25d-veil');
  const wait = WebGL2RenderingContext.prototype.clientWaitSync;
  WebGL2RenderingContext.prototype.clientWaitSync = function (...args) {
    const status = wait.apply(this, args);
    if (status === this.CONDITION_SATISFIED || status === this.ALREADY_SIGNALED) events.push('gpu');
    return status;
  };
  new MutationObserver(records => {
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.matches?.('.view25d-canvas')) events.push(veil() ? 'covered' : 'exposed');
        if (n.matches?.('.view25d-veil')) events.push('veil');
      }
      if (r.attributeName === 'aria-hidden' && r.target.matches('.view25d-veil')) events.push('fade');
      for (const n of r.removedNodes) if (n.matches?.('.view25d-veil')) events.push('removed');
    }
  }).observe(document, { subtree: true, childList: true, attributeFilter: ['aria-hidden'] });
}

async function check(mode, width, { baseUrl, url }) {
  await prepare(baseUrl, false);
  const height = width * 9 / 16;
  const browser = await chromium.launch({ executablePath: process.env.CHROME,
    args: chromiumLaunchArgs(width, height, { noWebgl: mode === 'disabled' }) });
  try {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: mode === 'fallback' ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => errors.push(r.failure().errorText));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status()); });
    await page.addInitScript(inject, mode);
    if (mode === 'switch') {
      // Only the test can feed another MapFrame directly, without changing simulation state.
      await page.route('**/map/view25d/adapter.js', async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace('activeInstance = api;', 'activeInstance = api; window.testView = api; window.frame = lastFrame;');
        await route.fulfill({ response, body });
      });
    }
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.getElementById('intro-screen').close());
    const notice = page.locator('#view25d-notice');
    const veil = page.locator('.view25d-veil');
    if (mode === 'lost') {
      await veil.waitFor();
      await page.evaluate(() => document.querySelector('.view25d-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    }
    if (mode === 'switch' || mode === 'fallback') {
      await veil.waitFor();
      assert.equal(await veil.evaluate(v => getComputedStyle(v).transitionDuration), mode === 'fallback' ? '0s' : '0.2s');
      if (mode === 'switch') {
        await page.waitForFunction(() => window.release);
        await page.screenshot({ path: out + '/veil' + width + '.png' });
        assert.deepEqual(await page.evaluate(() => events), ['covered', 'veil']);
        await page.evaluate(() => { release(); window.release = null; });
      }
      await veil.waitFor({ state: 'detached' });
      assert.equal(await notice.isVisible(), false);
      assert.deepEqual(await page.evaluate(() => events), ['covered', 'veil', 'gpu', 'fade', 'removed']);
      assert.equal(await page.evaluate(() => packs.some(f => /^(pine|regen|deadwood)\./.test(f))), false);
      if (mode === 'switch') {
        await page.evaluate(() => {
          const before = testView.getDiagnostics();
          testView.setCamera({ kind: 'pan', east: 1 });
          const after = testView.getDiagnostics();
          if (before.camera.target[0] === after.camera.target[0]) throw Error('First pan did not move');
          window.firstPan = [before.programs, after.programs, before.memory.textures, after.memory.textures];
          const areas = frame.visibleAreas.map(a => ({ ...a, items: a.items.map(t => ({ ...t, speciesId: 'scots-pine' })) }));
          testView.render({ ...frame, visibleAreas: areas, activeArea: areas[0], sceneRevision: 'pine' });
        });
        await page.waitForFunction(() => window.release);
        assert.equal(await veil.isVisible(), true);
        await page.evaluate(() => release());
        await veil.waitFor({ state: 'detached' });
        assert.deepEqual(await page.evaluate(() => events.slice(-4)), ['veil', 'gpu', 'fade', 'removed']);
        assert.equal(await page.evaluate(() => testView.getDiagnostics().assets.treeLayer.bySpecies['scots-pine'].drawnBatches > 0), true);
        // Exercise the first deadwood and regeneration records together. The original
        // Sitka frame must still be usable immediately after the new packs are ready.
        await page.evaluate(() => {
          const areas = frame.visibleAreas.map(a => ({
            ...a,
            planted: [{ juvenileId: 'new', u: 0.5, v: 0.5, speciesId: 'beech', heightM: 1 }],
            items: a.items.map((t, i) => i ? t : { ...t, status: 'Felled' }),
          }));
          testView.render({ ...frame, visibleAreas: areas, activeArea: areas[0], sceneRevision: 'stumps' });
        });
        await veil.waitFor({ state: 'detached' });
        assert.deepEqual(await page.evaluate(() => events.slice(-4)), ['veil', 'gpu', 'fade', 'removed']);
        assert.equal(await page.evaluate(() => {
          const { deadwood, regen } = testView.getDiagnostics().workshop;
          return deadwood.stumps.conifer > 0 && regen.saplings['sapling-beech'] > 0;
        }), true);
        await page.evaluate(() => testView.render(frame));
        assert.equal(await veil.count(), 0);
        assert.equal(await page.evaluate(() => packs.length === new Set(packs).size), true);
      }
    } else {
      await notice.waitFor();
      assert.equal(await veil.count(), 0);
      assert.match(await notice.textContent(), mode === 'disabled' || mode === 'lost' ? /WebGL2/ : /Reload/);
    }
    if (mode === 'fallback') await page.screenshot({ path: out + '/fallback.png' });
    assert.deepEqual(errors, []);
    console.log('PASS', mode, width, await page.evaluate(() => ({ gpu: window.gpu, firstPan: window.firstPan, events })));
  } finally { await browser.close(); }
}

for (const mode of ['switch', 'fallback', 'lost', 'disabled', 'fetch', 'decode', 'timeout']) {
  for (const width of mode === 'switch' ? [1920, 1280] : [1280]) {
    await withFreshServer(server => check(mode, width, server));
  }
}
