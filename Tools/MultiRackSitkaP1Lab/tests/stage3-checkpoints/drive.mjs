// Headless desktop/Unity stand-ins. The page registers each walk and the client uses the real local bridge.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';
import { throughIntroduction } from '../shared/opening-flow.mjs';
import { scenarioOneLessonIds } from '../../src/Ui/multi/tutorial/curriculum.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2], width = Number(process.argv[3]), height = width * 9 / 16;
assert.ok(output && [1280, 1920].includes(width), 'supply an external proof directory and width 1280 or 1920');
await mkdir(output, { recursive: true });
const sha = data => createHash('sha256').update(data).digest('hex');
const agentFile = new URL('../../fixtures/checkpoints/agent-stage3.ccf2d.json', import.meta.url);
const frozen = sha(await readFile(agentFile));
const stages = scenarioOneLessonIds();

await withFreshServer(async ({ baseUrl, url, xdg }) => {
  assert.ok(!['33767', '43649', '46593', '34567'].includes(new URL(url).port));
  const myFile = join(xdg, 'ccf-multi-2d-saves', 'checkpoints', 'my-stage3.ccf2d.json');
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), headless: true,
    args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), r.url().slice(baseUrl.length)]); });
  await page.addInitScript(() => {
    window.messages = [];
    window.chrome.webview = { postMessage: message => window.messages.push(message) };
  });
  const click = selector => page.locator(selector).click();
  const idle = () => page.waitForFunction(() => !store.state.busy && !store.state.batch && !store.state.queueRunning);
  const step = async id => {
    await page.locator('#learn-step [data-tutorial-step-id="' + id + '"]').waitFor();
    await idle();
    console.log(id);
  };
  const course = () => page.evaluate(() => JSON.parse(localStorage.getItem('ccf.multi.tutorial.v1')));
  async function ready() {
    await page.evaluate(async () => {
      window.store = await import('./multi/store.js');
      window.diag = (await import('./multi/map/view25d/adapter.js')).getActiveView25dDiagnostics;
    });
  }
  async function api(route, body) {
    const response = await fetch(baseUrl + 'api/' + route, body ? { method: 'POST',
      headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    const data = await response.json();
    assert.equal(response.status, 200, route + ' ' + JSON.stringify(data.refusal ?? data.error));
    return data;
  }
  // The host gives each load a fresh authority. Compare the engine's woodland, work and annual history without that ID.
  async function stand() {
    const { view, ecology, recipe, stage4 } = await api('multi/view');
    delete ecology.sessionId;
    delete stage4.sessionId;
    return sha(JSON.stringify([view.source, view.areas, view.events, view.annualHistory, view.pending, view.approved,
      ecology, recipe, stage4]));
  }
  async function proof(name, dialog = false) {
    const layout = await page.evaluate(async isDialog => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const root = document.querySelector(isDialog ? '#saves-dialog' : '#tutorial-dock');
      const nodes = [...document.querySelectorAll(isDialog ?
        '#saves-dialog summary, #saves-dialog button, #saves-dialog input, #checkpoint-status, #checkpoint-reason' :
        '#tutorial-dock, #menu-open, #walk-rack, #lens-dock, #view25d-tools, #woodland-minimap')].filter(n => n.offsetHeight);
      const issues = [];
      const boxes = [];
      for (const n of nodes) {
        const { x, y, right, bottom } = n.getBoundingClientRect();
        const id = n.id || n.tagName;
        if (x < 0 || y < 0 || right > innerWidth + 1 || bottom > innerHeight + 1 ||
            n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1) issues.push('clipped ' + id);
        for (const b of boxes) if (Math.min(right, b.right) - Math.max(x, b.x) > 1 &&
          Math.min(bottom, b.bottom) - Math.max(y, b.y) > 1) issues.push(id + ' overlaps ' + b.id);
        boxes.push({ id, x, y, right, bottom });
      }
      if (scrollX || [document.documentElement, document.body, root].some(n => n.scrollWidth > n.clientWidth + 1))
        issues.push('overflow');
      return { boxes, issues };
    }, dialog);
    await page.screenshot({ path: join(output, name + '-' + width + '.png') });
    console.log(name, JSON.stringify(layout));
    assert.deepEqual(layout.issues, []);
    assert.ok(layout.boxes.length >= 4);
  }
  async function open() {
    if (!await page.isVisible('#start-menu')) await click('#menu-open');
    await click('#saves-open');
    if (!await page.isVisible('#checkpoint-agent')) await click('#playtest-checkpoints summary');
    await page.waitForFunction(() => document.querySelector('#checkpoint-status').textContent.startsWith('My Stage 3 Checkpoint'));
  }
  async function loaded() {
    await page.locator('#saves-dialog').waitFor({ state: 'hidden' });
    await page.locator('#opening-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await step('gap');
    await page.waitForFunction(() => diag() && !diag().camera.snap.animating && !store.state.busy);
    const progress = await course();
    assert.equal(progress.activeLessonId, stages[2]);
    assert.equal(progress.lessons[stages[2]].activeStepId, 'gap');
    assert.equal(progress.lessons[stages[2]].checkpointSessionId, await page.evaluate(() => store.state.view.sessionId));
    for (const id of stages.slice(0, 2)) {
      assert.ok(progress.lessons[id].completed);
      assert.equal(progress.lessons[id].thenSnapshot, null);
      assert.deepEqual(progress.lessons[id].baselines, {});
    }
    assert.ok(await page.evaluate(() => store.state.scenarioOneWoodland && store.state.view.source.ecologicalYear === 8 &&
      !store.readGroundPin() && !store.state.historyOpen && store.state.view.areas.every(a => a.habitatTreeIds.length)));
    return stand();
  }
  async function walk(pin) {
    const previous = await page.evaluate(() => messages.length);
    await click('#walk-rack');
    await page.waitForFunction(n => messages.slice(n).some(m => m.type === 'ccf-walk-rack-3d'), previous);
    const registration = await api('unity-bridge/walk');
    assert.equal(registration.mode, pin ? 'mark' : 'observe');
    if (!pin) assert.equal(registration.objective.id, 's1-gap');
    const { leaseId } = await api('unity-bridge/lock', {});
    try {
      const snap = await api('unity-bridge/rack-snapshot?rack=' + registration.rackIndex);
      assert.equal(snap.stand.year, 8);
      if (pin) {
        assert.deepEqual(registration.groundPin, pin);
        const point = { areaId: pin.rackId, xM: pin.x, zM: pin.z };
        const reply = await api('unity-bridge/proposals', { leaseId, walkId: registration.walkId,
          fence: snap.fence, requestId: crypto.randomUUID(), planting: [
            { ...point, kind: 'Plant', speciesId: 'beech' }, { ...point, kind: 'Shelter' }] });
        assert.deepEqual(reply.planting.results.map(r => r.code), ['Accepted', 'Accepted']);
      }
    } finally { await api('unity-bridge/unlock', { leaseId }); }
    await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
  }
  async function plant() {
    await walk();
    await step('inspect-gap');
    await click('#overlays-toggle');
    await click('[data-overlay-choice="light"]');
    await click('#overlays-close');
    await click('[data-lens-btn="regeneration"]');
    await click('#mode-cell');
    await click('#zoom-fit');
    await page.waitForFunction(() => !diag().camera.snap.animating);
    const point = await page.evaluate(() => {
      const area = store.currentArea(), d = diag();
      for (const cell of [...store.s4Area(area.areaId).ground].sort((a, b) => b.lightIndex - a.lightIndex)) {
        const p = d.projectWorldToClient(area.extent.minXM + cell.centreU, cell.elevationM || 0,
          area.extent.minZM + area.extent.sideM - cell.centreV);
        if (!p || document.elementFromPoint(p.clientX, p.clientY)?.tagName !== 'CANVAS') continue;
        const hit = d.hitTestClientPoint(p.clientX, p.clientY);
        if (hit?.hitKind === 'ground' && hit.areaId === area.areaId &&
            area.trees.every(t => !t.isLiving || Math.hypot(t.xm - hit.xM, t.zm - hit.zM) >= 1.4)) return [p.clientX, p.clientY];
      }
    });
    assert.ok(point);
    await page.mouse.click(...point);
    await click('#cell-pin');
    const pin = await page.evaluate(() => store.readGroundPin());
    assert.ok(pin);
    await click('#tutorial-continue');
    await step('choose-planting');
    await walk(pin);
    await step('review-plant-plan');
    if (await page.isHidden('#approve')) await click('#workplan-open');
    await click('#approve');
    await click('#execute:enabled');
    await step('advance-regen');
    assert.ok(await page.evaluate(() => store.state.ecology.planted.some(t => t.speciesId === 'beech')));
    console.log('Executed sheltered beech', pin);
  }
  try {
    await page.goto(url);
    await throughIntroduction(page);
    await ready();
    await open();
    assert.ok(await page.isDisabled('#checkpoint-mine') && await page.isDisabled('#checkpoint-save'));
    assert.match(await page.innerText('#checkpoint-status'), /Not yet saved/);
    await proof('empty', true);
    await click('#checkpoint-agent');
    const agent = await loaded();
    await proof('agent');
    await page.reload();
    await throughIntroduction(page);
    await ready();
    await click('#start-guided');
    assert.equal(await loaded(), agent);
    // Keep an extra Habitat Tree so the personal stand is observably different before planting.
    const extra = await page.evaluate(() => {
      const a = store.currentArea();
      return store.treeLabel(a.trees.find(t => t.isLiving && !a.habitatTreeIds.includes(t.treeId) &&
        !a.cropTreeIds.includes(t.treeId)).treeId);
    });
    await page.fill('#quick-id', extra);
    await page.press('#quick-id', 'Enter');
    await page.waitForFunction(label => !store.state.busy && store.selectedId() && store.treeLabel(store.selectedId()) === label, extra);
    await click('#habitat-button');
    await page.waitForFunction(() => !store.state.busy && store.currentArea().habitatTreeIds.length === 2);
    const mine = await stand();
    assert.notEqual(mine, agent);
    await open();
    await click('#checkpoint-save');
    await page.locator('#checkpoint-mine:enabled').waitFor();
    assert.match(await page.innerText('#checkpoint-status'), /Saved · Year 8 · \d{4}-\d\d-\d\dT/);
    const saved = sha(await readFile(myFile));
    await proof('saved', true);
    await click('#checkpoint-save');
    await click('#app-confirm-cancel');
    await click('#saves-close');
    await click('#start-resume');
    await plant();
    assert.notEqual(await stand(), mine);
    // A cancelled discard and an unreadable reply must not publish the checkpoint or move the lesson.
    const before = await course(), changed = await stand();
    await open();
    await click('#checkpoint-mine');
    await click('#app-confirm-cancel');
    assert.deepEqual(await course(), before);
    await page.route('**/api/multi/checkpoints/load', route => route.fulfill({ status: 200, body: '' }), { times: 1 });
    await click('#checkpoint-mine');
    await click('#app-confirm-do');
    await page.locator('#saves-status.bad').waitFor();
    assert.deepEqual(await course(), before);
    assert.equal(await stand(), changed);
    await click('#saves-close');
    for (const [source, expected] of [['mine', mine], ['agent', agent], ['mine', mine]]) {
      await open();
      if (source === 'agent') {
        const { fence } = await api('multi/stand');
        const walk = await api('unity-bridge/walk', { fence, rackIndex: 0 });
        assert.equal(walk.state, 'opening');
      }
      await click('#checkpoint-' + source);
      await click('#app-confirm-do');
      assert.equal(await loaded(), expected);
      assert.equal((await api('unity-bridge/walk')).state, 'idle');
      if (source === 'mine') await proof('mine');
      await plant();
      assert.equal(sha(await readFile(myFile)), saved);
      assert.equal(sha(await readFile(agentFile)), frozen);
    }
    assert.deepEqual(errors, []);
    console.log('PASS', width, { agent, mine, frozen, saved });
  } catch (error) {
    console.error(await page.locator('#learn-step').textContent().catch(() => ''), errors);
    await page.screenshot({ path: join(output, 'failure-' + width + '.png') });
    throw error;
  } finally { await browser.close(); }
});
