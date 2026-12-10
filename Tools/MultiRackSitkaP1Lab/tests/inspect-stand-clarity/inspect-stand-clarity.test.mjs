#!/usr/bin/env node
// Inspect Stand clarity + Floor Light & Sun Shafts (task inspect-stand-clarity-light, 2026-12-10).
// Plain Node, deterministic, no browser and no WebGL. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs
// Part A asserts the pure helpers and the inspection layer in src/Ui/multi/map/view25d/turntable.js:
//   split rival coding (strength bands from the engine share / rank, natural crowns, strength-tinted lower trunks, floor
//   lines, solid / dashed / thin rims, overtopping callouts only with the Crop Top Wire, no half-ring); persistent gold
//   selected Crop Trees and quiet potential Crop / Habitat / large trees, ordinary trees as bark discs; the 1.65x patch
//   blow-up with true-position marks; ring-dial micro-pills and DBH chips, Hover vs All tags, de-overlapped above the bottom
//   bar at 1920x1080 and 1280x720; Off / Light Map / Light + Sun Shafts drawn only from the engine light cells; Preview Fell.
// Part B mounts the real adapter (WebGLRenderer swapped for a stand-in, as test-instand-inspection.mjs) and drives it through
//   its own pointer / key listeners and the controls it adds to a stand-in inspection bar: click Preview Fell sends only the
//   page's rank-toggle intent (no engine call, no time step, the frame untouched), T toggles tags only while inspecting, the
//   light / tag / spread / wire controls, hover readout, and an exact restore on close (badges, overlay, controls).
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';
import * as T from '../../src/Ui/multi/map/view25d/turntable.js';
import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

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
    { geometry: crownGeo, material: foliage, node: 'Crown', role: 'foliage' },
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

// ---- Split rival coding ------------------------------------------------------------------------------------------------------
check('rival strength bands come from the engine share (rank only when no share): Strong / Moderate / Low', () => {
  assert.deepEqual(model.competitors.map((c) => [c.treeId, T.rivalStrengthOf(c)]), [['R1', 'Strong'], ['R2', 'Moderate'], ['R3', 'Low'], ['R4', 'Low']]);
  assert.equal(T.rivalStrengthOf({ rank: 1, sharePercent: 10 }), 'Strong');
  assert.equal(T.rivalStrengthOf({ rank: 1, sharePercent: 5 }), 'Moderate');
  assert.equal(T.rivalStrengthOf({ rank: 1, sharePercent: 4.99 }), 'Low');
  assert.deepEqual([1, 2, 3, 4, 5].map((rank) => T.rivalStrengthOf({ rank })), ['Strong', 'Moderate', 'Moderate', 'Low', 'Low']);
});

check('strength rims read in greyscale: solid bold (Strong), dashed (Moderate), thin (Low); never colour alone', () => {
  const S = T.RIVAL_CODING;
  assert.ok(S.Strong.rimPx >= 3 && S.Strong.rimDash === null, 'Strong: solid and bold');
  assert.ok(typeof S.Moderate.rimDash === 'string' && S.Moderate.rimDash.length > 0, 'Moderate: dashed');
  assert.ok(S.Low.rimPx <= 1.2 && S.Low.rimDash === null, 'Low: thin and solid');
  assert.ok(S.Strong.rimPx > S.Moderate.rimPx && S.Moderate.rimPx > S.Low.rimPx, 'widths step down');
  assert.ok(S.Strong.dialTurn === 1 && S.Moderate.dialTurn === 0.5 && S.Low.dialTurn === 0.25, 'ring dial: full / half / quarter');
});

check('split coding in the layer: natural crowns, strength-tinted bare lower trunks, floor lines to the Crop Tree, no half-ring', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1, ...candidates });
  const c = layer.stats().clarity;
  assert.equal(c.sleeves, 3, 'R1, R2 and R4 get a tinted lower trunk');
  assert.equal(c.sleevesSkipped, 1, 'R3 has no recorded crown base: no bare-trunk height invented');
  assert.equal(c.links, 4, 'one floor line per standing rival');
  const all = nodesOf(layer.group);
  const sleeves = all.filter((o) => o.isMesh && /^inspection-sleeve-/.test(o.material.name));
  const byName = Object.fromEntries(sleeves.map((o) => [o.material.name, o]));
  assert.equal(byName['inspection-sleeve-strong'].material.color.getHexString(), new Color(T.RIVAL_CODING.Strong.colour).getHexString());
  assert.equal(byName['inspection-sleeve-moderate'].material.color.getHexString(), new Color(T.RIVAL_CODING.Moderate.colour).getHexString());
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

