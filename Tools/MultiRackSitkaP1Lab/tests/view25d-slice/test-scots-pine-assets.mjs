#!/usr/bin/env node
// Deterministic Node assertions for the Scots pine 2.5D asset plug-in (task mrk-multi-2d-scots-pine-25d-v1):
// - the generated PINE payload holds three LOD0 models (seeds 01/02/03 -> art variants mature/dominant/suppressed), stem and
//   branches from Pass 3 and needles from Pass 4 (pack-pine-needles.py, 2026-12-30),
//   with the Pass 3 manifest reference dimensions (20 m, 0.36 m DBH, 11.8 m crown base, 3.1 m crown radius);
// - ASSET_SPECIES includes scots-pine and every pine variant resolves to its single LOD0 model (close-up only; the
//   asset layer has no LOD switching);
// - two-tone bark: lower bark material, ONE material shared by the upper trunk and crown branches, foliage material; one
//   material per texture key shared by every pine model and LOD; the V2 per-species bark materials (still used by the V2
//   deadwood fallbacks) unchanged, and the realistic Sitka living-tree materials as packed by pack-trees.py;
// - a mixed stand renders every pine through the asset path (never the procedural pine cone), uses all three seeds, and
//   the trunk/crown instance transforms reproduce authoritative height / DBH / crown base / crown radius exactly;
// - pick proxies still cover every pine tree; pine deadwood stays procedural; rebuild is deterministic and the shared
//   pine GPU resources are released exactly once.
// In Node there is no Image decoder, so assets are geometry-only (untextured) and ready synchronously.
import '../shared/fallback-tree-forms.mjs';
import { failPack } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { assertTreeTransform } from '../view25d-assets/assert-tree-transform.mjs';
import {
  ASSET_SPECIES,
  ASSET_TREE_VARIANTS,
  buildStandScene,
  createSharedPrimitives,
  decodeAssetPayload,
  decodePinePayload,
  visualHash,
} from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const PINE = 'scots-pine';
const REF = { heightM: 20.0, dbhM: 0.36, crownBaseM: 11.8, crownRadiusM: 3.1 };
const SEED_OF = { mature: 'pine_seed_01', dominant: 'pine_seed_02', suppressed: 'pine_seed_03' };
const LOD0_TRIS = { mature: 4796, dominant: 4348, suppressed: 4674 }; // Pass 3 drew 9628 / 8280 / 9664

// 1. Payload: three models, manifest reference dimensions, seed -> variant mapping.
const pineData = decodePinePayload();
const pineKeys = Object.keys(pineData.models).sort();
const expectedKeys = ASSET_TREE_VARIANTS.map((v) => `${PINE}:${v}:0`).sort();
ok(pineData.format === 'ccf-view25d-pine/1' && JSON.stringify(pineKeys) === JSON.stringify(expectedKeys),
  `pine payload has exactly the three models ${pineKeys.join(', ')}`);
for (const key of pineKeys) {
  const m = pineData.models[key];
  assert.deepEqual({ ...m.reference }, REF, key + ' reference dims');
  assert.equal(m.kind, 'living-tree');
  assert.equal(m.speciesId, PINE);
}
ok(true, 'every pine model carries the Pass 3 manifest reference dims (H 20.0 m, DBH 0.36 m, crown base 11.8 m, crown radius 3.1 m)');
ok(ASSET_TREE_VARIANTS.every((v) => pineData.models[`${PINE}:${v}:0`].source.includes(v === 'mature' ? 'scots-pine-mature-lod0' : (v === 'dominant' ? 'seed02-lod0' : 'seed03-lod0'))),
  `seeds map to art variants: ${ASSET_TREE_VARIANTS.map((v) => `${SEED_OF[v]}->${v}`).join(', ')}`);
ok(ASSET_TREE_VARIANTS.every((v) => pineData.models[`${PINE}:${v}:0`].triangles === LOD0_TRIS[v]),
  `LOD0 triangles ${JSON.stringify(LOD0_TRIS)}`);
