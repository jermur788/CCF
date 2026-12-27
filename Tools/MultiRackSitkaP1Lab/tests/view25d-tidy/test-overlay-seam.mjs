#!/usr/bin/env node
// view25d tidy-up: the stand-view overlay plug-in seam (src/Ui/multi/map/view25d/overlays/registry.js) and the Extend Treatment
// overlay moved behind it (overlays/extend-treatment-overlay.js). Deterministic Node checks (no browser, no GPU):
//   A. registry: one line per overlay; the adapter's scene key comes from it, and its Extend Treatment part equals the previous inline key;
//      a probe overlay registers in one line and gets sync / clear / dispose / counts in registry order;
//   B. lifecycle on a real stand build's ctx: 25 syncs over changing previews keep at most three batches on the three shared mount
//      materials (steady material count, never disposed); clear() empties; dispose() removes for good and later syncs do nothing;
//   C. inside buildStandScene: names, render order, radii and lift exactly as before; Dismiss / Accept (no preview) draws none and
//      the mount materials survive build disposal; the build exposes the overlays' read-only stats;
//   D. framework-free: plain ES modules, one-line imports, no classes / events / dynamic import; adapter.js and geometry.js no
//      longer hold the Extend Treatment drawing code.
// Usage (from Tools/MultiRackSitkaP1Lab): NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-tidy/test-overlay-seam.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Group, InstancedMesh, Matrix4 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import * as R from '../../src/Ui/multi/map/view25d/overlays/registry.js';
import * as X from '../../src/Ui/multi/map/view25d/overlays/extend-treatment-overlay.js';
import * as E from '../../src/Ui/multi/map/view25d/overlays/extraction-rack-overlay.js';
import * as N from '../../src/Ui/multi/map/view25d/overlays/snag-marker-overlay.js';
import { buildStandScene, createSharedPrimitives } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) { assert.ok(cond, msg); passed += 1; console.log('PASS ' + msg); }
const dir = join(dirname(fileURLToPath(import.meta.url)), '../../src/Ui/multi/map/view25d/');
const read = (f) => readFileSync(join(dir, f), 'utf8');

// ---- A. Registry ---------------------------------------------------------------------------------------------------------
const OVERLAYS = [['extend-treatment', 'createExtendTreatmentOverlay', 'extendPreviewSceneKey', X], ['extraction-rack', 'createExtractionRackOverlay', 'extractionRackSceneKey', E],
  ['snag-marker', 'createSnagMarkerOverlay', 'snagMarkerSceneKey', N]];
ok(R.STAND_OVERLAYS.length === OVERLAYS.length && Object.isFrozen(R.STAND_OVERLAYS) && OVERLAYS.every(([name, create, key, from], i) =>
  R.STAND_OVERLAYS[i].name === name && R.STAND_OVERLAYS[i].create === from[create] && R.STAND_OVERLAYS[i].sceneKey === from[key] &&
  read('overlays/registry.js').includes(`\n  Object.freeze({ name: '${name}', create: ${create}, sceneKey: ${key} }),\n`)),
  'the registry is a frozen list with one line per overlay (Extend Treatment, extraction racks, standing snags)');
// The adapter's previous inline key (adapter.js before this task), kept here as the reference.
const legacyKey = (frame) => {
  const ext = frame.extendPreview;
  return ext ? ['crop', 'habitat', 'removal'].map((k) => (ext[k] || []).map((c) => c.areaId + ':' + c.treeId).join(',')).join('/') : '';
};
const t = (a, n) => ({ areaId: a, treeId: a + '-' + n });
const keyFrames = [{}, { extendPreview: null }, { extendPreview: { crop: [], habitat: [], removal: [] } }, { extendPreview: { crop: [t('MA-B', 1), t('MA-B', 2)] } },
  { extendPreview: { crop: [t('MA-B', 1)], habitat: [t('MA-A', 7)], removal: [t('MA-B', 3), t('MA-C', 4)] } }, { extendPreview: { removal: [t('MA-B', 9)] } }];
// One part per overlay, in registry order; the extraction rack and snag parts are empty while the frame asks for neither.
ok(keyFrames.every((f) => R.overlaySceneKey(f) === legacyKey(f) + '||' && X.extendPreviewSceneKey(f) === legacyKey(f)) && R.overlaySceneKey(null) === '||' &&
  new Set(keyFrames.map((f) => R.overlaySceneKey(f))).size === 5,
  'overlaySceneKey starts with the previous inline Extend Treatment scene key for every preview shape (so the same frames rebuild as before)');
const strip = (westXM) => ({ westXM, eastXM: westXM + 4, southZM: 0, northZM: 60 });
const rackKeys = [{}, { executed: [strip(10)] }, { staged: strip(10) }, { preview: strip(10) }, { preview: strip(20) }, { preview: { ...strip(10), trees: [t('MA-B', 1)] } }]
  .map((extractionRacks) => R.overlaySceneKey({ extractionRacks }));
