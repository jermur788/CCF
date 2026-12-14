#!/usr/bin/env node
// U29 — European beech Pass 4 R6: the owner-locked woodland (interior) and exposed open-grown forms in the Angled 2.5D stand view,
// one full-quality tier each, drawn at every zoom level (task view25d-beech-pass4-r6-20261213; replaces the beech Pass 3 single
// model suite). Fast deterministic Node checks (mock Image, fake WebGL renderer; no browser, no GPU):
//   A. payload: the two R6 GLBs decode with their workshop pins, byte sizes and per-node triangles; each form carries the reference
//      pack-trees.py measured on its geometry (also recorded with the workshop's own measurements); the three art variants alias
//      the woodland form and beech:open is the open-grown form; tier 0 only (no beech LOD1 / LOD2 key, pin or dropped entry); one
//      bark + one leaf material; the four Lambert maps embedded ONCE for both forms (the six images are byte-identical in both GLBs;
//      the two metallic-roughness maps verified, not embedded); the owner lock is recorded; every Sitka spruce Pass 5 / oak Pass 3
//      model decodes exactly as pinned; the beech form uses the oak exposed-boundary rule (no separate beech rule);
//   B. rack exposure: beeches whose engine crown reaches a TRUE exposed boundary of their rack draw the open-grown form, the others
//      (interior, beside a boundary shared with an adjoining rack, at internal boundaries of five adjoining racks) the woodland
//      form; engine heightM / dbhCm / crownBaseM / radiusM drive the separate Trunk and Crown matrices against the form's own
//      reference; display yaw kept; one bucket group per form sharing the same two materials; build / layer diagnostics;
//   C. no LOD switching: large beeches panned partly / fully past the viewport edge keep their model, instances never rewritten;
//   D. cold-mount deadwood guard: beech stumps / snags / logs gate only on their own V2 bark / cut-end textures while the R6 crown
//      textures are pending (never procedural, never a TREES texture); the leaf normal map attaches once TREES decodes;
//   E. picking and diagnostics report the drawn beech tier (form, tier 0, source GLB); the crown transparency aid reaches the
//      shared beech leaves; the countryside hedgerow beeches draw the woodland form inside their clearance envelope (the open-grown
//      crown exceeds it even more);
//   E2. mounted adapter: diagnostics.beech follows the cold mount (hidden -> pass4) and assetTierOf reports each drawn form;
//   F. a TREES texture failure falls back cleanly to the V2 living beech; diagnostics say 'v2-fallback'.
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
const BEECH = 'beech';
const ART = ['mature', 'dominant', 'suppressed'];
const FORMS = ['interior', 'open'];

// Workshop CCF-Asset-Workshop/European-Beech-Pass4-20261212 exports/ (read only): the two R6 GLBs, their manifest pins
// (export / exportOpen) and Trunk / Crown triangles.
const PINS = {
  interior: { file: 'exports/european-beech-pass4.glb', sha256: '68b78df5f10d7f65fb1763be7cc645da0f4f8f60dcb51ab013e90cc5ab3813e1', bytes: 11193084, tris: [2560, 25978] },
  open: { file: 'exports/european-beech-pass4-open.glb', sha256: 'e5fdb708251050f822aa04a629a35fcf9dd5748b286b9315901796d9e2c5b064', bytes: 12156920, tris: [1512, 46156] },
};
const VARIANT_OF = { interior: 'mature', open: 'open' };
// The reference pack-trees.py measures on each GLB (heightM = highest Crown vertex; crownBaseM / crownRadiusM = p02 height / p95
// stem distance of the leaf-triangle centres; dbhM = Trunk section at 1.3 m), metres rounded to 1 mm.
const REF = {
  interior: { heightM: 12.099, dbhM: 0.201, crownBaseM: 4.785, crownRadiusM: 2.959 },
  open: { heightM: 11.676, dbhM: 0.282, crownBaseM: 4.683, crownRadiusM: 4.937 },
};
// The workshop manifest's own measurements of the same quantities (export.measured): height, p02 crown base, p95 foliage radius, design DBH.
const WORKSHOP_MEASURED = {
  interior: { height_m: 12.099, crown_base_p02_m: 4.785, foliage_radius_p95_m: 2.959, dbh_design_m: 0.2 },
  open: { height_m: 11.676, crown_base_p02_m: 4.683, foliage_radius_p95_m: 4.937, dbh_design_m: 0.28 },
};
// The four embedded Lambert maps: texture key -> [embedded GLB image, bytes, SHA-256, role]. Both GLBs embed these exact bytes.
const TEXTURES = {
  'beech-bark': ['glb-image:beech_bark_basecolor_2k', 812958, 'fd6b8f11728c1495d5f0c9b43896bf2f25881902b6646d18b9ec5e4753be55bf', 'color'],
  'beech-bark-normal': ['glb-image:beech_bark_normal_2k', 1110539, '39524cd1ffbe02dce67ed81230aa5713beaef40c07dbf3886e4013ab895e1a97', 'normal'],
  'beech-foliage': ['glb-image:beech_leaf_basecolor_2k', 3901566, '4b80ef43f3800146cf80173200370a3e6cc5b56e2fa859fbbbd4102b712771be', 'cutout'],
  'beech-foliage-normal': ['glb-image:beech_leaf_normal_2k', 2470423, '6a394afc423deb8aa27d970c6e9b67916e0ac3749785c76dfe0c85d68a61f684', 'normal'],
};
const NOT_EMBEDDED = ['beech_bark_mr_2k', 'beech_leaf_mr_2k'];
// Decoded beech R6 TREES models (first packed by view25d-beech-pass4-r6-20261213).
const BEECH_DIGESTS = {
  'beech:dominant:0': 'bcdef00e310796fe51ecd301e7a5dff9f1103de3a998ffd6e7e9f8daa449e882',
  'beech:mature:0': '135c54824d7b1666e8290e929c795d8ed30f57f54ca9bc68f1650c42422f86d1',
  'beech:open:0': '5d92af78546394849242c10556218e633b68d13b8c9ed95928363f780e1c51d8',
  'beech:suppressed:0': '46fb6fb2869b16cfdcb80024ed60ea9506a6e07bb67cf4852f10f4672d88835e',
};
// Decoded Sitka Pass 5 and oak Pass 3 LOD0 TREES models (same digests as U27 / U28 on the base commit): the beech swap must leave
// them unchanged.
const UNCHANGED_BASE = {
  'sessile-oak:dominant:0': '434abf3599bd756dd5cf94de631fd13deb4b6dcc80e974321c1882451ad23009',
  'sessile-oak:mature:0': 'd1089e7f2d9714918a7029ab001cb36b90664ba334e197d5822b277cfd54b9a6',
  'sessile-oak:open:0': '2743b0ff2764bb6bace8cb00d26c2bf87855c52a88f1c03c8db860a4f56f6455',
  'sessile-oak:suppressed:0': '6b18ef2e0b9fe9286e964a8482d01c175f2b286bbfc62aa541ab6367178542dd',
  'sitka-spruce:dominant:0': '301df0a56034da9d08c47b3caf4dcc532c89288631e22a9849ae6e0b12e33bb1',
  'sitka-spruce:mature:0': '26729437d8e161ca6a5e2e07ebc21401f5026226a0c5890d0549a0aada17de2b',
  'sitka-spruce:suppressed:0': 'd60891db8aa112c71da635e6366b9138bc85e5d1e0c570bc84814a90ad44e13c',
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
const sorted = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).sort()));

