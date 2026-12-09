#!/usr/bin/env node
// U25 — Sitka spruce Pass 3 "crisp tiers" in the Angled 2.5D view (task multi-2d-sitka-pass3-assets-v1, repair 2).
// Deterministic Node assertions:
// - payload: the generated SITKA3 block is byte-identical to sitka3-provenance.json, sits between TREES and HEDGEROW (REGEN
//   last), and decodes to 24 models (interior via the 3 art labels + edge + open, x LOD slots 0-3) from the 9 pinned interactive
//   GLBs (no master): slot 0/1 = LOD0/LOD1, slot 2 = far LOD derived from LOD1, slot 3 = the 120-triangle impostor; per-form
//   reference dimensions (visible crown radius p95 2.63 / 3.42 / 3.94 m); the needle and impostor atlases decode to the
//   provenance bytes under their OWN keys; the two bark textures are shared; the provenance records no machine path (R5);
// - runtime: SITKA3 models for Sitka while its texture group is usable; one material per key shared by every form / LOD
//   (stem bark 3.2, branch 2.0, foliage cut-out 0.45 with alpha-to-coverage + COLOR_0, impostors 0.5); TREES pass-1 Sitka
//   materials kept as the fallback; oak / beech untouched; crown transparency keeps each cut-out's own cutoff;
// - growth-form display rule and engine-driven transforms; edge trees face +X out of the rack;
// - LOD (R1, R7): budget overflow and normal zoom use the derived far LOD 2, never the impostor; LOD 3 only for crowns under
//   40 px (hysteresis 48 px), on- or off-screen, so a large crown panned just past the on-screen margin whose far-LOD cards
//   still cross the viewport keeps LOD 2; other species unchanged; far LOD costs <= ~1.2x the pass-1 718-triangle far LOD;
// - readiness / fallbacks (R2, R3, R6, R8): own SITKA3 group (living Sitka hidden while pending, CORE species and every V2
//   deadwood asset - Sitka stumps / snags / logs included - unaffected; diagnostics report what living Sitka draws); an
//   impostor image failure keeps CORE ready and falls back to the TREES pass-1 Sitka; a remount after a SITKA3 decode failure
//   attaches the pass-3 atlas bytes; SITKA3 / TREES decode failures fall back as before;
// - picking (R4): rays that hit visible opaque Sitka bark resolve through the pick list; cut-out cards are never pick targets;
// - disposal: every Sitka (pass 3 + pass-1 fallback) geometry / material / texture released exactly once.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Matrix4, Raycaster, Spherical, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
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
const provText = readFileSync(join(dir, 'assets/sitka3-provenance.json'), 'utf8');
const prov = JSON.parse(provText);
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const FORMS = ['interior', 'edge', 'open'];
const ART = ['mature', 'dominant', 'suppressed'];
const SLOTS = [0, 1, 2, 3];
const REF = {
  interior: { heightM: 22.0, dbhM: 0.34, crownBaseM: 8.0, crownRadiusM: 2.63 },
  edge: { heightM: 22.0, dbhM: 0.38, crownBaseM: 1.7, crownRadiusM: 3.42 },
  open: { heightM: 20.0, dbhM: 0.50, crownBaseM: 1.1, crownRadiusM: 3.94 },
};
const TRIS = { interior: [8118, 2230, 768, 120], edge: [10276, 2726, 832, 120], open: [10600, 2862, 736, 120] };
const SRC = (form, slot) => `exports/sitka-spruce-mature${form === 'interior' ? '' : '-' + form}-lod${[0, 1, 1, 2][slot]}.glb`;
const keyOf = (form, lod) => `sitka-spruce:${form === 'interior' ? 'mature' : form}:${lod}`;
const PASS3_FOLIAGE_SHA = 'c10de6b0610385696bd8d5e8580ae9e50ca6e223ffaca54d5d1d831065ffeb27';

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
const expectedKeys = [...ART, 'edge', 'open'].flatMap((v) => SLOTS.map((l) => `sitka-spruce:${v}:${l}`)).sort();
ok(s3.format === 'ccf-view25d-sitka3/1' && JSON.stringify(Object.keys(s3.models).sort()) === JSON.stringify(expectedKeys),
  '24 SITKA3 models decoded (interior x mature/dominant/suppressed + edge + open, x LOD slots 0-3)');
