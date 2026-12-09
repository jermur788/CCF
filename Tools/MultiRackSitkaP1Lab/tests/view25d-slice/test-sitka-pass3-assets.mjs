#!/usr/bin/env node
// U25 — Sitka spruce Pass 3 "crisp tiers" in the Angled 2.5D view (task multi-2d-sitka-pass3-assets-v1).
// Deterministic Node assertions:
// - payload: the generated SITKA3 block is byte-identical to sitka3-provenance.json, sits between TREES and HEDGEROW (REGEN
//   last), and decodes to 15 models (interior via the 3 art labels + edge + open, x LOD 0/1/2) from the 9 pinned interactive
//   GLBs (no master), with the Pass 3 triangle counts and per-form reference dimensions (visible crown radius p95
//   2.63 / 3.42 / 3.94 m); the needle atlas and three impostor atlases decode to the provenance bytes; the two bark textures
//   are shared (never embedded again);
// - runtime: SITKA3 replaces the TREES Sitka models in place; one material per key shared by every form / LOD (stem bark
//   normal scale 3.2, branch 2.0, foliage cut-out 0.45 with alpha-to-coverage and COLOR_0 tier shading, impostors 0.5);
//   oak / beech materials untouched; the crown-transparency toggle keeps each cut-out's own cutoff;
// - growth-form display rule: edge band / outward yaw (model +X faces out of the rack, within the deterministic jitter),
//   open-grown by crown-base ratio, interior otherwise; engine H / D / B / R still drive every trunk / crown transform;
// - far-detail LOD rule: on-screen Sitka below the LOD1 thresholds keeps LOD1 (>= 56 px, hysteresis 46 px) under a
//   360-tree budget, LOD2 only for tiny / over-budget / off-screen trees; other species unchanged;
// - fallbacks and lifecycle: a SITKA3 decode failure keeps the TREES (pass-1) Sitka; a TREES failure disables SITKA3; CORE
//   readiness gates Sitka; disposal releases every SITKA3 geometry / material / texture exactly once.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Matrix4, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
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
const prov = JSON.parse(readFileSync(join(dir, 'assets/sitka3-provenance.json'), 'utf8'));
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const FORMS = ['interior', 'edge', 'open'];
const ART = ['mature', 'dominant', 'suppressed'];
const REF = {
  interior: { heightM: 22.0, dbhM: 0.34, crownBaseM: 8.0, crownRadiusM: 2.63 },
  edge: { heightM: 22.0, dbhM: 0.38, crownBaseM: 1.7, crownRadiusM: 3.42 },
  open: { heightM: 20.0, dbhM: 0.50, crownBaseM: 1.1, crownRadiusM: 3.94 },
};
const TRIS = { interior: [8118, 2230, 120], edge: [10276, 2726, 120], open: [10600, 2862, 120] };
const keyOf = (form, lod) => `sitka-spruce:${form === 'interior' ? 'mature' : form}:${lod}`;

const G = await import(GEOMETRY);

// ---- 1. Payload integrity -------------------------------------------------------------------------------------------
const begin = geometryText.indexOf('// ==== BEGIN GENERATED SITKA3 PAYLOAD');
const endMark = '// ==== END GENERATED SITKA3 PAYLOAD ==== //';
const end = geometryText.indexOf(endMark, begin) + endMark.length + 1;
const block = geometryText.slice(begin, end);
ok(begin > 0 && sha(Buffer.from(block, 'utf8')) === prov.output.generatedBlockSha256 && Buffer.byteLength(block) === prov.output.generatedBlockBytes,
  `SITKA3 block in geometry.js is byte-identical to sitka3-provenance.json (${prov.output.generatedBlockBytes} bytes, sha256 ${prov.output.generatedBlockSha256.slice(0, 12)}..)`);