// Mock Image (groups by data: URI length, as in U27 / U28).
const uriLen = (t) => ('data:' + t.mime + ';base64,').length + 4 * Math.ceil(t.bytes / 3);
const TREES_LENS = new Set(treesProv.embeddedTextures.filter((t) => t.embedded).map(uriLen));
const PINE_LENS = new Set(prov('pine-provenance.json').embeddedTextures.map(uriLen));
const PACK_LENS = new Set(['deadwood-provenance.json', 'regen-provenance.json'].flatMap((f) => prov(f).embeddedTextures.map((t) => t.base64Bytes)));
const PATHS_LENS = new Set(prov('paths-road-provenance.json').embeddedTextures.map(uriLen));
assert.equal(TREES_LENS.size, 10, 'the 10 embedded TREES textures have distinct data: URI lengths');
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
const manifest = G.treeManifest();

// ---- A. Payload: two R6 forms, pins, measured references, tier 0, shared textures, owner lock; Sitka / oak untouched ------------
const trees = G.decodeTreesPayload();
const beechKeys = Object.keys(trees.models).filter((k) => k.startsWith(BEECH + ':')).sort();
const modelOf = (form) => trees.models[`${BEECH}:${VARIANT_OF[form]}:0`];
const statOf = (form) => treesProv.embeddedModels.find((s) => s.key === `${BEECH}:${VARIANT_OF[form]}:0`);
const b4 = treesProv.europeanBeechPass4;
ok(JSON.stringify(beechKeys) === JSON.stringify([...ART, 'open'].map((v) => `${BEECH}:${v}:0`).sort()) &&
  FORMS.every((form) => {
    const m = modelOf(form), s = statOf(form), p = PINS[form];
    return m.source === p.file && m.sourceSha256 === p.sha256 && s.bytes === p.bytes && s.sha256 === p.sha256 &&
      s.triangles.Trunk === p.tris[0] && s.triangles.Crown === p.tris[1] && m.triangles === p.tris[0] + p.tris[1] &&
      m.lod === 0 && m.growthForm === form && m.impostor === false &&
      b4.forms[form].file.sha256 === p.sha256 && b4.forms[form].file.bytes === p.bytes && b4.forms[form].variant === VARIANT_OF[form];
  }),
  `the two beech R6 GLBs decode with their workshop pins, bytes and Trunk + Crown triangles (woodland ${modelOf('interior').triangles}, open-grown ${modelOf('open').triangles}); keys ${beechKeys.join(', ')}`);
const glbPins = Object.keys(treesProv.source.glbSha256);
ok(ART.every((v) => trees.models[`${BEECH}:${v}:0`].source === PINS.interior.file && trees.models[`${BEECH}:${v}:0`].growthForm === 'interior') &&
  FORMS.every((form) => sorted(modelOf(form).reference) === sorted(REF[form]) && sorted(b4.forms[form].reference) === sorted(REF[form]) &&
    sorted(statOf(form).measuredEnvelopeM.measuredReference) === sorted(REF[form]) && sorted(manifest.referenceFor(BEECH, VARIANT_OF[form])) === sorted(REF[form]) &&
    sorted(b4.forms[form].workshopMeasured) === sorted({ ...b4.forms[form].workshopMeasured, ...WORKSHOP_MEASURED[form] })) &&
  FORMS.every((form) => Math.abs(REF[form].heightM - WORKSHOP_MEASURED[form].height_m) <= 5e-4 && Math.abs(REF[form].crownBaseM - WORKSHOP_MEASURED[form].crown_base_p02_m) <= 5e-4 &&
    Math.abs(REF[form].crownRadiusM - WORKSHOP_MEASURED[form].foliage_radius_p95_m) <= 5e-4 && Math.abs(REF[form].dbhM - WORKSHOP_MEASURED[form].dbh_design_m) <= 5e-3) &&
  /measure_beech_form/.test(b4.referenceMethod),
  'each form carries the reference the packer MEASURED on its geometry (woodland 12.099 / 0.201 / 4.785 / 2.959, open-grown 11.676 / 0.282 / 4.683 / 4.937 m as heightM / dbhM / crownBaseM / crownRadiusM), equal to the workshop measurements (0.5 mm; DBH 5 mm of the design value); the tree manifest serves the same numbers');