const sources = new Set(Object.values(s3.models).map((m) => m.source));
ok(sources.size === 9 && [...sources].every((s) => /^exports\/sitka-spruce-mature(-edge|-open)?-lod[012]\.glb$/.test(s) && !/master/.test(s)) &&
  Object.values(s3.models).every((m) => m.sourceSha256 === prov.source.glbSha256[m.source]),
  'sources = exactly the 9 pinned interactive LOD GLBs (no master), each SHA-256 equal to the provenance pin');
ok(FORMS.every((f) => SLOTS.every((l) => {
  const m = s3.models[keyOf(f, l)];
  return m.triangles === TRIS[f][l] && m.growthForm === f && m.source === SRC(f, l) && Object.keys(m.reference).length === 4 &&
    Object.keys(REF[f]).every((k) => m.reference[k] === REF[f][k]);
})) && ART.every((v) => SLOTS.every((l) => s3.models[`sitka-spruce:${v}:${l}`].source === s3.models[keyOf('interior', l)].source)),
  `slots per form: LOD0 / LOD1 / far derived from LOD1 / LOD2 impostor, triangles ${JSON.stringify(TRIS)}; per-form reference dims; art labels alias interior`);
const prims = (f, l) => JSON.stringify(s3.models[keyOf(f, l)].primitives.map((p) => p.node + '/' + p.material).sort());
ok(Object.values(s3.models).every((m) => m.primitives.every((p) => p.color && p.color.length === p.vertexCount * 3)) &&
  FORMS.every((f) => [0, 1].every((l) => prims(f, l) === JSON.stringify(['Crown/sitka3-branch', 'Crown/sitka3-foliage', 'Trunk/sitka3-bark']))) &&
  FORMS.every((f) => prims(f, 2) === JSON.stringify(['Crown/sitka3-foliage', 'Trunk/sitka3-bark'])) &&
  FORMS.every((f) => prims(f, 3) === JSON.stringify(['Crown/sitka3-impostor-' + f, 'Trunk/sitka3-bark'])) &&
  /every 3th foliage card/.test(prov.derivedLods['2']) && /2026-12-06/.test(prov.derivedLodApproval) && prov.lodSlots['3'].includes('tiny'),
  'COLOR_0 tier-shading tint on every primitive; LOD0/1 bark + branch + foliage, far LOD 2 bark + every 3rd card (derived, approval disclosed), LOD3 bark + impostor');
const embedded = prov.embeddedTextures.filter((t) => t.embedded);
let bytesOk = 0;
for (const t of embedded) {
  const m = block.match(new RegExp('"' + t.key + '": \\{ meta: [^\\n]*, uri: \\[\\n([\\s\\S]*?)\\n  \\]\\.join'));
  assert.ok(m, t.key + ' uri lines');
  const uri = m[1].split('\n').map((l) => l.trim().replace(/^'|',$/g, '')).join('');
  const raw = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  assert.equal(sha(raw), t.embeddedSha256, t.key + ' bytes');
  if (t.key === 'sitka-spruce-pass3-foliage') assert.equal(sha(raw), PASS3_FOLIAGE_SHA, 'needle atlas embedded byte-for-byte');
  else assert.equal(t.size, '1024x512', t.key + ' downsampled');
  bytesOk += 1;
}
ok(bytesOk === 4 && s3.textureKeys.length === 6 && !s3.textureKeys.includes('sitka-spruce-foliage') &&
  JSON.stringify(embedded.map((t) => t.key).sort()) === JSON.stringify(['sitka-spruce-impostor-edge', 'sitka-spruce-impostor-interior', 'sitka-spruce-impostor-open', 'sitka-spruce-pass3-foliage']),
  'needle atlas (byte-for-byte) + 3 impostor atlases (1024 x 512) decode to the provenance bytes, each under its OWN key (no TREES key shadowed)');
ok(s3.textureMeta['sitka-spruce-bark'].sharedWith === 'sitka-spruce-bark' && s3.textureMeta['sitka-spruce-bark-normal'].sharedWith === 'scots-pine-bark-normal' &&
  /"sitka-spruce-bark": \{ meta: [^\n]*, uri: null \},/.test(block) && /"sitka-spruce-bark-normal": \{ meta: [^\n]*, uri: null \},/.test(block),
  'the Sitka bark colour / normal maps are byte-identical to textures already embedded and are shared, never embedded again');
ok(!/\/media\/|\/home\/|\/Users\//.test(provText) && !/\/media\/|\/home\/|\/Users\//.test(readFileSync(join(dir, 'assets/pack-sitka3.py'), 'utf8')),
  'R5: sitka3-provenance.json and pack-sitka3.py record no machine-specific path');

