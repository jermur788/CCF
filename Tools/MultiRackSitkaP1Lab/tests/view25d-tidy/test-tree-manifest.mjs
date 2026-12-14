#!/usr/bin/env node
// view25d tidy-up: the manifest-driven single-tier (LOD0) tree registry (src/Ui/multi/map/view25d/tree-manifest.js).
// Deterministic Node checks (no browser, no GPU):
//   A. no hardcoded per-species sizing table in adapter.js or in the geometry.js code (generated payload blocks excluded);
//   B. the registry is read from the TREES metadata: species, per-form measured references equal to the decoded models' own
//      references (the numbers the stand scales by), art variant -> growth form maps, single-model / retired-form facts;
//   C. LOD0 resolution: one tier, model keys <species>:<variant>:0, every form's model decodes at LOD0, the geometry.js exports
//      (ASSET_TREE_LOD, assetTreeModelKey, assetTreeTransforms) are the manifest's;
//   D. safe fallbacks: unknown species / variant, missing meta, single-form and no-interior species, unusable references;
//   E. a species swap is data only: a repacked block with new reference numbers changes the registry with no code change.
// Usage (from Tools/MultiRackSitkaP1Lab): NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-tidy/test-tree-manifest.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from '../../src/Ui/multi/map/view25d/tree-manifest.js';
import * as G from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) { assert.ok(cond, msg); passed += 1; console.log('PASS ' + msg); }

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../src/Ui/multi/map/view25d/');
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const geometryCode = geometryText.slice(0, geometryText.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD'));
const adapterText = readFileSync(join(dir, 'adapter.js'), 'utf8');
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));

// ---- A. No sizing tables in display code ------------------------------------------------------------------------------
// An object-literal key with a number (a table entry such as `heightM: 22`), not a ternary such as `x.heightM : 14`.
const SIZE_LITERAL = /(?:^|[{,])\s*(?:heightM|dbhM|crownBaseM|crownRadiusM|refHeightM|refDbhM)\s*:\s*-?[0-9.]/m;
ok(!SIZE_LITERAL.test(adapterText) && !/TREES_PAYLOAD_META|\breference\b\s*:/.test(adapterText),
  'adapter.js holds no per-species reference-dimension table (no heightM / dbhM / crownBaseM / crownRadiusM literal, no TREES metadata read)');
ok(!SIZE_LITERAL.test(geometryCode),
  'the geometry.js code (generated payload blocks excluded) holds no reference-dimension literal');
const measured = [];
for (const block of [meta.sitka, meta.oak, meta.beech]) for (const f of Object.values(block.forms)) measured.push(f.reference.heightM, f.reference.crownBaseM, f.reference.crownRadiusM);
// Numbers with two or more decimals are distinctive enough to search for as whole numeric tokens (1.7 or 22 are not).
const distinctive = [...new Set(measured)].map(String).filter((v) => /\.\d\d/.test(v));
const written = (text, lit) => new RegExp('(?<![0-9.])' + lit.replace('.', '\\.') + '(?![0-9])').test(text);
ok(distinctive.length >= 6 && distinctive.every((lit) => !written(adapterText, lit) && !written(geometryCode, lit)),
  `none of the measured reference numbers (${distinctive.join(', ')}) is written in adapter.js or the geometry.js code`);
ok(/import \{ [^}]*createTreeManifest[^}]* \} from '\.\/tree-manifest\.js';/.test(geometryCode) && geometryCode.includes('createTreeManifest(TREES_PAYLOAD_META)'),
  'geometry.js builds its registry from the generated TREES metadata through tree-manifest.js');

// ---- B. Registry read from the TREES metadata --------------------------------------------------------------------------
const manifest = G.treeManifest();
const trees = G.decodeTreesPayload();
ok(manifest === G.treeManifest() && Object.isFrozen(manifest) && JSON.stringify(manifest.species) === JSON.stringify(meta.species) &&
  JSON.stringify([...manifest.species].sort()) === '["beech","sessile-oak","sitka-spruce"]',
  'the registry is built once per page and lists the TREES species: ' + manifest.species.join(', '));