ok(geometryText.indexOf('END GENERATED TREES PAYLOAD') < begin && end <= geometryText.indexOf('BEGIN GENERATED HEDGEROW PAYLOAD') &&
  geometryText.trimEnd().endsWith('// ==== END GENERATED REGEN PAYLOAD ==== //'),
  'SITKA3 block sits between TREES and HEDGEROW (REGEN stays last)');
const s3 = G.decodeSitka3Payload();
const expectedKeys = [...ART.flatMap((v) => [0, 1, 2].map((l) => `sitka-spruce:${v}:${l}`)), ...['edge', 'open'].flatMap((f) => [0, 1, 2].map((l) => `sitka-spruce:${f}:${l}`))].sort();
ok(s3.format === 'ccf-view25d-sitka3/1' && JSON.stringify(Object.keys(s3.models).sort()) === JSON.stringify(expectedKeys),
  '15 SITKA3 models decoded (interior x mature/dominant/suppressed + edge + open, x LOD 0/1/2)');
const sources = new Set(Object.values(s3.models).map((m) => m.source));
ok(sources.size === 9 && [...sources].every((s) => /^exports\/sitka-spruce-mature(-edge|-open)?-lod[012]\.glb$/.test(s) && !/master/.test(s)) &&
  Object.values(s3.models).every((m) => m.sourceSha256 === prov.source.glbSha256[m.source]),
  'sources = exactly the 9 pinned interactive LOD GLBs (no master), each SHA-256 equal to the provenance pin');
ok(FORMS.every((f) => [0, 1, 2].every((l) => s3.models[keyOf(f, l)].triangles === TRIS[f][l] && s3.models[keyOf(f, l)].growthForm === f &&
  Object.keys(REF[f]).every((k) => s3.models[keyOf(f, l)].reference[k] === REF[f][k]) && Object.keys(s3.models[keyOf(f, l)].reference).length === 4)) &&
  ART.every((v) => [0, 1, 2].every((l) => s3.models[`sitka-spruce:${v}:${l}`].source === s3.models[keyOf('interior', l)].source)),
  `Pass 3 triangles ${JSON.stringify(TRIS)}, per-form reference dims (visible radius p95 2.63 / 3.42 / 3.94 m); art labels alias the interior form`);
ok(Object.values(s3.models).every((m) => m.primitives.every((p) => p.color && p.color.length === p.vertexCount * 3)) &&
  FORMS.every((f) => JSON.stringify(s3.models[keyOf(f, 2)].primitives.map((p) => p.node + '/' + p.material).sort()) ===
    JSON.stringify(['Crown/sitka-spruce-impostor-' + f, 'Trunk/sitka-spruce-bark'])) &&
  FORMS.every((f) => JSON.stringify(s3.models[keyOf(f, 0)].primitives.map((p) => p.node + '/' + p.material).sort()) ===
    JSON.stringify(['Crown/sitka-spruce-branch', 'Crown/sitka-spruce-foliage', 'Trunk/sitka-spruce-bark'])),
  'every primitive keeps its COLOR_0 tint (Pass 3 tier shading); LOD0/1 = stem bark + branch + foliage, LOD2 = stem bark + form impostor');
const embedded = prov.embeddedTextures.filter((t) => t.embedded);
let bytesOk = 0;
for (const t of embedded) {
  const m = block.match(new RegExp('"' + t.key + '": \\{ meta: [^\\n]*, uri: \\[\\n([\\s\\S]*?)\\n  \\]\\.join'));
  assert.ok(m, t.key + ' uri lines');
  const uri = m[1].split('\n').map((l) => l.trim().replace(/^'|',$/g, '')).join('');
  const raw = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  assert.equal(sha(raw), t.embeddedSha256, t.key + ' bytes');
  assert.equal(raw.length, t.embeddedBytes, t.key + ' length');
  if (t.key === 'sitka-spruce-foliage') assert.equal(sha(raw), prov.source.textureSha256[t.file], 'needle atlas embedded byte-for-byte');
  else assert.equal(t.size, '1024x512', t.key + ' downsampled');
  bytesOk += 1;
}
ok(bytesOk === 4 && s3.textureKeys.length === 6,
  'needle atlas (byte-for-byte the pinned workshop file) + 3 impostor atlases (1024 x 512) decode to the provenance bytes');
