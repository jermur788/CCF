// Exercise the real scoped lens bars, including the space shared by Overlays and the Esc hint.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction, beginFromBriefing, passFirstCard } from '../shared/opening-flow.mjs';
import { settle, idle, output } from '../stand-map-playtest-ux-20261231/session.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const scenario = process.argv[2];
assert.ok(['guided', 'hillside', 'builder'].includes(scenario));
await mkdir(output, {recursive:true});

function measure() {
  const issues = [];
  const visible = selector => [...document.querySelectorAll(selector)].filter(el => el.checkVisibility() && el.offsetHeight);
  const name = el => el.id || el.dataset.lensBtn || el.className;
  function check(nodes) {
    for (const [i, node] of nodes.entries()) {
      const r = node.getBoundingClientRect();
      if (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight) issues.push(['viewport',name(node)]);
      if (node.matches('button')) {
        // The count badge extends 2px into the gap before Map Key.
        const allowance = node.id === 'overlays-toggle' && getComputedStyle(node).overflowX === 'visible' ? 2 : 1;
        if (node.scrollWidth > node.clientWidth + allowance || node.scrollHeight > node.clientHeight + 1) issues.push(['clip',name(node)]);
        if (!node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) issues.push(['covered',name(node)]);
      }
      for (const other of nodes.slice(0,i)) {
        const b = other.getBoundingClientRect();
        if (r.x < b.right && b.x < r.right && r.y < b.bottom && b.y < r.bottom) issues.push([name(node),name(other)]);
      }
    }
  }
  check(visible('#mode-cell,#lens-dock,.map-tool-row > *,#map-nav,#woodland-minimap,.ov-pop,#tutorial-dock,#side,.ov-top-centre > :not(.sr-only)'));
  check(visible('.ov-foot-row button,.map-tool-row button,#active-rack'));
  return {issues, lenses:visible('.lens-btn').length, status:visible('#map-status').map(el => el.innerText)};
}

await withFreshServer(async ({url}) => {
  const browser = await chromium.launch({executablePath:defaultChromiumExecutable(),args:chromiumLaunchArgs(1280,720)});
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(15000);
  const failures = [];
  page.on('pageerror', e => failures.push(e.message));
  page.on('console', m => { if (m.type() === 'error') failures.push(m.text()); });
  const click = selector => page.locator(selector).evaluate(el => { if (!el.checkVisibility() || el.disabled) throw Error(el.id); el.click(); });
  let count = 0;
  try {
    await page.goto(url);
    await throughIntroduction(page);
    if (scenario === 'guided') {
      await page.click('#start-guided');
      await beginFromBriefing(page);
      await passFirstCard(page);
    } else if (scenario === 'hillside') await page.click('#start-scenario-two');
    else {
      await page.click('#woodland-open');
      await page.click('[data-d1-preset="scenario-1-replica"]');
      await page.click('#demo1-create');
    }
    await page.waitForSelector('#view25d-host canvas',{timeout:60000});
    await page.waitForSelector('#opening-veil',{state:'hidden',timeout:45000});
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    await idle(page);
    assert.equal(await page.locator('.ground-pin').count(),0);
    async function fit(label, shot) {
      await settle(page);
      const result = await page.evaluate(measure);
      count++;
      if (result.issues.length) failures.push([label,page.viewportSize(),result]);
      if (shot) {
        const {width,height} = page.viewportSize();
        await page.screenshot({path:output+'/'+scenario+'-'+label+'-'+width+'x'+height+'.png'});
      }
      return result.lenses;
    }
    async function exercise(lens, lenses) {
      for (const width of [1280,1920]) {
        await page.setViewportSize({width,height:width*9/16});
        for (const pin of [false,true]) {
          await page.evaluate(show => {
            const rack = store.currentArea();
            if (show) store.setGroundPin({rackId:rack.areaId,x:rack.trees[0].xm,z:rack.trees[0].zm});
            else store.clearGroundPin();
            store.hooks.renderAll();
          },pin);
          assert.equal(await page.isVisible('#map-clear-pin'),pin);
          for (const armed of [false,true]) {
            if ((await page.getAttribute('#mode-cell','aria-pressed') === 'true') !== armed) await click('#mode-cell');
            const label = lens+'-'+(armed ? 'armed' : 'off')+(pin ? '-clear' : '');
            const n = await fit(label, lens === 'woodland' && !pin || lens === 'regeneration' && pin && armed);
            assert.equal(n,lenses);
            await click('#overlays-toggle');
            await fit(label+'-overlays',lens === 'regeneration' && pin && armed);
            await click('#overlays-toggle');
            if (scenario === 'guided') {
              await click('#tutorial-dock-toggle');
              await fit(label+'-minimised');
            }
            await click('#inspector-toggle');
            await fit(label+'-collapsed');
            if (scenario === 'guided') {
              await click('#tutorial-dock-toggle');
              await fit(label+'-lesson-only');
            }
            await click('#inspector-toggle');
          }
        }
      }
      await click('#mode-cell');
    }
    console.log(scenario,await page.evaluate(measure));
    if (scenario === 'guided') {
      await exercise('guided',1);
      await click('#learn-open');
      await click('#tutorial-menu-show-all');
      await click('[data-pane-button="tree"]');
    }
    const lenses = scenario === 'hillside' ? 4 : 2;
    await exercise('woodland',lenses);
    await click('[data-lens-btn="regeneration"]');
    await exercise('regeneration',lenses);
    if (scenario === 'hillside') {
      for (const lens of ['harvesting','habitat']) {
        await click('[data-lens-btn="'+lens+'"]');
        await exercise(lens,lenses);
      }
    }
    assert.deepEqual(failures,[]);
    console.log('PASS',scenario,count,'bar layouts');
  } finally { console.log(JSON.stringify(failures.slice(0,5))); await browser.close(); }
});
