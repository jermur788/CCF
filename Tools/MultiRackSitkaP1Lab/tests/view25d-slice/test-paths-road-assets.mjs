#!/usr/bin/env node
// Deterministic Node assertions for the walking path / gravel forest road payload (task multi-2d-view25d-paths-road-v1):
// - payload integrity: workshop manifest bytes + SHA-256, the 13 pinned pack files, provenance block hash == the generated
//   block actually in paths-road.js, five models with the manifest triangle counts and bounds, six textures, and no runtime
//   loader (fetch / GLTFLoader / object URL) anywhere in the module;
// - decode: attribute lengths, index counts and ranges, exact reproduction of manifest size / corridor width / skirt / surface
//   height / snap rows from the decoded (uint16-quantised) vertices;
// - materials: separate path and road MeshStandardMaterials, ORM as roughness map, normal maps, flipY false, colour spaces
//   (with a mock Image decoder), untextured but complete in plain Node;
// - dispose: geometries, materials and textures released exactly once, also through createSharedPrimitives().dispose().
// If the read-only workshop is present on this machine its SHA256SUMS.txt is also cross-checked (skipped otherwise).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NoColorSpace, SRGBColorSpace } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import {
  PATHS_ROAD_DIMENSIONS,
  createPathsRoadAssets,
  decodePathsRoadPayload,
} from '../../src/Ui/multi/map/view25d/paths-road.js';
import { createSharedPrimitives } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
  console.log('PASS ' + msg);
}

const here = dirname(fileURLToPath(import.meta.url));
const view25d = join(here, '../../src/Ui/multi/map/view25d');
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const WORKSHOP = '/media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports';

// Workshop facts (exports/asset-manifest.json, owner approved and locked 2026-12-04).
const MANIFEST_SHA256 = 'b0e100947bea168d2f2fcc962ec988e1417d1efb8aabedf795c867d247e74c22';
const PACK_FILES = {
  'glb/forest_road_bend_30deg.glb': '16c02b29a273e4a625769e3ab4ecc57224f2125152c7bc0d0c126eb0414ea224',
  'glb/forest_road_straight_4m.glb': 'f12205841f78ece857b918417db15f97a394763ea8c80f6355ff3bac962e2a87',
  'glb/road_gravel_patch_01.glb': 'f9d1ac1ed1729ec498e6d4ff9aee761ef3cbb7a662a17f107b194377a3cb6674',
  'glb/walking_path_bend_30deg.glb': '43bc8b83728b4c06c065c12ab4f8fa7a27476a7265d2ec3d58188b0da691c369',
  'glb/walking_path_straight_4m.glb': '2c9764780f46b6cec24e0cd24d84a52dc8b32b84af062aa869719e26a14d4914',
  'textures/ccf_path_albedo.jpg': '35660ae7680af805bf3073e56b6242e5f71e20e56e25fdecb9d737f2da95f7a4',
  'textures/ccf_path_normal.jpg': '5d317c6d3e17042d82291e8832eb35f0ee30a0d31780f6f7a16863387a1ffe62',
  'textures/ccf_path_orm.png': '1575c3e67b500e331de87fe6244b27337662ec66869b4e61ec5a3eb362e7e031',
  'textures/ccf_path_preview.jpg': '1438684e5f658f3d45cdef0a55d9909a6a2707d6e3df89528c4749466dc49373',
  'textures/ccf_road_albedo.jpg': '299a98c0e491a194768831f9899f4ba17e77da5645f25a251167966f77bfbe70',
  'textures/ccf_road_normal.jpg': '3c286fc9767b573c6b6bc10cdee67fbabfd9f8532e1a7668ed6a6e176fb8a59a',
  'textures/ccf_road_orm.png': 'fe1f5c43098827d10bf08794e47bb03a34df7355b56f20b91ecb92d5b864b72d',
  'textures/ccf_road_preview.jpg': 'e78d095ade7936569ea224c3b56223aa5b89bb7c6dc80303ea0fec26ad34ae48',
};
const MODEL_FACTS = {
  walking_path_straight_4m: { triangles: 576, size: [3.6, 4.0, 0.05], corridor: 3.6, surfaceMin: 0.0045, material: 'path', straight: true },
  walking_path_bend_30deg: { triangles: 576, size: [3.799, 4.886, 0.05], corridor: 3.6, surfaceMin: 0.0049, material: 'path', straight: false },
  forest_road_straight_4m: { triangles: 704, size: [5.6, 4.0, 0.098], corridor: 5.6, surfaceMin: 0.0056, material: 'road', straight: true },
  forest_road_bend_30deg: { triangles: 704, size: [5.765, 5.404, 0.097], corridor: 5.6, surfaceMin: 0.0059, material: 'road', straight: false },
  road_gravel_patch_01: { triangles: 180, size: [1.638, 1.039, 0.048], peak: 0.0284, material: 'road' },
};
const TEXTURE_KEYS = ['ccf-path-albedo', 'ccf-path-normal', 'ccf-path-orm', 'ccf-road-albedo', 'ccf-road-normal', 'ccf-road-orm'];

