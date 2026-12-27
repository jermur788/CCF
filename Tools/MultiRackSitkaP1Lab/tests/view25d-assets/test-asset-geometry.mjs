#!/usr/bin/env node
// Deterministic unit assertions for the realistic-assets V3 pass (asset-derived equivalents of the procedural
// test-species-geometry.mjs checks, which stay unchanged in tests/view25d-slice/):
// - payload integrity: embedded payload source hashes, retained manifest copy, per-model source hashes, provenance
//   block hash == the original representation reconstructed from the shipped packs;
// - Sitka spruce / sessile oak / European beech draw supplied-asset geometry (asset batches), other species stay procedural;
// - independent trunk/crown transforms of every stand tree's single LOD0 model: shared lean, local H/B/DBH,
//   area-preserving crown axes, exact stem anchor and crown attachment;
// - authoritative counts / species / positions / dimensions are reproduced and never mutated (deep-frozen frame);
// - distinct bark vs foliage materials, alpha cut-out settings, batching by species/variant/primitive of the LOD0 model with
//   shared geometry + materials, stable visual variants across rebuilds;
// - picking: invisible procedural proxies carry every asset tree ID, asset batches are never pickable, raycast results
//   are identical across rebuilds of the same frame;
// - LOD0-only contract (inspect-cleanup-closeup-trees, 2026-12-11): every living asset tree draws its one LOD0 model at
//   every zoom, off screen and in a 400-tree stand (no projected-size LOD policy, no LOD0 budget, no LOD API);
// - disposal: scene-local instance data disposed per build, shared asset geometry disposed exactly once.
import '../shared/fallback-tree-forms.mjs';
import { generatedSource } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertTreeTransform } from './assert-tree-transform.mjs';
import { withoutWorkshopPacks } from '../view25d-slice/workshop-test-helpers.mjs';
import { Color, Matrix4, OrthographicCamera, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import * as geometryModule from '../../src/Ui/multi/map/view25d/geometry.js';
import {
  ASSET_FOLIAGE_ALPHA_TEST,
  ASSET_TREE_LOD,
  ASSET_SPECIES,
  ASSET_TREE_VARIANTS,
  assetTreeTransforms,
  buildStandScene,
  createSharedPrimitives,
  crownDisplayVariation,
  decodeAssetPayload,
  visualHash,
} from '../../src/Ui/multi/map/view25d/geometry.js';

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

// ---- 1. Payload integrity ----
const ARCHIVE_SHA = '652f108c6744117670db1ba4ee777e93a5e6a36103559561738c1aa0c80a1e24';
const MANIFEST_SHA = 'e755ea9e494674a555377bcef1c80d7e714c2f8f2d186682a645faac1cdf2b9c';
const data = decodeAssetPayload();
ok(data.source.archiveSha256 === ARCHIVE_SHA && data.source.manifestSha256 === MANIFEST_SHA && data.source.archiveBytes === 83371440,
  `embedded payload records the verified archive (${data.source.archiveSha256.slice(0, 12)}..) and manifest (${data.source.manifestSha256.slice(0, 12)}..)`);
const manifestBytes = readFileSync(join(view25d, 'assets/asset-manifest.json'));
ok(sha256(manifestBytes) === MANIFEST_SHA, 'retained assets/asset-manifest.json is byte-identical to the archive manifest');
const manifest = JSON.parse(manifestBytes);
const byFile = new Map(manifest.assets.map((a) => [a.file, a]));
let modelHashOk = 0;
for (const m of Object.values(data.models)) {
  const entry = byFile.get(m.source);
  assert.ok(entry && entry.sha256 === m.sourceSha256, 'manifest hash for ' + m.source);
  if (m.kind === 'living-tree') {
    assert.equal(entry.triangles, m.triangles, 'triangles ' + m.source);
    assert.deepEqual([entry.referenceHeightM, entry.referenceDbhM, entry.referenceCrownRadiusM, entry.referenceCrownBaseM],
      [m.reference.heightM, m.reference.dbhM, m.reference.crownRadiusM, m.reference.crownBaseM], 'reference dims ' + m.source);
  }
  modelHashOk += 1;
}
ok(modelHashOk === 36, `all ${modelHashOk} embedded models (27 living-tree LODs + 9 deadwood) carry the manifest SHA-256 / triangles / reference dimensions of their source GLB`);
const geometryText = generatedSource('geometry.js');
const begin = geometryText.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD');
const endMark = '// ==== END GENERATED ASSET PAYLOAD ==== //';
const end = geometryText.indexOf(endMark) + endMark.length + 1;
const block = geometryText.slice(begin, end);
const provenance = JSON.parse(readFileSync(join(view25d, 'assets/provenance.json'), 'utf8'));
ok(begin > 0 && sha256(Buffer.from(block, 'utf8')) === provenance.output.generatedBlockSha256 && Buffer.byteLength(block) === provenance.output.generatedBlockBytes,
  `generated block in geometry.js matches provenance.json (${provenance.output.generatedBlockBytes} bytes, sha256 ${provenance.output.generatedBlockSha256.slice(0, 12)}..)`);
ok(!/\bfetch\s*\(|createObjectURL|GLTFLoader|blob:/.test(geometryText), 'geometry.js uses no fetch / object URLs / GLTFLoader / blob: scheme (inline buffers + data: URIs only)');

// ---- 2. Mixed synthetic stand ----
const primitives = createSharedPrimitives();
ok(primitives.assets.ready && !primitives.assets.failed, 'asset primitives ready (Node: geometry decoded, untextured materials)');
const area = {
  areaId: 'MA-A',
  extent: { minXM: 0, minZM: 0, sideM: 60 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }],
  groundElevations: [],
  planted: [],
  deadwoodLogs: [],
  items: [],
};
const speciesIds = ['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine', 'downy-birch', 'common-alder', 'mystery-species'];
let n = 0;
for (const sp of speciesIds) {
  for (let k = 0; k < 6; k++) {
    n += 1;
    area.items.push({
      treeId: `MA-A-${String(n).padStart(4, '0')}`,
      u: 4 + k * 9, v: 4 + speciesIds.indexOf(sp) * 8,
      xM: 4 + k * 9, zM: 56 - speciesIds.indexOf(sp) * 8,
      elevationM: 0,
      dbhCm: 18 + k * 7, heightM: 11 + k * 3.2, crownBaseM: 3 + k * 1.1, radiusM: 1.6 + k * 0.55,
      status: k === 5 && sp === 'beech' ? 'PendingFell' : 'Living', isCrop: k === 0 && sp === 'sessile-oak', speciesId: sp, standsAsSnag: false, decayStageIndex: -1,
    });
  }
}
// Missing-field fallbacks (no dbh / height / crown base) must still build through the existing defaults.
area.items.push({ treeId: 'MA-A-8001', u: 50, v: 50, xM: 50, zM: 10, status: 'Living', speciesId: 'beech', radiusM: 0 });
area.items.push({ treeId: 'MA-A-9001', u: 30, v: 58, xM: 30, zM: 2, dbhCm: 28, heightM: 16, radiusM: 2, status: 'Felled', speciesId: 'sessile-oak', isCrop: false });
area.items.push({ treeId: 'MA-A-9002', u: 36, v: 58, xM: 36, zM: 2, dbhCm: 26, heightM: 18, radiusM: 2, status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 3, speciesId: 'sitka-spruce', isCrop: false });
area.items.push({ treeId: 'MA-A-9003', u: 42, v: 58, xM: 42, zM: 2, dbhCm: 26, heightM: 18, radiusM: 2, status: 'Felled', speciesId: 'scots-pine', isCrop: false });

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}
const frame = deepFreeze({ areaId: 'MA-A', visibleAreas: [area], selection: null, draftIds: [] });
const frameSnapshot = JSON.stringify(frame);
const built = buildStandScene(frame, primitives);
ok(JSON.stringify(frame) === frameSnapshot, 'building from a deep-frozen MapFrame neither throws nor mutates authoritative state');

