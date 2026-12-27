#!/usr/bin/env node
// U29 — European beech Pass 5: the woodland (interior) and exposed open-grown forms in the Angled 2.5D stand view, one
// full-quality tier each, drawn at every zoom level (task view25d-beech-pass5-20261214; replaces the beech Pass 4 R6 suite, whose
// pair stays the packer's explicit --beech-pass 4 fallback). Fast deterministic Node checks (mock Image, fake WebGL renderer; no
// browser, no GPU):
//   A. payload: the two Pass 5 GLBs decode with their workshop pins, byte sizes and per-node triangles (Trunk = stem + every
//      branch, Crown = leaf sprays only); each form carries its display reference (heightM = manifest height above soil,
//      crownRadiusM = manifest visible crown radius, crownBaseM / dbhM measured by pack-trees.py); the three art variants alias
//      the woodland form and beech:open is the open-grown form; tier 0 only; one bark + one leaf material (0.45 two-sided
//      cut-out); the four shared PNGs (both GLBs reference them by URI) embedded ONCE; the Pass 4 R6 fallback is recorded with
//      its content pin and commit; every Sitka spruce Pass 7 / oak Pass 5 model decodes exactly as pinned; the beech form uses the
//      oak exposed-boundary rule (no separate beech rule);
//   B. rack exposure: beeches whose engine crown reaches a TRUE exposed boundary of their rack draw the open-grown form, the others
//      (interior, beside a boundary shared with an adjoining rack, at internal boundaries of five adjoining racks) the woodland
//      form; engine heightM / dbhCm / crownBaseM / radiusM drive the separate Trunk and Crown matrices against the form's own
//      reference; display yaw kept; one bucket group per form sharing the same two materials; build / layer diagnostics;
//   C. no LOD switching: large beeches panned partly / fully past the viewport edge keep their model, instances never rewritten;
//   D. cold-mount deadwood guard: beech stumps / snags / logs gate only on their own V2 bark / cut-end textures while the Pass 5
//      textures are pending (never procedural, never a TREES texture); the leaf normal map attaches once TREES decodes;
//   E. picking and diagnostics report the drawn beech tier (form, tier 0, source GLB); the crown transparency aid reaches the
//      shared beech leaves; the countryside hedgerow beeches draw the woodland form with its crown inside their clearance envelope;
//   E2. mounted adapter: diagnostics.beech follows the cold mount (no draw -> pass5) and assetTierOf reports each drawn form;
//   F. a TREES texture failure falls back cleanly to the V2 living beech; diagnostics say 'v2-fallback'.
import { FORM_PACKS } from '../shared/fallback-tree-forms.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import { browserPacks, firstDraw } from '../shared/woodland-packs.mjs';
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

