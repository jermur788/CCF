#!/usr/bin/env node
// U28 — sessile oak Pass 4 in the Angled 2.5D stand view (task view25d-sitka-p6-oak-p4-20261214; supersedes Pass 3).
// Fast deterministic Node checks (mock Image, fake WebGL renderer; no browser, no GPU):
//   A. SINGLE TIER: the two locked Pass 4 master GLBs (woodland 18,000 tris, open 21,999 tris; exports/candidates/*-12k.glb
//      ignored) decode at tier 0 with exact manifest pins, byte sizes, per-node triangles and reference dims (20/0.40/8.0/3.2
//      and 16/0.68/3.0/6.0 m); the 4 shared Lambert maps (1k bark albedo/normal, 2k leaf albedo/normal) are deduplicated and
//      embedded ONCE across both forms and all instances; oak_bark_mr_1k and oak_leaf_mr_1k are verified only; Beech Pass 5 pinned;
//   A2. CRITICAL COLOR_0 PRESERVATION: oak Pass 4 uses a bright leaf atlas darkened via per-vertex COLOR_0 into calibrated overcast
//       Irish green — verify COLOR_0 is non-stripped, non-uniform and darkened on both woodland and open crowns and crown wood, and
//       that vertexColors: true is active on both stand and hedgerow Three.js oak crown materials;
//   B. FORM SELECTION & OPTION (a) OPEN-GROWN SCALING FIX: adjoining-racks exposed-boundary rule preserved (interior / shared
//      boundaries stay woodland; exposed outer boundaries draw open-grown; hedgerow oaks keep woodland inside surround clearance);
//      Option (a) prevents extreme vertical-to-horizontal crown stretch on open-grown oak instances across realistic 25-year and
//      mature oak dimensions while keeping trunk anchored to engine H/D and crown to B..H, leaving woodland oak, Sitka spruce and
//      European beech scaling completely intact;
//   C. no LOD switching at any pan/zoom;
//   D. cold-mount deadwood guard: oak stumps / snags / logs draw from their own V2 bark / cut-end textures while TREES textures
//      are pending; shared bark / branch / foliage materials sample the 4 deduplicated oak maps;
//   E. picking and diagnostics report pass4, tier 0, source GLB, openCrownMaxStretch; Crown Transparency scales 0.50 cutoff and
//      restores 0.50 exactly;
//   F. TREES texture failure falls back cleanly to V2 living oak.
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

