#!/usr/bin/env node
// U27 — Sitka spruce Pass 5 in the Angled 2.5D stand view (task view25d-sitka-pass5-20261210). Fast deterministic Node checks
// (mock Image, fake WebGL renderer; no browser, no GPU):
//   A. CLOSE-UP ONLY (2026-12-11): the three Pass 5 LOD0 models decode with the task packet's exact pins, byte sizes, per-node
//      triangle counts and per-form reference dims (measured p95 crown radii); the LOD1 / LOD2 files (incl. the 120-triangle
//      impostor and its atlases) are verified-only, never shipped; the texture set is shared once; the oak Pass 2 R2 LOD0 models
//      decode exactly as on the base commit 66d0efe3 (beech Pass 2 replaced the
//      pilot beech in view25d-beech-pass2-20261211, now the single Pass 3 model; its checks live in U29 test-beech-single-lod0.mjs; the oak's in U28);
//   B. all three growth forms are drawn; edge-form trees face their open side (+X) out of the rack with a bounded, varied yaw;
//   C. no LOD switching: a large tree panned partly (or fully) past the viewport edge keeps its single LOD0 model, the stand's
//      updateLod re-buckets only the workshop snags, and there is no impostor trunk stub any more;
//   D. deadwood keeps drawing from the V2 asset pack while the TREES textures are pending (stand build and mounted adapter);
//   E. picking and diagnostics report the drawn Sitka tier (growth form, LOD0, source GLB, texture groups); no impostor material
//      exists for the crown transparency toggle to reach;
//   F. a TREES texture failure falls back cleanly to the V2 living Sitka (deadwood, ground and CORE unaffected); CORE + TREES
//      failing restores the procedural safety net;
//   G. (Repair 1, B1) Sitka deadwood gates only on its own V2 textures: the cold first mounted frame draws no procedural Sitka
//      deadwood while they are pending; V2 deadwood appears once they decode even with a ground image held, and stays V2 when
//      that ground image fails; a genuine failure of the V2 deadwood textures takes the explicit procedural fallback; the
//      workshop deadwood pack still takes precedence once ready.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import { Matrix4, OrthographicCamera, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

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
const SITKA = 'sitka-spruce';
const VARIANTS = ['mature', 'dominant', 'suppressed'];
const FORM = { mature: 'interior', dominant: 'edge', suppressed: 'open' };

