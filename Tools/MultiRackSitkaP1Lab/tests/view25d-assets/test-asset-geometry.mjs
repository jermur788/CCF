#!/usr/bin/env node
// Deterministic unit assertions for the realistic-assets V3 pass (asset-derived equivalents of the procedural
// test-species-geometry.mjs checks, which stay unchanged in tests/view25d-slice/):
// - payload integrity: embedded payload source hashes, retained manifest copy, per-model source hashes, provenance
//   block hash == the generated block actually present in geometry.js;
// - Sitka spruce / sessile oak / European beech draw supplied-asset geometry (asset batches), other species stay procedural;
// - independent trunk/crown transforms at EVERY LOD: shared lean, local H/B/DBH, area-preserving crown axes,
//   exact stem anchor and crown attachment;
// - authoritative counts / species / positions / dimensions are reproduced and never mutated (deep-frozen frame);
// - distinct bark vs foliage materials, alpha cut-out settings, batching by species/variant/LOD/primitive with shared
//   geometry + materials, stable visual variants across rebuilds;
// - picking: invisible procedural proxies carry every asset tree ID, asset batches are never pickable, raycast results
//   are identical at LOD 0 / 1 / 2;
// - projected-size LOD policy: thresholds, hysteresis, off-screen demotion and budgets;
// - disposal: scene-local instance data disposed per build, shared asset geometry disposed exactly once.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertTreeTransform } from './assert-tree-transform.mjs';
import { Color, Matrix4, OrthographicCamera, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  ASSET_FOLIAGE_ALPHA_TEST,
  ASSET_LOD_RULES,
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
const geometryText = readFileSync(join(view25d, 'geometry.js'), 'utf8');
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
// ---- 3. Independent trunk/crown transforms at every LOD ----
const records = built.assetLayer.records;
const recById = new Map(records.map((r) => [r.treeId, r]));
const itemById = new Map(assetLiving.map((item) => [item.treeId, item]));
const mat = new Matrix4();
const rgb = new Color();
const modelSignature = (speciesId, variant) => [0, 1, 2].map((lod) => primitives.assets.modelFor(speciesId, variant, lod).source).join('|');
for (const lod of [0, 1, 2]) {
  built.assetLayer.setUniformLod(lod);
  const seen = new Set();
  for (const mesh of assetMeshes) {
    const { speciesId, variant, node, primitiveRole } = mesh.userData;
    if (mesh.userData.lod !== lod) continue;
    const signature = modelSignature(speciesId, variant);
    // Aliased art variants share a bucket and retain record order in its instance arrays.
    const members = records.filter((rec) => rec.speciesId === speciesId && modelSignature(speciesId, rec.variant) === signature);
    assert.equal(mesh.count, members.length, mesh.name + ' holds every tree in the LOD bucket');
    const ref = primitives.assets.modelFor(speciesId, variant, lod).reference;
    // Sitka Pass 5: the impostor LOD (LOD2) draws its trunk stub with the tree's lengthened-stub matrix when it has one
    // (impostorStubTransform); every other bucket keeps the trunk / crown matrices exactly.
    const impostorLod = primitives.assets.modelFor(speciesId, variant, lod).impostor;
    for (let i = 0; i < mesh.count; i++) {
      const rec = members[i];
      mesh.getMatrixAt(i, mat);
      const trunk = impostorLod && rec.impostorTrunkMatrix ? rec.impostorTrunkMatrix : rec.trunkMatrix;
      assert.deepEqual(mat.elements, Array.from(node === 'Trunk' ? trunk : rec.crownMatrix), 'LOD buffer preserves the instance matrix');
      mesh.getColorAt(i, rgb);
      const tint = primitiveRole === 'foliage' ? rec.foliageColor : rec.barkColor;
      assert.deepEqual(rgb.toArray(), tint.map(Math.fround), 'LOD buffer preserves foliage colour and neutral bark shading');
      const key = rec.treeId + ':' + node;
      if (seen.has(key)) continue;
      seen.add(key);
      const item = itemById.get(rec.treeId);
      assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, ref, item, { ...rec.dims, groundY: item.elevationM ?? 0 });
    }
  }
  assert.equal(seen.size, records.length * 2, 'every tree has a trunk and crown in the LOD buckets');
}
ok(true, 'every asset at LOD0/1/2 preserves anchor, local H/B/DBH, crown attachment, <= 2 degree lean and crown footprint area within 5% per axis');