const VARIANTS = G.ASSET_TREE_VARIANTS;
let refChecks = 0;
for (const sp of manifest.species) {
  for (const v of [...VARIANTS, ...(sp === 'sessile-oak' || sp === 'beech' ? ['open'] : [])]) {
    const model = trees.models[M.treeModelKey(sp, v)];
    assert.ok(model, sp + ':' + v);
    assert.deepEqual({ ...manifest.referenceFor(sp, v) }, { ...model.reference }, `${sp}:${v} reference`);
    assert.equal(manifest.formOfVariant(sp, v), model.growthForm, `${sp}:${v} form`);
    refChecks += 1;
  }
}
ok(refChecks === 11, `all ${refChecks} TREES models: the registry's reference and growth form equal the decoded model's own (the numbers the stand scales by)`);
const prims = G.createSharedPrimitives();
ok(manifest.species.every((sp) => VARIANTS.every((v) => {
  const drawn = prims.assets.modelFor(sp, v);
  return drawn && JSON.stringify(drawn.reference) === JSON.stringify(manifest.referenceFor(sp, v));
})), 'the model the stand draws for every species / art variant carries exactly the registry reference');
const sitka = manifest.entryFor('sitka-spruce'), oak = manifest.entryFor('sessile-oak'), beech = manifest.entryFor('beech');
ok(sitka.blockKey === 'sitka' && oak.blockKey === 'oak' && beech.blockKey === 'beech' &&
  JSON.stringify(sitka.formOfVariant) === '{"dominant":"edge","mature":"interior","suppressed":"open"}' && sitka.edgeOpenSide === '+X' && sitka.pass === 7 &&
  JSON.stringify(Object.keys(oak.forms)) === '["interior","open"]' && oak.revision === null && oak.pass === 5 &&
  JSON.stringify(oak.formOfVariant) === '{"dominant":"interior","mature":"interior","open":"open","suppressed":"interior"}' &&
  beech.singleModel === false && JSON.stringify(Object.keys(beech.forms)) === '["interior","open"]' && JSON.stringify(beech.retiredForms) === '[]' &&
  beech.pass === 5 && beech.revision === null &&
  JSON.stringify(beech.formOfVariant) === '{"dominant":"interior","mature":"interior","open":"open","suppressed":"interior"}',
  'form maps: Sitka Pass 7 mature / dominant / suppressed -> interior / edge / open; oak Pass 5 art variants -> woodland (interior), open -> open; beech Pass 5 art variants -> woodland (interior), open -> open-grown');
for (const [species, form, heightM, dbhM, crownBaseM, crownRadiusM, triangles] of [
  [oak, 'interior', 19.46, 0.594, 6.75, 4.262, 29316],
  [oak, 'open', 15.67, 0.931, 1.938, 7.525, 35232],
  [sitka, 'interior', 22, 0.381, 8.1, 3.42, 32655],
  [sitka, 'edge', 22, 0.473, 1.68, 4.29, 36320],
  [sitka, 'open', 20, 0.487, 0.29, 5.06, 41989],
  [beech, 'interior', 12.1, 0.427, 5.284, 3.5, 21710],
  [beech, 'open', 11.7, 0.634, 3.837, 5.5, 31422],
]) {
  const model = trees.models[species.forms[form].modelKey];
  assert.deepEqual({ ...model.reference }, { heightM, dbhM, crownBaseM, crownRadiusM });
  assert.equal(model.triangles, triangles, species.speciesId + ' ' + form);
}
ok(manifest.passLabel('sessile-oak') === 'pass5' && manifest.passLabel('sitka-spruce') === 'pass7' && manifest.passLabel('beech') === 'pass5' &&
  manifest.passLabel('downy-birch') === null && M.createTreeManifest(null).passLabel('sessile-oak') === null,
  'passLabel: the diagnostics pass label comes from the packed block (oak pass5, Sitka pass7, beech pass5; null without a block)');
ok(manifest.variantForForm('sessile-oak', 'open') === G.OAK_OPEN_VARIANT && manifest.variantForForm('sessile-oak', 'interior') === 'mature' &&
  manifest.variantForForm('beech', 'open') === 'open' && manifest.variantForForm('beech', 'interior') === 'mature' && manifest.variantForForm('beech', 'edge') === null &&
  manifest.variantForForm('sitka-spruce', 'edge') === 'dominant',
  'variantForForm: the oak open-grown variant is OAK_OPEN_VARIANT; the beech Pass 5 open-grown variant is open, its woodland form mature; beech has no edge variant');

