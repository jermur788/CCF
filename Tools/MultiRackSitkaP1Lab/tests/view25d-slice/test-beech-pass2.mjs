#!/usr/bin/env node
// U29 — European beech Pass 2 in the Angled 2.5D stand view (task view25d-beech-pass2-20261211). Fast deterministic Node checks
// (mock Image, fake WebGL renderer; no browser, no GPU):
//   A. the nine owner-locked beech Pass 2 interactive LODs (interior / edge / open-grown x LOD0 / 1 / 2) decode with the workshop
//      pins, byte sizes, per-node triangle counts, manifest budgets and per-form references (master measured dims); LOD2 is a
//      leaf-card silhouette on the same two materials (no impostor); the edge form opens toward glTF +X; the four beech textures are
//      embedded once each and shared by every form, LOD and tree; every Sitka spruce Pass 5 and oak Pass 2 R2 model decodes exactly
//      as on the base commit 66d0efe3 (the beech repack leaves them untouched);
//   B. form selection: no exposed boundary within max(3 m, crown radius) -> interior (the three art variants share one bucket
//      group); exposed on one side -> edge, its open side (+X) turned exactly along the outward normal; exposed on two sides >= 60
//      degrees apart (outer corner, narrow rack) -> open-grown; the rule boundary; engine-driven scaling with each form's own
//      reference; build / layer diagnostics;
//   B2. adjoining racks: a boundary shared with another shown rack, directly or across an extraction-rack strip up to 5 m wide,
//      is inside continuous woodland (interior); a wider opening is exposed;
//   C. LOD2 early-pop guard: a large edge-form beech panned partly past the viewport edge keeps its detailed LOD while its drawn
//      geometry can still show, and drops to the far LOD only when nothing it draws can reach the viewport;
//   D. cold-mount deadwood guard: beech stumps / snags / logs gate strictly on their own V2 bark / cut-end textures while the Pass 2
//      crown textures are pending (never procedural, never a TREES texture); the beech leaf atlas normal map attaches to the shared
//      beech foliage material once the TREES group decodes;
//   E. picking and diagnostics report the drawn beech tier (growth form, LOD, source GLB, pin); the crown transparency aid reaches
//      the beech foliage; the countryside hedgerow beeches keep the interior form inside their clearance envelope;
//   F. a TREES texture failure falls back cleanly to the V2 living beech (no growth forms), diagnostics say 'v2-fallback'.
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
const BEECH = 'beech';
const ART = ['mature', 'dominant', 'suppressed'];
const FORMS = ['interior', 'edge', 'open'];
const keyVariant = (form) => (form === 'interior' ? 'mature' : form);