check('overlay: strength rims on standing rivals; "▲ +X.Xm" callouts only while the Crop Top Wire is on', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1 });
  const input = { items: layer.overlayItems(), project: projectFor(1920, 1080, 22), pxPerM: 22, viewport: VP1080, tagMode: 'hover' };
  const on = T.inspectOverlayMarkup({ ...input, topWire: true });
  assert.deepEqual(on.rims.map((r) => [r.treeId, r.strength]), [['R1', 'Strong'], ['R2', 'Moderate'], ['R3', 'Low'], ['R4', 'Low']]);
  const rimTag = (s) => on.markup.match(new RegExp('<path [^>]*data-rim="' + s + '"[^>]*/>'))[0];
  assert.ok(/stroke-width="3\.4"/.test(rimTag('Strong')) && !/stroke-dasharray/.test(rimTag('Strong')), 'Strong rim: bold, solid');
  assert.ok(/stroke-dasharray="8 5"/.test(rimTag('Moderate')), 'Moderate rim: dashed');
  assert.ok(/stroke-width="1"/.test(rimTag('Low')) && !/stroke-dasharray/.test(rimTag('Low')), 'Low rim: thin');
  assert.deepEqual(on.callouts.map((c) => [c.treeId, c.text]), [['R1', '▲ +2.1m']], 'only the rival taller than the Crop Tree');
  assert.equal(T.inspectOverlayMarkup({ ...input, topWire: false }).callouts.length, 0, 'no callout with the wire off');
  assert.ok(!/style=/.test(on.markup), 'no style attributes (the page CSP is style-src \'self\')');
  const wire = nodesOf(layer.group).find((o) => o.name === 'inspection-top-wire');
  assert.ok(wire.visible && layer.setTopWire(false) && wire.visible === false && layer.setTopWire(true) && wire.visible, 'the wire ring toggles');
  layer.dispose();
});

// ---- Selected Crop Trees and quiet potentials ------------------------------------------------------------------------------
check('selected Crop Trees stay gold and solid; potential / large trees are quiet and dashed; ordinary trees are bark discs', () => {
  const sets = T.inspectionTreeSets(model);
  assert.ok(sets.solid.has('OC') && !sets.ghost.has('OC'), 'the nearby selected Crop Tree is drawn solid, never see-through');
  const ctx = { cropTreeId: 'F', competitorRanks: new Map(model.competitors.map((c) => [c.treeId, c.rank])), ...candidates, focalDbhCm: 34 };
  assert.deepEqual(['F', 'R2', 'OC', 'HB', 'PC', 'PH', 'LG', 'OR'].map((id) => T.inspectRoleOf(at(id), ctx)),
    ['focal', 'rival', 'crop', 'habitat', 'potentialCrop', 'potentialHabitat', 'large', 'ordinary']);
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1, ...candidates });
  const all = nodesOf(layer.group);
  const lineMat = (name) => all.find((o) => o.isLine && o.material.name === name)?.material;
  assert.ok(lineMat('inspection-rim-potentialCrop').isLineDashedMaterial && lineMat('inspection-rim-potentialCrop').color.getHexString() === 'd2bc74');
  assert.ok(lineMat('inspection-rim-potentialHabitat').isLineDashedMaterial && lineMat('inspection-rim-large').isLineDashedMaterial);
  assert.ok(all.some((o) => o.material && o.material.name === 'inspection-footprint-bark-disc'), 'ordinary neighbour: bark disc');
  assert.equal(lineMat('inspection-rim-crop').color.getHexString(), 'f5d57a', 'gold rings for Crop Trees');
  const out = T.inspectOverlayMarkup({ items: layer.overlayItems(), project: projectFor(1920, 1080, 22), pxPerM: 22, viewport: VP1080, tagMode: 'hover' });
  const marker = (id) => out.markers.find((m) => m.treeId === id);
  for (const id of ['F', 'OC', 'OUTC']) assert.ok(marker(id) && marker(id).kind === 'crop' && marker(id).opacity === 1, id + ': solid gold marker, always shown');
  assert.equal(marker('HB').kind, 'habitat');
  assert.ok(marker('PC').opacity < 1 && marker('PH').opacity < 1, 'potential trees: quiet markers');
  assert.ok(!marker('OR') && !marker('LG'), 'ordinary and large trees carry no crown marker');
  assert.ok(/data-marker="potentialCrop"[^>]*/.test(out.markup) && /fill="none" stroke="#d2bc74"/.test(out.markup), 'potential Crop marker hollow and muted');
  assert.equal(out.tags.length, 0, 'Hover mode with nothing hovered: no tags, the floor stays clear');
  layer.dispose();
});

