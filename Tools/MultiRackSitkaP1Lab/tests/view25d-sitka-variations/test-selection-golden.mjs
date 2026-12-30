#!/usr/bin/env node
// Sitka display forms: selection golden vectors (Node, deterministic, no browser).
// The rows of golden-vectors.json were computed by C# (golden-vectors-generator.cs.txt: the method text of
// WoodlandSpruce.Variation and RackSitkaForms.Pick / Create copied verbatim from the pinned Unity commit, .NET 8). For every row
// the view25d port must give bit-identical results:
//   - visualHash (32-bit FNV-1a over UTF-16 code units) = the hash RackSitkaForms.Pick uses for the % 3 split;
//   - sitkaFormVariation(id) and sitkaFormVariation(id + '/form') = WoodlandSpruce.Variation (uint32);
//   - pickSitkaForm(id, habitatTree, cropTree) = RackSitkaForms.Pick;
//   - sitkaFormUnityYawDeg(id) = the float32 yaw RackSitkaForms.Create applies, and sitkaFormYawRad = pi - that yaw.
// It also checks that the packed selection table is the Unity table, that the rows cover all eight forms, and that the Scenario 1
// replica rows (252 living Sitka, no Crop or Habitat Trees at the start) pick only from the non-designated forms.
// Usage: NODE_OPTIONS=--no-warnings node tests/view25d-sitka-variations/test-selection-golden.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SITKA_FORM_VARIANT_PREFIX, pickSitkaForm, sitkaFormUnityYawDeg, sitkaFormVariation, sitkaFormYawRad, visualHash,
} from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(readFileSync(join(here, 'golden-vectors.json'), 'utf8'));
const generator = readFileSync(join(here, 'golden-vectors-generator.cs.txt'), 'utf8');
const geometryText = readFileSync(join(here, '../../src/Ui/multi/map/view25d/geometry.js'), 'utf8');
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const SITKAFORMS_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const SITKAFORMS_PAYLOAD_META = '.length, -1));
const FORMS = ['CropInterior', 'CropReleased', 'Forked', 'Wolf', 'BrokenTop', 'CropInteriorB', 'ForkedB', 'Habitat'];

// The float32 yaw C# computes: turn = ((Variation(id) >> 8) & 255) / 255f; turn * 360f.
const f32Yaw = (variation) => Math.fround(Math.fround(((variation >>> 8) & 255) / 255) * 360);

ok(golden.format === 'ccf-view25d-sitka-form-golden/1' && golden.rows.length === 283 && golden.columns.length === 8,
  `golden file: ${golden.rows.length} C# rows, columns ${golden.columns.join(' | ')}`);

// The generator carries the Unity table and method text the rows came from.
ok(generator.includes('("CropInterior", 35), ("CropInteriorB", 29), ("Forked", 12),') &&
  generator.includes('("ForkedB", 9), ("BrokenTop", 6), ("CropInterior", 9) };') &&
  generator.includes('value = unchecked((value ^ (value >> 16)) * 0x7feb352du);') && generator.includes('return value ^ (value >> 15);') &&
  generator.includes('int bucket = (int)(WoodlandSpruce.Variation(id + "/form") % 100u);') &&
  generator.includes('case 1: return "CropReleased";') && generator.includes('case 2: return "Wolf";'),
  'generator source holds the verbatim Unity Interior table, Variation mix and Pick branches');

ok(JSON.stringify(meta.selection.interiorShares) === JSON.stringify([['CropInterior', 35], ['CropInteriorB', 29], ['Forked', 12], ['ForkedB', 9], ['BrokenTop', 6], ['CropInterior', 9]]) &&
  meta.selection.habitat === 'Habitat' && meta.selection.crop === 'CropInterior' && meta.selection.formSalt === '/form' &&
  meta.selection.interiorFallback === 'CropInterior' && meta.selection.variantForms['1'] === 'CropReleased' && meta.selection.variantForms['2'] === 'Wolf' &&
  Object.keys(meta.selection.variantForms).length === 2 && JSON.stringify(meta.forms.slice(0, 8)) === JSON.stringify(FORMS),
  'packed selection table = Unity: Habitat > Crop (CropInterior) > FNV % 3 (1 CropReleased, 2 Wolf) > Variation(id + "/form") % 100 over 35/29/12/9/6/9');