ok(new Set(rackKeys).size === 6 && rackKeys.every((k) => /^\|[^|]+\|$/.test(k)) && R.overlaySceneKey({ snagMarkers: true }) === '||snags',
  'a cut, staged or previewed extraction rack, its previewed trees and the snag markers each change their own part of the scene key');
const adapterText = read('adapter.js');
ok(/^import \{ overlaySceneKey \} from '\.\/overlays\/registry\.js';$/m.test(adapterText) && /\n {6}overlaySceneKey\(frame\),\n/.test(adapterText) &&
  !/extendPreview\b(?!\))/.test(adapterText.replace(/frame\.extendPreview\)/g, '')) && !adapterText.includes("['crop', 'habitat', 'removal']"),
  'adapter.js asks the registry for the overlays\' scene key and no longer builds the Extend Treatment key itself');
const calls = [];
const probe = (tag) => () => ({
  sync: (ctx) => calls.push(tag + ':sync:' + ctx.anchors.length), clear: () => calls.push(tag + ':clear'), dispose: () => calls.push(tag + ':dispose'),
  counts: () => ({ [tag + 'Count']: 7 }), stats: () => ({ tag }),
});
const custom = [...R.STAND_OVERLAYS, { name: 'probe-a', create: probe('a') }, { name: 'probe-b', create: probe('b'), sceneKey: (f) => (f && f.probe ? 'P' : '') }];
const set = R.createStandOverlays(custom);
const mount = createSharedPrimitives();
const root = new Group();
const addOverhead = (geometry, material, records, name, renderOrder) => {
  if (!records.length) return null;
  const mesh = new InstancedMesh(geometry, material, records.length);
  records.forEach((r, i) => mesh.setMatrixAt(i, new Matrix4().makeTranslation(r.x, r.y, r.z).scale({ x: r.r, y: 1, z: r.r })));
  mesh.name = name;
  mesh.renderOrder = renderOrder;
  root.add(mesh);
  return mesh;
};
set.sync({ frame: {}, primitives: mount, anchors: [], addOverhead, management: {} });
set.clear();
set.dispose();
set.dispose();
set.sync({ frame: {}, primitives: mount, anchors: [], addOverhead, management: {} });
ok(JSON.stringify(set.names) === '["extend-treatment","extraction-rack","snag-marker","probe-a","probe-b"]' &&
  JSON.stringify(calls) === '["a:sync:0","b:sync:0","a:clear","b:clear","a:dispose","b:dispose"]' && set.disposed &&
  JSON.stringify(set.counts()) === '{"extendCropRings":0,"extendHabitatRings":0,"extendRemovalRings":0,"extractionRacksCut":0,"extractionRackStaged":0,"extractionRackPreview":0,"extractionRackPreviewRings":0,"snagMarkers":0,"aCount":7,"bCount":7}' &&
  R.overlaySceneKey({ probe: true }, custom) === '||||P' && JSON.stringify(set.stats()['probe-b']) === '{"tag":"b"}',
  'a probe overlay registers in one line: sync / clear / dispose run in registry order, dispose once, no sync after dispose; counts, stats and scene keys merge');

// ---- B. Lifecycle with a real ctx: steady materials, clear, dispose ---------------------------------------------------------
const shared = [mount.materials.extendCropRingTop, mount.materials.extendHabitatRingTop, mount.materials.extendRemovalRingTop];
const disposals = new Map(shared.map((m) => [m, 0]));
for (const m of shared) m.addEventListener('dispose', () => disposals.set(m, disposals.get(m) + 1));
const anchors = [];
for (let i = 1; i <= 40; i++) anchors.push({ areaId: 'MA-B', treeId: 'MA-B-' + i, key: 'MA-B\u0000MA-B-' + i, xM: i * 3, zM: 5, x: i * 3, z: -5, overheadY: 20 + (i % 3), markR: 1.05 + (i % 4) * 0.2, insetPx: 0 });
const overlay = X.createExtendTreatmentOverlay();
const management = { extendPreview: { crop: [], habitat: [], removal: [] } };
const materialSets = [];
let maxMeshes = 0;
for (let s = 0; s < 25; s++) {
  const pick = (n, off) => Array.from({ length: n }, (_, k) => t('MA-B', 1 + ((off + k * 3) % 40)));
  const preview = s % 5 === 4 ? null : { crop: pick(1 + (s % 4), s), habitat: pick(s % 3, s + 1), removal: pick(2 + (s % 6), s + 2) };
  overlay.sync({ frame: { extendPreview: preview }, primitives: mount, anchors, addOverhead, management });
  const mats = new Set(root.children.map((c) => c.material));
  materialSets.push(mats.size);
  maxMeshes = Math.max(maxMeshes, root.children.length);
  assert.ok([...mats].every((m) => shared.includes(m)), 'only the shared ring materials');
  if (!preview) assert.equal(root.children.length, 0, 'no preview, no ring');
  else {
    const n = (k) => management.extendPreview[k].length;
    assert.equal(overlay.counts().extendCropRings + overlay.counts().extendHabitatRings + overlay.counts().extendRemovalRings, n('crop') + n('habitat') + n('removal'));
  }
}
ok(maxMeshes <= 3 && Math.max(...materialSets) <= 3 && overlay.stats().syncs === 25 && root.children.length === overlay.stats().meshes &&
  shared.every((m) => disposals.get(m) === 0),
  `25 syncs over changing previews: at most ${maxMeshes} batches on at most ${Math.max(...materialSets)} materials, all three the mount's shared ring materials, none disposed`);