// Workshop ../CCF-Workshops/european-beech-pass5-browser exports/ (read only): the two Pass 5 GLBs (exports/SHA256SUMS.txt pins)
// and their Trunk / Crown triangles (asset-manifest.json parts).
const PINS = {
  interior: { file: 'exports/european-beech-woodland-pass5.glb', sha256: '02b182cecbded88bb5109f61c5eaf462782288877a8d018cc995813ddd7c2bb2', bytes: 1068564, tris: [15166, 6544] },
  open: { file: 'exports/european-beech-open-pass5.glb', sha256: '540b27914184bfd78162294ed2bfbf17948aabab1939dd486452507e81db0ae4', bytes: 1607416, tris: [20306, 11116] },
};
const VARIANT_OF = { interior: 'mature', open: 'open' };
// The display reference pack-trees.py pins per form (metres, 1 mm): heightM = manifest boundsM max Y (height above soil);
// crownRadiusM = manifest visible crown radius, (dimensionsXYZM X + Z) / 4; crownBaseM = p02 height of the spray-triangle centres;
// dbhM = Trunk section at 1.3 m.
const REF = {
  interior: { heightM: 12.1, dbhM: 0.427, crownBaseM: 5.284, crownRadiusM: 3.5 },
  open: { heightM: 11.7, dbhM: 0.634, crownBaseM: 3.837, crownRadiusM: 5.5 },
};
// The workshop manifest's own bounds and X / Y / Z spans (asset-manifest.json models[].boundsM max Y and dimensionsXYZM).
const WORKSHOP_MEASURED = {
  interior: { topM: 12.100000381469727, dims: [7.0, 12.15000057220459, 7.0] },
  open: { topM: 11.699999809265137, dims: [11.0, 11.75, 11.0] },
};
// The four shared PNGs (exports/textures/, referenced by URI from both GLBs): texture key -> [workshop file, bytes, SHA-256, role, size].
const TEXTURES = {
  'beech-bark': ['exports/textures/dbdc4375a9546d36b6b5.png', 1481735, 'dbdc4375a9546d36b6b57df870b00d7d145abe0c150c7200a0178a3422c3656d', 'color', '1024x1024'],
  'beech-bark-normal': ['exports/textures/0c5d595e6079a5465edf.png', 549624, '0c5d595e6079a5465edf7769a26fb6b44b949a9f6a1519932e4a37d2a7911f95', 'normal', '1024x1024'],
  'beech-foliage': ['exports/textures/db91a05fe39e64084241.png', 3210068, 'db91a05fe39e64084241b6bd61edb63f84b0eb9ad7d91f97f56e5b2e462ca951', 'cutout', '2048x2048'],
  'beech-foliage-normal': ['exports/textures/f3f3a95b0f961d4ed349.png', 2006607, 'f3f3a95b0f961d4ed3499910d28bb29dd611c1eb8ba612a81334d0fc1f04e772', 'normal', '2048x2048'],
};
// Decoded beech Pass 5 TREES models (first packed by view25d-beech-pass5-20261214).
const BEECH_DIGESTS = {
  'beech:dominant:0': '49ec906f0c3ea953c4f85dda9931779ee9a404871a7e0ff01ddc48f1f0d46109',
  'beech:mature:0': 'cb84ddfbf35d0f5ce43588c2a139e663d92ab8fc3b13e77a3a002ed498aee094',
  'beech:open:0': '2ba0b2456f5ca8c2bd6cad4cdd9a97b45ec627109a712b3010e68c5178ac7064',
  'beech:suppressed:0': '793f729d6c091491e81f223b80383592561aec5a0a6c0819ac26237b0c1b0bf6',
};
// The Pass 4 R6 fallback (pack-trees.py --beech-pass 4): its beech content pin and the commit whose geometry.js holds its bytes.
const P4_FALLBACK = { contentSha256: 'b8ede77f14947e0147e3a63bb7406b3c76341e12819f09add29a56d86bd3bc35', commit: '11d7467fe5ff89c5af345b418d0a4a2e293ddc67',
  treesBlockSha256: 'f608761f7c8884e13e0926a7d1c698e3a77be72e25b646e91f29cdabc94a2cf2' };