ok(s3.textureMeta['sitka-spruce-bark'].sharedWith === 'sitka-spruce-bark' && s3.textureMeta['sitka-spruce-bark'].uriBytes === 0 &&
  s3.textureMeta['sitka-spruce-bark-normal'].sharedWith === 'scots-pine-bark-normal' && s3.textureMeta['sitka-spruce-bark-normal'].uriBytes === 0 &&
  /"sitka-spruce-bark": \{ meta: [^\n]*, uri: null \},/.test(block) && /"sitka-spruce-bark-normal": \{ meta: [^\n]*, uri: null \},/.test(block),
  'the Sitka bark colour / normal maps are byte-identical to textures already embedded and are shared, never embedded again');

// ---- 2. Runtime models + materials (Node: no image decoder) --------------------------------------------------------
const primitives = G.createSharedPrimitives();
const assets = primitives.assets;
ok(assets.sitkaGrowthForms === true && JSON.stringify(assets.farDetailSpecies) === '["sitka-spruce"]' && assets.speciesReady('sitka-spruce') &&
  assets.diagnostics().sitka3.state === 'decoded' && assets.diagnostics().trees.state === 'decoded',
  'SITKA3 decoded: growth forms available, Sitka is the far-detail species, speciesReady(sitka-spruce)');
ok(FORMS.every((f) => [0, 1, 2].every((l) => assets.modelFor('sitka-spruce', f === 'interior' ? 'mature' : f, l).triangles === TRIS[f][l])) &&
  ART.every((v) => assets.modelFor('sitka-spruce', v, 0).triangles === 8118),
  'modelFor(sitka-spruce, <art label | edge | open>, lod) resolves to the SITKA3 models (replaced in place)');
const mats = {};
for (const f of FORMS) for (const l of [0, 1, 2]) for (const p of assets.modelFor('sitka-spruce', f === 'interior' ? 'mature' : f, l).primitives) {
  const k = p.material.userData.glbMaterials.join('+');
  (mats[p.material.name] = mats[p.material.name] || new Set()).add(p.material);
  assert.ok(k.length > 0, 'glbMaterials recorded');
}
const one = (name) => { assert.equal(mats[name] && mats[name].size, 1, name + ' shared'); return [...mats[name]][0]; };
const stem = one('asset-sitka-spruce-realistic-bark'), branch = one('asset-sitka-spruce-branch'), foliage = one('asset-sitka-spruce-foliage');
const imps = FORMS.map((f) => one('asset-sitka-spruce-impostor-' + f));
ok(Object.keys(mats).length === 6 && stem.normalScale.x === 3.2 && branch.normalScale.x === 2 && stem.vertexColors && branch.vertexColors &&
  foliage.alphaTest === 0.45 && foliage.alphaToCoverage === true && foliage.side === 2 && foliage.vertexColors && foliage.transparent === false &&
  imps.every((m) => m.alphaTest === 0.5 && m.alphaToCoverage === true && m.side === 2 && m.vertexColors),
  'one material per key shared by every form / LOD: stem bark (normal 3.2), branch (2.0), foliage (cut-out 0.45, alpha-to-coverage, COLOR_0), 3 impostors (0.5)');
const oakFoliage = assets.modelFor('sessile-oak', 'mature', 0).primitives.find((p) => p.role === 'foliage').material;
ok(oakFoliage.alphaToCoverage === false && oakFoliage.alphaTest === 0.45 && assets.foliageMaterials.includes(foliage) && imps.every((m) => assets.foliageMaterials.includes(m)),
  'oak foliage untouched (no alpha-to-coverage); Sitka foliage + impostors join the crown-transparency material list');
