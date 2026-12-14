#!/usr/bin/env node
// U27 — Sitka spruce Pass 6 in the Angled 2.5D stand view (task view25d-sitka-p6-oak-p4-20261214; supersedes Pass 5).
// Fast deterministic Node checks (mock Image, fake WebGL renderer; no browser, no GPU):
//   A. SINGLE TIER: the three locked Pass 6 GLBs (interior 27,882, edge 30,316, open 36,460 tris) decode at tier 0 with exact
//      manifest pins, byte sizes, per-node triangles and measured reference dims; Pass 5 LOD1 / LOD2 / impostors are retired;
//      all four Lambert PNGs (1k scaly bark + normal, 2k foliage + normal) are deduplicated and embedded ONCE across all 3 forms
//      and all instances, while plate-mr and spray-mr are verified only; linear RGB COLOR_0 preserved; Beech Pass 5 pinned;
//   B. all three growth forms are drawn; edge-form trees face their open side (+X) out of the rack with a bounded, varied yaw;
//      engine heightM / dbhCm / crownBaseM / radiusM drive exact Trunk / Crown transforms;
//   C. no LOD switching: a large tree panned partly / fully past the viewport edge keeps its tier-0 model;
//   D. cold-mount deadwood guard: Sitka stumps / snags / logs draw from their own V2 bark / cut-end textures while TREES textures
//      are pending, never a procedural stand-in;
//   E. picking and diagnostics report the drawn Sitka tier (growth form, tier 0, pass6, source GLB, texture groups); MG-06 crown
//      transparency scales Sitka 0.45 cutoff and restores 0.45 exactly;
//   F. TREES texture failure falls back cleanly to V2 living Sitka; CORE + TREES failing restores procedural safety net;
//   G. (Repair 1, B1) Sitka V2 deadwood gates on its own V2 textures only (unaffected by held/failing ground images).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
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
const SITKA = 'sitka-spruce';
const VARIANTS = ['mature', 'dominant', 'suppressed'];
const FORM = { mature: 'interior', dominant: 'edge', suppressed: 'open' };

// Sitka spruce Pass 6 locked workshop exports (exports/asset-manifest.json & exports/SHA256SUMS.txt).
const PINS = {
  interior: ['exports/sitka-spruce-interior-pass6.glb', 27882, [7208, 20674], 16112772, '01465d7f935f970fe2454e9fee4149785942caac00d2c2b6ca4cbd9ec7bcbac5'],
  edge: ['exports/sitka-spruce-edge-pass6.glb', 30316, [6652, 23664], 16318028, '8c25c94b9966b57958ae64bea1b28092252bf568cb7bfd7742635923e630c38f'],
  open: ['exports/sitka-spruce-open-pass6.glb', 36460, [7592, 28868], 16747576, 'f08c8c91d6164e7103713772e81ec14bcf3a04362efa613c0e93459ad9718eba'],
};
const REF = {
  interior: { heightM: 22.0, dbhM: 0.39222668855121967, crownBaseM: 8.454825424585316, crownRadiusM: 3.333264023972867 },
  edge: { heightM: 22.0, dbhM: 0.4502943915347926, crownBaseM: 1.7883357260658452, crownRadiusM: 4.236278300884675 },
  open: { heightM: 20.0, dbhM: 0.5854623345719586, crownBaseM: 0.3072122310785335, crownRadiusM: 4.98229095428533 },
};
const TEXTURES = {
  'sitka-spruce-bark': ['glb-image:plate-color', 2179412, 'f1107950453c2715fe00f4f8f58301ae95e19f11ecb7009c465a85ba801a3631', 'color', '1024x1024'],
  'sitka-spruce-bark-normal': ['glb-image:plate-normal', 2507521, '3c5c5b1e870980aede9bda340624b40d9a2c930c0e13eb7e7d76e6ed631c0c33', 'normal', '1024x1024'],
  'sitka-spruce-foliage': ['glb-image:spray-color', 4100048, '1dc64d06ca050da5dd578dd44a80de05dcada394fab0ad2dd60fb65df78861e6', 'cutout', '2048x2048'],
  'sitka-spruce-foliage-normal': ['glb-image:spray-normal', 3693086, '7024b5fdb8f7b0d9a4f4e67f1a397dc41a4305eae7fdf8ed7206b2f07f1a3593', 'normal', '2048x2048'],
};
const NOT_EMBEDDED = ['plate-mr', 'spray-mr'];
// European beech Pass 5 digests (view25d-beech-pass5-20261214; the Pass 4 R6 pair is the packer's --beech-pass 4 fallback).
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

