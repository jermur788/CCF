// Run from the lab after the Release build. The shared harness isolates the server and Chromium profile.
// Set up time and individual marks through fenced commands. Use real Tab keys and the actual lesson controls.
import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { makeScratch, withServer, withPage } from '../tutorial-flow-fix/harness.mjs';

const scratch = await makeScratch();
const desktop = cdp => cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.chrome ??= {};
  window.chrome.webview = { postMessage(m) { window.walkKind = m.walkKind; }, addEventListener() {}, removeEventListener() {} };
` });
async function run(url, p) {
  const wait = expr => p.wait(expr, expr, 90000);
  const click = async selector => {
    const node = 'document.querySelector(' + JSON.stringify(selector) + ')';
    await wait(node + ' && !' + node + '.disabled');
    await p.js(node + '.click()');
  };
  const step = id => wait('document.querySelector(\'[data-tutorial-step-id="' + id + '"]\')');
  const start = id => click('[data-tutorial-start="' + id + '"]');
  const stage4 = 's1-04-expanding-light';
  const locked = () => p.js(`document.querySelector('[data-tutorial-start="${stage4}"]').disabled`);
  await wait("document.querySelector('#intro-screen').open");
  const heading = await p.js("document.querySelector('#intro-screen .title0').outerHTML");
  for (let i = 0; i < 3; i++) await click('[data-intro-page="' + i + '"] ' + (i === 2 ? '[data-intro-begin]' : '[data-intro-next]'));
  await click('#start-guided');
  await click('[data-briefing-begin]');
  await wait("window.walkKind === 'intro'");
  const title = await p.js(`(() => {
    const veil = document.querySelector('#opening-veil');
    const box = veil.querySelector('.title0');
    const dialog = document.querySelector('#walk-dialog');
    const a = box.getBoundingClientRect(), b = dialog.getBoundingClientRect();
    return [box.outerHTML, veil.querySelector('label').textContent, document.querySelector('#walk-title').textContent,
      box.checkVisibility() && dialog.open && (a.right < b.left || a.bottom < b.top),
      veil.querySelector('progress').checkVisibility(), [...document.querySelectorAll('.title0')].filter(n => n.checkVisibility()).length];
  })()`);
  assert.deepEqual(title, [heading, 'Opening the woodland in 3D…', 'Opening the woodland in 3D…', true, true, 1]);
  await p.click('#walk-cancel');
  await wait("document.querySelector('#opening-veil').hidden");
  console.log('PASS single opening title and unobstructed walk controls');
  await step('camera');
  for (const id of ['observe', 'trees', 'crop']) { await click('#tutorial-continue'); await step(id); }
  await wait("document.querySelector('#tutorial-example')");
  assert.match(await p.js("document.querySelector('#tutorial-example').textContent"), /99/);
  console.log('PASS starter example on screen');

  const store = "import(new URL('multi/store.js', location.href))";
  const refresh = async () => {
    await p.idle();
    await p.js("import(new URL('multi/commands.js', location.href)).then(m => m.reread(false))");
  };
  let view = await p.js(store + '.then(m => m.state.view)');
  async function post(path, body = {}) {
    const { sessionId, source, planStateRevision } = view;
    const r = await fetch(new URL('api/multi/' + path, url), { method: 'POST',
      headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fence: { sessionId, source, planStateRevision }, ...body }) });
    const data = await r.json();
    assert.equal(r.status, 200, path + ' ' + data.refusal?.code);
    if (data.view) view = data.view;
    return data;
  }
  const areaId = view.areas[0].areaId;
  async function advance(year) {
    while (view.source.ecologicalYear < year) await post('year/advance', { consentToCancelWork: false });
    await refresh();
  }
  async function execute() {
    await post('plan/approve');
    const { planId, executionKey } = view.approved;
    await post('plan/execute', { planId, executionKey });
  }
  async function thin() {
    const rack = view.areas[0];
    const unmarked = rack.trees.filter(t => t.isLiving && !rack.cropTreeIds.includes(t.treeId));
    for (const tree of unmarked.slice(0, 2)) await post('pending/add', { areaId, treeId: tree.treeId, reason: 'Release' });
  }
  async function tabReview() {
    for (let count = 0; count < 60; count++) {
      const rack = view.areas[0];
      const next = (await post('candidates')).crop.find(t => t.areaId === areaId && !rack.cropTreeIds.includes(t.treeId));
      if (!next) break;
      await post('crop/mark', { areaId, treeId: next.treeId });
    }
    await refresh();
    await click('#cand-crop-toggle');
    await wait(store + '.then(({state:s,rootKey}) => s.candidateFilter.crop && s.candidates?.key === rootKey())');
    const ids = await p.js(store + '.then(({state:s}) => s.candidates.crop.filter(t => t.areaId === s.areaId && !s.view.areas[0].cropTreeIds.includes(t.treeId)))');
    assert.deepEqual(ids, []);
    const tab = async modifiers => {
      for (const type of ['rawKeyDown', 'keyUp']) await p.cdp.send('Input.dispatchKeyEvent',
        { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers });
      return p.js(store + '.then(m => m.selectedId())');
    };
    const previous = await p.js(store + '.then(m => m.selectedId())');
    assert.equal(await tab(0), previous);
    assert.equal(await tab(8), previous);
    await click('#cand-crop-toggle');
    await p.js("document.querySelector('#view25d-host').focus()");
    const a = await tab(0), b = await tab(0);
    assert.ok(a && b && a !== b && [a, b].every(id => view.areas[0].cropTreeIds.includes(id)));
    assert.equal(await tab(8), a);
    console.log('PASS Tab and Shift+Tab at Year', view.source.ecologicalYear, a, b);
  }
  async function extend() {
    await p.click('#extend-tab');
    await wait("document.querySelector('#extend-treatment').dataset.extendState === 'ready'");
    assert.ok(await p.js(store + '.then(m => m.state.extendTreatment.catalogue.source.removedTreeCount >= 2)'));
    await click('#extend-dismiss');
    console.log('PASS manual Rack 1 Extend at Year', view.source.ecologicalYear);
  }

  await start('s1-02-second-thinning');
  await step('review');
  await advance(4);
  await tabReview();
  await click('#tutorial-continue');
  await step('wave2');
  await thin();
  await refresh();
  await step('execute');
  await execute();
  await refresh();
  await step('advance2');
  await advance(8);
  await click('#learn-step [data-tutorial-state="complete"] button.primary');
  await step('compare1');
  assert.match(await p.js("document.querySelector('#tutorial-step-prompt').textContent"), /third thinning/);
  await thin();
  await refresh();
  await extend();
  await execute();
  await refresh();
  for (const id of ['regen-lens', 'inspect-gap', 'choose-planting']) { await click('#tutorial-continue'); await step(id); }
  const spot = view.areas[0].trees.find(t => !t.isLiving);
  await post('plant/add', { areaId, speciesId: 'beech', xM: spot.xm, zM: spot.zm });
  await refresh();
  await step('review-plant-plan');
  await execute();
  await refresh();
  await step('advance-regen');
  assert.ok(await locked());
  await advance(11);
  await step('advance-regen');
  assert.ok(await locked());
  await advance(12);
  await step('inspect-young-trees');
  assert.equal(await locked(), false);
  await click('#tutorial-continue');
  await step('chapter2-complete');
  await click('#tutorial-continue');
  await click('#learn-step [data-tutorial-state="complete"] button.primary');
  await step('cycle-rhythm');
  console.log('PASS Stage 4 blocked at Years 8 and 11, started at 12');
  await tabReview();
  await thin();
  await refresh();
  await extend();
  assert.deepEqual(p.problems(), []);
}
try {
  await withServer(scratch, 'b11', url => withPage(scratch, 1280, 720, 'walk', url, p => run(url, p), scratch,
    { webgl: true, beforeNavigate: desktop }));
} finally { await rm(scratch, { recursive: true }); }