// Choose a non-uniform fixture. The first Sitka happens to give equal reference X and Y scales.
const sample = records.find((rec) => rec.speciesId === 'beech');
const ref0 = primitives.assets.modelFor(sample.speciesId, sample.variant, 0).reference;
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
ok(ASSET_SPECIES.every((sp) => spRow(sp).renderPath === 'asset' && spRow(sp).crownBuilder === 'asset:' + sp + ':Crown') &&
  ['scots-pine', 'downy-birch', 'common-alder', 'mystery-species'].every((sp) => spRow(sp).renderPath === 'procedural'),
  'Sitka/oak/beech report the asset render path; Scots pine, Downy birch, Common alder and the unknown species keep the procedural fallback');
ok(new Set(ASSET_SPECIES.map((sp) => spRow(sp).crownMeanColorHex)).size === 3 && new Set(ASSET_SPECIES.map((sp) => spRow(sp).assetBarkMeanHex)).size === 3,
  `distinct drawn foliage / bark tones: ${ASSET_SPECIES.map((sp) => sp + '=' + spRow(sp).crownMeanColorHex + '/' + spRow(sp).assetBarkMeanHex).join(', ')}`);

// ---- 4. Batches, materials, sharing ----
const modelsBySpecies = {};
for (const m of assetMeshes) {
  const [, sp, variant, lodTag] = m.name.split(':');
  modelsBySpecies[sp] = modelsBySpecies[sp] || new Set();
  modelsBySpecies[sp].add(variant + ':' + lodTag);
  const model = primitives.assets.modelFor(sp, variant, Number(lodTag.slice(3)));
  assert.ok(model.primitives.some((p) => p.geometry === m.geometry && p.material === m.material), 'batch uses shared asset geometry+material: ' + m.name);
}
ok(ASSET_SPECIES.every((sp) => modelsBySpecies[sp] && [...modelsBySpecies[sp]].every((k) => /^(mature|dominant|suppressed):lod[012]$/.test(k))),
  `asset batches keyed by species/variant/LOD/primitive, every batch shares the primitives' geometry + material (${assetMeshes.length} batch meshes)`);
const barkNames = new Set();
const foliage = [];
for (const m of assetMeshes) {
  if (m.userData.primitiveRole === 'foliage') foliage.push(m.material);
  else barkNames.add(m.material.name);
}
ok(foliage.every((mat) => mat.alphaTest === ASSET_FOLIAGE_ALPHA_TEST && mat.transparent === false && mat.depthWrite === true && mat.depthTest === true && mat.side === 2) &&
  ASSET_FOLIAGE_ALPHA_TEST >= 0.4 && ASSET_FOLIAGE_ALPHA_TEST <= 0.5,
  `foliage is alpha cut-out: alphaTest=${ASSET_FOLIAGE_ALPHA_TEST}, transparent=false, depthWrite=true, DoubleSide`);
const foliageNames = new Set(foliage.map((mat) => mat.name));
ok(barkNames.size === 3 && foliageNames.size === 3 && [...barkNames].every((b) => !foliageNames.has(b)),
  `distinct crown foliage vs bark materials per species (bark=${[...barkNames].join(',')}; foliage=${[...foliageNames].join(',')})`);
const uniqueGeos = new Set(assetMeshes.map((m) => m.geometry));
ok(uniqueGeos.size <= primitives.assets.diagnostics().uniqueGeometries, `no per-tree geometry copies (${uniqueGeos.size} geometries used by ${assetMeshes.length} batches)`);

// ---- 5. Picking proxies ----
ok(proxyMeshes.length > 0 && proxyMeshes.every((m) => m.visible === false && m.castShadow === false && built.pickableTreeMeshes.includes(m)) &&
  assetMeshes.every((m) => !built.pickableTreeMeshes.includes(m)),
  `${proxyMeshes.length} invisible procedural pick proxies are pickable; none of the ${assetMeshes.length} asset batches (foliage cards) are`);