// Decoded Sitka Pass 7 and oak Pass 5 TREES models (updated by view25d-oak-p5-sitka-p7-20261214; checked in U27 / U28).
const OTHER_TREES = {
  'sessile-oak:dominant:0': 'af2b02bcd1742a08e7420aeb59130503b4baeaf79ea6a54d6e247045f2ec0664',
  'sessile-oak:mature:0': 'b7133d104f85e8ceff214ca91f40e5b6e10782e6b953a936743a6d3395701825',
  'sessile-oak:open:0': 'e521b54a745b4717cf30de9508440d162237c8fc421681425121f2fe579152ba',
  'sessile-oak:suppressed:0': '81e827b436407acdc94736c8245a52fd256b1ed861e10d06f965e355b28168c9',
  'sitka-spruce:dominant:0': '567355a9502a7207f21fb15c22ba33e847dee7ed615c6d04cc66e18cd4c40720',
  'sitka-spruce:mature:0': '3b013b6e1dfa9552ff31bf4b41c08a2bd2470ee922643da9c7b81c8c120fc7e4',
  'sitka-spruce:suppressed:0': '44c173fca1882898648d708b08bf7d9b2a146c2dabef2373eaa10e1793ac330a',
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
assert.equal(TREES_LENS.size, 12, 'the 12 embedded TREES textures have distinct data: URI lengths');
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

// ---- A. Payload: two Pass 5 forms, pins, display references, tier 0, shared textures, P4 fallback; Sitka / oak untouched ---
const trees = G.decodeTreesPayload();
const beechKeys = Object.keys(trees.models).filter((k) => k.startsWith(BEECH + ':')).sort();
const modelOf = (form) => trees.models[`${BEECH}:${VARIANT_OF[form]}:0`];
const statOf = (form) => treesProv.embeddedModels.find((s) => s.key === `${BEECH}:${VARIANT_OF[form]}:0`);
const b5 = treesProv.europeanBeechPass5;
ok(JSON.stringify(beechKeys) === JSON.stringify([...ART, 'open'].map((v) => `${BEECH}:${v}:0`).sort()) &&
  FORMS.every((form) => {
    const m = modelOf(form), s = statOf(form), p = PINS[form];
    return m.source === p.file && m.sourceSha256 === p.sha256 && s.bytes === p.bytes && s.sha256 === p.sha256 &&
      s.triangles.Trunk === p.tris[0] && s.triangles.Crown === p.tris[1] && m.triangles === p.tris[0] + p.tris[1] &&
      m.lod === 0 && m.growthForm === form && m.impostor === false &&
      b5.forms[form].file.sha256 === p.sha256 && b5.forms[form].file.bytes === p.bytes && b5.forms[form].variant === VARIANT_OF[form];
  }),
  `the two beech Pass 5 GLBs decode with their workshop pins, bytes and Trunk + Crown triangles (woodland ${modelOf('interior').triangles}, open-grown ${modelOf('open').triangles}); keys ${beechKeys.join(', ')}`);
const glbPins = Object.keys(treesProv.source.glbSha256);
ok(ART.every((v) => trees.models[`${BEECH}:${v}:0`].source === PINS.interior.file && trees.models[`${BEECH}:${v}:0`].growthForm === 'interior') &&
  FORMS.every((form) => sorted(modelOf(form).reference) === sorted(REF[form]) && sorted(b5.forms[form].reference) === sorted(REF[form]) &&
    sorted(statOf(form).measuredEnvelopeM.measuredReference) === sorted(REF[form]) && sorted(manifest.referenceFor(BEECH, VARIANT_OF[form])) === sorted(REF[form]) &&
    Math.abs(b5.forms[form].workshopMeasured.boundsM[1][1] - WORKSHOP_MEASURED[form].topM) < 1e-12 &&
    JSON.stringify(b5.forms[form].workshopMeasured.dimensionsXYZM) === JSON.stringify(WORKSHOP_MEASURED[form].dims) &&
    REF[form].heightM === Math.round(WORKSHOP_MEASURED[form].topM * 1000) / 1000 &&
    REF[form].crownRadiusM === Math.round(((WORKSHOP_MEASURED[form].dims[0] + WORKSHOP_MEASURED[form].dims[2]) / 4) * 1000) / 1000 &&
    Math.abs(statOf(form).measuredEnvelopeM.crownYMax - REF[form].heightM) < 5e-4) &&
  /measure_beech_p5_form/.test(b5.referenceMethod),
  'each form carries its display reference (woodland 12.1 / 0.427 / 5.284 / 3.5, open-grown 11.7 / 0.634 / 3.837 / 5.5 m as heightM / dbhM / crownBaseM / crownRadiusM): height = the manifest height above soil (= highest Crown vertex), crown radius = the manifest visible crown radius (X + Z spans / 4); the tree manifest serves the same numbers');
ok(!Object.keys(trees.models).some((k) => /^beech:edge:/.test(k) || (k.startsWith('beech:') && !k.endsWith(':0'))) &&
  glbPins.filter((f) => f.includes('beech')).length === 2 && FORMS.every((form) => glbPins.includes(PINS[form].file)) && !glbPins.some((f) => /master|beech.*lod\d|european-beech-pass4/.test(f)) &&
  !treesProv.closeUpOnly.droppedModels.some((k) => k.startsWith('beech:')) && JSON.stringify(treesProv.lodSlots.beech) === '{"0":"lod0"}' &&
  manifest.entryFor(BEECH).lod === 0 && JSON.stringify(manifest.treeLods) === '[0]',
  'one full-quality tier (tier 0) for both forms: no beech edge key, no beech LOD1 / LOD2 key, pin or dropped entry; exactly the two Pass 5 GLBs are pinned');
const geometryText = readFileSync(join(dir, 'geometry.js'), 'utf8');
const codeText = geometryText.slice(0, geometryText.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD'));
const metaLine = geometryText.split('\n').find((l) => l.startsWith('const TREES_PAYLOAD_META = '));
const meta = JSON.parse(metaLine.slice('const TREES_PAYLOAD_META = '.length, -1));
const treesBlock = geometryText.slice(geometryText.indexOf('// ==== BEGIN GENERATED TREES PAYLOAD'), geometryText.indexOf('// ==== END GENERATED TREES PAYLOAD'));
const byKey = (m, node, tex) => m.primitives.filter((p) => p.node === node && p.texture === tex);
ok(FORMS.every((form) => {
  const m = modelOf(form);
  return m.primitives.length === 2 && byKey(m, 'Trunk', 'beech-bark').length === 1 && byKey(m, 'Crown', 'beech-bark').length === 0 && byKey(m, 'Crown', 'beech-foliage').length === 1 &&
    m.primitives.every((p) => !p.impostor && p.material === p.texture) && byKey(m, 'Crown', 'beech-foliage')[0].alpha === 'MASK' && byKey(m, 'Crown', 'beech-foliage')[0].doubleSided === true &&
    meta.models[`${BEECH}:${VARIANT_OF[form]}:0`].primitives.find((p) => p.node === 'Crown').alphaCutoff === 0.45 && m.primitives.every((p) => p.uv.length === p.vertexCount * 2 && p.color.length === p.vertexCount * 3);
}) &&
  meta.materials['beech-bark'].alpha === 'OPAQUE' && meta.materials['beech-bark'].normalScale === 1 && meta.materials['beech-bark'].doubleSided === false &&
  JSON.stringify(meta.materials['beech-bark'].glbMaterials) === '["Silver bark"]' && JSON.stringify(meta.materials['beech-foliage'].glbMaterials) === '["Summer sprays"]' &&
  meta.materials['beech-foliage'].alpha === 'MASK' && meta.materials['beech-foliage'].alphaCutoff === 0.45 && meta.materials['beech-foliage'].normalScale === 1 &&
  meta.materials['beech-foliage'].doubleSided === true && Object.keys(meta.materials).filter((k) => k.startsWith('beech-')).length === 2 &&
  meta.beech.pass === 5 && !('revision' in meta.beech) && ART.every((v) => meta.beech.formOfVariant[v] === 'interior') && meta.beech.formOfVariant.open === 'open' &&
  JSON.stringify(Object.keys(meta.beech.forms).sort()) === '["interior","open"]' && meta.beech.forms.open.variant === 'open' && meta.beech.forms.interior.variant === 'mature' &&
  !('singleModel' in meta.beech) && !('retiredForms' in meta.beech) && !('edgeOpenSide' in meta.beech) && !('impostorLod' in meta.beech),
  'both forms = Trunk (stem + every branch, Silver bark) + Crown (Summer sprays) on the SAME two runtime materials (beech-bark OPAQUE normal 1.0; beech-foliage MASK 0.45, double-sided, spray normal 1.0) with UVs and COLOR_0 kept; meta.beech says pass 5 with the woodland / open-grown variant map');
const reach = (m, sign) => Math.max(...m.primitives.filter((p) => p.node === 'Crown').map((p) => {
  let best = 0;
  for (let i = 0; i < p.position.length; i += 3) best = Math.max(best, sign * p.position[i]);
  return best;
}));
const trunkMinY = (m) => Math.min(...m.primitives.filter((p) => p.node === 'Trunk').map((p) => { let lo = Infinity; for (let i = 1; i < p.position.length; i += 3) lo = Math.min(lo, p.position[i]); return lo; }));
ok(FORMS.every((form) => {
  const m = modelOf(form);
  const [px, nx] = [reach(m, 1), reach(m, -1)];
  return Math.abs(px - nx) < 0.15 * Math.max(px, nx) && Math.abs(trunkMinY(m) + 0.05) < 1e-3 && statOf(form).measuredEnvelopeM.trunkYMin === -0.05;
}) && statOf('open').measuredEnvelopeM.crownGeometryMaxRadius > statOf('interior').measuredEnvelopeM.crownGeometryMaxRadius,
  `neither form has a strongly preferred side (crown reach +X / -X woodland ${reach(modelOf('interior'), 1).toFixed(2)} / ${reach(modelOf('interior'), -1).toFixed(2)} m, open-grown ${reach(modelOf('open'), 1).toFixed(2)} / ${reach(modelOf('open'), -1).toFixed(2)} m) and each stem foot is buried 5 cm (no floating trunk)`);
const beechTex = treesProv.embeddedTextures.filter((t) => t.key.startsWith(BEECH + '-'));
ok(beechTex.length === 4 && beechTex.every((t) => t.embedded && t.file === TEXTURES[t.key][0] && t.bytes === TEXTURES[t.key][1] && t.sha256 === TEXTURES[t.key][2] &&
  t.role === TEXTURES[t.key][3] && t.sha256 === treesProv.source.textureSha256[t.file] && t.size === TEXTURES[t.key][4] && t.mime === 'image/png' && trees.textureMeta[t.key].uriBytes > 0 &&
  t.byteIdenticalToGlbImageIn === 2) &&
  new Set(treesProv.embeddedTextures.map((t) => t.sha256)).size === treesProv.embeddedTextures.length &&
  trees.textureMeta['beech-foliage-normal'].colorSpace === 'linear' && trees.textureMeta['beech-bark-normal'].colorSpace === 'linear' &&
  trees.textureMeta['beech-foliage'].colorSpace === 'srgb' && trees.textureMeta['beech-bark'].colorSpace === 'srgb' &&
  Object.keys(TEXTURES).every((k) => treesBlock.split(JSON.stringify(k) + ': { meta:').length - 1 === 1),
  'the four shared beech PNGs (1k bark + normal, 2k sprays + normal) are resolved ONCE for the species and embedded once each, shared by both forms (zero per-GLB / per-tree duplication)');
const images = b5.images;
ok(Object.keys(images).length === 4 && Object.values(images).every((im) => JSON.stringify(im.referencedBy) === JSON.stringify([PINS.interior.file, PINS.open.file]) &&
  treesProv.source.textureSha256[im.file] === im.sha256 && beechTex.some((t) => t.file === im.file && t.sha256 === im.sha256)) &&
  !Object.keys(trees.textureMeta).some((k) => /beech.*(mr|rough|metal)/.test(k)) && Object.keys(treesProv.source.textureSha256).filter((k) => k.includes('textures/')).length === 12,
  'both GLBs reference the same four PNGs by relative URI (exports/textures/); there are no metallic-roughness maps');
const p4 = treesProv.europeanBeechPass4Fallback;
ok(b5.status === b5.integration.status && /OWNER APPROVED/.test(b5.status) && b5.integration.date === '2026-12-14' && !('europeanBeechPass4' in treesProv) &&
  treesProv.source.beechWorkshop.startsWith('../CCF-Workshops/european-beech-pass5-browser ') && meta.source.beechWorkshop === 'european-beech-pass5-browser' &&
  p4 && p4.contentSha256 === P4_FALLBACK.contentSha256 && p4.packedAt.commit === P4_FALLBACK.commit && p4.packedAt.treesBlockSha256 === P4_FALLBACK.treesBlockSha256 &&
  p4.status === 'owner approved, locked (Pass 4 R6, 2026-12-13)' && Object.keys(p4.glbSha256).length === 2 && /--beech-pass 4/.test(p4.rebuild) &&
  treesProv.source.carrySha256.beech !== P4_FALLBACK.contentSha256 &&
  !/\/(home|media|mnt|Users)\//.test(JSON.stringify(treesProv)) && !/\/(home|media|mnt|Users)\//.test(treesBlock.slice(0, 200000)),
  'trees-provenance.json records the owner-approved Pass 5 wiring, a relative workshop path, no host path, and the Pass 4 R6 fallback (pins, content pin b8ede77f.., commit 11d7467f, rebuild command)');
ok(Object.entries(OTHER_TREES).every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.entries(BEECH_DIGESTS).every(([k, digest]) => modelDigest(trees.models[k]) === digest) &&
  Object.keys(trees.models).filter((k) => !k.startsWith('beech:')).length === 7,
  'all 7 Sitka spruce Pass 7 and oak Pass 5 TREES models decode as pinned, and the 4 beech Pass 5 keys decode to their pinned digests');
const geometryCode = codeText;
ok(G.beechGrowthFormAt === undefined && G.BEECH_OPEN_VARIANT === undefined && !/beechGrowthFormAt|BEECH_EDGE_|BEECH_OPEN_|BEECH_EXPOSURE|beech:edge|beech_interior/.test(geometryCode) &&
  geometryCode.includes('const exposedFormSpecies = !displayForm && (sid === OAK_SPECIES_ID || sid === BEECH_SPECIES_ID);') &&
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
// Stress both forms at short / tall heights and opposing crown proportions. Measure actual wood and
// spray reach in each quarter of the crown, in the tilted stem frame so yaw and terrain cannot hide drift.
const extremes = [
  { heightM: 6, dbhCm: 12, radiusM: 1.25, crownBaseM: 1.5 },
  { heightM: 32, dbhCm: 85, radiusM: 7, crownBaseM: 18 },
];
const probes = extremes.flatMap((dims, i) => [2, 30].map((x) => beechItem('stress-' + i + '-' + x, x, 15 + i * 30, dims)));
const stress = G.buildStandScene({ ...standFrame, visibleAreas: [{ ...standArea, items: probes }] }, prims);
for (const item of probes) {
  const rec = stress.assetLayer.records.find((r) => r.treeId === item.treeId);
  assert.equal(rec.growthForm, item.xM === 2 ? 'open' : 'interior');
  const trunk = new Matrix4().fromArray(rec.trunkMatrix);
  const crown = new Matrix4().fromArray(rec.crownMatrix);
  const stemFrame = new Matrix4().extractRotation(trunk).copyPosition(trunk).invert();
  const reach = {};
  for (const p of modelOf(rec.growthForm).primitives) {
    const local = stemFrame.clone().multiply(p.node === 'Trunk' ? trunk : crown);
    const quarters = reach[p.node] = [0, 0, 0, 0];
    const v = new Vector3();
    for (let k = 0; k < p.position.length; k += 3) {
      v.fromArray(p.position, k).applyMatrix4(local);
      if (v.y < item.crownBaseM || v.y > item.heightM) continue;
      const q = (v.x < 0 ? 1 : 0) + (v.z < 0 ? 2 : 0);
      quarters[q] = Math.max(quarters[q], Math.hypot(v.x, v.z));
    }
  }
  // The sprays extend past their supporting branches. Guard against detached outer lobes or exposed scaffolds.
  reach.Trunk.forEach((wood, q) => {
    const ratio = wood / reach.Crown[q];
    assert.ok(ratio > 0.5 && ratio < 1.1, item.treeId + ' quarter ' + q + ' branch/spray reach ' + ratio);
  });
}
stress.dispose();
ok(true, 'both beech forms retain branch support in all four crown quarters at 6 m and 32 m');
const st = layer.stats();
const lod0Batches = (form) => layer.meshes.filter((m) => m.userData.speciesId === BEECH && m.userData.lod === 0 && m.visible && m.userData.growthForm === form);
const N = standItems.length;
ok(built.beech.draws === 'pass5' && built.beech.trees === N && built.beech.forms.open === 9 && built.beech.forms.interior === 9 && built.beech.withoutPolygon === 0 &&
  built.beech.openSample.length > 0 && built.beech.openSample.every((s) => s.edgeDistanceM <= s.bandM + 1e-9) &&
  FORMS.every((form) => built.beech.models[form].source === PINS[form].file && built.beech.models[form].sourceSha256 === PINS[form].sha256 &&
    built.beech.models[form].lod === 0 && built.beech.models[form].triangles === modelOf(form).triangles) &&
  built.beech.openRule.variant === 'open' && built.beech.openRule.openEdgeMinM === 3 && built.oak.forms.open === 0 && built.oak.forms.interior === 0 &&
  built.sitka.forms.edge === 0 && st.beech.trees === N && st.beech.byForm.open === 9 && st.beech.byForm.interior === 9 &&
  st.tiers.filter((t) => t.speciesId === BEECH).length === 2 && lod0Batches('interior').length === 2 && lod0Batches('open').length === 2 &&
  layer.meshes.every((m) => m.userData.lod === 0),
  `diagnostics: build beech forms ${JSON.stringify(built.beech.forms)} (draws=pass5, oak / Sitka counters untouched), layer byForm ${JSON.stringify(st.beech.byForm)}; the three art variants share ONE woodland bucket group (2 tier-0 batches: Trunk bark incl. branches, Crown sprays), the open-grown form one more (2)`);
const matsOf = (form) => lod0Batches(form).map((m) => m.material);
ok(matsOf('interior').length === 2 && new Set([...matsOf('interior'), ...matsOf('open')]).size === 2 &&
  lod0Batches('interior').find((m) => m.userData.node === 'Trunk').material === lod0Batches('open').find((m) => m.userData.node === 'Trunk').material &&
  lod0Batches('interior').find((m) => m.userData.primitiveRole === 'foliage').material === lod0Batches('open').find((m) => m.userData.primitiveRole === 'foliage').material,
  'both forms and every instance share the same two beech materials (one bark for the Trunk node incl. its branches, one leaf): four batches, two materials, the same texture objects');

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
  d.trees.beech.draws === 'pass5' && d.trees.beech.pass === 5 && d.trees.beech.revision === null && d.trees.beech.openVariant === 'open' && d.trees.beech.openEdgeMinM === 3 &&
  JSON.stringify(Object.keys(d.trees.beech.forms).sort()) === '["interior","open"]' &&
  FORMS.every((form) => {
    const f = d.trees.beech.forms[form];
    return f.variant === VARIANT_OF[form] && sorted(f.reference) === sorted(REF[form]) && f.model.source === PINS[form].file && f.model.sourceSha256 === PINS[form].sha256 &&
      f.model.lod === 0 && f.model.triangles === modelOf(form).triangles &&
      JSON.stringify(f.model.materials) === JSON.stringify(modelOf(form).primitives.map((p) => (p.texture === 'beech-foliage' ? 'asset-beech-foliage' : 'asset-beech-realistic-bark')));
  }) &&
  !('singleModel' in d.trees.beech) && !('retiredForms' in d.trees.beech) && !('model' in d.trees.beech) &&
  d.trees.beech.textures.length === 4 && d.livingDrawSource[BEECH] === 'trees' && d.trees.oak.draws === 'pass5' && d.trees.sitka.draws === 'pass7' &&
  ART.every((v) => d.trianglesPerTree[BEECH][v] === modelOf('interior').triangles),
  'every beech of both forms shares ONE bark and ONE leaf material (zero per-tree / per-form copies); modelFor(beech, edge) is null; asset diagnostics report draws=pass5, both forms (tier-0 pin, triangles, materials, reference) and the four textures next to oak pass5 / Sitka pass7');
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
  const transforms = new Map();
  const reachOf = { Crown: {}, Trunk: {} };
  for (const mesh of hLayer.resources().instancedMeshes) {
    const pos = mesh.geometry.getAttribute('position');
    const mi = new Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mi);
      const t = hTrees.find((tr) => Math.abs(tr.xM - mi.elements[12]) < 1e-6 && Math.abs(-tr.zM - mi.elements[14]) < 1e-6);
      assert.ok(t);
      if (!transforms.has(t)) transforms.set(t, {});
      transforms.get(t)[mesh.userData.node] = mi.clone();
      let r = 0;
      for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(mi); r = Math.max(r, Math.hypot(v.x - t.xM, v.z + t.zM)); }
      reachOf[mesh.userData.node][mesh.userData.model] = Math.max(reachOf[mesh.userData.node][mesh.userData.model] || 0, r / t.h);
    }
  }
  for (const tree of hTrees) {
    const { Trunk, Crown } = transforms.get(tree);
    assert.ok(Trunk && Crown && Trunk.equals(Crown), tree.model + ' wood and sprays share the same fitted pose');
    assert.ok(Math.abs(Trunk.elements[5] * REF.interior.heightM - tree.h) < 1e-5, 'fit preserves height');
  }
  const env = (id) => G.HEDGEROW_MODEL_MAP[id].crownEnvelopeRatio;
  ok(ids.every((id) => reachOf.Crown[id] <= env(id) && reachOf.Crown[id] > 0.995 * env(id) &&
    reachOf.Trunk[id] <= env(id) && reachOf.Trunk[id] > 0),
    `drawn hedgerow beech sprays and branches stay inside every envelope: ${JSON.stringify(reachOf)}`);
  hLayer.dispose();
}
built.dispose();