// Workshop exports/asset-manifest.json (owner approved + locked Pass 2, 2026-12-11) and exports/SHA256SUMS.txt: per form x LOD
// file, [Trunk, Crown] triangles, bytes, SHA-256.
const PINS = {
  interior: [
    ['exports/glb/beech_interior_lod0.glb', [400, 10400], 3792396, 'd30ab2053602113d1729553599bbf9e35673284b886462e18060a89cfbe882cc'],
    ['exports/glb/beech_interior_lod1.glb', [140, 3050], 3244424, 'b66edc7c2fe8dd0abb8c1c54b80b7e4099da573849684e0bb05ed61011287bcf'],
    ['exports/glb/beech_interior_lod2.glb', [72, 790], 3066636, '61e115998c3802215ff7c33870c60d97406ddafd9dde5a569c62cc890d8ae194'],
  ],
  edge: [
    ['exports/glb/beech_edge_lod0.glb', [400, 10400], 3758824, '9bc94936cdc848fb92953beba3464bdd57c9be6cbef0e1c5490a0a394faf6a37'],
    ['exports/glb/beech_edge_lod1.glb', [140, 3050], 3238168, 'eddd0b6aeec63237969ae5ba6c74eb4b92169064d0615bda26d4e65296385f2a'],
    ['exports/glb/beech_edge_lod2.glb', [72, 790], 3066628, 'e3fceb3a5bd819081acdc2d420665a9f9836b6554a10e44e5c051f44ade21b28'],
  ],
  open: [
    ['exports/glb/beech_open_lod0.glb', [340, 10400], 3596304, 'c89c3792745fb88ef221de72302d07bcca8d3179fb419262db24991f08dab0e1'],
    ['exports/glb/beech_open_lod1.glb', [126, 3050], 3215448, '3251af166d59e063d22e2b05f4d9a3accbd185ae0f514628d17d92eb52079919'],
    ['exports/glb/beech_open_lod2.glb', [60, 790], 3066280, '4e7af5eb3d179af1e9c62d8804fe27d2d0396982bc768eb23e686ae9c45ee950'],
  ],
};
const BUDGET = [[8000, 12000], [2400, 3400], [600, 900]];
// Master measured heightM / dbhM / crownBaseM / crownRadiusM per form (manifest files[].measured of beech_<form>_master.glb).
const REF = {
  interior: { heightM: 19.998, dbhM: 0.4291, crownBaseM: 6.641, crownRadiusM: 4.536 },
  edge: { heightM: 19.774, dbhM: 0.43, crownBaseM: 5.06, crownRadiusM: 4.853 },
  open: { heightM: 17.526, dbhM: 0.43, crownBaseM: 2.284, crownRadiusM: 7.616 },
};
const TEXTURES = {
  'beech-bark': ['exports/textures/beech_bark_basecolor_1024.jpg', 182111, 'ae511d03fb82d114a078d1855c32f2d6d0b56a0a14624c59f2a92b5ec4fcc8fe', 'color'],
  'beech-bark-normal': ['exports/textures/beech_bark_normal_1024.jpg', 310202, 'f598100450dc262523b60a7663809080425bc41bae0dee3da0fe49c86e969f7b', 'normal'],
  'beech-foliage': ['exports/textures/beech_leaf_atlas_basecolor_1024.png', 1174900, '3adcf8b7dded85adcc8433ab437ef6436adb77147ed8ddd146e9875899ce2a9f', 'cutout'],
  'beech-foliage-normal': ['exports/textures/beech_leaf_atlas_normal_1024.png', 1324930, '1211cfa7868a8ea65f1b40aac6ff74c9fd712a853398301da4bcd35879bc2f2a', 'normal'],
};
// Decoded Sitka Pass 5 and oak Pass 2 R2 TREES models on the base commit 66d0efe3 (same digest as U27 / U28).
const UNCHANGED_BASE = {
  'sessile-oak:dominant:0': '40b48238b54860d0800414f0c707c3c0962ff94009e6d4bf94a968df834f1742',
  'sessile-oak:dominant:1': '619edd72181edaf3ff262df5fa3a676d525f60aab55a2fa6ff1ba49986c626fa',
  'sessile-oak:dominant:2': '5c903bda12e1cc9648ac828a0cb1bcfca1f0a8b186eb87649be2ae457b490cb9',
  'sessile-oak:mature:0': 'd7426906a81f70152aa1503c9aa572ff123e4bedde0fc2e95d07f824defd626f',
  'sessile-oak:mature:1': '1eeb0289441ad7fbef0f5f7a0f54924779b56170eb3833c465e1def99325abac',
  'sessile-oak:mature:2': '4ec264ca5e8f34755a657df948d508e895f7a37e9545a30af48bf46fdacb08be',
  'sessile-oak:open:0': '0833f7dedef3e713a4c0e61e8020be616b70674444f7abfd25c4c4e6c458931f',
  'sessile-oak:open:1': '270dfb100d6dc1ba7f3ddfc656f0f746427e05ac250f3a807cf6e551224aa5d7',
  'sessile-oak:open:2': 'efb234b49cfd841d104bb6a553cfafb1113d093bfd5ae679e1edbbd38f4745ce',
  'sessile-oak:suppressed:0': 'd65d01a5549db93692a8edd840cacc6daf6d08a4a2dccac9d550607b609a4e5c',
  'sessile-oak:suppressed:1': '62002f5a830dee1d6da947fac8e2d5d16ea7787debb628f99f7bdf03598a64d8',
  'sessile-oak:suppressed:2': '0a212ddc450c413591df462bc13c822c065ae4c174d164068e49389ab7fccbb4',
  'sitka-spruce:dominant:0': '301df0a56034da9d08c47b3caf4dcc532c89288631e22a9849ae6e0b12e33bb1',
  'sitka-spruce:dominant:1': '8d866f04ce01d0aefd1b468998c87a824b9b69005316906f2a851dcf20514c03',
  'sitka-spruce:dominant:2': '81e1a64ca764b438f9e52bbe6e529cb61924e212b0d0bc47517705fc0cf1e05d',
  'sitka-spruce:mature:0': '26729437d8e161ca6a5e2e07ebc21401f5026226a0c5890d0549a0aada17de2b',
  'sitka-spruce:mature:1': '9c09ee6962cc6715f9634ece1ded0ff2bcecf76e5aa30505cd44cb46255ee822',
  'sitka-spruce:mature:2': '4de17ba6569be21dccc4b336a47838d5921de7e65ac489a443fb38bfd01931fe',
  'sitka-spruce:suppressed:0': 'd60891db8aa112c71da635e6366b9138bc85e5d1e0c570bc84814a90ad44e13c',
  'sitka-spruce:suppressed:1': '7fa517983c9a2e1318bb035d45b286160be63b71f6d32ed70b1088c5ebf9fdfe',
  'sitka-spruce:suppressed:2': '65ca41266873dc94194e5642b07682d16068f43aad1efad8e0028fd6fc6a7292',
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

// Mock Image (groups by data: URI length, as in U27 / U28).
const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const TREES_LENS = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map(uriLen));
const PINE_LENS = new Set(prov('pine-provenance.json').embeddedTextures.map(uriLen));
const PACK_LENS = new Set(['deadwood-provenance.json', 'regen-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => t.base64Bytes)));
const PATHS_LENS = new Set(prov('paths-road-provenance.json').embeddedTextures.map(uriLen));
assert.equal(TREES_LENS.size, 14, 'the 14 embedded TREES textures have distinct data: URI lengths');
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

// ---- A. Payload: nine LODs, pins, budgets, references, textures; Sitka / oak untouched --------------------------------------
const trees = G.decodeTreesPayload();
const keyOf = (form, lod) => `${BEECH}:${keyVariant(form)}:${lod}`;
let lodChecks = 0;
const triCounts = {};
for (const form of FORMS) {
  for (const lod of [0, 1, 2]) {
    const m = trees.models[keyOf(form, lod)];
    const [file, nodeTris, bytes, pin] = PINS[form][lod];
    const stat = treesProv.embeddedModels.find((s) => s.key === keyOf(form, lod));
    assert.equal(m.source, file, form + ' lod' + lod + ' source');
    assert.equal(m.sourceSha256, pin, form + ' lod' + lod + ' pin');
    assert.deepEqual([stat.triangles.Trunk, stat.triangles.Crown], nodeTris, form + ' lod' + lod + ' Trunk / Crown triangles');
    assert.equal(m.triangles, nodeTris[0] + nodeTris[1], form + ' lod' + lod + ' triangles');
    assert.ok(m.triangles >= BUDGET[lod][0] && m.triangles <= BUDGET[lod][1], form + ' lod' + lod + ' within the manifest budget');
    assert.equal(stat.bytes, bytes, form + ' lod' + lod + ' bytes');
    assert.equal(treesProv.europeanBeechPass2.forms[form].files['lod' + lod].bytes, bytes, form + ' lod' + lod + ' provenance bytes');
    assert.deepEqual({ ...m.reference }, REF[form], form + ' lod' + lod + ' reference');
    assert.equal(m.growthForm, form, form + ' lod' + lod + ' growth form');
    assert.equal(m.impostor, false, form + ' lod' + lod + ' no impostor');
    triCounts[form + lod] = m.triangles;
    lodChecks += 1;
  }
}
ok(lodChecks === 9 && Object.keys(treesProv.source.glbSha256).filter((f) => f.includes('beech')).length === 9 &&
  !Object.keys(treesProv.source.glbSha256).some((f) => f.includes('master')) && !Object.keys(treesProv.source.glbSha256).some((f) => f.includes('beech-mature')),
  `the nine beech Pass 2 LODs decode with the workshop pins, byte sizes, per-node triangle counts (LOD0 ${triCounts.interior0} / ${triCounts.edge0} / ${triCounts.open0}, LOD1 ${triCounts.interior1} / ${triCounts.edge1} / ${triCounts.open1} <= 3,400, LOD2 ${triCounts.interior2} / ${triCounts.edge2} / ${triCounts.open2}) within the manifest budgets; no master GLB, no pilot beech`);
ok(ART.every((v) => [0, 1, 2].every((lod) => trees.models[`${BEECH}:${v}:${lod}`].source === PINS.interior[lod][0] && trees.models[`${BEECH}:${v}:${lod}`].growthForm === 'interior')) &&
  treesProv.europeanBeechPass2.status === 'OWNER APPROVED + LOCKED (Pass 2)' && treesProv.europeanBeechPass2.approval.date === '2026-12-11' &&
  FORMS.every((f) => JSON.stringify(treesProv.europeanBeechPass2.forms[f].reference) === JSON.stringify(Object.fromEntries(Object.entries(REF[f]).sort()))),
  'the three art variants alias the interior form; per-form references are the owner-locked master measured dims (interior 19.998 / 0.4291 / 6.641 / 4.536, edge 19.774 / 0.43 / 5.06 / 4.853, open 17.526 / 0.43 / 2.284 / 7.616)');
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
const treesBlock = geometryText.slice(geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD'), geometryText.indexOf('// ==== END GENERATED TREES PAYLOAD'));
ok(FORMS.every((f) => [0, 1, 2].every((lod) => {
  const m = trees.models[keyOf(f, lod)];
  const byKey = (node, tex) => m.primitives.filter((p) => p.node === node && p.texture === tex);
  return m.primitives.length === 3 && byKey('Trunk', 'beech-bark').length === 1 && byKey('Crown', 'beech-bark').length === 1 && byKey('Crown', 'beech-foliage').length === 1 &&
    m.primitives.every((p) => !p.impostor && p.material === p.texture) && byKey('Crown', 'beech-foliage')[0].alpha === 'MASK' && byKey('Crown', 'beech-foliage')[0].doubleSided === true;
})) && meta.materials['beech-bark'].alpha === 'OPAQUE' && meta.materials['beech-bark'].normalScale === 1 && meta.materials['beech-bark'].doubleSided === false &&
  meta.materials['beech-foliage'].alpha === 'MASK' && meta.materials['beech-foliage'].normalScale === 1 && meta.materials['beech-foliage'].doubleSided === true &&
  !meta.materials['beech-foliage'].impostor && meta.beech.pass === 2 && meta.beech.impostorLod === null && meta.beech.edgeOpenSide === '+X' &&
  meta.beech.formOfVariant.edge === 'edge' && meta.beech.formOfVariant.open === 'open' && ART.every((v) => meta.beech.formOfVariant[v] === 'interior'),
  'every beech LOD (LOD2 included) = trunk bark + crown branches + leaf cards on ONE bark material (OPAQUE, normal scale 1.0) and ONE leaf material (MASK, double-sided, leaf normal scale 1.0); no impostor, no crown shell');
const reach = (m, sign) => Math.max(...m.primitives.filter((p) => p.node === 'Crown').map((p) => {
  let best = 0;
  for (let i = 0; i < p.position.length; i += 3) best = Math.max(best, sign * p.position[i]);
  return best;
}));
const edgeReach = [0, 1, 2].map((lod) => [reach(trees.models[keyOf('edge', lod)], 1), reach(trees.models[keyOf('edge', lod)], -1)]);
const intReach = [0, 1, 2].map((lod) => [reach(trees.models[keyOf('interior', lod)], 1), reach(trees.models[keyOf('interior', lod)], -1)]);
ok(edgeReach.every(([px, nx]) => px > 2 * nx) && intReach.every(([px, nx]) => Math.abs(px - nx) < 0.15 * Math.max(px, nx)),
  `the edge form opens toward glTF +X (crown reach +X / -X: ${edgeReach.map(([a, b]) => a.toFixed(2) + ' / ' + b.toFixed(2)).join(', ')} m); the interior form is centred`);
const beechTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(BEECH + '-'));
ok(beechTex.length === 4 && beechTex.every((t) => t.embedded && t.file === TEXTURES[t.key][0] && t.bytes === TEXTURES[t.key][1] && t.sha256 === TEXTURES[t.key][2] &&
  t.role === TEXTURES[t.key][3] && t.sha256 === treesProv.source.textureSha256[t.file] && trees.textureMeta[t.key].uriBytes > 0 && t.byteIdenticalToGlbImageIn === 9) &&
  new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === treesProv.embeddedTextures.length &&
  trees.textureMeta['beech-foliage-normal'].colorSpace === 'linear' && trees.textureMeta['beech-bark-normal'].colorSpace === 'linear' &&
  trees.textureMeta['beech-foliage'].colorSpace === 'srgb' &&
  Object.keys(TEXTURES).every((k) => treesBlock.split(JSON.stringify(k) + ': { meta:').length - 1 === 1),
  'the four beech Pass 2 textures (bark, bark normal, leaf atlas, leaf atlas normal) are embedded once each, byte-identical to the image inside all 9 GLBs (zero duplication)');
ok(Object.entries(UNCHANGED_BASE).every(([k, digest]) => modelDigest(trees.models[k]) === digest) && Object.keys(UNCHANGED_BASE).length === 21,
  'all 21 Sitka spruce Pass 5 and oak Pass 2 R2 TREES models decode exactly as on the base commit 66d0efe3 (every array and field)');

// ---- B. Form selection, engine-driven scaling, diagnostics -------------------------------------------------------------
const SIDE = 60;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const beechItem = (treeId, x, z, extra = {}) => ({ treeId, u: x, v: SIDE - z, xM: x, zM: z, elevationM: 0, dbhCm: 44, heightM: 20, crownBaseM: 6, radiusM: 4,
  status: 'Living', isCrop: false, speciesId: BEECH, standsAsSnag: false, decayStageIndex: -1, ...extra });
// Edge beeches (one exposed side within the 4 m band) with their outward normals, open-grown beeches (two sides), interior beeches.
const edgeSpots = [[2, 30, [-1, 0]], [58, 30, [1, 0]], [30, 2, [0, -1]], [30, 58, [0, 1]], [4, 15, [-1, 0]], [56, 45, [1, 0]]];
const openSpots = [[3, 3], [57, 57], [2, 58], [58, 2]];
const innerSpots = [[20, 20], [30, 30], [40, 40], [20, 40], [40, 20], [30, 15], [15, 30], [45, 30]];
const standItems = [
  ...edgeSpots.map(([x, z], k) => beechItem(`BCH-E-${k}`, x, z)),
  ...openSpots.map(([x, z], k) => beechItem(`BCH-O-${k}`, x, z)),
  ...innerSpots.map(([x, z], k) => beechItem(`BCH-I-${k}`, x, z, { radiusM: 3 + (k % 3), heightM: 16 + k, crownBaseM: 5 + (k % 4) })),
  // the rule boundary: crown radius 2 m -> band = max(3 m, 2 m) = 3 m
  beechItem('BCH-B-IN', 3.0, 30, { radiusM: 2 }), beechItem('BCH-B-OUT', 3.05, 40, { radiusM: 2 }),
];
const standArea = { areaId: 'MA-BCH', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: standItems };
const standFrame = { areaId: 'MA-BCH', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [standArea] };
const prims = G.createSharedPrimitives();
const built = G.buildStandScene(standFrame, prims);
const layer = built.assetLayer;
const recOf = (id) => layer.records.find((r) => r.treeId === id);
ok(edgeSpots.every((_, k) => recOf(`BCH-E-${k}`).variant === 'edge' && recOf(`BCH-E-${k}`).growthForm === 'edge') &&
  openSpots.every((_, k) => recOf(`BCH-O-${k}`).variant === 'open' && recOf(`BCH-O-${k}`).growthForm === 'open') &&
  innerSpots.every((_, k) => ART.includes(recOf(`BCH-I-${k}`).variant) && recOf(`BCH-I-${k}`).growthForm === 'interior') &&
  recOf('BCH-B-IN').growthForm === 'edge' && recOf('BCH-B-OUT').growthForm === 'interior' &&
  G.BEECH_EDGE_MIN_M === 3 && G.BEECH_EDGE_VARIANT === 'edge' && G.BEECH_OPEN_VARIANT === 'open',
  'a beech exposed on one side within max(3 m, crown radius) draws the edge form, at an outer corner (two sides) the open-grown form, every other the interior form; exactly at the 3 m band edge, 5 cm beyond interior');
// Edge facing: yaw = atan2(nz, nx) of the outward normal, no jitter; the drawn +X axis (trunk instance matrix) points out of the rack.
// Angles compare modulo 2 pi (a -0 normal component gives -pi for pi: the same direction).
const angleErr = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const facingErr = edgeSpots.map(([, , n], k) => {
  const rec = recOf(`BCH-E-${k}`);
  const m = rec.trunkMatrix;
  const len = Math.hypot(m[0], m[2]);
  const drawnX = [m[0] / len, -m[2] / len]; // scene z = -world z
  return { yawErr: angleErr(rec.dims.yaw, Math.atan2(n[1], n[0])), dot: drawnX[0] * n[0] + drawnX[1] * n[1], facing: rec.edgeFacing };
});
ok(facingErr.every((f) => f.yawErr < 1e-12 && f.dot > 0.995 && f.facing && f.facing.jitterRad === 0) &&
  standItems.filter((it) => recOf(it.treeId).growthForm !== 'edge').every((it) => recOf(it.treeId).edgeFacing === null),
  `edge beeches turn their open side (+X) exactly along the outward normal of the nearest exposed boundary (yaw error 0, drawn +X . outward >= ${Math.min(...facingErr.map((f) => f.dot)).toFixed(4)} with the display lean); interior / open beeches have no facing`);
let maxErr = 0;
for (const item of standItems) {
  const rec = recOf(item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF[rec.growthForm], item, dims));
}
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
ok(maxErr < 1e-5 && standItems.filter((it) => recOf(it.treeId).growthForm !== 'edge').every((it) => Math.abs(recOf(it.treeId).dims.yaw - displayYaw(it.treeId)) < 1e-12),
  `engine heightM / dbhCm / crownBaseM / radiusM drive all three forms through their own reference (max transform error ${maxErr.toExponential(2)}); interior / open keep the display yaw`);
const st = layer.stats();
const lod2Batches = (form) => layer.meshes.filter((m) => m.userData.speciesId === BEECH && m.userData.lod === 2 && m.visible && m.userData.growthForm === form).length;
const sum = (a) => a.reduce((x, y) => x + y, 0);
ok(built.beech.draws === 'pass2' && built.beech.forms.edge === 7 && built.beech.forms.open === 4 && built.beech.forms.interior === 9 && built.beech.withoutPolygon === 0 &&
  built.beech.edgeSample.length > 0 && built.beech.edgeSample.every((s) => s.edgeDistanceM <= s.bandM + 1e-9) && built.beech.openSample.length === 4 &&
  built.oak.forms.open === 0 && built.oak.forms.interior === 0 && built.sitka.forms.edge === 0 && built.sitka.edgeFacing.length === 0 &&
  st.beech.trees === 20 && sum(st.beech.byForm.edge) === 7 && sum(st.beech.byForm.open) === 4 && sum(st.beech.byForm.interior) === 9 && st.beech.impostorTrees === 0 &&
  lod2Batches('interior') === 3 && lod2Batches('edge') === 3 && lod2Batches('open') === 3,
  `diagnostics: build beech forms ${JSON.stringify(built.beech.forms)} (oak / Sitka counters untouched), layer byForm ${JSON.stringify(st.beech.byForm)}; the three art variants share ONE interior bucket group (3 LOD2 batches: trunk, branches, leaves), edge and open one each`);

// ---- B2. Adjoining racks and extraction-rack strips: shared boundaries are inside continuous woodland ------------------------
{
  const rect = (x0, x1, z1, z0 = 0) => [{ xm: x0, zm: z0 }, { xm: x1, zm: z0 }, { xm: x1, zm: z1 }, { xm: x0, zm: z1 }];
  const build = (polys, spots) => {
    const areas = Object.entries(polys).map(([k, poly]) => ({ areaId: 'MA-BA-' + k, extent: { minXM: 0, minZM: 0, sideM: 120 }, polygon: poly,
      groundElevations: [], planted: [], deadwoodLogs: [],
      items: (spots[k] || []).map(([id, x, z]) => beechItem(id, x, z, { radiusM: 4.5, heightM: 20, dbhCm: 43, crownBaseM: 6.6, v: 120 - z })) }));
    const b = G.buildStandScene({ areaId: areas[0].areaId, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: areas }, prims);
    const got = Object.fromEntries(Object.values(spots).flat().map(([id]) => [id, b.assetLayer.records.find((r) => r.treeId === id).growthForm]));
    const diag = b.beech;
    b.dispose();
    return { got, diag };
  };
  // West x 0-20 / Middle x 20-40 (z 0-100, longer) / East x 40-60 (z 0-80): the middle rack's x = 20 and x = 40 sides are shared for
  // z 0-80 and exposed for z 80-100; its south (z = 0) and north (z = 100) sides are exposed.
  const adj = { W: rect(0, 20, 80), M: rect(20, 40, 100), E: rect(40, 60, 80) };
  const adjSpots = {
    W: [['BA-W-OUT', 1, 40, 'edge'], ['BA-W-SEAM', 19, 40, 'interior']],
    M: [['BA-M-SEAM-E', 39, 40, 'interior'], ['BA-M-SEAM-W', 21, 40, 'interior'], ['BA-M-CENTRE', 30, 40, 'interior'],
      ['BA-M-SOUTH', 30, 1, 'edge'], ['BA-M-NORTH-SIDE', 39, 90, 'edge'], ['BA-M-NORTH-CORNER', 39, 99, 'open'], ['BA-M-NEAR-END', 39, 70, 'interior']],
    E: [['BA-E-OUT', 59, 40, 'edge'], ['BA-E-SEAM', 41, 40, 'interior'], ['BA-E-CORNER', 59, 1, 'open']],
  };
  const a = build(adj, adjSpots);
  const want = (spots) => Object.fromEntries(Object.values(spots).flat().map(([id, , , w]) => [id, w]));
  ok(JSON.stringify(a.got) === JSON.stringify(want(adjSpots)) && a.diag.withoutPolygon === 0,
    `adjoining racks: beeches 1 m from a boundary shared with another shown rack keep the interior form; outer-perimeter beeches draw edge, outer corners open, and the middle rack's exposed side beyond its neighbours edge (${JSON.stringify(a.got)})`);
  // Two racks separated by a 4 m extraction-rack strip (x 20-24) count as continuous woodland; an 8 m gap (wider than any extraction
  // rack, 5 m max) is an opening; the same beech without the neighbour rack is an edge tree.
  const stripSpots = { A: [['BS-A-STRIP', 19, 40, 'interior']], B: [['BS-B-STRIP', 25, 40, 'interior']] };
  const strip = build({ A: rect(0, 20, 80), B: rect(24, 44, 80) }, stripSpots);
  const gapSpots = { A: [['BG-A-GAP', 19, 40, 'edge']], B: [['BG-B-GAP', 29, 40, 'edge']] };
  const gap = build({ A: rect(0, 20, 80), B: rect(28, 48, 80) }, gapSpots);
  const alone = build({ A: rect(0, 20, 80) }, { A: [['BL-A-ALONE', 19, 40, 'edge']] });
  const exposedStrip = G.rackExposedEdges(rect(0, 20, 80), [rect(24, 44, 80)], G.BEECH_EXPOSURE_PROBES_M);
  const exposedLen = exposedStrip.reduce((s, e) => s + Math.hypot(e.bx - e.ax, e.bz - e.az), 0);
  ok(JSON.stringify(strip.got) === JSON.stringify(want(stripSpots)) && JSON.stringify(gap.got) === JSON.stringify(want(gapSpots)) &&
    alone.got['BL-A-ALONE'] === 'edge' && Math.abs(exposedLen - 120) < 1e-6 && JSON.stringify(G.BEECH_EXPOSURE_PROBES_M) === JSON.stringify([0.5, 5.5]) &&
    G.rackExposedEdges(rect(0, 20, 80), [rect(24, 44, 80)]).reduce((s, e) => s + Math.hypot(e.bx - e.ax, e.bz - e.az), 0) === 200,
    `across a 4 m extraction-rack strip between two racks the beeches stay interior (exposed boundary ${exposedLen} m of 200 m: the strip side is shared); an 8 m gap is an opening (edge), as is the boundary of a rack shown alone; the oak's single 0.5 m probe is unchanged`);
  // A rack narrower than the crown band, exposed on both long sides, gives open-grown beeches (light from two sides).
  const narrow = build({ N: rect(0, 6, 60) }, { N: [['BN-N-MID', 3, 30, 'open']] });
  const enclosed = G.beechGrowthFormAt(adj.M, 30, 50, 4, []);
  const noPoly = G.beechGrowthFormAt(null, 30, 50, 4);
  ok(narrow.got['BN-N-MID'] === 'open' && enclosed.form === 'interior' && enclosed.distanceM === null && enclosed.bandM === 4 &&
    noPoly.form === 'interior' && noPoly.bandM === null && G.beechGrowthFormAt(adj.M, 21, 40, 4).form === 'edge',
    'a 6 m rack exposed on both flanks draws open-grown beeches; a rack with no exposed boundary draws interior beeches; without a polygon interior; without a neighbour list every edge counts as exposed');
}

// ---- C. LOD2 early-pop guard for a large edge-form beech panned partly past the viewport edge -----------------------------------
const viewOf = (cx, cz, halfM) => {
  const cam = new OrthographicCamera(-halfM, halfM, halfM, -halfM, 0.1, 500);
  cam.position.set(cx, 200, -cz);
  cam.up.set(0, 0, -1);
  cam.lookAt(cx, 0, -cz);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return { viewProjection: new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), pxPerM: 1000 / (2 * halfM), viewportWidthPx: 1000, viewportHeightPx: 1000 };
};
const R = 8;
const half = 14;
// Thirteen beeches 2 m inside the rack's west boundary (x = 62; exposed on the west only: the edge form, open side turned west).
const rows = Array.from({ length: 13 }, (_, k) => 70 + 15 * k);
const panArea = { areaId: 'MA-BPAN', extent: { minXM: 60, minZM: 60, sideM: 200 },
  polygon: [{ xm: 60, zm: 60 }, { xm: 260, zm: 60 }, { xm: 260, zm: 260 }, { xm: 60, zm: 260 }], groundElevations: [], planted: [], deadwoodLogs: [],
  items: rows.map((z, k) => beechItem(`BCH-PAN-${k}`, 62, z, { radiusM: R, heightM: 19.8, crownBaseM: 5.1, dbhCm: 43 })) };
