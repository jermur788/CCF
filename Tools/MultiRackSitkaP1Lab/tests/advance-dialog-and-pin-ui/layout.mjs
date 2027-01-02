import assert from 'node:assert/strict';
import { fresh, add, settle, idle, output } from '../stand-map-playtest-ux-20261231/session.mjs';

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
    const {width,height} = page.viewportSize();
    await page.screenshot({path:output+'/'+name+'-'+width+'x'+height+'.png'});
  }
  async function checkPin(pinned) {
    await fit('#cell-panel');
    const name = pinned ? 'Clear pin' : 'Pin spot for 3D walk';
    assert.equal(await page.getByRole('button',{name,exact:true}).count(), pinned ? 2 : 1);
    assert.ok(await page.isVisible('#cell-pin svg[aria-hidden="true"]'));
    const controls = await page.locator('#cell-pin, #map-clear-pin:visible').evaluateAll(nodes => {
      function luminance(rgb) {
        const [r,g,b] = rgb.match(/\d+/g).map(n => n / 255)
          .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
        return .2126*r + .7152*g + .0722*b;
      }
      return nodes.map(el => {
        const {color,backgroundColor,borderColor,borderStyle,borderWidth} = getComputedStyle(el);
        const a = luminance(color), b = luminance(backgroundColor);
        const {width,height} = el.getBoundingClientRect();
        return {id:el.id, width, height, backgroundColor, borderColor, borderStyle, borderWidth, contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
      });
    });
    console.log(name, controls);
    for (const control of controls) {
      assert.equal(control.backgroundColor, pinned ? 'rgb(16, 35, 31)' : 'rgb(255, 254, 243)', control.id + ' fill');
      assert.equal(control.borderColor, 'rgb(242, 212, 114)', control.id + ' gold edge');
      assert.equal(control.borderStyle, 'solid');
      assert.ok(parseFloat(control.borderWidth) >= 1);
      assert.ok(control.height >= 44 && control.contrast >= 4.5, JSON.stringify(control));
    }
  }
  await page.click('#mode-cell');
  await page.mouse.click(960,1080*.52);
  await page.waitForSelector('#cell-pin');
  assert.equal(await page.innerText('#cell-pin'),'Pin spot for 3D walk');
  for (const height of [1080,720]) {
    await size(height);
    await shot('cell-pin-button');
    await checkPin(false);
  }
  await page.click('#cell-pin');
  for (const height of [1080,720]) {
    await size(height);
    await shot('cell-pinned-clear');
    await checkPin(true);
    await page.click('#zoom-fit');
    const marker = await page.locator('.ground-pin').boundingBox();
    console.log('tilted marker',height,JSON.stringify(marker));
    assert.ok(marker && marker.width === 32 && marker.height === 32);
    await shot('survey-pin-tilted');
    assert.equal(await page.locator('#view25d-overhead').getAttribute('aria-pressed'),'false');
    await page.click('#view25d-overhead');
  }
  for (const height of [1080,720]) {
    await size(height);
    assert.equal(await page.getAttribute('#view25d-overhead','aria-pressed'),'true');
    await shot('survey-pin-overhead');
  }
  await page.click('#cell-pin');
  await page.click('#cell-close');
  await add(page,3);
  for (const height of [1080,720]) {
    await size(height);
    await page.click('#advance');
    await fit('#consent-dialog');
    await shot('advance-year-choices');
    await page.keyboard.press('Escape');
    await page.click('#advance-more');
    await page.click('#skip-review');
    await page.waitForSelector('#consent-dialog[open]');
    await fit('#consent-dialog');
    await shot('skip-to-review-choices');
    await page.keyboard.press('Escape');
  }
  await page.click('#advance-more');
  await page.click('#skip-cycles-3');
  for (const height of [1080,720]) {
    await size(height);
    await fit('#consent-dialog');
    await shot('skip-cycles-choices');
  }
  await page.click('#consent-execute');
  await page.waitForSelector('#skip-dialog[open]');
  for (const height of [1080,720]) {
    await size(height);
    await fit('#skip-dialog');
    await shot('skip-cycles-confirm');
  }
  await page.click('#skip-cancel');
  await idle(page);
  await add(page,1);
  await page.click('#advance-more');
  await page.click('#skip-review');
  await page.click('#consent-advance');
  await page.waitForSelector('#skip-dialog[open]');
  for (const height of [1080,720]) {
    await size(height);
    await fit('#skip-dialog');
    await shot('skip-to-review-confirm');
  }
  await page.click('#skip-cancel');
  await idle(page);
  // Real orders of two kinds, plus unsent choices and the longer economy notice.
  await page.evaluate(async () => {
    const created = await api.call('api/multi/woodland/new', {
      fence:api.currentFence(), choice:'preset', presetId:'fm-064-sitka-edge-broadleaves-v1',
      economyEnabled:true, confirmDiscardUnsaved:true,
    });
    if (created.kind !== 'ok' || !api.applyPayload(created.payload,false)) throw Error(created.kind);
  });
  await add(page,60);
  await page.evaluate(async () => {
    const rack = store.state.view.areas[0];
    const {column,row} = store.s4Area(rack.areaId).ground[0];
    const clear = await api.call('api/multi/clear/add', {fence:api.currentFence(),areaId:rack.areaId,column,row});
    if (clear.kind !== 'ok' || !api.applyPayload(clear.payload,false)) throw Error(clear.kind);
    const [ref,...ids] = rack.trees.filter(t => t.isLiving).slice(-4).map(t => t.treeId);
    store.state.selected[rack.areaId] = ref;
    store.state.drafts[rack.areaId] = {ref,ids};
  });
  for (const action of ['advance','skip-review','skip-cycles-3']) {
    if (action !== 'advance') await page.click('#advance-more');
    await page.click('#'+action);
    await page.waitForSelector('#consent-dialog[open]');
    assert.match(await page.innerText('#consent-text'),/^61 orders/);
    assert.match(await page.innerText('#consent-note'),/costs and income/);
    assert.match(await page.innerText('#consent-drafts'),/^3 unsent/);
    for (const height of [1080,720]) {
      await size(height);
      await fit('#consent-dialog');
      await shot('mixed-'+action);
    }
    await page.keyboard.press('Escape');
  }
  assert.deepEqual(issues, []);
  console.log('PASS dialog and cell layout');
});