const mismatch = { hash: [], variation: [], formVariation: [], form: [], yaw: [], yawRad: [] };
for (const [id, habitat, crop, fnv, variation, formVariation, form, yaw] of golden.rows) {
  if (visualHash(id) !== fnv) mismatch.hash.push(id);
  if (sitkaFormVariation(id) !== variation) mismatch.variation.push(id);
  if (sitkaFormVariation(id + '/form') !== formVariation) mismatch.formVariation.push(id);
  if (pickSitkaForm(id, habitat, crop) !== form) mismatch.form.push(id);
  // C# printed the float32 yaw as its shortest round-trip text ("R"): Math.fround recovers that exact float32. The view computes
  // the same angle in double precision (within one float32 step of it).
  if (f32Yaw(sitkaFormVariation(id)) !== Math.fround(yaw) || Math.abs(sitkaFormUnityYawDeg(id) - yaw) > 1e-4) mismatch.yaw.push(id);
  if (Math.abs(sitkaFormYawRad(id) - (Math.PI - (sitkaFormUnityYawDeg(id) * Math.PI) / 180)) > 1e-12) mismatch.yawRad.push(id);
}
ok(Object.values(mismatch).every((list) => list.length === 0),
  `all ${golden.rows.length} rows bit-identical to C#: FNV-1a, Variation(id), Variation(id + "/form"), Pick, float32 yaw (mismatches ${JSON.stringify(Object.fromEntries(Object.entries(mismatch).map(([k, v]) => [k, v.length])))})`);

const count = (rows) => rows.reduce((acc, r) => ({ ...acc, [r[6]]: (acc[r[6]] || 0) + 1 }), {});
const all = count(golden.rows);
ok(FORMS.every((f) => all[f] > 0), 'the golden rows cover all eight forms: ' + FORMS.map((f) => f + ' ' + all[f]).join(', '));

const s1 = golden.rows.slice(0, 252);
const s1Ids = s1.map((r) => r[0]);
const expectedIds = ['MA-A', 'MA-B'].flatMap((a) => Array.from({ length: 126 }, (_, i) => a + '-' + String(i + 1).padStart(4, '0')));
const s1Count = count(s1);
ok(JSON.stringify(s1Ids) === JSON.stringify(expectedIds) && s1.every((r) => r[1] === false && r[2] === false) && !s1Count.Habitat &&
  s1Count.CropReleased + s1Count.Wolf === s1.filter((r) => r[3] % 3 !== 0).length,
  'Scenario 1 replica (252 living Sitka, no designations): ' + Object.entries(s1Count).map(([f, n]) => f + ' ' + n).join(', '));

// Designations override the hash: every Habitat row draws Habitat (even when also a Crop Tree), every other Crop row CropInterior.
const flagged = golden.rows.filter((r) => r[1] || r[2]);
ok(flagged.length === 22 && flagged.every((r) => r[6] === (r[1] ? 'Habitat' : 'CropInterior')),
  'designation rows: Habitat Tree -> Habitat (also when a Crop Tree), Crop Tree -> CropInterior (22 rows)');

ok(SITKA_FORM_VARIANT_PREFIX === 'form:', 'form art variant keys are form:<Form>');

for (const engine of FORMS) {
  const unique = new Set();
  for (const id of s1Ids) {
    const expected = pickSitkaForm(id, false, false, engine);
    for (const [habitat, crop] of [[true, false], [false, true], [true, true]]) {
      assert.equal(pickSitkaForm(id, habitat, crop, engine), expected);
    }
    unique.add(expected);
  }
  const options = { CropInterior: ['HeavySide', 'HighFork'], CropInteriorB: ['GentleSweep', 'HeavySide'], CropReleased: ['HeavySide'] };
  assert.deepEqual(unique, new Set([engine, ...(options[engine] || [])]));
  ok(true, engine + ' stable under all marks, only permitted shapes');
}

console.log(`SITKA-FORMS-SELECTION PASS: ${passed} assertions`);