const living = area.items.filter((t) => t.status === 'Living' || t.status === 'PendingFell');
const assetLiving = living.filter((t) => ASSET_SPECIES.includes(t.speciesId));
ok(built.renderPath === 'asset' && built.counts.assetTrees === assetLiving.length && built.counts.living === living.length,
  `asset render path: ${built.counts.assetTrees} asset trees of ${built.counts.living} living (authoritative ${living.length})`);
const bySp = built.counts.bySpecies;
ok(speciesIds.every((sp) => bySp[sp] === living.filter((t) => t.speciesId === sp).length),
  `per-species standing counts unchanged ${JSON.stringify(bySp)}`);
const assetMeshes = [];
const proxyMeshes = [];
built.rootGroup.traverse((o) => {
  if (!o.isInstancedMesh) return;
  if (o.name.startsWith('asset-tree:')) assetMeshes.push(o);
  if (o.userData.role === 'pick-proxy') proxyMeshes.push(o);
});
// ---- 3. Independent trunk/crown transforms of the single LOD0 model ----
const records = built.assetLayer.records;
const recById = new Map(records.map((r) => [r.treeId, r]));
const itemById = new Map(assetLiving.map((item) => [item.treeId, item]));
const mat = new Matrix4();
const rgb = new Color();
ok(ASSET_TREE_LOD === 0 && assetMeshes.length > 0 && assetMeshes.every((m) => m.userData.lod === ASSET_TREE_LOD && /:lod0:/.test(m.name)),
  `every one of the ${assetMeshes.length} asset batch meshes draws the LOD0 model (ASSET_TREE_LOD = ${ASSET_TREE_LOD})`);