// ---- 2. Runtime models + materials (Node: no image decoder, so every group is ready) -------------------------------
const primitives = G.createSharedPrimitives();
const assets = primitives.assets;
ok(assets.sitkaGrowthForms === true && JSON.stringify(assets.tinyLodSpecies) === '["sitka-spruce"]' && assets.sitka3State === 'ready' &&
  assets.speciesReady('sitka-spruce') && assets.diagnostics().sitka3.inUse === true && assets.diagnostics().trees.state === 'decoded',
  'SITKA3 in use: growth forms available, Sitka has the tiny LOD 3, speciesReady(sitka-spruce)');
ok(FORMS.every((f) => SLOTS.every((l) => assets.modelFor('sitka-spruce', f === 'interior' ? 'mature' : f, l).triangles === TRIS[f][l])) &&
  ART.every((v) => assets.modelFor('sitka-spruce', v, 0).triangles === 8118) && assets.models['sitka-spruce:mature:0'].triangles === 10414 &&
  assets.modelFor('sessile-oak', 'mature', 3) === null,
  'modelFor(sitka-spruce, <art label | edge | open>, 0-3) serves the SITKA3 models; the TREES pass-1 table stays intact as the fallback; no LOD 3 for oak');
const mats = {};
for (const f of FORMS) for (const l of SLOTS) for (const p of assets.modelFor('sitka-spruce', f === 'interior' ? 'mature' : f, l).primitives) {
  assert.ok(p.material.userData.glbMaterials.length > 0, 'glbMaterials recorded');
  (mats[p.material.name] = mats[p.material.name] || new Set()).add(p.material);
}
const one = (name) => { assert.equal(mats[name] && mats[name].size, 1, name + ' shared'); return [...mats[name]][0]; };
const stem = one('asset-sitka-spruce-pass3-bark'), branch = one('asset-sitka-spruce-pass3-branch'), foliage = one('asset-sitka-spruce-pass3-foliage');
const imps = FORMS.map((f) => one('asset-sitka-spruce-impostor-' + f));
const pass1Foliage = assets.models['sitka-spruce:mature:0'].primitives.find((p) => p.role === 'foliage').material;
ok(Object.keys(mats).length === 6 && stem.normalScale.x === 3.2 && branch.normalScale.x === 2 && stem.vertexColors && branch.vertexColors &&
  foliage.alphaTest === 0.45 && foliage.alphaToCoverage === true && foliage.side === 2 && foliage.vertexColors && foliage.transparent === false &&
  imps.every((m) => m.alphaTest === 0.5 && m.alphaToCoverage === true && m.side === 2 && m.vertexColors) &&
  pass1Foliage !== foliage && pass1Foliage.name === 'asset-sitka-spruce-foliage',
  'one material per key shared by every form / LOD: stem bark 3.2, branch 2.0, foliage (0.45, alpha-to-coverage, COLOR_0), 3 impostors (0.5); pass-1 materials kept');
const oakFoliage = assets.modelFor('sessile-oak', 'mature', 0).primitives.find((p) => p.role === 'foliage').material;
ok(oakFoliage.alphaToCoverage === false && oakFoliage.alphaTest === 0.45 && assets.foliageMaterials.includes(foliage) &&
  imps.every((m) => assets.foliageMaterials.includes(m)) && assets.foliageMaterials.includes(pass1Foliage),
  'oak foliage untouched (no alpha-to-coverage); Sitka pass-3 foliage + impostors (and the pass-1 fallback) are in the crown-transparency list');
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
ok(sitkaGroups.size === 3 && layer.meshes.some((m) => m.userData.speciesId === 'sitka-spruce' && m.userData.lod === 3),
  `one bucket group per growth form drawn (${[...sitkaGroups].join(', ')}), each with a tiny LOD 3 bucket`);
built.dispose();

// ---- 5. LOD (R1): the impostor never draws a large on-screen crown -------------------------------------------------------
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
const view = (crownPx) => ({ viewProjection: new Matrix4().makeScale(0.004, 0.004, 0.004), pxPerM: crownPx / 5, viewportWidthPx: 1600, viewportHeightPx: 1000 });
const R = G.ASSET_LOD_RULES;
const lodOfSpecies = (sp) => { const c = [0, 0, 0, 0]; for (const r of fl.records) if (r.speciesId === sp) c[fl.lodOf(r.treeId)] += 1; return c; };
ok(R.tinyEnterPx === 40 && R.tinyExitPx === 48 && !('farDetailBudget' in R) && R.lod1Budget === 28 && R.lod0Budget === 48,
  'LOD rules: tiny LOD 3 below 40 px (hysteresis 48 px); the LOD0 / LOD1 thresholds and budgets are unchanged');