const panBuilt = G.buildStandScene({ areaId: 'MA-BPAN', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [panArea] }, prims);
const panRec = (k) => panBuilt.assetLayer.records.find((r) => r.treeId === `BCH-PAN-${k}`);
const worldMinX = (rec, lod) => {
  const m = new Matrix4().fromArray(rec.crownMatrix);
  const v = new Vector3();
  let minX = Infinity;
  for (const p of prims.assets.modelFor(BEECH, rec.variant, lod).primitives) {
    if (p.node !== 'Crown') continue;
    const pos = p.geometry.getAttribute('position');
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m); if (v.x < minX) minX = v.x; }
  }
  return minX;
};
const oldOffScreen = (rec, view) => {
  const e = view.viewProjection.elements;
  const nx = e[0] * rec.cx + e[4] * rec.cy + e[8] * rec.cz + e[12];
  const ny = e[1] * rec.cx + e[5] * rec.cy + e[9] * rec.cz + e[13];
  const mx = (2 * (rec.crownRadiusM + 1) * view.pxPerM) / view.viewportWidthPx;
  const my = (2 * (rec.crownHalfHeightM + rec.crownRadiusM + 1) * view.pxPerM) / view.viewportHeightPx;
  return !(Math.abs(nx) <= 1 + mx && Math.abs(ny) <= 1 + my);
};
const byReach = rows.map((z, k) => ({ k, z, rec: panRec(k) })).map((c) => ({ ...c, reach: Math.min(c.rec.cx - worldMinX(c.rec, 2), c.rec.cx - worldMinX(c.rec, 1)) }))
  .sort((a, b) => b.reach - a.reach);
