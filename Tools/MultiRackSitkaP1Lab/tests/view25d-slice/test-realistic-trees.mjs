#!/usr/bin/env node
// U18 — realistic Sitka spruce / sessile oak / European beech in the Angled 2.5D view (tasks view25d-playtest-fixes-20261205,
// view25d-sitka-pass5-20261210, view25d-oak-pass2-20261211, view25d-beech-pass2-20261211, view25d-beech-single-lod0-20261212,
// view25d-oak-pass3-single-lod0-20261212, view25d-beech-pass4-r6-20261213 and view25d-beech-pass5-20261214).
// Deterministic Node assertions:
// - payload: the generated TREES block is byte-identical to trees-provenance.json and decodes to 11 models: CLOSE-UP LOD0 ONLY
//   since 2026-12-11 (3 species x 3 art variants at LOD0, plus the oak and beech open-grown keys sessile-oak:open:0 and
//   beech:open:0; no LOD1 / LOD2, no impostor or crown shell). Sitka is the owner-locked Pass 5 set: art
//   variant mature / dominant / suppressed = growth form interior / edge / open-grown, LOD0 straight from the workshop
//   files, per-form reference dims with the measured p95 visible crown radius
//   (2.85 / 3.99 / 4.24 m). Oak is the Pass 3 set (LOD0 only): the art variants draw the interior form, 'open' the open-grown
//   form, each with the workshop manifest's exact reference dims. Beech is the Pass 5 pair (owner-approved wiring 2026-12-14; Pass 4
//   R6 is the packer's --beech-pass 4 fallback): the art variants draw the woodland form and 'open' the exposed open-grown form,
//   each with its display reference (manifest height and visible crown radius; packer-measured crown base and DBH). 10 embedded textures (incl. the oak and
//   beech leaf atlas normal maps; the Sitka impostor atlases are no longer shipped) whose decoded bytes equal the pinned workshop files,
//   and the Sitka bark normal map shared (never re-embedded) with the Scots pine block;
// - replacement in place: modelFor(sitka/oak/beech) returns the realistic models (same keys), the V2 block is untouched and
//   still supplies the V2 deadwood; a TREES decode failure falls back to the V2 living models;
// - materials: one foliage material per species shared by every form / LOD, Sitka trunk bark (normal 3.2) and branch (2.0) and oak
//   trunk bark and limbs (both 1.0) materials on one set of bark maps per species, no impostor / crown-shell materials;
// - readiness: the realistic textures are their own TREES group; speciesReady for sitka / oak / beech follows it (false while
//   its images are pending, true once released);
// - engine-driven scaling and ground contact: every realistic tree's trunk / crown matrices reproduce authoritative height,
//   DBH, crown base and crown radius exactly (per-form references for Sitka), the trunk foot sits on the drawn ground;
// - draw calls: aliased art variants (the oak interior form) share one bucket group; each Sitka form is its own group;
// - disposal: every realistic geometry, material and texture is released exactly once (the shared pine normal map once).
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
// Sitka Pass 6 per growth form (art variant): exact measured dimensions from exports/asset-manifest.json.
const SITKA_REF = {
  mature: { heightM: 22.0, dbhM: 0.39222668855121967, crownBaseM: 8.454825424585316, crownRadiusM: 3.333264023972867 },
  dominant: { heightM: 22.0, dbhM: 0.4502943915347926, crownBaseM: 1.7883357260658452, crownRadiusM: 4.236278300884675 },
  suppressed: { heightM: 20.0, dbhM: 0.5854623345719586, crownBaseM: 0.3072122310785335, crownRadiusM: 4.98229095428533 },
};
const SITKA_FORM = { mature: 'interior', dominant: 'edge', suppressed: 'open' };
const SITKA_GLB = {
  mature: 'exports/sitka-spruce-interior-pass6.glb',
  dominant: 'exports/sitka-spruce-edge-pass6.glb',
  suppressed: 'exports/sitka-spruce-open-pass6.glb',
};
// Oak Pass 4 per form (workshop manifest glbs[].referenceDimensionsM): the three art variants draw woodland (interior); 'open'
// is open-grown / edge.
const OAK_REF = {
  interior: { heightM: 20.0, dbhM: 0.4, crownBaseM: 8.0, crownRadiusM: 3.2 },
  open: { heightM: 16.0, dbhM: 0.68, crownBaseM: 3.0, crownRadiusM: 6.0 },
};
const OAK_GLB = { interior: 'exports/sessile-oak-woodland-pass4.glb', open: 'exports/sessile-oak-open-pass4.glb' };
// Beech Pass 5 (view25d-beech-pass5-20261214) per form: the display reference pack-trees.py pins (heightM / crownRadiusM from the
// workshop manifest; dbhM / crownBaseM measured on the GLB); the three art variants draw the woodland (interior) form, 'open' the
// exposed open-grown form.
const BEECH_REF = {
  interior: { heightM: 12.1, dbhM: 0.427, crownBaseM: 5.284, crownRadiusM: 3.5 },
  open: { heightM: 11.7, dbhM: 0.634, crownBaseM: 3.837, crownRadiusM: 5.5 },
};
const BEECH_GLB = { interior: 'exports/european-beech-woodland-pass5.glb', open: 'exports/european-beech-open-pass5.glb' };
const refOf = (sp, v) => (sp === 'sitka-spruce' ? SITKA_REF[v] : sp === 'sessile-oak' ? OAK_REF[v === 'open' ? 'open' : 'interior'] : BEECH_REF[v === 'open' ? 'open' : 'interior']);
const LOD0 = { 'sitka-spruce': [27882, 30316, 36460], 'sessile-oak': [18000, 18000, 18000], beech: [21710, 21710, 21710] };
// Every packed variant key per species (oak and beech add their open-grown form key; Sitka has the three art-variant keys only).
const variantsOf = (sp) => (sp === 'sitka-spruce' ? VARIANTS : [...VARIANTS, 'open']);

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
const expected = SPECIES.flatMap((sp) => variantsOf(sp).map((v) => `${sp}:${v}:0`)).sort();
ok(trees.format === 'ccf-view25d-trees/2' && JSON.stringify(keys) === JSON.stringify(expected) && keys.length === 11 &&
  keys.every((k) => trees.models[k].lod === 0) && !keys.some((k) => /^(beech|sessile-oak):edge:/.test(k)),
  `11 realistic LOD0 models decoded, no LOD1 / LOD2 (${SPECIES.join(', ')} x ${VARIANTS.join('/')}, + sessile-oak:open:0 + beech:open:0; no edge key)`);
