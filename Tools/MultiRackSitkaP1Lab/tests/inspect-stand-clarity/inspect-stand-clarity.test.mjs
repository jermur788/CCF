#!/usr/bin/env node
// Inspect Stand clarity + Floor Light & Sun Shafts (task inspect-stand-clarity-light, 2026-12-10).
// Plain Node, deterministic, no browser and no WebGL. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs
// Part A asserts the pure helpers and the inspection layer in src/Ui/multi/map/view25d/turntable.js:
//   split rival coding (strength bands from the engine share / rank, natural crowns, rank-tinted lower trunks, floor
//   lines, rank-coloured floor rings, overtopping callouts, no half-ring); persistent gold
//   selected Crop Trees and quiet potential Crop / Habitat / large trees, ordinary trees as bark discs; the patch blow-up
//   (1x default) with true-position marks; ring-dial micro-pills and DBH chips, Hover vs Ranked tags, de-overlapped above the bottom
//   bar at 1920x1080 and 1280x720; Off / Light Map / Light + Sun Shafts drawn only from the engine light cells; Preview Fell.
//   Repair 1 adds: the continuous blow-up edge, ranked selected Crop Trees keeping their gold marker, crown outlines from any
//   camera angle (overhead included), click / hover on the crown actually drawn under the pointer (nearest of overlapping
//   crowns), a no-drop tag layout with HUD insets and the hover readout reserved, and light / candidates whatever the page's
//   overlay and candidate filters.
//   Repair 2 adds (review R2-1): of overlapping drawn crowns / stems, the one whose surface AT THE POINTER is nearest the
//   camera takes the click (big crown in front vs small crown with a nearer middle, box crowns, cones, stem in front of /
//   behind a crown), each expectation from a real Three.js Raycaster against actual meshes.
//   Repair 3 adds (review R3-1 / R3-2): exact ray picking. The reviewer's hidden-cone fixture at 0-50 degrees (asset points,
//   drawn mesh and recorded-size crowns; B as rival, focal and selected Crop Tree), a randomised sweep of overlapping sphere /
//   ellipsoid / cone / box crowns with stems, a ring crown seen through (actual triangles, not the outline), the layer handing
//   over the drawn crown triangles, and stems as real solids (in front / behind / bare stem over a stem behind).
//   Repair 4 adds (review R4-1): the real packed Sitka LOD0 crowns through the production layer: the reviewer's 43 degree
//   fixture (visible foreground crown outside its sampled rim), a randomised packed-asset sweep against a real Raycaster, and
//   a foreground crown triangle over a rival's stem band (a bare stem still selects its tree).
// HUD cleanup (2026-12-11) adds: no controls or notes added to the page's inspection pill (the big floating HUD is gone); Ranked
//   tags (Shift+T) only on the Crop Tree and its 1-5 competitors; every other tree tagged only while the pointer is on its floor disc /
//   stump (shown on enter, gone on leave); the floor light set from the page's Overlays menu (setCropInspectionLight); 1x spread.
// Part B mounts the real adapter (WebGLRenderer swapped for a stand-in, as test-instand-inspection.mjs) and drives it through
//   its own pointer / key listeners and the controls it adds to a stand-in inspection bar: click Preview Fell sends only the
//   page's rank-toggle intent (no engine call, no time step, the frame untouched), Shift+T toggles tags only while inspecting, the
//   light / tag / spread / wire controls, hover readout, and an exact restore on close (badges, overlay, controls). Click points
//   are fixed fixture pixels independent of picking; Shift+T aimed at a text field never toggles the tags.
import { browserPacks } from '../shared/woodland-packs.mjs';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import * as T from '../../src/Ui/multi/map/view25d/turntable.js';
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, Raycaster,
  SphereGeometry, TorusGeometry, Vector2, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { BufferAttribute, BufferGeometry, DoubleSide, FrontSide } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { decodeTreesPayload } from '../../src/Ui/multi/map/view25d/geometry.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('PASS ' + name);
}
async function checkAsync(name, fn) {
  await fn();
  passed += 1;
  console.log('PASS ' + name);
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// ==== Part A: pure helpers and the inspection layer =========================================================================
const C = { x: 50, z: 50 };
const tree = (treeId, dx, dz, extra = {}) => Object.freeze({ treeId, label: treeId, speciesId: 'sitka-spruce', speciesLabel: 'Sitka spruce',
  xM: C.x + dx, zM: C.z + dz, elevationM: 0, heightM: 18, dbhCm: 30, radiusM: 2.0, crownBaseM: 7, status: 'Living', isCrop: false, isHabitat: false, ...extra });
const items = Object.freeze([
  tree('F', 0, 0, { isCrop: true, heightM: 20, dbhCm: 34, radiusM: 2.6 }), // the inspected Crop Tree
  tree('R1', 2, 0, { heightM: 22.1, dbhCm: 45 }), // rank 1, 17.2 % -> Strong, 2.1 m taller than the Crop Tree
  tree('R2', 0, 2.5, { dbhCm: 31 }), // rank 2, 7 % -> Moderate (also an engine Crop candidate)
  tree('R3', -2, -1, { dbhCm: 28, crownBaseM: null }), // rank 3, 3 % -> Low; no recorded crown base -> no sleeve
  tree('R4', 1, -3, { speciesId: 'sessile-oak', speciesLabel: 'Sessile oak', dbhCm: 36 }), // rank 4, no share -> rank band Low
  tree('OC', 6, 0, { isCrop: true, dbhCm: 33 }), // another selected Crop Tree in the slice
  tree('HB', -6, 1, { isHabitat: true, dbhCm: 40, speciesId: 'european-beech', speciesLabel: 'European beech' }),
  tree('PC', 0, -6, { dbhCm: 35 }), // engine Crop candidate (unmarked)
  tree('PH', 4, 5, { dbhCm: 35 }), // engine Habitat candidate (unmarked)
  tree('LG', -4, -5, { dbhCm: 44 }), // notably large neighbour (>= 1.1 x 34 cm)
  tree('OR', 3, -6, { dbhCm: 24 }), // ordinary neighbour
  tree('ST', -3, 3, { status: 'Felled', dbhCm: 30, heightM: null, radiusM: null }), // stump from an earlier thinning
  tree('OUTC', 11, 0, { isCrop: true }), // a selected Crop Tree just beyond the inspection radius
  tree('FAR', 40, 40),
]);
const report = Object.freeze({ targetTreeId: 'F', topFive: [{ treeId: 'R1', sharePercent: 17.2 }, { treeId: 'R2', sharePercent: 7 },
  { treeId: 'R3', sharePercent: 3 }, { treeId: 'R4' }] });
const model = T.buildTurntableModel({ items, competition: report }, 'F');
const candidates = { cropCandidateIds: new Set(['PC', 'R2']), habitatCandidateIds: new Set(['PH']) };
const at = (id) => items.find((i) => i.treeId === id);

function standFixture() {
  const barkGeo = new BoxGeometry(1, 1, 1);
  const crownGeo = new BoxGeometry(2, 2, 2);
  const bark = new MeshLambertMaterial({ name: 'asset-bark', color: 0x7a5b45 });
  const foliage = new MeshLambertMaterial({ name: 'asset-foliage', color: 0x3d6b4a, alphaTest: 0.45 });
  const assetModel = { primitives: [
    { geometry: barkGeo, material: bark, node: 'Trunk', role: 'bark' },
    { geometry: crownGeo, material: bark, node: 'Crown', role: 'bark' },
    { geometry: new BoxGeometry(3, 3, 3), material: foliage, node: 'Crown', role: 'foliage' },
  ] };
  const rec = (treeId) => ({ treeId, speciesId: 'sitka-spruce', variant: 'mature', trunkMatrix: new Matrix4().makeTranslation(at(treeId).xM, 0, -at(treeId).zM).toArray(),
    crownMatrix: new Matrix4().makeTranslation(at(treeId).xM, 8, -at(treeId).zM).toArray(), barkColor: [0.9, 0.9, 0.9], foliageColor: [0.5, 0.7, 0.4] });
  const assetRecords = ['F', 'R1', 'R2', 'R4', 'OC', 'HB', 'PC', 'PH', 'LG', 'OR', 'OUTC', 'FAR'].map(rec);
  const procGeo = new BoxGeometry(1, 3, 1);
  const procMat = new MeshLambertMaterial({ name: 'crown-broadleaf', vertexColors: true });
  const proc = new InstancedMesh(procGeo, procMat, 1);
  proc.userData = { hitKind: 'tree', lookup: [{ treeId: 'R3' }] };
  proc.setMatrixAt(0, new Matrix4().makeTranslation(at('R3').xM, 0, -at('R3').zM));
  return { assetRecords, modelFor: () => assetModel, standBatches: [proc], bark, foliage, shared: [barkGeo, crownGeo, procGeo, bark, foliage, procMat] };
}
const flatGround = () => 0;
function openLayer(stand, extra = {}) {
  return T.createInspectionLayer({ model, groundAt: flatGround, sceneZ: (zM) => -zM, assetRecords: stand.assetRecords, modelFor: stand.modelFor,
    standBatches: stand.standBatches, ...extra });
}
function nodesOf(root) {
  const out = [];
  root.traverse((o) => { if (o !== root) out.push(o); });
  return out;
}
// A fixed orthographic-like projection for the overlay (scene x right, height up, scene z = -zM towards the bottom).
const projectFor = (width, height, pxPerM) => (x, y, z) => ({ x: width / 2 + (x - C.x) * pxPerM, y: height * 0.62 - y * pxPerM * 0.72 + (-z - C.z) * pxPerM * 0.55 });
const VP1080 = { width: 1920, height: 1080, top: 150, bottom: 64, left: 80 };
const VP720 = { width: 1280, height: 720, top: 150, bottom: 64, left: 80 };
// An orthographic camera written independently of the code under test: polarDeg from vertical (0 = overhead), looking from the
// +zM side. Returns view pixels and a depth (smaller is nearer the camera), like the stand view's projection.
function orthoCamera(polarDeg, width, height, pxPerM) {
  const p = (polarDeg * Math.PI) / 180;
  return (x, y, z) => {
    const w = -z - C.z; // metres towards the viewer
    return { x: width / 2 + (x - C.x) * pxPerM, y: height * 0.6 - pxPerM * (y * Math.sin(p) - w * Math.cos(p)), depth: -(y * Math.cos(p) + w * Math.sin(p)) / 100 };
  };
}
// Independent point-in-polygon test for the projected crown hulls.
function insidePolygon(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    if ((poly[i][1] > y) !== (poly[j][1] > y) && x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) inside = !inside;
  }
  return inside;
}
function crownHulls(overlay) {
  return new Map(overlay.targets.filter((t) => t.solid).map((t) => [t.treeId, t.hull]));
}
const bboxOf = (poly) => {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};
const boxesHit = (a, b) => a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h;

// ---- Split rival coding ------------------------------------------------------------------------------------------------------
check('rival strength bands come from the engine share (rank only when no share): Strong / Moderate / Low', () => {
  assert.deepEqual(model.competitors.map((c) => [c.treeId, T.rivalStrengthOf(c)]), [['R1', 'Strong'], ['R2', 'Moderate'], ['R3', 'Low'], ['R4', 'Low']]);
  assert.equal(T.rivalStrengthOf({ rank: 1, sharePercent: 10 }), 'Strong');
  assert.equal(T.rivalStrengthOf({ rank: 1, sharePercent: 5 }), 'Moderate');
  assert.equal(T.rivalStrengthOf({ rank: 1, sharePercent: 4.99 }), 'Low');
  assert.deepEqual([1, 2, 3, 4, 5].map((rank) => T.rivalStrengthOf({ rank })), ['Strong', 'Moderate', 'Moderate', 'Low', 'Low']);
});

check('rival strength uses line opacity, dashes and ring dials', () => {
  const S = T.RIVAL_CODING;
  assert.deepEqual(T.RIVAL_STRENGTHS.map((strength) => S[strength].linkDashed), [false, true, false]);
  assert.deepEqual(T.RIVAL_STRENGTHS.map((strength) => S[strength].linkOpacity), [0.72, 0.5, 0.32]);
  assert.ok(S.Strong.dialTurn === 1 && S.Moderate.dialTurn === 0.5 && S.Low.dialTurn === 0.25, 'ring dial: full / half / quarter');
});

check('split coding in the layer: natural crowns, rank-tinted bare lower trunks, floor lines to the Crop Tree, no half-ring', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1, ...candidates });
  layer.setProgress(1);
  const c = layer.stats().clarity;
  assert.equal(c.sleeves, 3, 'R1, R2 and R4 get a tinted lower trunk');
  assert.equal(c.sleevesSkipped, 1, 'R3 has no recorded crown base: no bare-trunk height invented');
  assert.equal(c.links, 4, 'one floor line per standing rival');
  const all = nodesOf(layer.group);
  for (const strength of T.RIVAL_STRENGTHS) {
    const link = all.find((o) => o.material?.name === 'inspection-link-' + strength.toLowerCase());
    assert.equal(Boolean(link.material.isLineDashedMaterial), T.RIVAL_CODING[strength].linkDashed);
    assert.equal(link.material.opacity, T.RIVAL_CODING[strength].linkOpacity);
  }
  const palette = ['#d94848', '#e66c37', '#f09336', '#f2b84b', '#eed268'];
  assert.deepEqual(palette.map((_, i) => T.tagSpecOf({ role: 'rival', rank: i + 1 }).colour), palette);
  for (const rank of [1, 2, 3, 4]) {
    const key = 'competitor-' + rank;
    const ring = all.find((o) => o.material?.name === 'inspection-rim-' + key);
    const legend = T.STAND_INSPECTION_RING_LEGEND.find((entry) => entry.key === key);
    assert.equal(legend.label, 'Rival ' + rank);
    assert.equal(legend.colour, palette[rank - 1]);
    assert.equal('#' + ring.material.color.getHexString(), legend.colour);
  }
  const sleeves = all.filter((o) => o.isMesh && /^inspection-sleeve-/.test(o.material.name));
  const byName = Object.fromEntries(sleeves.map((o) => [o.material.name, o]));
  assert.equal(byName['inspection-sleeve-strong'].material.color.getHexString(), palette[0].slice(1));
  assert.equal(byName['inspection-sleeve-moderate'].material.color.getHexString(), palette[1].slice(1));
  assert.equal(byName['inspection-sleeve-low'].material.color.getHexString(), palette[3].slice(1));
  assert.ok(sleeves.every((o) => o.scale.y === 7), 'each sleeve runs from the ground to the recorded crown base (7 m)');
  const moderateLink = all.find((o) => o.isLine && o.material.name === 'inspection-link-moderate');
  const strongLink = all.find((o) => o.isLine && o.material.name === 'inspection-link-strong');
  assert.ok(moderateLink.material.isLineDashedMaterial && !strongLink.material.isLineDashedMaterial, 'Moderate floor line dashed, Strong solid');
  // Crown interiors stay natural: every solid copy uses an untinted clone of the stand's own material and the record colours.
  const solid = all.filter((o) => o.isInstancedMesh && o.renderOrder === 0);
  assert.ok(solid.length > 0);
  for (const m of solid) {
    const original = [stand.bark, stand.foliage].find((o) => m.material.name.endsWith(o.name));
    if (original) assert.equal(m.material.color.getHex(), original.color.getHex(), 'crown / bark colour untouched: ' + m.material.name);
    assert.ok(!m.material.emissive || m.material.emissive.getHex() === 0, 'no tint added');
  }
  assert.ok(!all.some((o) => /half/i.test(String(o.name) + ' ' + String(o.material && o.material.name))), 'no half-ring from the earlier prototypes');
  layer.dispose();
});

check('overlay shows rival dials and an overtopping callout without a Crop Top Wire', () => {
  const layer = openLayer(standFixture(), { blowUp: 1 });
  const on = T.inspectOverlayMarkup({ items: layer.overlayItems(), project: projectFor(1920, 1080, 22), pxPerM: 22, viewport: VP1080, tagMode: 'ranked' });
  assert.deepEqual([...on.markup.matchAll(/data-dial="([^"]+)"/g)].map((m) => Number(m[1])).sort(), [0.25, 0.25, 0.5, 1]);
  assert.doesNotMatch(on.markup, /data-rim=/);
  assert.deepEqual(on.callouts.map((c) => [c.treeId, c.text]), [['R1', '▲ +2.1m']], 'only the rival taller than the Crop Tree');
  assert.ok(!/style=/.test(on.markup), 'no style attributes (the page CSP is style-src \'self\')');
  assert.ok(!nodesOf(layer.group).some((o) => o.name === 'inspection-top-wire'));
  layer.dispose();
});

// ---- Selected Crop Trees and quiet potentials ------------------------------------------------------------------------------
check('selected Crop Trees stay gold and solid; potential (candidate) trees get a bright solid unfilled ring (Wave 2); Crop hides ordinary and large rings', () => {
  const sets = T.inspectionTreeSets(model);
  assert.ok(sets.cuts.has('OC') && !sets.solid.has('OC') && !sets.felled.has('OC'), 'the nearby selected Crop Tree becomes a solid stump');
  const ctx = { cropTreeId: 'F', competitorRanks: new Map(model.competitors.map((c) => [c.treeId, c.rank])), ...candidates, focalDbhCm: 34 };
  assert.deepEqual(['F', 'R2', 'OC', 'HB', 'PC', 'PH', 'LG', 'OR'].map((id) => T.inspectRoleOf(at(id), ctx)),
    ['focal', 'rival', 'crop', 'habitat', 'potentialCrop', 'potentialHabitat', 'large', 'ordinary']);
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1, ...candidates });
  const all = nodesOf(layer.group);
  const lineMat = (name) => all.find((o) => o.isLine && o.material.name === name)?.material;
  // Wave 2: candidate rims are solid (no dash), bright and unfilled (the footprint fill fades in to 0 opacity).
  const fillMat = (name) => all.find((o) => o.isMesh && o.material && o.material.name === name)?.material;
  for (const [role, hex] of [['potentialCrop', 'ffc23d'], ['potentialHabitat', '6fbf73']]) {
    const rim = lineMat('inspection-rim-' + role);
    assert.ok(rim && !rim.isLineDashedMaterial && rim.color.getHexString() === hex, role + ': solid bright rim #' + hex);
    const fill = fillMat('inspection-footprint-' + role);
    assert.ok(!fill || fill.opacity === 0, role + ': no fill inside the ring');
  }
  assert.ok(!lineMat('inspection-rim-large') && !layer.ringKeys.includes('large'), 'Crop hides large neighbours and their key');
  const normal = openLayer(stand);
  assert.ok(nodesOf(normal.group).some(o => o.material?.name === 'inspection-rim-large' && o.material.isLineDashedMaterial));
  normal.dispose();
  assert.ok(!lineMat('inspection-rim-ordinary'), 'Crop hides ordinary white neighbours');
  assert.equal(lineMat('inspection-rim-crop').color.getHexString(), 'f5d57a', 'gold rings for Crop Trees');
  const out = T.inspectOverlayMarkup({ items: layer.overlayItems(), project: projectFor(1920, 1080, 22), pxPerM: 22, viewport: VP1080, tagMode: 'hover' });
  const marker = (id) => out.markers.find((m) => m.treeId === id);
  for (const id of ['F', 'OC', 'OUTC']) assert.ok(marker(id) && marker(id).kind === 'crop' && marker(id).opacity === 1, id + ': solid gold marker, always shown');
  assert.equal(marker('HB').kind, 'habitat');
  assert.ok(marker('PC').opacity < 1 && marker('PH').opacity < 1, 'potential trees: quiet markers');
  assert.ok(!marker('OR') && !marker('LG'), 'ordinary and large trees carry no crown marker');
  assert.ok(/data-marker="potentialCrop"[^>]*/.test(out.markup) && /fill="none" stroke="#ffc23d"/.test(out.markup), 'potential Crop marker hollow, in the candidate ring colour');
  assert.equal(out.tags.length, 0, 'Hover mode with nothing hovered: no tags, the floor stays clear');
  layer.dispose();
});

