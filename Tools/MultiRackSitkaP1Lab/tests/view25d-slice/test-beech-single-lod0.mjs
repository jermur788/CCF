#!/usr/bin/env node
// U29 — European beech Pass 3: ONE owner-approved interactive model in the Angled 2.5D stand view, drawn at every zoom level
// (task view25d-beech-single-lod0-20261212; replaces the beech Pass 2 interior / edge / open-grown forms). Fast deterministic Node
// checks (mock Image, fake WebGL renderer; no browser, no GPU):
//   A. payload: the single beech model decodes with the workshop pin, byte size, per-node triangles (672 + 11,000) inside the
//      8k-12k budget and its measured reference (19.571 / 0.43 / 6.835 / 4.605); the three art variants alias it (no beech edge /
//      open key, no beech LOD1 / LOD2 key or pin anywhere); one bark + one leaf material; the four Pass 3 textures embedded once
//      each (zero per-tree duplication); the owner approval is recorded; every Sitka spruce Pass 5 / oak Pass 3 model decodes
//      exactly as pinned; no beech form-rule code remains;
//   B. single-model wiring: beeches at rack edges, outer corners, narrow racks, shared boundaries and in the interior all draw the
//      same model on their display-hash art variant with the display yaw (no form, no facing), in ONE bucket group; engine
//      heightM / dbhCm / crownBaseM / radiusM drive the trunk and crown matrices exactly; build / layer diagnostics;
//   C. no LOD switching: a large beech panned partly / fully past the viewport edge keeps its model, instances never rewritten;
//   D. cold-mount deadwood guard: beech stumps / snags / logs gate only on their own V2 bark / cut-end textures while the beech
//      crown textures are pending (never procedural, never a TREES texture); the leaf atlas normal map attaches once TREES decodes;
//   E. picking and diagnostics report the drawn beech tier; the crown transparency aid reaches the beech leaves; the countryside
//      hedgerow beeches draw the single model inside their clearance envelope;
//   E2. mounted adapter: diagnostics.beech follows the cold mount (hidden -> pass3) and assetTierOf reports the single model;
//   F. a TREES texture failure falls back cleanly to the V2 living beech; diagnostics say 'v2-fallback'.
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

