// Run from the lab after the Release UI build. Only the desktop message receiver is simulated.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromiumLaunchArgs, defaultChromiumExecutable, withFreshServer } from '../shared/chromium-boot.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.argv[2];
assert.ok(output, 'provide an external screenshot directory');
await mkdir(output, { recursive: true });
let passed = 0;
async function play({ url, baseUrl }, width, height, live) {
  const name = width + '-' + (live ? 'bridge' : 'browser');
  const browser = await chromium.launch({ executablePath: defaultChromiumExecutable(), args: chromiumLaunchArgs(width, height) });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(18000);
  const errors = [];
  const registrations = [];
  let snapshots = 0;
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text())) errors.push(m.text());
  });
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/unity-bridge/walk')) registrations.push(r.postDataJSON());
    if (r.url().endsWith('/unity-bridge/rack-snapshot?rack=0')) snapshots++;
  });
  const shot = label => page.screenshot({ path: join(output, name + '-' + label + '.png') });
  const click = selector => page.locator(selector).click();
  async function step(id) {
    await page.locator('[data-tutorial-step-id="' + id + '"]').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      document.body.scrollWidth <= innerWidth && !scrollX), id + ' horizontal fit');
  }
  async function api(path, body) {
    const response = await fetch(new URL(path, baseUrl + 'api/unity-bridge/'), body === undefined ? {} : {
      method: 'POST', headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, 200, path + ' ' + data.error?.code);
    return data;
  }
  const rack = () => api('rack-snapshot?rack=0');
  const view = async () => (await api('../multi/view')).view;
  const idle = () => page.waitForFunction(() => !window.store.state.busy && !window.store.state.batch);
  // Use the page's normal example-selection hook to aim deterministically, then click the Tree tab controls.
  async function select(tree) {
    await idle();
    await page.evaluate(({ areaId, treeId }) => window.store.hooks.focusTutorialExample({ areaId, treeId }), tree);
    await page.waitForFunction(id => window.store.currentReport()?.targetTreeId === id, tree.treeId);
  }
  async function mark(tree, kind) {
    await select(tree);
    await click('#' + kind + '-button');
    await page.waitForFunction(({ treeId, kind }) => window.store.state.view.areas[0][kind + 'TreeIds'].includes(treeId),
      { treeId: tree.treeId, kind });
    await idle();
  }
  async function add(count) {
    const total = (await view()).pending.length + count;
    for (let i = 0; i < count; i++) await page.locator('.comp-rows input[data-draft]:enabled:not(:checked)').first().click();
    await click('#add-button');
    await page.waitForFunction(n => window.store.state.view.pending.length === n, total);
    await idle();
  }
  const free = t => !t.inBuffer && t.isLiving && !t.cropTree && !t.habitatTree && !t.pendingFell;
  const candidate = async kind => {
    const trees = (await rack()).trees.filter(free);
    const highlighted = trees.find(t => t.candidate[kind]);
    return highlighted || (kind === 'habitat' && trees.find(t => !t.candidate.crop));
  };
  async function launch(index, kind) {
    await page.waitForFunction(n => window.messages.length === n, index + 1);
    const message = await page.evaluate(() => window.messages.at(-1));
    assert.equal(message.walkKind, kind);
    assert.equal(message.observeOnly, kind === 'intro');
    assert.equal(message.rackIndex, 0);
    const registration = registrations[index];
    assert.equal(registration.walkKind, kind);
    assert.equal(registration.mode, kind === 'intro' ? 'observe' : 'mark');
    const { leaseId } = await api('lock', {});
    const snapshot = await rack();
    assert.equal(snapshot.observeOnly, message.observeOnly);
    assert.deepEqual(snapshot.objective, registration.objective);
    return { leaseId, snapshot };
  }
  try {
    if (live) await page.addInitScript(() => {
      window.messages = [];
      window.chrome.webview = { postMessage: value => window.messages.push(value) };
    });
    await page.goto(url);
    for (let n = 0; n < 2; n++) await click('[data-intro-page="' + n + '"] [data-intro-next]');
    await click('[data-intro-begin]');
    await click('#start-guided');
    await click('[data-briefing-begin]');
    if (live) {
      const { leaseId, snapshot } = await launch(0, 'intro');
      assert.equal(snapshot.objective, null);
      await api('unlock', { leaseId });
      await page.locator('#walk-dialog').waitFor({ state: 'hidden' });
      await click('#walk-dismiss');
    } else assert.equal(await page.evaluate(() => window.chrome?.webview), undefined);
    await step('camera');
    await page.locator('#view25d-host canvas').waitFor();
    await page.locator('.view25d-veil').waitFor({ state: 'hidden', timeout: 45000 });
    await page.evaluate(async () => { window.store = await import('./multi/store.js'); });
    for (const id of ['observe', 'trees', 'crop']) {
      await click('#tutorial-continue');
      await step(id);
    }
    const start = await rack();
    const candidates = start.trees.filter(t => free(t) && t.candidate.crop);
    assert.ok(candidates.length >= 4);
    if (live) {
      // The bridge projects this same engine report into rivalsOf only once a candidate is retained.
      const counts = [];
      for (const { areaId, treeId } of candidates) {
        const { competition } = await api('../multi/competition', { fence: start.fence, areaId, treeId });
        counts.push(competition.topFive.length);
      }
      console.log(name, 'Rack 1 candidates', counts.length, 'minimum ranked competitors', Math.min(...counts));
      assert.ok(counts.every(n => n >= 2));
    }
    await mark(candidates[0], 'crop');
    await step('mark');
    await add(1);
    await step('habitat');
    await mark(await candidate('habitat'), 'habitat');
    await step('walk-mark');
    const progress = page.locator('[data-progress-key="rack-marks"]');
    assert.equal(await progress.textContent(), 'Crop Trees marked: 0/1 · Habitat Trees: 0/1 · Competitors marked: 0/2');
    assert.equal(await page.locator('#walk-rack.tutorial-spotlight').count(), live ? 1 : 0);
    await shot('practice');
    const before = await view();
    const crop = await candidate('crop');
    if (live) {
      await click('#workplan-open');
      await page.locator('#pane-plan').waitFor();
      await click('#walk-rack');
      const { leaseId, snapshot } = await launch(1, 'rack');
      const targets = { CropTree: 1, HabitatTree: 1, PendingFell: 2 };
      assert.deepEqual(snapshot.objective.completeAt, targets);
      assert.deepEqual(snapshot.objective.targets, targets);
      let fence = snapshot.fence;
      async function propose(treeId, mark, rivalOf) {
        const result = await api('proposals', { leaseId, walkId: snapshot.walk.walkId, requestId: crypto.randomUUID(),
          fence, proposals: [{ treeId, mark, rivalOf }] });
        assert.equal(result.accepted, 1, result.results[0].reason);
        fence = result.fence;
        return result.progress;
      }
      await propose(crop.treeId, 'CropTree');
      const retained = await rack();
      const rivals = retained.rivalsOf[crop.treeId].filter(r => retained.trees.some(t => t.treeId === r.treeId && free(t)));
      const choices = retained.trees.filter(t => free(t) && !rivals.some(r => r.treeId === t.treeId));
      const habitat = choices.find(t => t.candidate.habitat) || choices.find(t => !t.candidate.crop);
      assert.ok(habitat && rivals.length >= 2);
      await propose(habitat.treeId, 'HabitatTree');
      assert.equal((await propose(rivals[0].treeId, 'PendingFell', crop.treeId)).complete, false);
      assert.deepEqual(await propose(rivals[1].treeId, 'PendingFell', crop.treeId), { ...targets, complete: true });
      await api('unlock', { leaseId });
      await page.locator('#walk-banner').waitFor();
      await step('walk-review');
      await page.locator('#pane-plan').waitFor();
      const receipt = await page.locator('#walk-result').textContent();
      assert.match(receipt, /4 marks staged.*Crop Trees: 1 · Habitat Trees: 1 · Pending Fell proposals: 2.*awaiting your approval.*Nothing was automatically approved or felled/s);
      assert.equal(await page.locator('#walk-marks li').count(), 4);
      const synced = await page.evaluate(() => window.store.state.view);
      assert.equal(synced.approved, null);
      assert.deepEqual(synced.source, before.source);
      assert.ok(synced.areas[0].cropTreeIds.includes(crop.treeId) && synced.areas[0].habitatTreeIds.includes(habitat.treeId));
      assert.deepEqual(synced.pending, (await view()).pending);
      assert.equal(synced.pending.filter(o => o.reason.includes('marked in 3D')).length, 2);
      const layout = await page.evaluate(() => {
        const banner = document.querySelector('#walk-banner');
        const text = document.querySelector('#walk-result');
        const box = banner.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(text);
        const inside = r => r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
        const visible = [...range.getClientRects()].every(r => inside(r) && [r.left + 1, r.right - 1].every(x =>
          banner.contains(document.elementFromPoint(x, r.top + r.height / 2))));
        const clear = ['#side', '#pane-plan', '#tutorial-dock'].every(id => {
          const r = document.querySelector(id).getBoundingClientRect();
          return r.left >= box.right || r.right <= box.left || r.top >= box.bottom || r.bottom <= box.top;
        });
        return { visible, clear, fits: box.left >= 0 && box.top >= 0 && box.bottom <= innerHeight && box.right <= innerWidth &&
          [text, banner].every(n => n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight) };
      });
      await shot('receipt');
      console.log(name, 'receipt', layout);
      assert.deepEqual(layout, { visible: true, clear: true, fits: true });
      await click('#walk-dismiss');
    } else {
      assert.match(await page.locator('#learn-step').innerText(), /Mark Rack 1 in Overhead/);
      await mark(await candidate('habitat'), 'habitat');
      await mark(crop, 'crop');
      await add(1);
      await step('walk-mark');
      assert.match(await progress.textContent(), /1\/1.*1\/1.*1\/2/);
      await select(crop);
      await add(1);
      await step('walk-review');
      assert.doesNotMatch(await page.locator('#learn-step').innerText(), /3D/);
    }
    await click('#tutorial-continue');
    await step('rack1-framework');
    await page.waitForFunction(() => +document.querySelector('[data-progress-key="crops-queued"]')?.dataset.value === 2);
    assert.ok(snapshots > 0);
    for (let i = 0; i < 2; i++) {
      await mark(await candidate('crop'), 'crop');
      if (await page.locator('[data-tutorial-step-id="rack1-framework"]').count()) await add(1);
    }
    await step('rack2-thinning');
    await click('#extend-tab');
    await click('#extend-accept');
    await step('prune');
    await click('#tutorial-continue');
    await step('thinning-execute');
    await shot('review');
    assert.equal((await view()).approved, null);
    assert.equal(registrations.length, live ? 2 : 0);
    assert.equal(await page.evaluate(() => {
      const canvas = document.querySelector('#view25d-host canvas');
      const gl = canvas.getContext('webgl2');
      return Boolean(gl && !gl.isContextLost() && gl.getError() === gl.NO_ERROR);
    }), true);
    assert.deepEqual(errors, []);
    console.log('PASS', name, 'through thinning-execute, zero console/page/WebGL errors, zero horizontal overflow');
    passed++;
  } catch (e) {
    await shot('failure');
    console.error(name, await page.locator('[data-tutorial-step-id]').getAttribute('data-tutorial-step-id', { timeout: 500 }).catch(() => null), errors);
    throw e;
  } finally { await browser.close(); }
}

try {
  const sizes = [[1920, 1080], [1280, 720]].filter(([width]) => !process.argv[3] || width === Number(process.argv[3]));
  assert.ok(sizes.length, 'optional width must be 1920 or 1280');
  for (const [width, height] of sizes) {
    for (const live of [true, false]) await withFreshServer(server => play(server, width, height, live), { label: 'flow-a' });
  }
  console.log(passed + ' PASS, 0 FAIL');
} catch (error) {
  console.error(passed + ' PASS, 1 FAIL', error.message.replace(/\/s\/[0-9a-f]{64}\//g, '/s/<capability>/'));
  process.exitCode = 1;
}