ok(ASSET_SPECIES.every((sp) => ASSET_TREE_VARIANTS.every((v) => primitives.assets.modelFor(sp, v) && primitives.assets.modelFor(sp, v).lod === ASSET_TREE_LOD)),
  'modelFor(species, variant) gives the single LOD0 model of every asset species and art variant (no LOD argument)');
const modelSignature = (speciesId, variant) => primitives.assets.modelFor(speciesId, variant).source;
const seen = new Set();
for (const mesh of assetMeshes) {
  const { speciesId, variant, node, primitiveRole } = mesh.userData;
  const signature = modelSignature(speciesId, variant);
  // Aliased art variants share a bucket and retain record order in its instance arrays.
  const members = records.filter((rec) => rec.speciesId === speciesId && modelSignature(speciesId, rec.variant) === signature);
  assert.equal(mesh.count, members.length, mesh.name + ' holds every tree of its species / model');
  const ref = primitives.assets.modelFor(speciesId, variant).reference;
  for (let i = 0; i < mesh.count; i++) {
    const rec = members[i];
    mesh.getMatrixAt(i, mat);
    assert.deepEqual(mat.elements, Array.from(node === 'Trunk' ? rec.trunkMatrix : rec.crownMatrix), 'LOD0 buffer preserves the instance matrix');
    mesh.getColorAt(i, rgb);
    const tint = primitiveRole === 'foliage' ? rec.foliageColor : rec.barkColor;
    assert.deepEqual(rgb.toArray(), tint.map(Math.fround), 'LOD0 buffer preserves foliage colour and neutral bark shading');
    const key = rec.treeId + ':' + node;
    if (seen.has(key)) continue;
    seen.add(key);
    const item = itemById.get(rec.treeId);
    assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, ref, item, { ...rec.dims, groundY: item.elevationM ?? 0 });
  }
}
assert.equal(seen.size, records.length * 2, 'every tree has a trunk and crown in the LOD0 batches');
ok(true, 'every asset tree, drawn with its single LOD0 model, preserves anchor, local H/B/DBH, crown attachment, <= 2 degree lean and crown footprint area within 5% per axis');

// Choose a non-uniform fixture. The first Sitka happens to give equal reference X and Y scales.
const sample = records.find((rec) => rec.speciesId === 'beech');
const ref0 = primitives.assets.modelFor(sample.speciesId, sample.variant).reference;
const tf = assetTreeTransforms(ref0, sample.dims.heightM, sample.dims.dbhM, sample.dims.crownRadiusM, sample.dims.crownBaseM);
ok(Math.abs(tf.trunkScale[0] - tf.crownScale[0]) > 1e-3 && Math.abs(tf.crownScale[0] - tf.crownScale[1]) > 1e-3 &&
  Math.abs(tf.crownYOffset - (sample.dims.crownBaseM - ref0.crownBaseM * tf.crownScale[1])) < 1e-12,
  `trunk and crown scale independently (trunk ${tf.trunkScale.map((x) => x.toFixed(3)).join(',')} vs crown ${tf.crownScale.map((x) => x.toFixed(3)).join(',')}, crownYOffset ${tf.crownYOffset.toFixed(3)} = B - b*sy)`);