ok(!Object.keys(trees.models).some((k) => /^beech:edge:/.test(k) || (k.startsWith('beech:') && !k.endsWith(':0'))) &&
  glbPins.filter((f) => f.includes('beech')).length === 2 && FORMS.every((form) => glbPins.includes(PINS[form].file)) && !glbPins.some((f) => /master|beech.*lod\d/.test(f)) &&
  !treesProv.closeUpOnly.droppedModels.some((k) => k.startsWith('beech:')) && JSON.stringify(treesProv.lodSlots.beech) === '{"0":"lod0"}' &&
  manifest.entryFor(BEECH).lod === 0 && JSON.stringify(manifest.treeLods) === '[0]',
  'one full-quality tier (tier 0) for both forms: no beech edge key, no beech LOD1 / LOD2 key, pin or dropped entry; exactly the two R6 GLBs are pinned');
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const codeText = geometryText.slice(0, geometryText.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD'));
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
const treesBlock = geometryText.slice(geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD'), geometryText.indexOf('// ==== END GENERATED TREES PAYLOAD'));
const byKey = (m, node, tex) => m.primitives.filter((p) => p.node === node && p.texture === tex);
ok(FORMS.every((form) => {
  const m = modelOf(form);
  return m.primitives.length === 3 && byKey(m, 'Trunk', 'beech-bark').length === 1 && byKey(m, 'Crown', 'beech-bark').length === 1 && byKey(m, 'Crown', 'beech-foliage').length === 1 &&
    m.primitives.every((p) => !p.impostor && p.material === p.texture) && byKey(m, 'Crown', 'beech-foliage')[0].alpha === 'MASK' && byKey(m, 'Crown', 'beech-foliage')[0].doubleSided === true;
}) &&
  meta.materials['beech-bark'].alpha === 'OPAQUE' && meta.materials['beech-bark'].normalScale === 1 && meta.materials['beech-bark'].doubleSided === false &&
  meta.materials['beech-foliage'].alpha === 'MASK' && meta.materials['beech-foliage'].alphaCutoff === 0.45 && meta.materials['beech-foliage'].normalScale === 1 &&
  meta.materials['beech-foliage'].doubleSided === true && Object.keys(meta.materials).filter((k) => k.startsWith('beech-')).length === 2 &&
  meta.beech.pass === 4 && meta.beech.revision === 'R6' && ART.every((v) => meta.beech.formOfVariant[v] === 'interior') && meta.beech.formOfVariant.open === 'open' &&
  JSON.stringify(Object.keys(meta.beech.forms).sort()) === '["interior","open"]' && meta.beech.forms.open.variant === 'open' && meta.beech.forms.interior.variant === 'mature' &&
  !('singleModel' in meta.beech) && !('retiredForms' in meta.beech) && !('edgeOpenSide' in meta.beech) && !('impostorLod' in meta.beech),
  'both forms = trunk bark + crown branches + leaf cards on the SAME two runtime materials (beech-bark OPAQUE normal 1.0; beech-foliage MASK 0.45, double-sided, leaf normal 1.0); meta.beech says pass 4 R6 with the woodland / open-grown variant map');
const reach = (m, sign) => Math.max(...m.primitives.filter((p) => p.node === 'Crown').map((p) => {
  let best = 0;
  for (let i = 0; i < p.position.length; i += 3) best = Math.max(best, sign * p.position[i]);
  return best;
}));
const trunkMinY = (m) => Math.min(...m.primitives.filter((p) => p.node === 'Trunk').map((p) => { let lo = Infinity; for (let i = 1; i < p.position.length; i += 3) lo = Math.min(lo, p.position[i]); return lo; }));
ok(FORMS.every((form) => {
  const m = modelOf(form);
  const [px, nx] = [reach(m, 1), reach(m, -1)];
  return Math.abs(px - nx) < 0.1 * Math.max(px, nx) && trunkMinY(m) < 0 && trunkMinY(m) > -0.03 && statOf(form).measuredEnvelopeM.trunkYMin < 0;
}) && statOf('open').measuredEnvelopeM.crownGeometryMaxRadius > statOf('interior').measuredEnvelopeM.crownGeometryMaxRadius,
  `neither form has a preferred side (crown reach +X / -X woodland ${reach(modelOf('interior'), 1).toFixed(2)} / ${reach(modelOf('interior'), -1).toFixed(2)} m, open-grown ${reach(modelOf('open'), 1).toFixed(2)} / ${reach(modelOf('open'), -1).toFixed(2)} m) and each stem foot is buried about 2 cm (no floating trunk)`);
const beechTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(BEECH + '-'));
ok(beechTex.length === 4 && beechTex.every((t) => t.embedded && t.file === TEXTURES[t.key][0] && t.bytes === TEXTURES[t.key][1] && t.sha256 === TEXTURES[t.key][2] &&
  t.role === TEXTURES[t.key][3] && t.sha256 === treesProv.source.textureSha256[t.file] && t.size === '2048x2048' && trees.textureMeta[t.key].uriBytes > 0 &&
  t.byteIdenticalToGlbImageIn === 2) &&
  new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === treesProv.embeddedTextures.length &&
  trees.textureMeta['beech-foliage-normal'].colorSpace === 'linear' && trees.textureMeta['beech-bark-normal'].colorSpace === 'linear' &&
  trees.textureMeta['beech-foliage'].colorSpace === 'srgb' && trees.textureMeta['beech-bark'].colorSpace === 'srgb' &&
  Object.keys(TEXTURES).every((k) => treesBlock.split(JSON.stringify(k) + ': { meta:').length - 1 === 1),
  'the four beech 2048 Lambert maps (bark, bark normal, leaf, leaf normal) are embedded ONCE each for both forms, byte-identical to the images inside BOTH GLBs (zero per-form / per-tree duplication)');
const images = b4.glbImages;
ok(Object.keys(images).length === 6 && Object.values(images).every((im) => JSON.stringify(im.inFiles) === JSON.stringify([PINS.interior.file, PINS.open.file]) &&
  treesProv.source.textureSha256['glb-image:' + Object.keys(images).find((k) => images[k] === im)] === im.sha256) &&
  JSON.stringify(b4.notEmbeddedImages) === JSON.stringify(NOT_EMBEDDED) && NOT_EMBEDDED.every((n) => !treesBlock.includes(images[n].sha256) && !beechTex.some((t) => t.sha256 === images[n].sha256)) &&
  !Object.keys(trees.textureMeta).some((k) => /beech.*(mr|rough|metal)/.test(k)),
  'the two GLBs embed the same six images byte for byte; the two metallic-roughness maps are verified against their pins but not embedded (Lambert materials ignore them)');
ok(b4.status === 'owner approved, locked (Pass 4 R6, 2026-12-13)' && b4.approval.locked === true && b4.approval.revision === 'R6' && b4.revision === 'R6' &&
  treesProv.source.beechWorkshop.startsWith('CCF-Asset-Workshop/European-Beech-Pass4-20261212 ') && !('europeanBeechPass3' in treesProv) &&
  meta.source.beechWorkshop === 'European-Beech-Pass4-20261212' && !/\/(home|media|mnt|Users)\//.test(JSON.stringify(treesProv)) && !/\/(home|media|mnt|Users)\//.test(treesBlock.slice(0, 200000)),
  'trees-provenance.json records the workshop owner lock (Pass 4 R6, approval.locked), a relative workshop name and no host path');
ok(Object.entries(UNCHANGED_BASE).every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.entries(BEECH_DIGESTS).every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.keys(trees.models).filter((k) => !k.startsWith('beech:')).length === 7,
  'all 7 Sitka spruce Pass 5 and oak Pass 3 LOD0 TREES models decode exactly as pinned, and the 4 beech R6 keys decode to their pinned digests (every array and field)');
const geometryCode = codeText;
ok(G.beechGrowthFormAt === undefined && G.BEECH_OPEN_VARIANT === undefined && !/beechGrowthFormAt|BEECH_EDGE_|BEECH_OPEN_|BEECH_EXPOSURE|beech:edge|beech_interior/.test(geometryCode) &&
  geometryCode.includes('const exposedFormSpecies = sid === OAK_SPECIES_ID || sid === BEECH_SPECIES_ID;') &&
  (geometryCode.match(/variantForForm\(BEECH_SPECIES_ID, 'open'\)/g) || []).length === 2 && !geometryCode.includes('surround.js'),
  'beech uses the oak exposed-boundary rule (one rule, oakGrowthFormAt + rackExposedEdges; no separate beech rule or constant), its open variant comes from the tree manifest, and the code never names the countryside surround module file');

// ---- B. Rack exposure: open-grown at true exposed outer boundaries, woodland everywhere else ---------------------------------
const SIDE = 60;
const polygon = [{ xm: 0, zm: 0 }, { xm: SIDE, zm: 0 }, { xm: SIDE, zm: SIDE }, { xm: 0, zm: SIDE }];
const beechItem = (treeId, x, z, extra = {}) => ({ treeId, u: x, v: SIDE - z, xM: x, zM: z, elevationM: 0, dbhCm: 30, heightM: 18, crownBaseM: 6, radiusM: 4,
  status: 'Living', isCrop: false, speciesId: BEECH, standsAsSnag: false, decayStageIndex: -1, ...extra });
// Edge beeches (nearest boundary 1.5-4 m, crown radius 4 m: band 4 m) and interior beeches (>= 12 m from every boundary).
const edgeSpots = [[2, 30], [58, 30], [30, 2], [30, 58], [4, 15], [56, 45], [3, 3], [57, 57]];
const innerSpots = [[20, 20], [30, 30], [40, 40], [20, 40], [40, 20], [30, 15], [15, 30], [45, 30]];
const standItems = [
  ...edgeSpots.map(([x, z], k) => beechItem(`BCH-E-${k}`, x, z)),
  ...innerSpots.map(([x, z], k) => beechItem(`BCH-I-${k}`, x, z, { radiusM: 3 + (k % 3), heightM: 14 + k, crownBaseM: 4 + (k % 4), dbhCm: 20 + 3 * k })),
  // the rule boundary: crown radius 2 m -> band = max(3 m, 2 m) = 3 m
  beechItem('BCH-B-IN', 3.0, 30, { radiusM: 2 }), beechItem('BCH-B-OUT', 3.05, 40, { radiusM: 2 }),
];
const standArea = { areaId: 'MA-BCH', extent: { minXM: 0, minZM: 0, sideM: SIDE }, polygon, groundElevations: [], planted: [], deadwoodLogs: [], items: standItems };
const standFrame = { areaId: 'MA-BCH', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [standArea] };
const prims = G.createSharedPrimitives();
const built = G.buildStandScene(standFrame, prims);
const layer = built.assetLayer;
const recOf = (id) => layer.records.find((r) => r.treeId === id);
ok(edgeSpots.every((_, k) => recOf(`BCH-E-${k}`).variant === 'open' && recOf(`BCH-E-${k}`).growthForm === 'open') &&
  innerSpots.every((_, k) => ART.includes(recOf(`BCH-I-${k}`).variant) && recOf(`BCH-I-${k}`).growthForm === 'interior') &&
  recOf('BCH-B-IN').growthForm === 'open' && recOf('BCH-B-OUT').growthForm === 'interior' && G.OAK_OPEN_EDGE_MIN_M === 3,
  'beeches whose crown reaches a true exposed boundary of their rack (distance <= max(3 m, crown radius)) draw the open-grown form, the others the woodland form; exactly at the 3 m band open, 5 cm beyond woodland');
let maxErr = 0;
for (const item of standItems) {
  const rec = recOf(item.treeId);
  const dims = { heightM: item.heightM, dbhM: item.dbhCm / 100, crownRadiusM: item.radiusM, crownBaseM: item.crownBaseM, groundY: item.elevationM };
  maxErr = Math.max(maxErr, assertTreeTransform(rec.trunkMatrix, rec.crownMatrix, REF[rec.growthForm], item, dims));
}
const displayYaw = (id) => ((G.visualHash(id) >>> 8) % 3600) * ((Math.PI * 2) / 3600);
ok(maxErr < 1e-5 && standItems.every((it) => Math.abs(recOf(it.treeId).dims.yaw - displayYaw(it.treeId)) < 1e-12 && recOf(it.treeId).edgeFacing === null),
  `engine heightM / dbhCm / crownBaseM / radiusM alone drive the separate Trunk and Crown transforms of both forms through their own measured reference (max transform error ${maxErr.toExponential(2)}); both forms keep the display yaw`);
const st = layer.stats();
const lod0Batches = (form) => layer.meshes.filter((m) => m.userData.speciesId === BEECH && m.userData.lod === 0 && m.visible && m.userData.growthForm === form);
const N = standItems.length;
ok(built.beech.draws === 'pass4' && built.beech.trees === N && built.beech.forms.open === 9 && built.beech.forms.interior === 9 && built.beech.withoutPolygon === 0 &&
  built.beech.openSample.length > 0 && built.beech.openSample.every((s) => s.edgeDistanceM <= s.bandM + 1e-9) &&
  FORMS.every((form) => built.beech.models[form].source === PINS[form].file && built.beech.models[form].sourceSha256 === PINS[form].sha256 &&
    built.beech.models[form].lod === 0 && built.beech.models[form].triangles === modelOf(form).triangles) &&
  built.beech.openRule.variant === 'open' && built.beech.openRule.openEdgeMinM === 3 && built.oak.forms.open === 0 && built.oak.forms.interior === 0 &&
  built.sitka.forms.edge === 0 && st.beech.trees === N && st.beech.byForm.open === 9 && st.beech.byForm.interior === 9 &&
  st.tiers.filter((t) => t.speciesId === BEECH).length === 2 && lod0Batches('interior').length === 3 && lod0Batches('open').length === 3 &&
  layer.meshes.every((m) => m.userData.lod === 0),
  `diagnostics: build beech forms ${JSON.stringify(built.beech.forms)} (draws=pass4, oak / Sitka counters untouched), layer byForm ${JSON.stringify(st.beech.byForm)}; the three art variants share ONE woodland bucket group (3 tier-0 batches: trunk bark, branches, leaves), the open-grown form one more (3)`);
const matsOf = (form) => lod0Batches(form).map((m) => m.material);
ok(matsOf('interior').length === 3 && new Set([...matsOf('interior'), ...matsOf('open')]).size === 2 &&
  lod0Batches('interior').find((m) => m.userData.node === 'Trunk').material === lod0Batches('open').find((m) => m.userData.node === 'Crown' && m.userData.primitiveRole === 'bark').material &&
  lod0Batches('interior').find((m) => m.userData.primitiveRole === 'foliage').material === lod0Batches('open').find((m) => m.userData.primitiveRole === 'foliage').material,
  'both forms and every instance share the same two beech materials (one bark for trunks and crown branches, one leaf): six batches, two materials, the same texture objects');

// ---- B2. Adjoining racks: shared boundaries and internal rack boundaries keep the woodland form ------------------------------
{
  const rect = (x0, x1, z1, z0 = 0) => [{ xm: x0, zm: z0 }, { xm: x1, zm: z0 }, { xm: x1, zm: z1 }, { xm: x0, zm: z1 }];
  const polys = { W: rect(0, 20, 80), M: rect(20, 40, 100), E: rect(40, 60, 80) };
  const spots = {
    W: [['ADJ-W-OUT', 1, 40, 'open']],
    M: [['ADJ-M-SEAM-E', 39, 40, 'interior'], ['ADJ-M-SEAM-W', 21, 40, 'interior'], ['ADJ-M-CENTRE', 30, 40, 'interior'],
      ['ADJ-M-SOUTH', 30, 1, 'open'], ['ADJ-M-NORTH-SIDE', 39, 90, 'open'], ['ADJ-M-NEAR-END', 39, 70, 'interior']],
    E: [['ADJ-E-OUT', 59, 40, 'open'], ['ADJ-E-SEAM', 41, 40, 'interior']],
  };
  const adjAreas = Object.entries(polys).map(([k, poly]) => ({ areaId: 'MA-ADJ-' + k, extent: { minXM: 0, minZM: 0, sideM: 100 }, polygon: poly,
    groundElevations: [], planted: [], deadwoodLogs: [],
    items: spots[k].map(([id, x, z]) => beechItem(id, x, z, { radiusM: 4.5, heightM: 20, dbhCm: 35, crownBaseM: 7, v: 100 - z })) }));
  const adjBuilt = G.buildStandScene({ areaId: 'MA-ADJ-M', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: adjAreas }, prims);
  const all = Object.values(spots).flat();
  const got = Object.fromEntries(all.map(([id]) => [id, adjBuilt.assetLayer.records.find((r) => r.treeId === id).growthForm]));
  ok(all.every(([id, , , want]) => got[id] === want) && adjBuilt.beech.forms.open === 4 && adjBuilt.beech.forms.interior === 5 && adjBuilt.beech.withoutPolygon === 0 &&
    all.every(([id, , , want]) => adjBuilt.assetLayer.tierOf(id).source === PINS[want].file),
    `adjoining racks: beeches 1 m from a boundary shared with another shown rack keep the woodland form; outer-perimeter beeches and the middle rack's exposed side beyond its neighbours draw open-grown (${JSON.stringify(got)})`);
  adjBuilt.dispose();
}
{
  // Five parallel adjoining racks (the extraction racks run along their shared boundaries): every internal rack boundary keeps the
  // woodland form on BOTH sides; only the stand's outer perimeter is exposed.
  const RW = 16;
  const racks = [0, 1, 2, 3, 4].map((i) => ({ i, poly: [{ xm: i * RW, zm: 0 }, { xm: (i + 1) * RW, zm: 0 }, { xm: (i + 1) * RW, zm: 90 }, { xm: i * RW, zm: 90 }] }));
  const items = (i) => {
    const x0 = i * RW, x1 = (i + 1) * RW;
    const out = [[`R${i}-W`, x0 + 1, 45], [`R${i}-E`, x1 - 1, 45], [`R${i}-MID`, x0 + RW / 2, 45], [`R${i}-S`, x0 + RW / 2, 1.5], [`R${i}-N`, x0 + RW / 2, 88.5]];
    return out.map(([id, x, z]) => beechItem(id, x, z, { radiusM: 4, heightM: 18, crownBaseM: 6, v: 90 - z }));
  };
  const areas = racks.map(({ i, poly }) => ({ areaId: 'MA-R' + i, extent: { minXM: 0, minZM: 0, sideM: 90 }, polygon: poly, groundElevations: [], planted: [], deadwoodLogs: [], items: items(i) }));
  const b = G.buildStandScene({ areaId: 'MA-R2', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: areas }, prims);
  const form = (id) => b.assetLayer.records.find((r) => r.treeId === id).growthForm;
  const internal = [];
  const exposed = [];
  for (let i = 0; i < 5; i++) {
    if (i > 0) internal.push(`R${i}-W`); else exposed.push(`R${i}-W`);
    if (i < 4) internal.push(`R${i}-E`); else exposed.push(`R${i}-E`);
    exposed.push(`R${i}-S`, `R${i}-N`);
  }
  const mids = [0, 1, 2, 3, 4].map((i) => `R${i}-MID`);
  ok(internal.length === 8 && internal.every((id) => form(id) === 'interior') && mids.every((id) => form(id) === 'interior') &&
    exposed.length === 12 && exposed.every((id) => form(id) === 'open') && b.beech.forms.interior === 13 && b.beech.forms.open === 12,
    'five adjoining racks: all 8 beeches 1 m from an internal rack boundary and all 5 rack centres keep the woodland form; the 12 beeches on the true outer perimeter (outer sides, south and north ends) draw open-grown');
  b.dispose();
}

// ---- C. No LOD switching for large beeches panned past the viewport edge --------------------------------------------------------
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
  const panArea = { areaId: 'MA-BPAN', extent: { minXM: 60, minZM: 60, sideM: 200 },
    polygon: [{ xm: 60, zm: 60 }, { xm: 260, zm: 60 }, { xm: 260, zm: 260 }, { xm: 60, zm: 260 }], groundElevations: [], planted: [], deadwoodLogs: [],
    items: [...rows.map((z, k) => beechItem(`BCH-PAN-${k}`, 62, z, { radiusM: R, heightM: 19.8, crownBaseM: 5.1, dbhCm: 43 })),
      beechItem('BCH-PAN-IN', 160, 160, { radiusM: R, heightM: 19.8, crownBaseM: 7.1, dbhCm: 43 })] };
  const panBuilt = G.buildStandScene({ areaId: 'MA-BPAN', mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [panArea] }, prims);
  const al = panBuilt.assetLayer;
  const before = al.meshes.map((m) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(','));
  const updates = al.stats().updates;
  const rec0 = al.records[0];
  for (const view of [viewOf(rec0.cx - (R + 1) - 0.1 - half, rows[0], half), viewOf(rec0.cx, rows[0], half), viewOf(rec0.cx - 300, rows[0], half), viewOf(rec0.cx, rows[0], 400)]) {
    panBuilt.updateLod(view);
    assert.ok(rows.every((_, k) => { const t = al.tierOf(`BCH-PAN-${k}`); return t.lod === 0 && t.growthForm === 'open' && t.source === PINS.open.file && t.sourceSha256 === PINS.open.sha256; }));
    const tIn = al.tierOf('BCH-PAN-IN');
    assert.ok(tIn.lod === 0 && tIn.growthForm === 'interior' && tIn.source === PINS.interior.file);
  }
  ok(!('updateLod' in al) && al.stats().updates === updates && al.meshes.every((m, i) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join(',') === before[i]),
    'large open-grown and woodland beeches partly past the edge, in view, far off screen and zoomed far out all keep their tier-0 model: no LOD switch, no pop, instances never rewritten');
  panBuilt.dispose();
}

