#!/usr/bin/env node
// U28 — sessile oak Pass 2 R2 in the Angled 2.5D stand view (task view25d-oak-pass2-20261211). Fast deterministic Node checks
// (mock Image, no browser, no GPU):
//   A. CLOSE-UP ONLY (2026-12-11): the two owner-locked oak Pass 2 LOD0 models (interior / woodland-grown and open-grown / edge)
//      decode with the workshop pins, byte sizes, per-node triangle counts, budgets and per-form reference dims (measured p95
//      crown radii); the LOD1 / LOD2 files (incl. the crown shell) are verified-only, never shipped; the three oak LOD0 textures
//      are embedded once each; every Sitka spruce Pass 5 LOD0 model decodes exactly as on the base commit 17025bd3 (the pilot
//      beech pinned here before was replaced by beech Pass 2, view25d-beech-pass2-20261211, whose checks live in U29);
//   B. form selection: an oak whose engine crown reaches an exposed rack boundary draws the open-grown form, every other oak the
//      interior form (all three art variants share one interior bucket group); a boundary shared with an adjoining shown rack is
//      inside continuous woodland (interior); the boundary of the rule; engine-driven scaling with the form's own reference;
//      display yaw kept; build / layer diagnostics count the forms;
//   C. no LOD switching: a large open-grown oak panned partly / fully past the viewport edge keeps its LOD0 model; no crown-shell
//      trunk stub;
//   D. cold-mount deadwood guard: oak stumps / snags / logs draw from their own V2 bark / cut-end textures while the TREES (Pass 2
//      crown) textures are still pending, never a procedural stand-in; while those V2 textures are themselves pending the oak
//      deadwood is hidden (pick proxies), not procedural;
//   E. picking and diagnostics report the drawn oak tier (growth form, LOD0, source GLB); no crown-shell material exists;
//   F. a TREES texture failure falls back cleanly to the V2 living oak (single form, no crown shell), diagnostics say so.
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

