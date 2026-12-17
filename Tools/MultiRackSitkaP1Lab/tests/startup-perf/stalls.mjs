// Fresh Scenario 1 per action. Measure browser long tasks from the action through the settled draw.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { prepare } from './stand.mjs';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));
const [out, ...modes] = process.argv.slice(2);
await mkdir(out, { recursive: true });

async function run(mode, { baseUrl, url }) {
  await prepare(baseUrl, false);
  const viewport = { width: 1280, height: 720 };
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: chromiumLaunchArgs(viewport.width, viewport.height) });
  try {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => errors.push(r.failure().errorText));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status()); });
    await page.route('**/map/view25d/adapter.js', async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('activeInstance = api;', `activeInstance = api;
        window.view = api;
        window.currentFrame = () => lastFrame;
        window.settled = () => primitives?.assets.settled && primitives.assets.ready &&
          primitives.hedgerow.ready && primitives.hedgebank.ready && primitives.pathsRoad.ready;`);
      await route.fulfill({ response, body });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.getElementById('intro-screen').close());
    await page.waitForFunction(() => window.settled?.() && !document.querySelector('.view25d-veil'), null, { timeout: 60000 });
    await page.waitForTimeout(600);
    await page.evaluate(mode => {
      const gl = document.querySelector('.view25d-canvas').getContext('webgl2');
      window.stats = { gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL), tasks: [] };
      let previous = performance.now();
      stats.maxGap = 0;
      const timer = setInterval(() => {
        const now = performance.now();
        stats.maxGap = Math.max(stats.maxGap, now - previous);
        previous = now;
      }, 4);
      window.stopProbe = () => { clearInterval(timer); observer.disconnect(); return stats; };
      const observer = new PerformanceObserver(list => {
        for (const e of list.getEntries()) stats.tasks.push(e.duration);
      });
      observer.observe({ type: 'longtask' });
      if (mode === 'undergrowth') {
        document.querySelector('[data-overlay-choice="undergrowth"]').click();
        return;
      }
      const frame = currentFrame();
      const areas = frame.visibleAreas.map((a, i) => {
        if (i) return a;
        if (mode === 'plant') return { ...a, planted: [{ juvenileId: 'new', u: 0.5, v: 0.5, speciesId: 'scots-pine', heightM: 1.5 }] };
        const first = a.items.find(t => t.status === 'Living');
        return { ...a, items: a.items.map(t => t === first ? { ...t, speciesId: 'scots-pine' } : t) };
      });
      view.render({ ...frame, visibleAreas: areas, activeArea: areas.find(a => a.areaId === frame.areaId), sceneRevision: mode });
    }, mode);
    await page.waitForFunction(mode => {
      if (document.querySelector('.view25d-veil')) return false;
      const d = view.getDiagnostics();
      const r = d.workshop.regen;
      if (mode === 'undergrowth') return r.undergrowth.bramble + r.undergrowth.bracken > 0;
      if (mode === 'plant') return r.saplings['sapling-pine'] > 0;
      return d.assets.treeLayer.bySpecies['scots-pine']?.drawnBatches > 0;
    }, mode);
    await page.waitForTimeout(600);
    const result = await page.evaluate(() => stopProbe());
    assert.deepEqual(errors, []);
    console.log(mode, result);
    await writeFile(out + '/' + mode + '.json', JSON.stringify(result, null, 2));
    await page.screenshot({ path: out + '/' + mode + '.png' });
  } finally { await browser.close(); }
}

for (const mode of modes.length ? modes : ['undergrowth', 'plant', 'pine']) await withFreshServer(server => run(mode, server));
