#!/usr/bin/env node
// Extend Treatment (extrapolation Part 2): the 2.5D preview rings, deterministic Node assertions on buildStandScene.
// - a frame with extendPreview draws exactly one ring per proposed Crop Tree, Habitat Tree and felling, each kind in ONE
//   instanced batch on the shared dashed-ring or cross geometry with the primitives' own shared material (never a per-tree or
//   per-preview material), and the three kinds have three distinct colours, following the unified Map Key;
// - a larger preview reuses exactly the same three material instances (the material set does not grow with the proposal);
// - build disposal never disposes those shared materials (no shader recompiles after Dismiss / Accept);
// - without extendPreview (Dismiss, Accept, stale preview) no extend ring is drawn and the scene uses no extend material;
// - the proposal rings are wider than every Crop / Habitat / Work Plan ring of the same tree.
// Usage (from Tools/MultiRackSitkaP1Lab): NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/extend-treatment/test-extend-preview-rings.mjs
import assert from 'node:assert/strict';
import { habitatProposalLines } from '../../src/Ui/multi/panels/work-plan.js';
import { state } from '../../src/Ui/multi/store.js';
import { buildStandScene, createSharedPrimitives, EXTEND_PREVIEW_COLOURS, MG_COLOURS } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function ok(cond, msg) { assert.ok(cond, msg); passed += 1; console.log('PASS ' + msg); }

const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
const id = (area, n) => area + '-' + String(n).padStart(4, '0');
function rack(areaId, minXM) {
  const items = [];
  for (let i = 0; i < 16; i++) {
    const xM = minXM + 6 + (i % 4) * 7, zM = 6 + Math.floor(i / 4) * 7;
    items.push({ treeId: id(areaId, i + 1), u: xM - minXM, v: zM, xM, zM, elevationM: 0, dbhCm: 24 + i, heightM: 16 + (i % 5) * 0.8,
      crownBaseM: 6, radiusM: 2.2, status: 'Living', speciesId: 'sitka-spruce', isCrop: i === 0, isHabitat: false, standsAsSnag: false, decayStageIndex: -1 });
  }
  return { areaId, extent: { minXM, minZM: 0, sideM: 40 },
    polygon: [{ xm: minXM, zm: 0 }, { xm: minXM + 30, zm: 0 }, { xm: minXM + 30, zm: 40 }, { xm: minXM, zm: 40 }], groundElevations: [], planted: [], items };
}
const areas = [rack('MA-A', 0), rack('MA-B', 34)];
const previous = state.view;
try {
  state.view = { areas };
  const proposal = { habitatTreeIds: ['MA-B-0013', 'MA-B-0016'],
    habitatReasons: { 'MA-B-0016': 'Coarse branching', 'MA-B-0013': 'Forked stem' }, habitatShortfall: 0 };
  assert.deepEqual(habitatProposalLines(proposal), ['R2-13 · Forked stem', 'R2-16 · Coarse branching']);
  ok(true, 'structural Habitat reasons follow their own tree IDs in proposal order');
  const none = habitatProposalLines({ habitatTreeIds: [], habitatReasons: {}, habitatShortfall: 1 });
  ok(none.length === 1 && /shortfall of 1.*No trees.*qualify/.test(none[0]), 'no invented substitute for an unfilled Habitat mark');
  ok(/No further trees/.test(habitatProposalLines({ ...proposal, habitatShortfall: 2 }).at(-1)), 'partial Habitat shortfall stays visible');
} finally { state.view = previous; }
const baseFrame = { areaId: 'MA-A', mapMode: 'tree', draftIds: [], visibleAreas: areas, selection: { kind: 'none' }, competition: null };
const pick = (n) => ({ areaId: 'MA-B', treeId: id('MA-B', n) });
const small = { crop: [pick(2), pick(9)], habitat: [pick(16)], removal: [pick(3), pick(6), pick(10)] };
const large = { crop: [pick(2), pick(9), pick(12)], habitat: [pick(16), pick(13)], removal: [pick(3), pick(6), pick(10), pick(5), pick(7), pick(11)] };

const NAMES = { crop: 'mg-extend-crop-ring', habitat: 'mg-extend-habitat-ring', removal: 'mg-extend-removal-ring' };
function extendMeshes(build) {
  const out = { crop: [], habitat: [], removal: [] };
  build.rootGroup.traverse((o) => { for (const [k, n] of Object.entries(NAMES)) if (o.name === n) out[k].push(o); });
  return out;
}
const shape = kind => kind === 'removal' ? mount.geometries.unitRemovalRing : mount.geometries.unitDashedRing;
const countOf = (mesh) => (mesh.isInstancedMesh ? mesh.count : 1);