const metaLine = block.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const packedMeta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
ok(Object.values(packedMeta.models).every((m) => m.lod === 0 && !m.impostor && m.primitives.every((pr) => !pr.impostor)) &&
  !Object.keys(packedMeta.materials).some((k) => /impostor/.test(k)) && JSON.stringify(packedMeta.treeLods) === '[0]' &&
  !('impostorLod' in packedMeta.sitka) && !('impostorLod' in packedMeta.oak) && !('impostorLod' in packedMeta.beech),
  'the packed TREES meta holds no LOD1 / LOD2 model and no impostor / crown-shell material (treeLods [0])');
for (const k of keys) {
  const m = trees.models[k];
  assert.deepEqual({ ...m.reference }, refOf(m.speciesId, m.variant), k + ' reference');
  assert.equal(m.kind, 'living-tree');
  assert.ok(m.source.startsWith('exports/') && m.source.endsWith('.glb') && !m.source.includes('master') && !/lod[12]\.glb$/.test(m.source) &&
    /^[0-9a-f]{64}$/.test(m.sourceSha256), k + ' source pinned');
  assert.equal(m.sourceSha256, prov.source.glbSha256[m.source], k + ' pin = provenance pin');
  assert.ok(m.primitives.length <= (m.speciesId === 'sitka-spruce' ? 4 : 3) && m.primitives.every((p) => p.color && p.color.length === p.vertexCount * 3), k + ' primitive budget with COLOR_0');
}
ok(true, 'every realistic model carries its reference dims (Sitka Pass 6, oak Pass 4, beech Pass 5), a pinned single-tier source GLB and a COLOR_0 tint');
ok(SPECIES.every((sp) => VARIANTS.every((v, i) => trees.models[`${sp}:${v}:0`].triangles === LOD0[sp][i])) &&
  trees.models['sessile-oak:open:0'].triangles === 21999 && trees.models['beech:open:0'].triangles === 31422,
  `tier-0 triangles equal the workshop manifests (${JSON.stringify(LOD0)}; oak open 21999, beech open-grown 31422)`);