// data: URI lengths of each texture group (classifies mock Image loads).
const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const TREES_LENS = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map(uriLen));
const PINE_LENS = new Set(prov('pine-provenance.json').embeddedTextures.map(uriLen));
const PACK_LENS = new Set(['deadwood-provenance.json', 'regen-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => t.base64Bytes)));
const PATHS_LENS = new Set(prov('paths-road-provenance.json').embeddedTextures.map(uriLen));
assert.equal(TREES_LENS.size, 12, 'the 12 embedded TREES textures have distinct data: URI lengths');
assert.ok([...TREES_LENS].every((n) => !PINE_LENS.has(n) && !PACK_LENS.has(n) && !PATHS_LENS.has(n)), 'TREES URI lengths collide with no other group');
const groupOf = (src) => (TREES_LENS.has(src.length) ? 'trees' : PINE_LENS.has(src.length) ? 'pine' : PACK_LENS.has(src.length) ? 'packs'
  : PATHS_LENS.has(src.length) ? 'paths' : 'core');

const CORE_KEY_BY_SHA = new Map(['provenance.json', 'ground-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => [t.sha256, t.key])));
const GROUND_KEYS = new Set(prov('ground-provenance.json').embeddedTextures.map((t) => t.key));
const coreKeyOf = (src) => CORE_KEY_BY_SHA.get(createHash('sha256').update(Buffer.from(src.slice(src.indexOf(',') + 1), 'base64')).digest('hex')) || null;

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
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const treesBlock = geometryText.slice(geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD'), geometryText.indexOf('// ==== END GENERATED TREES PAYLOAD'));
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));

const idsForVariant = (variantIndex, count, prefix) => {
  const out = [];
  for (let n = 1; out.length < count && n < 100000; n += 1) {
    const id = prefix + String(n).padStart(5, '0');
    if (G.visualHash(id) % 3 === variantIndex) out.push(id);
  }
  return out;
};

// ---- A. Pass 6 payload: 3 single-tier GLBs, pins, measured references, deduplicated PNGs, COLOR_0, Beech unchanged -------
const trees = G.decodeTreesPayload();
const s6 = treesProv.sitkaPass6;
let lodChecks = 0;
for (const [variant, form] of Object.entries(FORM)) {
  const m = trees.models[`${SITKA}:${variant}:0`];
  const [file, tris, nodeTris, bytes, pin] = PINS[form];
  const stat = treesProv.embeddedModels.find((s) => s.key === `${SITKA}:${variant}:0`);
  assert.equal(m.source, file, form + ' source');
  assert.equal(m.sourceSha256, pin, form + ' pin');
  assert.equal(m.triangles, tris, form + ' triangles');
  assert.deepEqual([stat.triangles.Trunk, stat.triangles.Crown], nodeTris, form + ' Trunk / Crown triangles');
  assert.equal(stat.bytes, bytes, form + ' bytes');
  assert.equal(s6.forms[form].file.bytes, bytes, form + ' provenance bytes');
  assert.deepEqual({ ...m.reference }, REF[form], form + ' reference');
  assert.equal(m.growthForm, form, form + ' growth form');
  assert.equal(m.impostor, false, form + ' not impostor');
  assert.equal(m.primitives.length, 2, form + ' two primitives (Trunk scales + Crown needles)');
  for (const lod of [1, 2]) assert.equal(trees.models[`${SITKA}:${variant}:${lod}`], undefined, form + ' lod' + lod + ' not shipped');
  // Verify non-uniform linear RGB COLOR_0 preserved from VEC4 uint8 source
  const crown = m.primitives.find((p) => p.node === 'Crown');
  let cMin = Infinity, cMax = -Infinity, cSum = 0;
  for (let i = 0; i < crown.color.length; i += 1) {
    const v = crown.color[i];
    if (v < cMin) cMin = v;
    if (v > cMax) cMax = v;
    cSum += v;
  }
  const cMean = cSum / crown.color.length;
  assert.ok(cMin >= 0 && cMin < 0.1 && cMax > 0.9 && cMean > 0.35 && cMean < 0.55, form + ' linear COLOR_0 preserved');
  lodChecks += 1;
}
ok(lodChecks === 3 && Object.keys(treesProv.source.glbSha256).filter((f) => f.includes('sitka')).length === 3 &&
  !Object.keys(treesProv.source.glbSha256).some((f) => /sitka.*lod[12]\.glb$/.test(f)) &&
  treesProv.embeddedModels.filter((m) => m.key.startsWith(SITKA)).length === 3 && !('sitkaPass5' in treesProv),
  'the three Pass 6 single-tier Sitka GLBs decode with exact pins, bytes, per-node triangles (27,882 / 30,316 / 36,460), measured manifest references and preserved linear COLOR_0; Pass 5 LOD1 / LOD2 retired');

ok(!Object.keys(meta.materials).some((k) => /impostor/.test(k)) && !('impostorLod' in meta.sitka) &&
  meta.sitka.pass === 6 && meta.materials['sitka-spruce-bark'].normalScale === 1.12 &&
  meta.materials['sitka-spruce-foliage'].normalScale === 0.84 && meta.materials['sitka-spruce-foliage'].alphaCutoff === 0.45 &&
  meta.materials['sitka-spruce-foliage'].doubleSided === true && !('sitka-spruce-branch' in meta.materials) &&
  VARIANTS.every((v) => meta.sitka.formOfVariant[v] === FORM[v]) && Object.keys(meta.sitka.formOfVariant).length === 3 && meta.sitka.edgeOpenSide === '+X',
  'Pass 6 materials: sitka-spruce-bark (1.12) and sitka-spruce-foliage (MASK 0.45, double-sided, normal 0.84); no impostor material; form map and +X open side preserved');

const sitkaTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(SITKA + '-'));
ok(sitkaTex.length === 4 && sitkaTex.every((t) => {
  const [file, bytes, pin, role, size] = TEXTURES[t.key];
  return t.embedded && t.file === file && t.bytes === bytes && t.sha256 === pin && t.role === role && t.size === size &&
    t.byteIdenticalToGlbImageIn === 3 && treesProv.source.textureSha256[file] === pin && trees.textureMeta[t.key].uriBytes > 0 &&
    treesBlock.split(JSON.stringify(t.key) + ': { meta:').length - 1 === 1;
}) && new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === 12 &&
  Object.keys(s6.glbImages).length === 6 && Object.values(s6.glbImages).every((im) => im.inFiles.length === 3) &&
  JSON.stringify(s6.notEmbeddedImages) === JSON.stringify(NOT_EMBEDDED) &&
  NOT_EMBEDDED.every((n) => !treesBlock.includes(s6.glbImages[n].sha256)),
  'all four Sitka Pass 6 Lambert PNGs (1k plate-color/normal, 2k spray-color/normal; 12,480,067 B) are deduplicated and embedded ONCE across all 3 forms; plate-mr and spray-mr verified only and omitted');

ok(Object.entries(BEECH_BASE).every(([k, digest]) => modelDigest(trees.models[k]) === digest),
  'all 4 European beech Pass 5 TREES models decode to their pinned digests');

// The edge form's open side really is glTF +X: its crown reaches much further along +X than along -X; the interior form is centred.
const reach = (m, sign) => Math.max(...m.primitives.filter((p) => p.node === 'Crown').map((p) => {
  let best = 0;
  for (let i = 0; i < p.position.length; i += 3) best = Math.max(best, sign * p.position[i]);
  return best;
}));
const edge0 = trees.models[`${SITKA}:dominant:0`];
const interior0 = trees.models[`${SITKA}:mature:0`];
ok(reach(edge0, 1) - reach(edge0, -1) > 1.5 && Math.abs(reach(interior0, 1) - reach(interior0, -1)) < 0.3,
  `the Pass 6 edge model's open side is +X (crown +X reach ${reach(edge0, 1).toFixed(2)} m vs -X ${reach(edge0, -1).toFixed(2)} m; interior ${reach(interior0, 1).toFixed(2)} / ${reach(interior0, -1).toFixed(2)} m)`);

// ---- B. All three forms drawn; edge trees face +X out of the rack with bounded varied yaw; exact engine transforms -------
const SIDE = 60;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const sitkaItem = (treeId, x, z, extra = {}) => ({ treeId, u: x, v: SIDE - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, crownBaseM: 6, radiusM: 2.4,
  status: 'Living', isCrop: false, speciesId: SITKA, standsAsSnag: false, decayStageIndex: -1, ...extra });
const formIds = { mature: idsForVariant(0, 8, 'S6-I-'), dominant: idsForVariant(1, 16, 'S6-E-'), suppressed: idsForVariant(2, 8, 'S6-O-') };
const standItems = [];
const edgeSpots = [[2, 30], [58, 30], [30, 2], [30, 58], [2, 12], [58, 48], [12, 2], [48, 58], [3, 3], [57, 57], [20, 30], [40, 30], [30, 20], [30, 40], [6, 50], [54, 10]];
formIds.dominant.forEach((id, k) => standItems.push(sitkaItem(id, edgeSpots[k][0], edgeSpots[k][1])));
formIds.mature.forEach((id, k) => standItems.push(sitkaItem(id, 15 + k * 4, 22)));
formIds.suppressed.forEach((id, k) => standItems.push(sitkaItem(id, 15 + k * 4, 38)));
const standArea = { areaId: 'MA-S6', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: standItems };
const standFrame = { areaId: 'MA-S6', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [standArea] };
const prims = G.createSharedPrimitives();
const built = G.buildStandScene(standFrame, prims);
const layer = built.assetLayer;
const recOf = (id) => layer.records.find((r) => r.treeId === id);
const st = layer.stats();
ok(['interior', 'edge', 'open'].every((f) => st.tiers.some((t) => t.speciesId === SITKA && t.growthForm === f && t.trees > 0)) &&
  built.sitka.forms.interior === 8 && built.sitka.forms.edge === 16 && built.sitka.forms.open === 8 && built.sitka.draws === 'pass6' &&
  standItems.every((it) => recOf(it.treeId).growthForm === FORM[recOf(it.treeId).variant]),
  `all three Pass 6 growth forms drawn (draws=pass6; tiers ${st.tiers.filter((t) => t.speciesId === SITKA).map((t) => t.growthForm + ':lod' + t.lod + 'x' + t.trees).join(', ')})`);

let maxErr = 0;
for (const item of standItems) {
  const rec = recOf(item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF[rec.growthForm], item, dims));
}
ok(maxErr < 1e-5, `all 32 Sitka Pass 6 trees keep exact engine Trunk / Crown transforms across all 3 forms (max error ${maxErr.toExponential(2)})`);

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
  const step = edge.distM + 1.5;
  assert.ok(!pointInRect(item.xM + dx * step, item.zM + dz * step), id + ' +X points out of the rack');
  jitters.push(rec.edgeFacing.jitterRad);
  assert.ok(Math.abs(rec.dims.yaw - rec.edgeFacing.yaw) < 1e-12 && Math.abs(rec.edgeFacing.jitterRad) <= G.SITKA_EDGE_YAW_JITTER_RAD + 1e-12, id + ' bounded yaw');
}
function pointInRect(x, z) { return x > 0 && x < SIDE && z > 0 && z < SIDE; }
const lean = Math.PI / 90;
const spread = Math.max(...jitters) - Math.min(...jitters);
ok(worstDev <= G.SITKA_EDGE_YAW_JITTER_RAD + lean + 1e-6 && spread > G.SITKA_EDGE_YAW_JITTER_RAD * 0.5 && new Set(jitters.map((j) => j.toFixed(6))).size === jitters.length &&
  built.sitka.edgeFacing.length === 16 && built.sitka.edgeWithoutPolygon === 0,
  `16 edge-form trees face +X out of the rack with bounded natural yaw variation (worst ${(worstDev * 180 / Math.PI).toFixed(2)} deg, spread ${(spread * 180 / Math.PI).toFixed(1)} deg)`);
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
ok([...formIds.mature, ...formIds.suppressed].every((id) => Math.abs(recOf(id).dims.yaw - displayYaw(id)) < 1e-12 && recOf(id).edgeFacing === null),
  'interior and open-grown trees keep their display-hash yaw (no preferred facing)');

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
  const R = 4.2, half = 14;
  const bigIds = idsForVariant(0, 2, 'S6-BIG-I-');
  const panArea = { areaId: 'MA-PAN', extent: { minXM: 60, minZM: 60, sideM: 200 },
    polygon: [{ xm: 60, zm: 60 }, { xm: 260, zm: 60 }, { xm: 260, zm: 260 }, { xm: 60, zm: 260 }], groundElevations: [], planted: [], deadwoodLogs: [],
    items: bigIds.map((id, k) => sitkaItem(id, 160, 100 + k * 40, { radiusM: R, heightM: 22, crownBaseM: 8, dbhCm: 40 })) };
  const panBuilt = G.buildStandScene({ areaId: 'MA-PAN', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [panArea] }, prims);
  const al = panBuilt.assetLayer;
  const updatesBefore = al.stats().updates;
  const instancesBefore = al.meshes.map((m) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(','));
  const rec0 = al.records[0];
  for (const view of [viewOf(rec0.cx - (R + 1) - 0.3 - half, 100, half), viewOf(rec0.cx, 100, half), viewOf(rec0.cx - 200, 100, half), viewOf(rec0.cx, 100, 2)]) {
    panBuilt.updateLod(view);
    assert.ok(bigIds.every((id) => al.tierOf(id).lod === 0 && al.tierOf(id).impostor === false && al.tierOf(id).source === PINS.interior[0]));
  }
  ok(!('updateLod' in al) && G.ASSET_TREE_LOD === 0 && al.stats().updates === updatesBefore &&
    al.meshes.every((m, i) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',') === instancesBefore[i]),
    'no LOD switching at any zoom or pan position; tier-0 Pass 6 instances never rewritten');
  panBuilt.dispose();
}

