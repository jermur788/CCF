#!/usr/bin/env node
// Sitka display forms: proof that nothing outside the forms changed. Runs the (unmodified, read-only) view25d tidy behaviour
// fingerprint against this lab with the SITKAFORMS pack failed, so living Sitka falls back to Pass 7, and compares the printed
// digests with the ones the same fingerprint prints on the base commit cfbb8279. The only difference allowed is the three new
// diagnostics keys (trees.sitka.displayForms / sitka displayForms, displaySample, formsState) and the new 'sitkaforms' pack entry,
// which are stripped from an in-memory copy of the fingerprint before it runs. Equal digests mean every scene object (oak, beech,
// pine, birch, alder, snags, stumps, marks, halos, Extend preview, ground, lines), every instance matrix / colour byte, every
// material and the asset diagnostics are identical to base.
// Usage (from Tools/MultiRackSitkaP1Lab): NODE_OPTIONS=--no-warnings node tests/view25d-sitka-variations/test-fallback-fingerprint.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { failPack } from '../shared/woodland-packs.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '../..');
// Printed by tests/view25d-tidy/fingerprint-stand-scene.mjs on cfbb8279 (base of this branch).
const BASE = {
  preview: '873108aac13fcb71332c4ac1bdb980771ef1bbbb74640c5dde5d5ae3fde1f470',
  plain: '9c4f7c4fdf8ba3542af880e755d400ba9452ff6c4419511f920958e7d8ecd945',
  assets: '3fd35bad5c5e479b82ee1599909ab086e038c20d63c02d374fa085727c72a264',
};
const NEW_SITKA_KEYS = ['displayForms', 'displaySample', 'formsState'];

let source = readFileSync(join(lab, 'tests/view25d-tidy/fingerprint-stand-scene.mjs'), 'utf8');
const swap = (from, to) => { assert.ok(source.includes(from), 'fingerprint source still has: ' + from); source = source.replace(from, to); };
swap('sitka: build.sitka,', 'sitka: build.sitka && Object.fromEntries(Object.entries(build.sitka).filter(([k]) => !'
  + JSON.stringify(NEW_SITKA_KEYS) + '.includes(k))),');
swap('(/Ms$/.test(k) ? undefined : v)', "(/Ms$/.test(k) || k === 'displayForms' || k === 'sitkaforms' ? undefined : v)");

failPack('sitkaforms', 'Pass 7 fallback under test');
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
check('preview scene with Sitka on Pass 7 equals base', digest('FINGERPRINT preview'), BASE.preview);
check('plain scene with Sitka on Pass 7 equals base', digest('FINGERPRINT plain'), BASE.plain);
check('asset primitives diagnostics equal base', digest('ASSET-DIAGNOSTICS'), BASE.assets);
console.log(`SITKA-FORMS-FALLBACK-FINGERPRINT PASS: ${passed} assertions`);
