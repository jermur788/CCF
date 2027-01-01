import assert from 'node:assert/strict';
import { fresh, add, settle, output } from '../stand-map-playtest-ux-20261231/session.mjs';

await fresh(async page => {
  const issues = [];
  async function fit(selector) {
    await settle(page);
    const layout = await page.locator(selector).evaluate(root => {
      const bad = [];
      const rect = root.getBoundingClientRect();
      if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight + 1) bad.push('viewport');
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (!el.clientWidth || el.closest('details:not([open]) > :not(summary)') || el.classList.contains('close-word')) continue;
        const r = el.getBoundingClientRect();
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ||
            r.left < rect.left - 1 || r.right > rect.right + 1 || r.top < rect.top - 1 || r.bottom > rect.bottom + 1) {
          bad.push([el.id || el.tagName, r.toJSON(), el.scrollHeight, el.clientHeight]);
        }
        if (el.matches('button,summary') && !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) bad.push('covered '+el.id);
      }
      if (root.id === 'cell-panel') {
        const pane = document.querySelector('#pane-tree');
        if (pane.scrollHeight > pane.clientHeight + 1 || pane.scrollTop) bad.push(['scroll',pane.scrollHeight,pane.clientHeight,pane.scrollTop]);
        const clear = document.querySelector('#map-clear-pin');
        if (!clear.hidden) {
          const r = clear.getBoundingClientRect();
          if (![r.left + 2,r.right - 2].every(x => clear.contains(document.elementFromPoint(x,r.y+r.height/2)))) bad.push('covered Clear pin');
        }
      }
      const children = [...root.children].filter(el => el.offsetHeight > 0);
      for (let i=1; i<children.length; i++) {
        if (children[i].getBoundingClientRect().top + 1 < children[i-1].getBoundingClientRect().bottom) bad.push('overlap '+children[i].id);
      }
      return {box:rect.toJSON(),bad};
    });
    console.log(selector, page.viewportSize(), JSON.stringify(layout));
    issues.push(...layout.bad);
  }
  async function size(height) {
    await page.setViewportSize({width:height*16/9,height});
    await settle(page);
  }
  async function shot(name) {
    await settle(page);
    await page.screenshot({path:output+'/after-'+name+'-'+page.viewportSize().height+'.png'});
  }
  await page.click('#mode-cell');
  await page.mouse.click(960,1080*.52);
  await page.waitForSelector('#cell-pin');
  assert.equal(await page.innerText('#cell-pin'),'Pin spot for 3D walk');
  for (const height of [1080,720]) {
    await size(height);
    await shot('button');
    await fit('#cell-panel');
  }
  await page.click('#cell-pin');
  for (const height of [1080,720]) {
    await size(height);
    await shot('cell');
    await fit('#cell-panel');
    await page.click('#zoom-fit');
    await shot('angle');
    assert.equal(await page.locator('#view25d-overhead').getAttribute('aria-pressed'),'false');
    await page.click('#view25d-overhead');
  }
  await page.click('#cell-pin');
  await page.click('#cell-close');
  await add(page,3);
  for (const height of [1080,720]) {
    await size(height);
    await page.click('#advance');
    await fit('#consent-dialog');
    await shot('year');
    await page.keyboard.press('Escape');
    await page.click('#advance-more');
    await page.click('#skip-review');
    await page.waitForSelector('#consent-dialog[open]');
    await fit('#consent-dialog');
    await shot('skip');
    await page.keyboard.press('Escape');
  }
  await page.click('#advance-more');
  await page.click('#skip-cycles-3');
  await page.click('#consent-execute');
  await page.waitForSelector('#skip-dialog[open]');
  for (const height of [1080,720]) {
    await size(height);
    await fit('#skip-dialog');
    await shot('confirm');
  }
  assert.deepEqual(issues, []);
  console.log('PASS dialog and cell layout');
});
