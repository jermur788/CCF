// Run from the lab. "before" and "after" record five fresh sessions each. No argument runs the regression once.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fresh, add, idle, settle, output } from './session.mjs';

const phase = process.argv[2];
const path = output + '/timings.json';
const results = phase === 'after' ? JSON.parse(await readFile(path)) : {};
const runs = [];
// Only instrument the served modules. Count complete stand builds separately from calls that update overlays.
async function instrument(page) {
  await page.addInitScript(() => {
    window.recordStage = (name, fn) => {
      const start = performance.now();
      try { return fn(); }
      finally { window.trace?.push([name, performance.now() - start]); }
    };
    document.addEventListener('click', e => {
      if (e.target.closest('#execute')) {
        window.start = performance.now();
        window.trace = [];
      }
    }, true);
  });
  const targets = {
    'api.js':['applyPayload'],
    'main.js':['renderAll','renderPaneContents'],
    'panels/work-plan.js':['renderReceipt'],
    'map/view25d/adapter.js':['render','drawNow'],
  };
  for (const [file,names] of Object.entries(targets)) {
    await page.route('**/multi/' + file, async route => {
      const response = await route.fetch();
      let body = await response.text();
      for (const name of names) {
        const signature = 'function ' + name + '(';
        body = body.replace(signature, 'function ' + name + '(...args) { return window.recordStage("' + name +
          '", () => original_' + name + '(...args)); } function original_' + name + '(');
      }
      body = body.replace('currentBuild = buildStandScene(frame, primitives);',
        'currentBuild = window.recordStage("build", () => buildStandScene(frame, primitives));')
        .replace('const background = new Map();', 'const background = window.packLoads = new Map();');
      await route.fulfill({response,body});
    });
  }
}
async function run(page) {
  await add(page,60);
  await page.click('#approve');
  await page.waitForSelector('#execute:enabled');
  await idle(page);
  await settle(page);
  await page.click('#execute');
  await page.waitForFunction(() => store.state.view.events.length === 1 && !store.state.busy &&
    store.state.planProjection && store.state.batchPruneQuote?.key === store.rootKey() &&
    !packLoads.has('deadwood'));
  await settle(page);
  const row = await page.evaluate(() => {
    const total = performance.now() - start;
    const entries = performance.getEntriesByType('resource').filter(r => r.startTime >= start);
    const requests = entries.filter(r => r.name.endsWith('/plan/execute'));
    const req = requests[0];
    const timings = Object.fromEntries(req.serverTiming.map(x => [x.name,x.duration]));
    const count = key => trace.filter(([name]) => name === key).length;
    const time = key => trace.reduce((s,[name,ms]) => s + (name === key ? ms : 0),0);
    const state = store.state;
    const {view,stage4,ecology,economy} = state;
    const final = JSON.stringify({view,stage4,ecology,economy}).replaceAll(view.sessionId,'SESSION');
    return { total, ...timings, bytes:req.decodedBodySize, request:req.duration,
      apply:time('applyPayload') - time('renderAll'), map:time('render'), panel:time('renderPaneContents'),
      receipt:time('renderReceipt'), requests:requests.length, builds:count('build'), draws:count('drawNow'),
      renders:count('renderAll'), receipts:count('renderReceipt'), trace,
      resources:entries.map(r => [r.name.split('/').pop(),r.startTime-start,r.duration]),
      felled:view.events[0].areas[0].fells.length, final };
  });
  const final = row.final;
  delete row.final;
  row.state = createHash('sha256').update(final).digest('hex');
  if (phase && !runs.length) await writeFile(output + '/' + phase + '-state.json',final);
  console.log(JSON.stringify(row));
  assert.equal(row.felled,60);
  assert.equal(row.requests,1);
  assert.equal(row.renders,1);
  if (phase !== 'before') {
    assert.ok(row.total < 10000);
    assert.equal(row.builds,1);
    assert.equal(row.draws,1);
    assert.equal(row.receipts,1);
    if (row.envelopes !== undefined) assert.equal(row.envelopes,1);
    if (results.before) assert.equal(row.state,results.before[0].state);
  }
  runs.push(row);
}
for (let i=0; i<(phase ? 5 : 1); ++i) await fresh(run,instrument);
if (phase) await writeFile(path, JSON.stringify({...results,[phase]:runs},null,2));
