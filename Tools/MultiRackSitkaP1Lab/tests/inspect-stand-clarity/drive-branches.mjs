// Build Release first. Run with the Playwright module, Chromium and a scratch evidence directory.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromiumLaunchArgs, withFreshServer } from '../shared/chromium-boot.mjs';
import { prepare } from '../startup-perf/stand.mjs';

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT));
const output = process.argv[2];
await mkdir(output, { recursive: true });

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
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      document.getElementById('intro-screen').close();
      window.store = await import(new URL('multi/store.js', location.href));
    });
    await wait(() => window.diag && document.querySelector('.view25d-canvas') && !document.querySelector('.view25d-veil'));
    await key('Escape');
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
      const clear = [...document.querySelectorAll('#tools-rail,#side,.ov-top-centre > *,#crop-inspect-bar')].every(el => {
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
