#!/usr/bin/env node
// U28 — sessile oak Pass 3 in the Angled 2.5D stand view (task view25d-oak-pass3-single-lod0-20261212; replaces the oak Pass 2 R2
// suite). Fast deterministic Node checks (mock Image, fake WebGL renderer; no browser, no GPU):
//   A. SINGLE TIER: the two Pass 3 LOD0 models (interior / woodland-grown and open-grown / edge) decode with the workshop pins, byte
//      sizes, per-node triangle counts inside the 8k-12k budget and the workshop manifest's EXACT reference dims per form (also in
//      the tree manifest registry and the measured geometry envelope); no oak LOD1 / LOD2 / master file is pinned or packed; the
//      four shared 1024 oak textures are embedded once each, byte-identical to the images inside both GLBs; every Sitka spruce
//      Pass 5 and European beech Pass 3 model decodes exactly as on the base commit 9986ea83; the integration is recorded without
//      claiming an owner approval the workshop does not hold;
//   B. form selection: an oak whose engine crown reaches an exposed rack boundary draws the open-grown form, every other oak the
//      interior form (all three art variants share one interior bucket group); a boundary shared with an adjoining shown rack is
//      inside continuous woodland (interior); the boundary of the rule; engine-driven Trunk / Crown scaling with the form's own
//      reference; display yaw kept; build / layer diagnostics count the forms; the open-form diagnostics come from the tree manifest
//      (REV-F02);
//   C. no LOD switching: a large open-grown oak panned partly / fully past the viewport edge keeps its LOD0 model;
//   D. cold-mount deadwood guard: oak stumps / snags / logs draw from their own V2 bark / cut-end textures while the TREES (Pass 3
//      crown) textures are still pending, never a procedural stand-in; once TREES decodes, both forms share one bark, one limb and
//      one leaf material whose maps are the four shared oak textures (the leaves with the oak leaf-atlas normal map);
//   E. picking and diagnostics report the drawn oak tier (growth form, LOD0, source GLB); the Crown Transparency aid reaches the oak
//      leaves and restores the 0.45 cut-out exactly;
//   F. a TREES texture failure falls back cleanly to the V2 living oak (single form), diagnostics say so.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import { registerHooks } from 'node:module';
import { Matrix4, OrthographicCamera, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { assertTreeTransform } from '../view25d-assets/assert-tree-transform.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const geometryUrl = pathToFileURL(join(dir, 'geometry.js')).href;
const adapterUrl = pathToFileURL(join(dir, 'adapter.js')).href;
const prov = (f) => JSON.parse(readFileSync(join(dir, 'assets', f), 'utf8'));
const treesProv = prov('trees-provenance.json');
const OAK = 'sessile-oak';
const ART = ['mature', 'dominant', 'suppressed'];

// Sessile-Oak-Pass3-Workshop exports/asset-manifest.json and exports/SHA256SUMS.txt: per form the LOD0 file, [Trunk, Crown]
// triangles, bytes and SHA-256.
const PINS = {
  interior: ['exports/glb/sessile-oak-interior-lod0.glb', [492, 10108], 4028328, 'ce11bcdbda1096f497d675e578129f5a92ea2200225d819e476e4b8430c7b2e1'],
  open: ['exports/glb/sessile-oak-open-lod0.glb', [420, 10180], 4021304, 'cde68c56b865f4dfe7255a77231e7911fc60f2eb4bccebf6aa311ff85cfd7368'],
};
// The workshop manifest's forms.<form>.referenceDimensionsM, exactly.
const REF = {
  interior: { heightM: 20.0, dbhM: 0.43, crownBaseM: 7.0, crownRadiusM: 4.7 },
  open: { heightM: 17.5, dbhM: 0.62, crownBaseM: 2.8, crownRadiusM: 7.0 },
};
const TEXTURES = {
  'sessile-oak-bark': ['exports/textures/oak_bark_albedo_1k.jpg', 433595, 'd4b984eb31af6278f72e3ff7db17aa430d07eaf38fe5ddec5ccd0bd4dd42c384', 'color'],
  'sessile-oak-bark-normal': ['exports/textures/oak_bark_nor_gl_1k.jpg', 996746, '7d25de83579be5be28d6f52fa0b8070cf88ce938065d6e14fd4f20e6144bb4e3', 'normal'],
  'sessile-oak-foliage': ['exports/textures/oak_foliage_albedo_1k.png', 897629, '23e03ac7c5f73e6f907583b6d589e69de55fd390e07ce3c2b1343dc7bf309488', 'cutout'],
  'sessile-oak-foliage-normal': ['exports/textures/oak_foliage_normal_1k.png', 975895, '3b416ec3b8bc84240cec5d3e98c710c4c1a43b205c7e17063b60cb1e3f75cbe9', 'normal'],
};
// Decoded Sitka Pass 5 and beech Pass 3 TREES models on the base commit 9986ea83 (same digests as U27 / U29): the oak swap must
// leave them unchanged.
const UNCHANGED_BASE = {
  'beech:dominant:0': '3f478f1951bd6a45e93d5e83a2487ee0ee19040f3b3c14eee619ea0714d7d514',
  'beech:mature:0': 'd8b7cc4add60f7b998b8a05783cc90e8095554efa4ece69c5a778e877c143f42',
  'beech:suppressed:0': 'a77e7dc56e0d5264fd58d6783fea6dd0e616f0e66877b825388c1500c639d299',
  'sitka-spruce:dominant:0': '301df0a56034da9d08c47b3caf4dcc532c89288631e22a9849ae6e0b12e33bb1',
  'sitka-spruce:mature:0': '26729437d8e161ca6a5e2e07ebc21401f5026226a0c5890d0549a0aada17de2b',
  'sitka-spruce:suppressed:0': 'd60891db8aa112c71da635e6366b9138bc85e5d1e0c570bc84814a90ad44e13c',
};
const modelDigest = (m) => {
  const h = createHash('sha256');
  h.update(JSON.stringify({ kind: m.kind, speciesId: m.speciesId, variant: m.variant, lod: m.lod, source: m.source, sourceSha256: m.sourceSha256,
    reference: m.reference, triangles: m.triangles }));
  for (const p of m.primitives) {
    h.update(JSON.stringify({ node: p.node, texture: p.texture, material: p.material, alpha: p.alpha, doubleSided: p.doubleSided, normalScale: p.normalScale,
      vertexCount: p.vertexCount, indexCount: p.indexCount }));
    for (const a of [p.position, p.uv, p.normal, p.index, p.color]) h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  }
  return h.digest('hex');
};

// Mock Image (groups by data: URI length, CORE images by decoded content), as in U27.
const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const TREES_LENS = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map(uriLen));
const PINE_LENS = new Set(prov('pine-provenance.json').embeddedTextures.map(uriLen));
const PACK_LENS = new Set(['deadwood-provenance.json', 'regen-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => t.base64Bytes)));
const PATHS_LENS = new Set(prov('paths-road-provenance.json').embeddedTextures.map(uriLen));
assert.equal(TREES_LENS.size, 10, 'the 10 embedded TREES textures have distinct data: URI lengths');
assert.ok([...TREES_LENS].every((n) => !PINE_LENS.has(n) && !PACK_LENS.has(n) && !PATHS_LENS.has(n)), 'TREES URI lengths collide with no other group');
const groupOf = (src) => (TREES_LENS.has(src.length) ? 'trees' : PINE_LENS.has(src.length) ? 'pine' : PACK_LENS.has(src.length) ? 'packs'
  : PATHS_LENS.has(src.length) ? 'paths' : 'core');
function installMockImages(decide) {
  const parked = { core: [], trees: [], pine: [], packs: [], paths: [] };
  class MockImage {
    constructor() { this.onload = null; this.onerror = null; this.width = 1024; this.height = 1024; this._src = ''; }
    get src() { return this._src; }
    set src(v) {
      this._src = v;
      const group = groupOf(v);
      const how = decide(group);
      const done = (outcome) => (outcome === 'fail' ? this.onerror && this.onerror(new Error('mock decode error')) : this.onload && this.onload());
      if (how === 'hold') parked[group].push(done); else queueMicrotask(() => done(how));
    }
    decode() { return Promise.resolve(); }
  }
  globalThis.Image = MockImage;
  return {
    parked,
    release: async (group, outcome = 'load') => { for (const f of parked[group].splice(0)) f(outcome); for (let i = 0; i < 6; i++) await flush(); },
  };
}

const G = await import(geometryUrl);
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const geometryCode = geometryText.slice(0, geometryText.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD'));
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
const oak3 = treesProv.sessileOakPass3;
const treesBlock = geometryText.slice(geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD'), geometryText.indexOf('// ==== END GENERATED TREES PAYLOAD'));

// ---- A. Payload: two LOD0 models, pins, budgets, exact references, shared textures; Sitka / beech untouched ------------------
const trees = G.decodeTreesPayload();
const keyOf = (form) => `${OAK}:${form === 'open' ? 'open' : 'mature'}:0`;
let formChecks = 0;
for (const form of ['interior', 'open']) {
  const m = trees.models[keyOf(form)];
  const [file, nodeTris, bytes, pin] = PINS[form];
  const stat = treesProv.embeddedModels.find((s) => s.key === keyOf(form));
  assert.equal(m.source, file, form + ' source');
  assert.equal(m.sourceSha256, pin, form + ' pin');
  assert.equal(treesProv.source.glbSha256[file], pin, form + ' provenance pin');
  assert.deepEqual([stat.triangles.Trunk, stat.triangles.Crown], nodeTris, form + ' Trunk / Crown triangles');
  assert.equal(m.triangles, nodeTris[0] + nodeTris[1], form + ' triangles');
  assert.ok(m.triangles >= 8000 && m.triangles <= 12000, form + ' inside the 8k-12k budget');
  assert.equal(stat.bytes, bytes, form + ' bytes');
  assert.equal(oak3.forms[form].file.bytes, bytes, form + ' provenance bytes');
  assert.deepEqual({ ...m.reference }, REF[form], form + ' reference');
  assert.deepEqual(oak3.forms[form].reference, REF[form], form + ' provenance reference');
  assert.deepEqual(meta.oak.forms[form].reference, REF[form], form + ' packed meta reference');
  assert.equal(m.growthForm, form, form + ' growth form');
  assert.equal(m.impostor, false, form + ' is not an impostor');
  assert.equal(m.primitives.length, 3, form + ' three batches (trunk bark, limbs, leaves)');
  for (const lod of [1, 2]) assert.equal(trees.models[keyOf(form).replace(/:0$/, ':' + lod)], undefined, form + ' lod' + lod + ' not shipped');
  formChecks += 1;
}
const oakPinned = Object.keys(treesProv.source.glbSha256).filter((f) => f.includes('sessile-oak'));
ok(formChecks === 2 && JSON.stringify(oakPinned.sort()) === JSON.stringify([PINS.interior[0], PINS.open[0]]) &&
  !Object.keys(treesProv.source.glbSha256).some((f) => /master|oak.*lod[12]\.glb$|sessile-oak-mature/.test(f)) &&
  Object.keys(treesProv.inputsFromArchivedCopies).length === 0 && JSON.stringify(meta.treeLods) === '[0]',
  'the two oak Pass 3 LOD0 models decode with the workshop pins, byte sizes (4,028,328 / 4,021,304), per-node triangles (492 + 10,108 / 420 + 10,180) and reference dims; only those two oak GLBs are pinned (no LOD1 / LOD2 / master, no Pass 2 file)');
ok(ART.every((v) => trees.models[`${OAK}:${v}:0`].source === PINS.interior[0] && trees.models[`${OAK}:${v}:0`].growthForm === 'interior' &&
  JSON.stringify(trees.models[`${OAK}:${v}:0`].reference) === JSON.stringify(trees.models[keyOf('interior')].reference)) &&
  meta.oak.pass === 3 && !('revision' in meta.oak) && JSON.stringify(meta.oak.formOfVariant) === '{"dominant":"interior","mature":"interior","open":"open","suppressed":"interior"}',
  'the three art variants alias the interior LOD0 model and the extra key sessile-oak:open:0 is the open-grown form (oak block pass 3)');
const manifest = G.treeManifest();
const sameRef = (a, b) => Boolean(a && b) && ['heightM', 'dbhM', 'crownBaseM', 'crownRadiusM'].every((k) => a[k] === b[k]) && Object.keys(a).length === 4;
const env = (form) => treesProv.embeddedModels.find((s) => s.key === keyOf(form)).measuredEnvelopeM;
ok(['interior', 'open'].every((form) => {
  const r = REF[form], e = env(form);
  return sameRef(manifest.referenceFor(OAK, form === 'open' ? 'open' : 'dominant'), r) &&
    Math.abs(e.crownYMin - r.crownBaseM) <= 0.002 && Math.abs(e.crownYMax - r.heightM) <= 0.002 &&
    Math.abs(e.crownGeometryMaxRadius - r.crownRadiusM) <= 0.002 && Math.abs(e.trunkYMin + 0.05) <= 0.002;
}) && oak3.trunkBurialM === 0.05 && meta.oak.trunkBurialM === 0.05,
  `the tree manifest registers the exact Pass 3 references (interior 20 / 0.43 / 7.0 / 4.7, open 17.5 / 0.62 / 2.8 / 7.0) and the packed geometry spans them: crown base -> height, max radius = crown radius, trunk buried 5 cm (${JSON.stringify(env('interior'))}, ${JSON.stringify(env('open'))})`);
const mats = meta.materials;
ok(!Object.keys(mats).some((k) => /impostor/.test(k)) && !('impostorLod' in meta.oak) &&
  mats['sessile-oak-branch'].texture === 'sessile-oak-bark' && mats['sessile-oak-bark'].normalScale === 1 && mats['sessile-oak-branch'].normalScale === 1 &&
  mats['sessile-oak-bark'].alpha === 'OPAQUE' && mats['sessile-oak-foliage'].alpha === 'MASK' && mats['sessile-oak-foliage'].alphaCutoff === 0.45 &&
  mats['sessile-oak-foliage'].doubleSided === true && mats['sessile-oak-foliage'].normalScale === 1 &&
  JSON.stringify(Object.keys(mats).filter((k) => k.startsWith(OAK + '-')).sort()) === '["sessile-oak-bark","sessile-oak-branch","sessile-oak-foliage"]',
  'three oak runtime materials: trunk bark and crown limbs on one set of bark maps (GLB normal scale 1.0), leaves MASK 0.45 double-sided with the leaf-atlas normal (1.0); no impostor material');
const oakTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(OAK + '-'));
ok(oakTex.length === 4 && oakTex.every((t) => {
  const [file, bytes, pin, role] = TEXTURES[t.key];
  return t.embedded && t.file === file && t.bytes === bytes && t.sha256 === pin && t.role === role && t.size === '1024x1024' &&
    t.byteIdenticalToGlbImageIn === 2 && treesProv.source.textureSha256[file] === pin && trees.textureMeta[t.key].uriBytes > 0 &&
    treesBlock.split(JSON.stringify(t.key) + ': { meta:').length - 1 === 1;
}) && new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === treesProv.embeddedTextures.length &&
  !treesProv.embeddedTextures.some((t) => /oak-pass2|oak_impostor|oak_open_impostor/.test(t.file)),
  'the four shared 1024 oak textures (bark, bark normal, leaf atlas, leaf atlas normal) are embedded ONCE each, byte-identical to the images inside both GLBs (zero per-tree / per-form duplication); no Pass 2 oak texture remains');
ok(Object.entries(UNCHANGED_BASE).every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.keys(trees.models).filter((k) => !k.startsWith(OAK + ':')).length === 6,
  'the 3 Sitka spruce Pass 5 and 3 beech Pass 3 TREES models decode exactly as on the base commit 9986ea83 (every array and field)');
ok(oak3.workshopStatus === 'WORKSHOP CANDIDATE - awaiting owner visual approval; not integrated' && /not recorded/.test(oak3.integration.ownerVisualApproval) &&
  !/OWNER APPROVED/.test(oak3.status) && treesProv.source.oakWorkshop.startsWith('Sessile-Oak-Pass3-Workshop ') &&
  oak3.notPacked.length === 6 && !/\/(home|media|mnt|Users)\//.test(JSON.stringify(treesProv)),
  'trees-provenance.json records the integration as the coordinator\'s request (the workshop manifest still reads WORKSHOP CANDIDATE; no owner approval claimed), the six LOD1 / LOD2 / master files as not packed, a relative workshop name and no host path');

// ---- B. Form selection, engine-driven scaling, diagnostics -------------------------------------------------------------
const SIDE = 60;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const oakItem = (treeId, x, z, extra = {}) => ({ treeId, u: x, v: SIDE - z, xM: x, zM: z, elevationM: 0, dbhCm: 48, heightM: 19, crownBaseM: 6, radiusM: 4,
  status: 'Living', isCrop: false, speciesId: OAK, standsAsSnag: false, decayStageIndex: -1, ...extra });
// Edge oaks (nearest boundary 1.5-4 m, crown radius 4 m: band 4 m) and interior oaks (>= 12 m from every boundary).
const edgeSpots = [[2, 30], [58, 30], [30, 2], [30, 58], [4, 15], [56, 45], [3, 3], [57, 57]];
const innerSpots = [[20, 20], [30, 30], [40, 40], [20, 40], [40, 20], [30, 15], [15, 30], [45, 30]];
const standItems = [
  ...edgeSpots.map(([x, z], k) => oakItem(`OAK-E-${k}`, x, z)),
  ...innerSpots.map(([x, z], k) => oakItem(`OAK-I-${k}`, x, z, { radiusM: 3 + (k % 3), heightM: 16 + k, crownBaseM: 5 + (k % 4) })),
  // the rule boundary: crown radius 2 m -> band = max(3 m, 2 m) = 3 m
  oakItem('OAK-B-IN', 3.0, 30, { radiusM: 2 }), oakItem('OAK-B-OUT', 3.05, 40, { radiusM: 2 }),
];
const standArea = { areaId: 'MA-OAK', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: standItems };
const standFrame = { areaId: 'MA-OAK', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [standArea] };
const prims = G.createSharedPrimitives();
const built = G.buildStandScene(standFrame, prims);
const layer = built.assetLayer;
const recOf = (id) => layer.records.find((r) => r.treeId === id);
ok(edgeSpots.every((_, k) => recOf(`OAK-E-${k}`).variant === 'open' && recOf(`OAK-E-${k}`).growthForm === 'open') &&
  innerSpots.every((_, k) => ART.includes(recOf(`OAK-I-${k}`).variant) && recOf(`OAK-I-${k}`).growthForm === 'interior') &&
  recOf('OAK-B-IN').growthForm === 'open' && recOf('OAK-B-OUT').growthForm === 'interior' && G.OAK_OPEN_EDGE_MIN_M === 3,
  'oaks whose crown reaches their rack boundary (distance <= max(3 m, crown radius)) draw the open-grown form, the others the interior form; exactly at the 3 m band open, 5 cm beyond interior');
let maxErr = 0;
for (const item of standItems) {
  const rec = recOf(item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF[rec.growthForm], item, dims));
}
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
ok(maxErr < 1e-5 && standItems.every((it) => Math.abs(recOf(it.treeId).dims.yaw - displayYaw(it.treeId)) < 1e-12 && recOf(it.treeId).edgeFacing === null),
  `engine heightM / dbhCm / crownBaseM / radiusM drive the separate Trunk and Crown transforms of both forms through their own Pass 3 reference (max transform error ${maxErr.toExponential(2)}); both forms keep the display yaw`);
const st = layer.stats();
const lod0Batches = (form) => layer.meshes.filter((m) => m.userData.speciesId === OAK && m.userData.lod === 0 && m.visible && m.userData.growthForm === form).length;
ok(built.oak.draws === 'pass3' && built.oak.forms.open === 9 && built.oak.forms.interior === 9 && built.oak.withoutPolygon === 0 && built.oak.openSample.length > 0 &&
  built.oak.openSample.every((s) => s.edgeDistanceM <= s.bandM + 1e-9) && built.sitka.forms.interior === 0 &&
  st.oak.trees === 18 && st.oak.byForm.open === 9 && st.oak.byForm.interior === 9 &&
  lod0Batches('interior') === 3 && lod0Batches('open') === 3 && layer.meshes.every((m) => m.userData.lod === 0),
  `diagnostics: build oak forms ${JSON.stringify(built.oak.forms)} (draws=pass3, Sitka counters untouched), layer byForm ${JSON.stringify(st.oak.byForm)}; the three art variants share ONE interior bucket group (3 LOD0 batches: trunk bark, limbs, leaves), the open form one more (3)`);
// REV-F02: both oak open-form diagnostics lines read the open-grown variant from the tree manifest, not from a geometry.js constant.
const dRev = prims.assets.diagnostics();
ok(built.oak.openRule.variant === manifest.variantForForm(OAK, 'open') && dRev.trees.oak.openVariant === manifest.variantForForm(OAK, 'open') &&
  built.oak.openRule.variant === 'open' && !/variant: OAK_OPEN_VARIANT|openVariant: OAK_OPEN_VARIANT/.test(geometryCode) &&
  (geometryCode.match(/variantForForm\(OAK_SPECIES_ID, 'open'\)/g) || []).length === 2,
  'REV-F02: the build openRule.variant and the asset diagnostics openVariant both come from the tree manifest (variantForForm(sessile-oak, open)); no diagnostics line reads OAK_OPEN_VARIANT any more');

// ---- B2. Adjoining racks: a boundary shared with another shown rack is inside continuous woodland (interior form) ------------
// West x 0-20 / Middle x 20-40 (z 0-100, longer) / East x 40-60 (z 0-80): the middle rack's x = 20 and x = 40 sides are shared for
// z 0-80 and exposed for z 80-100; its south (z = 0) and north (z = 100) sides are exposed.
{
  const rect = (x0, x1, z1) => [{ xm: x0, zm: 0 }, { xm: x1, zm: 0 }, { xm: x1, zm: z1 }, { xm: x0, zm: z1 }];
  const polys = { W: rect(0, 20, 80), M: rect(20, 40, 100), E: rect(40, 60, 80) };
  const spots = {
    W: [['ADJ-W-OUT', 1, 40, 'open']],
    M: [['ADJ-M-SEAM-E', 39, 40, 'interior'], ['ADJ-M-SEAM-W', 21, 40, 'interior'], ['ADJ-M-CENTRE', 30, 40, 'interior'],
      ['ADJ-M-SOUTH', 30, 1, 'open'], ['ADJ-M-NORTH-SIDE', 39, 90, 'open'], ['ADJ-M-NEAR-END', 39, 70, 'interior']],
    E: [['ADJ-E-OUT', 59, 40, 'open'], ['ADJ-E-SEAM', 41, 40, 'interior']],
  };
  const adjAreas = Object.entries(polys).map(([k, polygon]) => ({ areaId: 'MA-ADJ-' + k, extent: { minXM: 0, minZM: 0, sideM: 100 }, polygon,
    groundElevations: [], planted: [], deadwoodLogs: [],
    items: spots[k].map(([id, x, z]) => oakItem(id, x, z, { radiusM: 4.7, heightM: 20, dbhCm: 43, crownBaseM: 7, v: 100 - z })) }));
  const adjBuilt = G.buildStandScene({ areaId: 'MA-ADJ-M', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: adjAreas }, prims);
  const all = Object.values(spots).flat();
  const got = Object.fromEntries(all.map(([id]) => [id, adjBuilt.assetLayer.records.find((r) => r.treeId === id).growthForm]));
  const exposedM = G.rackExposedEdges(polys.M, [polys.W, polys.E]);
  const exposedLen = exposedM.reduce((a, e) => a + Math.hypot(e.bx - e.ax, e.bz - e.az), 0);
  ok(all.every(([id, , , want]) => got[id] === want) && Math.abs(exposedLen - 80) < 1e-6 && G.rackExposedEdges(polys.M, []).length === 4 &&
    adjBuilt.oak.forms.open === 4 && adjBuilt.oak.forms.interior === 5 && adjBuilt.oak.withoutPolygon === 0,
    `adjoining racks: oaks 1 m from a boundary shared with another shown rack keep the interior form; outer-perimeter oaks and the middle rack's exposed side beyond its neighbours draw open (${JSON.stringify(got)}); middle rack exposed boundary ${exposedLen} m of 240 m`);
  const enclosed = G.oakGrowthFormAt(polys.M, 30, 50, 4, []);
  const noPoly = G.oakGrowthFormAt(null, 30, 50, 4);
  ok(enclosed.form === 'interior' && enclosed.distanceM === null && enclosed.bandM === 4 && noPoly.form === 'interior' && noPoly.bandM === null &&
    G.oakGrowthFormAt(polys.M, 21, 40, 4).form === 'open',
    'a rack with no exposed boundary draws interior oaks (not counted as missing a polygon); without a polygon interior; without a neighbour list every edge counts as exposed');
  adjBuilt.dispose();
}

// ---- C. No LOD switching for a large open-grown oak panned past the viewport edge ---------------------------------------------
const viewOf = (cx, cz, halfM) => {
  const cam = new OrthographicCamera(-halfM, halfM, halfM, -halfM, 0.1, 500);
  cam.position.set(cx, 200, -cz);
  cam.up.set(0, 0, -1);
  cam.lookAt(cx, 0, -cz);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return { viewProjection: new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), pxPerM: 1000 / (2 * halfM), viewportWidthPx: 1000, viewportHeightPx: 1000 };
};
{
  const R = 8;
  const half = 14;
  const rows = [70, 85, 100];
  const panArea = { areaId: 'MA-OPAN', extent: { minXM: 60, minZM: 60, sideM: 200 },
    polygon: [{ xm: 60, zm: 60 }, { xm: 260, zm: 60 }, { xm: 260, zm: 260 }, { xm: 60, zm: 260 }], groundElevations: [], planted: [], deadwoodLogs: [],
    items: rows.map((z, k) => oakItem(`OAK-PAN-${k}`, 62, z, { radiusM: R, heightM: 18, crownBaseM: 3.4, dbhCm: 80 })) };
  const panBuilt = G.buildStandScene({ areaId: 'MA-OPAN', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [panArea] }, prims);
  const al = panBuilt.assetLayer;
  const before = al.meshes.map((m) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(','));
  const updates = al.stats().updates;
  const rec0 = al.records[0];
  for (const view of [viewOf(rec0.cx - (R + 1) - 0.1 - half, rows[0], half), viewOf(rec0.cx, rows[0], half), viewOf(rec0.cx - 300, rows[0], half)]) {
    panBuilt.updateLod(view);
    assert.ok(rows.every((_, k) => { const t = al.tierOf(`OAK-PAN-${k}`); return t.lod === 0 && t.impostor === false && t.growthForm === 'open' && t.source === PINS.open[0]; }));
  }
  ok(!('updateLod' in al) && al.stats().updates === updates && al.meshes.every((m, i) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',') === before[i]),
    'large open-grown oaks partly past the edge, in view or far off screen all keep their LOD0 model: no LOD switch, instances never rewritten');
  panBuilt.dispose();
}
{
  // High engine crown base: the LOD0 trunk batch draws the engine trunk transform (no stub of any kind).
  const stubArea = { ...standArea, areaId: 'MA-OSTUB', items: [oakItem('OAK-STUB-I', 30, 30, { heightM: 18, crownBaseM: 13, radiusM: 3, dbhCm: 40 })] };
  const stubBuilt = G.buildStandScene({ ...standFrame, areaId: 'MA-OSTUB', visibleAreas: [stubArea] }, prims);
  const rec = stubBuilt.assetLayer.records[0];
  const trunk = stubBuilt.assetLayer.meshes.find((m) => m.userData.speciesId === OAK && m.userData.node === 'Trunk');
  ok(rec.growthForm === 'interior' && !('impostorTrunkMatrix' in rec) && !('impostorStubsLengthened' in stubBuilt.oak) &&
    Array.from(trunk.instanceMatrix.array.slice(0, 16)).every((x, k) => Math.abs(x - rec.trunkMatrix[k]) < 1e-6),
    'with a high engine crown base the oak draws its LOD0 trunk on the engine trunk transform');
  stubBuilt.dispose();
}

