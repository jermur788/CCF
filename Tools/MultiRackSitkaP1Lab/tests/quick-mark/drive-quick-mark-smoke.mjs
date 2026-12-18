import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { makeScratch, withPage, withServer } from '../tutorial-flow-fix/harness.mjs';

process.env.CCF_ANGLE ??= 'gl';
const scratch = await makeScratch();
const tag = 'quick-mark';
const shown = selector => `document.querySelector(${JSON.stringify(selector)})?.checkVisibility()`;
const text = selector => `document.querySelector(${JSON.stringify(selector)}).textContent`;

async function smoke(p, url) {
  async function view() {
    const response = await fetch(new URL('api/multi/view', url), { headers: { Origin: new URL(url).origin } });
    assert.equal(response.status, 200);
    return (await response.json()).view;
  }
  async function layout(width, height) {
    const bounds = await p.js('[innerWidth, innerHeight, document.documentElement.scrollWidth, document.body.scrollWidth, scrollX]');
    assert.deepEqual(bounds, [width, height, width, width, 0]);
  }
  const requests = () => p.cdp.events.filter(e => e.method === 'Network.requestWillBeSent').map(e => e.params.request);
  async function preview() {
    await p.wait("document.querySelector('#quick-mark-stage:enabled')", 'stageable preview');
    const event = p.cdp.events.findLast(e => e.method === 'Network.responseReceived' &&
      e.params.response.url.endsWith('/quick-mark/preview'));
    assert.equal(event.params.response.status, 200);
    const { body } = await p.cdp.send('Network.getResponseBody', { requestId: event.params.requestId });
    const data = JSON.parse(body);
    const rows = await p.js("[...document.querySelectorAll('#quick-mark-result .quick-mark-row')].map(row => row.textContent)");
    assert.deepEqual(rows, ['Proposed Crop Trees ' + data.cropTreeIds.length, 'Strong competitors to queue ' + data.fellTreeIds.length,
      'Skipped (marked or protected) ' + data.skippedCount, 'Left out by the 40% limit ' + data.cappedCount,
      ...data.racks.map(r => 'Rack ' + (r.rackIndex + 1) + ' ' + r.projectedRemovalPercent.toFixed(1) + '%')]);
    for (const rack of data.racks) if (rack.capNote) assert.ok((await p.js(text('#quick-mark-result'))).includes(rack.capNote));
    return data;
  }

  await p.wait("document.getElementById('intro-screen').open", 'opening introduction');
  for (let i = 0; i < 2; i++) await p.click(`[data-intro-page="${i}"] [data-intro-next]`);
  await p.click('[data-intro-page="2"] [data-intro-begin]');
  await p.click('#start-guided');
  await p.click('[data-briefing-begin]');
  await p.wait("document.querySelector('#tutorial-dock[data-tutorial-active=true] [data-tutorial-step]')", 'guided Scenario 1');
  await p.wait("document.getElementById('opening-veil').hidden && !document.querySelector('.view25d-veil')", 'stand and controls ready', 60000);
  await p.click('#workplan-open');
  await p.wait(shown('#pane-plan'));
  assert.equal(await p.js("document.getElementById('quick-mark-open').hidden"), true);
  assert.equal(requests().some(r => r.url.includes('/quick-mark/')), false);
  await layout(1280, 720);
  console.log('PASS guided Scenario 1 hides Quick-Mark');

  await p.click('#menu-open');
  await p.click('#woodland-open');
  await p.click('[data-d1-preset="mixed-showcase-3"]');
  await p.click('#demo1-create');
  await p.wait("!document.getElementById('demo1-builder').open || !document.getElementById('demo1-unsaved').hidden");
  if (await p.js(shown('#demo1-replace'))) await p.click('#demo1-replace');
  await p.wait("!document.getElementById('demo1-builder').open && !document.getElementById('quick-mark-open').hidden", 'Builder stand ready');
  await p.click('#workplan-open');
  const before = await view();
  assert.equal(before.areas.length, 3);
  assert.equal(before.pending.length, 0);
  await p.click('#quick-mark-open');
  const rack = await preview();
  assert.equal(rack.scope, 'rack');
  assert.equal(rack.racks.length, 1);
  assert.equal(rack.racks[0].areaId, await p.js("import('./multi/store.js').then(m => m.state.areaId)"));
  await p.click('#quick-mark-stand');
  const stand = await preview();
  assert.equal(stand.scope, 'stand');
  assert.equal(stand.racks.length, 3);
  assert.ok(stand.cropTreeIds.length && stand.fellTreeIds.length);
  assert.deepEqual(await view(), before);
  await layout(1280, 720);
  console.log('PASS rack and whole-stand previews match the engine and leave the stand untouched');

  for (const [width, height] of [[1920, 1080], [1280, 720]]) {
    await p.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await p.wait('innerWidth === ' + width + ' && innerHeight === ' + height);
    await layout(width, height);
    assert.ok(await p.js("document.getElementById('quick-mark').scrollWidth <= document.getElementById('quick-mark').clientWidth"));
  }
  await p.click('#quick-mark-stage');
  await p.wait(shown('#quick-mark-done'), 'staging confirmation');
  assert.equal(await p.js(shown('#quick-mark')), false);
  const after = await view();
  assert.deepEqual(after.pending.map(o => o.treeId), stand.fellTreeIds);
  assert.deepEqual(after.areas.flatMap(a => a.cropTreeIds), stand.cropTreeIds);
  assert.equal(after.planStateRevision, before.planStateRevision + stand.cropTreeIds.length + stand.fellTreeIds.length);
  assert.equal(after.approved, null);
  assert.deepEqual(after.events, before.events);
  assert.deepEqual(after.source, before.source);
  assert.deepEqual(after.areas.map(a => a.trees.map(t => t.isLiving)), before.areas.map(a => a.trees.map(t => t.isLiving)));
  assert.equal(await p.js(text('#pending-orders-summary')), 'Pending Tree Orders (' + after.pending.length + ')');
  assert.deepEqual(await p.js("import('./multi/store.js').then(m => m.state.view.pending.map(o => o.treeId))"), stand.fellTreeIds);
  const stage = requests().filter(r => r.url.endsWith('/quick-mark/stage'));
  assert.equal(stage.length, 1);
  assert.deepEqual(JSON.parse(stage[0].postData), { fence: stand.fence, scope: 'stand', previewKey: stand.previewKey });
  assert.equal(requests().some(r => /\/plan\/(approve|execute)$/.test(r.url)), false);
  console.log('PASS staged', stand.cropTreeIds.length, 'Crop Trees and', after.pending.length, 'Pending orders, zero execution');
  await layout(1280, 720);
  const failed = p.cdp.events.filter(e => e.method === 'Network.responseReceived' && e.params.response.status >= 400)
    .map(e => [e.params.response.status, e.params.response.url.split('/api/').pop().split('?')[0]]);
  assert.deepEqual(failed, []);
  assert.deepEqual(p.problems(), []);
  console.log('PASS no page or console errors or horizontal overflow');
}

try {
  await withServer(scratch, tag, async url => {
    const port = Number(new URL(url).port);
    assert.ok(port && ![33767, 43649, 46593].includes(port));
    console.log('Ephemeral server port', port);
    await withPage(scratch, 1280, 720, tag, url + '?unlock=builder', p => smoke(p, url), scratch, { webgl: true });
  }, (ok, label) => assert.ok(ok, label));
} finally {
  await rm(scratch, { recursive: true, force: true });
}