// ---- D. Cold-mount deadwood guard: beech deadwood never waits for (or flashes before) the Pass 5 crown textures --------------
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
  ok(assets.treesState === 'pending' && mocks.parked.trees.length === 12 && assets.deadwoodTextureStates[BEECH] === 'ready' &&
    mid.counts.assetStumps === 1 && mid.counts.assetSnags === 1 && mid.counts.assetLogs === 1 && drawnProcedural(mid).length === 0 && dwBatches.length >= 3 &&
    dwBatches.every((m) => [].concat(m.material).every((mat) => (!mat.map || !mat.map.name.startsWith('asset:trees:')) && (!mat.normalMap || !mat.normalMap.name.startsWith('asset:trees:')))) &&
    mid.species.find((s) => s.speciesId === BEECH).renderPath === 'hidden' && mid.beech.draws === 'hidden' && mid.beech.trees === 0 && mid.beech.textureGroups.deadwood === 'ready',
    `TREES pending (12 images held, incl. the four Pass 5 beech maps), beech V2 deadwood textures decoded: the beech stump, snag and log draw from the V2 asset pack (${dwBatches.length} batches, never a Pass 5 crown texture); living beech hidden (no flash)`);
  mid.dispose();
  await mocks.release('trees');
  await assets.whenTreesReady;
  const ready = G1.buildStandScene(dwFrame, { ...shared, assets });
  const leaf = assets.modelFor(BEECH, 'mature').primitives.find((p) => p.texture === 'beech-foliage').material;
  const oakLeaf = assets.modelFor('sessile-oak', 'mature').primitives.find((p) => p.texture === 'sessile-oak-foliage').material;
  ok(ready.beech.draws === 'pass5' && ready.beech.trees === 1 && ready.species.find((s) => s.speciesId === BEECH).renderPath === 'asset' && ready.counts.assetStumps === 1 && ready.counts.assetLogs === 1 &&
    leaf.normalMap && leaf.normalMap.name === 'asset:trees:beech-foliage-normal' && leaf.normalScale.x === 1 && leaf.map.name === 'asset:trees:beech-foliage' &&
    oakLeaf.normalMap && oakLeaf.normalMap.name === 'asset:trees:sessile-oak-foliage-normal' && oakLeaf !== leaf &&
    [...ART, 'open'].every((v) => assets.modelFor(BEECH, v).primitives.find((p) => p.texture === 'beech-foliage').material === leaf),
    'once the TREES images decode, living beech draws its Pass 5 model (one leaf material with the leaf map + leaf normal map for both forms and every art variant), the deadwood is unchanged, and the oak leaves keep their own material and normal map');
  ready.dispose();
  await mocks.release('packs');
  await mocks.release('paths');
  assets.dispose();
  shared.dispose();
}