// Workshop CCF-Asset-Workshop/European-Beech-Pass3-Workshop exports/asset-manifest.json + exports/SHA256SUMS.txt (read only).
const GLB = 'exports/glb/beech_interior.glb';
const GLB_SHA256 = '149fad5b2c222a37959bf0129349d447756bb9df0c6e05f82e7d8b734c45b11b';
const GLB_BYTES = 3802752;
const NODE_TRIS = [672, 11000];
const BUDGET = [8000, 12000];
// manifest model.measured: heightM / dbhM / crownBaseM / crownRadiusM (the engine-scaling reference).
const REF = { heightM: 19.571, dbhM: 0.43, crownBaseM: 6.835, crownRadiusM: 4.605 };
const TEXTURES = {
  'beech-bark': ['exports/textures/beech_bark_basecolor_1024.jpg', 175436, '7ab1c94548a0f62dc95e5cea0cbdb73a9595c7ea086c66d4bb4672fb36672b20', 'color'],
  'beech-bark-normal': ['exports/textures/beech_bark_normal_1024.jpg', 298878, 'f9a6d73d4ce768a7e27b274ee7489cbe106b8c338bdca2d72682d4f6afccad62', 'normal'],
  'beech-foliage': ['exports/textures/beech_leaf_atlas_basecolor_1024.png', 1174900, '3adcf8b7dded85adcc8433ab437ef6436adb77147ed8ddd146e9875899ce2a9f', 'cutout'],
  'beech-foliage-normal': ['exports/textures/beech_leaf_atlas_normal_1024.png', 1324930, '1211cfa7868a8ea65f1b40aac6ff74c9fd712a853398301da4bcd35879bc2f2a', 'normal'],
};
// Decoded Sitka Pass 5 and oak Pass 3 LOD0 TREES models (same digests as U27 / U28; the oak entries are the Pass 3 models packed by
// view25d-oak-pass3-single-lod0-20261212, which replaced the oak Pass 2 R2 digests pinned here before).
const UNCHANGED_BASE = {
  'sessile-oak:dominant:0': '434abf3599bd756dd5cf94de631fd13deb4b6dcc80e974321c1882451ad23009',
  'sessile-oak:mature:0': 'd1089e7f2d9714918a7029ab001cb36b90664ba334e197d5822b277cfd54b9a6',
  'sessile-oak:open:0': '2743b0ff2764bb6bace8cb00d26c2bf87855c52a88f1c03c8db860a4f56f6455',
  'sessile-oak:suppressed:0': '6b18ef2e0b9fe9286e964a8482d01c175f2b286bbfc62aa541ab6367178542dd',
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

// Mock Image (groups by data: URI length, as in U27 / U28).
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

// ---- A. Payload: one beech model, pins, budget, reference, textures, approval; Sitka / oak untouched ----------------------
const trees = G.decodeTreesPayload();
const beechKeys = Object.keys(trees.models).filter((k) => k.startsWith(BEECH + ':')).sort();
const m0 = trees.models[`${BEECH}:mature:0`];
const stat = treesProv.embeddedModels.find((s) => s.key === `${BEECH}:mature:0`);
const b3 = treesProv.europeanBeechPass3;
ok(JSON.stringify(beechKeys) === JSON.stringify(ART.map((v) => `${BEECH}:${v}:0`).sort()) &&
  m0.source === GLB && m0.sourceSha256 === GLB_SHA256 && stat.bytes === GLB_BYTES && b3.model.bytes === GLB_BYTES && b3.model.sha256 === GLB_SHA256 &&
  stat.triangles.Trunk === NODE_TRIS[0] && stat.triangles.Crown === NODE_TRIS[1] && m0.triangles === NODE_TRIS[0] + NODE_TRIS[1] &&
  m0.triangles >= BUDGET[0] && m0.triangles <= BUDGET[1] && m0.lod === 0 && m0.growthForm === 'interior' && m0.impostor === false &&
  JSON.stringify(b3.model.triangleBudget) === JSON.stringify(BUDGET),
  `the single beech Pass 3 model decodes with the workshop pin, ${GLB_BYTES} bytes and ${NODE_TRIS[0]} trunk + ${NODE_TRIS[1]} crown = ${m0.triangles} triangles (budget ${BUDGET.join('-')}); keys ${beechKeys.join(', ')}`);
const glbPins = Object.keys(treesProv.source.glbSha256);
ok(ART.every((v) => trees.models[`${BEECH}:${v}:0`].source === GLB && JSON.stringify(trees.models[`${BEECH}:${v}:0`].reference) === JSON.stringify(m0.reference)) &&
  JSON.stringify({ ...m0.reference }) === JSON.stringify(Object.fromEntries(Object.entries(REF).sort())) &&
  JSON.stringify(b3.reference) === JSON.stringify(Object.fromEntries(Object.entries(REF).sort())) &&
  !Object.keys(trees.models).some((k) => /^beech:(edge|open):/.test(k) || (k.startsWith('beech:') && !k.endsWith(':0'))) &&
  glbPins.filter((f) => f.includes('beech')).length === 1 && glbPins.includes(GLB) && !glbPins.some((f) => /master|beech_.*_lod\d/.test(f)) &&
  !treesProv.closeUpOnly.droppedModels.some((k) => k.startsWith('beech:')) && JSON.stringify(treesProv.lodSlots.beech) === '{"0":"lod0"}',
  'the three art variants alias the ONE model with its measured reference (19.571 / 0.43 / 6.835 / 4.605); no beech edge / open key and no beech LOD1 / LOD2 key, pin or dropped entry exists (single tier)');
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const codeText = geometryText.slice(0, geometryText.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD'));
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
const treesBlock = geometryText.slice(geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD'), geometryText.indexOf('// ==== END GENERATED TREES PAYLOAD'));
const byKey = (node, tex) => m0.primitives.filter((p) => p.node === node && p.texture === tex);
ok(m0.primitives.length === 3 && byKey('Trunk', 'beech-bark').length === 1 && byKey('Crown', 'beech-bark').length === 1 && byKey('Crown', 'beech-foliage').length === 1 &&
  m0.primitives.every((p) => !p.impostor && p.material === p.texture) && byKey('Crown', 'beech-foliage')[0].alpha === 'MASK' && byKey('Crown', 'beech-foliage')[0].doubleSided === true &&
  meta.materials['beech-bark'].alpha === 'OPAQUE' && meta.materials['beech-bark'].normalScale === 1 && meta.materials['beech-bark'].doubleSided === false &&
  meta.materials['beech-foliage'].alpha === 'MASK' && meta.materials['beech-foliage'].normalScale === 1 && meta.materials['beech-foliage'].doubleSided === true &&
  meta.beech.pass === 3 && meta.beech.singleModel === true && JSON.stringify(meta.beech.retiredForms) === '["edge","open"]' &&
  ART.every((v) => meta.beech.formOfVariant[v] === 'interior') && Object.keys(meta.beech.formOfVariant).length === 3 && JSON.stringify(Object.keys(meta.beech.forms)) === '["interior"]' &&
  !('edgeOpenSide' in meta.beech) && !('impostorLod' in meta.beech),
  'the beech model = trunk bark + crown branches + leaf cards on ONE bark material (OPAQUE, normal 1.0) and ONE leaf material (MASK, double-sided, leaf normal 1.0); meta.beech says pass 3, singleModel, edge / open retired');
const reach = (sign) => Math.max(...m0.primitives.filter((p) => p.node === 'Crown').map((p) => {
  let best = 0;
  for (let i = 0; i < p.position.length; i += 3) best = Math.max(best, sign * p.position[i]);
  return best;
}));
const [px, nx] = [reach(1), reach(-1)];
const trunkMinY = Math.min(...m0.primitives.filter((p) => p.node === 'Trunk').map((p) => { let lo = Infinity; for (let i = 1; i < p.position.length; i += 3) lo = Math.min(lo, p.position[i]); return lo; }));
ok(Math.abs(px - nx) < 0.05 * Math.max(px, nx) && trunkMinY < 0 && trunkMinY > -0.06 && stat.measuredEnvelopeM.trunkYMin === -0.05,
  `the crown is centred (reach +X / -X ${px.toFixed(2)} / ${nx.toFixed(2)} m; no one-sided edge form) and the stem foot is buried ${(-trunkMinY).toFixed(3)} m (no floating trunk)`);
const beechTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(BEECH + '-'));
ok(beechTex.length === 4 && beechTex.every((t) => t.embedded && t.file === TEXTURES[t.key][0] && t.bytes === TEXTURES[t.key][1] && t.sha256 === TEXTURES[t.key][2] &&
  t.role === TEXTURES[t.key][3] && t.sha256 === treesProv.source.textureSha256[t.file] && trees.textureMeta[t.key].uriBytes > 0 && t.byteIdenticalToGlbImageIn === 1) &&
  new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === treesProv.embeddedTextures.length &&
  trees.textureMeta['beech-foliage-normal'].colorSpace === 'linear' && trees.textureMeta['beech-bark-normal'].colorSpace === 'linear' &&
  trees.textureMeta['beech-foliage'].colorSpace === 'srgb' &&
  Object.keys(TEXTURES).every((k) => treesBlock.split(JSON.stringify(k) + ': { meta:').length - 1 === 1),
  'the four beech Pass 3 1024 textures (bark, bark normal, leaf atlas, leaf atlas normal) are embedded once each, byte-identical to the images inside the GLB (zero duplication)');
ok(b3.status === 'OWNER APPROVED (Pass 3, single interactive model)' && b3.approval.date === '2026-12-12' && b3.workshopStatus === 'AWAITING OWNER VISUAL APPROVAL' &&
  /CCF-Asset-Workshop\/European-Beech-Pass3-Workshop/.test(treesProv.source.beechWorkshop) && !('europeanBeechPass2' in treesProv) &&
  !/\/(home|media|mnt|Users)\//.test(JSON.stringify(treesProv)),
  'trees-provenance.json records the owner approval of 2026-12-12 (the read-only workshop manifest still says AWAITING OWNER VISUAL APPROVAL), a relative workshop name and no host path');
ok(Object.entries(UNCHANGED_BASE).every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.keys(trees.models).filter((k) => !k.startsWith('beech:')).length === 7,
  'all 7 Sitka spruce Pass 5 and oak Pass 3 LOD0 TREES models decode exactly as pinned (every array and field)');
ok(!/beechGrowthFormAt|BEECH_EDGE_|BEECH_OPEN_|BEECH_EXPOSURE|beech:edge|beech:open|beech_interior_lod|beech_edge_|beech_open_/.test(codeText) &&
  G.beechGrowthFormAt === undefined && G.BEECH_EDGE_VARIANT === undefined && G.BEECH_OPEN_VARIANT === undefined && !codeText.includes('surround.js'),
  'no beech form rule, edge / open variant or Pass 2 LOD file name remains in the geometry.js code (and the code never names the countryside surround module file)');

// ---- B. Single-model wiring: every beech, wherever it stands, draws the one model ---------------------------------------
const SIDE = 60;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const beechItem = (treeId, x, z, extra = {}) => ({ treeId, u: x, v: SIDE - z, xM: x, zM: z, elevationM: 0, dbhCm: 44, heightM: 20, crownBaseM: 6, radiusM: 4,
  status: 'Living', isCrop: false, speciesId: BEECH, standsAsSnag: false, decayStageIndex: -1, ...extra });
// Positions the Pass 2 rule would have turned into edge (one exposed side) or open-grown (corners) beeches, plus interior ones.
const edgeSpots = [[2, 30], [58, 30], [30, 2], [30, 58], [4, 15], [56, 45]];
const cornerSpots = [[3, 3], [57, 57], [2, 58], [58, 2]];
const innerSpots = [[20, 20], [30, 30], [40, 40], [20, 40], [40, 20], [30, 15], [15, 30], [45, 30]];
const standItems = [
  ...edgeSpots.map(([x, z], k) => beechItem(`BCH-E-${k}`, x, z)),
  ...cornerSpots.map(([x, z], k) => beechItem(`BCH-C-${k}`, x, z)),
  ...innerSpots.map(([x, z], k) => beechItem(`BCH-I-${k}`, x, z, { radiusM: 3 + (k % 3), heightM: 16 + k, crownBaseM: 5 + (k % 4), dbhCm: 30 + 3 * k })),
  beechItem('BCH-B-IN', 3.0, 30, { radiusM: 2 }), beechItem('BCH-B-OUT', 3.05, 40, { radiusM: 2 }),
];
const standArea = { areaId: 'MA-BCH', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: standItems };
const standFrame = { areaId: 'MA-BCH', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [standArea] };
const prims = G.createSharedPrimitives();
const built = G.buildStandScene(standFrame, prims);
const layer = built.assetLayer;
const recOf = (id) => layer.records.find((r) => r.treeId === id);
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
const beechRecs = standItems.map((it) => recOf(it.treeId));
ok(beechRecs.every((r) => ART.includes(r.variant) && r.growthForm === 'interior' && r.edgeFacing === null && Math.abs(r.dims.yaw - displayYaw(r.treeId)) < 1e-12) &&
  new Set(beechRecs.map((r) => r.variant)).size > 1,
  `beeches on rack edges, at outer corners, at the old 3 m band and in the interior all draw the single model on their display-hash art variant (${[...new Set(beechRecs.map((r) => r.variant))].join(' / ')}) with the display yaw: no form, no facing`);
let maxErr = 0;
for (const item of standItems) {
  const rec = recOf(item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF, item, dims));
}
ok(maxErr < 1e-5, `engine heightM / dbhCm / crownBaseM / radiusM drive the separate Trunk and Crown matrices against the measured reference for all ${standItems.length} beeches (max transform error ${maxErr.toExponential(2)})`);
const st = layer.stats();
const lod0Batches = layer.meshes.filter((m) => m.userData.speciesId === BEECH && m.userData.lod === 0 && m.visible);
const N = standItems.length;
ok(built.beech.draws === 'pass3' && built.beech.singleModel === true && built.beech.trees === N && built.beech.forms.interior === N &&
  Object.keys(built.beech.forms).length === 1 && built.beech.model.source === GLB && built.beech.model.sourceSha256 === GLB_SHA256 &&
  built.beech.model.triangles === m0.triangles && built.beech.model.lod === 0 && !('edgeSample' in built.beech) && !('formRule' in built.beech) &&
  built.oak.forms.open === 0 && built.oak.forms.interior === 0 && built.sitka.forms.edge === 0 &&
  st.beech.trees === N && JSON.stringify(st.beech.byForm) === JSON.stringify({ interior: N }) &&
  st.tiers.filter((t) => t.speciesId === BEECH).length === 1 && lod0Batches.length === 3 && lod0Batches.every((m) => m.userData.source === GLB),
  `diagnostics: build beech ${JSON.stringify({ draws: built.beech.draws, trees: built.beech.trees, forms: built.beech.forms })}, layer byForm ${JSON.stringify(st.beech.byForm)}; all ${N} beeches share ONE bucket group (3 LOD0 batches: trunk, branches, leaves)`);
{
  // Adjoining racks, an extraction-rack strip and a narrow rack: still one model, still the display yaw.
  const rect = (x0, x1, z1, z0 = 0) => [{ xm: x0, zm: z0 }, { xm: x1, zm: z0 }, { xm: x1, zm: z1 }, { xm: x0, zm: z1 }];
  const polys = { W: rect(0, 20, 80), M: rect(24, 44, 100), N: rect(50, 56, 60) };
  const spots = { W: [['BA-W-OUT', 1, 40], ['BA-W-SEAM', 19, 40]], M: [['BA-M-STRIP', 25, 40], ['BA-M-CORNER', 43, 99]], N: [['BA-N-MID', 53, 30]] };
  const areas = Object.entries(polys).map(([k, poly]) => ({ areaId: 'MA-BA-' + k, extent: { minXM: 0, minZM: 0, sideM: 120 }, polygon: poly,
    groundElevations: [], planted: [], deadwoodLogs: [],
    items: spots[k].map(([id, x, z]) => beechItem(id, x, z, { radiusM: 4.5, heightM: 20, dbhCm: 43, crownBaseM: 6.6, v: 120 - z })) }));
  const b = G.buildStandScene({ areaId: areas[0].areaId, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: areas }, prims);
  const ids = Object.values(spots).flat().map(([id]) => id);
  const recs = ids.map((id) => b.assetLayer.records.find((r) => r.treeId === id));
  ok(recs.every((r) => r.growthForm === 'interior' && r.edgeFacing === null && ART.includes(r.variant) && Math.abs(r.dims.yaw - displayYaw(r.treeId)) < 1e-12 &&
    b.assetLayer.tierOf(r.treeId).source === GLB) && b.beech.trees === ids.length,
    'across adjoining racks, an extraction-rack strip, an outer corner and a 6 m rack every beech still draws the single model with its display yaw');
  b.dispose();
}

// ---- C. No LOD switching for a large beech panned past the viewport edge ------------------------------------------------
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
  const panArea = { areaId: 'MA-BPAN', extent: { minXM: 60, minZM: 60, sideM: 200 },
    polygon: [{ xm: 60, zm: 60 }, { xm: 260, zm: 60 }, { xm: 260, zm: 260 }, { xm: 60, zm: 260 }], groundElevations: [], planted: [], deadwoodLogs: [],
    items: rows.map((z, k) => beechItem(`BCH-PAN-${k}`, 62, z, { radiusM: R, heightM: 19.8, crownBaseM: 5.1, dbhCm: 43 })) };
  const panBuilt = G.buildStandScene({ areaId: 'MA-BPAN', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [panArea] }, prims);
  const al = panBuilt.assetLayer;
  const before = al.meshes.map((m) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(','));
  const updates = al.stats().updates;
  const rec0 = al.records[0];
  for (const view of [viewOf(rec0.cx - (R + 1) - 0.1 - half, rows[0], half), viewOf(rec0.cx, rows[0], half), viewOf(rec0.cx - 300, rows[0], half), viewOf(rec0.cx, rows[0], 400)]) {
    panBuilt.updateLod(view);
    assert.ok(rows.every((_, k) => { const t = al.tierOf(`BCH-PAN-${k}`); return t.lod === 0 && t.growthForm === 'interior' && t.source === GLB && t.sourceSha256 === GLB_SHA256; }));
  }
  ok(!('updateLod' in al) && al.stats().updates === updates && al.meshes.every((m, i) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',') === before[i]),
    'large beeches partly past the edge, in view, far off screen and zoomed far out all keep the single model: no LOD switch, no pop, instances never rewritten');
  panBuilt.dispose();
}