// Sessile oak Pass 4 locked master exports (exports/asset-manifest.json & exports/SHA256SUMS.txt).
const PINS = {
  interior: ['exports/sessile-oak-woodland-pass4.glb', [1206, 16794], 6834176, '092cd7c69c6946dccb1e80dee7f0ac875a88632f31828c46c5962fd7b73d7e72'],
  open: ['exports/sessile-oak-open-pass4.glb', [882, 21117], 7158204, '2da6c72a1b917932b6be45fa679ed62839b84024d1f3df3d1a6679d038f24768'],
};
const REF = {
  interior: { heightM: 20.0, dbhM: 0.4, crownBaseM: 8.0, crownRadiusM: 3.2 },
  open: { heightM: 16.0, dbhM: 0.68, crownBaseM: 3.0, crownRadiusM: 6.0 },
};
const TEXTURES = {
  'sessile-oak-bark': ['glb-image:oak_bark_basecolor_1k', 371335, '35e4a3cd8abed2b3060dc33fdc678366fab84e15ae11980cd336b37878169fee', 'color', '1024x1024'],
  'sessile-oak-bark-normal': ['glb-image:oak_bark_normal_1k', 700552, '2ba45a8c31ccf1c372060506d74910bad729f1b9fbc0e7fe4a570af8728e6997', 'normal', '1024x1024'],
  'sessile-oak-foliage': ['glb-image:oak_leaf_basecolor_2k', 3947638, 'b9ddd1b006b12bcd0a167fccba30a5a763616397eda2794f2396f5eb6f4d1c35', 'cutout', '2048x2048'],
  'sessile-oak-foliage-normal': ['glb-image:oak_leaf_normal_2k', 440864, 'abdc94a647565a7397f54615ba63b0845208e0fe4c5ba276ff890a05088053b5', 'normal', '2048x2048'],
};
const NOT_EMBEDDED = ['oak_bark_mr_1k', 'oak_leaf_mr_1k'];
// European beech Pass 5 digests (view25d-beech-pass5-20261214).
const BEECH_BASE = {
  'beech:dominant:0': '49ec906f0c3ea953c4f85dda9931779ee9a404871a7e0ff01ddc48f1f0d46109',
  'beech:mature:0': 'cb84ddfbf35d0f5ce43588c2a139e663d92ab8fc3b13e77a3a002ed498aee094',
  'beech:open:0': '2ba0b2456f5ca8c2bd6cad4cdd9a97b45ec627109a712b3010e68c5178ac7064',
  'beech:suppressed:0': '793f729d6c091491e81f223b80383592561aec5a0a6c0819ac26237b0c1b0bf6',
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

const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const TREES_LENS = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map(uriLen));
const PINE_LENS = new Set(prov('pine-provenance.json').embeddedTextures.map(uriLen));
const PACK_LENS = new Set(['deadwood-provenance.json', 'regen-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => t.base64Bytes)));
const PATHS_LENS = new Set(prov('paths-road-provenance.json').embeddedTextures.map(uriLen));
assert.equal(TREES_LENS.size, 12, 'the 12 embedded TREES textures have distinct data: URI lengths');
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
const oak4 = treesProv.sessileOakPass4;
const treesBlock = geometryText.slice(geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD'), geometryText.indexOf('// ==== END GENERATED TREES PAYLOAD'));

// ---- A. Payload: two master GLBs, pins, budgets, exact references, deduplicated textures; 12k ignored; Beech untouched ----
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
  assert.ok(m.triangles >= 12000 && m.triangles <= 24000, form + ' inside 12k-24k master budget');
  assert.equal(stat.bytes, bytes, form + ' bytes');
  assert.equal(oak4.forms[form].file.bytes, bytes, form + ' provenance bytes');
  assert.deepEqual({ ...m.reference }, REF[form], form + ' reference');
  assert.deepEqual(oak4.forms[form].reference, REF[form], form + ' provenance reference');
  assert.deepEqual(meta.oak.forms[form].reference, REF[form], form + ' packed meta reference');
  assert.equal(m.growthForm, form, form + ' growth form');
  assert.equal(m.impostor, false, form + ' not impostor');
  assert.equal(m.primitives.length, 3, form + ' three batches (trunk bark, crown boughs, foliage)');
  for (const lod of [1, 2]) assert.equal(trees.models[keyOf(form).replace(/:0$/, ':' + lod)], undefined, form + ' lod' + lod + ' not shipped');
  formChecks += 1;
}
const oakPinned = Object.keys(treesProv.source.glbSha256).filter((f) => f.includes('sessile-oak'));
ok(formChecks === 2 && JSON.stringify(oakPinned.sort()) === JSON.stringify([PINS.interior[0], PINS.open[0]].sort()) &&
  !oakPinned.some((f) => /candidates|12k|lod[12]\.glb$/.test(f)) && !('sessileOakPass3' in treesProv) &&
  JSON.stringify(meta.treeLods) === '[0]' && oak4.notPacked.length === 2,
  'the two Oak Pass 4 master GLBs decode at tier 0 (woodland 18,000 tris / 6,834,176 B; open 21,999 tris / 7,158,204 B); exports/candidates/*-12k.glb ignored');

ok(ART.every((v) => trees.models[`${OAK}:${v}:0`].source === PINS.interior[0] && trees.models[`${OAK}:${v}:0`].growthForm === 'interior' &&
  JSON.stringify(trees.models[`${OAK}:${v}:0`].reference) === JSON.stringify(trees.models[keyOf('interior')].reference)) &&
  meta.oak.pass === 4 && !('revision' in meta.oak) && JSON.stringify(meta.oak.formOfVariant) === '{"dominant":"interior","mature":"interior","open":"open","suppressed":"interior"}',
  'the three art variants alias woodland Pass 4 and sessile-oak:open:0 carries open-grown Pass 4 (oak block pass 4)');

const manifest = G.treeManifest();
const sameRef = (a, b) => Boolean(a && b) && ['heightM', 'dbhM', 'crownBaseM', 'crownRadiusM'].every((k) => a[k] === b[k]) && Object.keys(a).length === 4;
const env = (form) => treesProv.embeddedModels.find((s) => s.key === keyOf(form)).measuredEnvelopeM;
ok(['interior', 'open'].every((form) => {
  const r = REF[form], e = env(form);
  return sameRef(manifest.referenceFor(OAK, form === 'open' ? 'open' : 'dominant'), r) &&
    Math.abs(e.crownYMin - r.crownBaseM) <= 0.002 && Math.abs(e.crownYMax - r.heightM) <= 0.002 &&
    Math.abs(e.crownGeometryMaxRadius - r.crownRadiusM) <= 0.002 && Math.abs(e.trunkYMin + 0.05) <= 0.002;
}) && oak4.trunkBurialM === 0.05 && meta.oak.trunkBurialM === 0.05,
  `the tree manifest registers exact Pass 4 references (woodland 20/0.4/8/3.2, open 16/0.68/3/6 m) matching the packed geometry envelope`);

const mats = meta.materials;
ok(!Object.keys(mats).some((k) => /impostor/.test(k)) && !('impostorLod' in meta.oak) &&
  mats['sessile-oak-branch'].texture === 'sessile-oak-bark' && mats['sessile-oak-bark'].normalScale === 1 && mats['sessile-oak-branch'].normalScale === 1 &&
  mats['sessile-oak-bark'].alpha === 'OPAQUE' && mats['sessile-oak-foliage'].alpha === 'MASK' && mats['sessile-oak-foliage'].alphaCutoff === 0.5 &&
  mats['sessile-oak-foliage'].doubleSided === true && mats['sessile-oak-foliage'].normalScale === 1 &&
  JSON.stringify(Object.keys(mats).filter((k) => k.startsWith(OAK + '-')).sort()) === '["sessile-oak-bark","sessile-oak-branch","sessile-oak-foliage"]',
  'three oak runtime materials: trunk bark and crown boughs on shared 1k bark maps (normal 1.0), foliage MASK 0.50 double-sided with 2k leaf normal (1.0)');

const oakTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(OAK + '-'));
ok(oakTex.length === 4 && oakTex.every((t) => {
  const [file, bytes, pin, role, size] = TEXTURES[t.key];
  return t.embedded && t.file === file && t.bytes === bytes && t.sha256 === pin && t.role === role && t.size === size &&
    t.byteIdenticalToGlbImageIn === 2 && treesProv.source.textureSha256[file] === pin && trees.textureMeta[t.key].uriBytes > 0 &&
    treesBlock.split(JSON.stringify(t.key) + ': { meta:').length - 1 === 1;
}) && Object.keys(oak4.glbImages).length === 6 && Object.values(oak4.glbImages).every((im) => im.inFiles.length === 2) &&
  JSON.stringify(oak4.notEmbeddedImages) === JSON.stringify(NOT_EMBEDDED) &&
  NOT_EMBEDDED.every((n) => !treesBlock.includes(oak4.glbImages[n].sha256)),
  'the four shared oak Lambert maps (5,460,389 B) are deduplicated and embedded ONCE across both forms; oak_bark_mr_1k and oak_leaf_mr_1k verified only and omitted');

ok(Object.entries(BEECH_BASE).every(([k, digest]) => modelDigest(trees.models[k]) === digest),
  'all 4 European beech Pass 5 models decode to their pinned digests');

// ---- A2. CRITICAL: Oak Pass 4 COLOR_0 vertex-colour preservation & Three.js vertexColors: true ----------------------------
const prims = G.createSharedPrimitives();
{
  const statsOf = (arr) => {
    let min = Infinity, max = -Infinity, sum = 0;
    for (let i = 0; i < arr.length; i += 1) { const v = arr[i]; if (v < min) min = v; if (v > max) max = v; sum += v; }
    return { min, max, mean: sum / arr.length };
  };
  for (const form of ['interior', 'open']) {
    const v = form === 'open' ? 'open' : 'mature';
    const rawModel = trees.models[keyOf(form)];
    const rtModel = prims.assets.modelFor(OAK, v);
    const rawLeaf = rawModel.primitives.find((p) => p.texture === 'sessile-oak-foliage');
    const rawBough = rawModel.primitives.find((p) => p.node === 'Crown' && p.material === 'sessile-oak-branch');
    const rtLeaf = rtModel.primitives.find((p) => p.role === 'foliage');
    const rtBough = rtModel.primitives.find((p) => p.node === 'Crown' && p.role === 'bark');
    const rtTrunk = rtModel.primitives.find((p) => p.node === 'Trunk');
    const leafStats = statsOf(rawLeaf.color);
    const boughStats = statsOf(rawBough.color);
    const geoColor = rtLeaf.geometry.getAttribute('color');
    assert.ok(geoColor && geoColor.count === rawLeaf.vertexCount && geoColor.itemSize === 3, form + ' Three.js geometry carries COLOR_0 attribute');
    // Bright leaf atlas is darkened down to calibrated overcast Irish green via COLOR_0 (mean ~0.07-0.09, min < 0.02, max > 0.6)
    assert.ok(leafStats.min < 0.02 && leafStats.max > 0.6 && leafStats.max - leafStats.min > 0.6 && leafStats.mean > 0.02 && leafStats.mean < 0.20,
      form + ' oak crown foliage COLOR_0 non-uniform and darkened: ' + JSON.stringify(leafStats));
    assert.ok(boughStats.mean < 0.15 && boughStats.max > boughStats.min + 0.05, form + ' oak crown bough COLOR_0 darkened');
    assert.equal(rtLeaf.material.vertexColors, true, form + ' Three.js oak crown foliage material has vertexColors: true');
    assert.equal(rtBough.material.vertexColors, true, form + ' Three.js oak crown bough material has vertexColors: true');
    assert.equal(rtTrunk.material.vertexColors, true, form + ' Three.js oak trunk material has vertexColors: true');
  }
  const hedgeOak = prims.hedgerow.modelFor('oak', 1);
  const hedgeLeaf = hedgeOak.primitives.find((p) => p.role === 'foliage');
  ok(hedgeOak.source === PINS.interior[0] && Boolean(hedgeLeaf.geometry.getAttribute('color')) && hedgeLeaf.material.vertexColors === true &&
    hedgeLeaf.material.alphaTest === 0.5,
    'CRITICAL COLOR_0: woodland & open oak crowns preserve non-stripped, non-uniform darkened vertex colours (mean < 0.20, spread > 0.60) with vertexColors: true active on both stand and hedgerow Three.js materials');
}

// ---- B. Form selection, adjoining-racks boundary rule, and Owner Ruling Option (a) open-grown crown scaling --------------
const SIDE = 60;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const oakItem = (treeId, x, z, extra = {}) => ({ treeId, u: x, v: SIDE - z, xM: x, zM: z, elevationM: 0, dbhCm: 48, heightM: 19, crownBaseM: 6, radiusM: 4,
  status: 'Living', isCrop: false, speciesId: OAK, standsAsSnag: false, decayStageIndex: -1, ...extra });
const edgeSpots = [[2, 30], [58, 30], [30, 2], [30, 58], [4, 15], [56, 45], [3, 3], [57, 57]];
const innerSpots = [[20, 20], [30, 30], [40, 40], [20, 40], [40, 20], [30, 15], [15, 30], [45, 30]];
const standItems = [
  ...edgeSpots.map(([x, z], k) => oakItem(`OAK-E-${k}`, x, z)),
  ...innerSpots.map(([x, z], k) => oakItem(`OAK-I-${k}`, x, z, { radiusM: 3 + (k % 3), heightM: 16 + k, crownBaseM: 5 + (k % 4) })),
  oakItem('OAK-B-IN', 3.0, 30, { radiusM: 2 }), oakItem('OAK-B-OUT', 3.05, 40, { radiusM: 2 }),
];
const standArea = { areaId: 'MA-OAK', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: standItems };
const standFrame = { areaId: 'MA-OAK', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [standArea] };
const built = G.buildStandScene(standFrame, prims);
const layer = built.assetLayer;
const recOf = (id) => layer.records.find((r) => r.treeId === id);
ok(edgeSpots.every((_, k) => recOf(`OAK-E-${k}`).variant === 'open' && recOf(`OAK-E-${k}`).growthForm === 'open') &&
  innerSpots.every((_, k) => ART.includes(recOf(`OAK-I-${k}`).variant) && recOf(`OAK-I-${k}`).growthForm === 'interior') &&
  recOf('OAK-B-IN').growthForm === 'open' && recOf('OAK-B-OUT').growthForm === 'interior' && G.OAK_OPEN_EDGE_MIN_M === 3,
  'oaks reaching an exposed rack boundary (<= max(3 m, crown radius)) draw open-grown, interior oaks draw woodland');

// Verify woodland oaks keep exact un-clamped engine transforms; open oaks keep exact trunk + crown B..H with capped stretch!
let maxWoodlandErr = 0;
let maxOpenAnchorErr = 0;
for (const item of standItems) {
  const rec = recOf(item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  if (rec.growthForm === 'interior') {
    maxWoodlandErr = Math.max(maxWoodlandErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF.interior, item, dims));
  } else {
    const tMat = new Matrix4().fromArray(rec.trunkMatrix);
    const cMat = new Matrix4().fromArray(rec.crownMatrix);
    const tScale = new Vector3().setFromMatrixScale(tMat);
    const cScale = new Vector3().setFromMatrixScale(cMat);
    const foot = new Vector3(item.xM, dims.groundY, -item.zM);
    const axis = new Vector3().setFromMatrixColumn(tMat, 1).normalize();
    const at = (m, y) => new Vector3(0, y, 0).applyMatrix4(m);
    const along = (y) => foot.clone().addScaledVector(axis, y);
    const err = Math.max(
      at(tMat, 0).distanceTo(foot),
      at(tMat, REF.open.heightM).distanceTo(along(dims.heightM)),
      Math.abs(tScale.x * REF.open.dbhM - dims.dbhM),
      at(cMat, REF.open.crownBaseM).distanceTo(along(dims.crownBaseM)),
      at(cMat, REF.open.heightM).distanceTo(along(dims.heightM)),
    );
    maxOpenAnchorErr = Math.max(maxOpenAnchorErr, err);
    const geomMeanR = Math.sqrt(cScale.x * cScale.z);
    const stretch = cScale.y / geomMeanR;
    assert.ok(stretch <= G.OPEN_OAK_MAX_CROWN_STRETCH + 1e-6, item.treeId + ' open-grown stretch capped <= ' + G.OPEN_OAK_MAX_CROWN_STRETCH);
  }
}
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
ok(maxWoodlandErr < 1e-5 && maxOpenAnchorErr < 1e-5 &&
  standItems.every((it) => Math.abs(recOf(it.treeId).dims.yaw - displayYaw(it.treeId)) < 1e-12 && recOf(it.treeId).edgeFacing === null),
  `woodland oaks keep exact un-clamped transforms (maxErr ${maxWoodlandErr.toExponential(2)}); open oaks keep exact trunk H/D and crown B..H anchors (maxErr ${maxOpenAnchorErr.toExponential(2)}) with stretch capped at ${G.OPEN_OAK_MAX_CROWN_STRETCH}`);

// ---- B1b. Dedicated Owner Ruling Option (a) scaling test across realistic 25-year & mature oak + non-open species --------
{
  const scenarios = [
    // Year-25 open oak CI 0 (emulated engine dims from PASS4-REPORT: raw stretch 2.51x -> harmonised <= 1.25x)
    { id: 'OA-Y25-CI0', heightM: 10.79, dbhCm: 15.2, crownBaseM: 4.10, radiusM: 1.23, expectHarmonised: true },
    // Year-25 open oak 3m grid (raw stretch 4.23x -> harmonised <= 1.25x)
    { id: 'OA-Y25-G3', heightM: 10.79, dbhCm: 10.9, crownBaseM: 4.10, radiusM: 0.73, expectHarmonised: true },
    // Young promoted open oak (raw stretch > 3x -> harmonised <= 1.25x)
    { id: 'OA-Y15', heightM: 6.0, dbhCm: 9.0, crownBaseM: 2.28, radiusM: 0.50, expectHarmonised: true },
    // Mature edge oak (raw stretch 1.50x -> harmonised <= 1.25x)
    { id: 'OA-MAT-NARROW', heightM: 19.0, dbhCm: 48.0, crownBaseM: 6.0, radiusM: 4.0, expectHarmonised: true },
    // Native mature open oak (raw stretch 1.00x -> untouched)
    { id: 'OA-MAT-NATIVE', heightM: 16.0, dbhCm: 68.0, crownBaseM: 3.0, radiusM: 6.0, expectHarmonised: false },
    // Wide mature open oak (raw stretch 0.84x -> untouched)
    { id: 'OA-MAT-WIDE', heightM: 18.0, dbhCm: 80.0, crownBaseM: 3.4, radiusM: 8.0, expectHarmonised: false },
  ];
  const optItems = [
    // Placed on exposed outer edge (x = 1.5) -> open-grown oak
    ...scenarios.map((s, k) => oakItem(s.id, 1.5, 8 + k * 8, { heightM: s.heightM, dbhCm: s.dbhCm, crownBaseM: s.crownBaseM, radiusM: s.radiusM })),
    // Control woodland oak (interior x = 30) with same Year-25 dims -> must NOT apply open-grown cap
    oakItem('OA-CTRL-WOODLAND', 30, 30, { heightM: 10.79, dbhCm: 15.2, crownBaseM: 4.10, radiusM: 1.23 }),
    // Control Sitka spruce and European beech on edge with narrow crown -> must NOT apply open-grown oak cap
    { ...oakItem('OA-CTRL-SITKA', 1.5, 56, { heightM: 17.53, dbhCm: 24.6, crownBaseM: 5.26, radiusM: 2.25 }), speciesId: 'sitka-spruce' },
    { ...oakItem('OA-CTRL-BEECH', 58.5, 30, { heightM: 11.68, dbhCm: 28.0, crownBaseM: 4.68, radiusM: 1.20 }), speciesId: 'beech' },
  ];
  const optArea = { areaId: 'MA-OPTA', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: optItems };
  const optBuilt = G.buildStandScene({ areaId: 'MA-OPTA', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [optArea] }, prims);
  const optRec = (id) => optBuilt.assetLayer.records.find((r) => r.treeId === id);
  const refAspect = (REF.open.heightM - REF.open.crownBaseM) / REF.open.crownRadiusM;
  for (const s of scenarios) {
    const rec = optRec(s.id);
    assert.equal(rec.growthForm, 'open', s.id + ' draws open form');
    const cScale = new Vector3().setFromMatrixScale(new Matrix4().fromArray(rec.crownMatrix));
    const tScale = new Vector3().setFromMatrixScale(new Matrix4().fromArray(rec.trunkMatrix));
    const meanSx = Math.sqrt(cScale.x * cScale.z);
    const stretch = cScale.y / meanSx;
    const rawSx = s.radiusM / REF.open.crownRadiusM;
    const expectedSy = (s.heightM - s.crownBaseM) / (REF.open.heightM - REF.open.crownBaseM);
    const expectedSx = Math.max(rawSx, expectedSy / G.OPEN_OAK_MAX_CROWN_STRETCH);
    const drawnAspect = (s.heightM - s.crownBaseM) / (meanSx * REF.open.crownRadiusM);
    assert.ok(Math.abs(tScale.y * REF.open.heightM - s.heightM) < 1e-5, s.id + ' trunk height exact');
    assert.ok(Math.abs(tScale.x * REF.open.dbhM - s.dbhCm / 100) < 1e-5, s.id + ' trunk DBH exact');
    assert.ok(Math.abs(cScale.y - expectedSy) < 1e-5, s.id + ' crown vertical scale exact');
    assert.ok(Math.abs(meanSx - expectedSx) < 1e-5, s.id + ' crown radial scale matches harmonised formula');
    assert.ok(stretch <= G.OPEN_OAK_MAX_CROWN_STRETCH + 1e-6, s.id + ' stretch <= cap');
    assert.ok(drawnAspect <= refAspect * G.OPEN_OAK_MAX_CROWN_STRETCH + 1e-5, s.id + ' crown reads as dome, never narrow column');
    if (s.expectHarmonised) assert.ok(meanSx > rawSx + 1e-3, s.id + ' harmonised radial scale widens narrow column');
    else assert.ok(Math.abs(meanSx - rawSx) < 1e-5, s.id + ' already-wide open oak untouched');
  }
  // Controls: woodland oak, Sitka spruce and open beech keep exact un-harmonised engine transforms
  const ctrlWood = optRec('OA-CTRL-WOODLAND');
  const ctrlSitka = optRec('OA-CTRL-SITKA');
  const ctrlBeech = optRec('OA-CTRL-BEECH');
  assertTreeTransform(ctrlWood.trunkMatrix, ctrlWood.crownMatrix, REF.interior, optItems.find((i) => i.treeId === 'OA-CTRL-WOODLAND'),
    { heightM: 10.79, dbhM: 0.152, crownRadiusM: 1.23, crownBaseM: 4.10, groundY: 0 });
  assertTreeTransform(ctrlSitka.trunkMatrix, ctrlSitka.crownMatrix, manifest.referenceFor('sitka-spruce', ctrlSitka.variant),
    optItems.find((i) => i.treeId === 'OA-CTRL-SITKA'), { heightM: 17.53, dbhM: 0.246, crownRadiusM: 2.25, crownBaseM: 5.26, groundY: 0 });
  assertTreeTransform(ctrlBeech.trunkMatrix, ctrlBeech.crownMatrix, manifest.referenceFor('beech', ctrlBeech.variant),
    optItems.find((i) => i.treeId === 'OA-CTRL-BEECH'), { heightM: 11.68, dbhM: 0.28, crownRadiusM: 1.20, crownBaseM: 4.68, groundY: 0 });
  ok(ctrlWood.growthForm === 'interior' && ctrlBeech.growthForm === 'open',
    `Option (a) open-grown oak scaling verified across 6 realistic 25-year & mature scenarios (max stretch ${G.OPEN_OAK_MAX_CROWN_STRETCH}x, no narrow columns); woodland oak, Sitka spruce and open beech remain exact & untouched`);
  optBuilt.dispose();
}

const st = layer.stats();
const lod0Batches = (form) => layer.meshes.filter((m) => m.userData.speciesId === OAK && m.userData.lod === 0 && m.visible && m.userData.growthForm === form).length;
ok(built.oak.draws === 'pass4' && built.oak.forms.open === 9 && built.oak.forms.interior === 9 && built.oak.withoutPolygon === 0 && built.oak.openSample.length > 0 &&
  built.oak.openRule.openCrownMaxStretch === G.OPEN_OAK_MAX_CROWN_STRETCH &&
  st.oak.trees === 18 && st.oak.byForm.open === 9 && st.oak.byForm.interior === 9 &&
  lod0Batches('interior') === 3 && lod0Batches('open') === 3 && layer.meshes.every((m) => m.userData.lod === 0),
  `diagnostics: build oak draws=pass4, forms ${JSON.stringify(built.oak.forms)}, openCrownMaxStretch=${built.oak.openRule.openCrownMaxStretch}, 3 batches per form`);

const dRev = prims.assets.diagnostics();
ok(built.oak.openRule.variant === manifest.variantForForm(OAK, 'open') && dRev.trees.oak.openVariant === manifest.variantForForm(OAK, 'open') &&
  built.oak.openRule.variant === 'open' && !/variant: OAK_OPEN_VARIANT|openVariant: OAK_OPEN_VARIANT/.test(geometryCode) &&
  (geometryCode.match(/variantForForm\(OAK_SPECIES_ID, 'open'\)/g) || []).length === 2,
  'open-form diagnostics read variantForForm(sessile-oak, open) from the tree manifest');

// ---- B2. Adjoining racks: shared boundaries keep woodland form; true exposed outer boundaries draw open-grown ------------
{
  const rect = (x0, x1, z1) => [{ xm: x0, zm: 0 }, { xm: x1, zm: 0 }, { xm: x1, zm: z1 }, { xm: x0, zm: z1 }];
  const polys = { W: rect(0, 20, 80), M: rect(20, 40, 100), E: rect(40, 60, 80) };
  const spots = {
    W: [['ADJ-W-OUT', 1, 40, 'open']],
    M: [['ADJ-M-SEAM-E', 39, 40, 'interior'], ['ADJ-M-SEAM-W', 21, 40, 'interior'], ['ADJ-M-CENTRE', 30, 40, 'interior'],
      ['ADJ-M-SOUTH', 30, 1, 'open'], ['ADJ-M-NORTH-SIDE', 39, 90, 'open'], ['ADJ-M-NEAR-END', 39, 70, 'interior']],
    E: [['ADJ-E-OUT', 59, 40, 'open'], ['ADJ-E-SEAM', 41, 40, 'interior']],
  };
  const adjAreas = Object.entries(polys).map(([k, p]) => ({ areaId: 'MA-ADJ-' + k, extent: { minXM: 0, minZM: 0, sideM: 100 }, polygon: p,
    groundElevations: [], planted: [], deadwoodLogs: [],
    items: spots[k].map(([id, x, z]) => oakItem(id, x, z, { radiusM: 3.2, heightM: 20, dbhCm: 40, crownBaseM: 8, v: 100 - z })) }));
  const adjBuilt = G.buildStandScene({ areaId: 'MA-ADJ-M', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: adjAreas }, prims);
  const all = Object.values(spots).flat();
  const got = Object.fromEntries(all.map(([id]) => [id, adjBuilt.assetLayer.records.find((r) => r.treeId === id).growthForm]));
  ok(all.every(([id, , , want]) => got[id] === want) && adjBuilt.oak.forms.open === 4 && adjBuilt.oak.forms.interior === 5,
    `adjoining racks: shared boundaries keep woodland form; true exposed outer boundaries draw open-grown (${JSON.stringify(got)})`);
  adjBuilt.dispose();
}

// ---- C. No LOD switching ---------------------------------------------------------------------------------------------------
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
  const R = 8, half = 14, rows = [70, 85, 100];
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
    'large open-grown oaks keep their tier-0 Pass 4 master model across all pan/zoom positions');
  panBuilt.dispose();
}