// 1. Payload integrity.
const source = readFileSync(join(view25d, 'paths-road.js'), 'utf8');
const prov = JSON.parse(readFileSync(join(view25d, 'assets/paths-road-provenance.json'), 'utf8'));
const begin = source.indexOf('// ==== BEGIN GENERATED PATHS-ROAD PAYLOAD');
const endMark = '// ==== END GENERATED PATHS-ROAD PAYLOAD ==== //\n';
const end = source.indexOf(endMark, begin);
ok(begin > 0 && end > begin && source.endsWith(endMark), 'paths-road.js ends with exactly one generated PATHS-ROAD block');
const block = source.slice(begin, end + endMark.length);
ok(sha256(Buffer.from(block, 'utf8')) === prov.output.generatedBlockSha256 && Buffer.byteLength(block, 'utf8') === prov.output.generatedBlockBytes,
  `provenance generatedBlockSha256 ${prov.output.generatedBlockSha256.slice(0, 16)}... (${prov.output.generatedBlockBytes} bytes) == the block in paths-road.js`);
ok(prov.source.manifest.sha256 === MANIFEST_SHA256 && prov.source.manifest.bytes === 10936 && prov.generator === 'view25d/assets/pack-paths.py',
  'provenance pins the workshop manifest (10,936 bytes, sha256 b0e10094...) and names pack-paths.py');
const data = decodePathsRoadPayload();
ok(data.format === 'ccf-view25d-paths-road/1' && data.source.manifestSha256 === MANIFEST_SHA256 && data.source.manifestBytes === 10936,
  'decoded payload carries the manifest hash and byte count');
const files = { ...data.source.files };
delete files['asset-manifest.json'];
ok(JSON.stringify(Object.keys(files).sort()) === JSON.stringify(Object.keys(PACK_FILES).sort()) && Object.entries(PACK_FILES).every(([f, h]) => files[f] === h) &&
  data.source.files['asset-manifest.json'] === MANIFEST_SHA256,
  'payload records all 13 pack file hashes (5 GLB, 6 textures, 2 previews) plus the manifest, equal to the workshop pins');
ok(JSON.stringify({ ...prov.source.glbSha256, ...prov.source.textureSha256, ...prov.source.previewsHashedNotEmbedded }) ===
  JSON.stringify(Object.fromEntries(Object.entries({ ...prov.source.glbSha256, ...prov.source.textureSha256, ...prov.source.previewsHashedNotEmbedded }).map(([k, v]) => [k, PACK_FILES[k]]))),
  'provenance per-file hashes equal the pins');
if (existsSync(join(WORKSHOP, 'SHA256SUMS.txt'))) {
  const sums = Object.fromEntries(readFileSync(join(WORKSHOP, 'SHA256SUMS.txt'), 'utf8').trim().split('\n').map((l) => { const [h, f] = l.trim().split(/\s+/); return [f, h]; }));
  const man = readFileSync(join(WORKSHOP, 'asset-manifest.json'));
  ok(sha256(man) === MANIFEST_SHA256 && man.length === 10936 && Object.entries(PACK_FILES).every(([f, h]) => sums[f] === h),
    'workshop present: its manifest and SHA256SUMS.txt agree with every pin');
} else {
  console.log('NOTE workshop exports not present on this machine: SHA256SUMS cross-check skipped');
}
const keys = Object.keys(data.models).sort();
ok(JSON.stringify(keys) === JSON.stringify(Object.keys(MODEL_FACTS).sort()), `five models: ${keys.join(', ')}`);
ok(JSON.stringify(data.textureKeys) === JSON.stringify(TEXTURE_KEYS) && TEXTURE_KEYS.every((k) => data.textureMeta[k].width === 1024 && data.textureMeta[k].height === 1024),
  'six 1024 px textures embedded (path / road albedo, normal, ORM); previews not embedded');
ok(TEXTURE_KEYS.every((k) => data.textureMeta[k].sha256 === PACK_FILES['textures/' + k.replace(/-/g, '_') + (k.endsWith('orm') ? '.png' : '.jpg')]),
  'each embedded texture is the pinned standalone file (sha256 in its metadata)');
