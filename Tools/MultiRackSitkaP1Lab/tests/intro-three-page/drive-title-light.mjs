// Run with PLAYWRIGHT_MODULE pointing at playwright-core. Hold the module and then the painting
// to expose the first two frames even on a fast local server.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const out = process.argv[2];
await mkdir(out, { recursive: true });

// The right-hand trees are clear of both text shades and all controls at 16:9.
async function treeBrightness(page, png) {
  return page.evaluate(async data => {
    const source = new Image();
    source.src = 'data:image/png;base64,' + data;
    await source.decode();
    const canvas = document.createElement('canvas');
    const w = canvas.width = innerWidth;
    canvas.height = innerHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(.88 * w, .28 * w, .10 * w, .145 * w).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
    return sum / (pixels.length * .75);
  }, png.toString('base64'));
}

await withFreshServer(async ({ url }) => {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(1920, 1080) });
  try {
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      const shot = name => page.screenshot({ path: join(out, width + '-' + name + '.png') });
      const script = Promise.withResolvers(), painting = Promise.withResolvers();
      await page.route('**/multi/main.js', async route => { await script.promise; await route.continue(); });
      await page.route('**/*page-0-title*.webp', async route => { await painting.promise; await route.continue(); });
      await page.goto(url, { waitUntil: 'commit' });
      await page.locator('#opening-veil-status').waitFor();
      assert.ok(await treeBrightness(page, await shot('first')) < 60, 'dark first paint');
      script.resolve();
      const art = page.locator('#intro-screen .title-screen .art');
      await page.locator('#intro-screen[open] .title0').waitFor();
      assert.ok(await treeBrightness(page, await shot('loading')) < 60, 'dark fallback before the painting');
      painting.resolve();
      await page.waitForFunction(() => document.querySelector('#intro-screen .art').naturalWidth > 0);
      assert.ok(await treeBrightness(page, await shot('fade')) < 60, 'no light flash during the fade');
      await page.waitForFunction(() => document.querySelector('#intro-progress-label').textContent === 'Ready'
        && getComputedStyle(document.querySelector('#intro-screen .art')).opacity === '1');
      await page.evaluate(() => document.fonts.ready);
      const title = await treeBrightness(page, await shot('title'));
      assert.ok(title > 30 && title < 41, 'clear title painting, neither blank nor washed out: ' + title);
      assert.equal(await page.locator('#intro-screen .title0').evaluate(el => getComputedStyle(el).filter), 'none');
      assert.ok(await page.locator('#intro-screen .title-screen button').isVisible());
      const filter = await art.evaluate(img => getComputedStyle(img).filter);
      await page.evaluate(async () => {
        document.querySelector('#intro-screen').close();
        (await import('./multi/intro/intro.js')).showLoadingScreen('Loading the simulator…', 'walk');
      });
      const copy = page.locator('#opening-veil .art');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#opening-veil .art')).opacity === '1');
      const walk = await treeBrightness(page, await shot('walk'));
      assert.ok(Math.abs(title - walk) < 1, 'same painting during the walk transition');
      assert.equal(await copy.evaluate(img => getComputedStyle(img).filter), filter);
      await page.close();
      console.log('PASS', width, { title, walk, filter });
    }
  } finally { await browser.close(); }
});