ok(VARIANTS.every((v) => {
  const m = trees.models[`sitka-spruce:${v}:0`];
  return m.source === SITKA_GLB[v] && m.growthForm === SITKA_FORM[v] && m.impostor === false;
}) && !prov.derivedLods && !prov.derivedLodApproval && JSON.stringify(prov.lodSlots['sitka-spruce']) === '{"0":"lod0"}' &&
  Object.keys(prov.source.glbSha256).filter((f) => f.includes('sitka')).length === 3 &&
  VARIANTS.every((v) => trees.models[`sessile-oak:${v}:0`].source === OAK_GLB.interior && trees.models[`sessile-oak:${v}:0`].growthForm === 'interior') &&
  trees.models['sessile-oak:open:0'].source === OAK_GLB.open && trees.models['sessile-oak:open:0'].growthForm === 'open' &&
  trees.models['sessile-oak:open:0'].impostor === false &&
  variantsOf('beech').every((v) => {
    const form = v === 'open' ? 'open' : 'interior';
    return trees.models[`beech:${v}:0`].source === BEECH_GLB[form] && trees.models[`beech:${v}:0`].growthForm === form && trees.models[`beech:${v}:0`].impostor === false;
  }),
  'variant mapping at tier 0: Sitka Pass 6 interior / edge / open, oak Pass 4 woodland / open, beech Pass 5 woodland / open');
const allGlbs = [...Object.values(SITKA_GLB), ...Object.values(OAK_GLB), ...Object.values(BEECH_GLB)];
ok(prov.closeUpOnly && prov.closeUpOnly.droppedModels.length === 0 && prov.closeUpOnly.droppedTextures.length === 0 &&
  prov.embeddedModels.every((m) => /:0$/.test(m.key) && allGlbs.includes(m.source)),
  'trees-provenance.json records single-tier full-quality GLBs for all three species (zero dropped LOD1/LOD2 or impostor models)');
const embedded = prov.embeddedTextures.filter((t) => t.embedded);
let bytesOk = 0;
for (const t of embedded) {
  const m = block.match(new RegExp('"' + t.key + '": \\{ meta: [^\\n]*, uri: \\[\\n([\\s\\S]*?)\\n  \\]\\.join'));
  assert.ok(m, t.key + ' uri lines');
  const uri = m[1].split('\n').map((l) => l.trim().replace(/^'|',$/g, '')).join('');
  const raw = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  assert.equal(sha(raw), t.sha256, t.key + ' bytes');
  assert.equal(t.sha256, prov.source.textureSha256[t.file], t.key + ' workshop pin');
  bytesOk += 1;
}
ok(bytesOk === 12 && trees.textureKeys.length === 12 && !trees.textureKeys.some((k) => /impostor/.test(k)) &&
  !embedded.some((t) => t.role === 'impostor') &&
  ['sitka-spruce-foliage-normal', 'sessile-oak-foliage-normal', 'beech-foliage-normal'].every((k) => embedded.some((t) => t.key === k && t.role === 'normal')),
  `12 embedded textures (4 deduplicated Lambert maps per species; zero duplication) decode to exact workshop pins`);
ok(prov.output.sharedTextureBytesNotEmbedded === 0 && trees.textureMeta['sitka-spruce-bark-normal'].uriBytes > 0,
  'Sitka Pass 6 embeds its own 1k scaly bark normal map (plate-normal); zero cross-block texture sharing');
const v2 = G.decodeAssetPayload();
ok(Object.keys(v2.models).length === 36 && v2.models['sitka-spruce:mature:0'].triangles === 11522, 'V2 ASSET payload untouched (36 models; V2 Sitka LOD0 11,522 triangles)');

// ---- 2. Replacement in place, materials, readiness in Node ----------------------------------------------------------
const primitives = G.createSharedPrimitives();
const assets = primitives.assets;
ok(SPECIES.every((sp) => assets.speciesReady(sp) && assets.hasSpecies(sp)) && assets.diagnostics().trees.state === 'ready' && assets.treesState === 'ready',
  'Node (no image decoder): speciesReady + hasSpecies for sitka / oak / beech, TREES group ready');
