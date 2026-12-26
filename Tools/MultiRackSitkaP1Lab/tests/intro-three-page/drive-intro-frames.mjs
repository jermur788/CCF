// After a Release UI build: PLAYWRIGHT_MODULE=<playwright-core> node tests/intro-three-page/drive-intro-frames.mjs [output-dir]
// CDP records composited frames, including ones between a click and the next Playwright screenshot.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const output = process.argv[2];
if (output) await mkdir(output, { recursive: true });

const next = '[data-intro-next]:visible';
const menu = '[data-intro-begin]';
const steps = [
  [next, 1], [next, 2], ['[data-intro-back]', 1], ['Escape', 0],
  [next, 1], [next, 2], [menu, 4], ['#start-guided', 3], ['[data-briefing-back]', 4],
  ['#start-replay-intro', 0], [next, 1], [next, 2], [menu, 4], ['#start-guided', 3], ['Escape', 4],
];

// A tiny colour swatch travels with each page's text. Read it from the frame itself so a delayed frame
// is always tested against its own painting, even when several clicks arrive close together.
function markPages() {
  const pages = [...document.querySelectorAll('[data-intro-page]'), document.querySelector('#start-menu')];
  pages.forEach((page, index) => {
    const tag = document.createElement('span');
    Object.assign(tag.style, { position: 'absolute', top: 0, left: 0, width: '3%', height: '5%',
      zIndex: 100, pointerEvents: 'none', background: ['red', 'lime', 'blue', 'yellow', 'magenta'][index] });
    page.append(tag);
  });
}

async function inspectFrames(frames) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 90;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const strip = () => ctx.getImageData(0, 42, 160, 9).data.filter((_, i) => i % 4 !== 3);
  ctx.imageSmoothingQuality = 'high';
  const samples = [];
  for (const data of frames) {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + data;
    await img.decode();
    ctx.drawImage(img, 0, 0, 160, 90);
    const [r, g, b] = ctx.getImageData(2, 2, 1, 1).data;
    const id = [4, 2, 1, 6, 5].indexOf((r > 128 ? 4 : 0) + (g > 128 ? 2 : 0) + (b > 128 ? 1 : 0));
    // The middle strip has no text on any of the three painted pages.
    const pixels = strip();
    const mean = pixels.reduce((sum, v) => sum + v, 0) / pixels.length;
    samples.push({ id, pixels, mean });
  }
  // Use the actual artwork as the reference. The filtered title and overlaid menu use their settled frames.
  const art = {};
  for (const id of [1, 2, 3]) {
    const image = document.querySelector('[data-intro-art="' + id + '"]');
    await image.decode();
    ctx.drawImage(image, 0, 0, 160, 90);
    art[id] = strip();
  }
  const start = samples.findIndex(s => s.id > 0); // skip the initial title fade
  return samples.slice(start).map(({ id, pixels, mean }, i) => {
    const ref = art[id] || samples.findLast(s => s.id === id).pixels;
    const delta = pixels.reduce((sum, v, j) => sum + Math.abs(v - ref[j]), 0) / pixels.length;
    return { id, frame: i + start, mean: Math.round(mean), delta: Math.round(delta) };
  });
}

async function record(browser, url, width, height, pause, rate) {
  const page = await browser.newPage({ viewport: { width, height } });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ sessionId, data }) => {
    frames.push(data);
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  const label = width + '-' + pause + 'ms-' + rate + 'x';
  try {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await page.goto(url);
    await page.locator('#intro-screen[open]').waitFor();
    await page.evaluate(markPages);
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 640, maxHeight: 360, everyNthFrame: 1 });
    for (const [action, id] of steps) {
      if (pause) await page.waitForTimeout(pause);
      if (action === 'Escape') await page.keyboard.press(action);
      else await page.locator(action).click();
      const focus = ['[data-intro-next]', '[data-intro-next]', '[data-intro-begin]', '[data-briefing-begin]', '#start-guided'][id];
      assert(await page.locator(focus + ':focus').count(), label + ' focus after ' + action);
      // Leave enough time for a compositor frame even on the fast path.
      await page.waitForTimeout(100);
    }
    await cdp.send('Page.stopScreencast');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const samples = await page.evaluate(inspectFrames, frames);
    const changes = samples.filter((s, i) => s.id !== samples[i - 1]?.id);
    const bad = samples.filter(s => s.id < 0 || s.mean > 185 || s.mean < 20 || s.delta > 12);
    console.log(label, 'changes', changes.length, 'frames', samples.length, 'max delta', Math.max(...samples.map(s => s.delta)),
      'bad', bad.length, bad.slice(0, 4));
    if (output) {
      for (const s of [...changes, ...bad]) {
        await writeFile(join(output, label + '-' + s.frame + '-page' + s.id + '.jpg'), Buffer.from(frames[s.frame], 'base64'));
      }
    }
    assert.deepEqual(changes.map(s => s.id), steps.map(([, id]) => id), 'every destination was painted in order');
    if (bad.length) process.exitCode = 1;
  } finally { await page.close(); }
}

await withFreshServer(async ({ url }) => {
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(1920, 1080) });
  try {
    for (const [width, height] of [[1280, 720], [1920, 1080]]) {
      for (const [pause, rate] of [[0, 1], [500, 1], [0, 4]]) await record(browser, url, width, height, pause, rate);
    }
  } finally { await browser.close(); }
});