check('a selected Crop Tree that is also ranked 1-5 keeps both its gold crown marker and its rival rank coding', () => {
  // The engine ranks every living tree within reach, retained Crop Trees included: here rival 1 is itself a selected Crop Tree.
  const rItems = items.map((t) => (t.treeId === 'R1' ? { ...t, isCrop: true } : t));
  const rModel = T.buildTurntableModel({ items: rItems, competition: report }, 'F');
  const stand = standFixture();
  const layer = T.createInspectionLayer({ model: rModel, groundAt: flatGround, sceneZ: (zM) => -zM, assetRecords: stand.assetRecords, modelFor: stand.modelFor,
    standBatches: stand.standBatches, blowUp: 1 });
  const r1 = layer.overlayItems().find((it) => it.treeId === 'R1');
  assert.ok(r1.role === 'rival' && r1.rank === 1 && r1.strength === 'Strong');
  const out = T.inspectOverlayMarkup({ items: layer.overlayItems(), project: projectFor(1920, 1080, 22), pxPerM: 22, viewport: VP1080, tagMode: 'ranked' });
  assert.deepEqual(out.markers.filter((m) => m.treeId === 'R1').map((m) => [m.kind, m.opacity]), [['crop', 1]], 'its solid gold crown marker stays');
  assert.equal((out.markup.match(/data-marker="crop"/g) || []).length, 4, 'F, OC, OUTC and the ranked R1 all carry the gold marker');
  assert.match(out.markup, /data-dial="1"/);
  assert.equal(out.tags.find((t) => t.id === 'R1').spec.text, '① 17% · ▲ · 45cm ◆', 'its pill keeps the rank dial and shows the gold ◆');
  assert.equal(T.inspectReadoutLines(r1, true)[0], 'R1 · Sitka spruce · Rival 1 · Strong · Selected Crop Tree');
  assert.ok(T.inspectionTreeSets(rModel).solid.has('R1'), 'drawn solid');
  layer.dispose();
});

// ---- Patch blow-up -----------------------------------------------------------------------------------------------------------
check('patch blow-up: exactly 1.65x in the core (explicit factor), continuous and increasing through the 9.5 m edge, true at and beyond it', () => {
  assert.equal(T.DEFAULT_BLOW_UP, 1, 'the default inspection spread is 1x');
  assert.equal(model.neighbourRadiusM, 8);
  const e = T.blowUpEdgesOf(T.buildTurntableModel({ items, competition: report }, 'F', { neighbourRadiusM: 9.5 }), 1.65);
  // Expected values worked out by hand: the core runs to 0.75 x 9.5 = 7.125 m drawn (7.125 / 1.65 = 4.3182 m true), then a
  // straight line back to 9.5 m drawn at 9.5 m true; beyond that nothing moves.
  for (const [d, want] of [[0.5, 0.825], [2, 3.3], [4, 6.6], [4.3182, 7.125], [7, 8.3542], [9, 9.2708], [9.5, 9.5], [10, 10], [11, 11]]) {
    assert.ok(near(T.blownUpDistanceM(d, e), want, 1e-3), d + ' m -> ' + want + ' m (got ' + T.blownUpDistanceM(d, e) + ')');
  }
  // The independent review's probe: collinear stems at 9.50, 10.00 and 11.00 m once drew at 11, 10 and 11 m. Now they keep
  // their order and spacing, and a stem just inside the edge never reaches the unmoved stem just outside it.
  assert.deepEqual([9.5, 10, 11].map((d) => Number(T.blownUpDistanceM(d, e).toFixed(4))), [9.5, 10, 11]);
  assert.ok(T.blownUpDistanceM(9.4, e) < 9.5 && T.blownUpDistanceM(9.4, e) > 9.4);
  let prev = 0;
  for (let i = 1; i <= 1400; i += 1) {
    const v = T.blownUpDistanceM(i / 100, e);
    assert.ok(v > prev, 'always increasing at ' + i / 100 + ' m');
    prev = v;
  }
  for (const d of [4.3182, 9.5]) assert.ok(Math.abs(T.blownUpDistanceM(d + 1e-6, e) - T.blownUpDistanceM(d - 1e-6, e)) < 1e-4, 'no jump at ' + d + ' m');
  assert.equal(T.blownUpDistanceM(3, T.blowUpEdgesOf(model, 1)), 3, '1.0x: true positions');
  const p = T.blowUpPoint(C.x + 2, C.z + 1, C, e);
  assert.ok(near(Math.atan2(p.zM - C.z, p.xM - C.x), Math.atan2(1, 2)), 'direction from the Crop Tree kept');
});

check('layer at 1.65x: inspected trees drawn at their blown-up places with true-position marks; other trees untouched', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65 });
  const pl = T.blowUpPlacements(model, 1.65);
  const xs = [];
  for (const m of nodesOf(layer.group).filter((o) => o.isInstancedMesh && o.renderOrder === 0)) {
    for (let i = 0; i < m.count; i += 1) {
      const e = m.instanceMatrix.array;
      xs.push([e[i * 16 + 12], e[i * 16 + 14]]);
    }
  }
  const has = (x, z) => xs.some(([a, b]) => near(a, x, 1e-4) && near(b, z, 1e-4));
  const r1 = pl.get('R1');
  assert.ok(has(r1.xM, -r1.zM) && !has(at('R1').xM, -at('R1').zM), 'rival 1 drawn at its blown-up place, not its true place');
  assert.ok(near(r1.xM - C.x, 2 * 1.65), 'rival 1 is 2 m out: drawn 3.3 m out');
  assert.ok(has(at('F').xM, -at('F').zM) && layer.shiftOf('F') === null, 'the Crop Tree stays put');
  const s = layer.shiftOf('R1');
  assert.ok(near(s.dx, r1.xM - at('R1').xM) && near(s.dz, -(r1.zM - at('R1').zM)), 'scene shift of a moved tree');
  const moved = [...pl.values()].filter((p) => p.movedM > 0.05).length;
  assert.equal(layer.stats().clarity.trueMarks, moved, 'one faint true-position mark per moved tree');
  assert.equal(layer.stats().clarity.movedTrees, moved);
  // Trees in the way (beyond the radius) keep their true place; so do the outer floor rings and the racks.
  layer.setFaded(new Set(['FAR']));
  assert.ok(layer.coveredTreeIds().has('FAR') && !layer.shiftOf('FAR') && !layer.stats().ghostTrees, 'blockers hidden in place');
  assert.ok(!pl.has('OUTC') && !pl.has('FAR'), 'only the inspected trees have a blown-up place');
  layer.dispose();
});

// ---- Crown outlines from any camera angle; click / hover on the crown drawn under the pointer --------------------------------
check('projected crown hulls stay round overhead and follow the view angle', () => {
  const k = 20;
  const sitka = { treeId: 'S', label: 'S', role: 'rival', rank: 1, strength: 'Strong', x: 50, y: 0, z: -50, heightM: 20, crownBaseM: 6, radiusM: 2, conifer: true, dbhCm: 30 };
  const oak = { ...sitka, treeId: 'O', label: 'O', rank: 2, strength: 'Moderate', conifer: false, x: 62 };
  const low = { ...sitka, treeId: 'L', label: 'L', rank: 4, strength: 'Low', x: 38 };
  const drawn = (polar) => crownHulls(T.inspectOverlayMarkup({ items: [sitka, oak, low], project: orthoCamera(polar, 1600, 900, k), pxPerM: k, viewport: VP1080, tagMode: 'hover' }));
  const overhead = drawn(0);
  for (const id of ['S', 'O', 'L']) {
    const b = bboxOf(overhead.get(id));
    // From above the crown is its 2 m radius: an 80 px ring across and down (the old side profile collapsed to a wedge).
    assert.ok(near(b.w, 80, 1.5) && near(b.h, 80, 1.5), id + ' overhead: ' + b.w.toFixed(1) + ' x ' + b.h.toFixed(1) + ' px');
  }
  const side = drawn(90);
  const s90 = bboxOf(side.get('S'));
  assert.ok(near(s90.w, 80, 1.5) && near(s90.h, (20 - 5.6) * k, 1.5), 'side view: the Sitka cone from its underside to its top');
  const o90 = bboxOf(side.get('O'));
  assert.ok(near(o90.h, (20 - 6) * k, 1.5) && near(o90.w, 80, 1.5), 'side view: the broadleaf crown from crown base to top, not a 4 px sliver');
  const s50 = bboxOf(drawn(50).get('S'));
  assert.ok(s50.h > 80 && s50.h < s90.h, 'at the default 50 degree view the outline sits between the two');
  const markup = T.inspectOverlayMarkup({ items: [sitka, oak, low], project: orthoCamera(0, 1600, 900, k), pxPerM: k, viewport: VP1080, tagMode: 'ranked' }).markup;
  for (const turn of [1, 0.5, 0.25]) assert.ok(markup.includes('data-dial="' + turn + '"'));
  assert.ok(!/ Q/.test(markup), 'no wedge curve');
});

check('asset crowns: the outline follows the drawn crown (a stretched crown stays stretched from above)', () => {
  const stand = standFixture();
  // Rival 1's drawn crown is stretched 1.5x across and 0.75x deep (as an elliptical Pass 5 crown matrix would be).
  const stretched = stand.assetRecords.map((r) => (r.treeId === 'R1' ? { ...r, crownMatrix: new Matrix4().makeTranslation(at('R1').xM, 8, -at('R1').zM)
    .multiply(new Matrix4().makeScale(1.5, 1, 0.75)).toArray() } : r));
  const layer = openLayer({ ...stand, assetRecords: stretched }, { blowUp: 1 });
  const item = layer.overlayItems().find((it) => it.treeId === 'R1');
  assert.ok(Array.isArray(item.crownPoints) && item.crownPoints.length >= 24, 'sampled from the drawn crown geometry');
  assert.equal(layer.overlayItems().find((it) => it.treeId === 'R3').crownPoints, null, 'a procedural tree uses its recorded size');
  const b = bboxOf(crownHulls(T.inspectOverlayMarkup({ items: layer.overlayItems(), project: orthoCamera(0, 1600, 900, 20), pxPerM: 20, viewport: VP1080 })).get('R1'));
  // The fixture crown is a 2 m box: 3 m x 1.5 m once stretched, so 60 x 30 px from above.
  assert.ok(near(b.w, 60, 0.5) && near(b.h, 30, 0.5), 'overhead outline ' + b.w + ' x ' + b.h + ' px');
  layer.dispose();
});

check('click / hover pick the crown drawn under the pointer: silhouette, crown top, stem, nearest of overlapping crowns', () => {
  // Two broadleaf rivals seen at 50 degrees: B1 in front (2 m towards the viewer), the taller B2 behind it and 1 m to the side,
  // so their crowns overlap on screen. Click points come from this file's own camera, never from the hit-test's output.
  const cam = orthoCamera(50, 1600, 900, 20);
  const b1 = { treeId: 'B1', label: 'B1', role: 'rival', rank: 1, strength: 'Strong', x: 50, y: 0, z: -52, heightM: 16, crownBaseM: 6, radiusM: 2.5, conifer: false, dbhCm: 40 };
  const b2 = { ...b1, treeId: 'B2', label: 'B2', rank: 2, strength: 'Moderate', x: 51, z: -49, heightM: 19 };
  const ghost = { ...b1, treeId: 'N1', label: 'N1', role: 'ordinary', rank: null, strength: null, x: 51, z: -50, heightM: 19.5 }; // see-through, between B1 and B2, over B2's top
  const out = T.inspectOverlayMarkup({ items: [b1, b2, ghost], project: cam, pxPerM: 20, viewport: VP1080 });
  const rims = crownHulls(out);
  const pick = (pt, opts) => T.nearestTreeAt(out.targets, pt.x, pt.y, opts);
  const front = cam(50, 11, -52); // B1's crown middle: inside both drawn crowns
  assert.ok(insidePolygon(rims.get('B1'), front.x, front.y) && insidePolygon(rims.get('B2'), front.x, front.y), 'the crowns overlap here');
  assert.equal(pick(front, { solidOnly: true }), 'B1', 'overlap: the nearer crown wins');
  const nearB2Stem = { x: front.x + 18, y: front.y }; // inside B1, 2 px from B2's stem line (the old band test chose B2 here)
  assert.equal(pick(nearB2Stem, { solidOnly: true }), 'B1');
  const b2Top = cam(51, 18.4, -49); // inside B2's crown, above B1's
  assert.ok(insidePolygon(rims.get('B2'), b2Top.x, b2Top.y) && !insidePolygon(rims.get('B1'), b2Top.x, b2Top.y));
  assert.equal(pick(b2Top, { solidOnly: true }), 'B2', 'B2 where only B2 is drawn');
  assert.equal(pick(b2Top), 'B2', 'hover over the see-through neighbour\'s crown names the rival drawn there (neighbours hover only on their floor disc)');
  const n1Disc = cam(51, 0.07, -50);
  assert.equal(pick(n1Disc), 'N1', 'the pointer on N1\'s floor disc hovers N1');
  const aboveTop = cam(51, 20.6, -49); // on B2's stem line, 1.6 m above its crown top: outside the drawn crown
  assert.equal(pick(aboveTop, { solidOnly: true }), null, 'nothing above the drawn crown top');
  const stem = cam(50, 3, -52); // B1's bare stem, below its crown
  assert.equal(pick(stem, { solidOnly: true }), 'B1', 'the bare stem picks its tree');
  assert.equal(pick({ x: front.x + 200, y: front.y }, { solidOnly: true }), null, 'empty ground picks nothing');
});

// ---- Repair 2 (review R2-1): the surface drawn under the pointer, not the nearest crown middle, takes the click ------------
// Every expectation below comes from a real Three.js Raycaster cast against actual meshes of the crowns and stems (the
// visible object is the first one the camera's line of sight meets), never from the picking code's own numbers.
const R2 = (() => {
  const a = (50 * Math.PI) / 180;
  const cp = Math.cos(a);
  const sp = Math.sin(a);
  const toCam = new Vector3(0, cp, sp); // towards the camera, 50 degrees from vertical
  // The reviewer's camera: view pixels and a depth (smaller is nearer).
  const project = (x, y, z) => ({ x: 500 + x * 20, y: 500 - (y * sp - z * cp) * 20, depth: -(y * cp + z * sp) / 100 });
  // The camera's line of sight through view pixel (sx, sy), inverted by hand from project above.
  const sightFrom = (sx, sy) => {
    const q = (500 - sy) / 20;
    return new Raycaster(new Vector3((sx - 500) / 20, q * sp, -q * cp).addScaledVector(toCam, 60), toCam.clone().negate());
  };
  const pointsOf = (geometry, mesh) => {
    const pos = geometry.getAttribute('position');
    const v = new Vector3();
    const pts = [];
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      pts.push(v.x, v.y, v.z);
    }
    return pts;
  };
  // A solid spherical crown (radius rad, centre c) as an actual mesh plus the overlay item for it; withPoints: through the
  // asset crownPoints path (the mesh's own vertices), else through the recorded-size path.
  const sphereCrown = (id, rad, c, rank, withPoints, role = 'rival') => {
    const geometry = new SphereGeometry(rad, 48, 24);
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    mesh.position.copy(c);
    mesh.updateMatrixWorld();
    mesh.userData.id = id;
    const item = { treeId: id, label: id, role, rank, strength: role === 'rival' ? 'Strong' : null, x: c.x, y: 0, z: c.z, heightM: c.y + rad,
      crownBaseM: c.y - rad, radiusM: rad, dbhCm: 40, conifer: false, crownPoints: withPoints ? pointsOf(geometry, mesh) : null };
    return { mesh, item };
  };
  const visible = (ray, meshes) => {
    const hits = ray.intersectObjects(meshes, false);
    return hits.length > 0 ? hits[0].object.userData.id : null;
  };
  return { cp, sp, toCam, project, sightFrom, pointsOf, sphereCrown, visible };
})();