// ---- E. Picking and diagnostics report the drawn beech tier; crown transparency; hedgerow beeches ----------------------------
for (const [id, form] of [['BCH-E-0', 'open'], ['BCH-I-1', 'interior']]) {
  const it = standItems.find((t) => t.treeId === id);
  const ray = new Raycaster(new Vector3(it.xM, 60, -it.zM), new Vector3(0, -1, 0));
  const hits = ray.intersectObjects(built.pickableTreeMeshes, false).filter((h) => h.object.userData.lookup && h.object.userData.lookup[h.instanceId]);
  const pick = hits.length ? hits[0].object.userData.lookup[hits[0].instanceId] : null;
  const tier = pick ? layer.tierOf(pick.treeId) : null;
  ok(pick && pick.treeId === id && pick.areaId === 'MA-BCH' && tier.speciesId === BEECH && tier.growthForm === form && tier.lod === 0 && tier.impostor === false &&
    tier.source === PINS[form].file && tier.sourceSha256 === PINS[form].sha256 && (form === 'open' ? tier.variant === 'open' : ART.includes(tier.variant)),
    `picking ${form === 'open' ? 'a rack-edge' : 'an interior'} beech (pick proxy, exact ray) selects it and reports its drawn ${form} tier: ${JSON.stringify(tier)}`);
}
const beechMats = new Set();
for (const v of [...ART, 'open']) for (const p of prims.assets.modelFor(BEECH, v).primitives) beechMats.add(p.material);
const d = prims.assets.diagnostics();
ok(beechMats.size === 2 && [...beechMats].map((m) => m.name).sort().join(',') === 'asset-beech-foliage,asset-beech-realistic-bark' &&
  prims.assets.modelFor(BEECH, 'edge') === null && prims.assets.modelFor(BEECH, 'open').source === PINS.open.file &&
  d.trees.beech.draws === 'pass4' && d.trees.beech.pass === 4 && d.trees.beech.revision === 'R6' && d.trees.beech.openVariant === 'open' && d.trees.beech.openEdgeMinM === 3 &&
  JSON.stringify(Object.keys(d.trees.beech.forms).sort()) === '["interior","open"]' &&
  FORMS.every((form) => {
    const f = d.trees.beech.forms[form];
    return f.variant === VARIANT_OF[form] && sorted(f.reference) === sorted(REF[form]) && f.model.source === PINS[form].file && f.model.sourceSha256 === PINS[form].sha256 &&
      f.model.lod === 0 && f.model.triangles === modelOf(form).triangles &&
      JSON.stringify(f.model.materials) === JSON.stringify(modelOf(form).primitives.map((p) => (p.texture === 'beech-foliage' ? 'asset-beech-foliage' : 'asset-beech-realistic-bark')));
  }) &&
  !('singleModel' in d.trees.beech) && !('retiredForms' in d.trees.beech) && !('model' in d.trees.beech) &&
  d.trees.beech.textures.length === 4 && d.livingDrawSource[BEECH] === 'trees' && d.trees.oak.draws === 'pass3' && d.trees.sitka.draws === 'pass5' &&
  ART.every((v) => d.trianglesPerTree[BEECH][v] === modelOf('interior').triangles),
  'every beech of both forms shares ONE bark and ONE leaf material (zero per-tree / per-form copies); modelFor(beech, edge) is null; asset diagnostics report draws=pass4 R6, both forms (tier-0 pin, triangles, materials, reference) and the four textures next to oak pass3 / Sitka pass5');
