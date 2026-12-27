// Use the observed progress in fresh browser contexts. Never use the Builder testing switch as proof of earned access.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const [records, output] = process.argv.slice(2);
const progressKey = 'ccf.multi.tutorial.v1';
const unlockKey = 'ccf.multi.demo1.builder-unlock.v1';
const earned = 'scenario-1-complete';
const width = 1280, height = 720;
for (const [file, existing, complete] of [
  ['old-stage-4-complete.json', false, false],
  ['old-scenario-complete.json', false, true],
  ['old-scenario-complete.json', true, true],
]) {
  const name = existing ? 'both-keys' : complete ? 'completion-only' : 'partial';
  const seed = { [progressKey]: await readFile(join(records, file), 'utf8') };
  if (existing) seed[unlockKey] = earned;
  await withFreshServer(async ({ url }) => {
    assert.ok(!['34567','33767','43649','46593'].includes(new URL(url).port));
    const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
    try {
      const page = await browser.newPage({ viewport: { width, height } });
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      await page.addInitScript(values => {
        if (sessionStorage.seeded) return;
        sessionStorage.seeded = 'yes';
        for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
      }, seed);
      await page.goto(url);
      await throughIntroduction(page);
      const flag = () => page.evaluate(key => localStorage.getItem(key), unlockKey);
      const guided = page.locator('#start-guided');
      assert.equal((await guided.getAttribute('data-scenario-one')) === 'replay', complete);
      assert.equal(await flag(), complete ? earned : null);
      await page.screenshot({ path: join(output, '1280-replay-' + name + '.png') });
      console.log('PASS menu', name);
      await guided.click();
      await beginFromBriefing(page);
      await page.locator('[data-tutorial-step-id="look-around"]').waitFor({ timeout: 40000 });
      assert.equal(await flag(), complete ? earned : null);
      const lessons = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).lessons, progressKey);
      assert.equal(lessons['01-reading-releasing'].completed, false);
      assert.equal(lessons['s1-05-fifty-year-woodland'], undefined);
      assert.deepEqual(errors, []);
      console.log('PASS fresh start', name);
    } finally { await browser.close(); }
  }, { label: 'replay' });
}