check('R2-1 (a): a big crown in front beats a small crown whose middle is nearer (reviewer case, checked with a real Raycaster)', () => {
  const A0 = new Vector3(0, 10, 0);
  for (const withPoints of [true, false]) {
    const how = withPoints ? 'asset crownPoints' : 'recorded size';
    const A = R2.sphereCrown('A-visible-oak', 2, A0, 1, withPoints);
    const B = R2.sphereCrown('B-hidden-beech', 1, A0.clone().addScaledVector(R2.toCam, 0.5), 2, withPoints);
    const out = T.inspectOverlayMarkup({ items: [A.item, B.item], project: R2.project, pxPerM: 20, viewport: { width: 1280, height: 720 } });
    const p = R2.project(A0.x, A0.y, A0.z);
    assert.equal(R2.visible(R2.sightFrom(p.x, p.y), [A.mesh, B.mesh]), 'A-visible-oak', how + ': the Raycaster sees A at its projected centre');
    const tB = out.targets.find((t) => t.treeId === 'B-hidden-beech');
    const tA = out.targets.find((t) => t.treeId === 'A-visible-oak');
    assert.ok(tB.depth < tA.depth, how + ': fixture check: B\'s crown middle IS nearer the camera (the old rule chose B)');
    assert.equal(T.nearestTreeAt(out.targets, p.x, p.y, { solidOnly: true }), 'A-visible-oak', how + ': the click selects the visible foreground crown A');
    assert.equal(T.nearestTreeAt(out.targets, p.x, p.y), 'A-visible-oak', how + ': hover names A too');
    // Mirror: B moved 1.5 m towards the camera, so its near surface (2.5 m) is now in front of A's (2 m).
    const Bf = R2.sphereCrown('B-front', 1, A0.clone().addScaledVector(R2.toCam, 1.5), 2, withPoints);
    const out2 = T.inspectOverlayMarkup({ items: [A.item, Bf.item], project: R2.project, pxPerM: 20, viewport: { width: 1280, height: 720 } });
    assert.equal(R2.visible(R2.sightFrom(p.x, p.y), [A.mesh, Bf.mesh]), 'B-front');
    assert.equal(T.nearestTreeAt(out2.targets, p.x, p.y, { solidOnly: true }), 'B-front', how + ': a smaller crown really in front still wins');
    // Sweep every 2 px where both crowns are drawn and the Raycaster meets both: the pick is always the Raycaster's visible
    // crown (pixels where the two surfaces lie within 0.1 m of each other are left out: there the mesh facets decide).
    let compared = 0;
    const mismatches = [];
    for (let sx = 470; sx <= 530; sx += 2) {
      for (let sy = 300; sy <= 400; sy += 2) {
        const ray = R2.sightFrom(sx, sy);
        const hA = ray.intersectObject(A.mesh, false)[0];
        const hB = ray.intersectObject(B.mesh, false)[0];
        if (!hA || !hB || Math.abs(hA.distance - hB.distance) < 0.1) continue;
        compared += 1;
        const want = hA.distance < hB.distance ? 'A-visible-oak' : 'B-hidden-beech';
        const got = T.nearestTreeAt(out.targets, sx, sy, { solidOnly: true });
        if (got !== want) mismatches.push([sx, sy, want, got]);
      }
    }
    assert.ok(compared >= 200, how + ': sweep compared ' + compared + ' overlap pixels');
    assert.deepEqual(mismatches, [], how + ': pick = Raycaster at every compared pixel');
  }
});

check('R2-1 (a): the same with the stand view\'s own projection (a real OrthographicCamera, as adapter.js projects)', () => {
  // adapter.js projects with camera.project (normalised device depth). The Raycaster casts from that same camera.
  const camera = new OrthographicCamera(-30, 30, 20, -20, -400, 1600);
  camera.zoom = 2.5;
  camera.position.set(0, 10, 0).addScaledVector(new Vector3(0.3, R2.cp, R2.sp).normalize(), 120);
  camera.lookAt(0, 10, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const w = 1280;
  const h = 720;
  const v = new Vector3();
  const project = (x, y, z) => {
    v.set(x, y, z).project(camera);
    return { x: (v.x + 1) * 0.5 * w, y: (1 - v.y) * 0.5 * h, depth: v.z };
  };
  const toCam = camera.position.clone().sub(new Vector3(0, 10, 0)).normalize();
  const A0 = new Vector3(0, 10, 0);
  const A = R2.sphereCrown('A', 2, A0, 1, true);
  const B = R2.sphereCrown('B', 1, A0.clone().addScaledVector(toCam, 0.5), 2, true);
  const out = T.inspectOverlayMarkup({ items: [A.item, B.item], project, pxPerM: 20, viewport: { width: w, height: h } });
  const ray = new Raycaster();
  let compared = 0;
  const mismatches = [];
  const c = project(0, 10, 0);
  for (let sx = c.x - 60; sx <= c.x + 60; sx += 5) {
    for (let sy = c.y - 60; sy <= c.y + 60; sy += 5) {
      ray.setFromCamera(new Vector2((sx / w) * 2 - 1, 1 - (sy / h) * 2), camera);
      const hA = ray.intersectObject(A.mesh, false)[0];
      const hB = ray.intersectObject(B.mesh, false)[0];
      if (!hA || !hB || Math.abs(hA.distance - hB.distance) < 0.1) continue;
      compared += 1;
      const want = hA.distance < hB.distance ? 'A' : 'B';
      const got = T.nearestTreeAt(out.targets, sx, sy, { solidOnly: true });
      if (got !== want) mismatches.push([sx, sy, want, got]);
    }
  }
  assert.ok(compared >= 50, 'compared ' + compared + ' overlap pixels');
  assert.deepEqual(mismatches, [], 'pick = Raycaster from the real camera');
  ray.setFromCamera(new Vector2((c.x / w) * 2 - 1, 1 - (c.y / h) * 2), camera);
  assert.equal(ray.intersectObjects([A.mesh, B.mesh], false)[0].object.userData.id, 'A');
  assert.equal(T.nearestTreeAt(out.targets, c.x, c.y, { solidOnly: true }), 'A', 'A at its projected centre');
});

check('R2-1 (a): conifer cones (recorded size): a tall cone behind never steals the click from the shorter cone in front', () => {
  // A tall Sitka-like cone 2 m further back (its crown middle is higher, so nearer the 50 degree camera) and a shorter cone in
  // front of it: pick = Raycaster against actual cone meshes wherever both are met.
  const cone = (id, x, z, base, top, r) => {
    const mesh = new Mesh(new ConeGeometry(r, top - base, 64, 1), new MeshBasicMaterial());
    mesh.position.set(x, (base + top) / 2, z);
    mesh.updateMatrixWorld();
    mesh.userData.id = id;
    return { mesh, item: { treeId: id, label: id, role: 'rival', rank: 1, strength: 'Strong', x, y: 0, z, heightM: top, crownBaseM: base, radiusM: r, dbhCm: 40, conifer: true } };
  };
  const A = cone('A-tall-behind', 0, -2, 5, 24, 2.4);
  const B = cone('B-front', -1, 1, 6, 15, 2.0);
  const out = T.inspectOverlayMarkup({ items: [A.item, B.item], project: R2.project, pxPerM: 20, viewport: { width: 1280, height: 720 } });
  assert.ok(out.targets[0].depth < out.targets[1].depth, 'fixture check: the tall cone\'s middle IS nearer the camera (the old rule chose it)');
  let compared = 0;
  const mismatches = [];
  for (let sx = 380; sx <= 620; sx += 3) {
    for (let sy = 100; sy <= 500; sy += 3) {
      const ray = R2.sightFrom(sx, sy);
      const hA = ray.intersectObject(A.mesh, false)[0];
      const hB = ray.intersectObject(B.mesh, false)[0];
      if (!hA || !hB || Math.abs(hA.distance - hB.distance) < 0.15) continue;
      compared += 1;
      const want = hA.distance < hB.distance ? 'A-tall-behind' : 'B-front';
      const got = T.nearestTreeAt(out.targets, sx, sy, { solidOnly: true });
      if (got !== want) mismatches.push([sx, sy, want, got]);
    }
  }
  assert.ok(compared >= 400, 'compared ' + compared + ' overlap pixels');
  assert.deepEqual(mismatches, [], 'pick = Raycaster at every compared pixel');
});

check('R2-1 (b): box-shaped asset crowns: the near face in front wins over the nearer box middle (real Raycaster)', () => {
  const box = (id, size, centre, rank) => {
    const geometry = new BoxGeometry(...size);
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    mesh.position.set(...centre);
    mesh.updateMatrixWorld();
    mesh.userData.id = id;
    return { mesh, item: { treeId: id, label: id, role: 'rival', rank, strength: 'Strong', x: centre[0], y: 0, z: centre[2], heightM: centre[1] + size[1] / 2,
      crownBaseM: centre[1] - size[1] / 2, radiusM: size[0] / 2, dbhCm: 40, conifer: false, crownPoints: R2.pointsOf(geometry, mesh) } };
  };
  // Reviewer fixture: A centre z = 2, 4 m deep (front face z = 4); B centre z = 3, 1 m deep (front face z = 3.5). B pokes out
  // to the side of A, so both are drawn at the click and B also has a part of its own.
  const A = box('A-visible-front', [4, 4, 4], [0, 10, 2], 1);
  const B = box('B-centre-nearer', [3, 1, 1], [2.5, 10, 3], 2);
  // Camera level, looking along -z from the +z side (front faces z = 4 / 3.5 face it).
  const level = (x, y, z) => ({ x: 500 + x * 20, y: 500 - y * 20, depth: -z / 100 });
  const outLevel = T.inspectOverlayMarkup({ items: [A.item, B.item], project: level, pxPerM: 20, viewport: { width: 1280, height: 720 } });
  const levelRay = (x, y) => new Raycaster(new Vector3(x, y, 60), new Vector3(0, 0, -1));
  for (const [x, y] of [[1.5, 10], [1.1, 9.7], [1.9, 10.4]]) {
    const p = level(x, y, 0);
    const want = R2.visible(levelRay(x, y), [A.mesh, B.mesh]);
    assert.equal(want, 'A-visible-front', 'the Raycaster sees A\'s front face at (' + x + ', ' + y + ')');
    assert.equal(T.nearestTreeAt(outLevel.targets, p.x, p.y, { solidOnly: true }), 'A-visible-front', 'click at (' + x + ', ' + y + ') selects A');
  }
  const tA = outLevel.targets.find((t) => t.treeId === 'A-visible-front');
  const tB = outLevel.targets.find((t) => t.treeId === 'B-centre-nearer');
  assert.ok(tB.depth < tA.depth, 'fixture check: B\'s middle IS nearer the camera (the old rule chose B)');
  const own = level(3.2, 10, 0);
  assert.equal(R2.visible(levelRay(3.2, 10), [A.mesh, B.mesh]), 'B-centre-nearer');
  assert.equal(T.nearestTreeAt(outLevel.targets, own.x, own.y, { solidOnly: true }), 'B-centre-nearer', 'B\'s own part still picks B');
  // The same boxes from the reviewer's 50 degree camera: pick = Raycaster wherever both boxes are met.
  const out50 = T.inspectOverlayMarkup({ items: [A.item, B.item], project: R2.project, pxPerM: 20, viewport: { width: 1280, height: 720 } });
  let compared = 0;
  const mismatches = [];
  for (let sx = 440; sx <= 600; sx += 4) {
    for (let sy = 240; sy <= 460; sy += 4) {
      const ray = R2.sightFrom(sx, sy);
      const hA = ray.intersectObject(A.mesh, false)[0];
      const hB = ray.intersectObject(B.mesh, false)[0];
      if (!hA || !hB || Math.abs(hA.distance - hB.distance) < 0.02) continue;
      compared += 1;
      const want = hA.distance < hB.distance ? 'A-visible-front' : 'B-centre-nearer';
      const got = T.nearestTreeAt(out50.targets, sx, sy, { solidOnly: true });
      if (got !== want) mismatches.push([sx, sy, want, got]);
    }
  }
  assert.ok(compared >= 40, '50 degrees: compared ' + compared + ' overlap pixels');
  assert.deepEqual(mismatches, [], '50 degrees: pick = Raycaster at every compared pixel');
});

check('R2-1 (c): a stem in front of a crown takes the click; a stem behind a crown does not (real Raycaster)', () => {
  const A0 = new Vector3(0, 10, 0);
  const R = R2.sphereCrown('R-crown', 2, A0, 1, false);
  // Rival S: a tall bare stem (crown base cb, DBH 50 cm) and a small crown above it, at (0.5, z).
  const stemTree = (id, z, cb, heightM) => {
    const r = 0.25;
    const geometry = new CylinderGeometry(r, r, cb, 24);
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    mesh.position.set(0.5, cb / 2, z);
    mesh.updateMatrixWorld();
    mesh.userData.id = id;
    return { mesh, item: { treeId: id, label: id, role: 'rival', rank: 2, strength: 'Moderate', x: 0.5, y: 0, z, heightM, crownBaseM: cb, radiusM: 0.8,
      dbhCm: 50, conifer: false, crownPoints: null } };
  };
  // In front: S stands 3 m nearer the viewer; the pointer is on its stem where the stem is drawn across R's crown.
  const Sf = stemTree('S-stem-front', 3, 12, 14);
  // Behind: S stands 3 m further away; its stem shows on screen across R's crown, but R's crown hides it.
  const Sb = stemTree('S-stem-behind', -3, 13, 16);
  for (const [S, heightOnStem, want] of [[Sf, 11, 'S-stem-front'], [Sb, 7.3, 'R-crown']]) {
    const out = T.inspectOverlayMarkup({ items: [R.item, S.item], project: R2.project, pxPerM: 20, viewport: { width: 1280, height: 720 } });
    const p = R2.project(0.5, heightOnStem, S.item.z);
    const tR = out.targets.find((t) => t.treeId === 'R-crown');
    const tS = out.targets.find((t) => t.treeId === S.item.treeId);
    assert.ok(insidePolygon(tR.hull, p.x, p.y), S.item.treeId + ': the pointer is inside R\'s drawn crown');
    assert.ok(!insidePolygon(tS.hull, p.x, p.y), S.item.treeId + ': and on S\'s bare stem, below S\'s crown');
    assert.equal(R2.visible(R2.sightFrom(p.x, p.y), [R.mesh, S.mesh]), want, S.item.treeId + ': Raycaster sees ' + want);
    assert.equal(T.nearestTreeAt(out.targets, p.x, p.y, { solidOnly: true }), want, S.item.treeId + ': the click selects ' + want);
  }
});

check('R2-1 (d): see-through neighbours never take a click even when drawn in front; centre-agreeing overlaps unchanged', () => {
  const A0 = new Vector3(0, 10, 0);
  const A = R2.sphereCrown('A', 2, A0, 1, true);
  const ghost = R2.sphereCrown('G-ordinary', 2.5, A0.clone().addScaledVector(R2.toCam, 3), null, false, 'ordinary');
  const B = R2.sphereCrown('B', 1, A0.clone().addScaledVector(R2.toCam, -2), 2, true); // wholly behind A: centre and surface agree
  const out = T.inspectOverlayMarkup({ items: [A.item, ghost.item, B.item], project: R2.project, pxPerM: 20, viewport: { width: 1280, height: 720 } });
  const p = R2.project(A0.x, A0.y, A0.z);
  assert.equal(R2.visible(R2.sightFrom(p.x, p.y), [A.mesh, ghost.mesh, B.mesh]), 'G-ordinary', 'the see-through neighbour is in front');
  assert.notEqual(T.nearestTreeAt(out.targets, p.x, p.y), 'G-ordinary', 'a neighbour is never hovered on its crown (only on its floor disc)');
  const g = out.targets.find((t) => t.treeId === 'G-ordinary');
  assert.ok(g.floorDisc && g.crownShape === null && g.stem === null, 'the neighbour\'s only hover target is its floor disc');
  assert.equal(T.nearestTreeAt(out.targets, p.x, p.y, { solidOnly: true }), 'A', 'a click goes past it to the solid crown drawn behind (A, not B)');
  const hand = [{ treeId: 'X', solid: true, hull: [[0, 0], [10, 0], [10, 10], [0, 10]], depth: 0.2 }, { treeId: 'Y', solid: true, hull: [[0, 0], [10, 0], [10, 10], [0, 10]], depth: 0.1 }];
  assert.equal(T.nearestTreeAt(hand, 5, 5), 'Y', 'targets without a camera view keep the recorded depth rule');
});

// ---- Repair 3 (review R3-1 / R3-2): exact ray picking against the drawn shapes; stems verified -----------------------------
// The reviewer's camera and click: a real OrthographicCamera (-20, 20, 15, -15) over a 1200 x 900 view (30 px/m), deg degrees
// from vertical, looking at (0, 10, 0). Every expectation comes from a real Three.js Raycaster cast from that camera against
// actual meshes; the picking code's own numbers are never used as expectations.
const R3 = (() => {
  const W = 1200;
  const H = 900;
  const cameraAt = (deg) => {
    const a = (deg * Math.PI) / 180;
    const camera = new OrthographicCamera(-20, 20, 15, -15, 0.1, 500);
    camera.position.set(0, 10 + 80 * Math.cos(a), 80 * Math.sin(a));
    camera.lookAt(0, 10, 0);
    camera.updateMatrixWorld(true);
    const v = new Vector3();
    const project = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: ((v.x + 1) * W) / 2, y: ((1 - v.y) * H) / 2, depth: v.z };
    };
    return { camera, project };
  };
  const ray = new Raycaster();
  const hitsAt = (camera, x, y, meshes) => {
    ray.setFromCamera(new Vector2(x / (W / 2) - 1, 1 - y / (H / 2)), camera);
    return ray.intersectObjects(meshes, false);
  };
  // A crown mesh plus its overlay item. path: 'points' (asset crownPoints: the mesh's own vertices), 'mesh' (crownMesh: the
  // crown geometry and the matrix it is drawn with, as the inspection layer hands them over) or 'recorded' (recorded size).
  const crown = (id, geometry, centre, scale, path, extra = {}) => {
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    mesh.position.set(...centre);
    mesh.scale.set(...scale);
    mesh.updateMatrixWorld(true);
    mesh.userData.id = id;
    const item = { treeId: id, label: id, role: 'rival', rank: 1, strength: 'Strong', x: centre[0], y: 0, z: centre[2], dbhCm: 40,
      heightM: centre[1] + scale[1], crownBaseM: centre[1] - scale[1], radiusM: scale[0], conifer: false,
      crownPoints: path === 'recorded' ? null : R2.pointsOf(geometry, mesh), crownMesh: path === 'mesh' ? [{ geometry, matrix: mesh.matrixWorld.clone() }] : null, ...extra };
    return { mesh, item };
  };
  // The reviewer's rounded fixture: A, a 15.61 m conifer cone (hidden at the click), B, an 11.28 m broadleaf sphere (visible).
  const fixture = (aPath, bPath, bRole = 'rival') => ({
    A: crown('A-hidden-cone', new ConeGeometry(1, 2, 32), [-1.85, 11.17, -0.83], [2.54, 4.44, 2.54], aPath, { conifer: true, rank: 1 }),
    B: crown('B-visible-sphere', new SphereGeometry(1, 24, 16), [0.95, 8.41, -1.4], [2.87, 2.87, 2.87], bPath,
      { rank: 2, role: bRole, strength: bRole === 'rival' ? 'Strong' : null }),
  });
  const overlay = (list, project) => T.inspectOverlayMarkup({ items: list.map((c) => c.item), project, pxPerM: 30, viewport: { width: W, height: H, top: 0, bottom: 0 }, tagMode: 'hover' });
  return { W, H, cameraAt, hitsAt, crown, fixture, overlay };
})();