// ---- Patch blow-up -----------------------------------------------------------------------------------------------------------
check('patch blow-up: exactly 1.65x in the core, easing to the drawn edge, true beyond the radius and at 1.0x', () => {
  assert.equal(T.DEFAULT_BLOW_UP, 1.65);
  const e = T.blowUpEdgesOf(model, 1.65);
  for (const d of [0.5, 1, 2, 3, e.innerM]) assert.ok(near(T.blownUpDistanceM(d, e), d * 1.65), 'core x1.65 at ' + d);
  // Inside the inspection radius the drawn distance always increases, so the inspected trees never swap places. (Trees beyond
  // the radius are never moved; the drawn edge sits only half a typical tree gap past the radius.)
  let prev = 0;
  for (let d = 0.05; d <= e.radiusM; d += 0.05) {
    const v = T.blownUpDistanceM(d, e);
    assert.ok(v > prev, 'always increasing inside the radius');
    prev = v;
  }
  assert.ok(e.outerM - e.radiusM <= 0.5 * T.blowUpEdgesOf(model, 1.65).outerM, 'drawn edge close to the radius');
  assert.ok(near(T.blownUpDistanceM(e.radiusM, e), e.outerM) && e.outerM > e.radiusM, 'radius edge -> drawn edge');
  assert.equal(T.blownUpDistanceM(e.radiusM + 0.01, e), e.radiusM + 0.01, 'beyond the radius: true distance');
  const one = T.blowUpEdgesOf(model, 1);
  assert.equal(T.blownUpDistanceM(3, one), 3, '1.0x: true positions');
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
  const faded = [...nodesOf(layer.ghostScene)].filter((o) => o.isInstancedMesh && o.count > 0 && o.material.name.startsWith('inspection-ghost-colour'));
  const fadedXs = faded.flatMap((m) => [...Array(m.count).keys()].map((i) => m.instanceMatrix.array[i * 16 + 12]));
  assert.ok(fadedXs.includes(at('FAR').xM), 'a tree in the way is never moved');
  assert.ok(!pl.has('OUTC') && !pl.has('FAR'), 'only the inspected trees have a blown-up place');
  layer.dispose();
});

// ---- Ring-dial micro-pills and DBH chips -----------------------------------------------------------------------------------
check('tag text: ring-dial micro-pills for rivals, compact DBH chips for every other tree', () => {
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 1, sharePercent: 17.2, overtops: true, dbhCm: 45 }).text, '① 17% · ▲ · 45cm');
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 2, sharePercent: 7, overtops: false, dbhCm: 31, candidate: '◇' }).text, '② 7% · 31cm ◇');
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 3, sharePercent: 3, dbhCm: 28, candidate: '⬡' }).text, '③ 3% · 28cm ⬡');
  assert.equal(T.tagSpecOf({ role: 'rival', rank: 1, felled: true, dbhCm: 45 }).text, '① felled · light opened');
  assert.equal(T.tagSpecOf({ role: 'focal', dbhCm: 34 }).text, '◆ 34cm');
  assert.equal(T.tagSpecOf({ role: 'crop', dbhCm: 33 }).text, '◆ 33cm');
  assert.equal(T.tagSpecOf({ role: 'potentialCrop', dbhCm: 35 }).text, '◇ 35cm');
  assert.equal(T.tagSpecOf({ role: 'potentialHabitat', dbhCm: 35 }).text, '⬡ 35cm');
  assert.equal(T.tagSpecOf({ role: 'habitat', dbhCm: 40 }).text, '⬢ 40cm');
  assert.equal(T.tagSpecOf({ role: 'ordinary', dbhCm: 24, speciesLabel: 'Sitka spruce' }).text, '○ Sitka 24cm');
  assert.equal(T.tagSpecOf({ role: 'large', dbhCm: 44, speciesLabel: 'Sessile oak' }).text, '○ Oak 44cm');
  assert.ok(T.tagSpecOf({ role: 'potentialCrop', dbhCm: 35 }).dashed, 'potential chips are dashed (quiet)');
});