const scenarios = byReach.slice(0, 3).map(({ k, z, rec }) => {
  const edgeX = rec.cx - (R + 1) - 0.1;
  const view = viewOf(edgeX - half, z, half);
  return { k, z, rec, view, lod2In: edgeX - worldMinX(rec, 2), lod1In: edgeX - worldMinX(rec, 1) };
});
ok(rows.every((_, k) => panRec(k).growthForm === 'edge' && angleErr(panRec(k).dims.yaw, Math.PI) < 1e-12) &&
  scenarios.every((s) => oldOffScreen(s.rec, s.view) && s.lod2In > 0 && s.lod1In > 0 && 2 * R * s.view.pxPerM >= G.ASSET_LOD_RULES.lod0EnterPx),
  `scenario: three ${Math.round(2 * R * scenarios[0].view.pxPerM)} px edge-form beech crowns (open side turned west) centred 0.1 m past the old radius + 1 m margin are OFF screen for the old test, yet the LOD2 cards reach ${scenarios.map((s) => s.lod2In.toFixed(2)).join(' / ')} m and the LOD1 cards ${scenarios.map((s) => s.lod1In.toFixed(2)).join(' / ')} m into the viewport`);
const guarded = scenarios.map((s) => { panBuilt.assetLayer.updateLod(s.view); return { lod: panBuilt.assetLayer.lodOf(`BCH-PAN-${s.k}`), guard: panBuilt.assetLayer.stats().guardedEdgeTrees, tier: panBuilt.assetLayer.tierOf(`BCH-PAN-${s.k}`) }; });
ok(guarded.every((g) => g.lod === 0 && g.guard >= 1 && g.tier.growthForm === 'edge' && g.tier.source === PINS.edge[0][0] && g.tier.sourceSha256 === PINS.edge[0][3]),
  `the partly panned large beech crowns keep LOD0 (no early pop to LOD2 while foliage can show): LODs ${guarded.map((g) => g.lod).join('/')}, guardedEdgeTrees ${guarded.map((g) => g.guard).join('/')}`);