fl.updateLod(view(100));
const at100 = fl.stats();
ok(JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,400,0]' && JSON.stringify(lodOfSpecies('sessile-oak')) === '[0,0,6,0]',
  `100 px crowns: every Sitka uses the derived far LOD 2 (no impostor), oak unchanged at LOD2 (Sitka ${lodOfSpecies('sitka-spruce')})`);
const sitkaFarTris = at100.trianglesByLod[2] - 6 * assets.modelFor('sessile-oak', 'mature', 2).triangles;
ok(sitkaFarTris === 400 * 768 && sitkaFarTris <= 1.2 * 400 * 718,
  `cost: 400 interior Sitka at the far LOD submit ${sitkaFarTris} triangles = ${(sitkaFarTris / (400 * 718)).toFixed(2)}x the pass-1 718-triangle far LOD`);
fl.updateLod(view(44));
ok(JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,400,0]', '44 px: still the far LOD 2 (LOD 3 needs < 40 px to enter)');
fl.updateLod(view(36));
ok(JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,0,400]' && JSON.stringify(lodOfSpecies('sessile-oak')) === '[0,0,6,0]',
  'tiny crowns (36 px): every Sitka uses the LOD 3 impostor; oak stays at LOD2');
fl.updateLod(view(44));
ok(JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,0,400]', 'hysteresis: at 44 px the LOD 3 incumbents stay (exit at 48 px)');
fl.updateLod(view(50));
ok(JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,400,0]', '50 px: back to the far LOD 2');
fl.updateLod(view(200));
const at200 = fl.stats();
ok(at200.lodCounts[0] === 0 && at200.lodCounts[1] === 28 && at200.lodCounts[3] === 0 && at200.lodCounts[2] === 406 - 28,
  `200 px with the LOD1 budget full: 28 LOD1, every demoted tree on the far LOD 2, none on the impostor (lodCounts ${at200.lodCounts})`);
fl.updateLod(view(300));
const at300 = fl.stats();
ok(at300.lodCounts[0] === 48 && at300.lodCounts[3] === 0, `300 px: 48 LOD0 (budget), no impostor on large crowns (lodCounts ${at300.lodCounts})`);
fl.updateLod({ viewProjection: new Matrix4().makeTranslation(50, 50, 0), pxPerM: 40, viewportWidthPx: 1600, viewportHeightPx: 1000 });
const offLarge = lodOfSpecies('sitka-spruce');
fl.updateLod({ viewProjection: new Matrix4().makeTranslation(50, 50, 0), pxPerM: 7, viewportWidthPx: 1600, viewportHeightPx: 1000 });
ok(JSON.stringify(offLarge) === '[0,0,400,0]' && JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,0,400]' && JSON.stringify(lodOfSpecies('sessile-oak')) === '[0,0,6,0]',
  'R7 off-screen: large (200 px) Sitka crowns keep the far LOD 2 like every species; only tiny (35 px) off-screen crowns use LOD 3');
fl.setUniformLod(3);
ok(JSON.stringify(lodOfSpecies('sessile-oak')) === '[0,0,6,0]' && JSON.stringify(lodOfSpecies('sitka-spruce')) === '[0,0,0,400]',
  'setUniformLod(3) pins Sitka to LOD 3 and maps species without it to LOD2');
fd.dispose();

// R7 panning boundary (the review's case): a 410 px edge crown whose centre is just past the on-screen margin (crown radius +
// 1 m), with far-LOD foliage cards still inside the viewport, must keep the far LOD 2, never the impostor.
const panArea = { areaId: 'MA-P', extent: { minXM: 0, minZM: 0, sideM: 60 }, polygon: square, groundElevations: [], planted: [], items: [
  { treeId: 'MA-P-0001', u: 59, v: 30, xM: 59, zM: 30, elevationM: 0, dbhCm: 38, heightM: 22, crownBaseM: 1.7, radiusM: 3.42, status: 'Living', speciesId: 'sitka-spruce' },
] };
const pan = G.buildStandScene({ areaId: 'MA-P', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [panArea] }, primitives);
const pRec = pan.assetLayer.records[0];
const PAN = { pxPerM: 60, w: 1920, h: 1080 };
const kx = (2 * PAN.pxPerM) / PAN.w, ky = (2 * PAN.pxPerM) / PAN.h;
// Orthographic, axis-aligned: NDC x = kx * (x - cx) + centreX, NDC y = ky * (y - cy). Centre placed 1.01 m past the margin.
const marginNdc = kx * (pRec.crownRadiusM + 1);
const panView = (centreX) => ({ viewProjection: new Matrix4().set(kx, 0, 0, centreX - kx * pRec.cx, 0, ky, 0, -ky * pRec.cy, 0, 0, 0, 0, 0, 0, 0, 1),
  pxPerM: PAN.pxPerM, viewportWidthPx: PAN.w, viewportHeightPx: PAN.h });