// ---- C. LOD0 resolution ------------------------------------------------------------------------------------------------
ok(M.TREE_LOD === 0 && G.ASSET_TREE_LOD === M.TREE_LOD && manifest.lod === 0 && JSON.stringify(manifest.treeLods) === '[0]' &&
  G.assetTreeModelKey('beech', 'mature') === 'beech:mature:0' && manifest.modelKeyFor('sitka-spruce', 'dominant') === 'sitka-spruce:dominant:0',
  'one drawn tier (LOD0): ASSET_TREE_LOD = TREE_LOD = 0, the TREES block ships [0], model keys end in :0');
ok(manifest.species.every((sp) => Object.values(manifest.entryFor(sp).forms).every((f) => trees.models[f.modelKey] && trees.models[f.modelKey].lod === 0 &&
  f.source === trees.models[f.modelKey].source)) && Object.values(trees.models).every((m) => m.lod === 0),
  'every registered form resolves to a decoded LOD0 model with its source GLB; the TREES block has no other tier');
ok(M.isDroppedTier({ kind: 'living-tree', lod: 1 }) && M.isDroppedTier({ kind: 'living-tree', lod: 2 }) && !M.isDroppedTier({ kind: 'living-tree', lod: 0 }) &&
  !M.isDroppedTier({ kind: 'snag', lod: 1 }) && !M.isDroppedTier(null) && !M.isDroppedTier({ kind: 'living-tree', lod: null }),
  'isDroppedTier: only living-tree models at LOD1 / LOD2 are dropped (deadwood LODs and untiered models are kept)');
const ref = manifest.referenceFor('sessile-oak', 'open');
const expect = { trunkScale: [0.5 / ref.dbhM, 16 / ref.heightM, 0.5 / ref.dbhM], crownScale: [5 / ref.crownRadiusM, (16 - 4) / (ref.heightM - ref.crownBaseM), 5 / ref.crownRadiusM] };
const t = G.assetTreeTransforms(ref, 16, 0.5, 5, 4);
ok(JSON.stringify(t) === JSON.stringify(M.treeTransforms(ref, 16, 0.5, 5, 4)) && JSON.stringify(t.trunkScale) === JSON.stringify(expect.trunkScale) &&
  JSON.stringify(t.crownScale) === JSON.stringify(expect.crownScale) && t.crownYOffset === 4 - ref.crownBaseM * expect.crownScale[1],
  'assetTreeTransforms = treeTransforms: trunk D/d, H/h; crown R/r and (H - B) / (h - b), lifted so the crown spans B..H');
// Option (a) open-grown oak stretch cap: year-25 H=10.79, D=0.152, R=1.23, B=4.10 avoids excessive vertical column stretch.
const tHarm = M.treeTransforms(ref, 10.79, 0.152, 1.23, 4.10, { maxCrownStretch: M.OPEN_OAK_MAX_CROWN_STRETCH });
const tWide = M.treeTransforms(ref, ref.heightM, ref.dbhM, ref.crownRadiusM, ref.crownBaseM, { maxCrownStretch: M.OPEN_OAK_MAX_CROWN_STRETCH });
ok(M.OPEN_OAK_MAX_CROWN_STRETCH === 1.25 && G.OPEN_OAK_MAX_CROWN_STRETCH === M.OPEN_OAK_MAX_CROWN_STRETCH &&
  Math.abs(tHarm.crownScale[1] / tHarm.crownScale[0] - M.OPEN_OAK_MAX_CROWN_STRETCH) < 1e-12 &&
  tHarm.crownScale[0] > 1.23 / ref.crownRadiusM && tHarm.trunkScale[1] === 10.79 / ref.heightM &&
  tHarm.crownYOffset === 4.10 - ref.crownBaseM * tHarm.crownScale[1] &&
  tWide.crownScale[0] === 1 && tWide.crownScale[1] === 1,
  'treeTransforms maxCrownStretch (Option (a)): caps year-25 open-grown oak stretch at 1.25 while keeping trunk H/D and crown B..H exact, and leaves wide mature open oaks untouched');