// ---- E. Picking and diagnostics report the drawn oak tier (LOD0, the only tier) ------------------------------------------
const pickItem = standItems.find((it) => it.treeId === 'OAK-E-0');
const ray = new Raycaster(new Vector3(pickItem.xM, 60, -pickItem.zM), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
const tierA = pick ? layer.tierOf(pick.treeId) : null;
ok(pick && pick.treeId === 'OAK-E-0' && tierA.speciesId === OAK && tierA.growthForm === 'open' && tierA.lod === 0 && tierA.impostor === false &&
  tierA.source === PINS.open[0] && tierA.sourceSha256 === PINS.open[3],
  `picking an edge oak (pick proxy) reports its drawn tier (open-grown LOD0 GLB): ${JSON.stringify(tierA)}`);
const tier0 = layer.tierOf('OAK-I-1');
ok(tier0.lod === 0 && tier0.growthForm === 'interior' && tier0.impostor === false && tier0.source === PINS.interior[0] &&
  !layer.meshes.some((m) => m.userData.impostor && m.userData.speciesId === OAK) && !('impostorTrees' in layer.stats().oak),
  'an interior oak reports the interior LOD0 GLB; no oak impostor batch exists');
const d = prims.assets.diagnostics();
ok(d.trees.oak.draws === 'pass3' && d.trees.oak.pass === 3 && d.trees.oak.revision === null && d.trees.oak.openVariant === 'open' &&
  Object.entries(d.trees.oak.forms).every(([form, f]) => f.model.lod === 0 && f.model.source === PINS[form][0] && f.model.sourceSha256 === PINS[form][3] &&
    f.model.impostor === false && sameRef(f.reference, REF[form])) &&
  JSON.stringify(d.trees.oak.textures.map((t) => t.key).sort()) === JSON.stringify(Object.keys(TEXTURES).sort()) && d.livingDrawSource[OAK] === 'trees' &&
  !d.trees.materials.some((m) => /sessile-oak-impostor/.test(m.name)) && ART.every((v) => d.trianglesPerTree[OAK][v] === 10600),
  'asset diagnostics report the oak Pass 3 tier per form (LOD0 pins, exact references), its four textures and no impostor material (draws=pass3)');
prims.setCrownOpacity(true);
const oakLeaves = prims.assets.foliageMaterials.filter((m) => m.name === 'asset-sessile-oak-foliage');
const reduced = oakLeaves.length === 1 && oakLeaves.every((m) => m.transparent && m.opacity < 1 && !m.depthWrite);
prims.setCrownOpacity(false);
ok(reduced && oakLeaves.every((m) => !m.transparent && m.opacity === 1 && m.alphaTest === 0.45 && m.depthWrite),
  'the Crown Transparency toggle reaches the oak leaf cut-out (the only oak crown material) and restores the 0.45 cut-out exactly');
built.dispose();

// ---- D. Cold-mount deadwood guard: oak deadwood never waits for (or flashes before) the Pass 3 crown textures -----------------
const PROCEDURAL_DEADWOOD = new Set(['stump-body', 'stump-cap', 'snag', 'fallen-log', 'deadwood-branch']);
const dwArea = {
  areaId: 'MA-ODW', extent: { minXM: 0, minZM: 0, sideM: 40 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }], groundElevations: [], planted: [],
  items: [oakItem('OAK-DW-L1', 20, 20), oakItem('OAK-DW-F1', 12, 25, { status: 'Felled' }),
    oakItem('OAK-DW-D1', 25, 12, { status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1 })],
  deadwoodLogs: [{ deadwoodId: 'OAK-DW-W1', u: 28, v: 15, xM: 28, zM: 25, dbhCm: 40, heightM: 18, lengthM: 16, speciesId: OAK, decayStageIndex: 1, windBearing: 60 }],
};
const dwFrame = { areaId: 'MA-ODW', sceneRevision: 1, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [dwArea] };
const drawnProcedural = (b) => b.meshes.filter((m) => PROCEDURAL_DEADWOOD.has(m.name) && m.visible !== false && m.userData.role !== 'pick-proxy' && m.count > 0).map((m) => m.name);
const oakV2Deadwood = (b) => b.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):sessile-oak:/.test(m.name));
{
  // (1) everything held: oak deadwood is hidden (no procedural stand-in) until its own V2 textures decode.
  const G1 = await import(geometryUrl + '?case=oak3-cold');
  const shared = G1.createSharedPrimitives();
  globalThis.document = {};
  const mocks = installMockImages(() => 'hold');
  let assets;
  try { assets = G1.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  const cold = G1.buildStandScene(dwFrame, { ...shared, assets });
  ok(assets.deadwoodTextureStates[OAK] === 'pending' && JSON.stringify([...assets.deadwoodTextureKeys[OAK]].sort()) === JSON.stringify(['cut-end', 'sessile-oak-bark', 'sessile-oak-bark-normal']) &&
    drawnProcedural(cold).length === 0 && oakV2Deadwood(cold).length === 0 && cold.counts.assetStumps === 0,
    `cold mount: the oak deadwood waits on exactly its own V2 textures (${assets.deadwoodTextureKeys[OAK].join(', ')}) and draws no procedural stand-in meanwhile`);
  cold.dispose();
  // (2) CORE decodes, TREES (Pass 3 crown textures) still held: the oak stump / snag / log draw from the V2 asset pack.
  await mocks.release('core');
  await mocks.release('pine');
  await assets.whenCoreReady;
  const mid = G1.buildStandScene(dwFrame, { ...shared, assets });
  const dwBatches = oakV2Deadwood(mid);
  ok(assets.treesState === 'pending' && mocks.parked.trees.length === 10 && assets.deadwoodTextureStates[OAK] === 'ready' &&
    mid.counts.assetStumps === 1 && mid.counts.assetSnags === 1 && mid.counts.assetLogs === 1 && drawnProcedural(mid).length === 0 && dwBatches.length >= 3 &&
    dwBatches.every((m) => [].concat(m.material).every((mat) => (!mat.map || !mat.map.name.startsWith('asset:trees:')) && (!mat.normalMap || !mat.normalMap.name.startsWith('asset:trees:')))) &&
    mid.species.find((s) => s.speciesId === OAK).renderPath === 'hidden' && mid.oak.draws === 'hidden',
    `TREES pending (10 images held), oak V2 deadwood textures decoded: the oak stump, snag and log draw from the V2 asset pack (${dwBatches.length} batches, never a Pass 3 TREES texture); living oak hidden (no flash)`);
  mid.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const ready = G1.buildStandScene(dwFrame, { ...shared, assets });
  ok(ready.oak.draws === 'pass3' && ready.species.find((s) => s.speciesId === OAK).renderPath === 'asset' && ready.counts.assetStumps === 1 && ready.counts.assetLogs === 1,
    'once the TREES images decode, living oak draws Pass 3 and the deadwood is unchanged');
  const forms = [...ART, 'open'].map((v) => assets.modelFor(OAK, v));
  const matOf = (m, pred) => m.primitives.find(pred).material;
  const bark = matOf(forms[0], (p) => p.node === 'Trunk');
  const limb = matOf(forms[0], (p) => p.node === 'Crown' && p.role === 'bark');
  const leaf = matOf(forms[0], (p) => p.role === 'foliage');
  const oakTextures = new Set([bark.map, bark.normalMap, limb.map, limb.normalMap, leaf.map, leaf.normalMap]);
  ok(forms.every((m) => matOf(m, (p) => p.node === 'Trunk') === bark && matOf(m, (p) => p.node === 'Crown' && p.role === 'bark') === limb &&
    matOf(m, (p) => p.role === 'foliage') === leaf) &&
    bark.map.name === 'asset:trees:sessile-oak-bark' && bark.normalMap.name === 'asset:trees:sessile-oak-bark-normal' && limb.map === bark.map && limb.normalMap === bark.normalMap &&
    leaf.map.name === 'asset:trees:sessile-oak-foliage' && leaf.normalMap.name === 'asset:trees:sessile-oak-foliage-normal' && leaf.normalScale.x === 1 &&
    oakTextures.size === 4 && [...oakTextures].every((t) => t.image),
    'both oak forms and every art variant share ONE trunk bark, ONE limb and ONE leaf material, sampling exactly the four shared oak textures (bark, bark normal, leaf atlas + its normal map): zero per-tree or per-form texture copies');
  ready.dispose();
  await mocks.release('packs');
  await mocks.release('paths');
  assets.dispose();
  shared.dispose();
}

// ---- E2. Mounted adapter: oak diagnostics follow the cold mount (hidden -> Pass 3) and report the drawn tier -------------------
{
  const noop = () => {};
  const rect = { left: 0, top: 0, width: 800, height: 600 };
  const evt = { addEventListener: noop, removeEventListener: noop };
  const element = () => ({
    ...evt, style: {}, classList: { toggle: noop, remove: noop, add: noop }, setAttribute: noop, replaceChildren: noop,
    appendChild: noop, remove: noop, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => rect,
    getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => o[k] ?? noop }),
    getRootNode: () => globalThis.document, ownerDocument: globalThis.document,
  });
  class FakeRenderer {
    constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
    setSize() {} setClearColor() {} setPixelRatio() {} dispose() {} forceContextLoss() {}
    render(scene) { scene.updateMatrixWorld(true); }
  }
  globalThis.__Oak3FakeRenderer = FakeRenderer;
  registerHooks({
    load(url, context, next) {
      if (url.split('?')[0].endsWith('/view25d/geometry.js') && new URL(url).search) {
        const src = readFileSync(fileURLToPath(url), 'utf8');
        return { format: 'module', shortCircuit: true, source: src.replace("from './paths-road.js';", 'from ' + JSON.stringify('./paths-road.js' + new URL(url).search) + ';') };
      }
      if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
      const src = readFileSync(fileURLToPath(url), 'utf8');
      return {
        format: 'module', shortCircuit: true,
        source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__Oak3FakeRenderer(')
          .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
      };
    },
  });
  globalThis.window = { ...evt, devicePixelRatio: 1 };
  globalThis.document = { ...evt, createElement: element, getElementById: () => null };
  globalThis.getComputedStyle = (x) => x.style;
  const mocks = installMockImages(() => 'hold');
  const A = await import(adapterUrl + '?case=oak3-adapter');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: dwFrame });
  const q0 = A.getActiveView25dDiagnostics();
  await mocks.release('core');
  await mocks.release('pine');
  const q1 = A.getActiveView25dDiagnostics();
  const oakDw = q1.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):sessile-oak:/.test(m.name));
  ok(q0.oak && q0.oak.draws === 'hidden' && q1.oak.draws === 'hidden' && q1.assets.trees.state === 'pending' && oakDw.length >= 3 &&
    q1.counts.assetStumps === 1 && q1.counts.assetSnags === 1 && q1.counts.assetLogs === 1,
    `mounted adapter: diagnostics.oak reports the living oak hidden while TREES is pending; its stump / snag / log already drawn from V2 (${oakDw.length} batches)`);
  await mocks.release('trees');
  const q2 = A.getActiveView25dDiagnostics();
  const tier = q2.assetTierOf('OAK-DW-L1');
  ok(q2.oak.draws === 'pass3' && q2.oak.forms.interior === 1 && q2.oak.forms.open === 0 && q2.oak.openRule.variant === 'open' && q2.assets.trees.oak.draws === 'pass3' &&
    tier && tier.speciesId === OAK && tier.growthForm === 'interior' && tier.lod === 0 && tier.source === PINS.interior[0],
    `mounted adapter: once TREES settles diagnostics.oak reports Pass 3 (forms ${JSON.stringify(q2.oak.forms)}) and the drawn tier ${JSON.stringify(tier)}`);
  a.destroy();
  await mocks.release('packs');
  await mocks.release('paths');
  delete globalThis.Image;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.getComputedStyle;
}