const proxyIds = new Set();
for (const m of proxyMeshes) for (const pk of m.userData.lookup) proxyIds.add(pk.treeId);
ok(assetLiving.every((t) => proxyIds.has(t.treeId)), 'every asset tree ID is carried by a pick proxy (existing tree-ID / area-ID lookup)');
const ray = new Raycaster();
const pickAt = () => assetLiving.map((t) => {
  ray.set(new Vector3(t.xM + 0.05, 200, -t.zM + 0.05), new Vector3(0, -1, 0));
  const hits = ray.intersectObjects(built.pickableTreeMeshes, false);
  const h = hits[0];
  return h ? h.object.userData.lookup[h.instanceId].treeId : null;
});
const picks = [0, 1, 2].map((lod) => { built.assetLayer.setUniformLod(lod); return pickAt().join(','); });
const pickList = pickAt();
const pickRight = pickList.filter((id, i) => id === assetLiving[i].treeId).length;
ok(picks[0] === picks[1] && picks[1] === picks[2] && pickList.every((id) => id !== null) && pickRight >= assetLiving.length - 2,
  `top-down raycast picks identical at LOD0/1/2 (asset cards never pickable); ${pickRight}/${assetLiving.length} hit their own tree, the rest hit an overlapping taller neighbour crown`);

// ---- 6. LOD policy ----
const R = ASSET_LOD_RULES;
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
const lodOfTree = (id) => built.assetLayer.lodOf(id);
const big = assetLiving.reduce((a, b) => (a.radiusM > b.radiusM ? a : b));
const pxFor = (target) => target / (2 * big.radiusM);
built.assetLayer.setUniformLod(2);
built.updateLod(viewFor(pxFor(R.lod0EnterPx + 5)));
const s0 = lodOfTree(big.treeId);
built.updateLod(viewFor(pxFor((R.lod0EnterPx + R.lod0ExitPx) / 2)));
const s1 = lodOfTree(big.treeId);
built.updateLod(viewFor(pxFor(R.lod0ExitPx - 5)));
const s2 = lodOfTree(big.treeId);
built.updateLod(viewFor(pxFor((R.lod1EnterPx + R.lod1ExitPx) / 2)));
const s3 = lodOfTree(big.treeId);
built.updateLod(viewFor(pxFor(R.lod1ExitPx - 3)));
const s4 = lodOfTree(big.treeId);
built.updateLod(viewFor(pxFor((R.lod1EnterPx + R.lod1ExitPx) / 2)));
const s5 = lodOfTree(big.treeId);
ok(s0 === 0 && s1 === 0 && s2 === 1 && s3 === 1 && s4 === 2 && s5 === 2,
  `projected-size LOD with hysteresis: enter0@${R.lod0EnterPx}px stays 0 until <${R.lod0ExitPx}px, 1 until <${R.lod1ExitPx}px, re-enter 1 only >=${R.lod1EnterPx}px (sequence ${[s0, s1, s2, s3, s4, s5].join('>')})`);
const unchanged = built.updateLod(viewFor(pxFor((R.lod1EnterPx + R.lod1ExitPx) / 2)));
ok(unchanged === false, 'an unchanged camera re-evaluates without rewriting instance data (no rebuild on pointer movement)');
const offView = { viewProjection: vpOf(900, 900), pxPerM: pxFor(400), viewportWidthPx: 1000, viewportHeightPx: 1000 };
built.updateLod(offView);
ok(records.every((r) => built.assetLayer.lodOf(r.treeId) === R.offscreenLod), 'off-screen trees fall back to the cheapest LOD');
const st = built.assetLayer.stats();
ok(st.lodCounts.reduce((a, b) => a + b, 0) === records.length && st.trees === records.length, `LOD stats account for every asset tree (${JSON.stringify(st.lodCounts)})`);