primitives.setCrownOpacity(true);
const seeThrough = [foliage.alphaTest, imps[0].alphaTest, foliage.alphaToCoverage, oakFoliage.alphaTest, foliage.transparent];
primitives.setCrownOpacity(false);
ok(seeThrough[0] < 0.45 && Math.abs(seeThrough[1] / seeThrough[0] - 0.5 / 0.45) < 1e-9 && seeThrough[2] === false && Math.abs(seeThrough[3] - seeThrough[0]) < 1e-12 &&
  seeThrough[4] === true && foliage.alphaTest === 0.45 && imps[0].alphaTest === 0.5 && foliage.alphaToCoverage === true && foliage.transparent === false,
  'crown transparency: each cut-out scales its own cutoff (impostor 0.5, foliage 0.45), alpha-to-coverage off while see-through, all restored');

// ---- 3. Growth-form display rule --------------------------------------------------------------------------------------
const square = [{ xm: 0, zm: 0 }, { xm: 60, zm: 0 }, { xm: 60, zm: 60 }, { xm: 0, zm: 60 }];
const facing = (yaw, nx, nz) => Math.cos(yaw) * nx + Math.sin(yaw) * nz;
const east = G.sitkaGrowthForm(square, 59, 30, 22, 8, 2.6, 12345);
const north = G.sitkaGrowthForm([...square].reverse(), 30, 59.2, 22, 8, 2.6, 777);
const mid = G.sitkaGrowthForm(square, 30, 30, 22, 8, 2.6, 1);
const openTree = G.sitkaGrowthForm(square, 30, 30, 20, 3.5, 3.9, 1);
ok(east.form === 'edge' && facing(east.yaw, 1, 0) >= Math.cos(G.SITKA_EDGE_YAW_JITTER_RAD) - 1e-9 &&
  north.form === 'edge' && facing(north.yaw, 0, 1) >= Math.cos(G.SITKA_EDGE_YAW_JITTER_RAD) - 1e-9 &&
  JSON.stringify(G.sitkaGrowthForm(square, 59, 30, 22, 8, 2.6, 12345)) === JSON.stringify(east),
  'edge trees (within the band of the rack boundary, either polygon winding) face +X outward within the deterministic 15 degree jitter');
ok(mid.form === 'interior' && mid.yaw === null && openTree.form === 'open' && openTree.yaw === null &&
  // radius 2.6 m -> band 1.95 m; radius 0.5 m -> band clamped up to 1.5 m; radius 6 m -> clamped down to 3.0 m.
  G.sitkaGrowthForm(square, 57.9, 30, 22, 8, 2.6, 1).form === 'interior' && G.sitkaGrowthForm(square, 58.1, 30, 22, 8, 2.6, 1).form === 'edge' &&
  G.sitkaGrowthForm(square, 58.4, 30, 22, 8, 0.5, 1).form === 'interior' && G.sitkaGrowthForm(square, 58.6, 30, 22, 8, 0.5, 1).form === 'edge' &&
  G.sitkaGrowthForm(square, 56.9, 30, 22, 8, 6, 1).form === 'interior' && G.sitkaGrowthForm(square, 57.1, 30, 22, 8, 6, 1).form === 'edge',
  'interior away from the boundary, open-grown for crown base <= 0.2 x height, edge band = clamp(0.75 x radius, 1.5, 3.0) m');

// ---- 4. Stand: engine-driven transforms, growth forms and edge orientation -----------------------------------------
const area = { areaId: 'MA-S3', extent: { minXM: 0, minZM: 0, sideM: 60 }, polygon: square, groundElevations: [], planted: [], items: [] };
const spots = [[1.2, 30, 9], [58.8, 30, 9], [30, 1.0, 9], [30, 59, 9], [30, 30, 9], [24, 24, 3.2], [36, 36, 10], [20, 40, 2.8], [44, 18, 7.5]];
spots.forEach(([x, z, b], i) => area.items.push({ treeId: `MA-S3-${String(i + 1).padStart(4, '0')}`, u: x, v: z, xM: x, zM: z, elevationM: 0,
  dbhCm: 26 + i, heightM: 18 + i * 0.6, crownBaseM: b, radiusM: 2.2 + (i % 3) * 0.4, status: 'Living', isCrop: false, speciesId: 'sitka-spruce',
  standsAsSnag: false, decayStageIndex: -1 }));