overlay.sync({ frame: { extendPreview: { crop: [t('MA-B', 2)], habitat: [t('MA-B', 2), t('MA-B', 5)], removal: [t('MA-B', 2), t('MA-B', 6), t('MA-Z', 1)] } }, primitives: mount, anchors, addOverhead, management });
ok(JSON.stringify(overlay.counts()) === '{"extendCropRings":1,"extendHabitatRings":1,"extendRemovalRings":1}' &&
  management.extendPreview.crop[0].treeId === 'MA-B-2' && management.extendPreview.habitat[0].treeId === 'MA-B-5' && management.extendPreview.removal[0].treeId === 'MA-B-6',
  'one ring per tree, Crop before Habitat before felling when a tree is listed twice; a tree with no anchor (out of view or felled) gets none');
overlay.clear();
ok(root.children.length === 0 && overlay.stats().meshes === 0 && JSON.stringify(overlay.counts()) === '{"extendCropRings":0,"extendHabitatRings":0,"extendRemovalRings":0}',
  'clear() removes every ring batch');
overlay.sync({ frame: { extendPreview: { crop: [t('MA-B', 3)], habitat: [], removal: [] } }, primitives: mount, anchors, addOverhead, management });
const before = root.children.length;
overlay.dispose();
overlay.dispose();
overlay.sync({ frame: { extendPreview: { crop: [t('MA-B', 3)], habitat: [], removal: [] } }, primitives: mount, anchors, addOverhead, management });
ok(before === 1 && root.children.length === 0 && overlay.stats().disposed && overlay.stats().syncs === 27 && shared.every((m) => disposals.get(m) === 0),
  'dispose() removes the rings for good (idempotent; a later sync draws nothing) and never disposes a shared material');

// ---- C. Inside buildStandScene ------------------------------------------------------------------------------------------
const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
const primitives = Object.create(mount, { badgeCanvasFactory: { value: fakeCanvas } });
const items = [];
for (let i = 0; i < 12; i++) {
  const xM = 4 + (i % 4) * 7, zM = 4 + Math.floor(i / 4) * 7;
  items.push({ treeId: 'MA-B-' + (i + 1), u: xM, v: 30 - zM, xM, zM, elevationM: 0, dbhCm: 30, heightM: 15 + i * 0.5, crownBaseM: 6, radiusM: 0.6 + i * 0.3,
    status: i === 11 ? 'Felled' : 'Living', speciesId: 'sitka-spruce', isCrop: i === 1, isHabitat: false, standsAsSnag: false, decayStageIndex: -1 });
}
const area = { areaId: 'MA-B', extent: { minXM: 0, minZM: 0, sideM: 30 }, polygon: [{ xm: 0, zm: 0 }, { xm: 30, zm: 0 }, { xm: 30, zm: 30 }, { xm: 0, zm: 30 }],
  groundElevations: [], planted: [], items };
const frame = { areaId: 'MA-B', mapMode: 'tree', draftIds: [], visibleAreas: [area], selection: { kind: 'none' }, candidateHalos: { crop: [t('MA-B', 7)], habitat: [] },
  extendPreview: { crop: [t('MA-B', 1), t('MA-B', 6)], habitat: [t('MA-B', 3)], removal: [t('MA-B', 4), t('MA-B', 12)] } };
const build = buildStandScene(frame, primitives);
const rings = build.rootGroup.children.filter((c) => /^mg-extend-/.test(c.name));
const names = rings.map((c) => c.name);
const crop = build.management.extendPreview.crop;
const rec = (id) => items.find((it) => it.treeId === id);
const crownR = (id) => rec(id).radiusM;
ok(JSON.stringify(names) === '["mg-extend-removal-ring","mg-extend-habitat-ring","mg-extend-crop-ring"]' && rings.every((c) => c.renderOrder === 33 && c.isInstancedMesh &&
  c.userData.role === 'management-overhead' && c.geometry === (c.name === 'mg-extend-removal-ring' ? mount.geometries.unitRemovalRing : mount.geometries.unitDashedRing)) &&
  rings.map((c) => c.material.color.getHex()).join() === [0xff8238, 0x6fbf73, 0xffc23d].join(),
  'in the stand build: removal, habitat, crop batches in that order, render order 33, canopy-height role, shared solid and dashed ring geometries, the three proposal colours');
