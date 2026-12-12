#!/usr/bin/env node
// view25d tidy-up (manifest + overlay seam): behaviour fingerprint of buildStandScene. Builds the same deterministic multi-species,
// two-rack stand frames (Sitka spruce, sessile oak incl. open-grown edge oaks, beech, Scots pine, birch, alder, snags, stumps,
// marks, Work Plan states, a selection, candidate halos and an Extend Treatment preview) with the Node asset primitives, then hashes
// every scene object in order (name, kind, render order, visibility, instance count, material names and sharing pattern, geometry,
// transforms, every instance matrix / colour byte, line / draped vertex bytes) plus the build diagnostics. Run it against two lab
// roots (base and HEAD) and compare the printed digests: equal digests mean identical sizes, scales, positions, colours, materials
// and order.
// Usage: NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-tidy/fingerprint-stand-scene.mjs [<lab root>]
// (default lab root: the one this file lives in).
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(process.argv[2] || join(here, '../..'));
const G = await import(pathToFileURL(join(lab, 'src/Ui/multi/map/view25d/geometry.js')).href);

const SPECIES = ['sitka-spruce', 'sessile-oak', 'beech', 'scots-pine', 'downy-birch', 'common-alder'];
const STATUSES = ['Living', 'Living', 'Living', 'PendingFell', 'ApprovedFell', 'Living', 'NaturalDead', 'Felled', 'Living'];
function rack(areaId, minXM, side) {
  const items = [];
  let n = 0;
  for (let gx = 0; gx < 7; gx++) {
    for (let gz = 0; gz < 7; gz++) {
      n += 1;
      const xM = minXM + 1.5 + gx * (side - 3) / 6, zM = 1.5 + gz * (side - 3) / 6;
      const status = STATUSES[n % STATUSES.length];
      const dead = status === 'NaturalDead';
      items.push({ treeId: areaId + '-' + String(n).padStart(4, '0'), u: xM - minXM, v: side - zM, xM, zM, elevationM: 0,
        dbhCm: 18 + (n * 7) % 40, heightM: 9 + (n * 13) % 17 + 0.25 * (n % 4), crownBaseM: 3 + (n % 5) * 0.9, radiusM: 1.6 + (n % 6) * 0.55,
        status, speciesId: SPECIES[n % SPECIES.length], isCrop: n % 11 === 0, isHabitat: n % 13 === 0, standsAsSnag: dead && n % 2 === 0,
        decayStageIndex: dead ? n % 5 : -1, deathYear: dead || status === 'Felled' ? 2030 + (n % 4) : undefined, stemDiameterM: 0.2 + (n % 5) * 0.05,
        prunePlanState: n % 17 === 0 ? 'PendingPrune' : undefined, label: 'T' + n, speciesLabel: SPECIES[n % SPECIES.length] });
    }
  }
  return { areaId, extent: { minXM, minZM: 0, sideM: side },
    polygon: [{ xm: minXM, zm: 0 }, { xm: minXM + side, zm: 0 }, { xm: minXM + side, zm: side }, { xm: minXM, zm: side }],
    groundElevations: [], planted: [], deadwoodLogs: [], items };
}
const areas = [rack('MA-A', 0, 42), rack('MA-B', 42, 36)];
const pick = (a, n) => ({ areaId: a, treeId: a + '-' + String(n).padStart(4, '0') });
const preview = { crop: [pick('MA-B', 2), pick('MA-B', 9), pick('MA-B', 22)], habitat: [pick('MA-B', 16), pick('MA-A', 5)],
  removal: [pick('MA-B', 3), pick('MA-B', 6), pick('MA-B', 10), pick('MA-A', 12)] };
const frames = {
  preview: { areaId: 'MA-A', mapMode: 'tree', draftIds: ['MA-A-0019'], visibleAreas: areas, ecologicalYear: 2035,
    selection: { kind: 'tree', areaId: 'MA-A', id: 'MA-A-0011' }, competition: null,
    candidateHalos: { crop: [pick('MA-A', 14), pick('MA-A', 15)], habitat: [pick('MA-A', 23)] }, extendPreview: preview },
  plain: { areaId: 'MA-A', mapMode: 'tree', draftIds: [], visibleAreas: areas, ecologicalYear: 2035, selection: { kind: 'none' } },
};