let posErr = 0;
for (const item of assetLiving) {
  const rec = recById.get(item.treeId);
  mat.fromArray(rec.trunkMatrix);
  const pos = new Vector3().setFromMatrixPosition(mat);
  posErr = Math.max(posErr, Math.abs(pos.x - item.xM), Math.abs(pos.z - -item.zM), Math.abs(pos.y - 0));
}
ok(posErr < 1e-9, `asset trunk instances sit exactly at authoritative (xM, elevation, -zM) (max error ${posErr})`);
const fb = recById.get('MA-A-8001');
ok(fb && fb.dims.heightM === 14 && Math.abs(fb.dims.dbhM - 0.18) < 1e-12 && fb.dims.crownRadiusM === 1.5 && Math.abs(fb.dims.crownBaseM - 14 * 0.34) < 1e-12,
  `existing missing-field fallbacks preserved for asset trees (H=${fb.dims.heightM}, D=${fb.dims.dbhM}, R=${fb.dims.crownRadiusM}, B=${fb.dims.crownBaseM.toFixed(2)})`);
ok(records.every((r) => r.variant === ASSET_TREE_VARIANTS[visualHash(r.treeId) % 3]),
  'asset variant = ASSET_TREE_VARIANTS[visualHash(treeId) % 3] (display hash only, same index as the procedural variant)');
// Independent ID samples stay bounded and balanced. Compare IEEE-754 bytes for repeatability.
const means = [0, 0, 0, 0, 0, 0];
const sampleCount = 4096;
for (let i = 0; i < sampleCount; i++) {
  const id = 'crown-sample-' + i;
  const variation = crownDisplayVariation(id);
  const { value, hue, leanAxisRad, leanRad, scaleX, scaleZ } = variation;
  assert.deepEqual(new Float64Array(Object.values(variation)), new Float64Array(Object.values(crownDisplayVariation(id))));
  assert.ok(value >= 0.88 && value <= 1.12 && Math.abs(hue) <= 0.04);
  assert.ok(leanAxisRad >= 0 && leanAxisRad < 2 * Math.PI && Math.abs(leanRad) <= Math.PI / 90);
  assert.ok([scaleX, scaleZ].every((scale) => Math.abs(scale - 1) <= 0.05 + 1e-12));
  assert.ok(Math.abs(scaleX * scaleZ - 1) < 1e-12);
  [value - 1, hue, leanRad, leanRad * Math.cos(leanAxisRad), scaleX - 1, scaleZ - 1].forEach((value, k) => { means[k] += value / sampleCount; });
}
ok(means.every((mean) => Math.abs(mean) < 0.003), '4096 IDs have bounded, repeatable value, hue, lean and crown-axis variation with near-zero mean offsets');

const sitka = records.find((rec) => rec.speciesId === 'sitka-spruce');
const sitkaVariation = crownDisplayVariation(sitka.treeId);
assert.deepEqual(sitka.foliageColor, [1 - sitkaVariation.hue, 1, 1 + sitkaVariation.hue].map((c) => c * sitkaVariation.value));
const selectedLater = buildStandScene({ ...frame, ecologicalYear: 42, selection: { kind: 'tree', areaId: area.areaId, id: sitka.treeId } }, primitives);
const selectedSitka = selectedLater.assetLayer.records.find((rec) => rec.treeId === sitka.treeId);
ok(selectedSitka.trunkMatrix.every((v, k) => Object.is(v, sitka.trunkMatrix[k])) &&
  selectedSitka.crownMatrix.every((v, k) => Object.is(v, sitka.crownMatrix[k])) &&
  selectedSitka.foliageColor.every((v, k) => v === sitka.foliageColor[k] * 2) &&
  selectedSitka.barkColor.every((v) => v === 2), 'selection and calendar advance preserve the ID-only asset variation under the existing focal lift');
selectedLater.dispose();

for (const [status, tint] of [['PendingFell', [1.32, 1.08, 0.52]], ['ApprovedFell', [0.70, 0.92, 1.35]]]) {
  const markedItems = area.items.map((item) => item.treeId === sitka.treeId ? { ...item, status } : item);
  const marked = buildStandScene({ ...frame, visibleAreas: [{ ...area, items: markedItems }] }, primitives);
  const markedSitka = marked.assetLayer.records.find((rec) => rec.treeId === sitka.treeId);
  assert.deepEqual(markedSitka.foliageColor, tint);
  assert.deepEqual(markedSitka.barkColor, [1, 1, 1]);
  marked.dispose();
}
ok(true, 'pending and approved fell keep their exact foliage overrides and neutral bark');

