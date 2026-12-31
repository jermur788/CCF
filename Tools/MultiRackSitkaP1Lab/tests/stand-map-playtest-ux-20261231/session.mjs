import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';

export const output = process.env.CCF_TEST_OUTPUT || join(homedir(), 'ccf-scratch', 'smux-proof-20261231');
export const settle = page => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
});
export const idle = page => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
export const plan = '#side [data-pane-button="plan"]';
export async function fresh(work, prepare = async () => {}, pauseLesson = true) {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  await mkdir(output, {recursive:true});
  const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROMIUM,
    args:chromiumLaunchArgs(1920,1080) });
  try {
    await withFreshServer(async ({url}) => {
      assert.ok(!['33767','43649','46593','34567'].includes(new URL(url).port));
      const page = await browser.newPage({ viewport:{width:1920,height:1080} });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      try {
        await prepare(page);
        await page.goto(url);
        await throughIntroduction(page);
        await page.click('#start-guided');
        await beginFromBriefing(page);
        await page.locator('#opening-veil').waitFor({state:'hidden',timeout:45000});
        await page.evaluate(async () => {
          window.store = await import('./multi/store.js');
          window.api = await import('./multi/api.js');
        });
        await page.click('#view25d-overhead');
        if (pauseLesson) {
          await page.click('#tutorial-dock-lessons');
          await page.click('#tutorial-menu-pause');
        }
        await idle(page);
        await work(page);
        assert.deepEqual(errors, []);
      } finally {
        if (errors.length) console.log(errors);
        await page.close();
      }
    });
  } finally { await browser.close(); }
}

export async function add(page, n) {
  await page.evaluate(async count => {
    const rack = store.state.view.areas[0];
    const trees = rack.trees.filter(t => t.isLiving).slice(0,count);
    let fence = api.currentFence();
    for (const tree of trees) {
      const result = await api.call('api/multi/pending/add', { fence, areaId:rack.areaId,
        treeId:tree.treeId, reason:'Thinning', replyMode:'delta' });
      if (result.kind !== 'ok') throw Error(JSON.stringify(result.payload?.refusal || result.kind));
      fence = api.fenceOfReply(result.payload);
    }
    const result = await api.call('api/multi/view');
    if (!api.applyPayload(result.payload,false)) throw Error('Read failed');
  }, n);
  assert.equal(await page.evaluate(() => store.state.view.pending.length), n);
  await page.click(plan);
  await idle(page);
  await settle(page);
}