const leftCentre = -(1 + marginNdc + kx * 0.01);
pan.assetLayer.updateLod(panView(leftCentre));
const panLod = pan.assetLayer.lodOf('MA-P-0001');
// Far LOD 2 foliage vertices through the record's crown matrix and the same projection: some must lie inside the viewport.
const farFoliage = assets.modelFor('sitka-spruce', pRec.variant, 2).primitives.find((p) => p.role === 'foliage');
const crownM = new Matrix4().fromArray(pRec.crownMatrix);
const pv = new Vector3();
const posAttr = farFoliage.geometry.getAttribute('position');
let inView = 0, maxNdcX = -Infinity;
for (let k = 0; k < posAttr.count; k++) {
  pv.fromBufferAttribute(posAttr, k).applyMatrix4(crownM);
  const x = kx * (pv.x - pRec.cx) + leftCentre, y = ky * (pv.y - pRec.cy);
  maxNdcX = Math.max(maxNdcX, x);
  if (x >= -1 && x <= 1 && y >= -1 && y <= 1) inView += 1;
}
pan.assetLayer.updateLod(panView(-(1 + marginNdc + kx * 20)));
const farGone = pan.assetLayer.lodOf('MA-P-0001');
pan.assetLayer.updateLod(panView(0));
const onScreenLod = pan.assetLayer.lodOf('MA-P-0001');
ok(Math.abs(2 * pRec.crownRadiusM * PAN.pxPerM - 410.4) < 1e-6 && pRec.growthForm === 'edge' && leftCentre < -(1 + marginNdc) && inView > 0 && maxNdcX > -1 &&
  panLod === 2 && farGone === 2 && onScreenLod === 0,
  `R7: a 410 px edge crown 1.01 m past the on-screen margin, with ${inView} far-LOD card vertices still in view (max NDC x ${maxNdcX.toFixed(4)}), keeps the far LOD 2 (got ${panLod}); far off-screen it stays LOD 2; back on screen LOD0`);
pan.dispose();

// ---- 6. Picking (R4): visible opaque Sitka bark resolves through the pick list -----------------------------------------
const edgeArea = { areaId: 'MA-R', extent: { minXM: 0, minZM: 0, sideM: 60 }, polygon: square, groundElevations: [], planted: [], items: [
  { treeId: 'MA-R-0001', u: 59, v: 30, xM: 59, zM: 30, elevationM: 0, dbhCm: 38, heightM: 22, crownBaseM: 8, radiusM: 3.42, status: 'Living', speciesId: 'sitka-spruce' },
] };
const pb = G.buildStandScene({ areaId: 'MA-R', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [edgeArea] }, primitives);
pb.assetLayer.setUniformLod(0);
pb.rootGroup.updateMatrixWorld(true);
const rdir = new Vector3().setFromSpherical(new Spherical(1, (40 * Math.PI) / 180, (22 * Math.PI) / 180));
const barkMeshes = pb.assetLayer.meshes.filter((m) => m.visible && m.userData.primitiveRole === 'bark');
const ray = new Raycaster();
const resolvePick = (hits) => { const h = hits[0]; const l = h && h.object.userData.lookup; return l && h.instanceId !== undefined ? l[h.instanceId] || null : (h && h.object.userData.role === 'pick-proxy' ? 'proxy' : null); };
let barkRays = 0, missed = 0;
for (let dx = -4; dx <= 4; dx += 0.1) for (let y = -1; y <= 24; y += 0.1) {
  const aim = new Vector3(59 + dx, y, -30);
  ray.set(aim.clone().addScaledVector(rdir, 60), rdir.clone().negate());
  if (!ray.intersectObjects(barkMeshes, false).length) continue;
  barkRays += 1;
  const hit = ray.intersectObjects(pb.pickableTreeMeshes, false);
  const pick = resolvePick(hit);
  if (!hit.length || (pick !== 'proxy' && (!pick || pick.treeId !== 'MA-R-0001'))) missed += 1;
}
const reviewAim = new Vector3(55.7, 13.2, -30);
ray.set(reviewAim.clone().addScaledVector(rdir, 60), rdir.clone().negate());
const reviewHits = ray.intersectObjects(pb.pickableTreeMeshes, false);
ok(pb.assetLayer.records[0].growthForm === 'edge' && barkRays > 1000 && missed === 0 && reviewHits.length > 0 &&
  !pb.pickableTreeMeshes.some((m) => m.userData.primitiveRole === 'foliage') && pb.assetLayer.pickMeshes.every((m) => m.userData.primitiveRole === 'bark'),
  `R4: all ${barkRays} rays that hit visible opaque edge-Sitka bark (40 deg polar / 22 deg azimuth grid) hit the pick list (missed ${missed}); the review's ray resolves; no cut-out card is a pick target`);
