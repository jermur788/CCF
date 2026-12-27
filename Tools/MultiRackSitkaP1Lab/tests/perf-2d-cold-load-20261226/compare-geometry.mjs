// Bit-for-bit comparison of what two versions of the 2.5D scripts build, without a browser: every unpacked model, the shared
// shapes, and the countryside (layout, ground heights, painted ground map, hedges, trees) for regular, irregular, split and
// oblique stands and for real Woodland Builder plots. The unpacking and the stem fit were made faster; nothing here may differ.
// Usage: node compare-geometry.mjs --base <path of the other Tools/MultiRackSitkaP1Lab>
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LAB_ROOT, withFreshServer } from '../shared/chromium-boot.mjs';
import { engineArea, engineLane } from '../view25d-slice/surround-test-helpers.mjs';

const at = process.argv.indexOf('--base');
if (at < 0) throw new Error('Give --base <lab root>');
const versions = await Promise.all([resolve(process.argv[at + 1]), LAB_ROOT].map(async (root) => {
  const from = (file) => import(pathToFileURL(resolve(root, 'src/Ui/multi/map/view25d', file)).href);
  return { geometry: await from('geometry.js'), paths: await from('paths-road.js'), surround: await from('surround.js') };
}));

// Hash of plain data and typed arrays, to the last bit (-0 and 0 are kept apart in arrays only).
function digest(value) {
  const hash = createHash('sha256');
  const seen = new Set();
  let bytes = 0;
  const walk = (v) => {
    if (ArrayBuffer.isView(v)) { hash.update(v.constructor.name).update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); bytes += v.byteLength; return; }
    if (v && typeof v === 'object') {
      if (seen.has(v)) return;
      seen.add(v);
      for (const key of Object.keys(v)) if (key !== 'decodeMs' && typeof v[key] !== 'function') { hash.update(key); walk(v[key]); }
      return;
    }
    hash.update(typeof v + ':' + String(v));
  };
  walk(value);
  return { sha: hash.digest('hex'), bytes };
}
function shapesOf(root) {
  const out = [];
  root.traverse((o) => {
    const g = o.geometry, map = o.material?.map?.image;
    out.push([o.name, o.count, g?.index?.array, Object.entries(g?.attributes || {}).map(([k, a]) => [k, a.array]),
      (g?.morphAttributes?.position || []).map((a) => a.array), o.instanceMatrix?.array, o.instanceColor?.array, map?.data, o.matrix?.elements]);
  });
  return out;
}

let compared = 0, total = 0;
function same(label, build) {
  const [base, now] = versions.map((v) => digest(build(v)));
  assert.ok(base.bytes > 0, label + ' compared nothing');
  assert.equal(now.sha, base.sha, label + ' differs');
  compared += 1;
  total += base.bytes;
  console.log(`same  ${label} (${(base.bytes / 1048576).toFixed(1)} MB)`);
}

for (const name of ['decodeAssetPayload', 'decodePinePayload', 'decodeTreesPayload', 'decodeHedgerowPayload', 'decodeSitkaFormsPayload',
  'decodeGroundPayload', 'decodeHedgebankPayload', 'decodeDeadwoodPayload', 'decodeRegenPayload']) same(name, (v) => v.geometry[name]());
same('decodePathsRoadPayload', (v) => v.paths.decodePathsRoadPayload());

const kits = new Map();
const kitOf = (v) => { if (!kits.has(v)) kits.set(v, v.geometry.createSharedPrimitives()); return kits.get(v); };
const geometryData = (g) => [g.index?.array, Object.entries(g.attributes).map(([k, a]) => [k, a.array]), (g.morphAttributes.position || []).map((a) => a.array.map((v) => v + 0))]; // an offset of -0 is an offset of 0
const modelData = (models) => Object.entries(models).map(([key, m]) => [key, m.primitives.map((p) => geometryData(p.geometry))]);
same('unit shapes', (v) => Object.entries(kitOf(v).geometries).sort().map(([k, g]) => [k, geometryData(g)]));
same('procedural crowns and trunks', (v) => [Object.entries(kitOf(v).crownGeometries).map(([k, list]) => [k, list.map(geometryData)]),
  Object.entries(kitOf(v).trunkGeometries).map(([k, g]) => [k, geometryData(g)]), kitOf(v).crownCatalog, kitOf(v).trunkCatalog]);