// Needle cards keep to the reference crown: never above 20 m, 99% of corners close to the 3.1 m crown radius, and a real range
// from dark undersides to light tops (the Pass 3 cards ran only from 0.67 to 1).
for (const v of ASSET_TREE_VARIANTS) {
  const cards = pineData.models[`${PINE}:${v}:0`].primitives.find((p) => p.texture === 'scots-pine-foliage');
  const reach = [], tops = [], greens = [];
  for (let i = 0; i < cards.position.length; i += 3) {
    reach.push(Math.hypot(cards.position[i], cards.position[i + 2]));
    tops.push(cards.position[i + 1]);
    greens.push(cards.color[i + 1]);
  }
  const at = (list, q) => list.slice().sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
  ok(at(tops, 1) <= 20.0001 && at(tops, 0) > 10.9 && Math.abs(at(reach, 0.99) - REF.crownRadiusM) < 0.3 && at(greens, 0.05) < 0.2 && at(greens, 0.95) > 0.7,
    `${v} needles: top ${at(tops, 1).toFixed(2)} m, lowest ${at(tops, 0).toFixed(2)} m, 99% within ${at(reach, 0.99).toFixed(2)} m, shade ${at(greens, 0.05).toFixed(2)} to ${at(greens, 0.95).toFixed(2)}`);
}
ok(JSON.stringify(pineData.textureKeys) === JSON.stringify(['scots-pine-bark', 'scots-pine-bark-normal', 'scots-pine-bark-upper',
  'scots-pine-bark-upper-normal', 'scots-pine-foliage', 'scots-pine-foliage-normal']) &&
  pineData.textureMeta['scots-pine-bark'].meanHex === null && typeof pineData.textureMeta['scots-pine-foliage'].meanHex === 'string' &&
  pineData.textureKeys.every((k) => pineData.textureMeta[k].width === 1024 && pineData.textureMeta[k].height === 1024),
  'six 1k pine textures embedded once (JPEG bark meanHex null, PNG foliage meanHex present)');
const v2Keys = Object.keys(decodeAssetPayload().models);
ok(v2Keys.length === 36 && !v2Keys.some((k) => k.startsWith(PINE)), 'V2 payload unchanged: 27 living + 9 deadwood models, none for pine');

// 2. Species list and per-mount resources.
ok(ASSET_SPECIES.includes(PINE) && ['sitka-spruce', 'sessile-oak', 'beech'].every((s) => ASSET_SPECIES.includes(s)),
  `ASSET_SPECIES = ${ASSET_SPECIES.join(', ')}`);
const primitives = createSharedPrimitives();
const assets = primitives.assets;
ok(assets.ready && assets.hasSpecies(PINE) && ASSET_SPECIES.every((s) => assets.hasSpecies(s)),
  `assets ready in Node with complete species ${assets.species.join(', ')}`);
const pineMats = new Map();
ok(!Object.keys(assets.models).some((k) => k.startsWith(PINE + ':') && !k.endsWith(':0')),
  'no pine LOD1 / LOD2 model exists at runtime');
for (const v of ASSET_TREE_VARIANTS) {
  {
    const model = assets.modelFor(PINE, v);
    assert.ok(model && model.lod === 0 && model.primitives.length === 4, `${PINE}:${v} resolves to its LOD0 model with 4 primitives`);
    for (const p of model.primitives) {
      assert.ok(p.geometry && p.material, `${model.key} p${p.index} has geometry + material`);
      assert.ok(p.geometry.getAttribute('color') && p.geometry.getAttribute('color').count === p.geometry.getAttribute('position').count,
        `${model.key} p${p.index} carries the COLOR_0 tint`);
      const k = p.node + '/' + p.texture;
      if (!pineMats.has(k)) pineMats.set(k, new Set());
      pineMats.get(k).add(p.material);
    }
  }
}
ok(true, 'every pine variant resolves to one LOD0 model (3 models x 4 primitives, each with geometry, material and COLOR_0)');
const one = (k) => { const s = pineMats.get(k); assert.ok(s && s.size === 1, k + ' uses one shared material'); return [...s][0]; };
const lower = one('Trunk/scots-pine-bark');
const upperTrunk = one('Trunk/scots-pine-bark-upper');
const branch = one('Crown/scots-pine-bark-upper');
const foliage = one('Crown/scots-pine-foliage');
ok(pineMats.size === 4 && upperTrunk === branch && lower !== upperTrunk && foliage !== lower && foliage !== upperTrunk,
  `two-tone bark: ${lower.name} (lower trunk) vs ${upperTrunk.name} shared by upper trunk AND crown branches; ${foliage.name} foliage`);