const farK = byReach[byReach.length - 1].k;
const far = panRec(farK);
const boxMinX = (rec, lod) => {
  let minX = Infinity;
  for (const p of prims.assets.modelFor(BEECH, rec.variant, lod).primitives) {
    const m = new Matrix4().fromArray(p.node === 'Crown' ? rec.crownMatrix : rec.trunkMatrix);
    const b = p.geometry.boundingBox;
    for (let c = 0; c < 8; c++) {
      const v = new Vector3(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z).applyMatrix4(m);
      if (v.x < minX) minX = v.x;
    }
  }
  return minX;
};
const maxReach = Math.max(...[0, 1, 2].map((lod) => far.cx - boxMinX(far, lod))) + G.ASSET_LOD_SCREEN_PAD_M;
panBuilt.assetLayer.updateLod(viewOf(far.cx - maxReach - 2 - half, rows[farK], half));
ok(panBuilt.assetLayer.lodOf(`BCH-PAN-${farK}`) === G.ASSET_LOD_RULES.offscreenLod && panBuilt.assetLayer.tierOf(`BCH-PAN-${farK}`).source === PINS.edge[2][0],
  `an edge beech whose drawn-geometry box cannot reach the viewport (centre ${(maxReach + 2).toFixed(2)} m past the edge) still drops to the far LOD (LOD2 GLB)`);