// Workshop exports/asset-manifest.json (owner-locked sessileOakPass2, 2026-12-10) and exports/SHA256SUMS.txt: per form x LOD
// file, [Trunk, Crown] triangles, bytes, SHA-256.
const PINS = {
  interior: [
    ['exports/sessile-oak-mature-lod0.glb', [312, 11424], 3147800, '63a6d90771adf5f6b3ea74dd0200544e09585ddf139000b2283c7753f1283167'],
    ['exports/sessile-oak-mature-lod1.glb', [84, 3238], 2454576, 'e424031495271199706b46a20d183698380cfa7e5c51e769649cbd11a70db707'],
    ['exports/sessile-oak-mature-lod2.glb', [16, 180], 1081436, '448af11e76b6b562ceb1321d3f9b627d5f91d3062b5fa7d917ff0aefbc94b337'],
  ],
  open: [
    ['exports/sessile-oak-mature-open-lod0.glb', [276, 11498], 2930260, 'db685440a3ecebafdbd947e24becff6c03850131029550f306bccae12fe14562'],
    ['exports/sessile-oak-mature-open-lod1.glb', [84, 3292], 2365664, '65246369eae6d18f97e7c9dda0c32cf554167ea2dca15a68fb2e0dddd2c69bbf'],
    ['exports/sessile-oak-mature-open-lod2.glb', [16, 210], 1091608, '72a0176d3f4724e0b902b061c26261380a5ec99da32455da6720bc0d5385d142'],
  ],
};
// Design heightM / dbhM / crownBaseM + the MEASURED visible crown radius (master p95) per form.
const REF = {
  interior: { heightM: 22.0, dbhM: 0.46, crownBaseM: 9.0, crownRadiusM: 4.11 },
  open: { heightM: 18.0, dbhM: 0.80, crownBaseM: 3.4, crownRadiusM: 8.30 },
};
const TEXTURES = {
  'sessile-oak-bark': 'textures/oak-pass2/oak_bark_albedo_1k.jpg',
  'sessile-oak-bark-normal': 'textures/oak-pass2/oak_bark_nor_gl_1k.jpg',
  'sessile-oak-foliage': 'textures/oak-pass2/oak_foliage_albedo_1k.png',
  'sessile-oak-impostor-interior': 'textures/oak-pass2/oak_impostor_albedo.png',
  'sessile-oak-impostor-open': 'textures/oak-pass2/oak_open_impostor_albedo.png',
};
// Decoded Sitka Pass 5 TREES models on the base commit 17025bd3 (same digest as U27 test-sitka-pass5.mjs). The pilot-beech entries
// were removed when beech Pass 2 replaced the pilot beech (view25d-beech-pass2-20261211; U29 pins the Sitka and oak digests again).
const UNCHANGED_BASE = {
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

// Mock Image (groups by data: URI length, CORE images by decoded content), as in U27.
const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const TREES_LENS = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map(uriLen));
const PINE_LENS = new Set(prov('pine-provenance.json').embeddedTextures.map(uriLen));
const PACK_LENS = new Set(['deadwood-provenance.json', 'regen-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => t.base64Bytes)));
const PATHS_LENS = new Set(prov('paths-road-provenance.json').embeddedTextures.map(uriLen));
assert.equal(TREES_LENS.size, 9, 'the 9 embedded TREES textures have distinct data: URI lengths (14 with the LOD2 atlases)');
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

// ---- A. Payload: two LOD0 models (LOD1 / LOD2 verified, not shipped), pins, budgets, references, textures; Sitka untouched ------
const trees = G.decodeTreesPayload();
const keyOf = (form, lod) => `${OAK}:${form === 'open' ? 'open' : 'mature'}:${lod}`;
let lodChecks = 0;
for (const form of ['interior', 'open']) {
  const m = trees.models[keyOf(form, 0)];
  const [file, nodeTris, bytes, pin] = PINS[form][0];
  const stat = treesProv.embeddedModels.find((s) => s.key === keyOf(form, 0));
  assert.equal(m.source, file, form + ' lod0 source');
  assert.equal(m.sourceSha256, pin, form + ' lod0 pin');
  assert.deepEqual([stat.triangles.Trunk, stat.triangles.Crown], nodeTris, form + ' lod0 Trunk / Crown triangles');
  assert.equal(m.triangles, nodeTris[0] + nodeTris[1], form + ' lod0 triangles');
  assert.equal(stat.bytes, bytes, form + ' lod0 bytes');
  assert.equal(treesProv.sessileOakPass2.forms[form].files.lod0.bytes, bytes, form + ' lod0 provenance bytes');
  assert.deepEqual({ ...m.reference }, REF[form], form + ' lod0 reference');
  assert.equal(m.growthForm, form, form + ' lod0 growth form');
  assert.equal(m.impostor, false, form + ' lod0 is not a crown shell');
  for (const lod of [1, 2]) {
    assert.equal(trees.models[keyOf(form, lod)], undefined, form + ' lod' + lod + ' not shipped');
    const ns = treesProv.sessileOakPass2.forms[form].files.notShipped['lod' + lod];
    assert.ok(ns.file === PINS[form][lod][0] && ns.sha256 === PINS[form][lod][3], form + ' lod' + lod + ' still pinned (verified input)');
  }
  lodChecks += 1;
}
ok(lodChecks === 2 && Object.keys(treesProv.source.glbSha256).filter((f) => f.includes('sessile-oak')).length === 6 &&
  !Object.keys(treesProv.source.glbSha256).some((f) => f.includes('master')) && Object.keys(treesProv.inputsFromArchivedCopies).length === 0,
  'the two oak Pass 2 R2 LOD0 models decode with the workshop pins, byte sizes, per-node triangle counts and per-form reference dims; the four LOD1 / LOD2 files are verified-only; no master GLB, no archived-copy input');
ok(ART.every((v) => trees.models[`${OAK}:${v}:0`].source === PINS.interior[0][0] && trees.models[`${OAK}:${v}:1`] === undefined && trees.models[`${OAK}:${v}:2`] === undefined) &&
  ['interior', 'open'].every((f) => { const t = trees.models[keyOf(f, 0)].triangles; return t >= 8000 && t <= 12000; }),
  'the three art variants alias the interior LOD0 model; LOD0 budgets met for both forms (11,736 / 11,774 in 8k-12k)');
ok(REF.interior.crownRadiusM === treesProv.sessileOakPass2.forms.interior.visibleCrownRadiusMaster.p95 &&
  REF.open.crownRadiusM === treesProv.sessileOakPass2.forms.open.visibleCrownRadiusMaster.p95 &&
  treesProv.sessileOakPass2.approval.locked === true && treesProv.sessileOakPass2.revision === 'R2',
  'per-form reference crownRadiusM is the owner-locked measured p95 visible crown radius (interior 4.11 m, open 8.30 m; manifest sessileOakPass2, locked R2)');
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
ok(!Object.keys(meta.materials).some((k) => /impostor/.test(k)) && !('impostorLod' in meta.oak) &&
  meta.materials['sessile-oak-branch'].texture === 'sessile-oak-bark' && Math.abs(meta.materials['sessile-oak-bark'].normalScale - 2.6) < 1e-5 &&
  Math.abs(meta.materials['sessile-oak-branch'].normalScale - 1.6) < 1e-5 && meta.materials['sessile-oak-foliage'].alpha === 'MASK' &&
  meta.oak.pass === 2 && meta.oak.formOfVariant.open === 'open' && ART.every((v) => meta.oak.formOfVariant[v] === 'interior'),
  'no crown-shell (or Sitka impostor) material in the payload; oak trunk bark 2.6 and limbs 1.6 on one set of bark maps; leaves MASK');
const oakTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(OAK + '-'));
const W_SHA = treesProv.source.textureSha256;
ok(oakTex.length === 3 && oakTex.every((t) => t.embedded && t.file === TEXTURES[t.key] && t.sha256 === W_SHA[t.file] && trees.textureMeta[t.key].uriBytes > 0) &&
  new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === treesProv.embeddedTextures.length &&
  !oakTex.some((t) => t.role === 'impostor') && !treesProv.embeddedTextures.some((t) => t.file.startsWith('textures/oak/')) &&
  ['sessile-oak-impostor-interior', 'sessile-oak-impostor-open'].every((k) => treesProv.closeUpOnly.droppedTextures.includes(k) && W_SHA[TEXTURES[k]]),
  'the three oak Pass 2 LOD0 textures (bark, bark normal, leaf atlas) are embedded once each from textures/oak-pass2; the two crown-shell bakes are pinned but not shipped');
const SITKA_LOD0 = Object.entries(UNCHANGED_BASE).filter(([k]) => k.endsWith(':0'));
ok(SITKA_LOD0.length === 3 && SITKA_LOD0.every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.keys(UNCHANGED_BASE).filter((k) => !k.endsWith(':0')).every((k) => trees.models[k] === undefined),
  'the 3 Sitka spruce Pass 5 LOD0 TREES models decode exactly as on the base commit 17025bd3 (every array and field); their LOD1 / LOD2 keys are gone');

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
  recOf('OAK-B-IN').growthForm === 'open' && recOf('OAK-B-OUT').growthForm === 'interior' && G.OAK_OPEN_EDGE_MIN_M === 3 && G.OAK_OPEN_VARIANT === 'open',
  'oaks whose crown reaches their rack boundary (distance <= max(3 m, crown radius)) draw the open-grown form, the others the interior form; exactly at the 3 m band open, 5 cm beyond interior');
