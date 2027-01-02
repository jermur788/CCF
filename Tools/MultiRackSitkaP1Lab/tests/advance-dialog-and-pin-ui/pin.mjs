import assert from 'node:assert/strict';
import { fresh, settle, idle } from '../stand-map-playtest-ux-20261231/session.mjs';

await fresh(async page => {
  const button = page.locator('#cell-pin');
  const pin = () => page.evaluate(() => store.readGroundPin());
  const marker = page.locator('.ground-pin');
  const select = async (x,z) => {
    const point = await page.evaluate(async ({x,z}) => {
      const adapter = await import('./multi/map/view25d/adapter.js');
      return adapter.getActiveView25dDiagnostics().projectWorldToClient(x,0,z);
    }, {x,z});
    // A repeat click has the same coordinates as the old reading while the request is in flight.
    const previous = await page.evaluate(() => store.state.cellPick);
    await page.mouse.click(point.clientX,point.clientY);
    await page.waitForFunction(({x,z,previous}) => store.state.cellPick > previous && !store.state.cellLoading &&
      store.state.cellDetail?.centreXM === x && store.state.cellDetail.centreZM === z, {x,z,previous});
    assert.equal(await button.innerText(), 'Pin spot for 3D walk');
  };
  const checkMarker = async () => {
    await settle(page);
    assert.equal(await marker.count(),1);
    const actual = await marker.evaluate(async el => {
      const {x,z} = store.readGroundPin();
      const adapter = await import('./multi/map/view25d/adapter.js');
      const p = adapter.getActiveView25dDiagnostics().projectWorldToClient(x,0,z);
      const needle = el.querySelector('#tip');
      const tip = needle.getPointAtLength(0).matrixTransform(needle.getScreenCTM());
      return {delta:Math.hypot(tip.x-p.clientX,tip.y-p.clientY),
        hidden:el.getAttribute('aria-hidden'),
        hit:document.elementFromPoint(p.clientX,p.clientY-19).tagName};
    });
    console.log('needle error px',actual.delta);
    assert.ok(actual.delta < 1.1, JSON.stringify(actual));
    assert.equal(actual.hidden,'true');
    assert.equal(actual.hit,'CANVAS');
  };
  const cleared = async () => {
    await settle(page);
    assert.equal(await pin(),null);
    assert.equal(await marker.count(),0);
    assert.equal(await page.isVisible('#map-clear-pin'),false);
  };
  await cleared();
  await page.click('#mode-cell');
  const focused = () => button.evaluate(el => el === document.activeElement);
  for (const [width,height] of [[1280,720],[1920,1080]]) {
    await page.setViewportSize({width,height});
    await settle(page);
    await select(11.25,21.25);
    // Inspect the untouched view before Playwright can scroll the button into sight.
    assert.ok(await button.evaluate(el => {
      const r = el.getBoundingClientRect();
      const heading = document.querySelector('#cell-heading').getBoundingClientRect();
      return !document.querySelector('#pane-tree').scrollTop && r.top >= heading.bottom &&
        r.bottom <= innerHeight && r.height >= 44 && r.width >= heading.width - 1 &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), 'full-width pin below the heading, visible without scrolling');
    // The page reserves Tab for tree cycling until F6 enters the inspector.
    await page.keyboard.press('F6');
    await page.keyboard.press('Shift+F6');
    for (let i=0; i<10 && !await focused(); i++) await page.keyboard.press('Tab');
    assert.ok(await focused());
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('announce').textContent.includes('Pinned'));
    assert.deepEqual(await pin(),{x:11.25,z:21.25,rackId:'MA-A'});
    assert.equal(await button.innerText(),'Clear pin');
    assert.ok(await focused());
    await checkMarker();
    await page.keyboard.press('Space');
    await cleared();
    assert.ok(await focused());
    await button.click();
    assert.ok(await focused());
    await checkMarker();
    await page.click('#map-clear-pin');
    await cleared();
    assert.equal(await button.innerText(),'Pin spot for 3D walk');
    console.log('PASS mouse and keyboard pin, retained focus and both clears',width,height);
  }
  await button.click();
  await select(21.25,18.75);
  await button.click();
  const second = {x:21.25,z:18.75,rackId:'MA-B'};
  assert.deepEqual(await pin(),second);
  await page.waitForFunction(() => document.getElementById('announce').textContent.includes('Pin moved'));
  await page.click('#cell-close');
  await checkMarker();
  await page.click('#zoom-fit');
  await checkMarker();
  await page.click('#view25d-overhead');
  await checkMarker();
  await page.click('#zoom-in');
  await checkMarker();
  await page.click('#pan-west');
  await checkMarker();
  await page.setViewportSize({width:1280,height:720});
  await checkMarker();
  await page.locator('#view25d-host').focus();
  const rack = await page.evaluate(() => store.state.areaId);
  await page.keyboard.press(rack === 'MA-A' ? 'e' : 'q');
  await page.waitForFunction(old => store.state.areaId !== old,rack);
  await page.waitForFunction(async () => !(await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics().camera.snap.animating);
  await checkMarker();
  await page.setViewportSize({width:1920,height:1080});
  await page.click('#zoom-fit');
  await checkMarker();
  await page.click('#map-clear-pin');
  await cleared();
  await page.click('#mode-cell');
  await select(21.25,18.75);
  await button.click();
  // No desktop receiver is invoked. The real walk registration must accept and echo the page's pin.
  await page.evaluate(() => { window.chrome.webview = {postMessage() {}}; });
  const reply = page.waitForResponse(r => r.url().endsWith('/unity-bridge/walk') && r.request().method() === 'POST');
  await page.click('#walk-rack');
  const response = await reply;
  assert.equal(response.status(),200);
  assert.deepEqual(response.request().postDataJSON().groundPin,second);
  assert.deepEqual((await response.json()).groundPin,second);
  await page.click('#walk-cancel');
  await page.waitForSelector('#walk-dialog',{state:'hidden'});
  await idle(page);
  console.log('PASS pin, move, keyboard, clear, both projections and real walk registration',second);

  await page.click('#menu-open');
  await page.click('#saves-open');
  await page.fill('#save-slot','pin-test');
  await page.click('#save-do');
  await page.waitForSelector('#saves-status.ok');
  await page.click('[data-load="pin-test"]');
  await page.click('#load-do');
  await page.waitForSelector('#saves-dialog',{state:'hidden'});
  if (await page.isVisible('#start-menu')) await page.click('#start-resume');
  await cleared();
  await page.evaluate(async point => {
    store.setGroundPin(point);
    store.hooks.renderAll();
    const created = await api.call('api/multi/woodland/new', {
      fence:api.currentFence(), choice:'preset', presetId:'fm-064-sitka-edge-broadleaves-v1',
      economyEnabled:false, confirmDiscardUnsaved:true,
    });
    if (created.kind !== 'ok' || !api.applyPayload(created.payload,false)) throw Error(created.kind);
  },second);
  await cleared();
  await page.evaluate(async () => {
    const rack = store.state.view.areas[0];
    store.setGroundPin({x:rack.trees[0].xm,z:rack.trees[0].zm,rackId:rack.areaId});
    store.hooks.renderAll();
    const {jsonCall} = await import('./multi/dialogs/saves.js');
    const {showInspection} = await import('./multi/dialogs/woodland-inspection.js');
    const survey = await jsonCall('api/multi/woodland/inspection/load','POST',{plotId:'IPlus_Donadea_MHF_2'});
    if (survey.kind !== 'ok') throw Error(survey.kind);
    showInspection(survey.payload.current,null);
  });
  await cleared();
  console.log('PASS load, replacement woodland and survey');
});