// Budget: a synthetic 400-tree Sitka stand at close zoom keeps at most lod0Budget trees at LOD0.
const bigArea = { ...area, areaId: 'MA-B', items: [] };
for (let i = 0; i < 400; i++) {
  bigArea.items.push({ treeId: 'MA-B-' + i, xM: 1 + (i % 20) * 3, zM: 1 + Math.floor(i / 20) * 3, dbhCm: 30, heightM: 20, crownBaseM: 8, radiusM: 2.5 + (i % 7) * 0.1, status: 'Living', speciesId: 'sitka-spruce' });
}
const bigBuilt = buildStandScene({ areaId: 'MA-B', visibleAreas: [bigArea], selection: null, draftIds: [] }, primitives);
bigBuilt.updateLod({ viewProjection: topDown, pxPerM: 60, viewportWidthPx: 1000, viewportHeightPx: 1000 });
const bs = bigBuilt.assetLayer.stats();
ok(bs.lodCounts[0] === R.lod0Budget && bs.lodCounts[1] + bs.lodCounts[2] === 400 - R.lod0Budget,
  `LOD0 budget caps close-up detail (${JSON.stringify(bs.lodCounts)} for 400 trees, budget ${R.lod0Budget})`);
bigBuilt.updateLod({ viewProjection: topDown, pxPerM: 6, viewportWidthPx: 1000, viewportHeightPx: 1000 });
ok(bigBuilt.assetLayer.stats().lodCounts[0] === 0, 'zoomed-out overview never draws LOD0 trees');

// ---- 7. Deadwood + determinism ----
ok(built.counts.assetStumps === 1 && built.counts.assetSnags === 1 && built.counts.stumps === 2 && built.counts.snags === 1,
  `headline-species stump/snag use assets, fallback species stump stays procedural (stumps=${built.counts.stumps}, assetStumps=${built.counts.assetStumps}, snags=${built.counts.snags})`);
const stumpMesh = [];
built.rootGroup.traverse((o) => { if (o.isInstancedMesh && o.name.startsWith('stump-fresh:sessile-oak')) stumpMesh.push(o); });
ok(stumpMesh.length === 2 && stumpMesh.every((m) => built.pickableTreeMeshes.includes(m) && m.userData.lookup[0].treeId === 'MA-A-9001'),
  'asset stump (bark + cut end) stays pickable with the felled tree ID, like the procedural stump');

const again = buildStandScene(frame, primitives);
const sig = (b) => b.assetLayer.records.map((r) => r.treeId + ':' + r.variant + ':' + Array.from(r.trunkMatrix).concat(Array.from(r.crownMatrix)).reduce((a, x) => a + x, 0).toFixed(6)).join('|');
ok(sig(built) === sig(again), 'rebuilding the same frame gives identical asset variants and instance transforms');

// ---- 7b. Asset-derived equivalent of legacy E07 `deadwoodBranches >= 1` ----
// The headline snag / fallen-log assets carry their own lateral branch geometry (so no procedural stubs are added and
// the procedural stub count is 0 for them), while fallback-species snags still emit procedural branch stubs.
const lateral = [];
for (const sp of ASSET_SPECIES) {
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
ok(built.counts.assetSnags === 1 && built.counts.deadwoodBranches === 0,
  `asset snags add no procedural branch stubs (assetSnags=${built.counts.assetSnags}, deadwoodBranches=${built.counts.deadwoodBranches})`);
const fbSnagArea = { ...area, areaId: 'MA-C', deadwoodLogs: [], items: [
  { treeId: 'MA-C-0001', u: 10, v: 10, xM: 10, zM: 10, dbhCm: 26, heightM: 18, radiusM: 2, status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1, speciesId: 'scots-pine', isCrop: false },
] };
const fbSnagBuilt = buildStandScene({ areaId: 'MA-C', visibleAreas: [fbSnagArea], selection: null, draftIds: [] }, primitives);
ok(fbSnagBuilt.counts.snags === 1 && fbSnagBuilt.counts.assetSnags === 0 && fbSnagBuilt.counts.deadwoodBranches >= 1,
  `fallback-species (Scots pine) snag stays procedural and still emits procedural branch stubs (deadwoodBranches=${fbSnagBuilt.counts.deadwoodBranches})`);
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
