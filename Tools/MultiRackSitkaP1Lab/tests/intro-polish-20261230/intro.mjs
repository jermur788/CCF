import assert from 'node:assert/strict';
import { throughIntroduction, beginFromBriefing } from '../shared/opening-flow.mjs';
import { FORESTRY_QUOTES } from '../../src/Ui/multi/forestry-quotes.js';
import { POCKET_OBJECTIVE } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

export async function quotes(page, root, shot) {
  const block = page.locator(root + ' .forestry-quote');
  await block.waitFor();
  await page.locator(root + ' .title-screen img').evaluate(img => img.decode());
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
  });
  const longest = FORESTRY_QUOTES.reduce((a, b) => a.text.length >= b.text.length ? a : b);
  const original = await block.locator('blockquote').textContent();
  assert.ok(FORESTRY_QUOTES.some(q => q.text === original));
  for (const width of [1920,1280]) {
    await page.setViewportSize({width, height: width * 9 / 16});
    for (const [option, top] of [3.4, 23, 33.5].entries()) {
      // The bank has only one entry today. Also exercise a short line without adding any product copy.
      for (const sample of new Set([original, longest.text, longest.text.slice(0, 62)])) {
        const problems = await block.evaluate((q, { option, top, sample }) => {
          q.style.top = option === 2 ? '' : top + 'cqw';
          q.querySelector('blockquote').textContent = sample;
          const style = getComputedStyle(q);
          const box = q.getBoundingClientRect();
          const issues = [];
          if (getComputedStyle(q, '::before').content !== 'none' || style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
              style.backgroundImage !== 'none' || style.boxShadow !== 'none' || style.backdropFilter !== 'none') issues.push('backdrop');
          if (Math.abs(box.top - innerWidth * top / 100) > 1 || Math.abs(box.right - innerWidth * .956) > 1 ||
              box.left < 0 || box.bottom > innerHeight || q.scrollWidth > q.clientWidth + 1) issues.push('placement');
          for (const el of document.querySelectorAll('.title0,.title-load,progress,button,#walk-dialog')) {
            const b = el.getBoundingClientRect();
            if (el.checkVisibility() && b.right > box.left && b.left < box.right && b.top < box.bottom && b.bottom > box.top)
              issues.push(el.id || el.className);
          }
          return issues;
        }, { option, top, sample });
        assert.deepEqual(problems, [], root + ' option ' + (option+1) + ' at ' + width + ': ' + problems);
        if (sample === original && root === '#intro-screen') await shot('quote' + (option+1));
      }
    }
  }
  await block.evaluate((q, text) => {
    q.style.top = '';
    q.querySelector('blockquote').textContent = text;
  }, original);
  console.log('PASS', root, 'three placements at both sizes');
  if (root === '#opening-veil') await checkOpeningWalk(page);
}

async function checkOpeningWalk(page) {
  // Start fresh after the empty dialog check. Only the desktop host is simulated.
  await page.addInitScript(() => { window.chrome.webview = { postMessage() {} }; });
  await page.reload();
  await throughIntroduction(page);
  await page.locator('#start-guided').click();
  await beginFromBriefing(page);
  await page.locator('#walk-cancel').waitFor({ timeout: 45000 });
  const quote = page.locator('#opening-veil .forestry-quote');
  await quote.waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1920, 1280]) {
    await page.setViewportSize({ width, height: width * 9 / 16 });
    assert.equal(await page.locator('#walk-status').innerText(), POCKET_OBJECTIVE.title);
    const gap = await quote.evaluate(q =>
      document.querySelector('#walk-dialog[open]').getBoundingClientRect().top - q.getBoundingClientRect().bottom);
    assert.ok(gap >= 4, 'Expected at least 4 px above the populated walk dialog at ' + width + ', got ' + gap);
    console.log('PASS populated walk dialog at', width, 'gap', gap, 'px');
  }
  await page.locator('#walk-cancel').click();
  await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
}
