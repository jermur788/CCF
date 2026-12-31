import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fresh, idle, settle, output } from './session.mjs';

await fresh(async page => {
  const click = selector => page.click(selector);
  const step = id => page.waitForSelector('#learn-step [data-tutorial-step-id="'+id+'"]');
  async function select(label) {
    await idle(page);
    await page.fill('#quick-id',label);
    await page.press('#quick-id','Enter');
    await page.waitForFunction(id => !store.state.busy && store.selectedId() &&
      store.treeLabel(store.selectedId()) === id && store.currentReport()?.targetTreeId === store.selectedId(),label);
  }
  async function measure() {
    await page.waitForFunction(() => store.state.candidates?.key === store.rootKey());
    await settle(page);
    return page.evaluate(async () => {
      const { getActiveView25dDiagnostics } = await import('./multi/map/view25d/adapter.js');
      const { rack1HalfOf } = await import('./multi/tutorial/checks.js');
      const d = getActiveView25dDiagnostics();
      const rack = store.state.view.areas[0];
      const tree = rack.trees.find(t => store.treeLabel(t.treeId) === 'R1-65');
      const {xm,zm,crownRadiusM,treeId} = tree;
      const at = z => d.projectWorldToClient(xm,0,z);
      const hit = z => {
        const {clientX,clientY} = at(z);
        const id = d.hitTestClientPoint(clientX,clientY)?.treeId;
        return id && store.treeLabel(id);
      };
      const distance = z => Math.hypot(at(z).clientX-at(zm).clientX,at(z).clientY-at(zm).clientY);
      const rings = d.management.candidates.crop;
      const byHalf = half => rings.filter(r => rack1HalfOf(r.zM) === half).map(r => store.treeLabel(r.treeId));
      return {xm,zm,crownRadiusM,half:rack1HalfOf(zm),candidate:store.state.candidates.crop.some(c => c.treeId === treeId),
        habitat:store.state.candidates.habitat.some(c => c.treeId === treeId),
        radius:rings.find(r => r.treeId === treeId)?.radiusM,centreHit:hit(zm),lineHit:hit(20),
        centre:at(zm),distancePx:distance(20),radiusPx:distance(zm+crownRadiusM),
        first:byHalf('first'),second:byHalf('second'),outline:document.querySelector('.tutorial-half-outline')?.dataset.half};
    });
  }
  async function tabRound(labels) {
    await page.locator('#view25d-host').focus();
    const seen = [];
    for (let i=0; i<labels.length; ++i) {
      await page.keyboard.press('Tab');
      await idle(page);
      seen.push(await page.evaluate(() => store.treeLabel(store.selectedId())));
    }
    assert.deepEqual(seen.sort(),[...labels].sort());
  }
  await step('crop');
  const freshTree = await page.evaluate(async () => {
    const {xm,zm,crownRadiusM,treeId} = store.state.view.areas[0].trees.find(t => store.treeLabel(t.treeId) === 'R1-65');
    const {payload} = await api.readOnlyPost('api/multi/candidates',{fence:api.currentFence()});
    const includes = entries => entries.some(e => e.treeId === treeId);
    return {xm,zm,crownRadiusM,crop:includes(payload.crop),habitat:includes(payload.habitat)};
  });
  console.log('fresh',freshTree);
  await click('#tutorial-find-example');
  await click('#crop-button');
  await step('mark');
  await page.locator('.comp-rows input[data-draft]:enabled').first().click();
  await click('#add-button');
  await step('habitat');
  await select('R1-122');
  await click('#habitat-button');
  for (const [id,label] of [['solo-one','R1-15'],['solo-two','R1-4']]) {
    await step(id);
    await select(label);
    await click('#crop-button');
  }
  await step('marks-above');
  await click('#side [data-pane-button="rack"]');
  await click('#view25d-overhead');
  await step('competitor-icons');
  await click('#tutorial-continue');
  await step('rack1-framework');
  if (!await page.evaluate(() => store.state.candidateFilter.crop)) await page.keyboard.press('f');
  const first = await measure();
  console.log(first);
  assert.equal(first.half,'first');
  assert.equal(first.outline,'first');
  assert.equal(first.second.length,0);
  assert.ok(first.first.length);
  await page.mouse.click(first.centre.clientX,first.centre.clientY);
  await idle(page);
  await page.waitForFunction(() => store.treeLabel(store.selectedId()) === 'R1-65' && store.currentReport()?.targetTreeId === store.selectedId());
  await settle(page);
  first.bracket = await page.evaluate(async () => {
    const {getActiveView25dDiagnostics} = await import('./multi/map/view25d/adapter.js');
    const b = getActiveView25dDiagnostics().management.brackets;
    return {label:store.treeLabel(b.treeId),halfSideM:b.halfSideM};
  });
  assert.equal(first.bracket.label,'R1-65');
  assert.ok(Math.abs(first.bracket.halfSideM-first.crownRadiusM) < 0.001);
  assert.equal(first.candidate,false);
  await tabRound(first.first);
  await click('#tutorial-half-done');
  await step('walk-mark');
  if (await page.isVisible('#tutorial-map-instead')) await click('#tutorial-map-instead');
  await page.waitForSelector('.tutorial-half-outline[data-half="second"]');
  const second = await measure();
  console.log(second);
  assert.equal(second.first.length,0);
  assert.ok(second.second.length);
  await tabRound(second.second);
  await click('#tutorial-half-done');
  await step('rack-overview');
  await writeFile(output+'/halves.json',JSON.stringify({freshTree,first,second},null,2));
},undefined,false);