// ---- E. Picking and diagnostics report the drawn beech tier; crown transparency; hedgerow beeches -----------------------
const pickItem = standItems.find((it) => it.treeId === 'BCH-E-0');
const ray = new Raycaster(new Vector3(pickItem.xM, 60, -pickItem.zM), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
const tierA = pick ? layer.tierOf(pick.treeId) : null;
ok(pick && pick.treeId === 'BCH-E-0' && pick.areaId === 'MA-BCH' && tierA.speciesId === BEECH && tierA.growthForm === 'interior' && tierA.lod === 0 && tierA.impostor === false &&
  tierA.source === GLB && tierA.sourceSha256 === GLB_SHA256 && ART.includes(tierA.variant),
  `picking a beech at the rack edge (pick proxy, exact ray) selects it and reports the single model: ${JSON.stringify(tierA)}`);
const beechMats = new Set();
for (const v of ART) for (const p of prims.assets.modelFor(BEECH, v).primitives) beechMats.add(p.material);
const d = prims.assets.diagnostics();
ok(beechMats.size === 2 && [...beechMats].map((m) => m.name).sort().join(',') === 'asset-beech-foliage,asset-beech-realistic-bark' &&
  prims.assets.modelFor(BEECH, 'edge') === null && prims.assets.modelFor(BEECH, 'open') === null &&
  d.trees.beech.draws === 'pass3' && d.trees.beech.pass === 3 && d.trees.beech.singleModel === true && JSON.stringify(d.trees.beech.retiredForms) === '["edge","open"]' &&
  d.trees.beech.model.source === GLB && d.trees.beech.model.sourceSha256 === GLB_SHA256 && d.trees.beech.model.lod === 0 && d.trees.beech.model.triangles === m0.triangles &&
  JSON.stringify(d.trees.beech.model.materials) === JSON.stringify(m0.primitives.map((p) => (p.texture === 'beech-foliage' ? 'asset-beech-foliage' : 'asset-beech-realistic-bark'))) &&
  JSON.stringify(Object.keys(d.trees.beech.forms)) === '["interior"]' && JSON.stringify(d.trees.beech.forms.interior.reference) === JSON.stringify(m0.reference) &&
  !('edgeVariant' in d.trees.beech) && !('edgeMinM' in d.trees.beech) &&
  d.trees.beech.textures.length === 4 && d.livingDrawSource[BEECH] === 'trees' && d.trees.oak.draws === 'pass3' && d.trees.sitka.draws === 'pass5' &&
  ART.every((v) => d.trianglesPerTree[BEECH][v] === m0.triangles),
  'every beech shares ONE bark and ONE leaf material (zero per-tree copies); modelFor(beech, edge / open) is null; asset diagnostics report draws=pass3, the single model (LOD0 pin, triangles, materials) and its four textures next to oak pass3 / Sitka pass5');
prims.setCrownOpacity(true);
const beechFoliage = prims.assets.foliageMaterials.filter((m) => m.name === 'asset-beech-foliage');
const reduced = beechFoliage.length === 1 && beechFoliage.every((m) => m.transparent && m.opacity < 1 && !m.depthWrite);
prims.setCrownOpacity(false);
ok(reduced && beechFoliage.every((m) => !m.transparent && m.opacity === 1 && m.alphaTest === 0.45 && m.depthWrite && m.side === 2),
  'the Crown Transparency toggle reaches the shared beech leaf material and restores it exactly (alphaTest 0.45 solid cut-out, double-sided, opaque pass)');
{
  const h = prims.hedgerow;
  const fits = ['beech-01', 'beech-02', 'beech-03'].map((id) => h.modelFor(id, 1));
  ok(fits.every((m) => m.speciesId === BEECH && m.lod === 0 && m.source === GLB && m.reference.heightM === REF.heightM && m.crownFitXZ > 0.5 && m.crownFitXZ < 1) &&
    ['beech-01', 'beech-02', 'beech-03'].every((id) => h.modelFor(id, 2) === h.modelFor(id, 1)),
    `the countryside hedgerow beeches draw the single model at every distance (no LOD switch), narrowed to the layout clearance envelope (crownFitXZ ${fits.map((m) => m.crownFitXZ).join(' / ')})`);
  const hTrees = [];
  ['beech-01', 'beech-02', 'beech-03'].forEach((model, k) => {
    hTrees.push({ kind: 'standard', model, xM: 10 + 20 * k, zM: 30, h: 19.5, yaw: 0.4 + k, tint: 1, distM: 20 });
    hTrees.push({ kind: 'standard', model, xM: 10 + 20 * k, zM: 300, h: 16.5, yaw: 1.1 + k, tint: 1, distM: 200 });
  });
  const hLayer = G.buildHedgerowTreesLayer({ available: true, footprint: { minXM: 0, maxXM: 100, minZM: 0, maxZM: 100 }, trees: hTrees }, () => 0, h);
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
      reachOf[mesh.userData.node][mesh.userData.model] = Math.max(reachOf[mesh.userData.node][mesh.userData.model] || 0, r / t.h);
    }
  }
  const env = (id) => G.HEDGEROW_MODEL_MAP[id].crownEnvelopeRatio;
  const ids = ['beech-01', 'beech-02', 'beech-03'];
  ok(ids.every((id) => reachOf.Crown[id] <= env(id) + 1e-6 && reachOf.Crown[id] > 0.995 * env(id) && reachOf.Trunk[id] < 0.03),
    `drawn hedgerow beech crowns reach ${ids.map((id) => reachOf.Crown[id].toFixed(4)).join(' / ')} x h, inside the layout envelope ${ids.map((id) => env(id).toFixed(4)).join(' / ')} x h (clear of the woodland border); trunks keep the uniform scale`);
  hLayer.dispose();
}
built.dispose();