// Task packet section 4 (verified against the workshop SHA256SUMS): file, triangles, bytes, SHA-256 per form x LOD.
const PACKET = {
  interior: [
    ['exports/sitka-spruce-mature-lod0.glb', 10326, 3404204, 'ef8dce5b27d718d9e1b57d7a914f3811e5c3fc8138f571872cd72172718df24b'],
    ['exports/sitka-spruce-mature-lod1.glb', 3280, 2860300, '2ff6b9a324045aa54129c0f2891a87c7b265794c2523bdc3cb18d947dea0cc2d'],
    ['exports/sitka-spruce-mature-lod2.glb', 120, 2413952, '75e994014c78defe62ac8c05f6281ae8fbfb38b11a4218e65f359a842b50f64a'],
  ],
  edge: [
    ['exports/sitka-spruce-mature-edge-lod0.glb', 10226, 3394280, '5e6c9d9be1ff9a8a1aa55d6415228ab3fff147075a62b91d8c0828ebe26c0b29'],
    ['exports/sitka-spruce-mature-edge-lod1.glb', 3240, 2850020, '828d5640fd563d3cd4f017e439af6d190451bdd465fa0ff0f2a8e86408497f4a'],
    ['exports/sitka-spruce-mature-edge-lod2.glb', 120, 2639452, '965ae9b821b826213139e671fe96fbb0dbe57dda478efbf598ad9ddc8a619e36'],
  ],
  open: [
    ['exports/sitka-spruce-mature-open-lod0.glb', 10404, 3409328, '871f9375b519a5a8fe2ff0c8e49840765aa346d1f201823ea39a10b18e211a54'],
    ['exports/sitka-spruce-mature-open-lod1.glb', 3252, 2847772, 'd31947a206c795cb809e9d26229fa046e4aa4591d8157aea0b9712ef2d2beb45'],
    ['exports/sitka-spruce-mature-open-lod2.glb', 120, 2555904, '47f08ee22c6cb4ebe949e3fe188c5977de480c22d384e7d91d79d8095a0cb4db'],
  ],
};
// Workshop manifest per-node triangles (Trunk, Crown) of the nine files.
const NODE_TRIS = {
  interior: [[764, 9562], [426, 2854], [16, 104]],
  edge: [[818, 9408], [234, 3006], [16, 104]],
  open: [[382, 10022], [204, 3048], [16, 104]],
};
const REF = {
  interior: { heightM: 22.0, dbhM: 0.34, crownBaseM: 8.0, crownRadiusM: 2.85 },
  edge: { heightM: 22.0, dbhM: 0.38, crownBaseM: 1.7, crownRadiusM: 3.99 },
  open: { heightM: 20.0, dbhM: 0.50, crownBaseM: 1.1, crownRadiusM: 4.24 },
};
const ATLAS = {
  'sitka-spruce-impostor-interior': [1634908, '291521a72b940e6243a5cb5c66f8c9aa165b824ac69e666435e10cdd0f8ec318'],
  'sitka-spruce-impostor-edge': [1860340, 'b6d630d914623580c8d8d7e1d1f31aede541e49225a6b413e6015da0d1b1a2f4'],
  'sitka-spruce-impostor-open': [1776802, '29fe3d892e7dcc3453010a53f7efc57406b3dc0bb8d3cb0501ddc7531c9d2a52'],
};
// Decoded oak Pass 2 R2 TREES models on the base commit 66d0efe3 (digest of every primitive's arrays + fields): the beech Pass 2
// repack must leave them unchanged. The pilot-beech entries pinned here before were removed when beech Pass 2 replaced the pilot
// beech (view25d-beech-pass2-20261211; U29 pins the Sitka and oak digests again).
const OAK_BASE = {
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

// data: URI lengths of each texture group (classifies mock Image loads).
const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const TREES_LENS = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map(uriLen));
const PINE_LENS = new Set(prov('pine-provenance.json').embeddedTextures.map(uriLen));
const PACK_LENS = new Set(['deadwood-provenance.json', 'regen-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => t.base64Bytes)));
const PATHS_LENS = new Set(prov('paths-road-provenance.json').embeddedTextures.map(uriLen));
assert.equal(TREES_LENS.size, 9, 'the 9 embedded TREES textures have distinct data: URI lengths (14 with the LOD2 atlases)');
assert.ok([...TREES_LENS].every((n) => !PINE_LENS.has(n) && !PACK_LENS.has(n) && !PATHS_LENS.has(n)), 'TREES URI lengths collide with no other group');
const groupOf = (src) => (TREES_LENS.has(src.length) ? 'trees' : PINE_LENS.has(src.length) ? 'pine' : PACK_LENS.has(src.length) ? 'packs'
  : PATHS_LENS.has(src.length) ? 'paths' : 'core');

// CORE images (V2 block + ground block) by content: SHA-256 of the decoded data: URI bytes -> texture key (B1 tests hold or fail
// individual V2 / ground images).
const CORE_KEY_BY_SHA = new Map(['provenance.json', 'ground-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => [t.sha256, t.key])));
const GROUND_KEYS = new Set(prov('ground-provenance.json').embeddedTextures.map((t) => t.key));
const coreKeyOf = (src) => CORE_KEY_BY_SHA.get(createHash('sha256').update(Buffer.from(src.slice(src.indexOf(',') + 1), 'base64')).digest('hex')) || null;

// Mock Image: decide(group, coreKey) -> 'load' | 'fail' | 'hold' or { how: 'hold', park: '<parking group>' }; held completions
// run on release(parkingGroup, outcome = 'load' | 'fail'). coreKey is the texture key of a CORE image (null for other groups).
function installMockImages(decide) {
  const parked = { core: [], trees: [], pine: [], packs: [], paths: [] };
  const loadedCoreKeys = [];
  class MockImage {
    constructor() { this.onload = null; this.onerror = null; this.width = 1024; this.height = 1024; this._src = ''; }
    get src() { return this._src; }
    set src(v) {
      this._src = v;
      const group = groupOf(v);
      const key = group === 'core' ? coreKeyOf(v) : null;
      if (key) loadedCoreKeys.push(key);
      const d = decide(group, key);
      const how = typeof d === 'string' ? d : d.how;
      const park = typeof d === 'string' ? group : d.park;
      const done = (outcome) => (outcome === 'fail' ? this.onerror && this.onerror(new Error('mock decode error')) : this.onload && this.onload());
      if (how === 'hold') (parked[park] = parked[park] || []).push(done); else queueMicrotask(() => done(how));
    }
    decode() { return Promise.resolve(); }
  }
  globalThis.Image = MockImage;
  return {
    parked, loadedCoreKeys,
    release: async (group, outcome = 'load') => { for (const f of (parked[group] || []).splice(0)) f(outcome); for (let i = 0; i < 6; i++) await flush(); },
  };
}

const G = await import(geometryUrl);

// Tree ids whose display hash picks a given Sitka art variant (vh % 3: 0 mature, 1 dominant, 2 suppressed).
const idsForVariant = (variantIndex, count, prefix) => {
  const out = [];
  for (let n = 1; out.length < count && n < 100000; n += 1) {
    const id = prefix + String(n).padStart(5, '0');
    if (G.visualHash(id) % 3 === variantIndex) out.push(id);
  }
  return out;
};

// ---- A. Pass 5 payload: LOD0 only (LOD1 / LOD2 verified, not shipped), pins, triangles, references, textures --------------
const trees = G.decodeTreesPayload();
let lodChecks = 0;
for (const [variant, form] of Object.entries(FORM)) {
  const m = trees.models[`${SITKA}:${variant}:0`];
  const [file, tris, bytes, pin] = PACKET[form][0];
  const stat = treesProv.embeddedModels.find((s) => s.key === `${SITKA}:${variant}:0`);
  assert.equal(m.source, file, form + ' lod0 source');
  assert.equal(m.sourceSha256, pin, form + ' lod0 pin');
  assert.equal(m.triangles, tris, form + ' lod0 triangles');
  assert.deepEqual([stat.triangles.Trunk, stat.triangles.Crown], NODE_TRIS[form][0], form + ' lod0 Trunk / Crown triangles');
  assert.equal(stat.bytes, bytes, form + ' lod0 bytes');
  assert.equal(treesProv.sitkaPass5.forms[form].files.lod0.bytes, bytes, form + ' lod0 provenance bytes');
  assert.deepEqual({ ...m.reference }, REF[form], form + ' lod0 reference');
  assert.equal(m.growthForm, form, form + ' lod0 growth form');
  assert.equal(m.impostor, false, form + ' lod0 is not an impostor');
  for (const lod of [1, 2]) {
    assert.equal(trees.models[`${SITKA}:${variant}:${lod}`], undefined, form + ' lod' + lod + ' is not shipped');
    const ns = treesProv.sitkaPass5.forms[form].files.notShipped['lod' + lod];
    assert.ok(ns.file === PACKET[form][lod][0] && ns.sha256 === PACKET[form][lod][3], form + ' lod' + lod + ' still pinned (verified input)');
    assert.equal(treesProv.source.glbSha256[PACKET[form][lod][0]], PACKET[form][lod][3], form + ' lod' + lod + ' pin kept');
  }
  lodChecks += 1;
}
ok(lodChecks === 3 && Object.keys(treesProv.source.glbSha256).filter((f) => f.includes('sitka')).length === 9 &&
  !Object.keys(treesProv.source.glbSha256).some((f) => f.includes('master')) && treesProv.embeddedModels.filter((m) => m.key.startsWith(SITKA)).length === 3,
  'the three Pass 5 LOD0 models decode with the task packet pins, byte sizes, per-node triangle counts (Trunk / Crown) and per-form reference dims; the six LOD1 / LOD2 files are verified-only (pins kept, not shipped); no master GLB');
ok(Object.values(REF).map((r) => r.crownRadiusM).join('/') === '2.85/3.99/4.24' &&
  Object.entries(treesProv.sitkaPass5.forms).every(([form, f]) => f.reference.crownRadiusM === f.visibleCrownRadiusMaster.p95 && f.reference.crownRadiusM === REF[form].crownRadiusM) &&
  JSON.stringify(trees.models[`${SITKA}:mature:0`].reference) !== JSON.stringify(trees.models[`${SITKA}:dominant:0`].reference),
  'per-form reference crownRadiusM is the measured p95 visible crown radius (interior 2.85 / edge 3.99 / open 4.24 m), applied per form');
{
  const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
  const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
  const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
  ok(!Object.keys(meta.materials).some((k) => /impostor/.test(k)) && !('impostorLod' in meta.sitka) &&
    meta.materials['sitka-spruce-branch'].texture === 'sitka-spruce-bark' && meta.materials['sitka-spruce-bark'].normalScale === 3.2 &&
    meta.materials['sitka-spruce-branch'].normalScale === 2 && meta.materials['sitka-spruce-foliage'].alphaCutoff === 0.45 &&
    VARIANTS.every((v) => meta.sitka.formOfVariant[v] === FORM[v]) && Object.keys(meta.sitka.formOfVariant).length === 3 && meta.sitka.edgeOpenSide === '+X',
    'no Sitka impostor material or impostor LOD in the payload; trunk bark 3.2 / branch 2.0 on the bark maps, needles cut at 0.45; form map and +X open side unchanged');
}
ok(Object.keys(ATLAS).every((k) => !treesProv.embeddedTextures.some((e) => e.key === k) && !trees.textureKeys.includes(k) &&
  treesProv.closeUpOnly.droppedTextures.includes(k)) &&
  treesProv.embeddedTextures.find((t) => t.key === 'sitka-spruce-foliage').sha256 === 'ed8c3c3f1c0cb0ece2d4c7a485ce44363d0ece485c8c6856e0701edf96f17278' &&
  treesProv.embeddedTextures.every((t) => (t.embedded ? 1 : 0) + (t.sharedWith ? 1 : 0) === 1) &&
  new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === treesProv.embeddedTextures.length,
  'textures embedded once each (zero duplication): the Pass 5 needle atlas and bark; the bark normal shared with pine; the three impostor atlases are no longer shipped');
const OAK_LOD0 = Object.entries(OAK_BASE).filter(([k]) => k.endsWith(':0'));
ok(OAK_LOD0.length === 4 && OAK_LOD0.every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.keys(OAK_BASE).filter((k) => !k.endsWith(':0')).every((k) => trees.models[k] === undefined),
  'the 4 oak Pass 2 LOD0 TREES model keys decode exactly as on the base commit 66d0efe3 (every vertex / index / colour array, reference, source and material field); their LOD1 / LOD2 keys are gone');
// The edge form's open side really is glTF +X: its crown reaches much further along +X than along -X; the interior form is centred.
const reach = (m, sign) => Math.max(...m.primitives.filter((p) => p.node === 'Crown').map((p) => {
  let best = 0;
  for (let i = 0; i < p.position.length; i += 3) best = Math.max(best, sign * p.position[i]);
  return best;
}));
const edge0 = trees.models[`${SITKA}:dominant:0`];
const interior0 = trees.models[`${SITKA}:mature:0`];
ok(reach(edge0, 1) - reach(edge0, -1) > 1.0 && Math.abs(reach(interior0, 1) - reach(interior0, -1)) < 0.3,
  `the edge model's open side is +X (crown +X reach ${reach(edge0, 1).toFixed(2)} m vs -X ${reach(edge0, -1).toFixed(2)} m; interior ${reach(interior0, 1).toFixed(2)} / ${reach(interior0, -1).toFixed(2)} m)`);

// ---- B. All three forms drawn; edge trees face out of the rack with a bounded, varied yaw -----------------------------------
const SIDE = 60;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const sitkaItem = (treeId, x, z, extra = {}) => ({ treeId, u: x, v: SIDE - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, crownBaseM: 6, radiusM: 2.4,
  status: 'Living', isCrop: false, speciesId: SITKA, standsAsSnag: false, decayStageIndex: -1, ...extra });
const formIds = { mature: idsForVariant(0, 8, 'S5-I-'), dominant: idsForVariant(1, 16, 'S5-E-'), suppressed: idsForVariant(2, 8, 'S5-O-') };
const standItems = [];
// Edge-form trees along all four sides (and two near corners), interior / open trees across the middle.
const edgeSpots = [[2, 30], [58, 30], [30, 2], [30, 58], [2, 12], [58, 48], [12, 2], [48, 58], [3, 3], [57, 57], [20, 30], [40, 30], [30, 20], [30, 40], [6, 50], [54, 10]];
formIds.dominant.forEach((id, k) => standItems.push(sitkaItem(id, edgeSpots[k][0], edgeSpots[k][1])));
formIds.mature.forEach((id, k) => standItems.push(sitkaItem(id, 15 + k * 4, 22)));
formIds.suppressed.forEach((id, k) => standItems.push(sitkaItem(id, 15 + k * 4, 38)));
const standArea = { areaId: 'MA-S5', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: standItems };
const standFrame = { areaId: 'MA-S5', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [standArea] };
const prims = G.createSharedPrimitives();
const built = G.buildStandScene(standFrame, prims);
const layer = built.assetLayer;
const recOf = (id) => layer.records.find((r) => r.treeId === id);
const st = layer.stats();
ok(['interior', 'edge', 'open'].every((f) => st.tiers.some((t) => t.speciesId === SITKA && t.growthForm === f && t.trees > 0)) &&
  built.sitka.forms.interior === 8 && built.sitka.forms.edge === 16 && built.sitka.forms.open === 8 && built.sitka.draws === 'pass5' &&
  standItems.every((it) => recOf(it.treeId).growthForm === FORM[recOf(it.treeId).variant]),
  `all three growth forms are drawn (tiers ${st.tiers.filter((t) => t.speciesId === SITKA).map((t) => t.growthForm + ':lod' + t.lod + 'x' + t.trees).join(', ')}); art variant -> form mapping mature / dominant / suppressed = interior / edge / open`);
// World direction of the model's +X axis: trunk matrix column 0 (scene x, z) -> world (xM, zM) = (x, -z).
const plusX = (rec) => { const m = rec.trunkMatrix; const l = Math.hypot(m[0], m[2]); return [m[0] / l, -m[2] / l]; };
let worstDev = 0;
const jitters = [];
for (const id of formIds.dominant) {
  const rec = recOf(id);
  const item = standItems.find((it) => it.treeId === id);
  const edge = G.nearestRackEdge(polygon, item.xM, item.zM);
  const [dx, dz] = plusX(rec);
  const dev = Math.acos(Math.max(-1, Math.min(1, dx * edge.nx + dz * edge.nz)));
  worstDev = Math.max(worstDev, dev);
  // The open side looks across the nearest boundary: a step along +X past that boundary leaves the rack.
  const step = edge.distM + 1.5;
  assert.ok(!pointInRect(item.xM + dx * step, item.zM + dz * step), id + ' +X points out of the rack');
  jitters.push(rec.edgeFacing.jitterRad);
  assert.ok(Math.abs(rec.dims.yaw - rec.edgeFacing.yaw) < 1e-12 && Math.abs(rec.edgeFacing.jitterRad) <= G.SITKA_EDGE_YAW_JITTER_RAD + 1e-12, id + ' bounded yaw');
}
function pointInRect(x, z) { return x > 0 && x < SIDE && z > 0 && z < SIDE; }
const lean = Math.PI / 90; // the display lean (<= 2 degrees) tilts the stem slightly; +X stays within jitter + lean
const spread = Math.max(...jitters) - Math.min(...jitters);
ok(worstDev <= G.SITKA_EDGE_YAW_JITTER_RAD + lean + 1e-6 && spread > G.SITKA_EDGE_YAW_JITTER_RAD * 0.5 && new Set(jitters.map((j) => j.toFixed(6))).size === jitters.length &&
  built.sitka.edgeFacing.length === 16 && built.sitka.edgeWithoutPolygon === 0,
  `16 edge-form trees face +X out of the rack along the nearest boundary normal (worst deviation ${(worstDev * 180 / Math.PI).toFixed(2)} deg <= ${(G.SITKA_EDGE_YAW_JITTER_RAD * 180 / Math.PI).toFixed(0)} deg variation + 2 deg lean), each with its own subtle yaw variation (spread ${(spread * 180 / Math.PI).toFixed(1)} deg)`);
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
ok([...formIds.mature, ...formIds.suppressed].every((id) => Math.abs(recOf(id).dims.yaw - displayYaw(id)) < 1e-12 && recOf(id).edgeFacing === null),
  'interior and open-grown trees keep their display-hash yaw (no preferred facing)');

// ---- C. No LOD switching: one LOD0 model per tree wherever the camera is; no impostor trunk stub ---------------------------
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
  const R = 4.2;
  const half = 14;
  const bigIds = idsForVariant(0, 2, 'S5-BIG-I-');
  const panArea = { areaId: 'MA-PAN', extent: { minXM: 60, minZM: 60, sideM: 200 },
    polygon: [{ xm: 60, zm: 60 }, { xm: 260, zm: 60 }, { xm: 260, zm: 260 }, { xm: 60, zm: 260 }], groundElevations: [], planted: [], deadwoodLogs: [],
    items: bigIds.map((id, k) => sitkaItem(id, 160, 100 + k * 40, { radiusM: R, heightM: 22, crownBaseM: 8, dbhCm: 40 })) };
  const panBuilt = G.buildStandScene({ areaId: 'MA-PAN', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [panArea] }, prims);
  const al = panBuilt.assetLayer;
  ok(['updateLod', 'setUniformLod', 'lodOf'].every((k) => !(k in al)) && G.ASSET_LOD_RULES === undefined && G.ASSET_LOD_SCREEN_PAD_M === undefined &&
    G.impostorStubTransform === undefined && G.ASSET_TREE_LOD === 0,
    'the asset tree layer has no LOD switch (no updateLod / setUniformLod / lodOf, no LOD rules, no impostor stub transform): ASSET_TREE_LOD = 0');
  const updatesBefore = al.stats().updates;
  const instancesBefore = al.meshes.map((m) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(','));
  // A partly panned view (crown centre past the old radius + 1 m margin), one fully in view and one far off screen.
  const rec0 = al.records[0];
  for (const view of [viewOf(rec0.cx - (R + 1) - 0.3 - half, 100, half), viewOf(rec0.cx, 100, half), viewOf(rec0.cx - 200, 100, half), viewOf(rec0.cx, 100, 2)]) {
    panBuilt.updateLod(view); // the stand's updateLod: workshop snags only
    assert.ok(bigIds.every((id) => al.tierOf(id).lod === 0 && al.tierOf(id).impostor === false && al.tierOf(id).source === PACKET.interior[0][0]));
  }
  ok(al.stats().updates === updatesBefore && al.meshes.every((m, i) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',') === instancesBefore[i]),
    'panning partly past the edge, fully into view, far off screen or zoomed right in: every Sitka keeps its LOD0 model and the stand\'s updateLod never rewrites the tree instances (no pop, no swap)');
  panBuilt.dispose();
}
// No impostor trunk stub any more: every record draws the engine trunk transform (assetTreeTransforms) in its LOD0 batch.
{
  const stubIds = { mature: idsForVariant(0, 1, 'S5-STUB-I-')[0], dominant: idsForVariant(1, 1, 'S5-STUB-E-')[0], suppressed: idsForVariant(2, 1, 'S5-STUB-O-')[0] };
  const stubArea = { ...standArea, areaId: 'MA-STUB', items: VARIANTS.map((v, k) => sitkaItem(stubIds[v], 15 + k * 15, 30, { heightM: 18, crownBaseM: 12, radiusM: 3, dbhCm: 32 })) };
  const stubBuilt = G.buildStandScene({ ...standFrame, areaId: 'MA-STUB', visibleAreas: [stubArea] }, prims);
  const stubLayer = stubBuilt.assetLayer;
  const trunkMatrixOf = (variant) => {
    const mesh = stubLayer.meshes.find((m) => m.userData.speciesId === SITKA && m.userData.variant === variant && m.userData.node === 'Trunk');
    return Array.from(mesh.instanceMatrix.array.slice(0, 16));
  };
  ok(stubLayer.records.every((r) => !('impostorTrunkMatrix' in r)) && !('impostorStubsLengthened' in stubBuilt.sitka) &&
    VARIANTS.every((v) => trunkMatrixOf(v).every((x, k) => Math.abs(x - stubLayer.records.find((r) => r.variant === v).trunkMatrix[k]) < 1e-6)),
    'with a high engine crown base every Sitka form draws the unchanged engine trunk transform at LOD0 (no impostor stub to lengthen)');
  stubBuilt.dispose();
}

// ---- E. Picking and diagnostics report the drawn Sitka tier (LOD0, the only tier) ---------------------------------------
const edgeId = formIds.dominant[0];
const edgeItem = standItems.find((it) => it.treeId === edgeId);
const ray = new Raycaster(new Vector3(edgeItem.xM, 60, -edgeItem.zM), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
const tier0 = pick ? layer.tierOf(pick.treeId) : null;
const drawnEdge = layer.meshes.filter((m) => m.visible && m.userData.speciesId === SITKA && m.userData.growthForm === 'edge');
ok(pick && pick.treeId === edgeId && tier0.growthForm === 'edge' && tier0.lod === 0 && tier0.impostor === false &&
  tier0.source === 'exports/sitka-spruce-mature-edge-lod0.glb' && tier0.sourceSha256 === PACKET.edge[0][3] &&
  drawnEdge.length > 0 && drawnEdge.every((m) => m.userData.lod === 0 && m.userData.source === tier0.source && m.userData.impostor === false) &&
  layer.stats().sitka.byForm.edge === 16 && !('impostorTrees' in layer.stats().sitka),
  `picking an edge-form tree (pick proxy hit) reports its drawn tier (edge LOD0 GLB, never an impostor): ${JSON.stringify(tier0)}; stats.sitka.byForm counts per form`);
const d = prims.assets.diagnostics();
ok(d.trees.state === 'ready' && d.trees.sitka.draws === 'pass5' && d.livingDrawSource[SITKA] === 'trees' &&
  Object.entries(d.trees.sitka.forms).every(([form, f]) => f.model.lod === 0 && f.model.source === PACKET[form][0][0] && f.model.sourceSha256 === PACKET[form][0][3] &&
    f.model.triangles === PACKET[form][0][1] && f.model.impostor === false && !('lods' in f)) &&
  d.trees.sitka.textures.length === 3 && d.trees.sitka.textures.find((t) => t.key === 'sitka-spruce-bark-normal').group === 'pine' &&
  !d.trees.materials.some((m) => /impostor/.test(m.name)) && d.treeLod === 0 &&
  (built.sitka.textureGroups.core === 'none' || (built.sitka.textureGroups.core === 'ready' && built.sitka.textureGroups.trees === 'ready')),
  `asset diagnostics report the Sitka tier source per form (LOD0 pins, triangles), texture groups and no impostor material (draws=${d.trees.sitka.draws})`);
prims.setCrownOpacity(true);
const cutouts = prims.assets.foliageMaterials;
const reduced = !cutouts.some((m) => /impostor/.test(m.name)) && cutouts.every((m) => m.transparent && m.opacity < 1 && Math.abs(m.alphaTest - 0.45 * m.opacity) < 1e-12 && !m.depthWrite);
prims.setCrownOpacity(false);
ok(reduced && cutouts.every((m) => !m.transparent && m.opacity === 1 && m.alphaTest === 0.45 && m.depthWrite),
  'the Crown Transparency toggle reaches every crown cut-out (no impostor / crown-shell materials any more; alphaTest scales with opacity) and restores 0.45 exactly');
built.dispose();
prims.dispose();

// ---- D. Deadwood keeps drawing from the V2 asset pack while the TREES textures are pending ---------------------------------
const dwArea = {
  areaId: 'MA-DW', extent: { minXM: 0, minZM: 0, sideM: 40 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }], groundElevations: [], planted: [],
  items: [sitkaItem('MA-DW-L1', 10, 10), sitkaItem('MA-DW-L2', 20, 10), sitkaItem('MA-DW-F1', 10, 25, { status: 'Felled' }),
    sitkaItem('MA-DW-D1', 20, 25, { status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1 }),
    { ...sitkaItem('MA-DW-O1', 30, 10), speciesId: 'sessile-oak' }],
  deadwoodLogs: [{ deadwoodId: 'MA-DW-W1', u: 30, v: 15, xM: 30, zM: 25, dbhCm: 30, heightM: 18, lengthM: 18, speciesId: SITKA, decayStageIndex: 1, windBearing: 90 }],
};
const dwFrame = { areaId: 'MA-DW', sceneRevision: 1, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [dwArea] };
{
  const G1 = await import(geometryUrl + '?case=trees-pending');
  const shared = G1.createSharedPrimitives();
  globalThis.document = {};
  const mocks = installMockImages((group) => (group === 'trees' || group === 'packs' ? 'hold' : 'load'));
  let assets;
  try { assets = G1.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  await assets.whenCoreReady;
  await assets.whenPineReady;
  const primsD = { ...shared, assets };
  const pendingBuilt = G1.buildStandScene(dwFrame, primsD);
  const stumpMesh = pendingBuilt.meshes.find((m) => m.name.startsWith('stump-fresh:sitka-spruce:'));
  const v2Stump = assets.deadwoodFor(SITKA, 'stump-fresh');
  ok(assets.ready && assets.treesState === 'pending' && mocks.parked.trees.length === 9 && assets.deadwoodPack.state === 'pending' &&
    pendingBuilt.coreState === 'ready' && pendingBuilt.treesState === 'pending' &&
    pendingBuilt.counts.assetStumps === 1 && pendingBuilt.counts.assetSnags === 1 && pendingBuilt.counts.assetLogs === 1 &&
    pendingBuilt.counts.stumps === 1 && pendingBuilt.counts.snags === 1 && pendingBuilt.counts.fallenLogs === 1 && pendingBuilt.counts.workshopStumps === 0 &&
    !pendingBuilt.meshes.some((m) => m.name === 'stump-body' || m.name === 'snag' || m.name === 'fallen-log') && Boolean(stumpMesh) &&
    v2Stump.primitives.every((p) => p.material.map && p.material.map.image),
    'TREES pending (9 images held), CORE ready: the Sitka stump, snag and fallen log draw from the V2 asset pack on their decoded V2 textures; no procedural stand-in');
  const sitkaSpecies = pendingBuilt.species.find((s) => s.speciesId === SITKA);
  const proxyIds = new Set();
  pendingBuilt.rootGroup.traverse((o) => { if (o.isInstancedMesh && o.name.endsWith(':pick-proxy') && !o.visible) for (const p of o.userData.lookup || []) if (p) proxyIds.add(p.treeId); });
  ok(sitkaSpecies.renderPath === 'hidden' && pendingBuilt.sitka.draws === 'hidden' && !pendingBuilt.assetLayer && proxyIds.has('MA-DW-L1') && proxyIds.has('MA-DW-L2') &&
    pendingBuilt.species.find((s) => s.speciesId === 'sessile-oak').renderPath === 'hidden',
    'meanwhile living Sitka (and oak) are hidden with invisible pick proxies: no V2 or procedural flash before the Pass 5 models');
  pendingBuilt.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const readyBuilt = G1.buildStandScene(dwFrame, primsD);
  ok(assets.treesState === 'ready' && readyBuilt.sitka.draws === 'pass5' && readyBuilt.species.find((s) => s.speciesId === SITKA).renderPath === 'asset' &&
    readyBuilt.counts.assetStumps === 1 && readyBuilt.counts.assetSnags === 1 && readyBuilt.counts.assetLogs === 1,
    'once the TREES images decode, living Sitka draws the Pass 5 models and the deadwood is unchanged (still the V2 asset pack while the workshop pack is pending)');
  readyBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

// Mounted adapter: CORE + pine release first -> one rebuild with V2 deadwood drawn and Sitka hidden; TREES release -> one more.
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
  render(scene) { scene.updateMatrixWorld(true); globalThis.__s5DrawnScene = scene; }
}
globalThis.__S5FakeRenderer = FakeRenderer;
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
      source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__S5FakeRenderer(')
        .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
    };
  },
});
globalThis.window = { ...evt, devicePixelRatio: 1 };
globalThis.document = { ...evt, createElement: element, getElementById: () => null };
globalThis.getComputedStyle = (x) => x.style;
{
  const mocks = installMockImages(() => 'hold');
  const A = await import(adapterUrl + '?case=s5-trees-later');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: dwFrame });
  const q0 = A.getActiveView25dDiagnostics();
  ok(q0.assets.trees.state === 'pending' && mocks.parked.trees.length === 9 && q0.assets.assetRebuilds === 0 && q0.sitka.draws === 'hidden',
    'mounted adapter: cold mount parks the 9 TREES images in their own group; living Sitka hidden, no rebuild yet');
  await mocks.release('core');
  await mocks.release('pine');
  const q1 = A.getActiveView25dDiagnostics();
  const sitkaStumpBatches = q1.meshes.filter((m) => m.name.startsWith('stump-fresh:sitka-spruce:') || m.name.startsWith('snag:sitka-spruce:') ||
    m.name.startsWith('fallen-log:sitka-spruce:'));
  ok(q1.assets.ready && q1.assets.trees.state === 'pending' && q1.assets.assetRebuilds === 2 && q1.sitka.draws === 'hidden' &&
    q1.counts.assetStumps === 1 && q1.counts.assetSnags === 1 && q1.counts.assetLogs === 1 && sitkaStumpBatches.length >= 3 &&
    q1.species.find((s) => s.speciesId === SITKA).renderPath === 'hidden' && q1.shadows.groundTextureSource === 'asset:forest-floor',
    `mounted adapter: CORE + pine settle (2 rebuilds) while TREES is pending: Sitka stump / snag / log drawn from the V2 asset pack (${sitkaStumpBatches.length} batches), ground on its asset texture, living Sitka still hidden`);
  await mocks.release('trees');
  const q2 = A.getActiveView25dDiagnostics();
  const tier = q2.assetTierOf('MA-DW-L1');
  ok(q2.assets.trees.state === 'ready' && q2.assets.assetRebuilds === 3 && q2.sitka.draws === 'pass5' && q2.assets.trees.sitka.draws === 'pass5' &&
    q2.species.find((s) => s.speciesId === SITKA).renderPath === 'asset' && q2.counts.assetStumps === 1 &&
    tier && tier.speciesId === SITKA && FORM[tier.variant] === tier.growthForm && tier.source === PACKET[tier.growthForm][tier.lod][0] &&
    q2.assetTreeSample(5).every((r) => r.speciesId !== SITKA || r.growthForm === FORM[r.variant]),
    `mounted adapter: TREES settling triggers exactly one more rebuild (${q2.assets.assetRebuilds}); living Sitka draws Pass 5; diagnostics report its tier ${JSON.stringify(tier)}`);
  a.destroy();
  await mocks.release('packs');
  await mocks.release('paths');
  delete globalThis.Image;
}

