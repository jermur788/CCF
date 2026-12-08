#!/usr/bin/env node
// Targeted verification for MULTI-2D-HEDGEROW-DEBLOB-V1 (no browser, no GPU):
// - the surround no longer draws any continuous green hedge lump / ribbon mesh (no 'surround-hedge-*' instanced mesh, no
//   'hedge-*' shared geometry), on several stand shapes, with and without a woodland entrance;
// - the planned hedge line is still used for placement: perimeter plants are still planned, the entrance opening is still
//   found where the access road meets the stand, with 0 tree stems in it and no tree trunk on the road;
// - hedgerow trees and shrubs (hawthorn, oak, beech) still stand on the drawn ground, clear of the racks;
// - the painted ground carries no hedge shadow ribbon (painting with or without the planned plants gives identical bytes);
// - every per-layer and shared geometry / material / texture is disposed exactly once over rebuild and unmount cycles.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const S = await import(pathToFileURL(join(view25d, 'surround.js')).href);
const G = await import(pathToFileURL(join(view25d, 'geometry.js')).href);
const surroundText = readFileSync(join(view25d, 'surround.js'), 'utf8');

const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const rect = (id, x0, z0 = 0, side = 40) => ({ areaId: id, extent: { minXM: x0, minZM: z0, sideM: side },
  polygon: P([[x0, z0], [x0 + side, z0], [x0 + side, z0 + side], [x0, z0 + side]]), groundElevations: [], planted: [], items: [] });
const lane = (id, x0, z0, w, l) => ({ areaId: id, extent: { minXM: x0 - 1, minZM: z0 - 1, sideM: Math.max(w, l) + 2 },
  polygon: P([[x0, z0], [x0 + w, z0], [x0 + w, z0 + l], [x0, z0 + l]]), groundElevations: [], planted: [], items: [] });
const fixtures = [
  ['two 40 x 40 m racks with entrance', [rect('MA-R1', 0), rect('MA-R2', 40)], { rackStart: { xM: 40, zM: 0 }, rackEnd: { xM: 40, zM: 40 } }],
  ['16 x 80 m lanes with entrance', [lane('MA-L1', 0, 0, 16, 80), lane('MA-L2', 16, 0, 16, 80)], { rackStart: { xM: 16, zM: 80 }, rackEnd: { xM: 16, zM: 0 } }],
  ['pentagon, no entrance', [{ areaId: 'MA-P', extent: { minXM: 0, minZM: 0, sideM: 45 }, polygon: P([[0, 0], [40, 0], [40, 30], [20, 45], [0, 30]]), groundElevations: [], planted: [], items: [] }], null],
  ['irregular stand, no entrance', [lane('MA-I1', 0, 0, 16, 80), lane('MA-I2', 16, 0, 16, 56),
    { areaId: 'MA-I3', extent: { minXM: -1, minZM: -1, sideM: 66 }, polygon: P([[32, 0], [52, 0], [60, 40], [32, 64]]), groundElevations: [], planted: [], items: [] }], null],
];