check('Hover mode tags only the hovered tree (plus preview-felled rivals); All mode tags every tree in the slice', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65, proposedIds: new Set(['R2']), ...candidates });
  const base = { items: layer.overlayItems(), project: projectFor(1920, 1080, 22), pxPerM: 22, viewport: VP1080, topWire: true };
  const hover = T.inspectOverlayMarkup({ ...base, tagMode: 'hover', hoverId: 'OR' });
  assert.deepEqual(hover.tags.filter((t) => t.shown).map((t) => t.id).sort(), ['OR', 'R2']);
  assert.equal(hover.tags.find((t) => t.id === 'R2').spec.text, '② felled · light opened', 'a preview-felled rival keeps its pill');
  assert.ok(hover.readout[1].startsWith('DBH 24 cm') && /data-pool="OR"/.test(hover.markup), 'hovered tree: crown footprint and readout');
  const inside = base.items.filter((i) => !i.outer).length;
  const all = T.inspectOverlayMarkup({ ...base, tagMode: 'all' });
  assert.equal(all.tags.filter((t) => t.shown).length, inside, `All (T): all ${inside} trees in the slice tagged`);
  assert.equal(T.overlappingTagPairs(all.tags), 0);
  layer.dispose();
});

check('All (T) tags are de-overlapped above the bottom bar at 1920x1080 and 1280x720 (dense spruce patch)', () => {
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
    const out = T.inspectOverlayMarkup({ items: layer.overlayItems(), project: projectFor(vp.width, vp.height, vp.height / 40), pxPerM: vp.height / 40, viewport: vp, tagMode: 'all' });
    assert.ok(out.tags.every((t) => t.shown) && T.overlappingTagPairs(out.tags) === 0 && out.tags.every((t) => t.top + t.h <= vp.height - vp.bottom));
  }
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

check('floor light cells come only from the engine cells already in the frame (none without the Light overlay)', () => {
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
  const want = T.brightestCells(lc, T.SUN_SHAFTS.count).map((c) => Number((T.SUN_SHAFTS.opacity * c.lightIndex).toFixed(6))).sort();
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
  const under = T.cellsUnderCrown(lc, at('R1'));
  assert.ok(under.length > 0 && c.openedLightCells === under.length, `opened-light cue on the ${under.length} engine cells under the felled crown`);
  assert.equal(c.shafts, Math.min(T.SUN_SHAFTS.count, lc.length) + 1, 'one more, brighter shaft over the gap');
  assert.equal(c.sleeves, 2, 'a felled rival has no tinted trunk');
  assert.equal(c.links, 3, 'and no floor line');
  const all = nodesOf(layer.group);
  assert.ok(all.some((o) => o.isMesh && o.material.name === 'inspection-preview-stump') && all.some((o) => o.isLine && o.material.name === 'inspection-freed-crown'));
  const felledIds = nodesOf(layer.ghostIdScene).filter((o) => o.isInstancedMesh && o.count > 0 && o.material.uniforms.uIsFar.value === 2);
  assert.ok(felledIds.length > 0, 'the felled rival is drawn with the faint felled flag');
  const composite = all.find((o) => o.name === 'inspection-ghost-composite');
  assert.ok(composite.material.fragmentShader.includes('felledOf') && composite.material.uniforms.uFelledInterior.value < 0.5);
  assert.equal(layer.stats().ghostTrees, openLayer(stand, { blowUp: 1.65 }).stats().ghostTrees + 1, 'counted with the see-through copies');
  layer.dispose();
});

check('player copy says racks, never lanes or areas', () => {
  const stand = standFixture();
  const layer = openLayer(stand, { blowUp: 1.65, lightCells: T.lightCellsFor(lightFrame, model), proposedIds: new Set(['R1']), ...candidates });
  const copy = [T.INSPECT_STAND_NOTE, ...Object.values(T.LIGHT_MODE_LABELS),
    ...layer.overlayItems().flatMap((it) => T.inspectReadoutLines(it, true)), ...layer.overlayItems().flatMap((it) => T.inspectReadoutLines(it, false))].join('\n');
  assert.ok(!/\blanes?\b|\bareas?\b/i.test(copy), 'no "lane" / "area" in player copy');
  assert.ok(/racks/.test(T.INSPECT_STAND_NOTE));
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
r1[8] = { ...r1[8], heightM: 20.4 }; // MA-R1-0009, a near neighbour
r1[13] = { ...r1[13], heightM: 21.3 }; // MA-R1-0014, competitor 1, taller than the Crop Tree
const r2 = [tr('MA-R2-0001', 43, 16), tr('MA-R2-0002', 43, 10), tr('MA-R2-0003', 70, 30)];
const cells = lightCellGrid(36, 16);
const areaOf = (id, x0, list, withLight) => ({ areaId: id, extent: { minXM: x0, minZM: 0, sideM: 40 }, polygon: P([[x0, 0], [x0 + 40, 0], [x0 + 40, 40], [x0, 40]]),
  groundElevations: [], planted: [], items: list, overlayCells: withLight ? cells.filter((c) => (c.polygon[0].xm < 40) === (x0 === 0)) : [] });
const cropId = 'MA-R1-0015';
const topFive = ['MA-R1-0014', 'MA-R2-0001', 'MA-R1-0010', 'MA-R1-0020'].map((treeId, i) => ({ treeId, sharePercent: 30 - i * 9, blockedReason: null }));
const frameOf = (revision, extra = {}) => {
  const withLight = extra.light !== false;
  return Object.freeze({ areaId: 'MA-R1', sceneRevision: revision, mapMode: 'tree', overlay: withLight ? 'light' : 'off', draftIds: extra.draftIds || [],
    visibleAreas: [areaOf('MA-R1', 0, r1, withLight), areaOf('MA-R2', 40, r2, withLight)], selection: { kind: 'tree', areaId: 'MA-R1', id: cropId },
    competition: { targetTreeId: cropId, topFive }, candidateHalos: { crop: [{ areaId: 'MA-R1', treeId: 'MA-R1-0019' }], habitat: [] } });
};
const bmodel = T.buildTurntableModel({ racks: [{ areaId: 'MA-R1', label: 'MA-R1', items: r1 }, { areaId: 'MA-R2', label: 'MA-R2', items: r2 }],
  competition: { targetTreeId: cropId, topFive } }, cropId);

const A = await import(adapterUrl);
const a = A.createView25dRenderer();
const intents = [];
const frame1 = frameOf(1);
a.mount(host, { initialFrame: frame1, onIntent: (i) => intents.push(i) });
a.render(frame1);
await flush();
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

check('adapter: opens at the 1.65x blow-up with the engine light cells, controls added to the inspection bar', () => {
  const badgeBefore = badgesMesh() ? badgesMesh().instanceMatrix.array.slice() : null;
  globalThis.__badgeBefore = badgeBefore;
  assert.equal(a.openCropInspection({ model: bmodel, reducedMotion: true, prepare: false }), true);
  const st = a.getCropInspectionState();
  assert.ok(st.phase === 'open' && st.blowUp === 1.65 && st.lightMode === 'map' && st.lightAvailable === true && st.tagMode === 'hover' && st.topWire === true);
  const ci = d().cropInspection;
  assert.ok(ci.layer.clarity.movedTrees > 0 && ci.layer.clarity.lightCells > 0 && ci.layer.clarity.lightVisible && !ci.layer.clarity.shaftsVisible);
  assert.ok(badgeBefore !== null && ci.badgesMoved > 0 && ci.badgesMoved === badgesMesh().count, `every ranked badge the stand draws follows its rival (${ci.badgesMoved} of ${badgesMesh().count} moved)`);
  assert.ok(bar.nodes.every((n) => !/style=/.test(n.html)), 'controls markup has no style attributes (page CSP)');
  assert.ok(host.svg && /data-rim="Strong"/.test(host.svg.innerHTML) && ci.overlay.rims.length === 4, 'the overlay draws the four rival rims');
  assert.deepEqual(bar.buttons.map((b) => b.label), ['Off', 'Light Map', 'Light + Sun Shafts', 'Hover', 'All (T)', 'True 1.0×', 'Open 1.65×', 'Top wire']);
  assert.deepEqual([bar.pressed('light'), bar.pressed('tags'), bar.pressed('blow-up'), bar.pressed('top-wire')], [['map'], ['hover'], ['1.65'], ['toggle']]);
  assert.ok(/Fell draft only/.test(bar.querySelector('[data-inspect-stand="note"]').textContent));
  assert.ok(ci.overlay.callouts.includes('▲ +2.3m'), 'the taller competitor 1 gets its overtopping callout beside its badge');
});

check('adapter: a click on a rival previews felling through the page\'s rank-toggle intent only (no engine call, no time step)', () => {
  const frameBefore = JSON.stringify(frame1);
  const target = d().cropInspection.overlay.targets.find((t) => t.role === 'rival' && t.rank === 1);
  intents.length = 0;
  lastOf('pointerdown')({ button: 0, buttons: 1, clientX: target.x, clientY: target.y, pointerId: 7 });
  lastOf('pointerup')({ button: 0, buttons: 0, clientX: target.x, clientY: target.y, pointerId: 7 });
  assert.equal(intents.length, 1);
  assert.deepEqual({ kind: intents[0].kind, treeId: intents[0].treeId, rank: intents[0].rank, pressed: intents[0].pressed }, { kind: 'rank-toggle', treeId: 'MA-R1-0014', rank: 1, pressed: false });
  assert.equal(JSON.stringify(frame1), frameBefore, 'the frame is never changed by the renderer');
  // A click on the Crop Tree (not a rival) sends nothing.
  const crop = d().cropInspection.overlay.targets.find((t) => t.role === 'focal');
  lastOf('pointerdown')({ button: 0, buttons: 1, clientX: crop.x, clientY: crop.y, pointerId: 8 });
  lastOf('pointerup')({ button: 0, buttons: 0, clientX: crop.x, clientY: crop.y, pointerId: 8 });
  assert.equal(intents.length, 1, 'only rivals preview-fell');
});

await checkAsync('adapter: keys 1-5 stay the page\'s (Fell draft tick); the ticked rival is drawn as a Preview Fell stump with its pill', async () => {
  const digit = pressKey('1');
  assert.ok(!digit.prevented && !digit.stopped, 'the renderer leaves 1-5 to the page (its Fell draft tick)');
  const mainSrc = readFileSync(join(dir, '../../main.js'), 'utf8');
  assert.ok(/function onCropInspectionKey[\s\S]*?\^\[1-5\]\$[\s\S]*?tickCompetitorByKey\(event\.key, event\)/.test(mainSrc), 'the page routes 1-5 to the Fell draft tick while inspecting');
  // The page ticks it in its draft and redraws: the frame now lists it (as main.js does after toggleDraft).
  a.render(frameOf(2, { draftIds: ['MA-R1-0014'] }));
  await flush();
  const ci = d().cropInspection;
  assert.ok(a.getCropInspectionState().phase === 'open' && ci.layer.clarity.previewFelled === 1 && ci.layer.clarity.openedLightCells > 0);
  assert.ok(/felled · light opened/.test(host.svg.innerHTML) && ci.overlay.tagsShown >= 1, 'the preview-felled rival keeps its "felled · light opened" pill in Hover mode');
  assert.ok(!ci.overlay.rims.some((r) => r.treeId === 'MA-R1-0014'), 'no strength rim on a felled rival');
  a.render(frameOf(3));
  await flush();
  assert.equal(d().cropInspection.layer.clarity.previewFelled, 0, 'unticked: back to a standing rival');
});

check('adapter: T toggles Hover / All tags only while inspecting; All de-overlaps every tree in the slice', () => {
  const e = pressKey('t');
  assert.ok(e.prevented && e.stopped && a.getCropInspectionState().tagMode === 'all', 'T: All');
  const ov = d().cropInspection.overlay;
  const inside = 1 + bmodel.competitors.length + bmodel.neighbours.length;
  assert.ok(ov.tagsShown === inside && ov.tagsLeftOut === 0, `all ${inside} trees in the slice tagged, none left out`);
  assert.deepEqual(bar.pressed('tags'), ['all']);
  assert.ok(!pressKey('t', { ctrlKey: true }).prevented && a.getCropInspectionState().tagMode === 'all', 'Ctrl+T is left to the browser');
  assert.ok(pressKey('T').prevented && a.getCropInspectionState().tagMode === 'hover', 'T again: Hover');
  for (const key of ['c', 'h', 'z', 'r', 'q', 'e', 'g', 'x', 'Escape', '2']) assert.ok(!pressKey(key).prevented, key + ' left to the page while inspecting');
});

check('adapter: the bar controls switch Floor Light, tags, spread and Crop Top Wire', () => {
  bar.press('light', 'shafts');
  assert.ok(a.getCropInspectionState().lightMode === 'shafts' && d().cropInspection.layer.clarity.shaftsVisible && bar.pressed('light')[0] === 'shafts');
  bar.press('light', 'off');
  assert.ok(!d().cropInspection.layer.clarity.lightVisible && !d().cropInspection.layer.clarity.shaftsVisible);
  bar.press('light', 'map');
  const attachments = d().cropInspection.attachments;
  bar.press('blow-up', '1');
  assert.ok(a.getCropInspectionState().blowUp === 1 && d().cropInspection.layer.clarity.movedTrees === 0 && d().cropInspection.attachments === attachments + 1, 'True 1.0x');
  bar.press('blow-up', '1.65');
  assert.ok(a.getCropInspectionState().blowUp === 1.65 && d().cropInspection.layer.clarity.movedTrees > 0, 'Open 1.65x');
  bar.press('top-wire', 'toggle');
  assert.ok(a.getCropInspectionState().topWire === false && d().cropInspection.overlay.callouts.length === 0, 'wire off: no overtopping callouts');
  bar.press('top-wire', 'toggle');
  assert.ok(a.getCropInspectionState().topWire === true && d().cropInspection.overlay.callouts.length === 1);
  assert.ok(bar.press('tags', 'all') && a.getCropInspectionState().tagMode === 'all');
  bar.press('tags', 'hover');
});

check('adapter: hovering a tree shows its tag, crown footprint and readout (pointer cursor on rivals)', () => {
  const target = d().cropInspection.overlay.targets.find((t) => t.role === 'rival' && t.rank === 2);
  lastOf('pointermove')({ buttons: 0, clientX: target.x, clientY: target.y, pointerId: 9 });
  runFrames(performance.now());
  const st = a.getCropInspectionState();
  assert.equal(st.hoverId, target.treeId);
  const ov = d().cropInspection.overlay;
  assert.ok(ov.tagsShown === 1 && ov.readout[0].includes('Rival 2') && /Floor light under the crown/.test(ov.readout.join('\n')), ov.readout.join(' | '));
  lastOf('pointerleave')({});
  assert.equal(a.getCropInspectionState().hoverId, null);
});

await checkAsync('adapter: close puts the badges, the overlay and the bar back exactly; outside the inspection T and the locked keys are untouched', async () => {
  a.closeCropInspection({ immediate: true });
  await flush();
  assert.ok(!a.getCropInspectionState().active && host.svg === null, 'overlay removed');
  assert.ok(bar.nodes.every((n) => n.removed) && !bar.listeners.has('click'), 'controls and note removed, click listener released');
  const before = globalThis.__badgeBefore;
  const now = badgesMesh();
  assert.ok(before !== null && now && [...now.instanceMatrix.array].every((v, i) => v === before[i]), 'badges exactly where they were');
  for (const key of ['t', 'T', 'c', 'h', 'z', 'r', 'q', 'e', 'g', 'x', 'Escape', '1', '5']) assert.ok(!pressKey(key).prevented, key + ' not taken by the renderer outside the inspection');
});

await checkAsync('adapter: without the Light overlay the light buttons are disabled and nothing light-related is drawn', async () => {
  // Without the Light overlay the engine light cells are not in the frame: the light buttons say so and nothing is drawn.
  a.render(frameOf(4, { light: false }));
  await flush();
  a.openCropInspection({ model: bmodel, reducedMotion: true, prepare: false });
  const st = a.getCropInspectionState();
  assert.ok(st.lightAvailable === false && d().cropInspection.layer.clarity.lightCells === 0 && d().cropInspection.layer.clarity.shafts === 0);
  const lightButtons = bar.buttons.filter((b) => !b.node.removed && b.attrs['data-inspect-option'] === 'light');
  assert.ok(lightButtons.filter((b) => b.disabled).map((b) => b.attrs['data-value']).join() === 'map,shafts' && bar.pressed('light').join() === 'off');
  assert.ok(/Light overlay/.test(bar.querySelector('[data-inspect-stand="note"]').textContent));
  a.closeCropInspection({ immediate: true });
  await flush();
  a.destroy();
});

console.log(`inspect-stand-clarity: ${passed} checks PASS`);