const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
const mount = G.createSharedPrimitives();
const primitives = Object.create(mount, { badgeCanvasFactory: { value: fakeCanvas } });

const bytesOf = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
function safe(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') return typeof value === 'function' ? undefined : value;
  if (ArrayBuffer.isView(value)) return createHash('sha256').update(bytesOf(value)).digest('hex');
  if (value.isObject3D || value.isMaterial || value.isBufferGeometry || value.isTexture) return '<' + (value.name || value.type) + '>';
  if (seen.has(value)) return '<cycle>';
  seen.add(value);
  if (value instanceof Map) return [...value.entries()].map(([k, v]) => [safe(k, seen), safe(v, seen)]);
  if (value instanceof Set) return [...value].map((v) => safe(v, seen));
  if (Array.isArray(value)) return value.map((v) => safe(v, seen));
  const out = {};
  for (const k of Object.keys(value)) out[k] = safe(value[k], seen);
  return out;
}
function fingerprint(build) {
  const h = createHash('sha256');
  const materialIds = new Map();
  const matRef = (m) => { if (!materialIds.has(m)) materialIds.set(m, materialIds.size); return m.name + '#' + materialIds.get(m); };
  let objects = 0;
  build.rootGroup.traverse((o) => {
    objects += 1;
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    h.update(JSON.stringify([o.name, o.type, o.renderOrder, o.visible, o.isInstancedMesh ? o.count : null, mats.map(matRef),
      mats.map((m) => [m.type, m.color ? m.color.getHex() : null, m.opacity, m.transparent, m.depthWrite, m.depthTest, m.side, m.alphaTest]),
      o.geometry ? o.geometry.name : null, o.matrix.elements, o.userData && o.userData.role]));
    if (o.isInstancedMesh) {
      h.update(bytesOf(o.instanceMatrix.array.subarray(0, o.count * 16)));
      if (o.instanceColor) h.update(bytesOf(o.instanceColor.array.subarray(0, o.count * 3)));
    }
    if (o.geometry && !o.isInstancedMesh && o.geometry.getAttribute('position')) h.update(bytesOf(o.geometry.getAttribute('position').array));
  });
  const diag = { counts: build.counts, species: build.species, meshes: build.meshes, management: build.management, sitka: build.sitka,
    oak: build.oak, beech: build.beech, asset: build.assetLayer ? build.assetLayer.stats() : null, ground: build.ground, bounds: build.bounds };
  h.update(JSON.stringify(safe(diag)));
  return { digest: h.digest('hex'), objects, materials: materialIds.size };
}

const results = {};
for (const [name, frame] of Object.entries(frames)) {
  const build = G.buildStandScene(frame, primitives);
  results[name] = fingerprint(build);
  const c = build.counts, st = build.assetLayer ? build.assetLayer.stats() : null;
  results[name].summary = { assetTrees: c.assetTrees, extend: [c.extendCropRings, c.extendHabitatRings, c.extendRemovalRings], oakForms: build.oak.forms,
    sitkaForms: build.sitka.forms, beechTrees: build.beech.trees, tiers: st ? st.tiers.length : 0, snags: c.assetSnags, stumps: c.assetStumps };
  build.dispose();
}
for (const [name, r] of Object.entries(results)) console.log(`FINGERPRINT ${name} ${r.digest} objects=${r.objects} materials=${r.materials} ${JSON.stringify(r.summary)}`);
console.log('SCENE-MATERIALS ' + JSON.stringify(mount.sceneMaterialStats()));
// Asset primitives diagnostics (per-species TREES forms / references / models), minus the wall-clock timings.
const assetDiag = JSON.stringify(mount.assets.diagnostics(), (k, v) => (/Ms$/.test(k) ? undefined : v));
console.log('ASSET-DIAGNOSTICS ' + createHash('sha256').update(assetDiag).digest('hex') + ' bytes=' + assetDiag.length);
mount.dispose();