panBuilt.assetLayer.updateLod(viewOf(scenarios[0].rec.cx, scenarios[0].z, half));
ok(panBuilt.assetLayer.lodOf(`BCH-PAN-${scenarios[0].k}`) === 0, 'panning the large edge beech from the edge into view keeps LOD0 throughout (no LOD2 flicker)');
panBuilt.dispose();

// ---- E. Picking and diagnostics report the drawn beech tier; crown transparency; hedgerow beeches -----------------------------
const pickItem = standItems.find((it) => it.treeId === 'BCH-E-0');
const ray = new Raycaster(new Vector3(pickItem.xM, 60, -pickItem.zM), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
const tierA = pick ? layer.tierOf(pick.treeId) : null;
ok(pick && pick.treeId === 'BCH-E-0' && tierA.speciesId === BEECH && tierA.growthForm === 'edge' && tierA.lod === 2 && tierA.impostor === false &&
  tierA.source === PINS.edge[2][0] && tierA.sourceSha256 === PINS.edge[2][3] && tierA.variant === 'edge',
  `picking an edge beech (pick proxy, exact ray) reports its drawn tier: ${JSON.stringify(tierA)}`);
layer.setUniformLod(0);
const tier0 = layer.tierOf('BCH-O-0');
ok(tier0.lod === 0 && tier0.growthForm === 'open' && tier0.source === PINS.open[0][0] && layer.tierOf('BCH-I-1').source === PINS.interior[0][0] &&
  layer.stats().beech.byForm.interior[0] === 9 && layer.stats().beech.byForm.edge[0] === 7 && layer.stats().beech.byForm.open[0] === 4,
  'after a LOD change the beech tier follows (open LOD0 / interior LOD0 GLBs); stats.beech.byForm counts per form x LOD');
layer.setUniformLod(2);
const beechMats = new Set();
for (const v of [...ART, 'edge', 'open']) for (const lod of [0, 1, 2]) for (const p of prims.assets.modelFor(BEECH, v, lod).primitives) beechMats.add(p.material);
const d = prims.assets.diagnostics();
ok(beechMats.size === 2 && [...beechMats].map((m) => m.name).sort().join(',') === 'asset-beech-foliage,asset-beech-realistic-bark' &&
  d.trees.beech.draws === 'pass2' && d.trees.beech.pass === 2 && d.trees.beech.edgeVariant === 'edge' && d.trees.beech.openVariant === 'open' &&
  d.trees.beech.edgeOpenSide === '+X' && d.trees.beech.edgeMinM === 3 &&
  Object.entries(d.trees.beech.forms).every(([form, f]) => f.lods.every((l, lod) => l.source === PINS[form][lod][0] && l.sourceSha256 === PINS[form][lod][3] &&
    l.impostor === false && JSON.stringify(l.materials) ===
      JSON.stringify(trees.models[keyOf(form, lod)].primitives.map((p) => (p.texture === 'beech-foliage' ? 'asset-beech-foliage' : 'asset-beech-realistic-bark'))))) &&
  d.trees.beech.textures.length === 4 && d.livingDrawSource[BEECH] === 'trees' && d.trees.oak.draws === 'pass2' && d.trees.sitka.draws === 'pass5',
  'every beech form x LOD shares ONE bark and ONE leaf material (zero per-tree / per-form copies); asset diagnostics report the beech Pass 2 tier source per form x LOD (pins), its four textures and draws=pass2 next to oak pass2 / Sitka pass5');
prims.setCrownOpacity(true);
const beechFoliage = prims.assets.foliageMaterials.filter((m) => m.name === 'asset-beech-foliage');
const reduced = beechFoliage.length === 1 && beechFoliage.every((m) => m.transparent && m.opacity < 1 && !m.depthWrite);
prims.setCrownOpacity(false);
ok(reduced && beechFoliage.every((m) => !m.transparent && m.opacity === 1 && m.alphaTest === 0.45 && m.depthWrite && m.side === 2),
  'the Crown Transparency toggle reaches the shared beech leaf material and restores it exactly (alphaTest 0.45, double-sided, opaque pass)');
{
  const h = prims.hedgerow;
  const fits = ['beech-01', 'beech-02', 'beech-03'].map((id) => h.modelFor(id, 1));
  ok(fits.every((m) => m.speciesId === BEECH && m.source === PINS.interior[1][0] && m.crownFitXZ > 0.7 && m.crownFitXZ < 1) &&
    ['beech-01', 'beech-02', 'beech-03'].every((id) => h.modelFor(id, 2).source === PINS.interior[2][0] && h.modelFor(id, 2).crownFitXZ === h.modelFor(id, 1).crownFitXZ) &&
    h.modelFor('oak', 1).crownFitXZ === 1 && h.modelFor('hawthorn-01', 1).crownFitXZ === undefined,
    `the countryside hedgerow beeches draw the Pass 2 interior form (never edge / open), their crowns narrowed to the layout clearance envelope (crownFitXZ ${fits.map((m) => m.crownFitXZ).join(' / ')}; oak 1)`);
  // Drawn reach of real hedgerow instances: every beech crown vertex stays within crownEnvelopeRatio x h of the stem (the countryside
  // layout's clearance assumption) at both LODs, the trunk keeps the uniform h / reference scale, and the oak is not narrowed.
  const hTrees = [];
  ['beech-01', 'beech-02', 'beech-03', 'oak'].forEach((model, k) => {
    hTrees.push({ kind: 'standard', model, xM: 10 + 20 * k, zM: 30, h: 19.5, yaw: 0.4 + k, tint: 1, distM: 20 });
    hTrees.push({ kind: 'standard', model, xM: 10 + 20 * k, zM: 300, h: 16.5, yaw: 1.1 + k, tint: 1, distM: 200 });
  });
  const hLayout = { available: true, footprint: { minXM: 0, maxXM: 100, minZM: 0, maxZM: 100 }, trees: hTrees };
  const hLayer = G.buildHedgerowTreesLayer(hLayout, () => 0, h);
  const v = new Vector3();
  const reachOf = { Crown: {}, Trunk: {} };
  for (const mesh of hLayer.resources().instancedMeshes) {
    const pos = mesh.geometry.getAttribute('position');
    const mi = new Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mi);
      const t = hTrees.find((tr) => Math.abs(tr.xM - mi.elements[12]) < 1e-6 && Math.abs(-tr.zM - mi.elements[14]) < 1e-6);
      let r = 0;
      for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(mi); r = Math.max(r, Math.hypot(v.x - t.xM, v.z + t.zM)); }
      const key = mesh.userData.model;
      reachOf[mesh.userData.node][key] = Math.max(reachOf[mesh.userData.node][key] || 0, r / t.h);
    }
  }
  const env = (id) => G.HEDGEROW_MODEL_MAP[id].crownEnvelopeRatio;
  const beechIds = ['beech-01', 'beech-02', 'beech-03'];
  const oakFull = Math.max(...[1, 2].map((lod) => Math.max(...h.modelFor('oak', lod).primitives.map((p) => {
    const pos = p.geometry.getAttribute('position');
    let r = 0;
    for (let k = 0; k < pos.count; k++) r = Math.max(r, Math.hypot(pos.getX(k), pos.getZ(k)));
    return r;
  })))) / 22;
  ok(beechIds.every((id) => reachOf.Crown[id] <= env(id) + 1e-6 && reachOf.Crown[id] > 0.995 * env(id) && reachOf.Trunk[id] < 0.03) &&
    Math.abs(reachOf.Crown.oak - oakFull) < 1e-4,
    `drawn hedgerow beech crowns reach ${beechIds.map((id) => reachOf.Crown[id].toFixed(4)).join(' / ')} x h, inside the layout envelope ${beechIds.map((id) => env(id).toFixed(4)).join(' / ')} x h (un-narrowed interior: 0.2799 x h); trunks keep the uniform scale; the hedgerow oak is not narrowed (${reachOf.Crown.oak.toFixed(4)} x h)`);
  hLayer.dispose();
}
built.dispose();

