// From the lab after a Release UI build. Arguments: evidence directory and 1280 or 1920.
import assert from 'node:assert/strict';
import { throughIntroduction } from '../shared/opening-flow.mjs';
import { playSquares } from './square-session.mjs';
import { firstBeech, queueBeech } from './beech-map.mjs';
import { queueOak } from './oak-map.mjs';

await playSquares(true, async ({ page, api, click, idle, step, shot }) => {
  const view = () => api('multi/view');
  const command = async (route, body) => api('multi/' + route, { fence: (await api('multi/stand')).fence, ...body });
  const next = () => click('#tutorial-continue');
  const count = async () => (await view()).ecology.planted.filter(t => t.speciesId === 'sessile-oak').length;
  const oakLesson = { id: 's1-04-expanding-light', stage: 4, plantSpeciesId: 'sessile-oak' };
  async function walk(lesson, closing = false) {
    await page.evaluate(() => {
      window.launch = null;
      window.chrome.webview.postMessage = message => {
        if (message.type === 'ccf-walk-rack-3d') window.launch = message;
      };
    });
    const registration = page.waitForResponse(r => r.url().endsWith('/unity-bridge/walk') && r.request().method() === 'POST');
    await click('#walk-rack');
    const response = await registration;
    assert.equal(response.status(), 200);
    const request = response.request().postDataJSON(), opened = await response.json();
    const bridgeUrl = new URL('./', response.url()).href;
    await page.waitForFunction(() => window.launch !== null);
    assert.deepEqual(await page.evaluate(() => window.launch), { type: 'ccf-walk-rack-3d', bridgeUrl,
      rackIndex: request.rackIndex, observeOnly: closing, walkKind: 'rack' });
    const { leaseId } = await api('unity-bridge/lock', {});
    try {
      const status = await api('unity-bridge/status');
      const snapshot = await api('unity-bridge/rack-snapshot?rack=' + request.rackIndex);
      assert.equal(status.walkLesson, true);
      for (const data of [request, opened, status, snapshot.walk, await api('unity-bridge/walk')]) {
        if (lesson) assert.deepEqual(data.lesson, lesson);
        else assert.ok(!('lesson' in data));
      }
      for (const data of [request, opened, snapshot]) {
        if (closing) assert.equal(data.objective.id, 's1-closing');
        else assert.equal(data.objective, null);
      }
      console.log('Walk', JSON.stringify({ request, reply: opened }));
    } finally { await api('unity-bridge/unlock', { leaseId }); }
    await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
    await idle();
    assert.ok(!('lesson' in await api('unity-bridge/status')));
    assert.ok(!('lesson' in await api('unity-bridge/walk')));
    assert.equal((await api('unity-bridge/rack-snapshot?rack=' + request.rackIndex)).walk, null);
  }
  async function plan() {
    if (!await page.isVisible('#pane-plan')) await click('#workplan-open');
    await idle();
  }
  async function execute() {
    await plan();
    await click('#approve');
    await click('#execute:enabled');
    await idle();
  }
  async function save(name) {
    await click('#menu-open');
    await click('#saves-open');
    await page.fill('#save-slot', name);
    const saved = page.waitForResponse(r => r.url().endsWith('/multi/save'));
    await click('#save-do');
    assert.equal((await (await saved).json()).saved.schemaVersion, 3);
    await page.waitForSelector('[data-load="' + name + '"]');
    await click('#saves-close');
    await click('#start-resume');
    await idle();
  }
  async function load(name) {
    await click('#menu-open');
    await click('#saves-open');
    await click('[data-load="' + name + '"]');
    await click('#load-do');
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    await page.locator('#opening-veil').waitFor({ state: 'hidden' });
    await idle();
  }
  async function skip(from, to, first = false) {
    const long = to - from === 8;
    await click('#advance-more');
    await page.waitForSelector('#skip-review');
    if (from === 8) assert.ok(await page.isHidden('#skip-cycles-2'));
    else {
      assert.match(await page.innerText('#skip-cycles-2-label'), /Skip 8 years/);
      if (first) {
        assert.match(await page.innerText('#skip-review-label'), /Year 16/);
        assert.match(await page.innerText('#skip-review-sub'), /4 years/);
        assert.ok(await page.isHidden('#skip-cycles-3'));
        assert.match(await page.innerText('#skip-cycles-2-label'), /Year 20/);
        await shot('04-time-menu');
      }
    }
    await click(long ? '#skip-cycles-2' : '#skip-review');
    await page.waitForSelector('#skip-dialog[open]');
    assert.equal(await page.innerText('#skip-confirm'), 'Skip ' + (to - from) + ' years');
    assert.equal((await view()).view.source.ecologicalYear, from);
    if (first) await shot('05-confirm');
    const reply = page.waitForResponse(r => r.url().endsWith('/year/skip'));
    await click('#skip-confirm');
    const response = await reply;
    if (long) assert.equal(response.request().postDataJSON().cycles, 2);
    const years = Array.from({ length: to - from }, (_, i) => from + i + 1);
    assert.deepEqual((await response.json()).completedYears.map(y => y.yearAfter), years);
    await page.waitForFunction(y => store.state.view.source.ecologicalYear === y && !store.state.busy, to);
    assert.deepEqual((await view()).view.annualHistory.slice(-years.length).map(y => y.yearAfter), years);
    console.log('Recorded years', years.join(', '));
  }
  function woodland({ view, ecology, stage4 }) {
    // Loading creates a fresh session. Compare everything else, including
    // individual trees, all annual records, planting, ground and light.
    const withoutSession = ({ sessionId, ...data }) => data;
    return [view, ecology, stage4].map(withoutSession);
  }

  await walk({ id: '02-bringing-on-next-generation', stage: 3, plantSpeciesId: 'beech' });
  await firstBeech(page, step);
  await queueBeech(page, 8);
  await step('review-plant-plan');
  await execute();
  await step('advance-regen');
  await skip(8, 12);
  await step('inspect-young-trees');
  await next();
  await page.getByRole('button', { name: 'Start Stage 4', exact: true }).click();
  await step('cycle-rhythm');
  await shot('01-stage4');
  const opening = await page.innerText('#learn-step');
  await click('#history-open');
  await click('#history-close');
  await step('structure');
  await next();
  await step('independent');
  await shot('02-oak-goal');
  await walk(oakLesson);
  await walk(oakLesson);
  assert.equal(await count(), 0);
  await click('#advance-more');
  assert.ok(await page.isHidden('#skip-cycles-2'));
  await click('#advance-more');
  await save('before');
  await queueOak(page, true);
  await execute();
  assert.equal(await count(), 1);
  const current = () => page.getAttribute('#learn-step [data-tutorial-step-id]', 'data-tutorial-step-id');
  console.log('Opening:', opening, 'Step after one oak:', await current());
  const afterOne = await current();
  await load('before');
  await queueOak(page, true);
  await queueOak(page);
  await plan();
  const orders = page.locator('#pane-plan .eco-orders .order-reason');
  assert.equal(await orders.count(), 2);
  for (const order of await orders.all()) assert.match(await order.innerText(), /Sessile oak/);
  await page.locator('#pane-plan .eco-orders').filter({ hasText: 'Sessile oak' }).evaluate(list => list.scrollIntoView({ block: 'center' }));
  await shot('03-plan');
  await click('#approve');
  await page.waitForSelector('#execute:enabled');
  assert.equal(await count(), 0);
  const beforeExecute = await current();
  await click('#execute');
  await step('cycle-review');
  assert.equal(await count(), 2);
  await click('#advance-more');
  const unlocked = await page.isVisible('#skip-cycles-2');
  await click('#advance-more');
  assert.deepEqual({ oakGoal: opening.includes('Sessile oak'), afterOne, beforeExecute, unlocked },
    { oakGoal: true, afterOne: 'independent', beforeExecute: 'independent', unlocked: true });
  await save('pair');
  await page.reload();
  await throughIntroduction(page);
  await click('#start-guided');
  await page.locator('#opening-veil').waitFor({ state: 'hidden' });
  await page.evaluate(async () => {
    window.store = await import('./multi/store.js');
    window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
  });
  await step('cycle-review');
  await walk(oakLesson);
  await skip(12, 20, true);
  await step('final-history');
  await page.locator('#skip-summary').scrollIntoViewIfNeeded();
  assert.match(await page.innerText('#skip-summary'), /Year 12 → Year 20.*8 years stepped/s);
  await shot('06-summary');
  const skipped = woodland(await view());
  await save('reviewed');
  await load('before');
  await step('independent');
  assert.equal(await count(), 0);
  await load('pair');
  await step('cycle-review');
  await load('reviewed');
  await step('final-history');
  assert.deepEqual(woodland(await view()), skipped);
  await queueOak(page);
  await execute();
  assert.equal(await count(), 3);
  await skip(20, 28);
  await step('final-history');
  await click('#history-open');
  await click('#history-close');
  await step('closing');
  await walk(oakLesson, true);
  await step('finish');
  await next();
  await walk(null);
  await page.getByRole('button', { name: 'Continue in free play' }).click();
  await walk(null);
  await skip(28, 36);
  await skip(36, 40);
  assert.ok(await page.isHidden('#learn-step [data-tutorial-step-id]'));
  await shot('07-year40');

  // Independently replay from the pre-skip slot after the interactive route has finished.
  await command('load', { slot: 'pair', confirmDiscardUnsaved: true });
  for (let i = 0; i < 8; ++i) await command('year/advance', { consentToCancelWork: false });
  assert.deepEqual(woodland(await view()), skipped);
  console.log('PASS eight single years match, Save v3 round trip and Year 40');
});