check('R3-1: the reviewer\'s hidden cone never takes the click through the visible broadleaf crown (every angle, every crown path)', () => {
  for (const deg of [0, 1, 5, 10, 20, 50]) {
    const { camera, project } = R3.cameraAt(deg);
    // At 50 degrees the reviewer's click (587.3, 438.1); at the other angles the same scene point (where the 50 degree ray
    // meets B), so the 11 x 11 pixel grid round it covers the same overlap.
    const anchor = deg === 50 ? { x: 587.3, y: 438.1 } : project(-0.4233, 10.5041, -0.0163);
    for (const [aPath, bPath] of [['points', 'points'], ['mesh', 'mesh'], ['points', 'recorded'], ['mesh', 'recorded']]) {
      const { A, B } = R3.fixture(aPath, bPath);
      const out = R3.overlay([A, B], project);
      const how = 'deg ' + deg + ', A ' + aPath + ', B ' + bPath;
      const hits = R3.hitsAt(camera, anchor.x, anchor.y, [A.mesh, B.mesh]);
      assert.deepEqual(hits.map((h) => h.object.userData.id), ['B-visible-sphere', 'A-hidden-cone'], how + ': the Raycaster meets B first, then A');
      assert.equal(T.nearestTreeAt(out.targets, anchor.x, anchor.y, { solidOnly: true }), 'B-visible-sphere', how + ': the click selects the visible B');
      let compared = 0;
      const wrong = [];
      for (let dx = -5; dx <= 5; dx += 1) {
        for (let dy = -5; dy <= 5; dy += 1) {
          const x = Math.round(anchor.x) + dx;
          const y = Math.round(anchor.y) + dy;
          const h = R3.hitsAt(camera, x, y, [A.mesh, B.mesh]);
          const hA = h.find((e) => e.object.userData.id === 'A-hidden-cone');
          const hB = h.find((e) => e.object.userData.id === 'B-visible-sphere');
          // Both crowns met; pixels where the two surfaces lie within 2 cm are left out (a recorded-size sphere is the
          // smooth ball the 24 x 16 mesh approximates: there its facets decide).
          if (!hA || !hB || (bPath === 'recorded' && Math.abs(hA.distance - hB.distance) < 0.02)) continue;
          compared += 1;
          const got = T.nearestTreeAt(out.targets, x, y, { solidOnly: true });
          if (got !== h[0].object.userData.id) wrong.push([x, y, h[0].object.userData.id, got]);
        }
      }
      assert.ok(compared >= 100, how + ': compared ' + compared + ' grid pixels');
      assert.deepEqual(wrong, [], how + ': pick = Raycaster at every compared grid pixel');
    }
  }
  // B as the inspected Crop Tree (focal) or a selected Crop Tree: the hidden rival behind it still never takes the click.
  const { camera, project } = R3.cameraAt(50);
  for (const role of ['focal', 'crop']) {
    for (const bPath of ['points', 'recorded']) {
      const { A, B } = R3.fixture('points', bPath, role);
      const out = R3.overlay([A, B], project);
      assert.equal(R3.hitsAt(camera, 587.3, 438.1, [A.mesh, B.mesh])[0].object.userData.id, 'B-visible-sphere');
      assert.equal(T.nearestTreeAt(out.targets, 587.3, 438.1, { solidOnly: true }), 'B-visible-sphere', role + ' (' + bPath + '): the visible ' + role + ' crown keeps the click');
    }
  }
});

check('R3-1: randomised overlapping crowns (sphere, ellipsoid, cone, box) and stems: pick = Raycaster away from the pointer slack', () => {
  // A fixed pseudo-random sweep (own generator). Counted as a failure: the Raycaster meets both crowns more than 0.1 m apart,
  // the pointer is more than 3 px inside both drawn rims and off both stem bands, and the pick names the other tree.
  let seed = 0x52332026;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const geometryOf = (kind) => (kind === 'cone' ? new ConeGeometry(1, 2, 32) : kind === 'box' ? new BoxGeometry(2, 2, 2) : new SphereGeometry(1, 24, 16));
  const distSeg = (x, y, s) => {
    const dx = s.x1 - s.x0;
    const dy = s.y1 - s.y0;
    const l = dx * dx + dy * dy;
    const t = l > 0 ? Math.max(0, Math.min(1, ((x - s.x0) * dx + (y - s.y0) * dy) / l)) : 0;
    return Math.hypot(x - s.x0 - t * dx, y - s.y0 - t * dy);
  };
  const rimGap = (hull, x, y) => Math.min(...hull.map((p, i) => distSeg(x, y, { x0: p[0], y0: p[1], x1: hull[(i + 1) % hull.length][0], y1: hull[(i + 1) % hull.length][1] })));
  const counts = { points: { tested: 0, interior: 0 }, mesh: { tested: 0, interior: 0 }, recorded: { tested: 0, interior: 0 } };
  const failures = [];
  for (const path of ['points', 'mesh', 'recorded']) {
    seed = 0x52332026;
    for (const deg of [2, 35, 60, 78]) {
      const { camera, project } = R3.cameraAt(deg);
      for (let L = 0; L < 12; L += 1) {
        const make = (id, kind, cx, cz) => {
          const r = 1 + rnd() * 2.4;
          const hh = kind === 'sphere' ? r : 2 + rnd() * 4;
          const cy = Math.max(7 + rnd() * 7, hh + 1.5);
          const p = kind === 'box' && path === 'recorded' ? 'points' : path; // a recorded broadleaf is an ellipsoid
          const c = R3.crown(id, geometryOf(kind), [cx, cy, cz], [r, hh, r], p, { conifer: kind === 'cone' });
          const stem = new Mesh(new CylinderGeometry(0.2, 0.2, cy - hh, 16), new MeshBasicMaterial());
          stem.position.set(cx, (cy - hh) / 2, cz);
          stem.updateMatrixWorld(true);
          stem.userData = { id, stem: true };
          return { ...c, stem };
        };
        const kinds = ['sphere', 'ellipsoid', 'cone', 'box'];
        const ax = -2 + rnd() * 4;
        const az = -2 + rnd() * 4;
        const ang = rnd() * Math.PI * 2;
        const dist = 1.2 + rnd() * 3;
        const A = make('A', kinds[L % 4], ax, az);
        const B = make('B', kinds[Math.floor(rnd() * 4)], ax + Math.cos(ang) * dist, az + Math.sin(ang) * dist);
        const out = R3.overlay([A, B], project);
        const tA = out.targets.find((t) => t.treeId === 'A');
        const tB = out.targets.find((t) => t.treeId === 'B');
        const xs = [...tA.hull, ...tB.hull].map((p) => p[0]);
        const ys = [...tA.hull, ...tB.hull].map((p) => p[1]);
        for (let q = 0; q < 60; q += 1) {
          const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs));
          const y = Math.min(...ys) + rnd() * (Math.max(...ys) - Math.min(...ys));
          counts[path].tested += 1;
          const hits = R3.hitsAt(camera, x, y, [A.mesh, B.mesh, A.stem, B.stem]);
          const hA = hits.find((h) => h.object.userData.id === 'A' && !h.object.userData.stem);
          const hB = hits.find((h) => h.object.userData.id === 'B' && !h.object.userData.stem);
          if (!hA || !hB || hits[0].object.userData.stem || Math.abs(hA.distance - hB.distance) <= 0.1) continue;
          if (rimGap(tA.hull, x, y) <= 3 || rimGap(tB.hull, x, y) <= 3 || [tA, tB].some((t) => distSeg(x, y, t.stem) <= t.stem.halfPx)) continue;
          const got = T.nearestTreeAt(out.targets, x, y, { solidOnly: true });
          if (got !== hits[0].object.userData.id) {
            counts[path].interior += 1;
            failures.push({ path, deg, L, x, y, want: hits[0].object.userData.id, got });
          }
        }
      }
    }
  }
  for (const path of Object.keys(counts)) assert.ok(counts[path].tested === 2880, path + ': ' + counts[path].tested + ' pointer positions');
  assert.deepEqual(failures, [], 'no interior mismatch on any crown path: ' + JSON.stringify(counts));
});

check('R3-1: a drawn crown mesh is used as drawn (its triangles), not its outline: the crown behind shows through a ring crown', () => {
  // A ring-shaped crown A (a flat torus) over a sphere crown B: through the hole the camera sees B. Only the actual triangles
  // know about the hole; the convex hull of A's points (its outline) would cover it. A's stem stands under the ring itself
  // (x = 2.2), so it is not in the hole either; it is met by the Raycaster too.
  const { camera, project } = R3.cameraAt(10);
  const ring = new TorusGeometry(2.2, 0.6, 16, 48);
  const A = R3.crown('A-ring', ring, [0, 13, 0], [1, 1, 1], 'mesh', { x: 2.2, radiusM: 2.8, heightM: 13.6, crownBaseM: 12.4 });
  const aStem = new Mesh(new CylinderGeometry(0.2, 0.2, 12.4, 16), new MeshBasicMaterial());
  aStem.position.set(2.2, 6.2, 0);
  aStem.updateMatrixWorld(true);
  aStem.userData.id = 'A-ring';
  A.mesh.rotation.x = Math.PI / 2;
  A.mesh.updateMatrixWorld(true);
  A.item.crownPoints = R2.pointsOf(ring, A.mesh);
  A.item.crownMesh = [{ geometry: ring, matrix: A.mesh.matrixWorld.clone() }];
  const B = R3.crown('B-below', new SphereGeometry(1, 32, 16), [0.3, 9, -0.6], [1.6, 1.6, 1.6], 'mesh', { rank: 2 });
  const hole = project(0, 13, 0);
  assert.equal(R3.hitsAt(camera, hole.x, hole.y, [A.mesh, aStem, B.mesh])[0].object.userData.id, 'B-below', 'the Raycaster sees B through the hole');
  const out = R3.overlay([A, B], project);
  assert.equal(T.nearestTreeAt(out.targets, hole.x, hole.y, { solidOnly: true }), 'B-below', 'the click selects B through the hole of A');
  const onRing = project(2.2, 13, 0);
  assert.equal(R3.hitsAt(camera, onRing.x, onRing.y, [A.mesh, aStem, B.mesh])[0].object.userData.id, 'A-ring');
  assert.equal(T.nearestTreeAt(out.targets, onRing.x, onRing.y, { solidOnly: true }), 'A-ring', 'on the ring itself A is picked');
  const hullOnly = R3.overlay([{ item: { ...A.item, crownMesh: null } }, B], project);
  assert.equal(T.nearestTreeAt(hullOnly.targets, hole.x, hole.y, { solidOnly: true }), 'A-ring', 'fixture check: from its points alone (the outline hull) A covers the hole');
});

check('a second crown primitive in front of a rival wins even when the first is behind it', () => {
  const { camera, project } = R3.cameraAt(0);
  const part = (id, y) => R3.crown(id, new BoxGeometry(4, 2, 4), [0, y, 0], [1, 1, 1], 'mesh');
  const lower = part('A', 7);
  const upper = part('A', 15);
  const rival = part('B', 11);
  lower.item.crownMesh.push(...upper.item.crownMesh);
  lower.item.crownPoints.push(...upper.item.crownPoints);
  lower.item.heightM = upper.item.heightM;

  // Aim off both stems. The independent ray meets all three boxes, with B between A's two parts.
  const { x, y } = project(1, 15, 0.5);
  const hits = R3.hitsAt(camera, x, y, [lower.mesh, upper.mesh, rival.mesh]);
  assert.deepEqual(hits.map((hit) => hit.object.uuid), [upper.mesh.uuid, rival.mesh.uuid, lower.mesh.uuid]);
  const out = R3.overlay([lower, rival], project);
  assert.equal(T.nearestTreeAt(out.targets, x, y, { solidOnly: true }), 'A', 'the second crown primitive must beat rival B');
});

check('R3-1: the inspection layer hands picking the drawn crown triangles (asset and procedural crowns), never the trunk', () => {
  const stand = standFixture();
  const procCrown = new InstancedMesh(new SphereGeometry(1, 12, 8), new MeshLambertMaterial({ name: 'crown-broadleaf' }), 1);
  procCrown.name = 'crown:broadleaf:0';
  procCrown.userData = { hitKind: 'tree', lookup: [{ treeId: 'R3' }] };
  procCrown.setMatrixAt(0, new Matrix4().makeTranslation(at('R3').xM, 11, -at('R3').zM).multiply(new Matrix4().makeScale(2, 4, 2)));
  const procTrunk = new InstancedMesh(new CylinderGeometry(0.5, 0.5, 1, 8), new MeshLambertMaterial({ name: 'trunk' }), 1);
  procTrunk.name = 'trunk:conifer';
  procTrunk.userData = { hitKind: 'tree', lookup: [{ treeId: 'R3' }] };
  procTrunk.setMatrixAt(0, new Matrix4().makeTranslation(at('R3').xM, 0, -at('R3').zM));
  const layer = openLayer({ ...stand, standBatches: [procCrown, procTrunk] }, { blowUp: 1.65 });
  const drawn = [];
  layer.group.traverse((o) => { if (o.isInstancedMesh) drawn.push(o); });
  const drawnMatrix = (geometry, matrix) => drawn.some((m) => m.geometry === geometry && Array.from({ length: m.count }, (_, i) => {
    const e = new Matrix4();
    m.getMatrixAt(i, e);
    return e;
  }).some((e) => e.elements.every((v, k) => near(v, matrix.elements[k], 1e-4)))); // instance buffers hold 32-bit floats
  const r1 = layer.overlayItems().find((it) => it.treeId === 'R1');
  assert.ok(Array.isArray(r1.crownMesh) && r1.crownMesh.length === 1 && r1.crownMesh[0].geometry === stand.modelFor().primitives[1].geometry, 'asset R1: its crown primitive, not its trunk');
  assert.ok(drawnMatrix(r1.crownMesh[0].geometry, r1.crownMesh[0].matrix), 'asset R1: the matrix it is drawn with (blown-up place included)');
  assert.equal(T.crownShapeOf(r1).kind, 'mesh');
  const r3 = layer.overlayItems().find((it) => it.treeId === 'R3');
  assert.equal(r3.crownMesh, null, 'procedural canopy excluded from picking');
  assert.ok(!drawn.some(m => m.geometry === procCrown.geometry), 'no procedural canopy drawn');
  assert.ok(drawn.some(m => m.geometry === procTrunk.geometry), 'procedural stem stays');
  assert.equal(r3.crownPoints, null);
  layer.dispose();
});

