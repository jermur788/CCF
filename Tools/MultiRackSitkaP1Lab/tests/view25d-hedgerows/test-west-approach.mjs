// Feed the real builder's anchors into the surround. Check both the data and the painted ground under the road.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { withFreshServer } from '../shared/chromium-boot.mjs';
import { deriveSurroundLayout, createSurroundAssets, buildSurroundLayer, hedgebankPlanCorners }
  from '../../src/Ui/multi/map/view25d/surround.js';

function checkApproach(layout) {
  const { accessRoad: road, hedgerowBanks: banks, trees } = layout;
  assert.equal(road.shape, 'L');
  const [[west, south], [turn, north], [end, gate]] = road.line;
  const half = road.widthM / 2;
  assert.ok(west === turn && turn < -half && north === gate && end === 0);
  const distance = (x, z) => Math.min(
    Math.hypot(x - west, z - Math.max(south, Math.min(north, z))),
    Math.hypot(x - Math.max(west, Math.min(end, x)), z - gate));
  for (const t of trees) assert.ok(distance(t.xM, t.zM) > half, 'tree clear of road');
  for (const m of banks.modules) {
    for (const [x, z] of hedgebankPlanCorners(m)) assert.ok(distance(x, z) >= half - 0.001, 'bank clear of road');
  }
  for (const run of banks.runs) {
    if (run.group === 'field' && run.line.some(([x, z]) => distance(x, z) < half + 6)) {
      assert.ok(run.lengthM >= 12, 'no short field bank at the approach');
    }
  }

  // Changing every field to a different striped crop must change the field but no texel under the gravel.
  const assets = createSurroundAssets();
  const paint = fieldLook => {
    const layer = buildSurroundLayer({ ...layout, fieldLook }, assets, { baseHeightAt: () => 0 });
    try { return layer.rootGroup.getObjectByName('surround-ground').material.map.image.data; }
    finally { layer.dispose(); }
  };
  try {
    const normal = paint(layout.fieldLook);
    const striped = paint(() => ({ use: 'barley', tone: 0.6, stripes: 0.25, angle: 0 }));
    const { extent, dims: { textureSize: size } } = layout;
    const px = (extent.maxXM - extent.minXM) / size;
    let checked = 0, changed = 0;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = extent.minXM + (i + 0.5) * px;
      const z = extent.minZM + (j + 0.5) * px;
      if (x < west - 8 || x > end || z < south || z > north + half) continue;
      const offset = (j * size + i) * 4;
      if (distance(x, z) <= half) {
        assert.deepEqual(normal.subarray(offset, offset + 3), striped.subarray(offset, offset + 3));
        checked++;
      } else if (normal[offset] !== striped[offset]) changed++;
    }
    assert.ok(checked > 100 && changed > 100);
  } finally { assets.dispose(); }
}

await withFreshServer(async ({ baseUrl }) => {
  async function api(path, body) {
    const response = await fetch(baseUrl + 'api/multi/' + path, {
      method: body ? 'POST' : 'GET', headers: { Origin: new URL(baseUrl).origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 200, path);
    return response.json();
  }
  const options = await api('woodland/options');
  const { demo1 } = await api('woodland/preview', { demo1: options.demo1.presets[0].values });
  const demo = deriveSurroundLayout(demo1.racks, undefined, { anchors: demo1.surroundAnchors });
  assert.equal(demo.anchors.gateway.outward, 'South');
  // Frozen from the same API input on 300d6796, including every bank, hedge, tree and gate.
  assert.equal(createHash('sha256').update(JSON.stringify(demo)).digest('hex'),
    'd85bb7f2a19255e15e3ea8f7901de9b5b23703cc99b1d1a232bb7153875dbcee');
  for (const [widthM, depthM, laneCount] of [[40, 40, 2], [60, 70, 3], [60, 70, 5], [40, 112, 8]]) {
    const builder = { ...options.builder.defaultRecipe, widthM, depthM, laneCount, clearRacks: true, seed: 26 };
    const { sessionId, source, planStateRevision } = (await api('view')).view;
    const { recipe, view } = await api('woodland/new', {
      choice: 'custom', builder, fence: { sessionId, source, planStateRevision }, economyEnabled: false, confirmDiscardUnsaved: true,
    });
    const layout = deriveSurroundLayout(view.areas, undefined, { anchors: recipe.surroundAnchors });
    assert.equal(layout.anchors.gateway.outward, 'West');
    checkApproach(layout);
    console.log('PASS', widthM, depthM, laneCount, 'racks');
  }
});