let maxErr = 0;
for (const item of standItems) {
  const rec = recOf(item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF[rec.growthForm], item, dims));
}
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
ok(maxErr < 1e-5 && standItems.every((it) => Math.abs(recOf(it.treeId).dims.yaw - displayYaw(it.treeId)) < 1e-12 && recOf(it.treeId).edgeFacing === null),
  `engine heightM / dbhCm / crownBaseM / radiusM drive both forms through their own reference (max transform error ${maxErr.toExponential(2)}); both forms keep the display yaw`);
const st = layer.stats();
const lod0Batches = (form) => layer.meshes.filter((m) => m.userData.speciesId === OAK && m.userData.lod === 0 && m.visible && m.userData.growthForm === form).length;
ok(built.oak.draws === 'pass2' && built.oak.forms.open === 9 && built.oak.forms.interior === 9 && built.oak.withoutPolygon === 0 && built.oak.openSample.length > 0 &&
  built.oak.openSample.every((s) => s.edgeDistanceM <= s.bandM + 1e-9) && built.sitka.forms.interior === 0 &&
  st.oak.trees === 18 && st.oak.byForm.open === 9 && st.oak.byForm.interior === 9 &&
  lod0Batches('interior') === 3 && lod0Batches('open') === 3 && layer.meshes.every((m) => m.userData.lod === 0),
  `diagnostics: build oak forms ${JSON.stringify(built.oak.forms)} (Sitka counters untouched), layer byForm ${JSON.stringify(st.oak.byForm)}; the three art variants share ONE interior bucket group (3 LOD0 batches: trunk bark, limbs, leaves), the open form one more (3)`);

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
    items: spots[k].map(([id, x, z]) => oakItem(id, x, z, { radiusM: 4.11, heightM: 22, dbhCm: 46, crownBaseM: 9, v: 100 - z })) }));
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