// ---- 1. Source guards: no hedge lump shapes are built or drawn ----------------------------------------------------------
ok(!/geometries\['hedge-'/.test(surroundText) && !/'hedge-' \+/.test(surroundText) && !/blobGeometry\([^)]*hedgeLow/.test(surroundText),
  'surround.js no longer builds hedge lump geometries or hedge-* instanced meshes');

// ---- 2. Shared assets: no hedge geometries, exactly-once disposal --------------------------------------------------------
const disposeCount = new Map();
const watch = (o) => {
  if (!o || disposeCount.has(o)) return;
  disposeCount.set(o, 0);
  o.addEventListener('dispose', () => disposeCount.set(o, disposeCount.get(o) + 1));
};
const assets = S.createSurroundAssets();
const shared = assets.resources();
ok(Object.keys(assets.geometries).every((k) => !k.startsWith('hedge-')) && shared.geometries.length > 0,
  `shared surround assets hold no hedge lump geometry (${Object.keys(assets.geometries).sort().join(', ')})`);
for (const r of [...shared.geometries, ...shared.materials]) watch(r);

// ---- 3. Per fixture: no lumps drawn, plan + entrance kept, trees grounded and clear -------------------------------------
const clear = S.SURROUND_DIMENSIONS.innerClearanceM;
const perLayer = [];
let hedgerowPrimitives = null;
for (const [name, areas, entrance] of fixtures) {
  const layout = S.deriveSurroundLayout(areas, undefined, entrance ? { entrance } : {});
  const perimeterPlanned = layout.hedges.filter((h) => h.group === 'perimeter').length;
  for (const [slopeName, base] of [['flat', () => 0], ['sloped', (x, z) => 10 + 0.15 * x + 0.05 * z]]) {
    const layer = S.buildSurroundLayer(layout, assets, { baseHeightAt: base });
    const names = [];
    layer.rootGroup.traverse((o) => { if (o.isMesh) names.push(o.name); });
    ok(layer.summary.drawn && names.length > 0 && names.every((n) => !n.startsWith('surround-hedge')) &&
      layer.summary.hedgeLumpsDrawn === 0 && layer.summary.perimeterHedge.drawnAs === 'individual trees and shrubs',
      `${name} (${slopeName}): no hedge lump / ribbon mesh drawn (${names.length} meshes: ${[...new Set(names)].sort().join(', ')})`);
    ok(perimeterPlanned > 100 && layer.summary.perimeterHedge.plants === perimeterPlanned,
      `${name} (${slopeName}): hedge line still planned for placement (${perimeterPlanned} perimeter positions, none drawn)`);

    // Ground: the planned hedge plants no longer paint a shadow ribbon on the grass.
    if (slopeName === 'flat') {
      const noHedges = S.buildSurroundLayer({ ...layout, hedges: [] }, assets, { baseHeightAt: base });
      const a = layer.resources().textures[0].image.data, b = noHedges.resources().textures[0].image.data;
      ok(a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0,
        `${name}: painted ground identical with and without the planned hedge plants (no shadow ribbon, ${a.length} bytes)`);
      noHedges.dispose();
    }

    // Hedgerow trees and shrubs (hawthorn, oak, beech) stand on the drawn ground, clear of the racks.
    if (!hedgerowPrimitives) {
      const prims = G.createSharedPrimitives();
      hedgerowPrimitives = { prims, h: prims.hedgerow };
    }
    const h = hedgerowPrimitives.h;
    assert.ok(h && h.ready, 'Node (no Image): realistic hedgerow trees ready');
    {
      const tl = G.buildHedgerowTreesLayer(layout, layer.groundAt, h);
      let worst = 0, n = 0;
      for (const mesh of tl.resources().instancedMeshes) {
        const m = mesh.instanceMatrix.array;
        for (let i = 0; i < mesh.count; i++) {
          worst = Math.max(worst, Math.abs(m[i * 16 + 13] - layer.groundAt(m[i * 16 + 12], -m[i * 16 + 14])));
          n += 1;
        }
      }
      // Each tree is drawn as several parts (bark, foliage), each with its own instance placement, so n counts part
      // placements, not trees.
      const treeCount = layout.trees.filter((t) => t.kind !== 'willow').length;
      ok(n > 0 && worst < 1e-4, `${name} (${slopeName}): all ${n} tree-part placements across ${treeCount} hedgerow trees and shrubs stand on the drawn ground (max gap ${worst.toExponential(2)} m)`);
      tl.dispose();
    }
    perLayer.push(layer);
  }

  const trees = layout.trees.filter((t) => t.kind !== 'willow');
  const worstClear = Math.min(...trees.map((t) => S.distanceOutsideFootprint(layout.footprint, t.xM, t.zM) -
    S.SURROUND_HEDGEROW_MODELS[t.model].crownEnvelopeM * (t.h / S.SURROUND_HEDGEROW_MODELS[t.model].refHeightM)));
  ok(worstClear >= clear - 1e-9, `${name}: every hedgerow tree crown stays >= ${clear} m outside the racks (closest ${worstClear.toFixed(3)} m)`);
  const stds = trees.filter((t) => t.kind === 'standard');
  ok(stds.some((t) => t.model.startsWith('hawthorn-')) && stds.some((t) => t.model === 'oak') && stds.some((t) => t.model.startsWith('beech-')),
    `${name}: woodland-edge hedgerow keeps hawthorn, oak and beech (${stds.length} trees)`);

  if (entrance) {
    const e = layout.perimeter.entrance, road = layout.accessRoad;
    ok(e && e.available && e.stemsInside === 0 && e.clearWidthM >= 4.5 && road && road.line.length >= 2,
      `${name}: entrance opening kept where the access road meets the stand (clear ${e.clearWidthM} m, 0 stems inside)`);
    const half = road.widthM / 2 + 1.5;
    const onRoad = (x, z) => road.line.slice(1).some((b, i) => {
      const a = road.line[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
      return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < half;
    });
    ok(layout.trees.every((t) => !onRoad(t.xM, t.zM)), `${name}: no tree trunk within 1.5 m of the access road`);
  }
}

// ---- 4. Disposal: every per-layer resource released exactly once; shared assets exactly once on unmount ---------------
for (const layer of perLayer) {
  const r = layer.resources();
  for (const x of [...r.geometries, ...r.materials, ...r.textures, ...r.instancedMeshes]) watch(x);
}
const perLayerRes = perLayer.flatMap((l) => { const r = l.resources(); return [...r.geometries, ...r.materials, ...r.textures, ...r.instancedMeshes]; });
for (const layer of perLayer) { layer.dispose(); layer.dispose(); }
ok(perLayerRes.length > 0 && perLayerRes.every((x) => disposeCount.get(x) === 1) &&
  [...shared.geometries, ...shared.materials].every((x) => disposeCount.get(x) === 0),
  `${perLayer.length} rebuilds: all ${perLayerRes.length} per-layer resources disposed exactly once; shared assets untouched`);
assets.dispose();
assets.dispose();
ok([...shared.geometries, ...shared.materials].every((x) => disposeCount.get(x) === 1),
  `unmount: all ${shared.geometries.length + shared.materials.length} shared surround geometries / materials disposed exactly once`);
if (hedgerowPrimitives) hedgerowPrimitives.prims.dispose();

console.log(`HEDGEROW-DEBLOB PASS: ${passed} assertions`);