const built = G.buildStandScene({ areaId: 'MA-S3', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [area] }, primitives);
const layer = built.assetLayer;
let maxErr = 0;
const forms = {};
let outward = 1;
for (const item of area.items) {
  const rec = layer.records.find((r) => r.treeId === item.treeId);
  forms[item.treeId] = rec.growthForm;
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: 0 };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, assets.modelFor('sitka-spruce', rec.variant, 0).reference, item, dims));
  if (rec.growthForm === 'edge') {
    // Model +X through the crown matrix, back to world (scene z = -world z), against the outward normal of the nearest edge.
    const x = new Vector3(1, 0, 0).transformDirection(new Matrix4().fromArray(rec.crownMatrix));
    const e = G.nearestRackEdge(square, item.xM, item.zM);
    outward = Math.min(outward, (x.x * e.nx + -x.z * e.nz) / Math.hypot(x.x, x.z));
  }
}
const want = ['edge', 'edge', 'edge', 'edge', 'interior', 'open', 'interior', 'open', 'interior'];
ok(JSON.stringify(area.items.map((it) => forms[it.treeId])) === JSON.stringify(want),
  `growth forms in the stand: ${want.join(', ')} (four boundary trees edge, low crown bases open, others interior)`);
ok(maxErr < 1e-5, `all 9 Sitka trunk / crown transforms reproduce engine H / DBH / B and crown footprint with each form's own reference (max error ${maxErr.toExponential(2)})`);
ok(outward >= Math.cos(G.SITKA_EDGE_YAW_JITTER_RAD + Math.PI / 90) - 1e-6, `every edge tree's open +X side faces out of the rack (worst cos ${outward.toFixed(4)})`);
const sitkaGroups = new Set(layer.meshes.filter((m) => m.userData.speciesId === 'sitka-spruce').map((m) => m.userData.variant));
ok(sitkaGroups.size === 3, `one bucket group per growth form drawn (${[...sitkaGroups].join(', ')})`);
built.dispose();

// ---- 5. Far-detail LOD rule ---------------------------------------------------------------------------------------------
const big = { areaId: 'MA-FD', extent: { minXM: 0, minZM: 0, sideM: 120 }, polygon: [{ xm: 0, zm: 0 }, { xm: 120, zm: 0 }, { xm: 120, zm: 120 }, { xm: 0, zm: 120 }],
  groundElevations: [], planted: [], items: [] };