same('tree models', (v) => [modelData(kitOf(v).assets.models), modelData(kitOf(v).assets.treesModels)]);
same('Sitka forms with stem fit', (v) => Object.values(v.geometry.decodeSitkaFormsPayload().models).map(({ variant }) => {
  const model = kitOf(v).assets.modelFor('sitka-spruce', variant);
  assert.ok(model, 'no model for ' + variant);
  return model.primitives.map((p) => geometryData(p.geometry));
}));

const stands = {
  'two racks': [[engineLane('A', 0, 0, 20, 40), engineLane('B', 20, 0, 20, 40)]],
  'one rack far from the origin': [[engineLane('A', 137.3, -52.7, 16, 80)]],
  'five racks': [[0, 1, 2, 3, 4].map((i) => engineLane('A' + i, i * 16, 0, 16, 80))],
  'three of eight racks': [[2, 3, 4].map((i) => engineLane('A' + i, i * 15, 0, 15, 120))],
  'racks of unequal length': [[engineLane('A', 0, 0, 16, 80), engineLane('B', 16, 0, 16, 56), engineArea('C', [[32, 0], [52, 0], [60, 40], [32, 64]])]],
  'two separate racks': [[engineLane('A', 0, 0, 16, 80), engineLane('B', 48, 0, 16, 80)]],
  'racks 0.3 m apart': [[engineLane('A', 0, 0, 16, 80), engineLane('B', 16.3, 0, 16, 80)]],
  'five-sided': [[engineArea('A', [[0, 0], [40, 0], [40, 30], [20, 45], [0, 30]])]],
  oblique: [[engineArea('A', [[0, 0], [50, 12], [41, 61], [-8, 47]]), engineArea('B', [[50, 12], [81, 21], [72, 70], [41, 61]])]],
};
await withFreshServer(async ({ baseUrl }) => {
  const api = async (path, body) => (await fetch(baseUrl + 'api/multi/' + path, { method: body ? 'POST' : 'GET',
    headers: { Origin: new URL(baseUrl).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  const { builder: { defaultRecipe } } = await api('woodland/options');
  for (const [widthM, depthM, laneCount] of [[40, 40, 2], [60, 70, 3], [60, 70, 5], [40, 112, 8]]) for (const clearRacks of [true, false]) {
    const { sessionId, source, planStateRevision } = (await api('view')).view;
    const { recipe, view } = await api('woodland/new', { choice: 'custom', builder: { ...defaultRecipe, widthM, depthM, laneCount, clearRacks, seed: 26 },
      fence: { sessionId, source, planStateRevision }, economyEnabled: false, confirmDiscardUnsaved: true });
    stands[`Woodland Builder ${widthM} x ${depthM} m, ${laneCount} racks${clearRacks ? ' cleared' : ''}`] = [view.areas, { anchors: recipe.surroundAnchors }];
  }
}, { label: 'compare' });

const slope = (x, z) => 0.04 * x - 0.02 * z + 0.3 * Math.sin(x / 9) * Math.cos(z / 7);
for (const [label, [areas, options]] of Object.entries(stands)) same('countryside: ' + label, (v) => {
  const layout = v.surround.deriveSurroundLayout(areas, undefined, options);
  assert.equal(layout.available, true, label);
  const assets = v.surround.createSurroundAssets();
  const layer = v.surround.buildSurroundLayer(layout, assets, { baseHeightAt: slope });
  const distances = [];
  for (let x = -60; x <= 140; x += 1.7) for (let z = -90; z <= 140; z += 1.9) {
    const c = v.surround.surroundStandContact(layout.footprint, x, z);
    distances.push(v.surround.distanceOutsideFootprint(layout.footprint, x, z), c.distanceM, c.xM, c.zM, layer.groundAt(x, z), layout.fieldAt(x, z));
  }
  return [layout, shapesOf(layer.rootGroup), new Float64Array(distances)];
});
console.log(`PASS ${compared} comparisons, ${(total / 1048576).toFixed(0)} MB identical`);