// ---- G. (Repair 1, B1) Sitka deadwood gates on its own V2 textures only ------------------------------------------------------
// Procedural deadwood batches actually drawn (pick proxies excluded).
const PROCEDURAL_DEADWOOD = new Set(['stump-body', 'stump-cap', 'snag', 'fallen-log', 'deadwood-branch']);
const proceduralDeadwood = (q) => q.meshes.filter((m) => PROCEDURAL_DEADWOOD.has(m.name) && m.role !== 'pick-proxy' && m.count > 0).map((m) => m.name);
const v2SitkaDeadwood = (q) => q.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):sitka-spruce:/.test(m.name)).length;
const SITKA_DW_KEYS = ['cut-end', 'sitka-spruce-bark', 'sitka-spruce-bark-normal'];
{
  // One ground image (the rack roughness) is held on its own; every other CORE image waits in 'core' until released.
  const HELD_GROUND = 'sitka-rack-roughness';
  const mocks = installMockImages((group, key) => (group === 'core' && key === HELD_GROUND ? { how: 'hold', park: 'ground' } : 'hold'));
  const A = await import(adapterUrl + '?case=b1-ground-held');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: dwFrame });
  const q0 = A.getActiveView25dDiagnostics();
  const pickProxyIds = (q, name) => (q.meshes.some((m) => m.name === name && m.role === 'pick-proxy' && m.count === 1));
  ok(mocks.loadedCoreKeys.length === 17 && mocks.parked.ground.length === 1 && mocks.parked.core.length === 16 && mocks.parked.trees.length === 9 &&
    JSON.stringify(q0.assets.v2Deadwood[SITKA].textures) === JSON.stringify(SITKA_DW_KEYS) &&
    Object.values(q0.assets.v2Deadwood).every((g) => g.textures.every((k) => !GROUND_KEYS.has(k)) && g.state === 'pending'),
    `Sitka V2 deadwood waits on exactly the textures its stump / snag / log materials sample (${q0.assets.v2Deadwood[SITKA].textures.join(', ')}), no ground image`);
  ok(proceduralDeadwood(q0).length === 0 && v2SitkaDeadwood(q0) === 0 && q0.counts.deadwoodPending === 3 && q0.counts.stumps === 0 &&
    q0.counts.snags === 0 && q0.counts.fallenLogs === 0 && q0.sitka.textureGroups.deadwood === 'pending' && q0.sitka.textureGroups.core === 'pending' &&
    pickProxyIds(q0, 'stump-body:pick-proxy') && pickProxyIds(q0, 'snag:pick-proxy') && q0.assets.assetRebuilds === 0,
    'cold mount, first mounted frame: no procedural Sitka deadwood batch while its V2 textures are pending (stump / snag kept as invisible pick proxies, log not drawn)');
  await mocks.release('core'); // the 11 V2 images and five of six ground images decode; the rack roughness stays held
  const q1 = A.getActiveView25dDiagnostics();
  ok(!q1.assets.ready && !q1.assets.failed && mocks.parked.ground.length === 1 && q1.assets.trees.state === 'pending' &&
    q1.assets.v2Deadwood[SITKA].state === 'ready' && q1.sitka.textureGroups.deadwood === 'ready' && q1.sitka.textureGroups.core === 'pending' &&
    q1.counts.assetStumps === 1 && q1.counts.assetSnags === 1 && q1.counts.assetLogs === 1 && q1.counts.deadwoodPending === 0 &&
    v2SitkaDeadwood(q1) >= 3 && proceduralDeadwood(q1).length === 0 && q1.sitka.draws === 'hidden',
    `one ground image held (CORE pending), TREES pending: the Sitka stump, snag and log draw from the V2 asset pack as soon as their own images decode (${v2SitkaDeadwood(q1)} batches); no procedural stand-in`);
  await mocks.release('ground', 'fail'); // the held ground image now fails: CORE fails, the V2 deadwood images stay usable
  const q2 = A.getActiveView25dDiagnostics();
  ok(q2.assets.failed && /sitka-rack-roughness|embedded texture/.test(q2.assets.error || '') && q2.assets.v2Deadwood[SITKA].state === 'ready' &&
    q2.sitka.textureGroups.core === 'failed' && q2.counts.assetStumps === 1 && q2.counts.assetSnags === 1 && q2.counts.assetLogs === 1 &&
    proceduralDeadwood(q2).length === 0 && q2.assets.trees.state === 'pending',
    `that ground image failing ("${q2.assets.error}") keeps the Sitka deadwood on the V2 asset pack (no procedural stand-in)`);
  await mocks.release('trees');
  const q3 = A.getActiveView25dDiagnostics();
  ok(q3.assets.trees.state === 'ready' && q3.sitka.draws === 'pass5' && q3.counts.assetStumps === 1 && q3.counts.assetLogs === 1 && proceduralDeadwood(q3).length === 0,
    'TREES settling afterwards draws Pass 5 living Sitka; the deadwood stays V2');
  await mocks.release('packs');
  const q4 = A.getActiveView25dDiagnostics();
  ok(q4.assets.deadwoodPack.state === 'ready' && q4.counts.workshopStumps === 1 && q4.counts.workshopSnags === 1 && q4.counts.workshopLogs === 1 &&
    q4.counts.assetStumps === 0 && q4.counts.assetSnags === 0 && q4.counts.assetLogs === 0 && proceduralDeadwood(q4).length === 0,
    'workshop precedence unchanged: once the workshop deadwood pack is ready it replaces the V2 stump, snag and log');
  a.destroy();
  await mocks.release('paths');
  await mocks.release('pine');
  delete globalThis.Image;
}
{
  // A genuine decode failure of a Sitka V2 deadwood texture (its V2 bark): the explicit procedural fallback for Sitka deadwood only.
  const mocks = installMockImages((group, key) => (group === 'core' && key === 'sitka-spruce-bark' ? { how: 'hold', park: 'sitkaBark' }
    : group === 'trees' || group === 'packs' ? 'hold' : 'load'));
  const A = await import(adapterUrl + '?case=b1-deadwood-fail');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: dwFrame });
  for (let i = 0; i < 6; i++) await flush();
  const q0 = A.getActiveView25dDiagnostics();
  ok(mocks.parked.sitkaBark.length === 1 && q0.assets.v2Deadwood[SITKA].state === 'pending' && q0.assets.v2Deadwood['sessile-oak'].state === 'ready' &&
    q0.assets.v2Deadwood.beech.state === 'ready' && proceduralDeadwood(q0).length === 0 && q0.counts.deadwoodPending === 3,
    'while only the Sitka V2 bark is outstanding (oak / beech deadwood groups ready), Sitka deadwood stays hidden, not procedural');
  await mocks.release('sitkaBark', 'fail');
  const q1 = A.getActiveView25dDiagnostics();
  const dw = q1.assets.v2Deadwood[SITKA];
  ok(dw.state === 'failed' && /sitka-spruce-bark/.test(dw.error || '') && q1.sitka.textureGroups.deadwood === 'failed' &&
    q1.counts.assetStumps === 0 && q1.counts.assetSnags === 0 && q1.counts.assetLogs === 0 && q1.counts.deadwoodPending === 0 &&
    q1.counts.stumps === 1 && q1.counts.snags === 1 && q1.counts.fallenLogs === 1 && v2SitkaDeadwood(q1) === 0 &&
    ['stump-body', 'snag', 'fallen-log'].every((n) => proceduralDeadwood(q1).includes(n)) &&
    q1.assets.v2Deadwood['sessile-oak'].state === 'ready' && q1.assets.v2Deadwood.beech.state === 'ready',
    `a genuine Sitka V2 deadwood texture failure ("${dw.error}") takes the explicit procedural fallback (stump-body / snag / fallen-log); oak / beech deadwood groups unaffected`);
  a.destroy();
  await mocks.release('trees');
  await mocks.release('packs');
  delete globalThis.Image;
}