// ---- D. Cold-mount deadwood guard: beech deadwood never waits for (or flashes before) the beech crown textures -----------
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
  ok(assets.treesState === 'pending' && mocks.parked.trees.length === 10 && assets.deadwoodTextureStates[BEECH] === 'ready' &&
    mid.counts.assetStumps === 1 && mid.counts.assetSnags === 1 && mid.counts.assetLogs === 1 && drawnProcedural(mid).length === 0 && dwBatches.length >= 3 &&
    dwBatches.every((m) => [].concat(m.material).every((mat) => (!mat.map || !mat.map.name.startsWith('asset:trees:')) && (!mat.normalMap || !mat.normalMap.name.startsWith('asset:trees:')))) &&
    mid.species.find((s) => s.speciesId === BEECH).renderPath === 'hidden' && mid.beech.draws === 'hidden' && mid.beech.trees === 0 && mid.beech.textureGroups.deadwood === 'ready',
    `TREES pending (10 images held), beech V2 deadwood textures decoded: the beech stump, snag and log draw from the V2 asset pack (${dwBatches.length} batches, never a beech crown texture); living beech hidden (no flash)`);
  mid.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const ready = G1.buildStandScene(dwFrame, { ...shared, assets });
  const leaf = assets.modelFor(BEECH, 'mature').primitives.find((p) => p.texture === 'beech-foliage').material;
  const oakLeaf = assets.modelFor('sessile-oak', 'mature').primitives.find((p) => p.texture === 'sessile-oak-foliage').material;
  ok(ready.beech.draws === 'pass3' && ready.beech.trees === 1 && ready.species.find((s) => s.speciesId === BEECH).renderPath === 'asset' && ready.counts.assetStumps === 1 && ready.counts.assetLogs === 1 &&
    leaf.normalMap && leaf.normalMap.name === 'asset:trees:beech-foliage-normal' && leaf.normalScale.x === 1 && leaf.map.name === 'asset:trees:beech-foliage' &&
    oakLeaf.normalMap && oakLeaf.normalMap.name === 'asset:trees:sessile-oak-foliage-normal' && oakLeaf !== leaf &&
    ART.every((v) => assets.modelFor(BEECH, v).primitives.find((p) => p.texture === 'beech-foliage').material === leaf),
    'once the TREES images decode, living beech draws the single Pass 3 model (one leaf material with the leaf atlas + its normal map for every art variant), the deadwood is unchanged, and the oak leaves keep their own material and their own (oak) leaf-atlas normal map');
  ready.dispose();
  await mocks.release('packs');
  await mocks.release('paths');
  assets.dispose();
  shared.dispose();
}