// ---- C. No LOD switching for a large open-grown oak panned past the viewport edge; no crown-shell stub ------------------------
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
    assert.ok(rows.every((_, k) => { const t = al.tierOf(`OAK-PAN-${k}`); return t.lod === 0 && t.impostor === false && t.growthForm === 'open' && t.source === PINS.open[0][0]; }));
  }
  ok(!('updateLod' in al) && al.stats().updates === updates && al.meshes.every((m, i) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',') === before[i]),
    'large open-grown oaks partly past the edge, in view or far off screen all keep their LOD0 model: no LOD switch, no crown-shell pop, instances never rewritten');
  panBuilt.dispose();
}
{
  // High engine crown base: no crown-shell LOD, so no stub to lengthen; the LOD0 trunk batch draws the engine trunk transform.
  const stubArea = { ...standArea, areaId: 'MA-OSTUB', items: [oakItem('OAK-STUB-I', 30, 30, { heightM: 18, crownBaseM: 13, radiusM: 3, dbhCm: 40 })] };
  const stubBuilt = G.buildStandScene({ ...standFrame, areaId: 'MA-OSTUB', visibleAreas: [stubArea] }, prims);
  const rec = stubBuilt.assetLayer.records[0];
  const trunk = stubBuilt.assetLayer.meshes.find((m) => m.userData.speciesId === OAK && m.userData.node === 'Trunk');
  ok(rec.growthForm === 'interior' && !('impostorTrunkMatrix' in rec) && !('impostorStubsLengthened' in stubBuilt.oak) &&
    Array.from(trunk.instanceMatrix.array.slice(0, 16)).every((x, k) => Math.abs(x - rec.trunkMatrix[k]) < 1e-6),
    'with a high engine crown base the oak draws its LOD0 trunk on the engine trunk transform (no crown-shell stub any more)');
  stubBuilt.dispose();
}

// ---- E. Picking and diagnostics report the drawn oak tier (LOD0, the only tier) ------------------------------------------
const pickItem = standItems.find((it) => it.treeId === 'OAK-E-0');
const ray = new Raycaster(new Vector3(pickItem.xM, 60, -pickItem.zM), new Vector3(0, -1, 0));
const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
const tierA = pick ? layer.tierOf(pick.treeId) : null;
ok(pick && pick.treeId === 'OAK-E-0' && tierA.speciesId === OAK && tierA.growthForm === 'open' && tierA.lod === 0 && tierA.impostor === false &&
  tierA.source === PINS.open[0][0] && tierA.sourceSha256 === PINS.open[0][3],
  `picking an edge oak (pick proxy) reports its drawn tier (open-grown LOD0 GLB): ${JSON.stringify(tierA)}`);
const tier0 = layer.tierOf('OAK-I-1');
ok(tier0.lod === 0 && tier0.growthForm === 'interior' && tier0.impostor === false && tier0.source === PINS.interior[0][0] &&
  !layer.meshes.some((m) => m.userData.impostor && m.userData.speciesId === OAK) && !('impostorTrees' in layer.stats().oak),
  'an interior oak reports the interior LOD0 GLB; no oak crown-shell batch exists');
const d = prims.assets.diagnostics();
ok(d.trees.oak.draws === 'pass2' && d.trees.oak.pass === 2 && d.trees.oak.revision === 'R2' && d.trees.oak.openVariant === 'open' &&
  Object.entries(d.trees.oak.forms).every(([form, f]) => f.model.lod === 0 && f.model.source === PINS[form][0][0] && f.model.sourceSha256 === PINS[form][0][3] &&
    f.model.impostor === false) && d.trees.oak.textures.length === 3 && d.livingDrawSource[OAK] === 'trees' &&
  !d.trees.materials.some((m) => /sessile-oak-impostor/.test(m.name)) && !('impostorLod' in d.trees.oak),
  'asset diagnostics report the oak Pass 2 tier source per form (LOD0 pins), its three textures and no crown-shell material (draws=pass2)');
