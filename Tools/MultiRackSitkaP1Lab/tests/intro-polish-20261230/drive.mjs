import { quotes } from './intro.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
const mode = process.argv[2];
assert.ok(['before', 'intro', 'space', 'number', 'tag', 'canvas', 'keyboard', 'light'].includes(mode), 'choose a test route');
const output = process.env.CAPTURE;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, headless: true,
  args: chromiumLaunchArgs(1920, 1080) });
const size = width => ({ width, height: width * 9 / 16 });
async function run({ url }) {
  assert.ok(!['33767','43649','46593','34567'].includes(new URL(url).port));
  const page = await browser.newPage({ viewport: size(1920) });
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /WebGL.*(?:INVALID_|error|context lost)/i.test(m.text())) errors.push(m.text());
  });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status()); });
  const at = sel => page.locator(sel);
  const click = sel => at(sel).click();
  const step = id => at('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  const shot = async name => {
    if (!output) return;
    await settle();
    await page.screenshot({path: join(output, name + '-' + page.viewportSize().height + 'p.png')});
  };
  const both = async name => {
    for (const w of [1280,1920]) {
      await page.setViewportSize(size(w));
      await shot(name);
    }
  };
  try {
    await page.goto(url);
    await throughIntroduction(page, { onPage: async n => {
      if (mode === 'intro' && n === 0) await quotes(page, '#intro-screen', shot);
      if (n === 2) {
        await at('[data-intro-art="2"]').evaluate(img => img.decode());
        await both(mode === 'before' ? 'before2' : 'after2');
      }
    }});
    if (mode === 'before') return;
    if (mode === 'intro') {
      await page.evaluate(async () => {
        document.querySelector('#start-menu').hidden = true;
        (await import('./multi/intro/intro.js')).showLoadingScreen('Opening the woodland in 3D…', 'walk');
        document.querySelector('#walk-dialog').showModal();
      });
      return await quotes(page, '#opening-veil', shot);
    }
    await click('#start-guided');
    await beginFromBriefing(page);
    await at('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await step('look-around');
    if (mode === 'light') return await (await import('./brightness.mjs')).brightness(page, output);
    await click('#view25d-overhead');
    await step('crop');
    await click('#tutorial-find-example');
    await click('#crop-button');
    await step('mark');
    await (await import('./rivals.mjs')).rivals(page, mode, both, step);
  } finally {
    if (!['before', 'intro'].includes(mode)) {
      const count = await page.evaluate(async () =>
        (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics()?.webglErrors);
      if (count !== 0) errors.push('WebGL error count ' + count);
    }
    await page.close();
    assert.deepEqual(errors, []);
    console.log('zero console, WebGL or HTTP errors');
  }
}
try { await withFreshServer(run); } finally { await browser.close(); }