ok(crop.length === 2 && crop.every((e) => e.radiusM === crownR(e.treeId)) && build.management.extendPreview.removal.length === 1 &&
  build.management.extendPreview.removal[0].radiusM === crownR('MA-B-4') && build.counts.extendRemovalRings === 1 && build.counts.extendCropRings === 2 &&
  build.counts.extendHabitatRings === 1 && crop.every((e) => Math.abs(e.overheadY - (15 + (Number(e.treeId.slice(5)) - 1) * 0.5 + 0.5 + 0.07)) < 1e-9),
  'every proposal ring lies on the engine crown radius, 0.07 m above the canopy mark level; the felled tree gets no ring; counts as before');
ok(JSON.stringify(build.overlays.names) === '["extend-treatment","extraction-rack","snag-marker"]' && build.overlays.stats()['extend-treatment'].meshes === 3 && build.overlays.stats()['extend-treatment'].syncs === 1,
  'the build exposes its overlays (names, read-only stats)');
const overheadNames = build.overheadObjects.map((o) => o.name);
const at = (n) => overheadNames.indexOf(n);
ok(at('mg-candidate-crop-halo') >= 0 && at('crop-halo') < 0 && at('mg-candidate-crop-halo') < at('mg-extend-removal-ring') &&
  at('mg-extend-removal-ring') + 1 === at('mg-extend-habitat-ring') && at('mg-extend-habitat-ring') + 1 === at('mg-extend-crop-ring') &&
  overheadNames.some((n) => /^mg-crop-ring/.test(n)) && overheadNames.every((n, i) => !/^mg-crop-ring/.test(n) || i > at('mg-extend-crop-ring')),
  'the overlay batches keep their place among the canopy-height layers: after the candidate halos, before the Crop Tree ring');
build.dispose();
ok(build.overlays.stats()['extend-treatment'].disposed && rings.every((c) => !c.parent) && shared.every((m) => disposals.get(m) === 0),
  'build disposal disposes the overlay and its batches, never the mount materials');
const dismissed = buildStandScene({ ...frame, extendPreview: undefined }, primitives);
ok(dismissed.rootGroup.children.every((c) => !/^mg-extend-/.test(c.name)) && dismissed.counts.extendCropRings === 0 &&
  JSON.stringify(dismissed.management.extendPreview) === '{"crop":[],"habitat":[],"removal":[]}',
  'Dismiss / Accept (no preview in the frame): no ring, zero counts, empty diagnostics');
dismissed.dispose();
mount.dispose();
ok(shared.every((m) => disposals.get(m) === 1), 'mount teardown releases each shared ring material exactly once');

// ---- D. Framework-free, code moved out ---------------------------------------------------------------------------------
const overlayFiles = ['overlays/registry.js', 'overlays/extend-treatment-overlay.js', 'overlays/extraction-rack-overlay.js', 'overlays/snag-marker-overlay.js'].map(read);
ok(overlayFiles.every((src) => !/\bclass\s|EventTarget|addEventListener|dispatchEvent|import\s*\(|\brequire\(/.test(src) &&
  src.split('\n').filter((l) => /^import\b/.test(l)).every((l) => /^import \{ [^}]+ \} from '\.\/[a-z-]+\.js';$/.test(l) ||
    l === "import { Color } from '../vendor/three.module.min.js';")) &&
  !/^import\b/m.test(overlayFiles[1]) && !/^import\b/m.test(overlayFiles[3]),
  'the overlay modules are plain ES modules: one-line named imports only, no classes, events, dynamic import or require');
const geometryText = read('geometry.js');
const geometryCode = geometryText.slice(0, geometryText.indexOf('// ==== BEGIN GENERATED ASSET PAYLOAD'));
ok(!/extend(Crop|Habitat|Removal)Rings(\.push|\.length| =)|extend(Crop|Habitat|Removal)Keys|'mg-extend-(crop|habitat|removal)-ring'/.test(geometryCode) && geometryCode.split('overlays.sync(').length === 2 &&
  geometryCode.includes('overlays.sync({ frame: nextFrame, primitives, anchors: overlayAnchors, snagAnchors: overlaySnagAnchors, addOverhead: addOverlayOverhead, addDrapedRects, drapedBoundsM, management: nextMg });'),
  'geometry.js no longer draws the Extend Treatment rings itself; buildStandScene syncs the overlays once at the canopy layer');

console.log(`OVERLAY-SEAM PASS: ${passed} assertions`);