ok(SPECIES.every((sp) => variantsOf(sp).every((v) => assets.modelFor(sp, v).source === trees.models[`${sp}:${v}:0`].source && assets.modelFor(sp, v).lod === 0)) &&
  !Object.keys(assets.treesModels).some((k) => !k.endsWith(':0')) && !Object.keys(assets.models).some((k) => /:(mature|dominant|suppressed|open|edge):[12]$/.test(k)),
  'modelFor(sitka / oak / beech) resolves to the realistic LOD0 models (same keys as V2, replaced in place); no LOD1 / LOD2 model exists at runtime (TREES or V2 fallback)');
const barkMats = new Set(), foliageMats = new Set(), impostorMats = new Set();
for (const sp of SPECIES) for (const v of variantsOf(sp)) for (const p of assets.modelFor(sp, v).primitives) {
  (p.impostor ? impostorMats : p.role === 'foliage' ? foliageMats : barkMats).add(p.material);
}
const sitkaFoliage = assets.modelFor('sitka-spruce', 'mature').primitives.find((p) => p.texture === 'sitka-spruce-foliage').material;
ok(barkMats.size === 4 && foliageMats.size === 3 && impostorMats.size === 0 &&
  [...barkMats].every((m) => /^asset-.*-realistic-(bark|branch)$/.test(m.name) && m.vertexColors) &&
  [...foliageMats].every((m) => (m.name === 'asset-sessile-oak-foliage' ? m.alphaTest === 0.5 : m.alphaTest === 0.45) && m.side === 2 && m.vertexColors && m.transparent === false) &&
  VARIANTS.every((v) => assets.modelFor('sitka-spruce', v).primitives.find((p) => p.texture === 'sitka-spruce-foliage').material === sitkaFoliage),
  `realistic bark: Sitka one, beech one, oak trunk bark + boughs (${[...barkMats].map((m) => m.name).join(', ')}); one foliage material per species (Sitka/beech 0.45, oak 0.50); no impostor material`);
ok(!assets.diagnostics().trees.materials.some((m) => /impostor/.test(m.name)) && !assets.foliageMaterials.some((m) => /impostor/.test(m.name)),
  'no Sitka impostor or oak crown-shell material is created at runtime');
const sitkaBarkMat = assets.modelFor('sitka-spruce', 'mature').primitives.find((p) => p.node === 'Trunk').material;
ok(sitkaBarkMat.normalScale.x === 1.12 && sitkaFoliage.normalScale.x === 0.84 && sitkaBarkMat.vertexColors === true &&
  VARIANTS.every((v) => assets.modelFor('sitka-spruce', v).primitives.find((p) => p.node === 'Trunk').material === sitkaBarkMat),
  'Sitka Pass 6 keeps GLB normal scale 1.12 on trunk bark and 0.84 on needles across all 3 forms');
const oakForms0 = [...VARIANTS, 'open'].map((v) => assets.modelFor('sessile-oak', v));
const oakBarkMat = oakForms0[0].primitives.find((p) => p.node === 'Trunk').material;
const oakLimbMat = oakForms0[0].primitives.find((p) => p.node === 'Crown' && p.role === 'bark').material;
const oakLeafMat = oakForms0[0].primitives.find((p) => p.role === 'foliage').material;
ok(oakBarkMat.normalScale.x === 1 && oakLimbMat.normalScale.x === 1 && oakBarkMat.map === oakLimbMat.map && oakBarkMat !== oakLimbMat &&
  oakLeafMat.normalScale.x === 1 && oakLeafMat.alphaTest === 0.5 && oakLeafMat.side === 2 && oakLeafMat.vertexColors === true &&
  oakForms0.every((m) => m.primitives.length === 3 && m.primitives.find((p) => p.node === 'Trunk').material === oakBarkMat &&
    m.primitives.find((p) => p.role === 'foliage').material === oakLeafMat && m.primitives.find((p) => p.node === 'Crown' && p.role === 'bark').material === oakLimbMat),
  'oak Pass 4: trunk bark and crown boughs keep normal scale 1.0 on shared bark maps, foliage cuts at 0.50 (double-sided, normal 1.0, vertexColors true)');