const runtime = source.slice(0, begin);
const code = runtime.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n'); // comments may mention what is NOT used
ok(!/\bfetch\s*\(/.test(code) && !/GLTFLoader|XMLHttpRequest/.test(code) && !/createObjectURL|objectURL|Blob\(/i.test(code) && !/\bimport\s*\(/.test(code),
  'no fetch, GLTFLoader, XMLHttpRequest, object URL or dynamic import in the paths-road.js code');
ok(/^import \{[^}]+\} from '\.\/vendor\/three\.module\.min\.js';$/m.test(runtime) && (runtime.match(/^import /gm) || []).length === 1,
  'paths-road.js imports only the vendored Three.js (no cycle with geometry.js)');

// 2. Decode: lengths, ranges and exact manifest reproduction.
for (const [key, f] of Object.entries(MODEL_FACTS)) {
  const m = data.models[key];
  const vc = m.vertexCount;
  assert.equal(m.position.length, vc * 3, key + ' positions');
  assert.equal(m.normal.length, vc * 3, key + ' normals');
  assert.equal(m.uv.length, vc * 2, key + ' uvs');
  assert.equal(m.index.length, f.triangles * 3, key + ' indices');
  assert.equal(m.triangles, f.triangles, key + ' triangles');
  assert.ok(Math.max(...m.index) < vc, key + ' index range');
  assert.equal(m.material, f.material, key + ' material');
  const xs = [], ys = [], zs = [];
  for (let i = 0; i < vc; i++) { xs.push(m.position[i * 3]); ys.push(m.position[i * 3 + 1]); zs.push(m.position[i * 3 + 2]); }
  // Manifest size_m is in authored Blender Z-up: [x, glTF z extent, glTF y extent].
  const size = [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), Math.max(...ys) - Math.min(...ys)];
  size.forEach((v, i) => assert.ok(Math.abs(v - f.size[i]) <= 2e-3, `${key} size[${i}] ${v} vs ${f.size[i]}`));
  if (f.corridor) {
    assert.ok(Math.abs(2 * Math.max(...xs) - f.corridor) < 1e-3 && Math.abs(m.corridorWidthM - f.corridor) < 1e-9, key + ' corridor width');
    assert.ok(Math.abs(Math.min(...ys) - -0.025) < 1e-4 && m.skirtEdgeM === -0.025, key + ' skirt edge -25 mm');
    const surfaceMin = Math.min(...ys.filter((y) => y > -0.02));
    assert.ok(Math.abs(surfaceMin - f.surfaceMin) < 2e-4 && m.surfaceAboveFloorMinM === f.surfaceMin, `${key} surface min ${surfaceMin} vs ${f.surfaceMin}`);
    for (const name of ['A_entry', 'B_exit']) {
      const sp = m.snapPoints[name];
      const row = [];
      for (let i = 0; i < vc; i++) if (Math.abs((xs[i] - sp.position[0]) * sp.outward[0] + (zs[i] - sp.position[2]) * sp.outward[2]) < 2e-3) row.push(i);
      assert.equal(row.length, sp.rowVertices, `${key} ${name} end row`);
    }
    if (f.straight) {
      assert.deepEqual(m.snapPoints.A_entry.position, [0, 0, 2]);
      assert.deepEqual(m.snapPoints.B_exit.position, [0, 0, -2]);
      assert.equal(m.lengthM, 4);
    } else {
      assert.equal(m.bendDeg, 30);
    }
  } else {
    assert.ok(Math.abs(Math.max(...ys) - f.peak) < 2e-4 && m.peakM === f.peak, key + ' patch peak');
  }
}
ok(true, 'decoded vertices reproduce every manifest size, corridor width, -25 mm skirt, surface minimum, snap end row and patch peak');
ok(PATHS_ROAD_DIMENSIONS.road.widthM === data.models.forest_road_straight_4m.corridorWidthM &&
  PATHS_ROAD_DIMENSIONS.path.widthM === data.models.walking_path_straight_4m.corridorWidthM &&
  PATHS_ROAD_DIMENSIONS.road.moduleLengthM === data.models.forest_road_straight_4m.lengthM &&
  PATHS_ROAD_DIMENSIONS.path.moduleLengthM === data.models.walking_path_straight_4m.lengthM &&
  PATHS_ROAD_DIMENSIONS.patch.lengthM === data.models.road_gravel_patch_01.footprintM[0] &&
  PATHS_ROAD_DIMENSIONS.patch.widthM === data.models.road_gravel_patch_01.footprintM[1],
  'layout dimensions (5.6 m road, 3.6 m path, 4 m modules, 1.638 x 1.039 m patch) equal the decoded pack facts');
ok(decodePathsRoadPayload() === data, 'decode is cached (one CPU copy per page)');

// 3. Materials in plain Node (no Image decoder): complete, untextured, ready at once.
const plain = createPathsRoadAssets();
const pathMat = plain.materials.path, roadMat = plain.materials.road;
ok(plain.available && plain.state === 'ready' && plain.ready && !plain.textured && pathMat !== roadMat &&
  pathMat.name === 'paths-road-path' && roadMat.name === 'paths-road-road' && pathMat.type === 'MeshStandardMaterial' && roadMat.type === 'MeshStandardMaterial',
  'Node: separate path and road MeshStandardMaterials, ready at once, untextured (like createAssetPrimitives)');
ok([pathMat, roadMat].every((m) => m.metalness === 0 && m.roughness === 1 && m.map === null && m.normalScale.x === 1 && m.normalScale.y === -1),
  'materials: metalness 0, roughness 1, normal scale (1, -1) for derivative tangents with flipY false');
ok(plain.models.road_gravel_patch_01.material === roadMat && plain.models.forest_road_straight_4m.material === roadMat &&
  plain.models.forest_road_bend_30deg.material === roadMat && plain.models.walking_path_straight_4m.material === pathMat && plain.models.walking_path_bend_30deg.material === pathMat,
  'road pieces and the gravel patch share the road material; both path pieces the path material');
ok(Object.values(plain.models).every((m) => m.geometry.getAttribute('position').count === m.data.vertexCount && m.geometry.index.count === m.data.triangles * 3 &&
  m.geometry.getAttribute('normal').normalized === true && !m.geometry.getAttribute('tangent')),
  'one BufferGeometry per model (int8 normals normalised, no tangent attribute)');

// 4. Materials with a mock Image decoder: textures, ORM roughness, normal maps, flipY, colour spaces, readiness, dispose.
class MockImage {
  constructor() { this.onload = null; this.onerror = null; this.width = 1024; this.height = 1024; this._src = ''; }
  get src() { return this._src; }
  set src(v) { this._src = v; queueMicrotask(() => this.onload && this.onload()); }
  decode() { return Promise.resolve(); }
}
globalThis.document = {};
globalThis.Image = MockImage;
const textured = createPathsRoadAssets();
ok(textured.textured && textured.state === 'pending' && !textured.ready, 'with an image decoder the layer starts pending (not drawn until textures attach)');
const settled = await textured.whenReady;
ok(settled === true && textured.state === 'ready' && TEXTURE_KEYS.every((k) => textured.textures[k].image instanceof MockImage),
  'all six textures attach and the layer becomes ready');
const tex = textured.textures;
ok(textured.materials.path.map === tex['ccf-path-albedo'] && textured.materials.path.normalMap === tex['ccf-path-normal'] && textured.materials.path.roughnessMap === tex['ccf-path-orm'] &&
  textured.materials.road.map === tex['ccf-road-albedo'] && textured.materials.road.normalMap === tex['ccf-road-normal'] && textured.materials.road.roughnessMap === tex['ccf-road-orm'],
  'path material samples the ccf_path_* set, road material the ccf_road_* set (ORM as roughness map, G = roughness)');
ok(TEXTURE_KEYS.every((k) => tex[k].flipY === false) &&
  ['ccf-path-albedo', 'ccf-road-albedo'].every((k) => tex[k].colorSpace === SRGBColorSpace) &&
  ['ccf-path-normal', 'ccf-path-orm', 'ccf-road-normal', 'ccf-road-orm'].every((k) => tex[k].colorSpace === NoColorSpace),
  'flipY false on every texture; albedo sRGB, normal and ORM linear');
const counts = new Map();
const track = (obj) => { counts.set(obj, 0); obj.addEventListener('dispose', () => counts.set(obj, counts.get(obj) + 1)); };
Object.values(textured.models).forEach((m) => track(m.geometry));
Object.values(textured.materials).forEach(track);
Object.values(textured.textures).forEach(track);
textured.dispose();
textured.dispose();
ok(counts.size === 13 && [...counts.values()].every((c) => c === 1) && textured.disposed && !textured.ready,
  'dispose() twice releases 5 geometries, 2 materials and 6 textures exactly once each');
delete globalThis.document;
delete globalThis.Image;

// 5. createSharedPrimitives owns one paths-road asset set per mount and releases it exactly once.
const primitives = createSharedPrimitives();
const pr = primitives.pathsRoad;
counts.clear();
Object.values(pr.models).forEach((m) => track(m.geometry));
Object.values(pr.materials).forEach(track);
ok(pr.available && pr.ready && pr.diagnostics().displayOnly === true && pr.diagnostics().materials.join(',') === 'paths-road-path,paths-road-road',
  'createSharedPrimitives exposes primitives.pathsRoad (ready, display-only diagnostics)');
primitives.dispose();
primitives.dispose();
ok([...counts.values()].every((c) => c === 1) && counts.size === 7 && pr.disposed, 'createSharedPrimitives().dispose() (twice) releases the paths-road geometries and materials exactly once');
plain.dispose();

console.log(`PATHS-ROAD-ASSETS PASS: ${passed} assertions`);