const pend = recById.get('MA-A-0018');
ok(pend && pend.foliageColor[0] > pend.foliageColor[2] * 2 && pend.barkColor[0] === 1,
  'PendingFell keeps the existing amber crown tint on asset foliage (bark stays neutral)');

const spRow = (id) => built.species.find((s) => s.speciesId === id);
const V2_DEADWOOD_SPECIES = ['sitka-spruce', 'sessile-oak', 'beech'];
ok(ASSET_SPECIES.every((sp) => spRow(sp).renderPath === 'asset' && spRow(sp).crownBuilder === 'asset:' + sp + ':Crown') &&
  ['downy-birch', 'common-alder', 'mystery-species'].every((sp) => spRow(sp).renderPath === 'procedural'),
  'Sitka/oak/beech/Scots pine report the asset render path; Downy birch, Common alder and the unknown species keep the procedural fallback');
ok(new Set(ASSET_SPECIES.map((sp) => spRow(sp).crownMeanColorHex)).size === ASSET_SPECIES.length &&
  new Set(V2_DEADWOOD_SPECIES.map((sp) => spRow(sp).assetBarkMeanHex)).size === V2_DEADWOOD_SPECIES.length,
  `distinct drawn foliage / bark tones: ${ASSET_SPECIES.map((sp) => sp + '=' + spRow(sp).crownMeanColorHex + '/' + spRow(sp).assetBarkMeanHex).join(', ')}`);

// ---- 4. Batches, materials, sharing ----
const modelsBySpecies = {};
for (const m of assetMeshes) {
  const [, sp, variant, lodTag] = m.name.split(':');
  modelsBySpecies[sp] = modelsBySpecies[sp] || new Set();
  modelsBySpecies[sp].add(variant + ':' + lodTag);
  assert.equal(lodTag, 'lod' + ASSET_TREE_LOD, 'LOD0 batch: ' + m.name);
  const model = primitives.assets.modelFor(sp, variant);
  assert.ok(model.primitives.some((p) => p.geometry === m.geometry && p.material === m.material), 'batch uses shared asset geometry+material: ' + m.name);
}
ok(ASSET_SPECIES.every((sp) => modelsBySpecies[sp] && [...modelsBySpecies[sp]].every((k) => /^(mature|dominant|suppressed):lod0$/.test(k))),
  `asset batches keyed by species/variant/primitive of the LOD0 model, every batch shares the primitives' geometry + material (${assetMeshes.length} batch meshes)`);
const barkNames = new Set();
const foliage = [];
for (const m of assetMeshes) {
  if (m.userData.primitiveRole === 'foliage') foliage.push(m.material);
  else barkNames.add(m.material.name);
}
ok(foliage.every((mat) => (mat.name === 'asset-sessile-oak-foliage' ? mat.alphaTest === 0.5 : mat.alphaTest === ASSET_FOLIAGE_ALPHA_TEST) &&
    mat.alphaTest >= 0.4 && mat.alphaTest <= 0.5 && mat.transparent === false && mat.depthWrite === true && mat.depthTest === true && mat.side === 2) &&
  ASSET_FOLIAGE_ALPHA_TEST >= 0.4 && ASSET_FOLIAGE_ALPHA_TEST <= 0.5,
  `foliage is alpha cut-out: alphaTest=${ASSET_FOLIAGE_ALPHA_TEST} (oak Pass 5 = 0.5), transparent=false, depthWrite=true, DoubleSide`);
const foliageNames = new Set(foliage.map((mat) => mat.name));
ok(barkNames.size >= ASSET_SPECIES.length && foliageNames.size === ASSET_SPECIES.length && [...barkNames].every((b) => !foliageNames.has(b)),
  `distinct crown foliage vs bark materials per species (bark=${[...barkNames].join(',')}; foliage=${[...foliageNames].join(',')})`);
const uniqueGeos = new Set(assetMeshes.map((m) => m.geometry));
ok(uniqueGeos.size <= primitives.assets.diagnostics().uniqueGeometries, `no per-tree geometry copies (${uniqueGeos.size} geometries used by ${assetMeshes.length} batches)`);