pb.dispose();

// ---- 7. Readiness and fallbacks (R2, R3) ------------------------------------------------------------------------------------
const realAtob = globalThis.atob;
const s3B64 = 4 * Math.ceil(prov.output.binaryBlobBytes / 3);
globalThis.atob = (s) => { if (s.length === s3B64) throw new Error('injected sitka3 atob'); return realAtob(s); };
const G4 = await import(GEOMETRY + '?case=sitka3-atob');
let fb;
try { fb = G4.createAssetPrimitives(); } finally { globalThis.atob = realAtob; }
ok(fb.diagnostics().sitka3.state === 'unavailable' && /injected sitka3 atob/.test(fb.diagnostics().sitka3.error) && fb.sitkaGrowthForms === false &&
  fb.tinyLodSpecies.length === 0 && fb.modelFor('sitka-spruce', 'mature', 0).triangles === 10414 && fb.modelFor('sitka-spruce', 'edge', 0) === null &&
  fb.speciesReady('sitka-spruce'),
  'a SITKA3 decode failure keeps the TREES pass-1 Sitka (10,414-triangle LOD0), no growth forms, no tiny LOD');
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

const dataSha = (uri) => sha(Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'));
const sitka3Shas = new Set(prov.embeddedTextures.filter((t) => t.embedded).map((t) => t.embeddedSha256));
const failEdge = prov.embeddedTextures.find((t) => t.key === 'sitka-spruce-impostor-edge').embeddedSha256;
// Mock image: classifies each embedded image as SITKA3 or other by its decoded bytes; `hold` parks a group, `fail` rejects one image.
function mockImages(opts) {
  const parked = { sitka3: [], other: [] };
  globalThis.document = {};
  globalThis.Image = class {
    set src(s) {
      this.sha = dataSha(s);
      const group = sitka3Shas.has(this.sha) ? 'sitka3' : 'other';
      const settle = () => (opts.fail === this.sha ? this.onerror && this.onerror(new Error('mock')) : this.onload && this.onload());
      if (opts.hold && opts.hold[group]) parked[group].push(settle); else queueMicrotask(settle);
    }
    decode() { return Promise.resolve(); }
  };
  return parked;
}
const unmock = () => { delete globalThis.document; delete globalThis.Image; };

// R2: only the edge impostor image fails.
const G6 = await import(GEOMETRY + '?case=edge-impostor-fail');
mockImages({ fail: failEdge });
let r2;
try { r2 = G6.createAssetPrimitives(); } finally { unmock(); }
const coreOk = await r2.whenCoreReady;
const s3Ok = await r2.whenSitka3Ready;
ok(coreOk === true && s3Ok === false && r2.ready && !r2.failed && r2.sitka3State === 'failed' &&
  ['sitka-spruce', 'sessile-oak', 'beech'].every((sp) => r2.speciesReady(sp)) && r2.modelFor('sitka-spruce', 'mature', 0).triangles === 10414 &&
  r2.sitkaGrowthForms === false && r2.tinyLodSpecies.length === 0 &&
  r2.modelFor('sitka-spruce', 'mature', 0).primitives.find((p) => p.role === 'foliage').material.map.image.sha === treesProv.embeddedTextures.find((t) => t.key === 'sitka-spruce-foliage').sha256,
  'R2: one failed SITKA3 impostor image leaves CORE ready (Sitka / oak / beech drawable) and Sitka falls back to the TREES pass-1 models + atlas');
const r2d = r2.diagnostics();
ok(r2d.sitka3.inUse === false && r2d.sitka3.selected === false && r2d.sitka3.draws === 'pass1' && r2d.trianglesPerTreeTable['sitka-spruce'] === 'models' &&
  JSON.stringify(r2d.trianglesPerTree['sitka-spruce'].mature) === '[10414,2786,718]',
  'R8: after a SITKA3 failure the diagnostics say living Sitka draws the pass-1 fallback (inUse false) and the per-tree table is the pass-1 one');
r2.dispose();

// Pending SITKA3 group: Sitka hidden, CORE species ready; then released.
const G7 = await import(GEOMETRY + '?case=sitka3-pending');
const parked = mockImages({ hold: { sitka3: true } });
let pend;
try { pend = G7.createAssetPrimitives(); } finally { unmock(); }
await pend.whenCoreReady;
const pendingReady = ['sitka-spruce', 'sessile-oak', 'beech'].map((sp) => pend.speciesReady(sp));
const pendingState = pend.sitka3State;
const pendingDiag = pend.diagnostics().sitka3;
// R6: a stand built while SITKA3 is pending (workshop deadwood pack absent, so the V2 deadwood path is the one drawn): Sitka
// and oak stumps / snags / logs all use the CORE deadwood assets (base: 2 / 2 / 2); living Sitka is hidden, living oak drawn.
const dwArea = { areaId: 'MA-DW', extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }],
  groundElevations: [], planted: [], items: [], deadwoodLogs: [] };