ok(lower.name === 'asset-scots-pine-bark' && upperTrunk.name === 'asset-scots-pine-bark-upper' && foliage.name === 'asset-scots-pine-foliage' &&
  [lower, upperTrunk, foliage].every((m) => m.vertexColors === true) &&
  lower.normalScale.x === 1.4 && upperTrunk.normalScale.x === 1 && Math.abs(foliage.normalScale.x - 0.8) < 1e-9 &&
  foliage.alphaTest === 0.45 && foliage.transparent === false && foliage.side === 2,
  'pine materials: COLOR_0 vertex tint, GLB normal scales 1.4 / 1.0 / 0.8, foliage alpha cut-out 0.45 double-sided');
ok(assets.foliageMaterials.includes(foliage), 'pine foliage joins the MG-06 crown opacity material list');
// Playtest fixes (view25d-playtest-fixes-20261205): the Sitka LIVING tree is now the realistic workshop model (TREES
// block), so the V2 per-species bark material is checked on the V2 deadwood model that still uses it, and the living tree
// on its realistic material. Both checks are exact.
const sitkaStump = assets.deadwoodFor('sitka-spruce', 'stump-fresh');
const sitkaBark = sitkaStump.primitives.find((p) => p.texture === 'sitka-spruce-bark').material;
ok(sitkaBark.name === 'asset-sitka-spruce-bark' && sitkaBark.vertexColors === false && sitkaBark.normalScale.x === 0.7 &&
  sitkaStump.primitives.every((p) => !p.geometry.getAttribute('color')),
  'V2 per-species bark material/geometry unchanged on the V2 deadwood (per-species bark, no vertex colours, normal scale 0.7)');
// Sitka Pass 7 (view25d-oak-p5-sitka-p7-20261214): the interior-form single-tier model (32,655 triangles); its trunk keeps the
// GLB bark normal scale 1.12 and its foliage keeps 0.84.
const sitkaLiving = assets.modelFor('sitka-spruce', 'mature');
const sitkaRealBark = sitkaLiving.primitives.find((p) => p.texture === 'sitka-spruce-bark' && p.node === 'Trunk').material;
const sitkaRealNeedles = sitkaLiving.primitives.find((p) => p.node === 'Crown' && p.role === 'foliage').material;
ok(sitkaRealBark.name === 'asset-sitka-spruce-realistic-bark' && sitkaRealBark.vertexColors === true && sitkaRealBark.normalScale.x === 1.12 &&
  sitkaRealNeedles.name === 'asset-sitka-spruce-foliage' && sitkaRealNeedles.normalScale.x === 0.84 &&
  sitkaRealBark !== sitkaBark && sitkaLiving.primitives.every((p) => p.geometry.getAttribute('color')) && sitkaLiving.triangles === 32655,
  'Sitka living tree = realistic Pass 7 interior model (32,655-triangle tier 0, COLOR_0 tint, realistic bark 1.12, needles 0.84)');
// The retained V2 LIVING fallback (used if the TREES block fails to decode) keeps its exact V2 materials and geometry: force
// a TREES decode failure in a fresh module instance and check the V2 living Sitka as the original oracle did.
{
  const restore = failPack('sitka-spruce', 'forced TREES decode failure');
  let fb;
  try {
    const Gf = await import('../../src/Ui/multi/map/view25d/geometry.js?case=v2-living-fallback');
    fb = Gf.createAssetPrimitives();
  } finally {
    restore();
  }
  const v2Living = fb.modelFor('sitka-spruce', 'mature');
  const v2Bark = v2Living.primitives.find((p) => p.texture === 'sitka-spruce-bark').material;
  ok(fb.diagnostics().trees.state === 'unavailable' && v2Living.triangles === 11522 &&
    v2Bark.name === 'asset-sitka-spruce-bark' && v2Bark.vertexColors === false && v2Bark.normalScale.x === 0.7 &&
    v2Living.primitives.every((p) => !p.geometry.getAttribute('color')),
    'forced TREES decode failure: the V2 living Sitka fallback keeps its V2 materials/geometry (per-species bark, no vertex colours, normal scale 0.7, 11,522 triangles)');
  fb.dispose();
}
const diag = assets.diagnostics();
ok(diag.pine && diag.pine.textures.length === 6 && diag.materials.includes('asset-scots-pine-bark-upper') && diag.models === 23 &&
  diag.trianglesPerTree[PINE].mature === LOD0_TRIS.mature && diag.treeLod === 0 && diag.lodRules === undefined,
  `asset diagnostics report pine (23 models: LOD0 only, incl. the oak and beech open-grown keys; ${LOD0_TRIS.mature}-triangle LOD0 pine; no LOD rules; materials ${diag.pine.materials.join(', ')})`);

