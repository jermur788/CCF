#!/usr/bin/env node
// U18 — realistic Sitka spruce / sessile oak / European beech in the Angled 2.5D view (task view25d-playtest-fixes-20261205).
// Deterministic Node assertions:
// - payload: the generated TREES block is byte-identical to trees-provenance.json, decodes to 27 models (3 species x 3 art
//   variants x LOD 0/1/2: the workshop LOD0 / LOD1 / LOD2 files, except the Sitka LOD2, which is the owner-approved
//   (2026-12-06) 718-triangle far LOD derived from the workshop LOD1) with the workshop reference dimensions and triangle
//   counts, 8 embedded 1k textures whose decoded
//   bytes equal the pinned workshop files, and the Sitka bark normal map shared (never re-embedded) with the Scots pine block;
// - replacement in place: modelFor(sitka/oak/beech) returns the realistic models (same keys), the V2 block is untouched and
//   still supplies the V2 deadwood; a TREES decode failure falls back to the V2 living models;
// - readiness: speciesReady for sitka / oak / beech follows CORE (false while the images are pending, true once released);
// - engine-driven scaling and ground contact: every realistic tree's trunk / crown matrices reproduce authoritative height,
//   DBH, crown base and crown radius exactly, the trunk foot sits on the drawn ground (no floating trunk);
// - draw calls: aliased art variants (one approved Sitka / oak model) share one bucket group, at most 3 batches per LOD;
// - disposal: every realistic geometry, material and texture is released exactly once (the shared pine normal map once).
// Sitka Pass 3 (multi-2d-sitka-pass3-assets-v1): the TREES block itself is unchanged and still checked byte for byte, but at
// runtime the SITKA3 block replaces its Sitka models (test-sitka-pass3-assets.mjs covers SITKA3 in full). Here: Sitka
// modelFor resolves to the SITKA3 models, oak / beech still to TREES; the stand transforms use each record's own model
// reference (Sitka growth forms carry their own reference dimensions).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertTreeTransform } from '../view25d-assets/assert-tree-transform.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const GEOMETRY = '../../src/Ui/multi/map/view25d/geometry.js';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const prov = JSON.parse(readFileSync(join(dir, 'assets/trees-provenance.json'), 'utf8'));
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const SPECIES = ['sitka-spruce', 'sessile-oak', 'beech'];
const VARIANTS = ['mature', 'dominant', 'suppressed'];
const REF = {
  'sitka-spruce': { heightM: 22.0, dbhM: 0.34, crownBaseM: 8.0, crownRadiusM: 2.8 },
  'sessile-oak': { heightM: 20.0, dbhM: 0.43, crownBaseM: 7.0, crownRadiusM: 4.7 },
  beech: { heightM: 23.0, dbhM: 0.40, crownBaseM: 8.0, crownRadiusM: 4.1 },
};
const LOD0 = { 'sitka-spruce': [10414, 10414, 10414], 'sessile-oak': [9866, 9866, 9866], beech: [10198, 9716, 9644] };

const G = await import(GEOMETRY);

// ---- 1. Payload integrity -------------------------------------------------------------------------------------------
const begin = geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD');
const endMark = '// ==== END GENERATED TREES PAYLOAD ==== //';
const end = geometryText.indexOf(endMark, begin) + endMark.length + 1;
const block = geometryText.slice(begin, end);
ok(begin > 0 && sha(Buffer.from(block, 'utf8')) === prov.output.generatedBlockSha256 && Buffer.byteLength(block) === prov.output.generatedBlockBytes,
  `TREES block in geometry.js is byte-identical to trees-provenance.json (${prov.output.generatedBlockBytes} bytes, sha256 ${prov.output.generatedBlockSha256.slice(0, 12)}..)`);
ok(geometryText.indexOf('END GENERATED PINE PAYLOAD') < begin && end <= geometryText.indexOf('BEGIN GENERATED DEADWOOD PAYLOAD'),
  'TREES block sits between the PINE and DEADWOOD blocks (REGEN stays last)');