const dwTree = (id, x, z, sp, extra) => ({ treeId: id, u: x, v: 40 - z, xM: x, zM: z, elevationM: 0, dbhCm: 32, heightM: 18, radiusM: 2, crownBaseM: 6,
  status: 'Living', isCrop: false, speciesId: sp, standsAsSnag: false, decayStageIndex: -1, ...extra });
for (const [sp, x] of [['sitka-spruce', 8], ['sessile-oak', 28]]) {
  dwArea.items.push(dwTree('DW-L-' + sp, x, 8, sp, {}), dwTree('DW-F-' + sp, x, 16, sp, { status: 'Felled', deathYear: 2030 }),
    dwTree('DW-S-' + sp, x, 24, sp, { status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1 }));
  dwArea.deadwoodLogs.push({ deadwoodId: 'DW-G-' + sp, treeId: 'DW-GT-' + sp, u: x, v: 8, xM: x, zM: 32, elevationM: 0, dbhCm: 30, heightM: 18, lengthM: 18,
    stemDiameterM: 0.3, speciesId: sp, decayStageIndex: 0, windBearing: 90 });
}
const pendPrims = { ...primitives, assets: Object.create(pend, { deadwoodPack: { value: null, enumerable: true }, regenPack: { value: null, enumerable: true } }) };
const dwBuilt = G.buildStandScene({ areaId: 'MA-DW', sceneRevision: 1, ecologicalYear: 2030, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [dwArea] }, pendPrims);
const dwCounts = [dwBuilt.counts.assetStumps, dwBuilt.counts.assetSnags, dwBuilt.counts.assetLogs, dwBuilt.counts.assetTrees];
const dwSitkaTreeDrawn = dwBuilt.assetLayer ? dwBuilt.assetLayer.records.some((r) => r.speciesId === 'sitka-spruce') : false;
dwBuilt.dispose();
ok(JSON.stringify(dwCounts) === '[2,2,2,1]' && !dwSitkaTreeDrawn,
  `R6: while SITKA3 is pending, Sitka + oak stumps / snags / logs use the CORE deadwood assets (stumps, snags, logs, living asset trees = ${JSON.stringify(dwCounts)}); only living Sitka waits`);
ok(pendingDiag.inUse === false && pendingDiag.selected === true && pendingDiag.draws === 'hidden',
  'R8: while SITKA3 is pending the diagnostics report living Sitka hidden (inUse false), with the SITKA3 table selected');
for (const f of parked.sitka3.splice(0)) f();
await pend.whenSitka3Ready;
ok(JSON.stringify(pendingReady) === '[false,true,true]' && pendingState === 'pending' && pend.sitka3State === 'ready' && pend.speciesReady('sitka-spruce') &&
  pend.sitkaGrowthForms === true && pend.diagnostics().sitka3.textures.every((t) => t.decoded),
  'own SITKA3 group: while it is pending only Sitka waits (oak / beech ready with CORE); once released Sitka Pass 3 is ready with every texture decoded');
