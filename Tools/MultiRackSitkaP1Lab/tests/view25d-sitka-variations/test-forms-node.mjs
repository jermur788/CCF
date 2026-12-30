#!/usr/bin/env node
// Sitka display forms in the Angled 2.5D stand view: deterministic Node checks (disk packs, no browser, no GPU).
//   A. Packs: every other pack and generated payload block is byte-identical to the base (pinned sha256); the SITKAFORMS pack
//      holds 11 single-tier forms and 7 textures stored once.
//   B. A stand with all eleven forms: each living Sitka draws the form picked from its engine form and ID, with the
//      Unity fit (soil pivot, upright, metric engine height, crown radius / sourceRadius, one matrix for Trunk and Crown) and the
//      FitStem morph that keeps the engine DBH at 1.3 m.
//   C. Picking: a trunk ray at 1.3 m and a crown ray resolve to the right tree for every form (pick list only).
//   D. Designation change and year advance rebuild with the same form and updated size; rebuilds share the mount's geometries and materials.
//   E. Without the SITKAFORMS pack, living Sitka keeps its Pass 7 models (draws 'pass7').
// Usage: NODE_OPTIONS=--no-warnings node tests/view25d-sitka-variations/test-forms-node.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Matrix4, Quaternion, Raycaster, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { buildTurntableModel } from '../../src/Ui/multi/map/view25d/turntable.js';
import { failPack } from '../shared/woodland-packs.mjs';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const GEOMETRY = pathToFileURL(join(dir, 'geometry.js')).href;
const G = await import(GEOMETRY);
const SITKA = 'sitka-spruce';
const FORMS = ['CropInterior', 'CropReleased', 'Forked', 'Wolf', 'BrokenTop', 'CropInteriorB', 'ForkedB', 'Habitat', 'GentleSweep', 'HeavySide', 'HighFork'];
const engine = f => ({ GentleSweep: 'CropInteriorB', HeavySide: 'CropReleased', HighFork: 'CropInterior' })[f] || f;
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

