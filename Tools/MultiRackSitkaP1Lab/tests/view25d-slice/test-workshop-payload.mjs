// U08 — workshop deadwood / regen payload blocks (no browser, no GPU).
// Checks: each generated block in geometry.js is exactly the one recorded in its provenance JSON (bytes + SHA-256); the
// existing ASSET / GROUND / PINE blocks are untouched; every shared texture is embedded ONCE (one table entry and one copy
// of its bytes in the whole file); decoded models match the provenance triangle counts; material semantics (OPAQUE /
// MASK 0.45, sidedness) and the texture-set mapping (brash = deadwood limbs + brash cards) are preserved; the runtime uses no
// fetch / object URL / loader. When the locked workshop folders are present, the pins are compared with their SHA256SUMS.
import { generatedSource } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DoubleSide, FrontSide } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { createSharedPrimitives, decodeDeadwoodPayload, decodeRegenPayload } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}
const sha = (text) => createHash('sha256').update(text).digest('hex');
const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const geometry = generatedSource('geometry.js');
const prov = (f) => JSON.parse(readFileSync(join(view25d, 'assets', f), 'utf8'));
const block = (name) => {
  const begin = geometry.indexOf('// ==== BEGIN GENERATED ' + name + ' PAYLOAD');
  const endMark = '// ==== END GENERATED ' + name + ' PAYLOAD ==== //';
  const end = geometry.indexOf(endMark, begin);
  return begin < 0 || end < 0 ? null : geometry.slice(begin, end + endMark.length) + '\n';
};

// Optional read-only workshop root from $CCF_WORKSHOP_DIR; without it the placeholder folder is absent and the checks skip.
const WORKSHOP_ROOT = process.env.CCF_WORKSHOP_DIR || '<asset-workshop>';
const packs = [
  { name: 'DEADWOOD', file: 'deadwood-provenance.json', decode: decodeDeadwoodPayload, sets: ['deadwood', 'brash'],
    workshop: join(WORKSHOP_ROOT, 'Deadwood-Stumps-Brash-20261204', 'exports') },
  { name: 'REGEN', file: 'regen-provenance.json', decode: decodeRegenPayload, sets: ['regen-wood', 'regen-foliage'],
    workshop: join(WORKSHOP_ROOT, 'Regen-Shelters-Undergrowth-20261204', 'exports') },
];

// 1. Block identity + the existing blocks untouched.
for (const p of packs) {
  const b = block(p.name);
  const pr = prov(p.file);
  ok(b && Buffer.byteLength(b) === pr.output.generatedBlockBytes && sha(b) === pr.output.generatedBlockSha256,
    `${p.name} block in geometry.js matches ${p.file} (${pr.output.generatedBlockBytes} bytes, sha256 ${pr.output.generatedBlockSha256.slice(0, 12)}..)`);
}
for (const [name, file] of [['PINE', 'pine-provenance.json'], ['GROUND', 'ground-provenance.json']]) {
  const b = block(name);
  const pr = prov(file);
  ok(b && sha(b) === pr.output.generatedBlockSha256, `existing ${name} block is byte-identical to ${file}`);
}
const v2 = block('ASSET');
ok(v2 && sha(v2) === prov('provenance.json').output.generatedBlockSha256, 'existing V2 ASSET block is byte-identical to provenance.json');
ok(geometry.indexOf('END GENERATED PINE PAYLOAD') < geometry.indexOf('BEGIN GENERATED DEADWOOD PAYLOAD') &&
  geometry.indexOf('END GENERATED DEADWOOD PAYLOAD') < geometry.indexOf('BEGIN GENERATED REGEN PAYLOAD') &&
  geometry.trimEnd().endsWith('// ==== END GENERATED REGEN PAYLOAD ==== //'),
  'block order: ... PINE, then DEADWOOD, then REGEN at the end of geometry.js');

// 2. Texture de-duplication: one table entry and one copy of the bytes per shared texture, across the whole file.
for (const p of packs) {
  const pr = prov(p.file);
  ok(pr.embeddedTextures.length === 6 && pr.embeddedTextures.every((t) => t.embeddedCopies === 1) &&
    p.sets.every((s) => ['albedo', 'normal', 'orm'].every((r) => pr.embeddedTextures.filter((t) => t.set === s && t.role === r).length === 1)),
    `${p.name}: exactly one albedo / normal / ORM per texture set (${p.sets.join(', ')})`);
  for (const t of pr.embeddedTextures) {
    const keyHits = geometry.split(JSON.stringify(t.key) + ': { meta:').length - 1;
    // A 120-character run from the middle of the image's base64 identifies its bytes wherever they might be embedded.
    const b = block(p.name);
    const start = b.indexOf(JSON.stringify(t.key) + ': { meta:');
    const uriLine = b.slice(b.indexOf("    'data:", start) + 5, b.indexOf("',", b.indexOf("    'data:", start)));
    const probe = uriLine.slice(2000, 2120);
    const byteHits = probe.length === 120 ? geometry.split(probe).length - 1 : -1;
    ok(keyHits === 1 && byteHits === 1 && t.referencedByGlbs >= 2,
      `${p.name} ${t.key}: one table entry, bytes embedded once (${t.bytes} bytes) although ${t.referencedByGlbs} GLBs embed it`);
  }
  ok(pr.output.textureDedup.bytesSaved === pr.output.textureDedup.bytesIfEmbeddedPerGlb - pr.output.textureDedup.bytesEmbedded &&
    pr.output.textureDedup.bytesSaved > 10e6,
    `${p.name}: dedup saves ${pr.output.textureDedup.bytesSaved} bytes versus one copy per GLB`);
}

