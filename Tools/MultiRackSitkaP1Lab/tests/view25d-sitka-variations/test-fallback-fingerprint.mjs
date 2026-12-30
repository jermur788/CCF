#!/usr/bin/env node
// Living display forms: proof that nothing outside the forms changed. Runs the (unmodified, read-only) view25d tidy behaviour
// fingerprint against this lab with the Sitka, oak and beech form packs failed, so the living trees fall back to Pass 7 and Pass 5.
// The scene is hashed in two parts, by an in-memory change to the fingerprint:
//   stand   every tree, pick proxy, snag, stump, shadow, ground, border and path object with every instance matrix, colour byte and
//           material, and the build's counts and diagnostics. These digests were made by this test on cfbb8279, the commit before
//           the display forms, and must never change with the forms.
//           Re-pinned 2026-12-30 for the Pass 4 Scots pine needles (assets/pack-pine-needles.py). With the Pass 3 pine block and
//           pack put back and the needle balance left out, all three cfbb8279 digests below came out unchanged:
//           8d7069de17458282…, baf06567a6385104… and 3fd35bad5c5e479b… (asset diagnostics).
//   marks   the management rings, ruler, brackets and Extend preview and their diagnostics. They were redesigned on purpose after
//           cfbb8279, so they are pinned as drawn on 946e48d0f. A comparison of the two commits object by object showed only:
//           the thin rings on the engine crown radius, without the old Crop halo (218fdadfc); the brighter Habitat ring (9a3b8cf9f);
//           candidate rings at 0.58 and unselected Crop rings at 0.98 (590909aa8); the marks after the paths, so that they can be
//           updated in place (7f09fad70); and the counts of the extraction rack and snag overlays (0dfed05b4, d829789fd).
// The only other difference allowed is the three Sitka form diagnostics keys (displayForms, displaySample, formsState) and the
// 'sitkaforms' pack entry, which are left out. Equal digests mean the parts are identical.
// Usage (from Tools/MultiRackSitkaP1Lab): NODE_OPTIONS=--no-warnings node tests/view25d-sitka-variations/test-fallback-fingerprint.mjs [<lab root>]
// (default lab root: the one this file lives in; the lab of a cfbb8279 checkout passes the stand and asset checks.)
import '../shared/fallback-tree-forms.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(process.argv[2] || join(here, '../..'));
const BASE = {
  previewStand: '5f0b0d2e653d201ac142e0d0e7a8eeca3c93d84d955c141d36af5704536a40cd',
  plainStand: 'f66ba8fac478eecb97a684494d173236188d84bc9c2f04206a61815a8dc82013',
  assets: '4adf0191dde26294d67d12c944b85f945f101d4c925f87ced1d2c7161c6d3089',
};
const MARKS = {
  preview: '8e37d77b2a637a6dc3704613c614f051147ba016c338cc2beaa1cdcabd70cbd0',
  plain: '45d16e310f47bd7c0a198467b8bd10cd50ea82d3aa74d137105a17715f446024',
};
const NEW_SITKA_KEYS = ['displayForms', 'displaySample', 'formsState'];

let source = readFileSync(join(here, '../../tests/view25d-tidy/fingerprint-stand-scene.mjs'), 'utf8');
const swap = (from, to) => { assert.ok(source.includes(from), 'fingerprint source still has: ' + from); source = source.replace(from, to); };
swap('sitka: build.sitka,', 'sitka: build.sitka && Object.fromEntries(Object.entries(build.sitka).filter(([k]) => !'
  + JSON.stringify(NEW_SITKA_KEYS) + '.includes(k))),');
swap('(/Ms$/.test(k) ? undefined : v)', "(/Ms$/.test(k) || k === 'displayForms' || k === 'sitkaforms' ? undefined : v)");

// Hash the stand and the marks apart. Materials are numbered within a part, so an extra ring does not renumber the trees.
swap('function fingerprint(build) {', `const isMark = (name) => name.startsWith('mg-') || name === 'crop-halo';
const MARK_COUNTS = /Rings$|Halos$|^(extractionRack.*|snagMarkers|brackets|overheadObjects|billboards)$/;
function fingerprint(build, marks) {`);
swap('    objects += 1;', '    if (isMark(o.name) !== marks) return;\n    objects += 1;');
swap('  h.update(JSON.stringify(safe(diag)));', `  diag.counts = Object.fromEntries(Object.entries(diag.counts).filter(([k]) => MARK_COUNTS.test(k) === marks));
  diag.meshes = diag.meshes.filter((m) => isMark(m.name) === marks);
  h.update(JSON.stringify(safe(marks ? { counts: diag.counts, meshes: diag.meshes, management: diag.management } : { ...diag, management: null })));`);
swap('  results[name] = fingerprint(build);', `  const order = build.rootGroup.children.map((o) => isMark(o.name));
  console.log('ORDER ' + name + ' marks=' + order.filter(Boolean).length + ' first-mark=' + order.indexOf(true) + ' last-stand=' + order.lastIndexOf(false));
  results[name] = fingerprint(build);`);
swap('  results[name] = fingerprint(build);', "  results['marks-' + name] = fingerprint(build, true);\n  results[name] = fingerprint(build, false);");

const dir = mkdtempSync(join(tmpdir(), 'sitka-forms-fingerprint-'));
const lines = [];
const log = console.log;
try {
  const copy = join(dir, 'fingerprint-stand-scene.mjs');
  writeFileSync(copy, source);
  process.argv[2] = lab;
  console.log = (...args) => lines.push(args.join(' '));
  await import(pathToFileURL(copy).href);
} finally {
  console.log = log;
  rmSync(dir, { recursive: true, force: true });
}
const digest = (prefix) => {
  const line = lines.find(l => l.startsWith(prefix));
  assert.ok(line, 'fingerprint printed ' + prefix);
  return line.split(' ')[prefix.split(' ').length];
};
let passed = 0;
const check = (name, actual, expected) => {
  assert.equal(actual, expected, name);
  passed += 1;
  console.log('PASS ' + name + ' ' + actual.slice(0, 16));
};
check('preview stand on the fallback trees equals base', digest('FINGERPRINT preview'), BASE.previewStand);
check('plain stand on the fallback trees equals base', digest('FINGERPRINT plain'), BASE.plainStand);
check('asset primitives diagnostics equal base', digest('ASSET-DIAGNOSTICS'), BASE.assets);
check('preview marks and rings equal the approved thin rings', digest('FINGERPRINT marks-preview'), MARKS.preview);
check('plain marks and rings equal the approved thin rings', digest('FINGERPRINT marks-plain'), MARKS.plain);
// The two digests cannot see how the parts are ordered against each other: every mark comes after the whole stand (7f09fad70).
for (const [name, count] of [['preview', 12], ['plain', 5]]) {
  const [marks, first, last] = lines.find((l) => l.startsWith('ORDER ' + name)).match(/-?\d+/g).map(Number);
  assert.equal(marks, count, name + ' marks counted');
  assert.equal(first, last + 1, name + ' marks are drawn after the whole stand');
  passed += 1;
  console.log('PASS ' + name + ' marks come after the whole stand');
}
console.log(`SITKA-FORMS-FALLBACK-FINGERPRINT PASS: ${passed} assertions`);