// ---- 5. Picking proxies ----
// Sitka/oak/beech use invisible procedural pick proxies only; Scots pine also picks its curved bark trunk/branches (never foliage cards).
ok(proxyMeshes.length > 0 && proxyMeshes.every((m) => m.visible === false && m.castShadow === false && built.pickableTreeMeshes.includes(m)) &&
  assetMeshes.every((m) => m.userData.primitiveRole === 'foliage'
    ? !built.pickableTreeMeshes.includes(m)
    : (m.name.startsWith('asset-tree:scots-pine:') ? built.pickableTreeMeshes.includes(m) : !built.pickableTreeMeshes.includes(m))),
  `${proxyMeshes.length} invisible procedural pick proxies are pickable; zero foliage cards or Sitka/oak/beech asset batches are pickable (Scots pine curved bark is pickable)`);
const proxyIds = new Set();
for (const m of proxyMeshes) for (const pk of m.userData.lookup) proxyIds.add(pk.treeId);
ok(assetLiving.every((t) => proxyIds.has(t.treeId)), 'every asset tree ID is carried by a pick proxy (existing tree-ID / area-ID lookup)');
const ray = new Raycaster();
const pickAt = (b = built) => assetLiving.map((t) => {
  ray.set(new Vector3(t.xM + 0.05, 200, -t.zM + 0.05), new Vector3(0, -1, 0));
  const hits = ray.intersectObjects(b.pickableTreeMeshes, false);
  const h = hits[0];
  return h ? h.object.userData.lookup[h.instanceId].treeId : null;
});
const pickList = pickAt();
const rebuiltForPicks = buildStandScene(frame, primitives);
const rebuiltPicks = pickAt(rebuiltForPicks);
rebuiltForPicks.dispose();
const pickRight = pickList.filter((id, i) => id === assetLiving[i].treeId).length;
ok(pickList.join(',') === rebuiltPicks.join(',') && pickList.every((id) => id !== null) && pickRight >= assetLiving.length - 2,
  `top-down raycast picks identical across rebuilds of the same frame (asset cards never pickable); ${pickRight}/${assetLiving.length} hit their own tree, the rest hit an overlapping taller neighbour crown`);

// ---- 6. LOD0-only contract (no level-of-detail policy) ----
ok(!('ASSET_LOD_RULES' in geometryModule) && ['updateLod', 'setUniformLod', 'lodOf'].every((k) => !(k in built.assetLayer)),
  'no LOD rules export and no updateLod / setUniformLod / lodOf on the asset tree layer');
const diag = primitives.assets.diagnostics();
ok(diag.treeLod === ASSET_TREE_LOD && diag.lodRules === undefined, `asset diagnostics report the single tree tier (treeLod ${diag.treeLod}) and no LOD rules`);
// Top-down orthographic camera over the 60 m x 60 m test rack (scene X 0..60, scene Z -60..0).
const vpOf = (cx, cz) => {
  const cam = new OrthographicCamera(-30, 30, 30, -30, -500, 500);
  cam.position.set(cx, 100, cz);
  cam.up.set(0, 0, -1);
  cam.lookAt(cx, 0, cz);
  cam.updateMatrixWorld();
  return new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
};
const topDown = vpOf(30, -30);
const viewFor = (pxPerM) => ({ viewProjection: topDown, pxPerM, viewportWidthPx: 1000, viewportHeightPx: 1000 });
// Every living asset tree draws its LOD0 model whatever the view: the stand's updateLod (still there for the workshop
// snags) never touches the asset tree instances, at close, mid and far zoom or with the whole rack off screen.
const allLod0 = (layer, n) => {
  const s = layer.stats();
  return s.treeLod === ASSET_TREE_LOD && s.trees === n && s.drawnTrees === n && s.tiers.length > 0 && s.tiers.every((t) => t.lod === ASSET_TREE_LOD) &&
    s.lodCounts === undefined && layer.meshes.every((m) => m.userData.lod === ASSET_TREE_LOD);
};
const updatesBefore = built.assetLayer.stats().updates;
const instancesBefore = assetMeshes.map((m) => m.count + ':' + Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',')).join('|');
const views = [viewFor(120), viewFor(30), viewFor(6), viewFor(0.5), { viewProjection: vpOf(900, 900), pxPerM: 40, viewportWidthPx: 1000, viewportHeightPx: 1000 }];
const lod0AtEveryView = views.every((view) => { built.updateLod(view); return allLod0(built.assetLayer, records.length); });
ok(lod0AtEveryView && built.assetLayer.stats().updates === updatesBefore &&
  assetMeshes.map((m) => m.count + ':' + Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',')).join('|') === instancesBefore,
  `all ${records.length} asset trees stay on their LOD0 model at close, mid, far and off-screen views; no view rewrites their instance data`);