prims.setCrownOpacity(true);
const beechFoliage = prims.assets.foliageMaterials.filter((m) => m.name === 'asset-beech-foliage');
const reduced = beechFoliage.length === 1 && beechFoliage.every((m) => m.transparent && m.opacity < 1 && !m.depthWrite);
prims.setCrownOpacity(false);
ok(reduced && beechFoliage.every((m) => !m.transparent && m.opacity === 1 && m.alphaTest === 0.45 && m.depthWrite && m.side === 2),
  'the Crown Transparency toggle reaches the shared beech leaf material of both forms and restores it exactly (alphaTest 0.45 solid cut-out, double-sided, opaque pass)');
{
  const h = prims.hedgerow;
  const ids = ['beech-01', 'beech-02', 'beech-03'];
  const fits = ids.map((id) => h.modelFor(id, 1));
  // The open-grown crown would need a much narrower fit than the woodland one: it exceeds the surround clearance envelope more.
  const openFits = ids.map((id) => G.hedgerowCrownFitXZ(G.HEDGEROW_MODEL_MAP[id], [prims.assets.modelFor(BEECH, 'open')]));
  ok(fits.every((m, k) => m.speciesId === BEECH && m.lod === 0 && m.source === PINS.interior.file && m.reference.heightM === REF.interior.heightM &&
    m.crownFitXZ > 0.5 && m.crownFitXZ < 1 && openFits[k] < m.crownFitXZ) &&
    ids.every((id) => h.modelFor(id, 2) === h.modelFor(id, 1)) && ids.every((id) => ART.includes(G.HEDGEROW_MODEL_MAP[id].variant)),
    `the countryside hedgerow beeches draw the WOODLAND form at every distance (no LOD switch), narrowed to the layout clearance envelope (crownFitXZ ${fits.map((m) => m.crownFitXZ).join(' / ')}); the open-grown form exceeds that envelope more (it would need ${openFits.join(' / ')})`);
  const hTrees = [];
  ids.forEach((model, k) => {
    hTrees.push({ kind: 'standard', model, xM: 10 + 20 * k, zM: 30, h: 19.5, yaw: 0.4 + k, tint: 1, distM: 20 });
    hTrees.push({ kind: 'standard', model, xM: 10 + 20 * k, zM: 300, h: 16.5, yaw: 1.1 + k, tint: 1, distM: 200 });
  });
  const hLayer = G.buildHedgerowTreesLayer({ available: true, footprint: { minXM: 0, maxXM: 100, minZM: 0, maxZM: 100 }, trees: hTrees }, () => 0, h);
  const v = new Vector3();
  const reachOf = { Crown: {}, Trunk: {} };
  for (const mesh of hLayer.resources().instancedMeshes) {
    const pos = mesh.geometry.getAttribute('position');
    const mi = new Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mi);
      const t = hTrees.find((tr) => Math.abs(tr.xM - mi.elements[12]) < 1e-6 && Math.abs(-tr.zM - mi.elements[14]) < 1e-6);
      let r = 0;
      for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(mi); r = Math.max(r, Math.hypot(v.x - t.xM, v.z + t.zM)); }
      reachOf[mesh.userData.node][mesh.userData.model] = Math.max(reachOf[mesh.userData.node][mesh.userData.model] || 0, r / t.h);
    }
  }
  const env = (id) => G.HEDGEROW_MODEL_MAP[id].crownEnvelopeRatio;
  ok(ids.every((id) => reachOf.Crown[id] <= env(id) + 1e-6 && reachOf.Crown[id] > 0.995 * env(id) && reachOf.Trunk[id] < 0.04),
    `drawn hedgerow beech crowns reach ${ids.map((id) => reachOf.Crown[id].toFixed(4)).join(' / ')} x h, inside the layout envelope ${ids.map((id) => env(id).toFixed(4)).join(' / ')} x h (clear of the woodland border); trunks keep the uniform scale`);
  hLayer.dispose();
}
built.dispose();