// ---- F. TREES texture failure falls back cleanly; CORE + TREES failure restores the procedural safety net ------------------
// Shared primitives are built WITHOUT an Image decoder (geometry only); the asset primitives under test (and the hedgerow
// primitives that share their oak / beech textures) are built with the mock decoder.
const fakeDocument = globalThis.document;
delete globalThis.Image;
{
  const G2 = await import(geometryUrl + '?case=trees-fail');
  const shared = G2.createSharedPrimitives();
  installMockImages((group) => (group === 'trees' ? 'fail' : group === 'packs' ? 'hold' : 'load'));
  let assets;
  let h;
  try {
    assets = G2.createAssetPrimitives();
    h = G2.createHedgerowPrimitives(assets);
  } finally { delete globalThis.Image; }
  const [coreOk, treesOk] = await Promise.all([assets.whenCoreReady, assets.whenTreesReady]);
  const failBuilt = G2.buildStandScene(dwFrame, { ...shared, assets });
  const diag = assets.diagnostics();
  const sitkaTiers = failBuilt.assetLayer ? failBuilt.assetLayer.stats().tiers.filter((t) => t.speciesId === SITKA) : [];
  ok(coreOk === true && treesOk === false && assets.treesState === 'failed' && /embedded texture trees:/.test(diag.trees.error || '') && assets.ready &&
    diag.trees.sitka.draws === 'v2-fallback' && failBuilt.sitka.draws === 'v2-fallback' &&
    failBuilt.species.find((s) => s.speciesId === SITKA).renderPath === 'asset' && failBuilt.species.find((s) => s.speciesId === SITKA).assetSource === 'v2' &&
    sitkaTiers.length > 0 && sitkaTiers.every((t) => t.growthForm === null && !t.impostor && !String(t.source).startsWith('exports/') &&
      Object.values(assets.models).some((m) => m.speciesId === SITKA && m.source === t.source)) &&
    assets.modelFor(SITKA, 'mature').triangles === 11522 && failBuilt.counts.assetStumps === 1 && failBuilt.counts.assetLogs === 1,
    `a TREES texture failure ("${diag.trees.error}") falls back to the V2 living Sitka (11,522-triangle LOD0, no impostor, sources ${[...new Set(sitkaTiers.map((t) => t.source))].join(', ')}) on CORE; deadwood unchanged`);
  const hedgerowOk = await h.whenReady;
  ok(hedgerowOk === false && h.state === 'failed' && /TREES textures unavailable/.test(h.error || ''),
    `the countryside hedgerow oak / beech (which share the realistic textures) fall back to the stylised broadleaf trees ("${h.error}")`);
  failBuilt.dispose();
  h.dispose();
  assets.dispose();
  shared.dispose();
}
{
  const G3 = await import(geometryUrl + '?case=all-fail');
  const shared = G3.createSharedPrimitives();
  installMockImages((group) => (group === 'trees' || group === 'core' ? 'fail' : group === 'packs' ? 'hold' : 'load'));
  let assets;
  try { assets = G3.createAssetPrimitives(); } finally { delete globalThis.Image; }
  await Promise.all([assets.whenCoreReady, assets.whenTreesReady]);
  const procBuilt = G3.buildStandScene(dwFrame, { ...shared, assets });
  ok(assets.failed && assets.treesState === 'failed' && procBuilt.sitka.draws === 'procedural' &&
    procBuilt.species.find((s) => s.speciesId === SITKA).renderPath === 'procedural' && procBuilt.counts.assetStumps === 0 &&
    procBuilt.meshes.some((m) => m.name === 'stump-body') && !procBuilt.assetLayer,
    'CORE and TREES both failing restores the procedural safety net for living Sitka and its deadwood (no asset batch with missing textures)');
  procBuilt.dispose();
  assets.dispose();
  shared.dispose();
}
globalThis.document = fakeDocument;

hook.deregister();
console.log(`SITKA-PASS5 PASS: ${passed} assertions`);