// 3. Mixed stand: V2 species + many pines (varied IDs so all three seeds appear) + pine deadwood.
const area = {
  areaId: 'MA-P',
  extent: { minXM: 0, minZM: 0, sideM: 60 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }],
  groundElevations: [],
  planted: [],
  deadwoodLogs: [{ deadwoodId: 'DW-P1', u: 50, v: 50, xM: 50, zM: 10, dbhCm: 30, heightM: 18, windBearing: 120, decayStageIndex: 0, speciesId: PINE }],
  items: [],
};
let n = 0;
const living = [];
const addTree = (sp, k) => {
  n += 1;
  const row = Math.floor((n - 1) / 8);
  const col = (n - 1) % 8;
  const item = {
    treeId: `MA-P-${String(n).padStart(4, '0')}`,
    u: 3 + col * 7, v: 3 + row * 5, xM: 3 + col * 7, zM: 57 - row * 5, elevationM: 0,
    dbhCm: 18 + (k % 7) * 4.5, heightM: 11 + (k % 5) * 2.7, crownBaseM: 4.2 + (k % 4) * 1.3, radiusM: 1.4 + (k % 6) * 0.45,
    status: 'Living', isCrop: false, speciesId: sp, standsAsSnag: false, decayStageIndex: -1,
  };
  area.items.push(item);
  living.push(item);
};
for (const sp of ['sitka-spruce', 'sessile-oak', 'beech']) for (let k = 0; k < 4; k++) addTree(sp, k);
for (let k = 0; k < 30; k++) addTree(PINE, k);
area.items.push({ treeId: 'MA-P-9001', u: 40, v: 40, xM: 40, zM: 20, dbhCm: 28, heightM: 16, radiusM: 2, status: 'Felled', speciesId: PINE, isCrop: false });
area.items.push({ treeId: 'MA-P-9002', u: 44, v: 40, xM: 44, zM: 20, dbhCm: 26, heightM: 18, radiusM: 2, status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1, speciesId: PINE, isCrop: false });
const pineItems = living.filter((t) => t.speciesId === PINE);

const frame = { areaId: 'MA-P', visibleAreas: [area], selection: null, draftIds: [] };
const built = buildStandScene(frame, primitives);
const pineSummary = built.species.find((s) => s.speciesId === PINE);
ok(built.renderPath === 'asset' && pineSummary && pineSummary.renderPath === 'asset' &&
  pineSummary.crownBuilder === 'asset:scots-pine:Crown' && pineSummary.trunkBuilder === 'asset:scots-pine:Trunk' &&
  pineSummary.pickProxyCrownBuilder === 'buildPineCrownGeometry' && pineSummary.standing === 30,
  `pine renders through the asset path (${pineSummary.crownBuilder}, ${pineSummary.trunkBuilder}; proxy ${pineSummary.pickProxyCrownBuilder})`);
ok(pineSummary.assetBarkMeanHex === null && pineSummary.crownMeanColorHex === pineData.textureMeta['scots-pine-foliage'].meanHex,
  `species summary guards the null JPEG bark meanHex; crown mean colour = pine foliage texture ${pineSummary.crownMeanColorHex}`);
ok(JSON.stringify(pineSummary.assetVariantsUsed) === JSON.stringify(['mature', 'dominant', 'suppressed']),
  `all three pine seeds used: ${pineSummary.assetVariantsUsed.join(', ')}`);