for (let i = 0; i < 400; i++) {
  big.items.push({ treeId: `MA-FD-${String(i + 1).padStart(4, '0')}`, u: 10 + (i % 20) * 5, v: 10 + Math.floor(i / 20) * 5, xM: 10 + (i % 20) * 5,
    zM: 10 + Math.floor(i / 20) * 5, elevationM: 0, dbhCm: 30, heightM: 20, crownBaseM: 8, radiusM: 2.5, status: 'Living', isCrop: false,
    speciesId: 'sitka-spruce', standsAsSnag: false, decayStageIndex: -1 });
}
for (let i = 0; i < 6; i++) {
  big.items.push({ treeId: `MA-FD-O${i}`, u: 5, v: 10 + i * 5, xM: 5, zM: 10 + i * 5, elevationM: 0, dbhCm: 40, heightM: 20, crownBaseM: 7, radiusM: 2.5,
    status: 'Living', isCrop: false, speciesId: 'sessile-oak', standsAsSnag: false, decayStageIndex: -1 });
}
const fd = G.buildStandScene({ areaId: 'MA-FD', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [big] }, primitives);
const fl = fd.assetLayer;
const view = (pxPerM) => ({ viewProjection: new Matrix4().makeScale(0.004, 0.004, 0.004), pxPerM, viewportWidthPx: 1600, viewportHeightPx: 1000 });
const R = G.ASSET_LOD_RULES;
const lodOfSpecies = (sp) => { const c = [0, 0, 0]; for (const r of fl.records) if (r.speciesId === sp) c[fl.lodOf(r.treeId)] += 1; return c; };
fl.updateLod(view(100 / 5)); // crowns 100 px wide: below the LOD1 thresholds, above the far-detail threshold
const a = fl.stats(), aSitka = lodOfSpecies('sitka-spruce'), aOak = lodOfSpecies('sessile-oak');
ok(R.farDetailEnterPx === 56 && R.farDetailExitPx === 46 && R.farDetailBudget === 360 && a.farDetailTrees === 360 &&
  JSON.stringify(aSitka) === '[0,360,40]' && JSON.stringify(aOak) === '[0,0,6]',
  `100 px crowns: 360 Sitka keep LOD1 under the far-detail budget, 40 over budget use LOD2; oak unchanged at LOD2 (Sitka ${aSitka}, oak ${aOak})`);
fl.updateLod(view(50 / 5)); // 50 px: incumbents keep LOD1 (>= exit 46 px), the others drop to LOD2
const b = lodOfSpecies('sitka-spruce');
ok(JSON.stringify(b) === '[0,360,40]' && fl.stats().farDetailTrees === 360, `hysteresis: at 50 px the 360 incumbents keep LOD1, newcomers stay LOD2 (${b})`);
fl.updateLod(view(40 / 5)); // 40 px: genuinely tiny -> impostor
ok(JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,400]' && fl.stats().farDetailTrees === 0, 'tiny crowns (40 px): every Sitka uses the LOD2 impostor');
fl.updateLod(view(200 / 5)); // 200 px: regular LOD1 budget (28), the rest keep LOD1 as far detail
const c200 = fl.stats();
// 406 regular LOD1 candidates: 28 kept, 378 demoted; at least 372 of those are Sitka (>= 56 px) -> far detail capped at 360.
ok(c200.lodCounts[0] === 0 && c200.farDetailTrees === 360 && c200.lodCounts[1] === 28 + 360 && c200.lodCounts[1] + c200.lodCounts[2] === 406 &&
  lodOfSpecies('sessile-oak')[1] + lodOfSpecies('sitka-spruce')[1] === 388,
  `200 px: 28 regular LOD1 + 360 far-detail LOD1, the rest LOD2 (lodCounts ${c200.lodCounts}, far ${c200.farDetailTrees})`);
const offscreen = { viewProjection: new Matrix4().makeTranslation(50, 50, 0), pxPerM: 20, viewportWidthPx: 1600, viewportHeightPx: 1000 };
fl.updateLod(offscreen);
ok(JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,400]', 'off-screen Sitka use LOD2 (offscreenLod)');
fd.dispose();

// ---- 6. Fallbacks ---------------------------------------------------------------------------------------------------------
const realAtob = globalThis.atob;
const s3B64 = 4 * Math.ceil(prov.output.binaryBlobBytes / 3);
globalThis.atob = (s) => { if (s.length === s3B64) throw new Error('injected sitka3 atob'); return realAtob(s); };
const G4 = await import(GEOMETRY + '?case=sitka3-atob');
let fb;
try { fb = G4.createAssetPrimitives(); } finally { globalThis.atob = realAtob; }
ok(fb.diagnostics().sitka3.state === 'unavailable' && /injected sitka3 atob/.test(fb.diagnostics().sitka3.error) && fb.sitkaGrowthForms === false &&
  fb.farDetailSpecies.length === 0 && fb.modelFor('sitka-spruce', 'mature', 0).triangles === 10414 && fb.modelFor('sitka-spruce', 'edge', 0) === null &&
  fb.speciesReady('sitka-spruce'),
  'a SITKA3 decode failure keeps the TREES pass-1 Sitka (10,414-triangle LOD0), no growth forms, no far-detail rule');