for (const r of records) {
  const tier = built.assetLayer.tierOf(r.treeId);
  assert.ok(tier && tier.lod === ASSET_TREE_LOD && tier.source === primitives.assets.modelFor(r.speciesId, r.variant).source, 'tierOf ' + r.treeId);
}
ok(true, 'tierOf reports the single LOD0 tier and its source model for every asset tree');

// No LOD0 budget: a synthetic 400-tree Sitka stand at close and overview zoom draws all 400 trees with the LOD0 model.
const bigArea = { ...area, areaId: 'MA-B', items: [] };
for (let i = 0; i < 400; i++) {
  bigArea.items.push({ treeId: 'MA-B-' + i, xM: 1 + (i % 20) * 3, zM: 1 + Math.floor(i / 20) * 3, dbhCm: 30, heightM: 20, crownBaseM: 8, radiusM: 2.5 + (i % 7) * 0.1, status: 'Living', speciesId: 'sitka-spruce' });
}
const bigBuilt = buildStandScene({ areaId: 'MA-B', visibleAreas: [bigArea], selection: null, draftIds: [] }, primitives);
bigBuilt.updateLod({ viewProjection: topDown, pxPerM: 60, viewportWidthPx: 1000, viewportHeightPx: 1000 });
const bs = bigBuilt.assetLayer.stats();
ok(allLod0(bigBuilt.assetLayer, 400) && bs.tiers.reduce((a, t) => a + t.trees, 0) === 400 &&
  bs.triangles === bs.tiers.reduce((a, t) => a + t.trees * t.trianglesPerTree, 0),
  `close zoom: all 400 Sitka trees draw the LOD0 model, no budget (${bs.drawnTrees} drawn, ${bs.triangles} triangles)`);
bigBuilt.updateLod({ viewProjection: topDown, pxPerM: 6, viewportWidthPx: 1000, viewportHeightPx: 1000 });
ok(allLod0(bigBuilt.assetLayer, 400), 'zoomed-out overview still draws every tree with the LOD0 model');

// ---- 7. Deadwood + determinism ----
// With the workshop deadwood pack active (default), Sitka / oak / Scots pine stumps and snags draw through the workshop pack;
// with the workshop pack absent (withoutWorkshopPacks), the retained V2 asset stump/snag path still covers headline species
// while fallback species stay procedural.
ok(built.counts.workshopStumps === 2 && built.counts.workshopSnags === 1 && built.counts.stumps === 2 && built.counts.snags === 1,
  `default build routes conifer/broadleaf stumps and snags through the workshop deadwood pack (stumps=${built.counts.stumps}, workshopStumps=${built.counts.workshopStumps}, workshopSnags=${built.counts.workshopSnags})`);
const v2DeadwoodBuilt = buildStandScene(frame, withoutWorkshopPacks(primitives));
ok(v2DeadwoodBuilt.counts.assetStumps === 1 && v2DeadwoodBuilt.counts.assetSnags === 1 && v2DeadwoodBuilt.counts.stumps === 2 && v2DeadwoodBuilt.counts.snags === 1,
  `V2 deadwood fallback: headline-species stump/snag use V2 assets, Scots pine stump stays procedural (stumps=${v2DeadwoodBuilt.counts.stumps}, assetStumps=${v2DeadwoodBuilt.counts.assetStumps}, snags=${v2DeadwoodBuilt.counts.snags})`);
const stumpMesh = [];
v2DeadwoodBuilt.rootGroup.traverse((o) => { if (o.isInstancedMesh && o.name.startsWith('stump-fresh:sessile-oak')) stumpMesh.push(o); });
ok(stumpMesh.length === 2 && stumpMesh.every((m) => v2DeadwoodBuilt.pickableTreeMeshes.includes(m) && m.userData.lookup[0].treeId === 'MA-A-9001'),
  'V2 asset stump (bark + cut end) stays pickable with the felled tree ID, like the procedural stump');