// No pine tree falls back to the procedural pine cone: the only pine crown batch is the invisible pick proxy.
const procPineCrowns = [];
const proxies = [];
built.rootGroup.traverse((o) => {
  if (!o.isInstancedMesh) return;
  if (o.name.startsWith('crown:pine')) (o.name.endsWith(':pick-proxy') ? proxies : procPineCrowns).push(o);
  if (o.name.startsWith('trunk:') && o.name.endsWith(':pick-proxy')) proxies.push(o);
});
ok(procPineCrowns.length === 0 && proxies.every((m) => m.visible === false && m.castShadow === false && m.userData.role === 'pick-proxy'),
  'no visible procedural pine crown batch; procedural pine crown/trunk exist only as invisible, shadowless pick proxies');

// Asset layer records and batches.
const layer = built.assetLayer;
const pineRecords = layer.records.filter((r) => r.speciesId === PINE);
ok(pineRecords.length === 30 && new Set(pineRecords.map((r) => r.treeId)).size === 30 &&
  pineItems.every((t) => pineRecords.some((r) => r.treeId === t.treeId && r.areaId === 'MA-P')),
  'asset layer holds one scots-pine record for every living pine (tree + rack ID)');
ok(pineRecords.every((r) => r.variant === ASSET_TREE_VARIANTS[visualHash(r.treeId) % 3]),
  'pine seed choice = stable display hash (visualHash(treeId) % 3)');
const v2Records = layer.records.filter((r) => r.speciesId !== PINE);
// Oak Pass 2 (view25d-oak-pass2-20261211): an oak whose crown reaches its rack boundary draws the open-grown form key instead.
// Beech (Pass 4 R6 onward; Pass 5 since view25d-beech-pass5-20261214): the same exposed-boundary rule as oak picks the beech open-grown form key.
ok(v2Records.length === 12 && v2Records.every((r) => r.variant === ((r.speciesId === 'sessile-oak' || r.speciesId === 'beech') && r.growthForm === 'open' ? 'open'
    : ASSET_TREE_VARIANTS[visualHash(r.treeId) % 3])) &&
  v2Records.filter((r) => r.speciesId === 'beech').length === 4 &&
  v2Records.filter((r) => r.speciesId === 'beech').every((r) => r.growthForm === (r.variant === 'open' ? 'open' : 'interior')),
  'V2 species variant selection unchanged (procedural crown variant, 3 shapes; edge oaks and edge beeches draw their open-grown form key; other beeches the woodland form on their art-variant key)');
const pineBatches = layer.meshes.filter((m) => m.userData.speciesId === PINE);
const pineMatSet = new Set([lower, upperTrunk, foliage]);
ok(pineBatches.length === 3 * 4 && pineBatches.every((m) => pineMatSet.has(m.material) && m.isInstancedMesh && m.userData.lod === 0) &&
  pineBatches.every((m) => assets.modelFor(PINE, m.userData.variant).primitives.some((p) => p.geometry === m.geometry)),
  `one InstancedMesh per species/variant/primitive of the single LOD0 model for pine (${pineBatches.length}), sharing payload geometry + 3 materials`);

// Authoritative dimensions in the leaned tree frame (float32 instance matrices).
let maxErr = 0;
for (const item of pineItems) {
  const rec = pineRecords.find((r) => r.treeId === item.treeId);
  const H = item.heightM, D = item.dbhCm / 100, R = item.radiusM, B = item.crownBaseM;
  assert.deepEqual([rec.dims.heightM, rec.dims.dbhM, rec.dims.crownRadiusM, rec.dims.crownBaseM], [H, D, R, B], item.treeId + ' authoritative dims');
  const dims = { heightM: H, dbhM: D, crownRadiusM: R, crownBaseM: B, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF, item, dims));
}
ok(maxErr < 1e-5, `all 30 pine trunk/crown transforms preserve local H / DBH / B and footprint area, with connected crowns and lean <= 2 degrees (max error ${maxErr.toExponential(2)})`);