// ---- D. Cold-mount deadwood guard: beech deadwood never waits for (or flashes before) the R6 crown textures -------------------
const PROCEDURAL_DEADWOOD = new Set(['stump-body', 'stump-cap', 'snag', 'fallen-log', 'deadwood-branch']);
const dwArea = {
  areaId: 'MA-BDW', extent: { minXM: 0, minZM: 0, sideM: 40 },
  polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }], groundElevations: [], planted: [],
  items: [beechItem('BCH-DW-L1', 20, 20), beechItem('BCH-DW-F1', 12, 25, { status: 'Felled' }),
    beechItem('BCH-DW-D1', 25, 12, { status: 'NaturalDead', standsAsSnag: true, decayStageIndex: 1 })],
  deadwoodLogs: [{ deadwoodId: 'BCH-DW-W1', u: 28, v: 15, xM: 28, zM: 25, dbhCm: 40, heightM: 18, lengthM: 16, speciesId: BEECH, decayStageIndex: 1, windBearing: 60 }],
};
const dwFrame = { areaId: 'MA-BDW', sceneRevision: 1, mapMode: 'tree', selection: null, draftIds: [], visibleAreas: [dwArea] };
const drawnProcedural = (b) => b.meshes.filter((m) => PROCEDURAL_DEADWOOD.has(m.name) && m.visible !== false && m.userData.role !== 'pick-proxy' && m.count > 0).map((m) => m.name);
const beechV2Deadwood = (b) => b.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):beech:/.test(m.name));
{
  const G1 = await import(geometryUrl + '?case=beech-cold');
  const shared = G1.createSharedPrimitives();
  globalThis.document = {};
  const mocks = installMockImages(() => 'hold');
  let assets;
  try { assets = G1.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  const cold = G1.buildStandScene(dwFrame, { ...shared, assets });
  ok(assets.deadwoodTextureStates[BEECH] === 'pending' && JSON.stringify([...assets.deadwoodTextureKeys[BEECH]].sort()) === JSON.stringify(['beech-bark', 'beech-bark-normal', 'cut-end']) &&
    drawnProcedural(cold).length === 0 && beechV2Deadwood(cold).length === 0 && cold.counts.assetStumps === 0 && cold.beech.draws === 'hidden',
    `cold mount: the beech deadwood waits on exactly its own V2 textures (${assets.deadwoodTextureKeys[BEECH].join(', ')}) and draws no procedural stand-in meanwhile; living beech hidden`);
  cold.dispose();
  await mocks.release('core');
  await mocks.release('pine');
  await assets.whenCoreReady;
  const mid = G1.buildStandScene(dwFrame, { ...shared, assets });
  const dwBatches = beechV2Deadwood(mid);
  ok(assets.treesState === 'pending' && mocks.parked.trees.length === 10 && assets.deadwoodTextureStates[BEECH] === 'ready' &&
    mid.counts.assetStumps === 1 && mid.counts.assetSnags === 1 && mid.counts.assetLogs === 1 && drawnProcedural(mid).length === 0 && dwBatches.length >= 3 &&
    dwBatches.every((m) => [].concat(m.material).every((mat) => (!mat.map || !mat.map.name.startsWith('asset:trees:')) && (!mat.normalMap || !mat.normalMap.name.startsWith('asset:trees:')))) &&
    mid.species.find((s) => s.speciesId === BEECH).renderPath === 'hidden' && mid.beech.draws === 'hidden' && mid.beech.trees === 0 && mid.beech.textureGroups.deadwood === 'ready',
    `TREES pending (10 images held, incl. the four R6 beech maps), beech V2 deadwood textures decoded: the beech stump, snag and log draw from the V2 asset pack (${dwBatches.length} batches, never an R6 crown texture); living beech hidden (no flash)`);
  mid.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const ready = G1.buildStandScene(dwFrame, { ...shared, assets });
  const leaf = assets.modelFor(BEECH, 'mature').primitives.find((p) => p.texture === 'beech-foliage').material;
  const oakLeaf = assets.modelFor('sessile-oak', 'mature').primitives.find((p) => p.texture === 'sessile-oak-foliage').material;
  ok(ready.beech.draws === 'pass4' && ready.beech.trees === 1 && ready.species.find((s) => s.speciesId === BEECH).renderPath === 'asset' && ready.counts.assetStumps === 1 && ready.counts.assetLogs === 1 &&
    leaf.normalMap && leaf.normalMap.name === 'asset:trees:beech-foliage-normal' && leaf.normalScale.x === 1 && leaf.map.name === 'asset:trees:beech-foliage' &&
    oakLeaf.normalMap && oakLeaf.normalMap.name === 'asset:trees:sessile-oak-foliage-normal' && oakLeaf !== leaf &&
    [...ART, 'open'].every((v) => assets.modelFor(BEECH, v).primitives.find((p) => p.texture === 'beech-foliage').material === leaf),
    'once the TREES images decode, living beech draws its R6 model (one leaf material with the leaf map + leaf normal map for both forms and every art variant), the deadwood is unchanged, and the oak leaves keep their own material and normal map');
  ready.dispose();
  await mocks.release('packs');
  await mocks.release('paths');
  assets.dispose();
  shared.dispose();
}

// ---- E2. Mounted adapter: beech diagnostics follow the cold mount (hidden -> pass4) and report each drawn form ---------------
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
  globalThis.__BeechFakeRenderer = FakeRenderer;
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
        source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__BeechFakeRenderer(')
          .replace("'./geometry.js'", JSON.stringify('./geometry.js' + new URL(url).search)),
      };
    },
  });
  globalThis.window = { ...evt, devicePixelRatio: 1 };
  globalThis.document = { ...evt, createElement: element, getElementById: () => null };
  globalThis.getComputedStyle = (x) => x.style;
  const mocks = installMockImages(() => 'hold');
  const A = await import(adapterUrl + '?case=beech-adapter');
  const a = A.createView25dRenderer();
  const edgeFrame = { ...dwFrame, visibleAreas: [{ ...dwArea, items: [...dwArea.items, beechItem('BCH-DW-E1', 1.5, 20)] }] };
  a.mount(element(), { initialFrame: edgeFrame });
  const q0 = A.getActiveView25dDiagnostics();
  await mocks.release('core');
  await mocks.release('pine');
  const q1 = A.getActiveView25dDiagnostics();
  const beechDw = q1.meshes.filter((m) => /^(stump-fresh|snag|fallen-log):beech:/.test(m.name));
  ok(q0.beech && q0.beech.draws === 'hidden' && q1.beech.draws === 'hidden' && q1.assets.trees.state === 'pending' && beechDw.length >= 3 &&
    q1.counts.assetStumps === 1 && q1.counts.assetSnags === 1 && q1.counts.assetLogs === 1,
    `mounted adapter: diagnostics.beech reports the living beech hidden while TREES is pending; its stump / snag / log already drawn from V2 (${beechDw.length} batches)`);
  await mocks.release('trees');
  const q2 = A.getActiveView25dDiagnostics();
  const tierI = q2.assetTierOf('BCH-DW-L1');
  const tierE = q2.assetTierOf('BCH-DW-E1');
  ok(q2.beech.draws === 'pass4' && q2.beech.trees === 2 && JSON.stringify(q2.beech.forms) === '{"interior":1,"open":1}' &&
    q2.beech.models.interior.source === PINS.interior.file && q2.beech.models.open.source === PINS.open.file && q2.assets.trees.beech.draws === 'pass4' &&
    tierI && tierI.speciesId === BEECH && tierI.growthForm === 'interior' && tierI.lod === 0 && tierI.source === PINS.interior.file && tierI.sourceSha256 === PINS.interior.sha256 &&
    tierE && tierE.speciesId === BEECH && tierE.growthForm === 'open' && tierE.lod === 0 && tierE.source === PINS.open.file && tierE.sourceSha256 === PINS.open.sha256,
    `mounted adapter: once TREES settles diagnostics.beech reports pass4 (${JSON.stringify(q2.beech.forms)}); the interior beech reports the woodland tier and the rack-edge beech the open-grown tier ${JSON.stringify(tierE)}`);
  a.destroy();
  await mocks.release('packs');
  await mocks.release('paths');
  delete globalThis.Image;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.getComputedStyle;
}