const trees = G.decodeTreesPayload();
const keys = Object.keys(trees.models).sort();
const expected = SPECIES.flatMap((sp) => VARIANTS.flatMap((v) => [0, 1, 2].map((lod) => `${sp}:${v}:${lod}`))).sort();
ok(trees.format === 'ccf-view25d-trees/1' && JSON.stringify(keys) === JSON.stringify(expected), `27 realistic models decoded (${SPECIES.join(', ')} x ${VARIANTS.join('/')} x LOD 0/1/2)`);
for (const k of keys) {
  const m = trees.models[k];
  assert.deepEqual({ ...m.reference }, REF[m.speciesId], k + ' reference');
  assert.equal(m.kind, 'living-tree');
  assert.ok(m.source.startsWith('exports/') && m.source.endsWith('.glb') && /^[0-9a-f]{64}$/.test(m.sourceSha256), k + ' source pinned');
  assert.ok(m.primitives.length <= 3 && m.primitives.every((p) => p.color && p.color.length === p.vertexCount * 3), k + ' <= 3 primitives with COLOR_0');
}
ok(true, 'every realistic model carries the workshop reference dims (Sitka 22/0.34/8.0/2.8, oak 20/0.43/7.0/4.7, beech 23/0.40/8.0/4.1), a pinned source GLB and a COLOR_0 tint');
ok(SPECIES.every((sp) => VARIANTS.every((v, i) => trees.models[`${sp}:${v}:0`].triangles === LOD0[sp][i])) &&
  SPECIES.every((sp) => VARIANTS.every((v) => trees.models[`${sp}:${v}:0`].triangles > trees.models[`${sp}:${v}:1`].triangles)),
  `LOD0 triangles equal the workshop manifest (${JSON.stringify(LOD0)}) and exceed LOD1`);
const sitkaFar = trees.models['sitka-spruce:mature:2'];
const approval = prov.derivedLodApproval && prov.derivedLodApproval['sitka-spruce'];
ok(VARIANTS.every((v) => [0, 1].every((lod) => trees.models[`sitka-spruce:${v}:${lod}`].source === `exports/sitka-spruce-mature-lod${lod}.glb`)) &&
  VARIANTS.every((v) => trees.models[`sitka-spruce:${v}:2`].source === 'exports/sitka-spruce-mature-lod1.glb') &&
  sitkaFar.sourceSha256 === '8a835444b6c1095170d8509319371d2ad377b153b122223e0334c1c88fefae94' && sitkaFar.triangles === 718 &&
  JSON.stringify(sitkaFar.primitives.map((p) => p.node + '/' + p.texture).sort()) === '["Crown/sitka-spruce-foliage","Trunk/sitka-spruce-bark"]' &&
  /every 4th foliage card/.test(prov.derivedLods['sitka-spruce']['2']) && prov.lodSlots['sitka-spruce']['2'] === 'lod1 (derived far LOD)' &&
  approval && approval.triangles === 718 && approval.lodSlot === 2 && /2026-12-06/.test(approval.approval) && /lod2\.glb/.test(approval.notShipped) &&
  !Object.keys(prov.source.glbSha256).some((f) => /lod2\.glb$/.test(f) && f.includes('sitka')) && !trees.textureKeys.includes('sitka-spruce-impostor') &&
  VARIANTS.every((v) => trees.models[`sessile-oak:${v}:0`].source === 'exports/sessile-oak-mature-lod0.glb') &&
  trees.models['beech:dominant:0'].source.includes('-s11-') && trees.models['beech:suppressed:0'].source.includes('-s17-'),
  'variant / LOD mapping: Sitka LOD2 = the owner-approved (2026-12-06) 718-triangle far LOD derived from the pinned workshop LOD1 (trunk + every 4th foliage card; the 22-triangle impostor and its atlas are not shipped), Sitka / oak variants alias the mature model, beech uses mature / s11 / s17');