fb.dispose();
const treesProv = JSON.parse(readFileSync(join(dir, 'assets/trees-provenance.json'), 'utf8'));
const treesB64 = 4 * Math.ceil(treesProv.output.binaryBlobBytes / 3);
globalThis.atob = (s) => { if (s.length === treesB64) throw new Error('injected trees atob'); return realAtob(s); };
const G5 = await import(GEOMETRY + '?case=trees-atob');
let fb2;
try { fb2 = G5.createAssetPrimitives(); } finally { globalThis.atob = realAtob; }
ok(fb2.diagnostics().sitka3.state === 'unavailable' && fb2.modelFor('sitka-spruce', 'mature', 0).triangles === 11522 && fb2.sitkaGrowthForms === false,
  'a TREES decode failure also leaves SITKA3 unused (its bark image is the TREES one): the V2 Sitka fallback stays whole');
fb2.dispose();

// ---- 7. Readiness + exactly-once disposal (mock Image) -------------------------------------------------------------------
class MockImage { constructor() { this.onload = null; this.onerror = null; this.width = 4; this.height = 4; } set src(s) { this._s = s; queueMicrotask(() => this.onload && this.onload()); } get src() { return this._s; } decode() { return Promise.resolve(); } }
const parked = [];
class HeldImage extends MockImage { set src(s) { this._s = s; parked.push(() => this.onload && this.onload()); } get src() { return this._s; } }
const G6 = await import(GEOMETRY + '?case=sitka3-pending');
globalThis.document = {};
globalThis.Image = HeldImage;
let pending;
try { pending = G6.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
ok(!pending.speciesReady('sitka-spruce'), 'while the CORE images (incl. the SITKA3 atlases) are pending, Sitka is not drawn');
for (const f of parked.splice(0)) f();
await pending.whenReady;
ok(pending.speciesReady('sitka-spruce') && pending.diagnostics().sitka3.textures.every((t) => t.decoded),
  'once released, Sitka is ready and every SITKA3 texture (own + shared) is decoded');
pending.dispose();
const G7 = await import(GEOMETRY + '?case=sitka3-dispose');
globalThis.document = {};
globalThis.Image = MockImage;
let textured;
try { textured = G7.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
await textured.whenReady;
const counts = new Map();
const watch = (o) => { if (o && !counts.has(o)) { counts.set(o, 0); o.addEventListener('dispose', () => counts.set(o, counts.get(o) + 1)); } };
for (const f of FORMS) for (const l of [0, 1, 2]) for (const p of textured.modelFor('sitka-spruce', f === 'interior' ? 'mature' : f, l).primitives) {
  watch(p.geometry); watch(p.material); if (p.material.map) watch(p.material.map); if (p.material.normalMap) watch(p.material.normalMap);
}
const tStem = textured.modelFor('sitka-spruce', 'mature', 0).primitives.find((p) => p.material.name === 'asset-sitka-spruce-realistic-bark').material;
const tImp = textured.modelFor('sitka-spruce', 'edge', 2).primitives.find((p) => p.role === 'foliage').material;
ok(tStem.normalMap && tStem.normalMap.name === 'asset:scots-pine-bark-normal' && tStem.map.name === 'asset:sitka-spruce-bark' &&
  tImp.map && tImp.map.name === 'asset:sitka-spruce-impostor-edge',
  'textured: stem bark samples the shared Sitka bark + pine normal map; the edge impostor samples its own atlas');
textured.dispose();
textured.dispose();
ok(counts.size >= 20 && [...counts.values()].every((n) => n === 1), `dispose() twice releases each of the ${counts.size} Sitka Pass 3 geometries / materials / textures exactly once`);

primitives.dispose();
console.log(`SITKA-PASS3-ASSETS PASS: ${passed} assertions`);