// ---- F. A TREES texture failure falls back to the V2 living oak ------------------------------------------------------------
{
  const G2 = await import(geometryUrl + '?case=oak3-trees-fail');
  const shared = G2.createSharedPrimitives();
  globalThis.document = {};
  installMockImages((group) => (group === 'trees' ? 'fail' : group === 'packs' ? 'hold' : 'load'));
  let assets;
  try { assets = G2.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  await Promise.all([assets.whenCoreReady, assets.whenTreesReady]);
  const failBuilt = G2.buildStandScene(standFrame, { ...shared, assets });
  const oakTiers = failBuilt.assetLayer.stats().tiers.filter((t) => t.speciesId === OAK);
  const diag = assets.diagnostics();
  ok(assets.treesState === 'failed' && diag.trees.oak.draws === 'v2-fallback' && failBuilt.oak.draws === 'v2-fallback' &&
    failBuilt.oak.forms.open === 0 && failBuilt.oak.forms.interior === 0 && assets.modelFor(OAK, 'open') === null &&
    oakTiers.length > 0 && oakTiers.every((t) => t.growthForm === null && !t.impostor && !String(t.source).startsWith('exports/')) &&
    failBuilt.assetLayer.records.filter((r) => r.speciesId === OAK).every((r) => ART.includes(r.variant)) &&
    failBuilt.species.find((s) => s.speciesId === OAK).assetSource === 'v2',
    `a TREES texture failure falls back to the V2 living oak (no growth forms, sources ${[...new Set(oakTiers.map((t) => t.source))].join(', ')})`);
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

prims.dispose();
console.log(`OAK-PASS3 PASS: ${passed} assertions`);