const embedded = prov.embeddedTextures.filter((t) => t.embedded);
let bytesOk = 0;
for (const t of embedded) {
  const m = geometryText.slice(begin, end).match(new RegExp('"' + t.key + '": \\{ meta: [^\\n]*, uri: \\[\\n([\\s\\S]*?)\\n  \\]\\.join'));
  assert.ok(m, t.key + ' uri lines');
  const uri = m[1].split('\n').map((l) => l.trim().replace(/^'|',$/g, '')).join('');
  const raw = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  assert.equal(sha(raw), t.sha256, t.key + ' bytes');
  assert.equal(t.sha256, prov.source.textureSha256[t.file], t.key + ' workshop pin');
  bytesOk += 1;
}
ok(bytesOk === 8 && trees.textureKeys.length === 9, `8 embedded 1k textures decode to exactly the pinned workshop bytes (${embedded.map((t) => t.key).join(', ')})`);
const shared = trees.textureMeta['sitka-spruce-bark-normal'];
const pineProv = JSON.parse(readFileSync(join(dir, 'assets/pine-provenance.json'), 'utf8'));
ok(shared.sharedWith === 'scots-pine-bark-normal' && shared.uriBytes === 0 &&
  shared.sha256 === pineProv.embeddedTextures.find((t) => t.key === 'scots-pine-bark-normal').sha256,
  'the Sitka bark normal map is byte-identical to the pine lower-bark normal and shared, not embedded a second time');
const v2 = G.decodeAssetPayload();
ok(Object.keys(v2.models).length === 36 && v2.models['sitka-spruce:mature:0'].triangles === 11522, 'V2 ASSET payload untouched (36 models; V2 Sitka LOD0 11,522 triangles)');

// ---- 2. Replacement in place, materials, readiness in Node ----------------------------------------------------------
const primitives = G.createSharedPrimitives();
const assets = primitives.assets;
ok(SPECIES.every((sp) => assets.speciesReady(sp) && assets.hasSpecies(sp)) && assets.diagnostics().trees.state === 'decoded',
  'Node (no image decoder): speciesReady + hasSpecies for sitka / oak / beech, trees block decoded');
const sitka3 = G.decodeSitka3Payload();
// (Pass 3 reuses the workshop file names, so the SITKA3 models are told apart by their reference radius and triangle counts.)
ok(VARIANTS.every((v) => [0, 1, 2].every((lod) => {
  const m = assets.modelFor('sitka-spruce', v, lod), s3 = sitka3.models[`sitka-spruce:${v}:${lod}`];
  return m.source === s3.source && m.triangles === s3.triangles && m.reference.crownRadiusM === 2.63 &&
    m.triangles !== trees.models[`sitka-spruce:${v}:${lod}`].triangles;
})) &&
  ['sessile-oak', 'beech'].every((sp) => VARIANTS.every((v) => [0, 1, 2].every((lod) => assets.modelFor(sp, v, lod).source === trees.models[`${sp}:${v}:${lod}`].source))),
  'modelFor(oak / beech) resolves to the TREES realistic models; modelFor(sitka) to the SITKA3 Pass 3 models (same keys, replaced in place)');
const barkMats = new Set(), foliageMats = new Set();
for (const sp of ['sessile-oak', 'beech']) for (const v of VARIANTS) for (const lod of [0, 1, 2]) for (const p of assets.modelFor(sp, v, lod).primitives) {
  (p.role === 'foliage' ? foliageMats : barkMats).add(p.material);
}
ok(barkMats.size === 2 && foliageMats.size === 2 && [...barkMats].every((m) => /^asset-.*-realistic-bark$/.test(m.name) && m.vertexColors) &&
  [...foliageMats].every((m) => m.alphaTest === 0.45 && m.side === 2 && m.vertexColors && m.transparent === false),
  `oak / beech: one realistic bark + one foliage material per species shared by every variant and LOD (${[...barkMats].map((m) => m.name).join(', ')})`);