// ---- F. A TREES texture failure falls back to the V2 living beech -------------------------------------------------------------
{
  const G2 = await import(geometryUrl + '?case=beech-trees-fail');
  const shared = G2.createSharedPrimitives();
  globalThis.document = {};
  installMockImages((group) => (group === 'trees' ? 'fail' : group === 'packs' ? 'hold' : 'load'));
  let assets;
  try { assets = G2.createAssetPrimitives(); } finally { delete globalThis.document; delete globalThis.Image; }
  await Promise.all([assets.whenCoreReady, assets.whenTreesReady]);
  const failBuilt = G2.buildStandScene(standFrame, { ...shared, assets });
  const beechTiers = failBuilt.assetLayer.stats().tiers.filter((t) => t.speciesId === BEECH);
  const diag = assets.diagnostics();
  ok(assets.treesState === 'failed' && diag.trees.beech.draws === 'v2-fallback' && failBuilt.beech.draws === 'v2-fallback' &&
    failBuilt.beech.trees === 0 && failBuilt.beech.models.interior === null && failBuilt.beech.models.open === null &&
    failBuilt.beech.forms.interior === 0 && failBuilt.beech.forms.open === 0 &&
    beechTiers.length > 0 && beechTiers.every((t) => t.growthForm === null && !String(t.source).startsWith('exports/european-beech')) &&
    failBuilt.assetLayer.records.filter((r) => r.speciesId === BEECH).every((r) => ART.includes(r.variant) && r.edgeFacing === null) &&
    failBuilt.species.find((s) => s.speciesId === BEECH).assetSource === 'v2',
    `a TREES texture failure falls back to the V2 living beech (no R6 model counted, no open-grown key, sources ${[...new Set(beechTiers.map((t) => t.source))].join(', ')})`);
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

prims.dispose();
console.log(`BEECH-PASS4-R6 PASS: ${passed} assertions`);