const readyDiag = pend.diagnostics();
ok(readyDiag.sitka3.inUse === true && readyDiag.sitka3.draws === 'pass3' && readyDiag.trianglesPerTreeTable['sitka-spruce'] === 'sitka3' &&
  JSON.stringify(readyDiag.trianglesPerTree['sitka-spruce'].mature) === JSON.stringify(TRIS.interior) &&
  JSON.stringify(readyDiag.sitka3.pass1FallbackTriangles.mature) === '[10414,2786,718]' && readyDiag.trianglesPerTreeTable['sessile-oak'] === 'models',
  `R8: once ready, living Sitka draws Pass 3 (inUse true); trianglesPerTree.sitka-spruce lists the Pass 3 slots ${JSON.stringify(TRIS.interior)}, the pass-1 counts are labelled pass1FallbackTriangles`);
pend.dispose();

// R8: CORE fails (one TREES pass-1 image) while SITKA3 succeeds: living Sitka is procedural, so Pass 3 is not reported in use.
const G9 = await import(GEOMETRY + '?case=core-fail');
mockImages({ fail: treesProv.embeddedTextures.find((t) => t.key === 'sitka-spruce-foliage').sha256 });
let coreFail;
try { coreFail = G9.createAssetPrimitives(); } finally { unmock(); }
const cfCore = await coreFail.whenCoreReady;
await coreFail.whenSitka3Ready;
const cfDiag = coreFail.diagnostics().sitka3;
ok(cfCore === false && coreFail.failed && coreFail.sitka3State === 'ready' && cfDiag.inUse === false && cfDiag.draws === 'procedural',
  'R8: CORE failed + SITKA3 ready: the diagnostics report living Sitka procedural (inUse false)');
coreFail.dispose();

// R3: a remount after a SITKA3 decode failure attaches the pass-3 atlas bytes.
const G8 = await import(GEOMETRY + '?case=remount');
globalThis.atob = (s) => { if (s.length === s3B64) throw new Error('injected sitka3 atob'); return realAtob(s); };
mockImages({});
let first;
try { first = G8.createAssetPrimitives(); } finally { globalThis.atob = realAtob; unmock(); }
await first.whenReady;
const firstSha = first.modelFor('sitka-spruce', 'mature', 0).primitives.find((p) => p.role === 'foliage').material.map.image.sha;
first.dispose();
mockImages({});
let second;
try { second = G8.createAssetPrimitives(); } finally { unmock(); }
await second.whenReady;
const secondSha = second.modelFor('sitka-spruce', 'mature', 0).primitives.find((p) => p.role === 'foliage').material.map.image.sha;
ok(second.diagnostics().sitka3.state === 'ready' && secondSha === PASS3_FOLIAGE_SHA && firstSha !== PASS3_FOLIAGE_SHA &&
  second.modelFor('sitka-spruce', 'mature', 0).triangles === 8118,
  `R3: first mount (SITKA3 decode failed) uses the pass-1 atlas; the remount pairs Pass 3 geometry with the pass-3 atlas (${secondSha.slice(0, 8)}..)`);

// ---- 8. Exactly-once disposal (pass 3 + the pass-1 fallback) -------------------------------------------------------------------
const counts = new Map();
const watch = (o) => { if (o && !counts.has(o)) { counts.set(o, 0); o.addEventListener('dispose', () => counts.set(o, counts.get(o) + 1)); } };
for (const f of FORMS) for (const l of SLOTS) for (const p of second.modelFor('sitka-spruce', f === 'interior' ? 'mature' : f, l).primitives) {
  watch(p.geometry); watch(p.material); if (p.material.map) watch(p.material.map); if (p.material.normalMap) watch(p.material.normalMap);
}
for (const l of [0, 1, 2]) for (const p of second.models['sitka-spruce:mature:' + l].primitives) { watch(p.geometry); watch(p.material); if (p.material.map) watch(p.material.map); }
const tStem = second.modelFor('sitka-spruce', 'mature', 0).primitives.find((p) => p.material.name === 'asset-sitka-spruce-pass3-bark').material;
const tImp = second.modelFor('sitka-spruce', 'edge', 3).primitives.find((p) => p.role === 'foliage').material;
ok(tStem.normalMap && tStem.normalMap.name === 'asset:scots-pine-bark-normal' && tStem.map.name === 'asset:sitka-spruce-bark' &&
  tImp.map && tImp.map.name === 'asset:sitka-spruce-impostor-edge',
  'textured: stem bark samples the shared Sitka bark + pine normal map; the edge impostor samples its own atlas');
second.dispose();
second.dispose();
ok(counts.size >= 30 && [...counts.values()].every((n) => n === 1), `dispose() twice releases each of the ${counts.size} Sitka (pass 3 + pass-1 fallback) geometries / materials / textures exactly once`);

primitives.dispose();
console.log(`SITKA-PASS3-ASSETS PASS: ${passed} assertions`);