// R3-2: the stem cylinder must decide these cases; without stem solids each of them goes wrong (checked by mutation).
check('R3-2: stems are real solids: a stem in front takes the click, a stem behind does not, a bare stem over a stem behind wins', () => {
  const { camera, project } = R3.cameraAt(50);
  const stemTree = (id, x, z, base, top, radius, rank) => {
    const r = 0.25; // DBH 50 cm
    const stem = new Mesh(new CylinderGeometry(r, r, base, 24), new MeshBasicMaterial());
    stem.position.set(x, base / 2, z);
    stem.updateMatrixWorld(true);
    stem.userData.id = id;
    const crownMesh = new Mesh(new SphereGeometry(1, 32, 16), new MeshBasicMaterial());
    crownMesh.position.set(x, (base + top) / 2, z);
    crownMesh.scale.set(radius, (top - base) / 2, radius);
    crownMesh.updateMatrixWorld(true);
    crownMesh.userData.id = id;
    return { stem, crownMesh, item: { treeId: id, label: id, role: 'rival', rank, strength: 'Strong', x, y: 0, z, heightM: top, crownBaseM: base, radiusM: radius, dbhCm: 50, conifer: false } };
  };
  const pickAndRay = (list, sceneX, sceneY, sceneZ) => {
    const p = project(sceneX, sceneY, sceneZ);
    const out = R3.overlay(list, project);
    const meshes = list.flatMap((t) => (t.stem ? [t.stem, t.crownMesh] : [t.mesh]));
    return { p, out, ray: R3.hitsAt(camera, p.x, p.y, meshes)[0].object.userData.id, pick: T.nearestTreeAt(out.targets, p.x, p.y, { solidOnly: true }) };
  };
  // (1) In front: rival S's tall bare stem stands 3.5 m nearer the camera than R's middle, drawn across rival R's big crown.
  const R = R3.crown('R-crown', new SphereGeometry(1, 32, 16), [0, 9, -3], [3, 3, 3], 'recorded', { rank: 1 });
  const Sf = stemTree('S-stem-front', 0.6, 0.5, 13, 16, 1.2, 2);
  const front = pickAndRay([R, Sf], 0.6, 11.9, 0.5);
  assert.ok(insidePolygon(front.out.targets.find((t) => t.treeId === 'R-crown').hull, front.p.x, front.p.y), '(1) the pointer is inside R\'s drawn crown');
  assert.equal(front.ray, 'S-stem-front', '(1) the Raycaster meets S\'s stem first');
  assert.equal(front.pick, 'S-stem-front', '(1) the stem in front takes the click');
  // (2) Behind: rival S stands 3.5 m further back; its tall crown's middle is nearer the 50 degree camera than R's middle, but R's
  // crown hides its stem at the pointer.
  const Sb = stemTree('S-stem-behind', 0.4, -6.5, 13, 19, 1.2, 2);
  const behind = pickAndRay([R, Sb], 0.4, 6.4, -6.5);
  const tR = behind.out.targets.find((t) => t.treeId === 'R-crown');
  const tS = behind.out.targets.find((t) => t.treeId === 'S-stem-behind');
  assert.ok(tS.depth < tR.depth, '(2) fixture check: S\'s crown middle IS nearer the camera (a crown-middle rule would choose S)');
  assert.ok(insidePolygon(tR.hull, behind.p.x, behind.p.y) && !insidePolygon(tS.hull, behind.p.x, behind.p.y), '(2) pointer on S\'s bare stem inside R\'s crown');
  assert.equal(behind.ray, 'R-crown', '(2) the Raycaster meets R\'s crown first');
  assert.equal(behind.pick, 'R-crown', '(2) a stem behind a crown never takes the click');
  // (3) A bare stem under no crown: S1's stem stands in front of S2's stem (S2 is taller, so its crown middle is nearer the
  // camera). The pointer is on both stem bands and under neither crown: the stem in front, S1, is picked.
  const S1 = stemTree('S1-front', 0, 1, 9, 12, 1.0, 1);
  const S2 = stemTree('S2-behind', 0.15, -2, 14, 21, 1.4, 2);
  const bare = pickAndRay([S1, S2], 0, 3, 1);
  const t1 = bare.out.targets.find((t) => t.treeId === 'S1-front');
  const t2 = bare.out.targets.find((t) => t.treeId === 'S2-behind');
  assert.ok(t2.depth < t1.depth, '(3) fixture check: S2\'s crown middle IS nearer the camera');
  assert.ok(!insidePolygon(t1.hull, bare.p.x, bare.p.y) && !insidePolygon(t2.hull, bare.p.x, bare.p.y), '(3) under no drawn crown');
  assert.equal(bare.ray, 'S1-front', '(3) the Raycaster meets S1\'s stem');
  assert.equal(bare.pick, 'S1-front', '(3) the bare stem in front selects its tree');
  // (4) And with nothing else there, a click on a lone bare stem selects that tree.
  const lone = pickAndRay([S1], 0, 3, 1);
  assert.equal(lone.ray, 'S1-front');
  assert.equal(lone.pick, 'S1-front', '(4) a lone bare stem selects its tree');
});

// ---- Repair 4 (review R4-1): the real packed Sitka crown through the production layer --------------------------------------
// The drawn rim is a ~240-vertex sample of each crown primitive (inscribed, not enclosing), so real foreground triangles reach
// outside it. These checks run the unchanged packed TREES block (sitka-spruce:mature:0, Pass 7, two Crown primitives, 29,635
// triangles) through the real createInspectionLayer -> inspectOverlayMarkup -> nearestTreeAt(..., { solidOnly: true }) path.
// Every expectation is a real Three.js Raycaster cast against the layer's own crown parts (the geometry and matrix it hands
// picking, which R3-1 checks is the matrix it draws with), each with the packed primitive's own sidedness, plus the stem
// cylinders of the recorded DBH up to the crown base. Neither the Raycaster nor the picker samples alpha-cut texture pixels.
const R4 = (() => {
  const W = 1200;
  const H = 900;
  const packed = decodeTreesPayload().models['sitka-spruce:mature:0'];
  const primitives = packed.primitives.map((p) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(p.position, 3));
    geometry.setIndex(new BufferAttribute(p.index, 1));
    return { node: p.node, role: p.alpha === 'MASK' ? 'foliage' : 'bark', geometry, material: new MeshBasicMaterial({ side: p.doubleSided ? DoubleSide : FrontSide }) };
  });
  const crownPrimitives = primitives.filter((p) => p.node !== 'Trunk');
  const crownTriangles = crownPrimitives.reduce((n, p) => n + p.geometry.getIndex().count / 3, 0);
  const ref = packed.reference;
  // trees: [{ id, x, z (map metres; scene z = -z), role: 'focal' | 'rival', scale, rotY }] -> the production layer, its overlay
  // items and the truth meshes (crown parts as handed over, the packed stems).
  // prims: the packed primitives the model offers (default all; a subset still goes through the same production layer).
  // Preserve the two-primitive exact ray regression independently of foliage filtering.
  // Both triangulations stand in for wood here. The real wood-only case is checked separately.
  const layerOf = (trees, blowUp, prims = primitives.map(p => ({ ...p, role: 'bark' }))) => {
    const items = trees.map((t) => {
      const s = t.scale || 1;
      return { treeId: t.id, label: t.id, xM: t.x, zM: t.z, speciesId: 'sitka-spruce', speciesLabel: 'Sitka spruce', elevationM: 0, heightM: ref.heightM * s,
        crownBaseM: ref.crownBaseM * s, radiusM: ref.crownRadiusM * s, dbhCm: ref.dbhM * 100 * s, status: 'Living', isCrop: t.role === 'focal', isHabitat: false };
    });
    const focal = trees.find((t) => t.role === 'focal').id;
    const topFive = trees.filter((t) => t.role === 'rival').map((t, i) => ({ treeId: t.id, sharePercent: 20 - i }));
    const model = T.buildTurntableModel({ items, competition: { targetTreeId: focal, topFive } }, focal, { neighbourRadiusM: 9.5 });
    const assetRecords = trees.map((t) => {
      const s = t.scale || 1;
      const m = new Matrix4().makeTranslation(t.x, 0, -t.z).multiply(new Matrix4().makeRotationY(t.rotY || 0)).multiply(new Matrix4().makeScale(s, s, s)).toArray();
      return { treeId: t.id, speciesId: 'sitka-spruce', variant: 'mature', trunkMatrix: m, crownMatrix: m, barkColor: [1, 1, 1], foliageColor: [1, 1, 1] };
    });
    const layer = T.createInspectionLayer({ model, assetRecords, modelFor: () => ({ primitives: prims }), groundAt: () => 0, sceneZ: (z) => -z, standBatches: [], blowUp });
    const overlayItems = layer.overlayItems();
    const meshes = [];
    for (const it of overlayItems) {
      for (const part of it.crownMesh || []) {
        const prim = crownPrimitives.find((p) => p.geometry === part.geometry);
        assert.ok(prim, it.treeId + ': every crown part handed over is a packed Crown primitive (never the Trunk)');
        const mesh = new Mesh(part.geometry, prim.material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(part.matrix);
        mesh.updateMatrixWorld(true);
        mesh.userData = { id: it.treeId, primitive: crownPrimitives.indexOf(prim) };
        meshes.push(mesh);
      }
      // Cast against the actual packed trunk independently of the inspection's picking data.
      const trunk = primitives.find(p => p.node === 'Trunk');
      const record = assetRecords.find(r => r.treeId === it.treeId);
      const stem = new Mesh(trunk.geometry, trunk.material);
      stem.matrixAutoUpdate = false;
      stem.matrix.fromArray(record.trunkMatrix).setPosition(it.x, it.y, it.z);
      stem.updateMatrixWorld(true);
      stem.userData = { id: it.treeId, stem: true };
      meshes.push(stem);
    }
    return { layer, items: overlayItems, meshes };
  };
  const cameraFrom = (dir) => {
    const camera = new OrthographicCamera(-20, 20, 15, -15, 0.1, 500);
    camera.position.set(dir[0], 10 + dir[1], dir[2]);
    camera.lookAt(0, 10, 0);
    camera.updateMatrixWorld(true);
    const v = new Vector3();
    const project = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: (1 + v.x) * (W / 2), y: (1 - v.y) * (H / 2), depth: v.z };
    };
    return { camera, project };
  };
  // polar degrees from vertical, azimuth degrees round the vertical, 80 m from the look point (0, 10, 0).
  const cameraAt = (polarDeg, azDeg) => {
    const p = (polarDeg * Math.PI) / 180;
    const a = (azDeg * Math.PI) / 180;
    return cameraFrom([80 * Math.sin(p) * Math.sin(a), 80 * Math.cos(p), 80 * Math.sin(p) * Math.cos(a)]);
  };
  const ray = new Raycaster();
  const hitsAt = (camera, x, y, meshes) => {
    ray.setFromCamera(new Vector2(x / (W / 2) - 1, 1 - y / (H / 2)), camera);
    return ray.intersectObjects(meshes, false);
  };
  const overlay = (items, project) => T.inspectOverlayMarkup({ items, project, pxPerM: 30, viewport: { width: W, height: H }, tagMode: 'hover' });
  const distSeg = (x, y, s) => {
    const dx = s.x1 - s.x0;
    const dy = s.y1 - s.y0;
    const l = dx * dx + dy * dy;
    const t = l > 0 ? Math.max(0, Math.min(1, ((x - s.x0) * dx + (y - s.y0) * dy) / l)) : 0;
    return Math.hypot(x - s.x0 - t * dx, y - s.y0 - t * dy);
  };
  const rimGap = (hull, x, y) => Math.min(...hull.map((p, i) => distSeg(x, y, { x0: p[0], y0: p[1], x1: hull[(i + 1) % hull.length][0], y1: hull[(i + 1) % hull.length][1] })));
  return { W, H, primitives, crownPrimitives, crownTriangles, ref, layerOf, cameraFrom, cameraAt, hitsAt, overlay, distSeg, rimGap };
})();

check('Packed Sitka at true position passes only real wood to drawing and picking', () => {
  const { layer, items } = R4.layerOf([{ id: 'F', x: 0, z: 0, role: 'focal' }, { id: 'A', x: 3, z: 1, role: 'rival' }], 1, R4.primitives);
  const wood = R4.crownPrimitives.filter(p => p.role === 'bark');
  assert.equal(wood.length, 1);
  for (const it of items) {
    assert.equal(it.crownMesh.length, 1);
    assert.equal(it.crownMesh[0].geometry, wood[0].geometry);
  }
  for (const p of R4.primitives) assert.equal(layer.group.children.some(o => o.geometry === p.geometry), p.role === 'bark');
  layer.dispose();
});

check('R4-1 (a): the reviewer\'s packed Sitka fixture: the visible foreground crown F takes the click over the hidden rival A', () => {
  assert.equal(R4.crownPrimitives.length, 2);
  assert.deepEqual(R4.crownPrimitives.map((p) => [p.node, p.geometry.getIndex().count / 3]), [['Crown', 8563], ['Crown', 21072]]);
  assert.equal(R4.crownTriangles, 29635, 'fixture check: Pass 7 packed crown triangles');
  const { layer, items, meshes } = R4.layerOf([{ id: 'F', x: 0, z: 0, role: 'focal' }, { id: 'A', x: 3.16, z: 1.09, role: 'rival' }], 1.65);
  const A = items.find((it) => it.treeId === 'A');
  const F = items.find((it) => it.treeId === 'F');
  assert.ok(near(A.x, 5.214, 1e-3) && near(A.z, -1.7985, 1e-3) && near(F.x, 0) && near(F.z, 0), 'fixture check: blow-up 1.65 places A at (5.214, -1.7985), F at the origin');
  for (const tree of [F, A]) {
    assert.equal(tree.crownMesh.length, 2);
    tree.crownMesh.forEach((part, i) => assert.equal(part.geometry, R4.crownPrimitives[i].geometry, tree.treeId + ': packed Crown part ' + i));
  }
  const { camera, project } = R4.cameraFrom([-20.84, 58.51, 50.42]); // camera at (-20.84, 68.51, 50.42), about 43 degrees from vertical
  const out = R4.overlay(items, project);
  assert.ok(out.targets.every((t) => t.solid), 'fixture check: both drawn solid');
  const crownHits = (x, y) => R4.hitsAt(camera, x, y, meshes).filter((h) => !h.object.userData.stem);
  // The original click is now inside F's sampled rim. Keep it and also pin the Pass 7 grid pixel with
  // the largest outside gap among Raycaster hits on F with A more than 1.8 m behind (independent of picking).
  const tF = out.targets.find((t) => t.treeId === 'F');
  const assertForeground = (x, y) => {
    const c = crownHits(x, y);
    assert.equal(c[0].object.userData.id, 'F', 'the Raycaster meets F first at ' + [x, y]);
    const cA = c.find((h) => h.object.userData.id === 'A');
    assert.ok(cA && cA.distance - c[0].distance > 1.8, 'and A behind it (F ' + c[0].distance.toFixed(3) + ' m, A ' + (cA && cA.distance.toFixed(3)) + ' m)');
    assert.equal(T.nearestTreeAt(out.targets, x, y, { solidOnly: true }), 'F', 'the visible foreground crown takes the click at ' + [x, y]);
  };
  assertForeground(663.2, 323.3);
  assertForeground(671, 315);
  assert.ok(!insidePolygon(tF.hull, 671, 315) && R4.rimGap(tF.hull, 671, 315) > 3, 'Pass 7 click is outside the sampled rim of F and its 3 px slack');
  let compared = 0;
  const wrong = [];
  for (let x = 655; x <= 671; x += 1) {
    for (let y = 315; y <= 331; y += 1) {
      const h = R4.hitsAt(camera, x, y, meshes);
      const crowns = h.filter((e) => !e.object.userData.stem);
      if (!crowns.some((e) => e.object.userData.id === 'F') || !crowns.some((e) => e.object.userData.id === 'A')) continue;
      compared += 1;
      const got = T.nearestTreeAt(out.targets, x, y, { solidOnly: true });
      if (got !== h[0].object.userData.id) wrong.push([x, y, h[0].object.userData.id, got]);
    }
  }
  console.log('  R4-1 (a) grid x=655..671, y=315..331: ' + wrong.length + ' wrong / ' + compared + ' rays meeting both crowns; (671, 315) rim gap ' + R4.rimGap(tF.hull, 671, 315).toFixed(3) + ' px');
  assert.ok(compared >= 100, 'compared ' + compared + ' grid pixels');
  assert.deepEqual(wrong, [], 'pick = Raycaster at every compared grid pixel (' + wrong.length + ' wrong / ' + compared + ')');
  layer.dispose();
});

