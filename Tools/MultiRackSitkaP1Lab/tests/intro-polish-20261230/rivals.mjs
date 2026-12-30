import assert from 'node:assert/strict';

export async function rivals(page, route, both, step) {
  const at = sel => page.locator(sel);
  const click = sel => at(sel).click();
  const key = name => page.keyboard.press(name);
  const ticks = at('.comp-rows input[data-draft]:enabled');
  const status = () => page.evaluate(() => {
    const el = document.activeElement;
    return { focus: [el.tagName, el.id, el.type, el.dataset.draft ?? el.dataset.treeId],
      checked: [...document.querySelectorAll('input[data-draft]:checked')].map(e => e.dataset.draft),
      pending: store.state.view.pending.map(o => o.treeId) };
  });
  const cleanCard = async () => {
    assert.equal(await at('[data-progress-key="objectives"]').count(), 0);
    assert.doesNotMatch(await at('#learn-step').innerText(), /Crop Trees \d+\/3|Habitat Trees \d+\/1|In this half:|no Crop Trees in this half/);
  };
  await page.evaluate(async () => {
    window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    window.activations = 0;
    document.addEventListener('click', () => activations++, true);
  });
  const pending = [];
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/pending/add')) pending.push(r.postDataJSON().treeId);
  });
  if (route === 'keyboard') {
    await at('.comp-rows label .comp-id').first().click();
    const before = await status();
    assert.equal(before.checked.length, 1);
    await click('#quick-id');
    await key('Space');
    assert.equal(await at('#quick-id').inputValue(), ' ');
    await at('#quick-id').fill('');
    await key('F6');
    await key('F6');
    await key('Tab');
    const focused = await page.evaluate(() => {
      const button = document.activeElement;
      button.addEventListener('click', () => window.activated = true, { once: true });
      return [button.tagName, button.id];
    });
    console.log('F6 + Tab', focused);
    assert.equal(focused[0], 'BUTTON');
    await key('Space');
    assert.equal(await page.evaluate(() => window.activated), true);
    assert.deepEqual((await status()).pending, []);
    if (await at('dialog[open]').count()) await key('Escape');
    await key('?');
    await at('#shortcuts-dialog[open]').waitFor();
    assert.ok(await at('#shortcuts-close:focus').count());
    await key('Space');
    await at('#shortcuts-dialog').waitFor({ state: 'hidden' });
    assert.deepEqual((await status()).pending, []);
    assert.deepEqual((await status()).checked, before.checked);
    console.log('PASS text, keyboard button and dialog');
    return;
  }
  if (route === 'number') {
    await key('1');
    await key('2');
  } else if (route === 'tag') {
    for (const rank of [1, 2]) await click('.field-tags button[data-rank="' + rank + '"]');
  } else if (route === 'canvas') {
    await key('r');
    await page.waitForFunction(() => !diag().camera.overhead && !diag().camera.snap.animating);
    await page.waitForTimeout(500);
    for (let i = 0; i < 2; i++) {
      const point = await page.evaluate(() => {
        const d = diag();
        const chosen = store.draftOf(store.state.areaId);
        for (const badge of d.management.competitorBadges) {
          if (chosen.includes(badge.treeId)) continue;
          const tree = store.treeIn(store.state.areaId, badge.treeId);
          const { clientX: x, clientY: y } = d.projectWorldToClient(tree.xm, badge.topY, tree.zm);
          for (let dy = -15; dy <= 60; dy += 2) {
            const hit = d.hitTestClientPoint(x, y + dy);
            if (hit?.treeId === badge.treeId && document.elementFromPoint(x, y + dy)?.tagName === 'CANVAS') return [x, y + dy];
          }
        }
      });
      assert.ok(point, 'a visible rival on the angled map');
      await page.mouse.click(...point);
    }
  } else {
    await ticks.nth(0).click();
    await ticks.nth(1).click();
  }
  const before = await status();
  console.log(route, 'ticked', before);
  assert.equal(before.checked.length, 2);
  assert.equal(new Set(before.checked).size, 2);
  assert.deepEqual(before.pending, []);
  const camera = () => page.evaluate(() => diag().camera.position);
  const pose = await camera();
  const clicks = await page.evaluate(() => activations);
  await page.keyboard.down('Space');
  if (route === 'number') await page.keyboard.down('Space'); // auto-repeat
  await page.keyboard.up('Space');
  await page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const after = await status();
  console.log('first Space', after);
  assert.deepEqual(after.pending, before.checked);
  assert.deepEqual(pending, before.checked);
  assert.equal(await page.evaluate(() => activations), clicks, 'no keyup click');
  assert.deepEqual(await camera(), pose);
  await step('habitat');
  if (route !== 'space') return;
  await cleanCard();
  await both('queued');
  await click('#workplan-open');
  await at('.tree-order').nth(1).waitFor();
  assert.equal(await at('.tree-order').count(), 2);
  await both('added');
  await click('#side [data-pane-button="tree"]');
  const [second, third] = await page.evaluate(() => {
    const rack = store.state.view.areas[0];
    return rack.trees.filter(t => t.isLiving && t.zm >= 20 && !rack.cropTreeIds.includes(t.treeId) &&
      !store.state.view.pending.some(o => o.treeId === t.treeId) && store.treeLabel(t.treeId) !== 'R1-122')
      .map(t => store.treeLabel(t.treeId));
  });
  for (const [label, button, next] of [['R1-122','habitat','solo-one'],[second,'crop','solo-two'],[third,'crop','marks-above']]) {
    await at('#quick-id').fill(label);
    await at('#quick-id').press('Enter');
    await page.waitForFunction(want => !store.state.busy && store.selectedId() &&
      store.treeLabel(store.selectedId()) === want && store.currentReport()?.targetTreeId === store.selectedId(), label);
    await click('#' + button + '-button');
    await step(next);
    await cleanCard();
  }
  await both('starter');
  await click('#view25d-overhead');
  await step('competitor-icons');
  await click('#tutorial-continue');
  await step('rack1-framework');
  await cleanCard();
  await at('#tutorial-find-rival').waitFor();
  assert.match(await at('#learn-step').innerText(), /2 crowns have no rival chosen/);
  await both('half');
  await click('#tutorial-half-done');
  await step('walk-mark');
  await cleanCard();
  await click('#tutorial-half-done');
  await step('rack-overview');
  await click('#workplan-open');
  await step('rack-overview');
  await click('#side [data-pane-button="rack"]');
  await step('rack2-habitat');
  console.log('PASS Stage 1 through both halves, Work Plan and Rack 2');
}
