// Build Release first. Run with the Playwright module, Chromium and a scratch evidence directory.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { prepare } from '../startup-perf/stand.mjs';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));
const output = process.argv[2];
await mkdir(output, { recursive: true });

// Revisit two specific stands from the review using the real pointer and keyboard.
async function checkControls(page, mixed, shot) {
  const key = k => page.keyboard.press(k);
  const control = id => page.locator('#branch-' + id);
  const selected = () => page.evaluate(() => store.selectedId());
  const focus = () => page.evaluate(() => document.activeElement.id);
  const id = mixed ? 'MA-A-0006' : 'MA-A-0003';
  const point = await page.evaluate(id => {
    const t = store.treeIn(store.state.areaId, id);
    for (const f of [.8, .6, .95, .4, .2]) {
      const p = diag().projectWorldToClient(t.xm, (t.elevationM || 0) + t.heightM * f, t.zm);
      if (diag().hitTestClientPoint(p.clientX, p.clientY)?.treeId === id) return p;
    }
  }, id);
  await page.mouse.click(point.clientX, point.clientY);
  await page.waitForFunction(id => store.selectedId() === id, id);
  if (!await page.evaluate(() => store.STAND_INSPECTION_ENABLED)) {
    const assertClosed = async () => {
      assert.equal(await selected(), id);
      assert.equal(await page.locator('#crop-inspect-open').isVisible(), false);
      assert.equal(await page.locator('#branch-controls').isVisible(), false);
      assert.equal(await page.evaluate(() => Boolean(currentInspection() || store.state.standInspection.open || diag().cropInspection.active)), false);
      assert.equal(await page.evaluate(() => glError()), 0);
    };
    await assertClosed();
    await key('i');
    await assertClosed();
    await page.mouse.click(point.clientX, point.clientY, { button: 'middle' });
    await assertClosed();
    await shot('inspection-hidden');
    return;
  }
  await page.waitForSelector('#crop-inspect-open');
  if (mixed) {
    await page.click('#crop-button');
    await page.waitForSelector('#competition-content input[data-draft]:not(:disabled)');
  }
  await key('i');
  await page.waitForFunction(() => diag().cropInspection.phase === 'open' && currentInspection().model.competitors.length === 5);
  await key('F6');
  assert.equal(await focus(), 'branch-spread');
  const stops = await page.locator('#branch-controls input, #branch-controls button').evaluateAll(nodes => nodes.map(n => n.id));
  await key('Tab');
  await key('Shift+Tab');
  assert.equal(await focus(), 'branch-spread');
  await key('Shift+F6');
  assert.equal(await focus(), 'view25d-host');
  await key('F6');
  for (const stop of stops) {
    assert.equal(await focus(), stop);
    assert.ok(await page.evaluate(() => document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'));
    await key('Tab');
  }
  assert.ok(!stops.includes(await focus()));

  const hover = async (rank, height) => {
    const p = await page.evaluate(({ rank, height }) => {
      const it = currentInspection().layer.overlayItems().find(t => t.rank === rank);
      return { id: it.treeId, ...diag().projectWorldToClient(it.x, it.y + height, -it.z) };
    }, { rank, height });
    await page.mouse.move(p.clientX, p.clientY);
    await page.waitForFunction(id => currentInspection().hoverId === id, p.id, { timeout: 3000 });
    return p;
  };
  for (const state of ['open', 'collapsed']) {
    await hover(1, 2.5);
    const collisions = await page.evaluate(() => {
      const r = document.querySelector('[data-readout] rect').getBoundingClientRect();
      return [...document.querySelectorAll('#branch-controls,[data-map-mode],#lens-dock,#view25d-tools,#crop-inspect-bar,#stand-inspection-ring-key,#woodland-minimap,#side,.ov-top-centre > *')]
        .filter(el => {
          const b = el.getBoundingClientRect();
          return b.width && b.height && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom;
        }).map(el => el.id);
    });
    await shot('hover-' + state);
    assert.deepEqual(collisions, []);
    await page.click('#inspector-toggle');
    await page.waitForFunction(collapsed => store.state.inspectorCollapsed === collapsed, state === 'open');
  }

  if (mixed) {
    const ticks = () => page.evaluate(() => currentInspection().layer.stats().clarity.felledPreview);
    for (const rank of [1, 2, 3, 4, 5]) {
      for (const h of [1.5, 2.5, 4]) {
        console.log('trunk', rank, h);
        const p = await hover(rank, h);
        await page.mouse.click(p.clientX, p.clientY);
        await page.waitForFunction(id => currentInspection().layer.stats().clarity.felledPreview.includes(id), p.id);
        assert.deepEqual(await ticks(), [p.id]);
        await key(String(rank));
        await page.waitForFunction(() => !currentInspection().layer.stats().clarity.felledPreview.length);
      }
    }
    await key('1');
    await key('2');
    await page.waitForFunction(() => currentInspection().layer.stats().clarity.felledPreview.length === 2);
    const draft = await ticks();
    await control('stumps').click();
    await key('Space');
    assert.ok(await control('stumps').isChecked());
    await control('ground').focus();
    await key('Space');
    await page.waitForFunction(() => currentInspection().layer.stats().stumpHeightM === 0);
    assert.deepEqual(await ticks(), draft);
    assert.equal(await page.evaluate(() => store.state.view.pending.length), 0);
    await key('1');
    await key('2');
  } else {
    await control('crop').click();
    await page.waitForFunction(() => currentInspection().layer.stats().cropCandidateRings > 0);
    const hidden = await page.evaluate(() => {
      const l = currentInspection().layer;
      return [l.group.children.filter(o => /^inspection-rim-(ordinary|large)$/.test(o.material?.name)).length,
        l.ringKeys.filter(k => ['ordinary', 'large'].includes(k)), document.querySelector('#stand-inspection-ring-key').textContent];
    });
    assert.deepEqual(hidden.slice(0, 2), [0, []]);
    assert.doesNotMatch(hidden[2], /neighbour/i);
    await shot('crop-filter');
    for (const id of ['crop', 'spread', 'stumps', 'metre']) {
      if (id !== 'crop') await control(id).click();
      if (id === 'spread') {
        const before = await control(id).inputValue();
        await key('ArrowRight');
        assert.equal(Number(await control(id).inputValue()), Number(before) + .1);
      }
      for (const direction of ['Tab', 'Shift+Tab']) {
        const old = await selected();
        await key(direction);
        await page.waitForFunction(old => store.selectedId() !== old && store.state.candidates.crop.some(c => c.treeId === store.selectedId()) &&
          currentInspection().model.crop.treeId === store.selectedId(), old);
        assert.equal(await focus(), 'branch-' + id);
      }
    }
  }
  await key('Escape');
  await page.waitForFunction(() => !currentInspection());
  if (mixed) {
    await page.click('#crop-button');
    await page.waitForFunction(id => !store.areaView(store.state.areaId).cropTreeIds.includes(id), id);
  }
}

async function run(browser, url, mixed, width) {
  const name = (mixed ? 'mixed' : 'scenario1') + '-' + width;
  const page = await browser.newPage({ viewport: { width, height: width * 9 / 16 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /GL_INVALID|WebGL.*(?:error|failed)|shader error/i.test(m.text())) errors.push(m.text());
  });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status()); });
  const shot = label => page.screenshot({ path: output + '/' + name + '-' + label + '.png' });
  const key = k => page.keyboard.press(k);
  const click = id => page.locator('#branch-' + id).click();
  const wait = predicate => page.waitForFunction(predicate);
  try {
    // Read the actual rendered meshes and camera without adding any product API.
    await page.route('**/map/view25d/adapter.js', async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('activeInstance = api;', `activeInstance = api;
        window.diag = () => api.getDiagnostics();
        window.currentInspection = () => inspection;
        window.glError = () => renderer.getContext().getError();`);
      await route.fulfill({ response, body });
    });
    const enter = async () => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.evaluate(async () => {
        document.getElementById('intro-screen').close();
        window.store = await import(new URL('multi/store.js', location.href));
      });
      await wait(() => window.diag && document.querySelector('.view25d-canvas') && !document.querySelector('.view25d-veil'));
      await key('Escape');
    };
    await enter();
    await checkControls(page, mixed, shot);
    // Keep the inspection-specific mesh and keyboard tests for builds exposing the feature.
    if (!await page.evaluate(() => store.STAND_INSPECTION_ENABLED)) {
      assert.deepEqual(errors, []);
      console.log('PASS', name, 'inspection disabled');
      return;
    }
    await enter();
    await key('g');
    await wait(() => store.state.candidates?.crop?.length && store.selectedId());
    const pick = await page.evaluate(mixed => {
      const area = store.areaView(store.state.areaId);
      const canvas = document.querySelector('.view25d-canvas');
      const d = diag();
      const ids = new Set(store.state.candidates.crop.map(c => c.treeId));
      // Prefer a broadleaf with a nearby Crop candidate so the ring rule is exercised on screen.
      const trees = area.trees.filter(t => t.isLiving && (!mixed || /oak|beech/.test(store.speciesOf(t.treeId))));
      for (const tree of trees) {
        if (!area.trees.some(t => ids.has(t.treeId) && t !== tree && Math.hypot(t.xm - tree.xm, t.zm - tree.zm) < 7)) continue;
        for (const fraction of [.8, .6, .95, .4]) {
          const p = d.projectWorldToClient(tree.xm, (tree.elevationM || 0) + tree.heightM * fraction, tree.zm);
          if (!p || document.elementFromPoint(p.clientX, p.clientY) !== canvas) continue;
          if (d.hitTestClientPoint(p.clientX, p.clientY)?.treeId === tree.treeId) {
            return { id: tree.treeId, x: p.clientX, y: p.clientY, species: store.speciesOf(tree.treeId) };
          }
        }
      }
      return { species: [...new Set(area.trees.map(t => store.speciesOf(t.treeId)))], candidates: ids.size };
    }, mixed);
    console.log(name, pick);
    assert.ok(pick.id, 'pick a visible tree');
    await key('g');
    await key('g');
    await page.mouse.click(pick.x, pick.y);
    await page.waitForFunction(id => store.selectedId() === id && !document.querySelector('#crop-inspect-open').hidden, pick.id);
    await key('i');
    await wait(() => diag().cropInspection.phase === 'open' && currentInspection().model.competitors.length === 5);
    const read = () => page.evaluate(() => {
      const { layer, model } = currentInspection();
      const items = layer.overlayItems();
      const records = [model.crop, ...model.competitors.map(c => c.tree), ...model.neighbours];
      const cuts = layer.group.getObjectByName('raised-stumps');
      const wood = layer.group.children.filter(o => o.material?.name?.startsWith('inspection-solid:'));
      const rings = layer.group.children.filter(o => o.material?.name === 'inspection-rim-potentialCrop');
      const d = diag();
      const rect = el => el.getBoundingClientRect();
      const box = rect(document.querySelector('#branch-controls'));
      const clear = [...document.querySelectorAll('[data-map-mode],#lens-dock,#view25d-tools,#side,.ov-top-centre > *,#crop-inspect-bar')].every(el => {
        const b = rect(el);
        return !b.width || box.right <= b.left || box.left >= b.right || box.bottom <= b.top || box.top >= b.bottom;
      });
      const base = d.projectWorldToClient(model.crop.xM, model.crop.elevationM || 0, model.crop.zM);
      return {
        readings: items.filter(t => !t.outer).map(t => [t.treeId, t.rank, t.sharePercent, t.heightM, t.radiusM, t.lightRange]),
        spread: layer.blowUp, radius: model.neighbourRadiusM, moved: layer.stats().clarity.movedTrees,
        truePositions: records.every(t => items.some(i => i.treeId === t.treeId && i.x === t.xM && i.z === -t.zM)),
        bare: wood.length > 0 && wood.every(o => o.material.opacity === 1 && !/foliage/.test(o.material.name)),
        ids: layer.stats().woodIds.sort(), expected: records.slice(0, 6).map(t => t.treeId).sort(),
        opaque: cuts?.material.every(m => !m.transparent && m.opacity === 1 && m.depthWrite),
        height: cuts && cuts.instanceMatrix.array[5] - .1, neighbours: model.neighbours.length, cuts: cuts?.count || 0,
        ground: layer.group.children.filter(o => o.name === 'ground-stump').length,
        rings: rings.length, ordinary: layer.ringKeys.includes('ordinary'),
        correctRadii: rings.every(o => {
          const outer = model.ringTrees.find(t => t.treeId === o.userData.treeId);
          const it = items.find(t => t.treeId === o.userData.treeId) ||
            (outer && { x: outer.xM, z: -outer.zM, radiusM: outer.radiusM });
          const a = o.geometry.attributes.position;
          return it && Array.from({ length: a.count }, (_, i) =>
            Math.abs(Math.hypot(a.getX(i) - it.x, a.getZ(i) - it.z) - it.radiusM) < .001).every(Boolean);
        }),
        fits: clear && box.left >= 0 && box.bottom <= innerHeight && box.right < base.clientX &&
          document.querySelector('#branch-controls').scrollWidth <= box.width + 1,
        angle: d.camera.azimuthAngleDeg, gl: glError(),
      };
    });
    const first = await read();
    console.log(name, JSON.stringify(first));
    assert.deepEqual(first.ids, first.expected);
    assert.equal(first.cuts, first.neighbours);
    assert.ok(first.bare && first.opaque && first.cuts > 0 && first.fits && first.truePositions && first.ordinary);
    assert.deepEqual([first.gl, first.spread, first.radius, first.moved], [0, 1, 8, 0]);
    await shot('open');
    await page.locator('#branch-spread').focus();
    await key('ArrowRight');
    await wait(() => currentInspection().layer.blowUp === 1.1);
    assert.equal((await read()).angle, first.angle);
    await key('End');
    await wait(() => currentInspection().layer.blowUp === 3);
    const spread = await read();
    assert.ok(spread.moved > 0);
    assert.deepEqual(spread.readings, first.readings);
    await shot('spread');
    await page.locator('#branch-radius').press('Home');
    await wait(() => currentInspection().model.neighbourRadiusM === 5);
    const small = await read();
    await key('End');
    await wait(() => currentInspection().model.neighbourRadiusM === 10);
    assert.ok((await read()).cuts > small.cuts);
    await click('ground');
    await wait(() => currentInspection().layer.stats().stumpHeightM === 0);
    const ground = await read();
    assert.ok(ground.cuts === 0 && ground.ground === ground.neighbours);
    await click('metre');
    await wait(() => currentInspection().layer.stats().stumpHeightM === 1);
    assert.ok(Math.abs((await read()).height - 1) < .001);
    await page.locator('#branch-height').press('End');
    await wait(() => currentInspection().layer.stats().stumpHeightM === 3);
    assert.ok(Math.abs((await read()).height - 3) < .001);
    await click('stumps');
    await wait(() => !currentInspection().layer.stats().showStumps);
    assert.equal((await read()).cuts, 0);
    await click('crop');
    await wait(() => currentInspection().layer.stats().cropCandidateRings > 0);
    const crop = await read();
    console.log(name, crop.ordinary, crop.correctRadii, crop.rings);
    assert.ok(!crop.ordinary && crop.correctRadii && crop.rings > 0);
    await click('rings');
    await wait(() => !currentInspection().layer.stats().crownRings);
    const off = await read();
    assert.ok(off.correctRadii && off.rings === crop.rings && !off.ordinary);
    await shot('crop');
    await click('habitat');
    await wait(() => store.state.candidateFilter.habitat && !store.state.candidateFilter.crop);
    await page.locator('#branch-height').focus();
    await key('i');
    await wait(() => !currentInspection() && !document.querySelector('#branch-controls').checkVisibility());
    await key('i');
    await wait(() => diag().cropInspection.phase === 'open');
    const again = await read();
    assert.deepEqual([again.spread, again.truePositions, again.radius, again.cuts, again.ordinary, again.gl], [1, true, 10, 0, false, 0]);
    await key('Escape');
    await wait(() => !currentInspection());
    assert.deepEqual(errors, []);
    console.log('PASS', name);
  } catch (e) {
    await shot('failure');
    console.error(name, errors);
    throw e;
  } finally { await page.close(); }
}

for (const mixed of [false, true]) await withFreshServer(async ({ baseUrl, url }) => {
  await prepare(baseUrl, mixed);
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: chromiumLaunchArgs(1920, 1080) });
  try {
    for (const width of [1280, 1920]) await run(browser, url, mixed, width);
  } finally { await browser.close(); }
});