const beechLeafMat = assets.modelFor('beech', 'mature').primitives.find((p) => p.role === 'foliage').material;
const closeRgb = (c, rgb) => Math.abs(c.r - rgb[0]) < 1e-6 && Math.abs(c.g - rgb[1]) < 1e-6 && Math.abs(c.b - rgb[2]) < 1e-6;
const bal = G.TREES_DAYLIGHT_BALANCE;
ok(closeRgb(sitkaFoliage.color, bal['sitka-spruce-foliage']) && closeRgb(oakLeafMat.color, bal['sessile-oak-foliage']) &&
  closeRgb(oakLeafMat.color, [2.55, 2.95, 2.25]) &&
  closeRgb(oakLimbMat.color, bal['sessile-oak-branch']) && closeRgb(beechLeafMat.color, bal['beech-foliage']) &&
  sitkaFoliage.isMeshLambertMaterial && oakLeafMat.isMeshLambertMaterial && beechLeafMat.isMeshLambertMaterial &&
  sitkaFoliage.vertexColors && oakLeafMat.vertexColors && beechLeafMat.vertexColors,
  'three-species daylight balance applied to Sitka Pass 6, Sessile Oak Pass 4 ([2.55, 2.95, 2.25] calibrated for 2x focal headroom) and European Beech Pass 5 while preserving matte MeshLambertMaterial and vertexColors: true');
ok(assets.deadwoodFor('sitka-spruce', 'stump-fresh').primitives.every((p) => !p.material.vertexColors && p.material.name !== sitkaBarkMat.name),
  'the V2 deadwood fallbacks keep their non-vertex-colour V2 bark material (no black untinted deadwood)');
const diag = assets.diagnostics();
ok(diag.trees.sharedNormals.length === 0,
  'all three TREES species use their own dedicated normal maps (no deferred cross-group pine normal)');

// ---- 3. Engine-driven scaling + ground contact in a stand ----------------------------------------------------------
const area = {
  areaId: 'MA-T', extent: { minXM: 0, minZM: 0, sideM: 60 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }], groundElevations: [], planted: [], items: [],
};
let n = 0;
for (const sp of SPECIES) for (let k = 0; k < 9; k++) {  // (interior positions: the oaks and beeches here all draw the interior form)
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
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, refOf(item.speciesId, rec.variant), item, dims));
  // The GLB stem continues below ground, so no trunk floats.
  worstFoot = Math.max(worstFoot, Math.abs(rec.trunkMatrix[13] - dims.groundY), Math.abs(dims.groundY));
  recs += 1;
}
const stemGrounded = prov.embeddedModels.every((m) => m.measuredEnvelopeM.trunkYMin <= 0);
ok(recs === 27 && maxErr < 1e-5, `all 27 realistic trunk / crown transforms (Sitka with its per-form reference) preserve local H / DBH / B and footprint area, with connected crowns and lean <= 2 degrees (max error ${maxErr.toExponential(2)})`);
ok(worstFoot < 1e-6 && stemGrounded, `every trunk foot sits on the drawn ground (worst ${worstFoot.toExponential(1)} m) and every GLB stem reaches <= 0: zero floating trunks`);
ok(SPECIES.every((sp) => built.species.find((s) => s.speciesId === sp).renderPath === 'asset' && built.species.find((s) => s.speciesId === sp).assetSource === 'trees'),
  'sitka / oak / beech render on the asset path from the realistic TREES models');