check('R4-1 (b): randomised packed Sitka layouts (5 elevations incl. 43 degrees, blow-up 1 and 1.65, packed Crown): pick = Raycaster on every real hit', () => {
  // Own generator and seed. Each layout: the inspected Crop Tree F at the origin and two ranked rivals 1.5-4.5 m away, each
  // with its own size (0.85-1.15 x the packed reference) and turn; 80 pointers in the drawn rims' bounding box (+6 px).
  // 50 layouts, 4,000 pointers on the full packed model.
  // Classes, in order, for a pick that differs from the Raycaster's first hit:
  //   noHit:    the Raycaster meets nothing (the pick is the deliberate rim slack / stem band touch): not compared;
  //   seam:     the picked tree's own surface lies within 1 cm of the first hit along the ray (shared edges / coincident
  //             surfaces, where 32-bit vertex rounding decides): excluded;
  //   subPixel: a Raycaster cast 0.05 px away in x or y sees the picked tree (a triangle edge grazed): excluded;
  //   lost:     the picker returns nothing although the Raycaster meets a tree;
  //   interior: the picker names another tree than the one the Raycaster sees. lost + interior must be 0.
  let seed = 0x5e1f4a11;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const counts = { tested: 0, compared: 0, multi: 0, noHit: 0, seam: 0, subPixel: 0, lost: 0, interior: 0 };
  const firstHitPrimitive = R4.crownPrimitives.map(() => 0);
  const nearbyFirst = R4.crownPrimitives.map(() => 0);
  let nearbyTested = 0;
  const failures = [];
  for (const polar of [8, 25, 43, 62, 80]) {
    for (let L = 0; L < 10; L += 1) {
      const { camera, project } = R4.cameraAt(polar, rnd() * 360);
      const trees = [{ id: 'F', x: 0, z: 0, role: 'focal', scale: 0.85 + rnd() * 0.3, rotY: rnd() * Math.PI * 2 }];
      for (const id of ['A', 'B']) {
        const ang = rnd() * Math.PI * 2;
        const dist = 1.5 + rnd() * 3;
        trees.push({ id, x: Math.cos(ang) * dist, z: Math.sin(ang) * dist, role: 'rival', scale: 0.85 + rnd() * 0.3, rotY: rnd() * Math.PI * 2 });
      }
      const { layer, items, meshes } = R4.layerOf(trees, L % 2 === 0 ? 1.65 : 1);
      const out = R4.overlay(items, project);
      const xs = out.targets.flatMap((t) => t.hull.map((p) => p[0]));
      const ys = out.targets.flatMap((t) => t.hull.map((p) => p[1]));
      const x0 = Math.min(...xs) - 6;
      const y0 = Math.min(...ys) - 6;
      const xw = Math.max(...xs) + 6 - x0;
      const yw = Math.max(...ys) + 6 - y0;
      for (let q = 0; q < 80; q += 1) {
        const x = x0 + rnd() * xw;
        const y = y0 + rnd() * yw;
        counts.tested += 1;
        const hits = R4.hitsAt(camera, x, y, meshes);
        const got = T.nearestTreeAt(out.targets, x, y, { solidOnly: true });
        if (hits.length === 0) { counts.noHit += 1; continue; }
        counts.compared += 1;
        if (new Set(hits.map((h) => h.object.userData.id)).size >= 2) counts.multi += 1;
        const want = hits[0].object.userData.id;
        if (!hits[0].object.userData.stem) firstHitPrimitive[hits[0].object.userData.primitive] += 1;
        // Pass 7 foliage hides most of the woody Crown. Around each random first hit on wood,
        // also cast an 11 x 11 half-pixel grid, keeping both primitives and all three trees.
        // Skip the centre already tested. These extra rays consume no random numbers or seam allowance.
        if (hits[0].object.userData.primitive === 0) {
          for (let dx = -2.5; dx <= 2.5; dx += 0.5) {
            for (let dy = -2.5; dy <= 2.5; dy += 0.5) {
              if (dx === 0 && dy === 0) continue;
              nearbyTested += 1;
              const [hit] = R4.hitsAt(camera, x + dx, y + dy, meshes);
              if (!hit) continue;
              const first = hit.object.userData;
              if (!first.stem) nearbyFirst[first.primitive] += 1;
              assert.equal(T.nearestTreeAt(out.targets, x + dx, y + dy, { solidOnly: true }), first.id,
                'Pass 7 neighbouring ray ' + [polar, L, x + dx, y + dy]);
            }
          }
        }
        if (got === want) continue;
        const own = hits.find((h) => h.object.userData.id === got);
        if (own && own.distance - hits[0].distance < 0.01) { counts.seam += 1; continue; }
        const nearby = [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(([dx, dy]) => {
          const h = R4.hitsAt(camera, x + dx, y + dy, meshes);
          return (h.length > 0 ? h[0].object.userData.id : null) === got;
        });
        if (nearby) { counts.subPixel += 1; continue; }
        if (got === null) counts.lost += 1;
        else counts.interior += 1;
        failures.push({ polar, L, x: +x.toFixed(2), y: +y.toFixed(2), want, got });
      }
      layer.dispose();
    }
  }
  console.log('  R4-1 (b) ' + JSON.stringify({ ...counts, firstHitPrimitive, nearbyTested, nearbyFirst }));
  assert.ok(counts.tested === 4000, counts.tested + ' pointer positions (full model)');
  assert.ok(counts.multi >= 300, 'rays meeting two or more trees: ' + counts.multi);
  assert.deepEqual(firstHitPrimitive, [4, 2779], 'Pass 7 first hits with the packed trunk in the seeded sweep');
  assert.equal(nearbyTested, 480, '120 extra rays per exposed woody Crown hit');
  assert.ok(nearbyFirst.every((n) => n >= 50), 'at least 50 additional first hits per packed Crown primitive: ' + nearbyFirst.join(' / '));
  assert.ok(counts.seam + counts.subPixel <= counts.compared * 0.01, 'excluded seam / sub-pixel cases stay rare: ' + (counts.seam + counts.subPixel));
  assert.deepEqual(failures, [], 'no interior wrong-tree pick and no lost hit: ' + JSON.stringify(counts));
});

check('R4-1 (c): over a rival\'s stem band the foreground crown triangle in front still takes the click; a bare stem keeps its tree', () => {
  // The rival S stands behind the inspected Crop Tree F (as seen from a 43 degree camera), so S's stem band crosses F's crown
  // on screen. Pixels on S's stem band where the Raycaster meets F's crown first AND the pointer lies more than 3 px outside
  // F's drawn rim must still select F (the old outline gate never tested F's crown there). Pixels on S's band where the
  // Raycaster meets S's bare stem first (no crown in front) select S. Every second pixel of S's band is scanned.
  let outsideRim = 0;
  let insideRim = 0;
  let bare = 0;
  const wrong = [];
  for (const [sx, sz, az] of [[0.4, 3.2, 0], [-0.6, 3.6, 10], [0.9, 2.8, -12], [0.2, 4.2, 25]]) {
    // Scene z = -map z, the camera on the scene's +z side: S at map z > 0 stands behind F.
    const { layer, items, meshes } = R4.layerOf([{ id: 'F', x: 0, z: 0, role: 'focal' }, { id: 'S', x: sx, z: sz, role: 'rival' }], 1);
    const { camera, project } = R4.cameraAt(43, az);
    const out = R4.overlay(items, project);
    const tF = out.targets.find((t) => t.treeId === 'F');
    const tS = out.targets.find((t) => t.treeId === 'S');
    const s = tS.stem;
    for (let x = Math.floor(Math.min(s.x0, s.x1) - s.halfPx); x <= Math.ceil(Math.max(s.x0, s.x1) + s.halfPx); x += 2) {
      for (let y = Math.floor(Math.min(s.y0, s.y1) - s.halfPx); y <= Math.ceil(Math.max(s.y0, s.y1) + s.halfPx); y += 2) {
        if (R4.distSeg(x, y, s) > s.halfPx || insidePolygon(tS.hull, x, y) || R4.rimGap(tS.hull, x, y) <= 3) continue; // on S's band, off S's crown rim
        const h = R4.hitsAt(camera, x, y, meshes);
        if (h.length === 0) continue;
        const first = h[0].object.userData;
        const got = T.nearestTreeAt(out.targets, x, y, { solidOnly: true });
        if (first.id === 'F' && !first.stem) {
          const next = h.find((e) => e.object.userData.id !== 'F');
          if (next && next.distance - h[0].distance < 0.01) continue; // seam: within 1 cm
          const outside = !insidePolygon(tF.hull, x, y) && R4.rimGap(tF.hull, x, y) > 3;
          if (outside) outsideRim += 1;
          else insideRim += 1;
          if (got !== 'F') wrong.push({ sx, sz, x, y, want: 'F', got, outside });
        } else if (first.id === 'S' && first.stem) { // S's bare stem is the first thing the ray meets: no crown in front
          bare += 1;
          if (got !== 'S') wrong.push({ sx, sz, x, y, want: 'S', got, bare: true });
        }
      }
    }
    layer.dispose();
  }
  console.log('  R4-1 (c) on the stem band: F crown in front ' + outsideRim + ' outside F\'s rim + ' + insideRim + ' inside; bare stem ' + bare + '; wrong ' + wrong.length);
  assert.ok(outsideRim >= 5, 'fixture check: pixels on S\'s stem band where F\'s real crown is in front, outside F\'s drawn rim: ' + outsideRim);
  assert.ok(insideRim >= 5 && bare >= 5, 'fixture check: inside-rim and bare-stem pixels: ' + insideRim + ' / ' + bare);
  assert.deepEqual(wrong, [], 'the visible surface\'s tree takes the click on the stem band');
});

// ---- Ring-dial micro-pills and DBH chips -----------------------------------------------------------------------------------
check('tag text: ring-dial micro-pills for rivals, compact DBH chips for every other tree', () => {
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 1, sharePercent: 17.2, overtops: true, dbhCm: 45 }).text, '① 17% · ▲ · 45cm');
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 2, sharePercent: 7, overtops: false, dbhCm: 31, candidate: '◇' }).text, '② 7% · 31cm ◇');
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 3, sharePercent: 3, dbhCm: 28, candidate: '⬡' }).text, '③ 3% · 28cm ⬡');
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 1, felled: true, dbhCm: 45 }).text, '① felled · light opened');
  assert.equal(T.tagSpecOf({ role: 'focal', selected: '◆', dbhCm: 34 }).text, '◆ 34cm');
  assert.equal(T.tagSpecOf({ role: 'crop', dbhCm: 33 }).text, '◆ 33cm');
  assert.equal(T.tagSpecOf({ role: 'potentialCrop', dbhCm: 35 }).text, '◇ 35cm');
  assert.equal(T.tagSpecOf({ role: 'potentialHabitat', dbhCm: 35 }).text, '⬡ 35cm');
  assert.equal(T.tagSpecOf({ role: 'habitat', dbhCm: 40 }).text, '⬢ 40cm');
  assert.equal(T.tagSpecOf({ role: 'ordinary', dbhCm: 24, speciesLabel: 'Sitka spruce' }).text, '○ Sitka 24cm');
  assert.equal(T.tagSpecOf({ role: 'large', dbhCm: 44, speciesLabel: 'Sessile oak' }).text, '○ Oak 44cm');
  assert.ok(T.tagSpecOf({ role: 'potentialCrop', dbhCm: 35 }).dashed, 'potential chips are dashed (quiet)');
});

check('Hover mode tags only the hovered tree (plus preview-felled rivals); Ranked mode tags only the Crop Tree and its 1-5 competitors', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65, proposedIds: new Set(['R2']), ...candidates });
  const base = { items: layer.overlayItems(), project: projectFor(1920, 1080, 22), pxPerM: 22, viewport: VP1080 };
  const hover = T.inspectOverlayMarkup({ ...base, tagMode: 'hover', hoverId: 'OR' });
  assert.deepEqual(hover.tags.filter((t) => t.shown).map((t) => t.id).sort(), ['OR', 'R2']);
  assert.equal(hover.tags.find((t) => t.id === 'R2').spec.text, '② felled · light opened', 'a preview-felled rival keeps its pill');
  assert.ok(hover.readout[1].startsWith('DBH 24 cm') && /data-pool="OR"/.test(hover.markup), 'hovered tree: crown footprint and readout');
  assert.deepEqual([...T.TAG_MODES], ['hover', 'ranked'], 'no "all trees" tag mode any more');
  const inside = base.items.filter((i) => !i.outer);
  const ranked = T.inspectOverlayMarkup({ ...base, tagMode: 'ranked' });
  const want = inside.filter((i) => i.role === 'focal' || i.role === 'rival').map((i) => i.treeId).sort();
  assert.deepEqual(ranked.tags.filter((t) => t.shown).map((t) => t.id).sort(), want, 'Ranked (T): the Crop Tree and its ranked competitors only');
  assert.ok(want.length >= 2 && want.length <= 6 && want.length < inside.length, `${want.length} tags, not all ${inside.length} trees in the slice`);
  assert.equal(T.overlappingTagPairs(ranked.tags), 0);
  // Any other tree: tagged while hovered (pointer on its disc), untagged the moment the hover goes.
  const neighbour = inside.find((i) => i.role === 'ordinary');
  const entered = T.inspectOverlayMarkup({ ...base, tagMode: 'ranked', hoverId: neighbour.treeId });
  assert.ok(entered.tags.some((t) => t.id === neighbour.treeId && t.shown), 'pointer enters its disc: its tag shows');
  const left = T.inspectOverlayMarkup({ ...base, tagMode: 'ranked', hoverId: null });
  assert.ok(!left.tags.some((t) => t.id === neighbour.treeId), 'pointer leaves: its tag is gone at once');
  for (const it of inside) {
    assert.equal(T.tagShownFor(it, 'ranked', false), it.role === 'focal' || it.role === 'rival', it.treeId + ' (' + it.role + ') in Ranked mode');
    assert.equal(T.tagShownFor(it, 'hover', true), true, it.treeId + ' hovered');
  }
  layer.dispose();
});

check('neighbours are hovered on their floor disc / stump only: the disc picks them, their crown and the bare floor do not', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1, ...candidates });
  const project = projectFor(1920, 1080, 22);
  const out = T.inspectOverlayMarkup({ items: layer.overlayItems(), project, pxPerM: 22, viewport: VP1080, tagMode: 'ranked' });
  const discs = out.targets.filter((t) => t.floorDisc);
  const items = layer.overlayItems().filter((i) => !i.outer);
  const solid = (role) => role === 'focal' || role === 'rival';
  assert.equal(discs.length, items.filter((i) => !solid(i.role)).length, 'every see-through neighbour has a disc target');
  assert.ok(discs.length > 0 && out.targets.filter((t) => !t.floorDisc).every((t) => solid(t.role)), 'only the solid trees (Crop Tree, rivals, selected Crop Trees) keep crown / stem targets');
  const ordinary = items.find((i) => i.role === 'ordinary');
  const r = T.hoverDiscRadiusM(ordinary);
  assert.ok(near(r, Math.max(0.3, ordinary.dbhCm / 100)), 'ordinary tree: its bark disc radius (twice the stem diameter across)');
  const centre = project(ordinary.x, ordinary.y + ordinary.cutHeight, ordinary.z);
  const onDisc = T.nearestTreeAt(discs, centre.x, centre.y);
  assert.equal(onDisc, ordinary.treeId, 'the pointer on its disc hovers it');
  const crown = project(ordinary.x, ordinary.y + ordinary.heightM * 0.8, ordinary.z);
  assert.notEqual(T.nearestTreeAt(discs, crown.x, crown.y), ordinary.treeId, 'the pointer on its crown does not');
  const away = project(ordinary.x + r * 3 + 0.5, ordinary.y, ordinary.z);
  assert.notEqual(T.nearestTreeAt(discs.filter((t) => t.treeId === ordinary.treeId), away.x, away.y), ordinary.treeId, 'off its disc: not hovered');
  layer.dispose();
});

check('tags are de-overlapped above the bottom bar at 1920x1080 and 1280x720 (dense spruce patch)', () => {
  // A dense 6 x 5 spruce patch at 1.6 m spacing seen close up: anchors crowd together on screen.
  const tags = [];
  for (let i = 0; i < 30; i += 1) {
    const spec = T.tagSpecOf(i < 5 ? { role: 'rival', rank: i + 1, sharePercent: 20 - i * 4, overtops: i === 0, dbhCm: 30 + i, candidate: i === 2 ? '◇' : '' }
      : { role: i % 7 === 0 ? 'potentialCrop' : 'ordinary', dbhCm: 22 + (i % 9), speciesLabel: 'Sitka spruce' });
    tags.push({ id: 't' + i, gx: (i % 6) * 1.6 - 4, gz: Math.floor(i / 6) * 1.6 - 3.2, spec, priority: T.tagPriorityOf(i < 5 ? 'rival' : 'ordinary', i + 1, false) });
  }
  for (const vp of [VP1080, VP720]) {
    const pxPerM = vp.height / 26;
    const placedIn = tags.map((t) => ({ id: t.id, x: vp.width / 2 + t.gx * pxPerM, y: vp.height * 0.55 + t.gz * pxPerM * 0.6, w: t.spec.w, h: t.spec.h, priority: t.priority }));
    const placed = T.layoutTags(placedIn, vp);
    const label = vp.width + 'x' + vp.height;
    assert.equal(placed.filter((t) => t.shown).length, 30, label + ': every tag placed');
    assert.equal(T.overlappingTagPairs(placed), 0, label + ': no two tags overlap');
    for (const t of placed) {
      assert.ok(t.left >= 10 && t.left + t.w <= vp.width - 10, label + ': inside the view horizontally');
      assert.ok(t.top >= vp.top + 10 && t.top + t.h <= vp.height - vp.bottom, label + ': below the inspection bar and above the bottom bar');
    }
    assert.deepEqual(T.layoutTags(placedIn, vp), placed, label + ': deterministic');
  }
  // And through the real overlay on the layer's trees at both sizes.
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65, ...candidates });
  for (const vp of [VP1080, VP720]) {
    const out = T.inspectOverlayMarkup({ items: layer.overlayItems(), project: projectFor(vp.width, vp.height, vp.height / 40), pxPerM: vp.height / 40, viewport: vp, tagMode: 'ranked' });
    assert.ok(out.tags.every((t) => t.shown) && T.overlappingTagPairs(out.tags) === 0 && out.tags.every((t) => t.top + t.h <= vp.height - vp.bottom));
  }
  layer.dispose();
});

check('tag layout never drops a tag: 70 anchors near the bottom-left and below the view, more under the side panel and the readout', () => {
  for (const vp of [{ width: 1920, height: 1080, top: 150, bottom: 64, left: 80, right: 360 }, { width: 1280, height: 720, top: 150, bottom: 64, left: 80, right: 300 }]) {
    const label = vp.width + 'x' + vp.height;
    const tags = [];
    const add = (i, x, y) => {
      const spec = T.tagSpecOf(i < 5 ? { role: 'rival', rank: i + 1, sharePercent: 20 - i * 3, dbhCm: 30 + i } : { role: 'ordinary', dbhCm: 20 + (i % 30), speciesLabel: 'Sitka spruce' });
      tags.push({ id: 't' + i, x, y, w: spec.w, h: spec.h, priority: i < 5 ? 1 + i / 10 : 4 });
    };
    // The review's case, doubled (more than the nearest-spot search round the corner can hold): seven columns left of the
    // tools rail, ten rows from just above the bottom bar to far below the view (zoomed / panned).
    for (let i = 0; i < 70; i += 1) add(i, 20 + (i % 7) * 25, vp.height - 90 + Math.floor(i / 7) * 60);
    // Plus stems under the side panel on the right and under the hover readout at the top left.
    for (let i = 70; i < 85; i += 1) add(i, vp.width - 120 + (i % 5) * 20, vp.height * 0.5 + (i % 3) * 30);
    for (let i = 85; i < 95; i += 1) add(i, vp.left + 60 + (i % 5) * 40, vp.top + 30 + (i % 2) * 20);
    const readout = { left: vp.left + 12, top: vp.top + 12, w: 420, h: 76 };
    const placed = T.layoutTags(tags, vp, [readout]);
    assert.equal(placed.filter((t) => t.shown && !t.crowded).length, 95, label + ': all 95 tags placed, none stacked');
    for (let i = 0; i < placed.length; i += 1) {
      const t = placed[i];
      assert.ok(t.left >= vp.left + 10 && t.left + t.w <= vp.width - vp.right - 10, label + ': clear of the tools rail and the side panel');
      assert.ok(t.top >= vp.top + 10 && t.top + t.h <= vp.height - vp.bottom, label + ': below the inspection bar, above the bottom bar');
      assert.ok(!boxesHit(t, readout), label + ': never under the hover readout');
      for (let j = i + 1; j < placed.length; j += 1) assert.ok(!boxesHit(t, placed[j]), label + ': ' + t.id + ' / ' + placed[j].id + ' overlap');
    }
  }
  // Through the overlay: the hovered tree's readout box is reserved, so no tag lands under it.
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65 });
  // The readout box (top left of the free area) is put right over the stems, so the tags have to make room for it.
  const vp = { width: 1280, height: 720, top: 400, bottom: 64, left: 500, right: 0 };
  const out = T.inspectOverlayMarkup({ items: layer.overlayItems(), project: projectFor(1280, 720, 18), pxPerM: 18, viewport: vp, tagMode: 'ranked', hoverId: 'R2' });
  const rb = out.readoutBox;
  assert.ok(rb && rb.left === 512 && rb.top === 412, 'readout at the top left of the free area');
  assert.ok(out.tags.some((t) => boxesHit({ left: t.x - t.w / 2, top: t.y + 8, w: t.w, h: t.h }, rb)), 'some tags would start under the readout');
  assert.ok(out.tags.every((t) => t.shown && !boxesHit(t, rb)), 'tags kept clear of the readout');
  layer.dispose();
});