ok(assets.deadwoodFor('sitka-spruce', 'stump-fresh').primitives.every((p) => !p.material.vertexColors),
  'the V2 deadwood fallbacks keep their non-vertex-colour V2 bark material (no black untinted deadwood)');
const diag = assets.diagnostics();
// V2 Sitka bark (deadwood fallback), the TREES pass-1 Sitka bark (kept as the Pass 3 fallback) and the Sitka Pass 3 stem
// bark and branch materials.
ok(diag.trees.sharedNormals.length === 4 && diag.trees.sharedNormals.every((s) => s.texture === 'scots-pine-bark-normal'),
  `Sitka bark materials take their normal map from the pine group (${diag.trees.sharedNormals.map((s) => s.material).join(', ')})`);

// ---- 3. Engine-driven scaling + ground contact in a stand ----------------------------------------------------------
const area = {
  areaId: 'MA-T', extent: { minXM: 0, minZM: 0, sideM: 60 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }], groundElevations: [], planted: [], items: [],
};
let n = 0;
for (const sp of SPECIES) for (let k = 0; k < 9; k++) {
  n += 1;
  const x = 4 + ((n - 1) % 9) * 6.5, z = 6 + Math.floor((n - 1) / 9) * 18;
  area.items.push({ treeId: `MA-T-${String(n).padStart(4, '0')}`, u: x, v: z, xM: x, zM: z, elevationM: 0, dbhCm: 18 + k * 3.1, heightM: 12 + k * 1.7,
    crownBaseM: 4 + (k % 4) * 1.4, radiusM: 1.6 + (k % 5) * 0.5, status: 'Living', isCrop: false, speciesId: sp, standsAsSnag: false, decayStageIndex: -1 });
}
const built = G.buildStandScene({ areaId: 'MA-T', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [area] }, primitives);
const layer = built.assetLayer;
let maxErr = 0, worstFoot = 0, recs = 0;
for (const item of area.items) {
  const rec = layer.records.find((r) => r.treeId === item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, assets.modelFor(rec.speciesId, rec.variant, 0).reference, item, dims));
  // The GLB stem continues below ground, so no trunk floats.
  worstFoot = Math.max(worstFoot, Math.abs(rec.trunkMatrix[13] - dims.groundY), Math.abs(dims.groundY));
  recs += 1;
}
const stemBelow = prov.embeddedModels.every((m) => m.measuredEnvelopeM.trunkYMin < 0) &&
  JSON.parse(readFileSync(join(dir, 'assets/sitka3-provenance.json'), 'utf8')).embeddedModels.every((m) => m.measuredEnvelopeM.trunkYMin < 0);
ok(recs === 27 && maxErr < 1e-5, `all 27 realistic trunk / crown transforms preserve local H / DBH / B and footprint area, with connected crowns and lean <= 2 degrees (max error ${maxErr.toExponential(2)})`);
ok(worstFoot < 1e-6 && stemBelow, `every trunk foot sits on the drawn ground (worst ${worstFoot.toExponential(1)} m) and every GLB stem reaches below ground: zero floating trunks`);
ok(SPECIES.every((sp) => built.species.find((s) => s.speciesId === sp).renderPath === 'asset'), 'sitka / oak / beech render on the asset path');

// ---- 4. Draw calls: aliased variants share one bucket group ---------------------------------------------------------
const st = layer.stats();
const batches = (sp) => layer.meshes.filter((m) => m.userData.speciesId === sp && m.userData.lod === 2 && m.visible).length;
// Sitka Pass 3: the interior art labels alias one model (one bucket group); each other growth form drawn adds one group.
const sitkaForms = new Set(layer.records.filter((r) => r.speciesId === 'sitka-spruce').map((r) => r.growthForm));
ok(sitkaForms.has('interior') && batches('sitka-spruce') === 2 * sitkaForms.size && batches('sessile-oak') === 3 && batches('beech') === 9,
  `aliased art variants share one bucket group: LOD2 visible batches Sitka ${batches('sitka-spruce')} (growth forms ${[...sitkaForms].join(' / ')}), oak ${batches('sessile-oak')} (3 variants each; the Sitka Pass 3 LOD2 impostor has 2 primitives), beech ${batches('beech')} (3 distinct seeds)`);