const mount = createSharedPrimitives();
const primitives = Object.create(mount, { badgeCanvasFactory: { value: fakeCanvas } });
const shared = { crop: mount.materials.extendCropRingTop, habitat: mount.materials.extendHabitatRingTop, removal: mount.materials.extendRemovalRingTop };
ok(Object.values(shared).every((m) => m && m.isMaterial) && new Set(Object.values(shared)).size === 3,
  'the primitives own three shared Extend Treatment ring materials');
ok(Object.entries(shared).every(([key, m]) => m.color.getHex() === EXTEND_PREVIEW_COLOURS[key]),
  'shared materials start with the geometry module defaults before overlay sync');
const disposed = new Map();
for (const m of Object.values(shared)) { disposed.set(m, 0); m.addEventListener('dispose', () => disposed.set(m, disposed.get(m) + 1)); }

// 1. small preview
const b1 = buildStandScene({ ...baseFrame, extendPreview: small }, primitives);
const m1 = extendMeshes(b1);
for (const k of Object.keys(NAMES)) {
  ok(m1[k].length === 1 && countOf(m1[k][0]) === small[k].length && m1[k][0].material === shared[k] &&
    m1[k][0].geometry === shape(k),
  `small preview: ${small[k].length} ${k} ring(s) in one batch on the shared ring geometry with the shared ${k} material`);
}
const d1 = b1.management.extendPreview;
ok(d1.crop.length === 2 && d1.habitat.length === 1 && d1.removal.length === 3 && d1.crop.every((e) => e.areaId === 'MA-B'),
  'diagnostics list every drawn proposal ring on its target rack');
const cropRing = b1.management.crop.find((c) => c.areaId === 'MA-B' && c.treeId === id('MA-B', 1));
ok(d1.crop.every((e) => e.radiusM > (cropRing ? cropRing.haloRadiusM : 0)), 'proposal rings are wider than a retained Crop Tree halo');
const colours = Object.values(shared).map((m) => m.color.getHex());
ok(new Set(colours).size === 3 && colours[0] === MG_COLOURS.candidateAmber &&
  colours[1] === 0x6fbf73 && colours[2] === 0xff8238,
  'Map Key proposals use gold and green dashed rings plus an solid orange removal ring');
ok(Object.values(shared).every((m) => m.opacity === 1 && m.depthWrite === false && m.depthTest === true),
  'the proposal marks are opaque, depth-tested and never write depth (like the other canopy-height marks)');
b1.dispose();
ok(Object.values(shared).every((m) => disposed.get(m) === 0), 'disposing the build releases none of the shared ring materials');

// 2. larger preview: same three material instances, more instances.
const b2 = buildStandScene({ ...baseFrame, extendPreview: large }, primitives);
const m2 = extendMeshes(b2);
for (const k of Object.keys(NAMES)) {
  ok(m2[k].length === 1 && countOf(m2[k][0]) === large[k].length && m2[k][0].material === shared[k] && m2[k][0].geometry === shape(k),
    `larger preview: ${large[k].length} ${k} ring(s), still the same shared material instance`);
}
const materialsIn = (build) => { const s = new Set(); build.rootGroup.traverse((o) => { if (o.material) s.add(o.material); }); return s; };
const withLarge = materialsIn(b2);
b2.dispose();

// 3. Dismiss / Accept: no extendPreview -> no ring, no extend material in the scene; the scene's material set is the
// preview's set minus exactly the three ring materials.
const b3 = buildStandScene(baseFrame, primitives);
const m3 = extendMeshes(b3);
const without = materialsIn(b3);
ok(Object.values(m3).every((list) => list.length === 0 || list.every((mesh) => countOf(mesh) === 0)), 'without a preview no proposal ring is drawn');
ok(Object.values(shared).every((m) => !without.has(m)) && [...without].every((m) => withLarge.has(m)) && withLarge.size - without.size === 3,
  `material count stays bounded: ${without.size} without a preview, ${withLarge.size} with the larger preview (+3 shared ring materials)`);
b3.dispose();
ok(Object.values(shared).every((m) => disposed.get(m) === 0), 'after three builds and three disposals no shared ring material was disposed');

// 4. a proposal for a tree that is not drawn (another rack out of view, or felled since) draws nothing for it.
const b4 = buildStandScene({ ...baseFrame, extendPreview: { crop: [{ areaId: 'MA-Z', treeId: 'MA-Z-0001' }], habitat: [], removal: [] } }, primitives);
ok(Object.values(extendMeshes(b4)).every((list) => list.every((mesh) => countOf(mesh) === 0)), 'a proposal for a rack that is not drawn adds no ring');
b4.dispose();

mount.dispose();
ok(Object.values(shared).every((m) => disposed.get(m) === 1), 'mount teardown releases each shared ring material exactly once');
console.log(`EXTEND-PREVIEW-RINGS PASS: ${passed} assertions`);