// ---- Floor Light & Sun Shafts ----------------------------------------------------------------------------------------------
// Engine light cells as main.js puts them in the frame (2.5 m ground cells, engine lightIndex, the page's colour / opacity).
function lightCellGrid(cx, cz, extra = {}) {
  const cells = [];
  for (let i = -5; i < 5; i += 1) {
    for (let j = -5; j < 5; j += 1) {
      const x0 = cx + i * 2.5;
      const z0 = cz + j * 2.5;
      const lightIndex = Number((0.05 + (((i + 5) * 7 + (j + 5) * 3) % 10) / 11).toFixed(4));
      cells.push({ column: i + 5, row: j + 5, lightIndex, colour: lightIndex > 0.5 ? '#ffd9bd' : '#da796d', opacity: (0.2 + lightIndex * 0.5).toFixed(4),
        polygon: [{ xm: x0, zm: z0 }, { xm: x0 + 2.5, zm: z0 }, { xm: x0 + 2.5, zm: z0 + 2.5 }, { xm: x0, zm: z0 + 2.5 }], ...extra });
    }
  }
  return cells;
}
const lightFrame = { overlay: 'light', visibleAreas: [{ areaId: 'A1', overlayCells: lightCellGrid(C.x, C.z) }] };

check('floor light cells come only from the engine cells in the frame, whatever overlay the page shows', () => {
  // main.js now puts the engine light cells in every drawn rack as inspectLightCells, with the page overlay off as well.
  const offFrame = { overlay: 'off', visibleAreas: [{ areaId: 'A1', overlayCells: [], inspectLightCells: lightCellGrid(C.x, C.z) }] };
  assert.deepEqual(T.lightCellsFor(offFrame, model).map((c) => c.key), T.lightCellsFor(lightFrame, model).map((c) => c.key), 'same cells with the overlay off');
  assert.equal(T.lightCellsFor({ overlay: 'off', visibleAreas: [{ areaId: 'A1', overlayCells: [], inspectLightCells: [] }] }, model).length, 0, 'none sent: none drawn');
  const lc = T.lightCellsFor(lightFrame, model);
  const src = lightFrame.visibleAreas[0].overlayCells;
  assert.ok(lc.length > 0 && lc.length < src.length, `${lc.length} of ${src.length} cells lie under the patch`);
  for (const c of lc) {
    assert.ok(Math.hypot(c.centreXM - C.x, c.centreZM - C.z) <= model.neighbourRadiusM);
    const s = src.find((x) => x.column === c.column && x.row === c.row);
    assert.ok(c.lightIndex === s.lightIndex && c.colour === s.colour && c.opacity === Number(s.opacity), 'values passed through unchanged');
  }
  const undergrowth = { visibleAreas: [{ areaId: 'A1', overlayCells: lightCellGrid(C.x, C.z).map(({ lightIndex, colour, ...rest }) => ({ ...rest, brambleOpacity: '0.4' })) }] };
  assert.equal(T.lightCellsFor(undergrowth, model).length, 0, 'other overlays carry no light: nothing is guessed');
  // The 8 m circle contains 3 + 3 + 2 centres per quadrant.
  assert.equal(T.lightCellsFor(lightFrame, model).length, 32);
  assert.equal(T.lightCellsFor({ visibleAreas: [] }, model).length, 0);
});

check('Off / Light Map / Light + Sun Shafts: drawn only from the engine cells (colours, opacities, brightest cells)', () => {
  const lc = T.lightCellsFor(lightFrame, model);
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65, lightCells: lc, lightMode: 'off' });
  const st = () => layer.stats().clarity;
  assert.ok(layer.lightAvailable && st().lightVisible === false && st().shaftsVisible === false, 'Off: nothing');
  assert.ok(layer.setLightMode('map') && st().lightVisible && !st().shaftsVisible, 'Light Map: the floor colouring only');
  assert.ok(layer.setLightMode('shafts') && st().lightVisible && st().shaftsVisible, 'Light + Sun Shafts: both');
  assert.equal(layer.setLightMode('glow'), false);
  const mesh = nodesOf(layer.group).find((o) => o.name === 'inspection-light-map');
  const col = mesh.geometry.getAttribute('color');
  assert.equal(col.itemSize, 4);
  assert.equal(col.count, lc.reduce((n, c) => n + (c.polygon.length - 2) * 3, 0), 'one fan per engine cell');
  let k = 0;
  for (const c of lc) {
    const rgb = new Color(c.colour);
    for (let v = 0; v < (c.polygon.length - 2) * 3; v += 1, k += 1) {
      assert.ok(near(col.getX(k), rgb.r, 1e-6) && near(col.getY(k), rgb.g, 1e-6) && near(col.getZ(k), rgb.b, 1e-6) && near(col.getW(k), c.opacity, 1e-6),
        'cell colour and opacity exactly as the page sent them');
    }
  }
  assert.equal(st().shafts, Math.min(T.SUN_SHAFTS.count, lc.length));
  layer.setProgress(1);
  const shaftOpacities = nodesOf(layer.group).filter((o) => o.isMesh && /^inspection-sun-shaft-cell/.test(o.material.name)).map((o) => Number(o.material.opacity.toFixed(6))).sort();
  // Expected without the module's helpers: the six highest light indices of the in-patch cells, times the 0.12 beam strength.
  const inPatch = lightCellGrid(C.x, C.z).filter((c) => Math.hypot(c.polygon[0].xm + 1.25 - C.x, c.polygon[0].zm + 1.25 - C.z) <= 8);
  const want = inPatch.map((c) => c.lightIndex).sort((a, b) => b - a).slice(0, 6).map((li) => Number((0.12 * li).toFixed(6))).sort();
  assert.deepEqual(shaftOpacities, want, 'shafts stand on the brightest engine cells, strength = their engine light index');
  layer.dispose();
  const dark = openLayer(stand, { blowUp: 1.65, lightCells: [], lightMode: 'shafts' });
  assert.ok(!dark.lightAvailable && dark.stats().clarity.lightVisible === false && dark.stats().clarity.shafts === 0, 'no engine cells: nothing drawn in any mode');
  dark.dispose();
});

check('Preview Fell in the layer: the rival fades to a stump with a freed crown ring, opened-light cue and a brighter shaft', () => {
  const lc = T.lightCellsFor(lightFrame, model);
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65, lightCells: lc, lightMode: 'shafts', proposedIds: new Set(['R1']) });
  const c = layer.stats().clarity;
  assert.equal(c.previewFelled, 1);
  assert.deepEqual(c.felledPreview, ['R1']);
  // Worked out by hand: R1 stands at (52, 50) with a 2 m crown; only the cells centred at (51.25, 48.75) and (51.25, 51.25)
  // (column 5, rows 4 and 5) lie under it.
  assert.deepEqual(T.cellsUnderCrown(lc, at('R1')).map((x) => x.column + ':' + x.row).sort(), ['5:4', '5:5']);
  assert.equal(c.openedLightCells, 2, 'opened-light cue on those 2 engine cells');
  assert.equal(c.shafts, Math.min(T.SUN_SHAFTS.count, lc.length) + 1, 'one more, brighter shaft over the gap');
  assert.equal(c.sleeves, 2, 'a felled rival has no tinted trunk');
  assert.equal(c.links, 3, 'and no floor line');
  const all = nodesOf(layer.group);
  assert.ok(all.some((o) => o.isMesh && o.material.name === 'inspection-preview-stump') && all.some((o) => o.isLine && o.material.name === 'inspection-freed-crown'));
  const draft = nodesOf(layer.ghostScene).filter(o => o.isInstancedMesh);
  assert.deepEqual(draft.map(o => o.count), [1, 1], 'only wood of the ticked rival');
  const composite = all.find(o => o.name === 'inspection-ghost-composite');
  layer.setProgress(1);
  assert.equal(composite.material.uniforms.uGhostOpacity.value, 0.08);
  assert.equal(layer.stats().ghostTrees, openLayer(stand, { blowUp: 1.65 }).stats().ghostTrees + 1, 'counted with the see-through copies');
  layer.dispose();
});

check('player copy says racks, never lanes or areas', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65, lightCells: T.lightCellsFor(lightFrame, model), proposedIds: new Set(['R1']), ...candidates });
  const copy = [...Object.values(T.LIGHT_MODE_LABELS),
    ...layer.overlayItems().flatMap((it) => T.inspectReadoutLines(it, true)), ...layer.overlayItems().flatMap((it) => T.inspectReadoutLines(it, false))].join('\n');
  assert.ok(!/\blanes?\b|\bareas?\b/i.test(copy), 'no "lane" / "area" in player copy');
  assert.equal(T.INSPECT_STAND_NOTE, undefined, 'the long key note over the inspection is gone (HUD cleanup)');
  const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../src/Ui/multi/multi.html'), 'utf8');
  // The Overlays menu's Stand inspection section (the last section of the Overlays card): its visible text.
  const section = html.slice(html.indexOf('id="overlay-inspect-section"'), html.indexOf('</section>', html.indexOf('id="overlay-inspect-section"')));
  const text = section.replace(/<[^>]*>/g, ' ');
  assert.ok(/Stand inspection: floor light/.test(text) && !/\blanes?\b|\bareas?\b/i.test(text), 'the Overlays floor-light copy never says lane / area');
  layer.dispose();
});

// ==== Part B: the mounted adapter ===========================================================================================
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../src/Ui/multi/map/view25d/');
const adapterUrl = pathToFileURL(join(dir, 'adapter.js')).href;
let lastScene = null;
class FakeRenderer {
  constructor() { this.shadowMap = {}; this.info = { memory: {}, render: {} }; }
  setSize() {} setPixelRatio() {} dispose() {} forceContextLoss() {} setClearColor() {}
  render(scene) { scene.updateMatrixWorld(true); lastScene = scene; }
}
globalThis.__ClarityFakeRenderer = FakeRenderer;
registerHooks({
  load(url, context, next) {
    if (!url.split('?')[0].endsWith('/view25d/adapter.js')) return next(url, context);
    const src = readFileSync(fileURLToPath(url), 'utf8');
    return { format: 'module', shortCircuit: true, source: src.replace(', WebGLRenderer }', ' }').replace('new WebGLRenderer(', 'new globalThis.__ClarityFakeRenderer(') };
  },
});
const noop = () => {};
const rect = { left: 0, top: 0, width: 1600, height: 900, right: 1600, bottom: 900 };
const canvasListeners = new Map();
const windowListeners = [];
function element(tag) {
  const el = {
    addEventListener(type, fn) { if (tag === 'canvas') { if (!canvasListeners.has(type)) canvasListeners.set(type, []); canvasListeners.get(type).push(fn); } },
    removeEventListener: noop, style: {}, classList: { toggle: noop, remove: noop, add: noop }, setAttribute: noop, replaceChildren: noop,
    appendChild: noop, remove: noop, querySelectorAll: () => [], clientWidth: 1600, clientHeight: 900, getBoundingClientRect: () => rect,
    getContext: () => new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }), measureText: () => ({ width: 10 }) }, { get: (o, k) => o[k] ?? noop }),
    getRootNode: () => globalThis.document, ownerDocument: globalThis.document, getClientRects: () => [rect], isConnected: true,
    setPointerCapture: noop, releasePointerCapture: noop, hasPointerCapture: () => false, focus: noop,
  };
  return el;
}
// The stand container: insertAdjacentHTML adds the overlay's SVG element.
const host = element('div');
host.svg = null;
host.svgAdded = 0;
host.insertAdjacentHTML = (pos, html) => {
  host.svgAdded += 1;
  const attrs = {};
  host.svg = { html, style: {}, innerHTML: '', attrs, setAttribute(k, v) { attrs[k] = v; }, remove() { host.svg = null; } };
};
Object.defineProperty(host, 'lastElementChild', { get: () => host.svg });
// A stand-in for the page's #crop-inspect-bar: parses the buttons the overlay adds and routes clicks to its listener.
function fakeBar() {
  const nodes = [];
  const buttons = [];
  const listeners = new Map();
  function add(html) {
    const node = { html, removed: false, textContent: '', remove() { this.removed = true; } };
    nodes.push(node);
    for (const m of html.matchAll(/<button[^>]*data-inspect-option="([^"]+)" data-value="([^"]+)"[^>]*>([^<]*)<\/button>/g)) {
      const attrs = { 'data-inspect-option': m[1], 'data-value': m[2] };
      const b = { node, label: m[3], disabled: false, title: '', attrs, getAttribute: (k) => attrs[k], setAttribute: (k, v) => { attrs[k] = String(v); } };
      b.closest = () => b;
      buttons.push(b);
    }
  }
  const close = { insertAdjacentHTML: (pos, html) => add(html) };
  return {
    hidden: false, nodes, buttons, listeners,
    querySelector(sel) {
      if (sel === '#crop-inspect-close') return close;
      if (sel === '[data-inspect-stand="note"]') return nodes.find((n) => !n.removed && /data-inspect-stand="note"/.test(n.html)) || null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '[data-inspect-option]') return buttons.filter((b) => !b.node.removed);
      if (sel === '[data-inspect-stand]') return nodes.filter((n) => !n.removed);
      return [];
    },
    insertAdjacentHTML: (pos, html) => add(html),
    addEventListener(t, f) { listeners.set(t, f); },
    removeEventListener(t, f) { if (listeners.get(t) === f) listeners.delete(t); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 130, bottom: 130, right: 1600 }),
    press(option, value) {
      const b = buttons.find((x) => !x.node.removed && x.attrs['data-inspect-option'] === option && x.attrs['data-value'] === String(value));
      listeners.get('click')({ target: b });
      return b;
    },
    pressed(option) { return buttons.filter((x) => !x.node.removed && x.attrs['data-inspect-option'] === option && x.attrs['aria-pressed'] === 'true').map((x) => x.attrs['data-value']); },
  };
}
const bar = fakeBar();
globalThis.window = { addEventListener(type, fn) { windowListeners.push([type, fn]); }, removeEventListener: noop, devicePixelRatio: 1 };
globalThis.document = { addEventListener: noop, removeEventListener: noop, createElement: element,
  getElementById: (id) => (id === 'crop-inspect-bar' ? bar : null), querySelector: () => null, activeElement: null };
globalThis.getComputedStyle = (x) => x.style;
const frames = new Map();
let nextFrame = 1;
globalThis.requestAnimationFrame = (cb) => { const id = nextFrame++; frames.set(id, cb); return id; };
globalThis.cancelAnimationFrame = (id) => { frames.delete(id); };
function runFrames(atMs) { const list = [...frames.values()]; frames.clear(); for (const cb of list) cb(atMs); }
globalThis.Image = class { set src(_s) {} decode() { return Promise.resolve(); } };

// The same two-rack stand as test-instand-inspection.mjs, plus the engine light cells and candidate lists in the frame.
const P = (pts) => pts.map(([x, z]) => ({ xm: x, zm: z }));
const tr = (id, x, z, extra = {}) => ({ treeId: id, label: id, speciesId: 'downy-birch', speciesLabel: 'Birch', status: 'Living',
  u: x, v: z, xM: x, zM: z, elevationM: 0, dbhCm: 28, heightM: 17, crownBaseM: 7, radiusM: 2.3, isCrop: false, standsAsSnag: false, decayStageIndex: -1, ...extra });
const r1 = [];
for (let i = 0; i < 25; i++) r1.push(tr('MA-R1-' + String(i + 1).padStart(4, '0'), 12 + (i % 5) * 6, 4 + Math.floor(i / 5) * 6));
r1[14] = { ...r1[14], isCrop: true, heightM: 19 };
r1[8] = { ...r1[8], xM: 31, u: 31, heightM: 20.4 };
r1[18] = { ...r1[18], xM: 31, u: 31 }; // MA-R1-0009, a near neighbour
r1[13] = { ...r1[13], heightM: 21.3 }; // MA-R1-0014, competitor 1, taller than the Crop Tree
const r2 = [tr('MA-R2-0001', 43, 16), tr('MA-R2-0002', 41, 10), tr('MA-R2-0003', 70, 30)];
const cells = lightCellGrid(36, 16);
// As main.js builds a rack with the page overlay off and the candidate filters off: no painted overlayCells and no candidate
// halos, but the engine light cells (inspectLightCells) and this rack's cached engine candidates (inspectCandidates).
const areaOf = (id, x0, list, withLight, withCandidates) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 }, polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]),
  groundElevations: [], planted: [], items: list, overlayCells: [], inspectLightCells: withLight ? cells.filter((c) => (c.polygon[0].xm < 40) === (x0 === 0)) : [],
  inspectCandidates: withCandidates && id === 'MA-R1' ? { crop: [{ areaId: 'MA-R1', treeId: 'MA-R1-0019' }], habitat: [{ areaId: 'MA-R1', treeId: 'MA-R1-0009' }] } : { crop: [], habitat: [] } });