built.dispose();

// ---- 5. Exactly-once disposal of the realistic resources (textured: mock Image) -----------------------------------
const counts = new Map();
const watch = (o) => { if (o && !counts.has(o)) { counts.set(o, 0); o.addEventListener('dispose', () => counts.set(o, counts.get(o) + 1)); } };
class MockImage { constructor() { this.onload = null; this.onerror = null; this.width = 4; this.height = 4; } set src(s) { this._s = s; queueMicrotask(() => this.onload && this.onload()); } get src() { return this._s; } decode() { return Promise.resolve(); } }
const G2 = await import(GEOMETRY + '?case=dispose');
globalThis.document = {};
globalThis.Image = MockImage;
let textured;
try { textured = G2.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
await textured.whenReady;
const tModels = SPECIES.flatMap((sp) => VARIANTS.flatMap((vv) => [0, 1, 2].map((lod) => textured.modelFor(sp, vv, lod))));
for (const m of tModels) for (const p of m.primitives) { watch(p.geometry); watch(p.material); if (p.material.map) watch(p.material.map); if (p.material.normalMap) watch(p.material.normalMap); }
const sitkaBark = tModels[0].primitives.find((p) => p.role === 'bark').material;
ok(textured.ready && SPECIES.every((sp) => textured.speciesReady(sp)) && sitkaBark.normalMap && sitkaBark.normalMap.name === 'asset:scots-pine-bark-normal' &&
  textured.diagnostics().trees.textures.every((t) => t.decoded),
  'with an image decoder the realistic textures attach with CORE, and the Sitka bark normal map is the pine texture once pine is ready');
textured.dispose();
textured.dispose();
ok(counts.size > 30 && [...counts.values()].every((c) => c === 1), `dispose() twice releases each of the ${counts.size} realistic geometries / materials / textures exactly once (shared pine normal included once)`);

// ---- 6. Readiness: pending images keep these species off the asset path until CORE releases them ---------------------
const G3 = await import(GEOMETRY + '?case=pending');
const parked = [];
class HeldImage extends MockImage { set src(s) { this._s = s; parked.push(() => this.onload && this.onload()); } get src() { return this._s; } }
globalThis.document = {};
globalThis.Image = HeldImage;
let pending;
try { pending = G3.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
ok(SPECIES.every((sp) => !pending.speciesReady(sp)), 'while the CORE images are pending, speciesReady is false for sitka / oak / beech');
for (const f of parked.splice(0)) f();
await pending.whenReady;
ok(SPECIES.every((sp) => pending.speciesReady(sp)), 'once released, speciesReady is true for sitka / oak / beech');
pending.dispose();

// ---- 7. TREES decode failure falls back to the V2 living models -------------------------------------------------------
const treesB64 = 4 * Math.ceil(prov.output.binaryBlobBytes / 3);
const realAtob = globalThis.atob;
globalThis.atob = (s) => { if (s.length === treesB64) throw new Error('injected trees atob'); return realAtob(s); };
const G4 = await import(GEOMETRY + '?case=atob');
let fallback;
try { fallback = G4.createAssetPrimitives(); } finally { globalThis.atob = realAtob; }
ok(fallback.diagnostics().trees.state === 'unavailable' && /injected trees atob/.test(fallback.diagnostics().trees.error) &&
  fallback.modelFor('sitka-spruce', 'mature', 0).triangles === 11522 && SPECIES.every((sp) => fallback.speciesReady(sp)),
  'a TREES decode failure keeps the V2 living models (Sitka LOD0 11,522 triangles) and every species stays drawable');
fallback.dispose();

primitives.dispose();
console.log(`REALISTIC-TREES PASS: ${passed} assertions`);