// ---- E. Picking, diagnostics, Crown Transparency toggle (0.50 cutoff) ------------------------------------------------------
const pickItem = standItems.find((it) => it.treeId === 'OAK-E-0');
const ray = new Raycaster(new Vector3(pickItem.xM, 60, -pickItem.zM), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
const tierA = pick ? layer.tierOf(pick.treeId) : null;
ok(pick && pick.treeId === 'OAK-E-0' && tierA.speciesId === OAK && tierA.growthForm === 'open' && tierA.lod === 0 && tierA.impostor === false &&
  tierA.source === PINS.open[0] && tierA.sourceSha256 === PINS.open[3],
  `picking an edge oak reports its drawn Pass 4 open master tier: ${JSON.stringify(tierA)}`);

// ---- E1b. Off-axis picking on Option (a) widened open-grown oak crown wood + beech-through-gap regression ----------------
{
  const y25Open = oakItem('OA-Y25-G3', 1.5, 16, { heightM: 10.79, dbhCm: 10.9, crownBaseM: 4.10, radiusM: 0.73 });
  const y25Wood = oakItem('OA-Y25-WD', 30, 30, { heightM: 10.79, dbhCm: 10.9, crownBaseM: 4.10, radiusM: 0.73 });
  const y25Beech = { ...oakItem('BE-Y25-OPEN', 58.5, 30, { heightM: 11.68, dbhCm: 28.0, crownBaseM: 4.68, radiusM: 1.20 }), speciesId: 'beech' };
  const pickArea = { areaId: 'MA-OPICK', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [],
    items: [y25Open, y25Wood, y25Beech] };
  const pickBuilt = G.buildStandScene({ areaId: 'MA-OPICK', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [pickArea] }, prims);
  pickBuilt.rootGroup.updateMatrixWorld(true);
  const openRec = pickBuilt.assetLayer.records.find((r) => r.treeId === 'OA-Y25-G3');
  const expectedDrawnR = REF.open.crownRadiusM * ((y25Open.heightM - y25Open.crownBaseM) / (REF.open.heightM - REF.open.crownBaseM) / G.OPEN_OAK_MAX_CROWN_STRETCH);
  const boughMeshes = pickBuilt.assetLayer.meshes.filter((m) => m.userData.speciesId === OAK && m.userData.growthForm === 'open' && m.userData.node === 'Crown' && m.userData.primitiveRole === 'bark');
  const resolveTreeHit = (builtScene, rc) => {
    const h = rc.intersectObjects(builtScene.pickableTreeMeshes, false).find((x) => x.object.userData.lookup && x.object.userData.lookup[x.instanceId]);
    return h ? { hit: h, pick: h.object.userData.lookup[h.instanceId] } : null;
  };
  const assetPickBatches = pickBuilt.pickableTreeMeshes.filter((m) => m.userData.role === 'asset');
  // Exact off-axis ray from review: scene (0.3, 30, -17) hits open-grown crown bough outside engine R = 0.73 m (dist 1.56 m)
  const offRay = new Raycaster(new Vector3(0.3, 30, -17), new Vector3(0, -1, 0));
  const offBough = offRay.intersectObjects(boughMeshes, false);
  const offRes = resolveTreeHit(pickBuilt, offRay);
  const offPick = offRes ? offRes.pick : null;
  // Grid sweep outside engine R + 0.15 m across the widened open-grown crown wood
  let woodOutsideR = 0;
  let treePickedOutsideR = 0;
  for (let dx = -3.0; dx <= 3.001; dx += 0.1) {
    for (let dz = -3.0; dz <= 3.001; dz += 0.1) {
      if (Math.hypot(dx, dz) <= y25Open.radiusM + 0.15) continue;
      const rc = new Raycaster(new Vector3(y25Open.xM + dx, 30, -y25Open.zM + dz), new Vector3(0, -1, 0));
      if (rc.intersectObjects(boughMeshes, false).length > 0) {
        woodOutsideR += 1;
        const r = resolveTreeHit(pickBuilt, rc);
        if (r && r.pick.treeId === 'OA-Y25-G3') treePickedOutsideR += 1;
      }
    }
  }
  // Hiding the open-grown oak via setHidden removes it from the rendered crown-wood pick batch and restores cleanly.
  pickBuilt.assetLayer.setHidden(new Set(['OA-Y25-G3']));
  const hiddenMiss = !resolveTreeHit(pickBuilt, offRay);
  pickBuilt.assetLayer.setHidden(null);
  const restoredHit = resolveTreeHit(pickBuilt, offRay);
  // Controls: woodland oak and open beech pick proxies stay on engine crownRadiusM (no widening)
  const woodCtrlMiss = [0, Math.PI / 2, Math.PI, 1.5 * Math.PI].every((a) => !resolveTreeHit(pickBuilt, new Raycaster(
    new Vector3(y25Wood.xM + Math.cos(a) * (y25Wood.radiusM + 0.35), 30, -y25Wood.zM + Math.sin(a) * (y25Wood.radiusM + 0.35)), new Vector3(0, -1, 0))));
  const beechCtrlMiss = [0, Math.PI / 2, Math.PI, 1.5 * Math.PI].every((a) => !resolveTreeHit(pickBuilt, new Raycaster(
    new Vector3(y25Beech.xM + Math.cos(a) * (y25Beech.radiusM + 0.35), 30, -y25Beech.zM + Math.sin(a) * (y25Beech.radiusM + 0.35)), new Vector3(0, -1, 0))));
  const woodPick = resolveTreeHit(pickBuilt, new Raycaster(new Vector3(y25Wood.xM, 30, -y25Wood.zM), new Vector3(0, -1, 0)))?.pick ?? null;
  const beechPick = resolveTreeHit(pickBuilt, new Raycaster(new Vector3(y25Beech.xM, 30, -y25Beech.zM), new Vector3(0, -1, 0)))?.pick ?? null;
  const openSample = pickBuilt.oak.openSample.find((s) => s.treeId === 'OA-Y25-G3');
  ok(!pickBuilt.pickableTreeMeshes.some((m) => m.name === 'open-oak-crown:pick-proxy') &&
    boughMeshes.length === 1 && assetPickBatches.length === 1 && assetPickBatches[0] === boughMeshes[0] &&
    !pickBuilt.pickableTreeMeshes.some((m) => m.userData.primitiveRole === 'foliage') &&
    offBough.length > 0 && offPick && offPick.treeId === 'OA-Y25-G3' && offRes.hit.object === boughMeshes[0] &&
    Math.abs(offPick.crownRadiusM - expectedDrawnR) < 1e-5 && Math.abs(openRec.crownRadiusM - expectedDrawnR) < 1e-5 &&
    openRec.dims.crownRadiusM === y25Open.radiusM && openSample && openSample.bandM === G.OAK_OPEN_EDGE_MIN_M &&
    woodOutsideR >= 70 && treePickedOutsideR === woodOutsideR &&
    hiddenMiss && restoredHit && restoredHit.pick.treeId === 'OA-Y25-G3' &&
    woodCtrlMiss && beechCtrlMiss && woodPick && woodPick.crownRadiusM === y25Wood.radiusM &&
    beechPick && beechPick.crownRadiusM === y25Beech.radiusM,
    `Option (a) open-grown oak picks rendered opaque crown wood (no invisible ellipsoid; ${treePickedOutsideR}/${woodOutsideR} crown-wood rays outside engine R=0.73 m; setHidden synced; hover crownRadiusM=${offPick && offPick.crownRadiusM.toFixed(4)} m, engine dims.crownRadiusM=${openRec.dims.crownRadiusM} m; woodland oak & open beech proxies unchanged)`);
  pickBuilt.dispose();

  // Round 2 review regression: ray through a gap in OA-Y25-G3's open-grown crown misses all rendered oak geometry
  // and must pick the neighbouring living beech behind it rather than being intercepted by an invisible oak ellipsoid.
  const gapBeech = { ...oakItem('BE-GAP-NEIGHBOUR', 3.1, 15.4, { heightM: 5.0, dbhCm: 18.0, crownBaseM: 2.0, radiusM: 0.55 }), speciesId: 'beech' };
  const gapArea = { areaId: 'MA-OGAP', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [],
    items: [y25Open, gapBeech] };
  const gapBuilt = G.buildStandScene({ areaId: 'MA-OGAP', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [gapArea] }, prims);
  gapBuilt.rootGroup.updateMatrixWorld(true);
  const gapRay = new Raycaster(new Vector3(-7.854451, 29.786128, -20.877226), new Vector3(0.4, -1, 0.2).normalize());
  const allOakRendered = gapBuilt.assetLayer.meshes.filter((m) => m.userData.speciesId === OAK);
  const beechWood = gapBuilt.assetLayer.meshes.filter((m) => m.userData.speciesId === 'beech' && m.userData.primitiveRole === 'bark');
  const oakRenderedHits = gapRay.intersectObjects(allOakRendered, false);
  const beechWoodHits = gapRay.intersectObjects(beechWood, false);
  const gapRes = resolveTreeHit(gapBuilt, gapRay);
  const gapTier = gapRes ? gapBuilt.assetLayer.tierOf(gapRes.pick.treeId) : null;
  ok(allOakRendered.length === 3 && oakRenderedHits.length === 0 && beechWoodHits.length > 0 &&
    gapRes && gapRes.pick.treeId === 'BE-GAP-NEIGHBOUR' && gapTier && gapTier.speciesId === 'beech' &&
    gapRes.hit.point.y > 2.0 && gapRes.hit.point.y < 5.0,
    `ray through open-grown oak crown gap misses all rendered oak triangles, hits visible beech wood (y=${beechWoodHits[0]?.point.y.toFixed(4)} m), and picks neighbouring beech (${gapRes && gapRes.pick.treeId} at y=${gapRes && gapRes.hit.point.y.toFixed(4)} m, not intercepted by oak)`);
  gapBuilt.dispose();
}
const d = prims.assets.diagnostics();
ok(d.trees.oak.draws === 'pass4' && d.trees.oak.pass === 4 && d.trees.oak.revision === null && d.trees.oak.openVariant === 'open' &&
  Object.entries(d.trees.oak.forms).every(([form, f]) => f.model.lod === 0 && f.model.source === PINS[form][0] && f.model.sourceSha256 === PINS[form][3] &&
    f.model.impostor === false && sameRef(f.reference, REF[form])) &&
  JSON.stringify(d.trees.oak.textures.map((t) => t.key).sort()) === JSON.stringify(Object.keys(TEXTURES).sort()) && d.livingDrawSource[OAK] === 'trees' &&
  ART.every((v) => d.trianglesPerTree[OAK][v] === 18000),
  'asset diagnostics report Oak Pass 4 per form (pins, references, 18,000 woodland tris), 4 deduplicated textures and draws=pass4');
prims.setCrownOpacity(true);
const oakLeaves = prims.assets.foliageMaterials.filter((m) => m.name === 'asset-sessile-oak-foliage');
const reduced = oakLeaves.length === 1 && oakLeaves.every((m) => m.transparent && m.opacity < 1 && Math.abs(m.alphaTest - 0.5 * m.opacity) < 1e-12 && !m.depthWrite);
prims.setCrownOpacity(false);
ok(reduced && oakLeaves.every((m) => !m.transparent && m.opacity === 1 && m.alphaTest === 0.5 && m.depthWrite && m.vertexColors === true),
  'Crown Transparency toggle scales Oak Pass 4 leaf alphaTest (0.50 * opacity) and restores 0.50 exactly');
built.dispose();

// ---- D. Cold-mount deadwood guard & shared materials / textures ------------------------------------------------------------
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
  const G1 = await import(geometryUrl + '?case=oak4-cold');
  const shared = G1.createSharedPrimitives();
  globalThis.document = {};
  const mocks = installMockImages(() => 'hold');
  let assets;
  try { assets = G1.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  const cold = G1.buildStandScene(dwFrame, { ...shared, assets });
  ok(assets.deadwoodTextureStates[OAK] === 'pending' && drawnProcedural(cold).length === 0 && oakV2Deadwood(cold).length === 0,
    'cold mount: oak deadwood waits on its own V2 textures and draws no procedural stand-in meanwhile');
  cold.dispose();
  await mocks.release('core');
  await mocks.release('pine');
  await assets.whenCoreReady;
  const mid = G1.buildStandScene(dwFrame, { ...shared, assets });
  const dwBatches = oakV2Deadwood(mid);
  ok(assets.treesState === 'pending' && mocks.parked.trees.length === 12 && assets.deadwoodTextureStates[OAK] === 'ready' &&
    mid.counts.assetStumps === 1 && mid.counts.assetSnags === 1 && mid.counts.assetLogs === 1 && drawnProcedural(mid).length === 0 && dwBatches.length >= 3 &&
    mid.oak.draws === 'hidden',
    `TREES pending (12 images held), oak V2 deadwood decoded: oak stump / snag / log draw from V2 (${dwBatches.length} batches); living oak hidden`);
  mid.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const ready = G1.buildStandScene(dwFrame, { ...shared, assets });
  const forms = [...ART, 'open'].map((v) => assets.modelFor(OAK, v));
  const matOf = (m, pred) => m.primitives.find(pred).material;
  const bark = matOf(forms[0], (p) => p.node === 'Trunk');
  const limb = matOf(forms[0], (p) => p.node === 'Crown' && p.role === 'bark');
  const leaf = matOf(forms[0], (p) => p.role === 'foliage');
  const oakTextures = new Set([bark.map, bark.normalMap, limb.map, limb.normalMap, leaf.map, leaf.normalMap]);
  ok(ready.oak.draws === 'pass4' && forms.every((m) => matOf(m, (p) => p.node === 'Trunk') === bark && matOf(m, (p) => p.node === 'Crown' && p.role === 'bark') === limb &&
    matOf(m, (p) => p.role === 'foliage') === leaf) &&
    bark.map.name === 'asset:trees:sessile-oak-bark' && bark.normalMap.name === 'asset:trees:sessile-oak-bark-normal' &&
    leaf.map.name === 'asset:trees:sessile-oak-foliage' && leaf.normalMap.name === 'asset:trees:sessile-oak-foliage-normal' &&
    leaf.vertexColors === true && leaf.alphaTest === 0.5 && oakTextures.size === 4 && [...oakTextures].every((t) => t.image),
    'both oak forms share ONE bark, ONE bough and ONE foliage material (vertexColors true, alphaTest 0.50) across the 4 deduplicated oak textures');
  ready.dispose();
  await mocks.release('packs');
  await mocks.release('paths');
  assets.dispose();
  shared.dispose();
}

// ---- E2. Mounted adapter diagnostics & F. TREES texture failure fallback ---------------------------------------------------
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
  globalThis.__Oak4FakeRenderer = FakeRenderer;
  const hook = registerHooks({
    load(url, context, next) {
      if (url.split('?')[0].endsWith('/view25d/geometry.js') && new URL(url).search) {
        const src = readFileSync(fileURLToPath(url), 'utf8');
        return { format: 'module', shortCircuit: true, source: src.replace("from './paths-road.js';", 'from ' + JSON.stringify('./paths-road.js' + new URL(url).search) + ';') };
      }
      if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
      const src = readFileSync(fileURLToPath(url), 'utf8');
      return {
        format: 'module', shortCircuit: true,
        source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__Oak4FakeRenderer(')
          .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
      };
    },
  });
  globalThis.window = { ...evt, devicePixelRatio: 1 };
  globalThis.document = { ...evt, createElement: element, getElementById: () => null };
  globalThis.getComputedStyle = (x) => x.style;
  const mocks = installMockImages(() => 'hold');
  const A = await import(adapterUrl + '?case=oak4-adapter');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: dwFrame });
  await mocks.release('core');
  await mocks.release('pine');
  await mocks.release('trees');
  const q2 = A.getActiveView25dDiagnostics();
  const tier = q2.assetTierOf('OAK-DW-L1');
  ok(q2.oak.draws === 'pass4' && q2.oak.forms.interior === 1 && q2.oak.forms.open === 0 && q2.oak.openRule.openCrownMaxStretch === G.OPEN_OAK_MAX_CROWN_STRETCH &&
    tier && tier.speciesId === OAK && tier.growthForm === 'interior' && tier.lod === 0 && tier.source === PINS.interior[0],
    `mounted adapter: diagnostics.oak reports pass4 and drawn tier ${JSON.stringify(tier)}`);
  a.destroy();
  await mocks.release('packs');
  await mocks.release('paths');
  hook.deregister();
  delete globalThis.Image;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.getComputedStyle;
}
{
  const G2 = await import(geometryUrl + '?case=oak4-trees-fail');
  const shared = G2.createSharedPrimitives();
  globalThis.document = {};
  installMockImages((group) => (group === 'trees' ? 'fail' : group === 'packs' ? 'hold' : 'load'));
  let assets;
  try { assets = G2.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  await Promise.all([assets.whenCoreReady, assets.whenTreesReady]);
  const failBuilt = G2.buildStandScene(standFrame, { ...shared, assets });
  const diag = assets.diagnostics();
  ok(assets.treesState === 'failed' && diag.trees.oak.draws === 'v2-fallback' && failBuilt.oak.draws === 'v2-fallback' &&
    assets.modelFor(OAK, 'open') === null && failBuilt.species.find((s) => s.speciesId === OAK).assetSource === 'v2',
    'TREES texture failure falls back cleanly to V2 living oak');
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

prims.dispose();
console.log(`OAK-PASS4 PASS: ${passed} assertions`);
