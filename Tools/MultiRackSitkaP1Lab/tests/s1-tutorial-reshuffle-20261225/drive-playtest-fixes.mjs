// Run through drive-reshuffle.mjs <evidence directory> <width> focused.
// Reuse its real opening walk, isolated server, error listeners and screenshots.
import assert from 'node:assert/strict';

export async function playtestFixes({ page, check, shot, step, card, next, click, view, idle, select, press, overlay, openWalk }) {
  const key = name => page.keyboard.press(name);
  const focus = () => page.locator('#view25d-host').focus();
  const pose = () => page.evaluate(() => store.hooks.walkView().pose);
  const selected = () => page.evaluate(() => store.selectedId());
  const frame = () => page.evaluate(() => diag().frameWorldPoint(13, 7, 22, { zoom: 1.8, polarDeg: 43, azimuthDeg: 31 }));
  const rackTab = '[data-pane-button="rack"]';
  async function snap(name, trigger, target) {
    const before = await pose();
    const count = await page.evaluate(() => diag().camera.snap.snaps);
    // Intersect the actual centre line with the flat starter's y=0 plane.
    const r = before.y * Math.tan(before.polarRad);
    const x = target?.xm ?? before.x - r * Math.sin(before.azimuthRad);
    const z = target ? -target.zm : before.z - r * Math.cos(before.azimuthRad);
    await trigger();
    await page.waitForFunction(n => diag().camera.snap.snaps > n && !diag().camera.snap.animating, count);
    const after = await pose();
    const miss = Math.hypot(after.x - x, after.z - z);
    const heading = Math.abs(before.azimuthRad - after.azimuthRad);
    console.log(name, JSON.stringify({ before, after, miss, heading }));
    check(miss < .01 && after.polarRad < .001 && heading < 1e-6 && before.zoom === after.zoom, name + ' stays centred within 1 cm, same heading and zoom');
  }

  async function tab(kind, reverse = false) {
    await idle();
    if (kind !== 'marked') await page.waitForFunction(() => store.state.candidates?.key === store.rootKey() && !store.state.candidates.pending);
    const expected = await page.evaluate(({ kind, reverse }) => {
      const area = store.currentArea();
      const rings = diag().management.candidates;
      const ids = kind === 'marked' ? area.cropTreeIds : rings[kind].map(t => t.treeId);
      const list = area.trees.filter(t => ids.includes(t.treeId)).sort((a, b) => a.zm - b.zm || a.treeId.localeCompare(b.treeId));
      if (reverse) list.reverse();
      const from = area.trees.find(t => t.treeId === store.selectedId());
      const i = list.indexOf(from);
      const to = i >= 0 ? list[i + 1] : list.find(t => reverse ? t.zm < from?.zm : t.zm > from?.zm);
      return { id: (to ?? list[0])?.treeId, count: list.length, area: area.areaId, from: from?.treeId };
    }, { kind, reverse });
    assert.ok(expected.id, 'a visible ' + kind + ' tree');
    await key(reverse ? 'Shift+Tab' : 'Tab');
    const actual = await selected();
    check(actual === expected.id && actual.startsWith(expected.area) && (expected.count === 1 || actual !== expected.from),
      (reverse ? 'Shift+Tab' : 'Tab') + ' follows ' + kind + ' order in ' + expected.area, { expected, actual });
    const noun = { crop: 'Crop candidate', habitat: 'Habitat candidate', marked: 'Crop Tree' }[kind];
    await page.waitForFunction(noun => document.querySelector('#announce').textContent.startsWith(noun + ' '), noun);
    return actual;
  }

  async function layout(name) {
    const problems = await page.evaluate(() => {
      const issues = [];
      const dock = document.querySelector('#learn-step');
      if (/Show me how|Hide instructions/.test(dock.innerText) || dock.querySelector('#tutorial-show-how, details[open]')) issues.push('instructions');
      const nodes = [dock.querySelector('#tutorial-how'), ...document.querySelectorAll(
        '#tutorial-continue, #tutorial-half-done, [data-next-action], #extend-accept, #view25d-overhead, #rack-selector button')];
      const rect = dock.getBoundingClientRect();
      for (const node of nodes) {
        if (!node.getClientRects().length) continue;
        const b = node.getBoundingClientRect();
        if (b.left < 0 || b.top < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 ||
            node.scrollWidth > node.clientWidth + 1 || (dock.contains(node) && (b.top < rect.top - 1 || b.bottom > rect.bottom + 1)) ||
            !node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) issues.push(node.id || node.outerHTML.slice(0, 60));
      }
      return issues;
    });
    check(!problems.length, name + ' guidance and controls fit and are unobstructed', problems);
    await shot(name);
  }

  await focus();
  if (await selected()) await click('#inspect-close');
  assert.ok(!await selected());
  await frame();
  await focus();
  await snap('O without a selection and with a raised aim', () => key('o'));
  await select('R1-99');
  await frame();
  const map = await page.locator('#view25d-host canvas').boundingBox();
  const x = map.x + map.width / 2, y = map.y + map.height / 2;
  const before = await pose();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 44, y + 24, { steps: 4 });
  await page.mouse.up();
  const panned = await pose();
  check(Math.hypot(before.x - panned.x, before.z - panned.z) > .5 && await selected() === 'MA-A-0099', 'real drag leaves a different tree selected');
  await snap('button after pan', () => click('#view25d-overhead'));
  await frame();
  await focus();
  await snap('O with selection elsewhere', () => key('o'));
  await shot('overhead');
  await frame();
  await snap('T alias', () => key('t'));
  await click('#map-key-toggle');
  check(/Overhead \(O\)/.test(await page.locator('#map-key-panel').innerText()), 'Map Key advertises O');
  await shot('map-key');
  await click('#map-key-toggle');
  await overlay('crop', true);
  await select('R1-99');
  await page.locator('input[data-draft]:enabled').first().click();
  await tab('crop');
  await tab('crop', true);
  await focus();
  const id = await selected();
  await key('c');
  await page.waitForFunction(id => !store.state.busy && store.currentArea().cropTreeIds.includes(id), id);
  check(await selected() === id, 'C marks the selected suggestion');
  await tab('crop');
  await tab('crop', true);
  await overlay('crop', false);
  await tab('marked');
  await tab('marked', true);
  await focus();
  const prior = await selected();
  await key('F6');
  await key('Tab');
  check(await selected() === prior && await page.evaluate(() => !!document.activeElement.closest('#tutorial-dock')), 'F6 gives the card ordinary Tab');
  await click('#learn-step .tutorial-why > summary');
  await tab('marked');
  await click('#tutorial-half-done');
  await step('walk-mark');
  check(!/WASD|Field Lens|Walk This Rack|Field Tablet/.test(await card()) && /3D.*second half of Rack 1.*Extend tool.*Rack 2/.test(await card()), 'second half and Extend handoff before walking');
  await layout('walk-mark');
  await click('#walk-rack');
  const walk = await openWalk(0, 'replicate');
  await walk.home();
  await click('#tutorial-half-done');
  await step('rack-overview');
  check(await page.locator(rackTab).getAttribute('data-next-action') === 'tab', 'Rack tab highlighted');
  await click(rackTab);
  await step('rack2-habitat');
  await layout('rack-overview');
  for (const [press, area] of [['e', 'MA-B'], ['q', 'MA-A']]) {
    await key(press);
    await page.waitForFunction(area => store.state.areaId === area && !store.state.busy, area);
    await step('rack2-habitat');
  }
  await click('[data-rack-focus="MA-B"]');
  await page.waitForFunction(() => store.state.areaId === 'MA-B' && !store.state.busy);
  await step('rack2-habitat');
  check(/Living trees/.test(await page.locator('#pane-rack').innerText()), 'Rack panel stays open through Q, E and a rack click after automatic advancement');
  await step('rack2-habitat');
  await overlay('habitat', true);
  await tab('habitat');
  await tab('habitat', true);
  await select('R2-60');
  await press('#habitat-button');
  await step('rack2-thinning');
  // Reproduce the old gate with a real preview proposing R2-13.
  await press('#habitat-button');
  await page.evaluate(() => {
    window.prompts = [];
    new MutationObserver(() => window.prompts.push(document.querySelector('#learn-step').innerText))
      .observe(document.querySelector('#learn-step'), { subtree: true, childList: true });
  });
  const ready = () => page.waitForFunction(() => store.state.extendTreatment?.preview && !store.state.extendTreatment.pending);
  await click('#extend-tab');
  await ready();
  const inspect = '[data-inspect-proposal="MA-B-0013"]';
  assert.equal(await page.locator(inspect).count(), 1);
  check(await page.locator('#extend-source').inputValue() === 'MA-A' && await page.locator('[data-include-rack="MA-B"]').isChecked() &&
    await page.locator('#extend-accept').isEnabled() && /Apply Marks & Stage Removals/.test(await card()), 'Rack 1 to Rack 2 offers Apply immediately');
  await layout('extend');
  await click(inspect);
  await page.waitForFunction(() => store.state.extendTreatment.inspecting?.onMap);
  const tree = (await view()).areas[1].trees.find(t => t.treeId === 'MA-B-0013');
  await frame();
  await focus();
  await snap('optional inspection', () => key('o'), tree);
  await click('#extend-dismiss');
  await click('#extend-tab');
  await ready();
  check(!await page.locator('#extend-inspection').count() && await page.locator(inspect).count() === 1 &&
    await page.evaluate(() => !window.prompts.some(t => /Inspect the suggested|R2-13|Show me how/.test(t))), 'no transient forced inspection on either preview');
  await click('#extend-accept');
  await step('thinning-execute');
  const done = await view();
  check(done.areas[1].habitatTreeIds.includes(tree.treeId) && done.pending.some(o => o.areaId === 'MA-B') && !done.approved,
    'fresh uninspected proposal applies marks and queues real Rack 2 work');

  // Exhaust the real Habitat list on Rack 2. Its final ring still wins over
  // marked Crop Trees. After H removes it, the same key reviews the marks.
  await click('[data-pane-button="tree"]');
  await overlay('habitat', true);
  await focus();
  const left = async () => {
    await page.waitForFunction(() => store.state.candidates?.key === store.rootKey() && !store.state.candidates.pending);
    return page.evaluate(() => diag().management.candidates.habitat.length);
  };
  const n = await left();
  assert.ok(n > 0);
  for (let remaining = n; remaining > 0; remaining--) {
    const candidate = await tab('habitat', remaining === 1);
    await key('h');
    await page.waitForFunction(id => !store.state.busy && store.currentArea().habitatTreeIds.includes(id), candidate);
    assert.equal(await left(), remaining - 1);
  }
  check(await page.evaluate(() => store.state.candidateFilter.habitat && store.currentArea().cropTreeIds.length > 1),
    'one then zero Habitat suggestions, switch stays on');
  await tab('marked');
  await tab('marked', true);
}