// ---- E2. Mounted adapter: beech diagnostics follow the cold mount (no draw -> pass5) and report each drawn form ---------------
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
  const io = browserPacks(FakeRenderer, { images: true, fail: ['deadwood', ...FORM_PACKS] });
  const A = await import(adapterUrl + '?case=beech-adapter');
  const a = A.createView25dRenderer();
  const edgeFrame = { ...dwFrame, visibleAreas: [{ ...dwArea, items: [...dwArea.items, beechItem('BCH-DW-E1', 1.5, 20)] }] };
  a.mount(element(), { initialFrame: edgeFrame });
  await flush();
  const q0 = A.getActiveView25dDiagnostics();
  ok(q0.renderCount === 0 && !q0.counts && !q0.assets, 'held images leave the first frame undrawn');
  await mocks.release('core');
  await mocks.release('pine');
  await mocks.release('paths');
  const q1 = A.getActiveView25dDiagnostics();
  ok(q1.renderCount === 0 && !q1.counts && !q1.assets, 'no partial stand while tree images are parked');
  await mocks.release('trees');
  await firstDraw(() => A.getActiveView25dDiagnostics().renderCount);
  const q2 = A.getActiveView25dDiagnostics();
  ok(q2.renderCount === 1 && q2.assets.ready && q2.assets.trees.state === 'ready', 'one complete first draw');
  const beechDw = q2.meshes.filter(m => /^(stump-fresh|snag|fallen-log):beech:/.test(m.name));
  ok(beechDw.length >= 3 && q2.counts.assetStumps === 1 && q2.counts.assetSnags === 1 && q2.counts.assetLogs === 1,
    'an unavailable workshop pack preserves every V2 beech deadwood batch');
  const tierI = q2.assetTierOf('BCH-DW-L1');
  const tierE = q2.assetTierOf('BCH-DW-E1');
  ok(q2.beech.draws === 'pass5' && q2.beech.trees === 2 && JSON.stringify(q2.beech.forms) === '{"interior":1,"open":1}' &&
    q2.beech.models.interior.source === PINS.interior.file && q2.beech.models.open.source === PINS.open.file && q2.assets.trees.beech.draws === 'pass5' &&
    tierI && tierI.speciesId === BEECH && tierI.growthForm === 'interior' && tierI.lod === 0 && tierI.source === PINS.interior.file && tierI.sourceSha256 === PINS.interior.sha256 &&
    tierE && tierE.speciesId === BEECH && tierE.growthForm === 'open' && tierE.lod === 0 && tierE.source === PINS.open.file && tierE.sourceSha256 === PINS.open.sha256,
    `mounted adapter: once TREES settles diagnostics.beech reports pass5 (${JSON.stringify(q2.beech.forms)}); the interior beech reports the woodland tier and the rack-edge beech the open-grown tier ${JSON.stringify(tierE)}`);
  a.destroy();
  io.restore();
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
    `a TREES texture failure falls back to the V2 living beech (no Pass 5 model counted, no open-grown key, sources ${[...new Set(beechTiers.map((t) => t.source))].join(', ')})`);
  failBuilt.dispose();
  assets.dispose();
  shared.dispose();
}

prims.dispose();
console.log(`BEECH-PASS5 PASS: ${passed} assertions`);