// ---- D. Cold-mount deadwood guard: beech deadwood never waits for (or flashes before) the Pass 2 crown textures -------------
const PROCEDURAL_DEADWOOD = new Set(['stump-body', 'stump-cap', 'snag', 'fallen-log', 'deadwood-branch']);
const dwArea = {
  areaId: 'MA-BDW', extent: { minXM: 0, minZM: 0, sideM: 40 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }], groundElevations: [], planted: [],
  items: [beechItem('BCH-DW-L1', 20, 20), beechItem('BCH-DW-F1', 12, 25, { status: 'Felled' }),
    beechItem('BCH-DW-D1', 25, 12, { status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1 })],
  deadwoodLogs: [{ deadwoodId: 'BCH-DW-W1', u: 28, v: 15, xM: 28, zM: 25, dbhCm: 40, heightM: 18, lengthM: 16, speciesId: BEECH, decayStageIndex: 1, windBearing: 60 }],
};
const dwFrame = { areaId: 'MA-BDW', sceneRevision: 1, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [dwArea] };
const drawnProcedural = (b) => b.meshes.filter((m) => PROCEDURAL_DEADWOOD.has(m.name) && m.visible !== false && m.userData.role !== 'pick-proxy' && m.count > 0).map((m) => m.name);
const beechV2Deadwood = (b) => b.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):beech:/.test(m.name));
{
  const G1 = await import(geometryUrl + '?case=beech-cold');
  const shared = G1.createSharedPrimitives();
  globalThis.document = {};
  const mocks = installMockImages(() => 'hold');
  let assets;
  try { assets = G1.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  const cold = G1.buildStandScene(dwFrame, { ...shared, assets });
  ok(assets.deadwoodTextureStates[BEECH] === 'pending' && JSON.stringify([...assets.deadwoodTextureKeys[BEECH]].sort()) === JSON.stringify(['beech-bark', 'beech-bark-normal', 'cut-end']) &&
    drawnProcedural(cold).length === 0 && beechV2Deadwood(cold).length === 0 && cold.counts.assetStumps === 0 && cold.beech.draws === 'hidden',
    `cold mount: the beech deadwood waits on exactly its own V2 textures (${assets.deadwoodTextureKeys[BEECH].join(', ')}) and draws no procedural stand-in meanwhile; living beech hidden`);
  cold.dispose();
  await mocks.release('core');
  await mocks.release('pine');
  await assets.whenCoreReady;
  const mid = G1.buildStandScene(dwFrame, { ...shared, assets });
  const dwBatches = beechV2Deadwood(mid);
  ok(assets.treesState === 'pending' && mocks.parked.trees.length === 14 && assets.deadwoodTextureStates[BEECH] === 'ready' &&
    mid.counts.assetStumps === 1 && mid.counts.assetSnags === 1 && mid.counts.assetLogs === 1 && drawnProcedural(mid).length === 0 && dwBatches.length >= 3 &&
    dwBatches.every((m) => [].concat(m.material).every((mat) => (!mat.map || !mat.map.name.startsWith('asset:trees:')) && (!mat.normalMap || !mat.normalMap.name.startsWith('asset:trees:')))) &&
    mid.species.find((s) => s.speciesId === BEECH).renderPath === 'hidden' && mid.beech.draws === 'hidden' && mid.beech.textureGroups.deadwood === 'ready',
    `TREES pending (14 images held), beech V2 deadwood textures decoded: the beech stump, snag and log draw from the V2 asset pack (${dwBatches.length} batches, never a Pass 2 TREES texture); living beech hidden (no flash)`);
  mid.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const ready = G1.buildStandScene(dwFrame, { ...shared, assets });
  const leaf = assets.modelFor(BEECH, 'mature', 0).primitives.find((p) => p.texture === 'beech-foliage').material;
  const oakLeaf = assets.modelFor('sessile-oak', 'mature', 0).primitives.find((p) => p.texture === 'sessile-oak-foliage').material;
  ok(ready.beech.draws === 'pass2' && ready.species.find((s) => s.speciesId === BEECH).renderPath === 'asset' && ready.counts.assetStumps === 1 && ready.counts.assetLogs === 1 &&
    leaf.normalMap && leaf.normalMap.name === 'asset:trees:beech-foliage-normal' && leaf.normalScale.x === 1 && leaf.map.name === 'asset:trees:beech-foliage' &&
    !oakLeaf.normalMap && assets.modelFor(BEECH, 'edge', 2).primitives.find((p) => p.texture === 'beech-foliage').material === leaf,
    'once the TREES images decode, living beech draws Pass 2 (one leaf material with the leaf atlas + its normal map for every form / LOD), the deadwood is unchanged, and the oak leaves stay without a normal map');
  ready.dispose();
  await mocks.release('packs');
  await mocks.release('paths');
  assets.dispose();
  shared.dispose();
}

// ---- E2. Mounted adapter: beech diagnostics follow the cold mount (hidden -> Pass 2) and report the drawn tier --------------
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
  globalThis.__BeechFakeRenderer = FakeRenderer;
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
        source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__BeechFakeRenderer(')
          .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
      };
    },
  });
  globalThis.window = { ...evt, devicePixelRatio: 1 };
  globalThis.document = { ...evt, createElement: element, getElementById: () => null };
  globalThis.getComputedStyle = (x) => x.style;
  const mocks = installMockImages(() => 'hold');
  const A = await import(adapterUrl + '?case=beech-adapter');
  const a = A.createView25dRenderer();
  const edgeFrame = { ...dwFrame, visibleAreas: [{ ...dwArea, items: [...dwArea.items, beechItem('BCH-DW-E1', 1.5, 20)] }] };
  a.mount(element(), { initialFrame: edgeFrame });
  const q0 = A.getActiveView25dDiagnostics();
  await mocks.release('core');
  await mocks.release('pine');
  const q1 = A.getActiveView25dDiagnostics();
  const beechDw = q1.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):beech:/.test(m.name));
  ok(q0.beech && q0.beech.draws === 'hidden' && q1.beech.draws === 'hidden' && q1.assets.trees.state === 'pending' && beechDw.length >= 3 &&
    q1.counts.assetStumps === 1 && q1.counts.assetSnags === 1 && q1.counts.assetLogs === 1,
    `mounted adapter: diagnostics.beech reports the living beech hidden while TREES is pending; its stump / snag / log already drawn from V2 (${beechDw.length} batches)`);
  await mocks.release('trees');
  const q2 = A.getActiveView25dDiagnostics();
  const tierI = q2.assetTierOf('BCH-DW-L1');
  const tierE = q2.assetTierOf('BCH-DW-E1');
  ok(q2.beech.draws === 'pass2' && q2.beech.forms.interior === 1 && q2.beech.forms.edge === 1 && q2.beech.forms.open === 0 && q2.assets.trees.beech.draws === 'pass2' &&
    tierI && tierI.speciesId === BEECH && tierI.growthForm === 'interior' && tierI.source === PINS.interior[tierI.lod][0] &&
    tierE && tierE.growthForm === 'edge' && tierE.source === PINS.edge[tierE.lod][0] && tierE.sourceSha256 === PINS.edge[tierE.lod][3],
    `mounted adapter: once TREES settles diagnostics.beech reports Pass 2 (forms ${JSON.stringify(q2.beech.forms)}) and the drawn tiers ${JSON.stringify(tierI)} / ${JSON.stringify(tierE)}`);
  a.destroy();
  await mocks.release('packs');
  await mocks.release('paths');
  delete globalThis.Image;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.getComputedStyle;
}