// ---- E. Picking, diagnostics, Crown Transparency toggle --------------------------------------------------------------------
const edgeId = formIds.dominant[0];
const edgeItem = standItems.find((it) => it.treeId === edgeId);
const ray = new Raycaster(new Vector3(edgeItem.xM, 60, -edgeItem.zM), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
const tier0 = pick ? layer.tierOf(pick.treeId) : null;
const drawnEdge = layer.meshes.filter((m) => m.visible && m.userData.speciesId === SITKA && m.userData.growthForm === 'edge');
ok(pick && pick.treeId === edgeId && tier0.growthForm === 'edge' && tier0.lod === 0 && tier0.impostor === false &&
  tier0.source === PINS.edge[0] && tier0.sourceSha256 === PINS.edge[4] &&
  drawnEdge.length === 2 && drawnEdge.every((m) => m.userData.lod === 0 && m.userData.source === tier0.source && m.userData.impostor === false) &&
  layer.stats().sitka.byForm.edge === 16,
  `picking an edge-form Sitka reports its drawn Pass 6 tier (edge GLB, 2 batches): ${JSON.stringify(tier0)}`);
const d = prims.assets.diagnostics();
ok(d.trees.state === 'ready' && d.trees.sitka.draws === 'pass6' && d.trees.sitka.pass === 6 && d.livingDrawSource[SITKA] === 'trees' &&
  Object.entries(d.trees.sitka.forms).every(([form, f]) => f.model.lod === 0 && f.model.source === PINS[form][0] && f.model.sourceSha256 === PINS[form][4] &&
    f.model.triangles === PINS[form][1] && f.model.impostor === false) &&
  d.trees.sitka.textures.length === 4 && d.trees.sitka.textures.every((t) => t.group === 'trees') &&
  d.trees.sharedNormals.length === 0 && !d.trees.materials.some((m) => /impostor/.test(m.name)) && d.treeLod === 0,
  `asset diagnostics report Sitka Pass 6 per form (pins, triangles), 4 dedicated TREES textures and no impostor material (draws=${d.trees.sitka.draws})`);
prims.setCrownOpacity(true);
const sitkaLeaf = prims.assets.foliageMaterials.find((m) => m.name === 'asset-sitka-spruce-foliage');
const reduced = Boolean(sitkaLeaf) && sitkaLeaf.transparent && sitkaLeaf.opacity < 1 && Math.abs(sitkaLeaf.alphaTest - 0.45 * sitkaLeaf.opacity) < 1e-12 && !sitkaLeaf.depthWrite;
prims.setCrownOpacity(false);
ok(reduced && !sitkaLeaf.transparent && sitkaLeaf.opacity === 1 && sitkaLeaf.alphaTest === 0.45 && sitkaLeaf.depthWrite && sitkaLeaf.vertexColors === true &&
  sitkaLeaf.normalScale.x === 0.84,
  'Crown Transparency toggle scales Sitka foliage alphaTest with opacity and restores 0.45 exactly (vertexColors true, normalScale 0.84)');
built.dispose();
prims.dispose();

// ---- D & G. Cold-mount deadwood guard & mounted adapter lifecycle ----------------------------------------------------------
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
  const v2Stump = assets.deadwoodFor(SITKA, 'stump-fresh');
  ok(assets.ready && assets.treesState === 'pending' && mocks.parked.trees.length === 12 &&
    pendingBuilt.counts.assetStumps === 1 && pendingBuilt.counts.assetSnags === 1 && pendingBuilt.counts.assetLogs === 1 &&
    !pendingBuilt.meshes.some((m) => m.name === 'stump-body' || m.name === 'snag' || m.name === 'fallen-log') &&
    v2Stump.primitives.every((p) => p.material.map && p.material.map.image) && pendingBuilt.sitka.draws === 'hidden',
    'TREES pending (12 images held), CORE ready: Sitka stump / snag / log draw from V2 asset pack while living Sitka is hidden');
  pendingBuilt.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const readyBuilt = G1.buildStandScene(dwFrame, primsD);
  const sitkaForms = VARIANTS.map((v) => assets.modelFor(SITKA, v));
  const barkMat = sitkaForms[0].primitives.find((p) => p.node === 'Trunk').material;
  const leafMat = sitkaForms[0].primitives.find((p) => p.node === 'Crown').material;
  const texSet = new Set([barkMat.map, barkMat.normalMap, leafMat.map, leafMat.normalMap]);
  ok(assets.treesState === 'ready' && readyBuilt.sitka.draws === 'pass6' &&
    sitkaForms.every((m) => m.primitives.find((p) => p.node === 'Trunk').material === barkMat && m.primitives.find((p) => p.node === 'Crown').material === leafMat) &&
    barkMat.map.name === 'asset:trees:sitka-spruce-bark' && barkMat.normalMap.name === 'asset:trees:sitka-spruce-bark-normal' &&
    leafMat.map.name === 'asset:trees:sitka-spruce-foliage' && leafMat.normalMap.name === 'asset:trees:sitka-spruce-foliage-normal' &&
    texSet.size === 4 && [...texSet].every((t) => t.image),
    'once TREES settles: living Sitka draws Pass 6 sharing ONE bark + ONE foliage material and 4 deduplicated textures across all 3 forms');
  readyBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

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
globalThis.__S6FakeRenderer = FakeRenderer;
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
      source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__S6FakeRenderer(')
        .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
    };
  },
});
globalThis.window = { ...evt, devicePixelRatio: 1 };
globalThis.document = { ...evt, createElement: element, getElementById: () => null };
globalThis.getComputedStyle = (x) => x.style;
const PROCEDURAL_DEADWOOD = new Set(['stump-body', 'stump-cap', 'snag', 'fallen-log', 'deadwood-branch']);
const proceduralDeadwood = (q) => q.meshes.filter((m) => PROCEDURAL_DEADWOOD.has(m.name) && m.role !== 'pick-proxy' && m.count > 0).map((m) => m.name);
const v2SitkaDeadwood = (q) => q.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):sitka-spruce:/.test(m.name)).length;
{
  const HELD_GROUND = 'sitka-rack-roughness';
  const mocks = installMockImages((group, key) => (group === 'core' && key === HELD_GROUND ? { how: 'hold', park: 'ground' } : 'hold'));
  const A = await import(adapterUrl + '?case=s6-b1-ground-held');
  const a = A.createView25dRenderer();
  a.mount(element(), { initialFrame: dwFrame });
  const q0 = A.getActiveView25dDiagnostics();
  ok(mocks.loadedCoreKeys.length === 17 && mocks.parked.trees.length === 12 && proceduralDeadwood(q0).length === 0 &&
    q0.counts.deadwoodPending === 3 && q0.sitka.draws === 'hidden' && q0.sitka.textureGroups.deadwood === 'pending',
    'cold-mount adapter: parks 12 TREES images, hides living Sitka and draws no procedural Sitka deadwood while pending');
  await mocks.release('core');
  const q1 = A.getActiveView25dDiagnostics();
  ok(q1.assets.v2Deadwood[SITKA].state === 'ready' && v2SitkaDeadwood(q1) >= 3 && proceduralDeadwood(q1).length === 0 && q1.sitka.draws === 'hidden',
    'cold-mount adapter: Sitka V2 deadwood draws as soon as its own V2 textures decode even with ground image held and TREES pending');
  await mocks.release('ground', 'fail');
  await mocks.release('trees');
  const q2 = A.getActiveView25dDiagnostics();
  const tier = q2.assetTierOf('MA-DW-L1');
  ok(q2.assets.trees.state === 'ready' && q2.sitka.draws === 'pass6' && q2.assets.trees.sitka.draws === 'pass6' &&
    tier && tier.speciesId === SITKA && FORM[tier.variant] === tier.growthForm && tier.source === PINS[tier.growthForm][0] &&
    q2.counts.assetStumps === 1 && proceduralDeadwood(q2).length === 0,
    `mounted adapter: TREES settling switches living Sitka to Pass 6 while V2 deadwood stays intact (${JSON.stringify(tier)})`);
  a.destroy();
  await mocks.release('packs');
  await mocks.release('paths');
  await mocks.release('pine');
  delete globalThis.Image;
}

// ---- F. TREES texture failure falls back cleanly to V2 living Sitka --------------------------------------------------------
{
  const G2 = await import(geometryUrl + '?case=trees-fail');
  const shared = G2.createSharedPrimitives();
  installMockImages((group) => (group === 'trees' ? 'fail' : group === 'packs' ? 'hold' : 'load'));
  let assets;
  try { assets = G2.createAssetPrimitives(); } finally { delete globalThis.Image; }
  await Promise.all([assets.whenCoreReady, assets.whenTreesReady]);
  const failBuilt = G2.buildStandScene(dwFrame, { ...shared, assets });
  const diag = assets.diagnostics();
  ok(assets.treesState === 'failed' && diag.trees.sitka.draws === 'v2-fallback' && failBuilt.sitka.draws === 'v2-fallback' &&
    failBuilt.species.find((s) => s.speciesId === SITKA).assetSource === 'v2' && failBuilt.counts.assetStumps === 1,
    'TREES texture failure falls back cleanly to V2 living Sitka while keeping V2 deadwood unaffected');
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

hook.deregister();
delete globalThis.window;
delete globalThis.document;
delete globalThis.getComputedStyle;
console.log(`SITKA-PASS6 PASS: ${passed} assertions`);