// ---- D. Safe fallbacks -------------------------------------------------------------------------------------------------
ok(manifest.entryFor('downy-birch') === null && manifest.referenceFor('downy-birch', 'mature') === null && manifest.formOfVariant('downy-birch', 'mature') === null &&
  manifest.hasSpecies('beech') && !manifest.hasSpecies('toString') && manifest.entryFor('__proto__') === null,
  'unknown species (procedural birch, object keys) resolve to null: the caller keeps its own render path');
ok(manifest.formOfVariant('beech', 'no-such-variant') === 'interior' && manifest.formOfVariant('sitka-spruce', 'no-such-variant') === 'interior' &&
  JSON.stringify(manifest.referenceFor('beech', 'no-such-variant')) === JSON.stringify(beech.forms.interior.reference),
  'an unlisted art variant falls back to the species default form (the single form, else interior)');
const empty = M.createTreeManifest(null);
ok(empty.species.length === 0 && empty.entryFor('beech') === null && empty.referenceFor('beech', 'mature') === null && empty.variantForForm('sessile-oak', 'open') === null &&
  M.createTreeManifest({}).species.length === 0,
  'a missing TREES meta gives an empty registry (every lookup null; the V2 living models stay in charge)');
const lone = M.createTreeManifest({ species: ['scots-pine'], models: {}, pine: { formOfVariant: { mature: 'open' },
  forms: { open: { variant: 'mature', reference: { heightM: 18, dbhM: 0.4, crownBaseM: 9, crownRadiusM: 3 } } } } });
ok(lone.entryFor('scots-pine').blockKey === 'pine' && lone.entryFor('scots-pine').defaultForm === 'open' && lone.formOfVariant('scots-pine', 'dominant') === 'open' &&
  lone.entryFor('scots-pine').forms.open.source === null && lone.entryFor('scots-pine').edgeOpenSide === null && lone.entryFor('scots-pine').singleModel === false,
  'a single-form species without an interior form falls back to that form; absent block facts read as null / false');
const noBlock = M.createTreeManifest({ species: ['common-alder'], models: {} });
ok(noBlock.entryFor('common-alder').blockKey === null && noBlock.formOfVariant('common-alder', 'mature') === null && noBlock.referenceFor('common-alder', 'mature') === null,
  'a listed species without a metadata block has no forms and no reference');
ok(M.isUsableReference({ heightM: 20, dbhM: 0.4, crownBaseM: 6, crownRadiusM: 4 }) && !M.isUsableReference(null) &&
  !M.isUsableReference({ heightM: 20, dbhM: 0.4, crownBaseM: 6 }) && !M.isUsableReference({ heightM: 20, dbhM: 0, crownBaseM: 6, crownRadiusM: 4 }) &&
  !M.isUsableReference({ heightM: 6, dbhM: 0.4, crownBaseM: 6, crownRadiusM: 4 }) && !M.isUsableReference({ heightM: NaN, dbhM: 0.4, crownBaseM: 6, crownRadiusM: 4 }) &&
  manifest.species.every((sp) => Object.values(manifest.entryFor(sp).forms).every((f) => M.isUsableReference(f.reference))),
  'isUsableReference accepts every shipped reference and rejects missing, zero, NaN or inverted (crown base >= height) dimensions');

// ---- E. A species swap is data only ------------------------------------------------------------------------------------
const swapped = JSON.parse(JSON.stringify(meta));
swapped.oak = { pass: 4, formOfVariant: { mature: 'interior', dominant: 'interior', suppressed: 'interior' },
  forms: { interior: { variant: 'mature', reference: { crownBaseM: 7.25, crownRadiusM: 5.125, dbhM: 0.52, heightM: 21.5 } } } };
const next = M.createTreeManifest(swapped);
ok(JSON.stringify(next.referenceFor('sessile-oak', 'dominant')) === '{"crownBaseM":7.25,"crownRadiusM":5.125,"dbhM":0.52,"heightM":21.5}' &&
  next.variantForForm('sessile-oak', 'open') === null && next.entryFor('sessile-oak').pass === 4 && next.passLabel('sessile-oak') === 'pass4' &&
  JSON.stringify(next.referenceFor('beech', 'mature')) === JSON.stringify(manifest.referenceFor('beech', 'mature')),
  'a repacked oak block (new pass, one form, new measured reference) changes the registry with no code change; the open-grown rule then has no variant to draw');

prims.dispose();
console.log(`TREE-MANIFEST PASS: ${passed} assertions`);