// ---- F. A TREES texture failure falls back to the V2 living beech -----------------------------------------------------------
{
  const G2 = await import(geometryUrl + '?case=beech-trees-fail');
  const shared = G2.createSharedPrimitives();
  globalThis.document = {};
  installMockImages((group) => (group === 'trees' ? 'fail' : group === 'packs' ? 'hold' : 'load'));
  let assets;
  try { assets = G2.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  await Promise.all([assets.whenCoreReady, assets.whenTreesReady]);
  const failBuilt = G2.buildStandScene(standFrame, { ...shared, assets });
  const beechTiers = failBuilt.assetLayer.stats().tiers.filter((t) => t.speciesId === BEECH);
  const diag = assets.diagnostics();
  ok(assets.treesState === 'failed' && diag.trees.beech.draws === 'v2-fallback' && failBuilt.beech.draws === 'v2-fallback' &&
    failBuilt.beech.forms.edge === 0 && failBuilt.beech.forms.open === 0 && failBuilt.beech.forms.interior === 0 &&
    assets.modelFor(BEECH, 'edge', 0) === null && assets.modelFor(BEECH, 'open', 0) === null &&
    beechTiers.length > 0 && beechTiers.every((t) => t.growthForm === null && !String(t.source).startsWith('exports/glb/')) &&
    failBuilt.assetLayer.records.filter((r) => r.speciesId === BEECH).every((r) => ART.includes(r.variant) && r.edgeFacing === null) &&
    failBuilt.species.find((s) => s.speciesId === BEECH).assetSource === 'v2',
    `a TREES texture failure falls back to the V2 living beech (no growth forms, no facing, sources ${[...new Set(beechTiers.map((t) => t.source))].join(', ')})`);
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

prims.dispose();
console.log(`BEECH-PASS2 PASS: ${passed} assertions`);