const again = buildStandScene(frame, primitives);
const sig = (b) => b.assetLayer.records.map((r) => r.treeId + ':' + r.variant + ':' + Array.from(r.trunkMatrix).concat(Array.from(r.crownMatrix)).reduce((a, x) => a + x, 0).toFixed(6)).join('|');
ok(sig(built) === sig(again), 'rebuilding the same frame gives identical asset variants and instance transforms');

// ---- 7b. Asset-derived equivalent of legacy E07 `deadwoodBranches >= 1` ----
// The headline snag / fallen-log assets carry their own lateral branch geometry (so no procedural stubs are added and
// the procedural stub count is 0 for them), while fallback-species snags still emit procedural branch stubs.
const lateral = [];
for (const sp of V2_DEADWOOD_SPECIES) {
  const snag = primitives.assets.deadwoodFor(sp, 'snag');
  const sp0 = snag.primitives.find((p) => p.role === 'bark').geometry.getAttribute('position');
  let snagR = 0;
  for (let i = 0; i < sp0.count; i++) snagR = Math.max(snagR, Math.hypot(sp0.getX(i), sp0.getZ(i)));
  const log = primitives.assets.deadwoodFor(sp, 'fallen-log');
  const lp = log.primitives.find((p) => p.role === 'bark').geometry.getAttribute('position');
  let logR = 0;
  for (let i = 0; i < lp.count; i++) logR = Math.max(logR, Math.hypot(lp.getY(i), lp.getZ(i)));
  lateral.push({ sp, snagR, snagStemR: snag.reference.dbhM / 2, logR, buttR: log.reference.buttRadiusM });
}
ok(lateral.every((l) => l.snagR > 3 * l.snagStemR && l.logR > 2 * l.buttR),
  `headline snag / fallen-log assets model their own branches beyond the stem (${lateral.map((l) => `${l.sp}: snag ${l.snagR.toFixed(2)} m vs stem r ${l.snagStemR.toFixed(2)}, log ${l.logR.toFixed(2)} m vs butt r ${l.buttR.toFixed(2)}`).join('; ')})`);
ok(v2DeadwoodBuilt.counts.assetSnags === 1 && v2DeadwoodBuilt.counts.deadwoodBranches === 0,
  `V2 asset snags add no procedural branch stubs (assetSnags=${v2DeadwoodBuilt.counts.assetSnags}, deadwoodBranches=${v2DeadwoodBuilt.counts.deadwoodBranches})`);
v2DeadwoodBuilt.dispose();
const fbSnagArea = { ...area, areaId: 'MA-C', deadwoodLogs: [], items: [
  { treeId: 'MA-C-0001', u: 10, v: 10, xM: 10, zM: 10, dbhCm: 26, heightM: 18, radiusM: 2, status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1, speciesId: 'scots-pine', isCrop: false },
] };
const fbSnagBuilt = buildStandScene({ areaId: 'MA-C', visibleAreas: [fbSnagArea], selection: null, draftIds: [] }, withoutWorkshopPacks(primitives));
ok(fbSnagBuilt.counts.snags === 1 && fbSnagBuilt.counts.assetSnags === 0 && fbSnagBuilt.counts.deadwoodBranches >= 1,
  `fallback-species (Scots pine) snag without workshop pack stays procedural and still emits procedural branch stubs (deadwoodBranches=${fbSnagBuilt.counts.deadwoodBranches})`);
fbSnagBuilt.dispose();

// ---- 8. Disposal ----
let instanceDisposals = 0;
built.rootGroup.traverse((o) => { if (o.isInstancedMesh) o.addEventListener('dispose', () => { instanceDisposals += 1; }); });
let instanced = 0;
built.rootGroup.traverse((o) => { if (o.isInstancedMesh) instanced += 1; });
const sharedGeo = assetMeshes[0].geometry;
let sharedGeoDisposals = 0;
sharedGeo.addEventListener('dispose', () => { sharedGeoDisposals += 1; });
built.dispose();
again.dispose();
bigBuilt.dispose();
ok(instanceDisposals === instanced && sharedGeoDisposals === 0, `scene dispose releases its ${instanced} instance batches and leaves shared asset geometry alone`);
primitives.dispose();
primitives.dispose();
ok(sharedGeoDisposals === 1 && primitives.disposed && !primitives.assets.ready, 'shared asset geometry is disposed exactly once (second dispose is a no-op)');

console.log(`ASSET-GEOMETRY PASS: ${passed} assertions`);