const cropId = 'MA-R1-0015';
const topFive = ['MA-R1-0014', 'MA-R2-0001', 'MA-R1-0010', 'MA-R1-0020'].map((treeId, i) => ({ treeId, sharePercent: 30 - i * 9, blockedReason: null }));
const frameOf = (revision, extra = {}) => {
  const withLight = extra.light !== false;
  const withCandidates = extra.candidates !== false;
  return Object.freeze({ areaId: 'MA-R1', sceneRevision: revision, mapMode: 'tree', overlay: 'off', draftIds: extra.draftIds || [],
    visibleAreas: [areaOf('MA-R1', 0, r1, withLight, withCandidates), areaOf('MA-R2', 40, r2, withLight, withCandidates)], selection: { kind: 'tree', areaId: 'MA-R1', id: cropId },
    competition: { targetTreeId: cropId, topFive }, candidateHalos: { crop: [], habitat: [] } });
};
const bmodel = T.buildTurntableModel({ racks: [{ areaId: 'MA-R1', label: 'MA-R1', items: r1 }, { areaId: 'MA-R2', label: 'MA-R2', items: r2 }],
  competition: { targetTreeId: cropId, topFive } }, cropId);

browserPacks(FakeRenderer);
const A = await import(adapterUrl);
const a = A.createView25dRenderer();
const intents = [];
const frame1 = frameOf(1);
a.mount(host, { initialFrame: frame1, onIntent: (i) => intents.push(i) });
a.render(frame1);
await flush();
// The first build pauses twice to let input through, so its draw comes a moment later.
for (const end = Date.now() + 5000; !lastScene && Date.now() < end;) await flush();
const d = () => A.getActiveView25dDiagnostics();
const badgesMesh = () => { let m = null; lastScene.traverse((o) => { if (o.name === 'competitor-badges' && o.isInstancedMesh) m = o; }); return m; };
const lastOf = (type) => { const list = canvasListeners.get(type) || []; return list[list.length - 1]; }; // the adapter's own (registered after OrbitControls)
const keyEvent = (key, extra = {}) => {
  const e = { key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, target: null, prevented: false, stopped: false, ...extra };
  e.preventDefault = () => { e.prevented = true; };
  e.stopPropagation = () => { e.stopped = true; };
  return e;
};
const pressKey = (key, extra) => { const e = keyEvent(key, extra); for (const [type, fn] of windowListeners) if (type === 'keydown') fn(e); return e; };
// Independent target on the recorded stem, below the missing canopy.
function stemPoint(id) {
  const tree = [...r1, ...r2].find(t => t.treeId === id);
  const p = d().projectWorldToClient(tree.xM, 3, tree.zM);
  return { x: p.clientX, y: p.clientY };
}
const click = (pt, pointerId) => {
  lastOf('pointerdown')({ button: 0, buttons: 1, clientX: pt.x, clientY: pt.y, pointerId });
  lastOf('pointerup')({ button: 0, buttons: 0, clientX: pt.x, clientY: pt.y, pointerId });
};

check('adapter: on normal entry (page overlay off, candidate filters off) it opens at 1x with the engine light cells and adds no HUD', () => {
  assert.ok(frame1.overlay === 'off' && frame1.candidateHalos.crop.length === 0 && frame1.visibleAreas.every((a) => a.overlayCells.length === 0), 'normal entry');
  const badgeBefore = badgesMesh() ? badgesMesh().instanceMatrix.array.slice() : null;
  globalThis.__badgeBefore = badgeBefore;
  assert.equal(a.openCropInspection({ model: bmodel, reducedMotion: true, prepare: false }), true);
  const st = a.getCropInspectionState();
  assert.ok(st.phase === 'open' && st.blowUp === 1 && st.lightMode === 'map' && st.lightAvailable === true && st.tagMode === 'hover');
  const ci = d().cropInspection;
  assert.ok(ci.layer.clarity.movedTrees === 0 && ci.layer.clarity.lightCells > 0 && ci.layer.clarity.lightVisible && !ci.layer.clarity.shaftsVisible);
  assert.ok(badgeBefore !== null && ci.badgesMoved === 0);
  assert.deepEqual(badgesMesh().instanceMatrix.array, badgeBefore, 'badges start at true positions');
  assert.equal(bar.nodes.length, 0, 'nothing is added to the page\'s inspection pill: no floating control panel, no key note');
  assert.ok(!bar.listeners.has('click'), 'no click listener on the pill (its only control is the page\'s own Close)');
  assert.ok(host.svg && ci.overlay.drawing && !/data-rim=/.test(host.svg.innerHTML));
  assert.equal(bar.buttons.length, 0, 'no Floor light / Tags / Spread / Crop top buttons');
  assert.equal(typeof a.setCropInspectionView, 'undefined', 'no Whole trees / Floor close-up switch');
  assert.ok(ci.overlay.callouts.includes('▲ +2.3m'), 'the taller competitor 1 gets its overtopping callout beside its badge');
  // Only Habitat markers use the cached lists while the Crop switch is off.
  assert.equal((host.svg.innerHTML.match(/data-marker="potentialCrop"/g) || []).length, 0, 'Crop candidates are off');
  assert.equal((host.svg.innerHTML.match(/data-marker="potentialHabitat"/g) || []).length, 1, 'MA-R1-0009: quiet potential Habitat marker');
});

check('adapter: a rival click previews Fell in this rack or selects the tree in another rack', () => {
  const frameBefore = JSON.stringify(frame1);
  assert.equal(topFive.length, 4);
  for (const entry of topFive) {
    const rank = topFive.indexOf(entry) + 1;
    const pt = stemPoint(entry.treeId);
    assert.ok(pt, 'a point inside the drawn crown of rival ' + rank);
    intents.length = 0;
    click(pt, 10 + rank);
    assert.equal(intents.length, 1, 'rival ' + rank + ': one intent');
    if (entry.treeId === 'MA-R2-0001') {
      const { kind, areaId, treeId } = intents[0];
      assert.deepEqual({ kind, areaId, treeId }, { kind: 'select-tree', areaId: 'MA-R2', treeId: entry.treeId });
      continue;
    }
    assert.deepEqual({ kind: intents[0].kind, treeId: intents[0].treeId, rank: intents[0].rank, pressed: intents[0].pressed },
      { kind: 'rank-toggle', treeId: entry.treeId, rank, pressed: false }, 'the click ticks the rival drawn under the pointer');
  }
  assert.equal(JSON.stringify(frame1), frameBefore, 'the frame is never changed by the renderer');
  // Empty view corner: nothing.
  intents.length = 0;
  click({ x: 5, y: 895 }, 20);
  assert.equal(intents.length, 0, 'only rivals preview-fell');
});

await checkAsync('adapter: keys 1-5 stay the page\'s; a rival ticked from its drawn crown comes back as a Preview Fell stump with its pill', async () => {
  for (const key of ['1', '2', '3', '4', '5']) {
    const digit = pressKey(key);
    assert.ok(!digit.prevented && !digit.stopped, key + ': the renderer leaves 1-5 to the page (its Fell draft tick)');
  }
  // main.js sends both 1-5 and this rank-toggle intent to the same toggleCompetitorRank (real main.js dispatch is checked in
  // tests/time-safety-shortcuts, I01). Here the draft in the next frame comes from the adapter's own intent, not a fixture.
  intents.length = 0;
  click(stemPoint('MA-R1-0014'), 30);
  assert.equal(intents.length, 1);
  a.render(frameOf(2, { draftIds: intents.filter((i) => i.kind === 'rank-toggle' && !i.pressed).map((i) => i.treeId) }));
  await flush();
  const ci = d().cropInspection;
  assert.ok(a.getCropInspectionState().phase === 'open' && ci.layer.clarity.previewFelled === 1 && ci.layer.clarity.openedLightCells > 0);
  assert.ok(/felled · light opened/.test(host.svg.innerHTML) && ci.overlay.tagsShown >= 1, 'the preview-felled rival keeps its "felled · light opened" pill in Hover mode');
  assert.deepEqual(ci.overlay.tagged, ['MA-R1-0014'], 'only the felled rival keeps a tag');
  a.render(frameOf(3));
  await flush();
  assert.equal(d().cropInspection.layer.clarity.previewFelled, 0, 'unticked: back to a standing rival');
});

check('adapter: Shift+T toggles Hover / Ranked tags only while inspecting; Ranked tags the Crop Tree and its 1-5 competitors only', () => {
  for (const key of ['t', 'T']) {
    const plain = pressKey(key);
    assert.ok(!plain.prevented && !plain.stopped && a.getCropInspectionState().tagMode === 'hover', key + ' left to Overhead');
  }
  const e = pressKey('T', { shiftKey: true });
  assert.ok(e.prevented && e.stopped && a.getCropInspectionState().tagMode === 'ranked', 'Shift+T: Ranked');
  const ov = d().cropInspection.overlay;
  const inside = 1 + bmodel.competitors.length + bmodel.neighbours.length;
  const ranked = [cropId, ...bmodel.competitors.map((c) => c.treeId)].sort();
  assert.deepEqual(ov.tagged.slice().sort(), ranked, `the Crop Tree and its ${bmodel.competitors.length} competitors tagged, not all ${inside} trees`);
  assert.ok(ov.tagsShown <= 6 && ov.tagsShown < inside && ov.tagsCrowded === 0);
  assert.ok(!pressKey('t', { ctrlKey: true }).prevented && a.getCropInspectionState().tagMode === 'ranked', 'Ctrl+T is left to the browser');
  const again = pressKey('T', { shiftKey: true });
  assert.ok(again.prevented && again.stopped && a.getCropInspectionState().tagMode === 'hover', 'Shift+T again: Hover');
  for (const key of ['c', 'h', 'z', 'r', 'q', 'e', 'g', 'x', 'Escape', '2']) assert.ok(!pressKey(key).prevented, key + ' left to the page while inspecting');
});

check('adapter: T or Shift+T typed into an input, textarea or editable field never toggles the tags (also when one has focus)', () => {
  const node = (localName, extra = {}) => ({ nodeType: 1, localName, parentElement: null, isContentEditable: false, getAttribute: () => null, ...extra });
  const fields = [node('input'), node('textarea'), node('div', { isContentEditable: true }), node('span', { parentElement: node('div', { getAttribute: (k) => (k === 'contenteditable' ? 'true' : null) }) })];
  const before = a.getCropInspectionState().tagMode;
  const assertTyped = (target) => {
    for (const [key, shiftKey] of [['t', false], ['T', false], ['T', true]]) {
      const e = pressKey(key, { target, shiftKey });
      assert.ok(!e.prevented && !e.stopped && a.getCropInspectionState().tagMode === before, (shiftKey ? 'Shift+' : '') + key + ' in <' + target.localName + '>: typed, not taken');
    }
  };
  for (const target of fields) assertTyped(target);
  globalThis.document.activeElement = node('input');
  assertTyped(node('div'));
  globalThis.document.activeElement = null;
  const canvas = pressKey('T', { target: node('canvas'), shiftKey: true });
  assert.ok(canvas.prevented && canvas.stopped && a.getCropInspectionState().tagMode !== before, 'Shift+T on the stand itself still toggles');
  pressKey('T', { shiftKey: true });
  assert.equal(a.getCropInspectionState().tagMode, before);
});

check('adapter: the page\'s Overlays floor-light choice (setCropInspectionLight) switches Off / Light Map / Light + Sun Shafts', () => {
  assert.equal(a.setCropInspectionLight('shafts'), true);
  assert.ok(a.getCropInspectionState().lightMode === 'shafts' && d().cropInspection.layer.clarity.shaftsVisible);
  a.setCropInspectionLight('off');
  assert.ok(!d().cropInspection.layer.clarity.lightVisible && !d().cropInspection.layer.clarity.shaftsVisible);
  assert.equal(a.setCropInspectionLight('nonsense'), false, 'an unknown mode is refused');
  a.setCropInspectionLight('map');
  assert.ok(a.getCropInspectionState().lightMode === 'map' && d().cropInspection.layer.clarity.lightVisible);
  assert.ok(a.getCropInspectionState().blowUp === 1, 'spread stays at its default');
  assert.equal(bar.nodes.length, 0, 'still nothing added to the page');
});

check('adapter: an ordinary neighbour is tagged only while the pointer is on its floor disc (shown on enter, hidden on leave)', () => {
  const ov0 = d().cropInspection.overlay;
  const disc = ov0.hoverDiscs.find((t) => t.role === 'ordinary' && t.x > 20 && t.x < 1580 && t.y > 140 && t.y < 880);
  assert.ok(disc, 'an ordinary neighbour disc in view');
  assert.ok(!ov0.tagged.includes(disc.treeId), 'not tagged before the pointer comes');
  lastOf('pointermove')({ buttons: 0, clientX: disc.x, clientY: disc.y, pointerId: 8 });
  runFrames(performance.now());
  assert.equal(a.getCropInspectionState().hoverId, disc.treeId, 'the pointer on its disc hovers it');
  assert.ok(d().cropInspection.overlay.tagged.includes(disc.treeId), 'enter: its tag shows');
  lastOf('pointermove')({ buttons: 0, clientX: 5, clientY: 895, pointerId: 8 });
  runFrames(performance.now());
  assert.ok(a.getCropInspectionState().hoverId === null && !d().cropInspection.overlay.tagged.includes(disc.treeId), 'leave: its tag is gone at once');
  lastOf('pointermove')({ buttons: 0, clientX: disc.x, clientY: disc.y, pointerId: 8 });
  runFrames(performance.now());
  lastOf('pointerleave')({});
  assert.ok(a.getCropInspectionState().hoverId === null && !d().cropInspection.overlay.tagged.includes(disc.treeId), 'leaving the stand view hides it too');
});

check('adapter: hovering a tree shows its tag, crown footprint and readout (pointer cursor on rivals)', () => {
  const pt = stemPoint('MA-R2-0001');
  lastOf('pointermove')({ buttons: 0, clientX: pt.x, clientY: pt.y, pointerId: 9 });
  runFrames(performance.now());
  const st = a.getCropInspectionState();
  assert.equal(st.hoverId, 'MA-R2-0001', 'the hovered tree is the rival drawn there');
  const ov = d().cropInspection.overlay;
  assert.ok(ov.tagsShown === 1 && ov.readout[0].includes('Rival 2') && /Floor light under the crown/.test(ov.readout.join('\n')), ov.readout.join(' | '));
  lastOf('pointerleave')({});
  assert.equal(a.getCropInspectionState().hoverId, null);
});

await checkAsync('adapter: close puts the badges, the overlay and the bar back exactly; outside the inspection T and the locked keys are untouched', async () => {
  a.closeCropInspection({ immediate: true });
  await flush();
  assert.ok(!a.getCropInspectionState().active && host.svg === null, 'overlay removed');
  assert.ok(bar.nodes.length === 0 && !bar.listeners.has('click'), 'nothing was added to the page, nothing to remove');
  const before = globalThis.__badgeBefore;
  const now = badgesMesh();
  assert.ok(before !== null && now && [...now.instanceMatrix.array].every((v, i) => v === before[i]), 'badges exactly where they were');
  for (const key of ['t', 'T', 'c', 'h', 'z', 'r', 'q', 'e', 'g', 'x', 'Escape', '1', '5']) assert.ok(!pressKey(key).prevented, key + ' not taken by the renderer outside the inspection');
});

await checkAsync('adapter: candidate lists that arrive after opening take the stand again; a frame with no light cells disables light', async () => {
  // The page reads the engine candidate lists when the inspection opens: the first frames can come without them.
  a.render(frameOf(4, { candidates: false }));
  await flush();
  a.openCropInspection({ model: bmodel, reducedMotion: true, prepare: false });
  assert.equal((host.svg.innerHTML.match(/data-marker="potential/g) || []).length, 0, 'no candidates yet: no potential markers');
  const attachments = d().cropInspection.attachments;
  a.render(frameOf(4)); // same scene revision: no stand rebuild, only the candidate lists arrived
  await flush();
  assert.equal(d().cropInspection.attachments, attachments + 1, 'taken again once, exactly');
  assert.equal((host.svg.innerHTML.match(/data-marker="potential/g) || []).length, 1, 'only the Habitat marker appears with Crop candidates off');
  a.render(frameOf(4));
  await flush();
  assert.equal(d().cropInspection.attachments, attachments + 1, 'an unchanged frame does not take the stand again');
  a.closeCropInspection({ immediate: true });
  await flush();
  // A frame genuinely without engine light cells: nothing is drawn whatever the Overlays choice.
  a.render(frameOf(5, { light: false }));
  await flush();
  a.openCropInspection({ model: bmodel, reducedMotion: true, prepare: false });
  const st = a.getCropInspectionState();
  assert.ok(st.lightAvailable === false && d().cropInspection.layer.clarity.lightCells === 0 && d().cropInspection.layer.clarity.shafts === 0);
  a.setCropInspectionLight('shafts');
  assert.ok(!d().cropInspection.layer.clarity.lightVisible && !d().cropInspection.layer.clarity.shaftsVisible, 'no light cells: nothing drawn even with shafts chosen');
  a.closeCropInspection({ immediate: true });
  await flush();
  a.destroy();
});

console.log(`inspect-stand-clarity: ${passed} checks PASS`);