// ---- A. Packs ---------------------------------------------------------------------------------------------------------------
// sha256 of every pack and generated block at the base commit c050579bf9 (Wave 3).
const BASE_PACKS = {
  beechforms: '4cb19ba4fc911b8b400d4df5096a3927c1f9e976d287ee425cdf8b7a2c2abd33',
  oakforms: '1940316dc8859d289df02f5a54f289e56e19160bb633aeabd1902929e804bec1',
  asset: '1475c4b8e0bdb8395897808e13d8e16c6b8b498f151d468c421f8d0799ff82b1',
  beech: '98b422b66d6fcaaa4edecc95331299ddd8e89e8b67461dbecd56f9f6c22c57f8',
  deadwood: '3732477c2a0c7d3e2e10915cd505ef85e9dd36c9d56f7b2bde59a12307dd0129',
  ground: '7c989fd48d36d0373f2151a61fca7254f228cfc778484c47d2e1013becb1bd21',
  hedgebank: 'd8a0b7a33d22ab1bd64a1ee29fd4b05bd50cd7e661019f5689b3fedce4f2d942',
  hedgerow: '10d18524570e504e6dbf732e42851603a569c363ebde3f0b49c91df6467105c8',
  pathroad: '5aee2bd85882a66755edef242409d9b6ccab0ab63db6a5d57a441e8e1e0ccacb',
  pine: 'bdebf3a78ae85210027894c87c5e162c1cbd4907628ea2e99b0735bace600db4', // Pass 4 needles, 2026-12-30; all others are the base's
  regen: '3f136675a695fa97a09ac18ef45fcf93ac75ed6714802d0da8495517d513f3a6',
  'sessile-oak': '7a42061ce181c3407cfac628f54e8ae0fbefe361869b15650fa001a0e21de204',
  'sitka-spruce': 'd83df7a4e047af81e6d6fc856e1c9f0925f471c14bed9ed5fef400de174d6f7d',
};
const BASE_BLOCKS = {
  BEECHFORMS: '2bd90b9ba5a77d0147ee2ee2253ec9965f14cfa222d221fee05ee6413b13b20c',
  OAKFORMS: 'a1805576a38000c029963b34fb231c23e40ff21f3def1f0bfe998cad980cf53e',
  ASSET: 'd8983ee099e54aade465b673e9e521d1b3053bd30a2143eb66212ec1f4b0c772',
  DEADWOOD: '05e4e23768d70ab7e03add428e009444c426e1c962ce8010e35d7e69648e9849',
  GROUND: 'd6e162c1676a6ddc010a69ce6729c784f1895580149ec4458b22f8aeaec8bc64',
  HEDGEBANK: 'da3f22e153dbee096d6aafe5b151c7a1540f23be6da4ee6adb2a62910d2612ea',
  HEDGEROW: 'b18297bac882c8f19378c51d47641f33ac41258cc9d8d6c30f2976632823d87c',
  PINE: '37b8d86d68960a7b13b44b11bf3d1609c63a23c27c2cdbafdcf2461a81fa5775', // Pass 4 needles, 2026-12-30
  REGEN: 'd90f780bae98a13caa5baf5120d88c8d211f4f05449876bd2c5391208be65409',
  TREES: 'b498d1e293ae6c120fa65342a162a0b52e68bcdbfe351a3addde39a8eb8d5aa9',
};
const packSha = Object.fromEntries(Object.keys(BASE_PACKS).map((name) => [name, sha(readFileSync(join(dir, 'packs', name + '.bin')))]));
ok(Object.entries(BASE_PACKS).every(([name, digest]) => packSha[name] === digest),
  'all 13 other packs (oak, beech, Sitka Pass 7, pine, ground, path / road, hedgerow, hedge bank, deadwood, regen, V2 asset) are byte-identical to the base');
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const blocks = {};
for (const m of geometryText.matchAll(/\/\/ ==== BEGIN GENERATED (\w+) PAYLOAD[\s\S]*?\/\/ ==== END GENERATED \1 PAYLOAD ==== \/\//g)) blocks[m[1]] = m[0];
ok(Object.entries(BASE_BLOCKS).every(([name, digest]) => sha(blocks[name]) === digest) &&
  JSON.stringify(Object.keys(blocks)) === JSON.stringify(['ASSET', 'GROUND', 'PINE', 'TREES', 'SITKAFORMS', 'OAKFORMS', 'BEECHFORMS', 'HEDGEROW', 'HEDGEBANK', 'DEADWOOD', 'REGEN']),
  'every other generated payload block is byte-identical to the base; SITKAFORMS sits after TREES and REGEN stays last');

const formsBytes = statSync(join(dir, 'packs/sitkaforms.bin')).size;
const prov = JSON.parse(readFileSync(join(dir, 'assets/sitka-forms-provenance.json'), 'utf8'));
const textureKeys = ['sitkaforms-bark', 'sitkaforms-bark-normal', 'sitkaforms-foliage', 'sitkaforms-foliage-normal',
  'sitkaforms-rind', 'sitkaforms-rind-normal', 'sitkaforms-spruce'];
ok(formsBytes === 9266365 && textureKeys.every((k) => blocks.SITKAFORMS.split(JSON.stringify(k) + ': { meta:').length === 2) &&
  blocks.SITKAFORMS.split(': { meta:').length === 8 && prov.embeddedTextures.length === 7,
  `SITKAFORMS pack ${formsBytes.toLocaleString('en-GB')} B with four shared and three coarse-only maps stored once`);

const forms = G.decodeSitkaFormsPayload();
const TRIS = {"CropInterior": 11747, "CropReleased": 11459, "Forked": 10498, "Wolf": 18854, "BrokenTop": 9982, "CropInteriorB": 12288, "ForkedB": 10294, "Habitat": 12912, "GentleSweep": 11630, "HeavySide": 13122, "HighFork": 13801};
ok(FORMS.every((f) => {
  const m = forms.models[`${SITKA}:form:${f}`];
  return m && m.growthForm === f && m.variant === 'form:' + f && m.lod === 0 && m.triangles === TRIS[f] &&
    m.primitives.filter((p) => p.node === 'Trunk').length === (f === 'BrokenTop' || f === 'Habitat' ? 3 : f === 'Wolf' ? 1 : 2) &&
    m.primitives.filter((p) => p.node === 'Crown').length === 2;
}) && Object.keys(forms.models).length === FORMS.length,
  'eleven single-tier forms decode with their packed triangle counts (' + FORMS.map((f) => f + ' ' + TRIS[f]).join(', ') + ')');

// ---- B. All eleven forms in one stand ------------------------------------------------------------------------------------------
const SIDE = 80;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const idFor = (form, start = 1) => {
  for (let n = start; n < 100000; n++) {
    const id = 'MA-F-' + String(n).padStart(5, '0');
    if (G.pickSitkaForm(id, false, false, engine(form)) === form) return id;
  }
  throw new Error('no id for ' + form);
};
const specs = FORMS.map((form, k) => ({
  form,
  treeId: idFor(form, 100*k),
  isHabitat: form === 'Habitat',
  isCrop: form === 'CropInterior',
  // Spread out (no neighbouring crown on any test ray), varied engine sizes and a sloping ground.
  xM: 10 + (k % 4) * 20, zM: 15 + Math.floor(k / 4) * 25, elevationM: 3 + k * 0.4,
  heightM: 14 + k * 1.3, dbhCm: 22 + k * 3, radiusM: 2.1 + k * 0.25, crownBaseM: 5 + k * 0.5,
}));
const itemOf = (s, extra = {}) => ({ treeId: s.treeId, u: s.xM, v: SIDE - s.zM, xM: s.xM, zM: s.zM, elevationM: s.elevationM, dbhCm: s.dbhCm,
  heightM: s.heightM, crownBaseM: s.crownBaseM, radiusM: s.radiusM, status: 'Living', isCrop: s.isCrop, isHabitat: s.isHabitat,
  speciesId: SITKA, sitkaVisualForm: engine(s.form), standsAsSnag: false, decayStageIndex: -1, ...extra });
const frameOf = (items, extra = {}) => ({ areaId: 'MA-F', mapMode: 'tree', selection: null, draftIds: [], ecologicalYear: 2030,
  visibleAreas: [{ areaId: 'MA-F', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items }], ...extra });
const prims = G.createSharedPrimitives();
const built = G.buildStandScene(frameOf(specs.map((s) => itemOf(s))), prims);
built.rootGroup.updateMatrixWorld(true);
const recOf = (b, id) => b.assetLayer.records.find((r) => r.treeId === id);
const st = built.assetLayer.stats();
ok(built.sitka.draws === 'sitka-forms' && FORMS.every((f) => built.sitka.displayForms[f] === 1) &&
  specs.every((s) => recOf(built, s.treeId).variant === 'form:' + s.form && recOf(built, s.treeId).growthForm === s.form) &&
  FORMS.every((f) => st.tiers.some((t) => t.speciesId === SITKA && t.growthForm === f && t.trees === 1 && t.lod === 0)),
  'all eleven forms drawn (draws=sitka-forms)');

const formsMeta = JSON.parse(geometryText.split('\n').find((l) => l.startsWith('const SITKAFORMS_PAYLOAD_META = '))
  .slice('const SITKAFORMS_PAYLOAD_META = '.length, -1));
const fitOf = (form) => formsMeta.fit[form];
const transformRows = [];
for (const s of specs) {
  const rec = recOf(built, s.treeId);
  const fit = fitOf(s.form);
  const m = new Matrix4().fromArray(rec.trunkMatrix);
  const pos = new Vector3(), quat = new Quaternion(), scale = new Vector3();
  m.decompose(pos, quat, scale);
  const yaw = G.sitkaFormYawRad(s.treeId);
  const expectQuat = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  const hs = s.heightM / fit.sourceHeightM, cs = s.radiusM / fit.sourceRadiusM;
  const err = Math.max(pos.distanceTo(new Vector3(s.xM, s.elevationM, -s.zM)), Math.abs(scale.x - cs), Math.abs(scale.y - hs), Math.abs(scale.z - cs),
    1 - Math.abs(quat.dot(expectQuat)), ...rec.trunkMatrix.map((v, i) => Math.abs(v - rec.crownMatrix[i])));
  // Drawn top: the highest vertex of the model through the matrix lands at ground + engine height.
  const model = prims.assets.modelFor(SITKA, rec.variant);
  let top = -Infinity;
  for (const p of model.primitives) for (let i = 1; i < p.geometry.attributes.position.array.length; i += 3) top = Math.max(top, p.geometry.attributes.position.array[i]);
  const topErr = Math.abs(top * scale.y - s.heightM);
  // Intersect actual fitted bark with the 1.3 m plane. Measure across the stem, even when off-axis.
  const bark = model.primitives.find(p => p.node === 'Trunk' && p.role === 'bark');
  const a = bark.geometry.attributes.position.array;
  const yModel = 1.3 / scale.y;
  const idx = bark.geometry.index.array;
  const levels = [];
  for (let i = 0; i < idx.length; i++) {
    const j = 3 * idx[i], k = 3 * idx[i % 3 === 2 ? i - 2 : i + 1];
    if ((a[j + 1] < yModel) === (a[k + 1] < yModel)) continue;
    const t = (yModel - a[j + 1]) / (a[k + 1] - a[j + 1]);
    const delta = bark.geometry.morphAttributes.position[0].array;
    const projected = i => [i, i + 2].map(k => a[k] + delta[k] * rec.stemMorph.morphTargetInfluences[0]);
    const low = projected(j), high = projected(k);
    levels.push(low.map((v, axis) => (v + (high[axis] - v) * t) * scale.x));
  }
  const width = axis => Math.max(...levels.map(l => l[axis])) - Math.min(...levels.map(l => l[axis]));
  const dbh = (width(0) + width(1)) / 2;
  transformRows.push({ form: s.form, err, topErr, dbhRatio: dbh / (s.dbhCm / 100), samples: levels.length, influence: rec.stemMorph.morphTargetInfluences[0] });
}
ok(transformRows.every((r) => r.err < 1e-5 && r.topErr < 1e-3),
  'Unity fit for all eleven: soil pivot at (xM, ground, -zM), upright yaw pi - unityYaw, scale (R/sourceRadius, H/sourceHeight, R/sourceRadius), Trunk = Crown matrix, top at ground + H (max errors ' +
  Math.max(...transformRows.map((r) => r.err)).toExponential(1) + ' / ' + Math.max(...transformRows.map((r) => r.topErr)).toExponential(1) + ' m)');
ok(transformRows.every((r) => r.samples >= 2 && Math.abs(r.dbhRatio - 1) < 0.05),
  'FitStem keeps the engine DBH at 1.3 m (drawn / engine: ' + transformRows.map((r) => r.form + ' ' + r.dbhRatio.toFixed(3)).join(', ') + ')');
ok(built.assetLayer.meshes.filter((mesh) => mesh.userData.speciesId === SITKA).every((mesh) => mesh.morphTexture && mesh.geometry.morphAttributes.position.length === 1),
  'every Sitka form batch (Trunk and Crown, wood and needles) carries the one FitStem morph target with per-instance influences');

// ---- C. Picking -------------------------------------------------------------------------------------------------------------
const resolve = (hits) => {
  const h = hits[0];
  const lookup = h && h.object && h.object.userData ? h.object.userData.lookup : null;
  return lookup && h.instanceId !== undefined ? lookup[h.instanceId] || null : null;
};
const pickRows = [];
for (const s of specs) {
  const trunkRay = new Raycaster(new Vector3(s.xM, s.elevationM + 1.3, -s.zM + 15), new Vector3(0, 0, -1));
  const crownY = s.elevationM + s.heightM * 0.62;
  const crownRay = new Raycaster(new Vector3(s.xM + 15, crownY, -s.zM), new Vector3(-1, 0, 0));
  const trunk = resolve(trunkRay.intersectObjects(built.pickableTreeMeshes, false));
  const crown = resolve(crownRay.intersectObjects(built.pickableTreeMeshes, false));
  pickRows.push({ form: s.form, trunk: trunk && trunk.treeId === s.treeId, crown: crown && crown.treeId === s.treeId });
}
ok(pickRows.every((r) => r.trunk && r.crown), 'a trunk ray at 1.3 m and a crown ray at 0.62 H resolve to the right tree for all eleven forms');
const woodPick = built.pickableTreeMeshes.filter((mesh) => mesh.userData.role === 'asset' && mesh.userData.speciesId === SITKA);
ok(woodPick.length > 0 && woodPick.every((mesh) => mesh.userData.primitiveRole === 'bark' && mesh.userData.hitKind === 'tree' && Array.isArray(mesh.userData.lookup)) &&
  !built.pickableTreeMeshes.some((mesh) => mesh.userData.primitiveRole === 'foliage'),
  `form wood batches are pick targets (${woodPick.length}); needle cards never are`);

// ---- D. Designation change, year advance, shared resources ------------------------------------------------------------------
const before = prims.assets.diagnostics();
const target = specs.find((s) => s.form === 'Forked');
const designated = (s, extra) => frameOf(specs.map((x) => itemOf(x, x.treeId === s.treeId ? extra : {})));
// Exercise every packed form with deliberately conflicting legacy flags and ID hashes.
let reference;
for (const role of ['none', 'crop', 'none', 'habitat', 'none']) {
  const items = specs.map(s => itemOf(s, { isCrop: role === 'crop', isHabitat: role === 'habitat',
    sitkaVisualForm: engine(s.form) }));
  const scene = G.buildStandScene(frameOf(items), prims);
  const shapes = items.map(item => {
    const { variant, trunkMatrix, crownMatrix, barkColor, foliageColor } = recOf(scene, item.treeId);
    assert.equal(variant, 'form:' + specs.find(s => s.treeId === item.treeId).form);
    assert.equal(buildTurntableModel({ items }, item.treeId).crop.sitkaVisualForm, item.sitkaVisualForm);
    return { variant, trunkMatrix, crownMatrix, barkColor, foliageColor };
  });
  reference ??= shapes;
  assert.deepEqual(shapes, reference);
  assert.equal(scene.management.crop.length, role === 'crop' ? items.length : 0);
  assert.equal(scene.management.habitat.length, role === 'habitat' ? items.length : 0);
  scene.dispose();
}
ok(true, 'all API forms survive marking and unmarking, with stable matrices, colours and inspection records');
const asCrop = G.buildStandScene(designated(target, { isCrop: true }), prims);
const asHabitat = G.buildStandScene(designated(target, { isHabitat: true, isCrop: true }), prims);
const older = G.buildStandScene(frameOf(specs.map((x) => itemOf(x, { heightM: x.heightM + 1.5, dbhCm: x.dbhCm + 2, radiusM: x.radiusM + 0.2 })), { ecologicalYear: 2035 }), prims);
const olderRec = recOf(older, target.treeId);
const olderScale = new Vector3().setFromMatrixScale(new Matrix4().fromArray(olderRec.trunkMatrix));
ok(recOf(asCrop, target.treeId).growthForm === 'Forked' && recOf(asHabitat, target.treeId).growthForm === 'Forked' &&
  olderRec.growthForm === 'Forked' && Math.abs(olderScale.y - (target.heightM + 1.5) / fitOf('Forked').sourceHeightM) < 1e-6 &&
  asCrop.sitka.displayForms.Forked === 1 && asHabitat.sitka.displayForms.Habitat === 1,
  'Marks preserve the form, year advance rescales to the new engine size');
for (const b of [asCrop, asHabitat, older]) b.dispose();
const after = prims.assets.diagnostics();
const sitkaMats = new Set(built.assetLayer.meshes.filter((m) => m.userData.speciesId === SITKA).map((m) => m.material));
ok(after.trees.sitka.displayForms.uniqueGeometries === before.trees.sitka.displayForms.uniqueGeometries && sitkaMats.size === 6 &&
  [...sitkaMats].every((m) => after.trees.sitka.displayForms.materials.includes(m.name)) && after.trees.sitka.displayForms.textures.length === 7,
  `rebuilds reuse the mount's ${after.trees.sitka.displayForms.uniqueGeometries} form geometries, 6 form draw materials and 7 textures (no per-build or per-tree copies)`);

// Draw-call budget: branch + deadwood (same bark map, bark normal, normal scale, sidedness) draw as ONE batch per form, their
// packed colour factors moved into the vertex colours. Material colour x vertex colour is unchanged for every vertex.
const WOOD = G.SITKA_FORMS_DAYLIGHT_BALANCE.wood;
const MATS = prov.materials; // the packed material table (same values as the SITKAFORMS META)
let worstColour = 0;
const merged = FORMS.every((f) => {
  const packed = forms.models[`${SITKA}:form:${f}`].primitives;
  const drawn = prims.assets.modelFor(SITKA, 'form:' + f).primitives;
  if (f === 'Wolf') return drawn.length === 2 && drawn[0].texture === 'sitkaforms-rind' &&
    drawn[1].texture === 'sitkaforms-spruce' && drawn[1].material.alphaTest === .4 && !drawn[1].material.normalMap;
  const joined = drawn.find((p) => p.material.name === 'asset-sitka-spruce-sitkaforms-branch+deadwood');
  if (!joined || drawn.length !== packed.length - 1) return false;
  const parts = packed.filter((p) => p.material === 'sitkaforms-deadwood' || p.material === 'sitkaforms-branch');
  const col = joined.geometry.getAttribute('color').array;
  let v = 0;
  for (const p of parts) {
    const factor = MATS[p.material].colorFactor;
    for (let k = 0; k < p.color.length; k++) {
      const before = WOOD[k % 3] * factor[k % 3] * p.color[k];
      const now = joined.material.color.toArray()[k % 3] * col[v * 3 + k];
      worstColour = Math.max(worstColour, Math.abs(before - now));
    }
    v += p.position.length / 3;
  }
  return joined.triangles === parts.reduce((n, p) => n + p.indexCount / 3, 0) && v === joined.geometry.getAttribute('position').count &&
    joined.role === 'bark' && drawn.reduce((n, p) => n + p.triangles, 0) === TRIS[f];
});
ok(merged && worstColour < 1e-6,
  `branch + deadwood draw together (3 batches, 4 with fracture, coarse has 2); shaded colour unchanged (max |delta| ${worstColour.toExponential(1)})`);

// The in-stand inspection model resolves every form through modelFor.
ok(FORMS.every((f) => prims.assets.modelFor(SITKA, 'form:' + f).growthForm === f) &&
  prims.assets.modelFor(SITKA, 'form:Nope') === null && prims.assets.modelFor('beech', 'form:Wolf') === null,
  'modelFor(sitka-spruce, form:<Form>) serves each form (unknown forms and other species get null)');
built.dispose();
prims.dispose();

// ---- E. Pass 7 fallback ----------------------------------------------------------------------------------------------------
const restore = failPack('sitkaforms', 'injected forms read');
let fallbackPrims, fallbackBuilt;
try {
  const G2 = await import(GEOMETRY + '?case=no-forms');
  fallbackPrims = G2.createSharedPrimitives();
  fallbackBuilt = G2.buildStandScene(frameOf(specs.map((s) => itemOf(s))), fallbackPrims);
} finally { restore(); }
const fb = fallbackPrims.assets.diagnostics().trees.sitka;
ok(fallbackBuilt.sitka.draws === 'pass7' && /injected forms read/.test(fb.displayForms.error) && fb.displayForms.state === 'unavailable' &&
  fallbackBuilt.assetLayer.records.every((r) => ['mature', 'dominant', 'suppressed'].includes(r.variant)),
  'without the SITKAFORMS pack living Sitka keeps the Pass 7 models (draws=pass7, forms state unavailable)');
fallbackBuilt.dispose();
fallbackPrims.dispose();

console.log(`SITKA-FORMS-NODE PASS: ${passed} assertions`);