// The instance batches really carry those matrices: each (LOD0) Trunk-node batch uses the trunk matrices and each Crown-node
// batch the crown matrices, for every pine tree exactly once.
const seenTrunk = new Map();
const seenCrown = new Map();
for (const m of pineBatches.filter((b) => b.userData.lod === 0)) {
  for (let i = 0; i < m.count; i++) {
    const arr = Array.from(m.instanceMatrix.array.slice(i * 16, i * 16 + 16));
    const target = m.userData.node === 'Trunk' ? seenTrunk : seenCrown;
    const key = arr.map((x) => x.toFixed(6)).join(',');
    target.set(key, (target.get(key) || 0) + 1);
  }
}
const recKey = (a) => Array.from(a).map((x) => x.toFixed(6)).join(',');
ok(pineRecords.every((r) => seenTrunk.get(recKey(r.trunkMatrix)) === 2 && seenCrown.get(recKey(r.crownMatrix)) === 2),
  'LOD0 batches: each pine trunk matrix drives its 2 Trunk primitives, each crown matrix its 2 Crown primitives (independent nodes)');
const st0 = layer.stats();
ok(st0.treeLod === 0 && st0.drawnTrees === layer.records.length && st0.tiers.every((t) => t.lod === 0) &&
  ['updateLod', 'setUniformLod', 'lodOf'].every((k) => !(k in layer)) && st0.lodCounts === undefined,
  `every asset tree drawn with its LOD0 model; the layer has no LOD switch (${st0.triangles} tris, ${st0.batchMeshes} batches)`);

// Pick proxies cover every pine tree (trunk + crown) with the rack + tree ID.
const proxyIds = { trunk: new Set(), crown: new Set() };
for (const mesh of built.pickableTreeMeshes) {
  if (!mesh.name.endsWith(':pick-proxy')) continue;
  const kind = mesh.name.startsWith('trunk:') ? 'trunk' : 'crown';
  for (const p of mesh.userData.lookup) if (p && p.areaId === 'MA-P') proxyIds[kind].add(p.treeId);
}
ok(pineItems.every((t) => proxyIds.trunk.has(t.treeId) && proxyIds.crown.has(t.treeId)) &&
  built.pickableTreeMeshes.some((m) => m.name === 'crown:pine:0:pick-proxy') && built.pickableTreeMeshes.some((m) => m.name === 'trunk:spruce:pick-proxy'),
  'pick-proxy lookups (trunk:spruce:pick-proxy, crown:pine:0:pick-proxy) cover every pine tree');

// Pine deadwood (no pine deadwood assets) keeps the procedural path without errors.
ok(built.counts.stumps === 1 && built.counts.snags === 1 && built.counts.fallenLogs === 1 &&
  !built.meshes.some((m) => /^(stump-fresh|snag|fallen-log):scots-pine/.test(m.name)),
  'pine stump / snag / fallen log stay procedural (no pine deadwood asset batches)');

// 4. Determinism and exactly-once disposal.
const sig = (b) => {
  const out = [];
  b.rootGroup.traverse((o) => {
    // Only the live instances (data past `count` is never drawn).
    if (o.isInstancedMesh) out.push(o.name + ':' + o.count + ':' + Array.from(o.instanceMatrix.array.slice(0, o.count * 16)).reduce((a, x) => a + x, 0).toFixed(4));
  });
  return out.sort().join('|');
};
const again = buildStandScene(frame, primitives);
ok(sig(built) === sig(again) && JSON.stringify(again.assetLayer.records.map((r) => [r.treeId, r.variant])) ===
  JSON.stringify(layer.records.map((r) => [r.treeId, r.variant])), 'rebuilding the same frame is deterministic (matrices + seed choice)');

const disposeCounts = new Map();
const track = (obj) => { disposeCounts.set(obj, 0); obj.addEventListener('dispose', () => disposeCounts.set(obj, disposeCounts.get(obj) + 1)); };
for (const mat of pineMatSet) track(mat);
const pineGeos = new Set();
for (const vv of ASSET_TREE_VARIANTS) for (const p of assets.modelFor(PINE, vv).primitives) pineGeos.add(p.geometry);
for (const g of pineGeos) track(g);
again.dispose();
built.dispose();
ok([...disposeCounts.values()].every((c) => c === 0), 'scene dispose leaves the shared pine geometry/materials alone (per-mount resources)');
primitives.dispose();
primitives.dispose();
ok(pineGeos.size === 12 && [...disposeCounts.values()].every((c) => c === 1),
  `disposing the mount twice releases each of the ${pineGeos.size} pine geometries and 3 pine materials exactly once`);

console.log(`SCOTS-PINE-ASSETS PASS: ${passed} assertions`);