// ---- E2. Mounted adapter: beech diagnostics follow the cold mount (hidden -> pass3) and report the drawn tier -----------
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
  ok(q2.beech.draws === 'pass3' && q2.beech.singleModel === true && q2.beech.trees === 2 && JSON.stringify(q2.beech.forms) === '{"interior":2}' &&
    q2.beech.model.source === GLB && q2.assets.trees.beech.draws === 'pass3' &&
    [tierI, tierE].every((t) => t && t.speciesId === BEECH && t.growthForm === 'interior' && t.lod === 0 && t.source === GLB && t.sourceSha256 === GLB_SHA256),
    `mounted adapter: once TREES settles diagnostics.beech reports pass3 (${q2.beech.trees} beeches, one model) and the rack-edge and interior beech report the same drawn tier ${JSON.stringify(tierE)}`);
  a.destroy();
  await mocks.release('packs');
  await mocks.release('paths');
  delete globalThis.Image;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.getComputedStyle;
}

// ---- F. A TREES texture failure falls back to the V2 living beech -------------------------------------------------------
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
    failBuilt.beech.trees === 0 && failBuilt.beech.model === null &&
    beechTiers.length > 0 && beechTiers.every((t) => t.growthForm === null && !String(t.source).startsWith('exports/glb/')) &&
    failBuilt.assetLayer.records.filter((r) => r.speciesId === BEECH).every((r) => ART.includes(r.variant) && r.edgeFacing === null) &&
    failBuilt.species.find((s) => s.speciesId === BEECH).assetSource === 'v2',
    `a TREES texture failure falls back to the V2 living beech (no Pass 3 model counted, no facing, sources ${[...new Set(beechTiers.map((t) => t.source))].join(', ')})`);
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

prims.dispose();
console.log(`BEECH-SINGLE-LOD0 PASS: ${passed} assertions`);