prims.setCrownOpacity(true);
const oakLeaves = prims.assets.foliageMaterials.filter((m) => m.name === 'asset-sessile-oak-foliage');
const reduced = oakLeaves.length === 1 && oakLeaves.every((m) => m.transparent && m.opacity < 1 && !m.depthWrite);
prims.setCrownOpacity(false);
ok(reduced && oakLeaves.every((m) => !m.transparent && m.opacity === 1 && m.alphaTest === 0.45 && m.depthWrite),
  'the Crown Transparency toggle reaches the oak leaf cut-out (the only oak crown material now) and restores it exactly');
built.dispose();

// ---- D. Cold-mount deadwood guard: oak deadwood never waits for (or flashes before) the Pass 2 crown textures -----------------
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
  const G1 = await import(geometryUrl + '?case=oak-cold');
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
  // (2) CORE decodes, TREES (Pass 2 crown textures) still held: the oak stump / snag / log draw from the V2 asset pack.
  await mocks.release('core');
  await mocks.release('pine');
  await assets.whenCoreReady;
  const mid = G1.buildStandScene(dwFrame, { ...shared, assets });
  const dwBatches = oakV2Deadwood(mid);
  ok(assets.treesState === 'pending' && mocks.parked.trees.length === 9 && assets.deadwoodTextureStates[OAK] === 'ready' &&
    mid.counts.assetStumps === 1 && mid.counts.assetSnags === 1 && mid.counts.assetLogs === 1 && drawnProcedural(mid).length === 0 && dwBatches.length >= 3 &&
    dwBatches.every((m) => [].concat(m.material).every((mat) => !mat.map || !mat.map.name.startsWith('asset:trees:'))) &&
    mid.species.find((s) => s.speciesId === OAK).renderPath === 'hidden' && mid.oak.draws === 'hidden',
    `TREES pending (9 images held), oak V2 deadwood textures decoded: the oak stump, snag and log draw from the V2 asset pack (${dwBatches.length} batches, never a Pass 2 TREES texture); living oak hidden (no flash)`);
  mid.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const ready = G1.buildStandScene(dwFrame, { ...shared, assets });
  ok(ready.oak.draws === 'pass2' && ready.species.find((s) => s.speciesId === OAK).renderPath === 'asset' && ready.counts.assetStumps === 1 && ready.counts.assetLogs === 1,
    'once the TREES images decode, living oak draws Pass 2 and the deadwood is unchanged');
  ready.dispose();
  await mocks.release('packs');
  await mocks.release('paths');
  assets.dispose();
  shared.dispose();
}

// ---- E2. Mounted adapter: oak diagnostics follow the cold mount (hidden -> Pass 2) and report the drawn tier -------------------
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
  globalThis.__OakFakeRenderer = FakeRenderer;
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
        source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__OakFakeRenderer(')
          .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
      };
    },
  });
  globalThis.window = { ...evt, devicePixelRatio: 1 };
  globalThis.document = { ...evt, createElement: element, getElementById: () => null };
  globalThis.getComputedStyle = (x) => x.style;
  const mocks = installMockImages(() => 'hold');
  const A = await import(adapterUrl + '?case=oak-adapter');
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
  ok(q2.oak.draws === 'pass2' && q2.oak.forms.interior === 1 && q2.oak.forms.open === 0 && q2.assets.trees.oak.draws === 'pass2' &&
    tier && tier.speciesId === OAK && tier.growthForm === 'interior' && tier.source === PINS.interior[tier.lod][0],
    `mounted adapter: once TREES settles diagnostics.oak reports Pass 2 (forms ${JSON.stringify(q2.oak.forms)}) and the drawn tier ${JSON.stringify(tier)}`);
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
  const G2 = await import(geometryUrl + '?case=oak-trees-fail');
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
    `a TREES texture failure falls back to the V2 living oak (no growth forms, no crown shell, sources ${[...new Set(oakTiers.map((t) => t.source))].join(', ')})`);
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

prims.dispose();
console.log(`OAK-PASS2 PASS: ${passed} assertions`);