// 3. Decoded models and material semantics (the real per-mount packs of createSharedPrimitives).
const shared = createSharedPrimitives();
for (const p of packs) {
  const pr = prov(p.file);
  const data = p.decode();
  const keys = Object.keys(data.models).sort();
  ok(keys.length === 10 && pr.embeddedModels.every((m) => data.models[m.key] && data.models[m.key].triangles === m.triangles &&
    data.models[m.key].primitives.reduce((s, q) => s + q.indexCount / 3, 0) === m.triangles),
    `${p.name}: 10 decoded models with the provenance triangle counts (${pr.embeddedModels.map((m) => m.key + '=' + m.triangles).join(', ')})`);
  ok(pr.embeddedModels.every((m) => /^[0-9a-f]{64}$/.test(m.sha256) && pr.source.glbSha256[m.source] === m.sha256),
    `${p.name}: every GLB pinned by SHA-256 in the provenance`);
  const pack = p.name === 'DEADWOOD' ? shared.assets.deadwoodPack : shared.assets.regenPack;
  const mats = Object.fromEntries(pack.materials().map((m) => [m.name.split(':')[1], m]));
  if (p.name === 'DEADWOOD') {
    ok(mats.M_CCF_Deadwood.alphaTest === 0 && mats.M_CCF_Deadwood.side === FrontSide && mats.M_CCF_Brash.alphaTest === 0.45 && mats.M_CCF_Brash.side === DoubleSide &&
      mats.M_CCF_Deadwood.metalness === 0 && mats.M_CCF_Brash.metalness === 0,
      'DEADWOOD materials: M_CCF_Deadwood OPAQUE single-sided; M_CCF_Brash MASK 0.45 double-sided; metalness 0');
    const brash = pack.modelFor('brash-patch-conifer-01');
    ok(brash.primitives.length === 2 && brash.primitives[0].material === mats.M_CCF_Deadwood && brash.primitives[1].material === mats.M_CCF_Brash &&
      brash.primitives.map((q) => q.texture).join('+') === 'deadwood+brash',
      'DEADWOOD brash GLBs map their lopped limbs to the deadwood set and their cards to the brash set');
    ok(['stump-conifer-fresh', 'snag-broadleaf-01:lod1', 'fallen-log-weathered'].every((k) => pack.modelFor(k).primitives.every((q) => q.material === mats.M_CCF_Deadwood)),
      'DEADWOOD stumps / snags / logs use the single shared M_CCF_Deadwood material');
  } else {
    ok(mats.M_CCF_RegenWood.alphaTest === 0 && mats.M_CCF_RegenWood.side === FrontSide && mats.M_CCF_RegenFoliage.alphaTest === 0.45 &&
      mats.M_CCF_RegenFoliage.side === FrontSide,
      'REGEN materials: M_CCF_RegenWood OPAQUE single-sided; M_CCF_RegenFoliage MASK 0.45 SINGLE-sided (back-to-back card pairs)');
    ok(pack.modelFor('tree-shelter-active').primitives.every((q) => q.texture === 'regen-wood') &&
      pack.modelFor('seedling-cluster-conifer').primitives.every((q) => q.texture === 'regen-foliage') &&
      pack.modelFor('sapling-sitka').primitives.map((q) => q.texture).join('+') === 'regen-wood+regen-foliage',
      'REGEN texture sets: shelters wood only, seedling clusters foliage only, saplings wood + foliage');
  }
  ok(pack.materials().length === 2, `${p.name}: one material per texture set (2), shared by every model`);
}

shared.dispose();

// 4. No runtime loading paths were added.
ok(!/\bfetch\s*\(|createObjectURL|GLTFLoader|blob:/.test(geometry), 'geometry.js uses no fetch / object URLs / GLTFLoader / blob: scheme');
ok(!/https?:\/\//.test(block('DEADWOOD')) && !/https?:\/\//.test(block('REGEN')), 'generated DEADWOOD / REGEN blocks contain no external URL');

// 5. Pins agree with the locked workshop SHA256SUMS when the folders are available (read-only).
for (const p of packs) {
  const sums = join(p.workshop, 'SHA256SUMS.txt');
  if (!existsSync(sums)) { console.log(`INFO ${p.name}: workshop folder not present, SHA256SUMS comparison not run`); continue; }
  const listed = Object.fromEntries(readFileSync(sums, 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/)).map(([h, f]) => [f, h]));
  const pr = prov(p.file);
  const pins = { ...pr.source.glbSha256, ...pr.source.textureSha256 };
  ok(Object.entries(pins).every(([f, h]) => listed[f] === h), `${p.name}: all ${Object.keys(pins).length} pins equal the workshop SHA256SUMS.txt entries`);
}

console.log(`WORKSHOP-PAYLOAD PASS: ${passed} assertions`);