// ---- 4. Draw calls: aliased variants share one bucket group; Sitka forms are separate groups --------------------------
const st = layer.stats();
const batches = (sp) => layer.meshes.filter((m) => m.userData.speciesId === sp && m.userData.lod === 0 && m.visible).length;
const sitkaForms = new Set(layer.records.filter((r) => r.speciesId === 'sitka-spruce').map((r) => r.growthForm));
const oakForms = new Set(layer.records.filter((r) => r.speciesId === 'sessile-oak').map((r) => r.growthForm));
ok(st.bySpecies['sitka-spruce'].variants.length === 3 && sitkaForms.size === 3 && batches('sitka-spruce') === 2 * sitkaForms.size &&
  oakForms.size === 1 && oakForms.has('interior') && batches('sessile-oak') === 3 && batches('beech') === 2 &&
  JSON.stringify([...new Set(layer.records.filter((r) => r.speciesId === 'beech').map((r) => r.growthForm))]) === '["interior"]' &&
  layer.meshes.every((m) => m.userData.lod === 0) && st.tiers.every((t) => t.lod === 0),
  `bucket groups (tier 0): visible batches Sitka ${batches('sitka-spruce')} (3 growth forms x 2 primitives), oak ${batches('sessile-oak')} (3 aliased art variants = one group: trunk bark, boughs, leaves), beech ${batches('beech')} (3 aliased art variants = one group: Trunk bark incl. branches, Crown sprays)`);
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
const tModels = SPECIES.flatMap((sp) => variantsOf(sp).map((vv) => textured.modelFor(sp, vv)));
for (const m of tModels) for (const p of m.primitives) { watch(p.geometry); watch(p.material); if (p.material.map) watch(p.material.map); if (p.material.normalMap) watch(p.material.normalMap); }
const sitkaBark = tModels[0].primitives.find((p) => p.role === 'bark').material;
ok(textured.ready && textured.treesState === 'ready' && SPECIES.every((sp) => textured.speciesReady(sp)) && sitkaBark.normalMap && sitkaBark.normalMap.name === 'asset:trees:sitka-spruce-bark-normal' &&
  textured.diagnostics().trees.textures.every((t) => t.decoded) && tModels.every((m) => m.primitives.every((p) => !p.material.map || p.material.map.name.startsWith('asset:trees:'))),
  'with an image decoder all 12 realistic textures attach in their own TREES group (incl. dedicated Sitka Pass 6 bark normal)');
textured.dispose();
textured.dispose();
ok(counts.size > 25 && [...counts.values()].every((c) => c === 1), `dispose() twice releases each of the ${counts.size} realistic geometries / materials / textures exactly once`);

// ---- 6. Readiness: pending TREES images keep these species off the asset path until the group releases them ------------
const G3 = await import(GEOMETRY + '?case=pending');
const parked = [];
class HeldImage extends MockImage { set src(s) { this._s = s; parked.push(() => this.onload && this.onload()); } get src() { return this._s; } }
globalThis.document = {};
globalThis.Image = HeldImage;
let pending;
try { pending = G3.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
ok(SPECIES.every((sp) => !pending.speciesReady(sp) && pending.livingDrawSource(sp) === 'hidden') && pending.treesState === 'pending',
  'while the images are pending, speciesReady is false for sitka / oak / beech (hidden, TREES pending)');
for (const f of parked.splice(0)) f();
await pending.whenReady;
ok(SPECIES.every((sp) => pending.speciesReady(sp) && pending.livingDrawSource(sp) === 'trees'), 'once released, speciesReady is true for sitka / oak / beech (realistic models)');
pending.dispose();

// ---- 7. TREES decode failure falls back to the V2 living models -------------------------------------------------------
const treesB64 = 4 * Math.ceil(prov.output.binaryBlobBytes / 3);
const realAtob = globalThis.atob;
globalThis.atob = (s) => { if (s.length === treesB64) throw new Error('injected trees atob'); return realAtob(s); };
const G4 = await import(GEOMETRY + '?case=atob');
let fallback;
try { fallback = G4.createAssetPrimitives(); } finally { globalThis.atob = realAtob; }
ok(fallback.diagnostics().trees.state === 'unavailable' && /injected trees atob/.test(fallback.diagnostics().trees.error) &&
  fallback.modelFor('sitka-spruce', 'mature').triangles === 11522 && fallback.modelFor('sitka-spruce', 'mature').lod === 0 && SPECIES.every((sp) => fallback.speciesReady(sp) && fallback.livingDrawSource(sp) === 'v2') &&
  fallback.sitkaDrawSource() === 'v2-fallback',
  'a TREES decode failure keeps the V2 living models (Sitka LOD0 11,522 triangles) and every species stays drawable');
fallback.dispose();

primitives.dispose();
console.log(`REALISTIC-TREES PASS: ${passed} assertions`);
