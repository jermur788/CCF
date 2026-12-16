#!/usr/bin/env node
// Crop Tree inspection inside the 2.5D stand view (task instand-crop-flyin-v1, 2026-12-08; model from the Style E turntable).
// Plain Node, no DOM, no browser, no WebGL, deterministic. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/crop-turntable/turntable.test.mjs
// Asserts on src/Ui/multi/map/view25d/turntable.js:
// - model: competitor ranks are 1..5 in exactly the engine order (the fixture's id order and distance order both differ);
//   an engine entry without a drawable tree is skipped without renumbering; shares pass through verbatim, absent stays absent;
// - neighbours: the 9.5 m display radius by xM / zM; felled trees become stumps with no crown fields; a tree missing heightM or
//   radiusM gets no record; the Crop Tree and competitors are never counted as neighbours; no report -> no model;
// - rack completeness: racks total / loaded, contextComplete and the caveat trigger, a rack with no items not loaded;
// - constants: ghost opacities exactly 0.25 / 0.40 / 0.55 with subtle as default; the two named view modes;
// - framing for the stand's orthographic camera, the eased flight path (shortest turn, geometric zoom), the return duration
//   and reduced motion;
// - keyboard orbit / zoom: the pure key mapping, Ctrl / Meta / Alt chords left to the browser, the camera clamps;
// - the material fader: fades only what it should, never touches kept (floor) materials or hidden objects, and restores every
//   transparent / opacity / depthWrite / alphaTest / visible value exactly, once;
// - the inspection layer: solid Crop Tree and competitors, two-pass ghosts at the chosen strength, footprints and stem dots
//   that fade in, nothing pickable, the stand's own geometry and materials never changed or released, and every geometry and
//   material it made released exactly once - over 20 open / close cycles;
// - the separate turntable canvas is retired: no renderer, canvas, OrbitControls or cone placeholder is left in the module.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CAMERA_KEY_STEPS, DEFAULT_GHOST_STRENGTH, DEFAULT_VIEW_MODE, GHOST_LABELS, GHOST_OPACITY, GHOST_EDGE, GHOST_STRENGTHS, INSPECTION_DISPLAY,
  INSPECTION_ORDER, MAX_KEY_GOAL_AHEAD_RAD, NEIGHBOUR_RADIUS_M, VIEW_MODES, applyCameraStep, keyGlideAzimuth, buildTurntableModel, cameraKeyStep, contextCaveat, createGhostCompositeMaterial, createGhostIdMaterial, createInspectionLayer,
  createMaterialFader, createResourceTracker, easeInOutCubic, flightPose, groundRadiusOf, inspectionFraming, inspectionTreeSets,
  returnDurationMs, shortestAngleDelta, blockingTreeIds, createStandTreeHider, BASE_RING_EXTRA_TREES, BASE_RING_STYLES, FAR_GHOST_FACTOR,
  GHOST_MAX_PIXEL_RATIO, TURNTABLE_COLOURS, baseRingRoleOf, baseRingStyleOf, typicalSpacingOf,
} from '../../src/Ui/multi/map/view25d/turntable.js';
import * as TurntableModule from '../../src/Ui/multi/map/view25d/turntable.js';
import { CANDIDATE_RING_BAND, HALO_RINGS } from '../../src/Ui/multi/map/view25d/geometry.js';
import { BoxGeometry, Color, Group, InstancedMesh, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('PASS ' + name);
}

// ---- Fixture: a frozen frame like main.js builds (activeArea.items) and an engine report -----------------------------------
const CROP = { x: 50, z: 50 };
function tree(treeId, dx, dz, extra = {}) {
  return Object.freeze({
    treeId,
    label: treeId,
    speciesLabel: 'Sitka spruce',
    xM: CROP.x + dx,
    zM: CROP.z + dz,
    elevationM: 12,
    heightM: 18,
    dbhCm: 24,
    radiusM: 2.2,
    crownBaseM: 7,
    status: 'Living',
    isCrop: false,
    ...extra,
  });
}

const items = Object.freeze([
  tree('R1-001', 0, 0, { isCrop: true, heightM: 21.5, radiusM: 2.8 }), // the Crop Tree
  tree('R1-009', 1.5, -1.0), // competitor (engine rank 2), also inside the radius
  tree('R1-040', -5.0, 3.0), // competitor (engine rank 1), further away than R1-009
  tree('R1-020', 0, 7.0, { heightM: null }), // competitor (engine rank 4) without a recorded height -> not drawn
  tree('R1-005', 3.0, 3.0, { status: 'PendingFell' }), // competitor (engine rank 5); still standing
  tree('R1-100', 9.5, 0, { isHabitat: true }), // neighbour exactly on the radius -> included (a Habitat Tree)
  tree('R1-101', 9.51, 0), // just outside -> excluded
  tree('R1-102', -2.0, -6.0, { status: 'ApprovedFell', crownBaseM: null }), // standing living neighbour
  tree('R1-103', 2.0, 2.0, { heightM: null }), // missing height -> no 3D record
  tree('R1-104', -3.0, 0, { radiusM: undefined }), // missing crown radius -> no 3D record
  tree('R1-105', 4.0, -4.0, { status: 'Felled', heightM: 17, radiusM: 2.0, dbhCm: 30 }), // old stump
  tree('R1-106', -4.0, -4.0, { status: 'Felled', dbhCm: null }), // felled, no recorded stem size -> nothing
  tree('R1-107', 1.0, 5.0, { status: 'NaturalDead' }), // dead but not felled -> not part of this view
  tree('R1-108', 1.0, 1.0, { zM: null }), // no position -> nothing
  tree('R1-200', 30, 30), // far away
]);

// Engine order on purpose differs from id order (005, 009, 020, 040) and from distance order (009, 005, 040, 020).
const report = Object.freeze({
  targetTreeId: 'R1-001',
  topFive: Object.freeze([
    Object.freeze({ treeId: 'R1-040', sharePercent: 32.4, dbhCm: 24 }),
    Object.freeze({ treeId: 'R1-009', dbhCm: 24 }), // no share sent
    Object.freeze({ treeId: 'R1-777', sharePercent: 12 }), // not in this frame -> skipped, numbers kept
    Object.freeze({ treeId: 'R1-020', sharePercent: 9.5 }), // no recorded height -> skipped, numbers kept
    Object.freeze({ treeId: 'R1-005', sharePercent: 0 }), // a real zero share is passed through
  ]),
});
const frameData = Object.freeze({ items, competition: report });
const model = buildTurntableModel(frameData, 'R1-001');

// ---- Model: competitors -------------------------------------------------------------------------------------------------
check('model is built for a living Crop Tree with a matching engine report, and is frozen', () => {
  assert.ok(model);
  assert.ok(Object.isFrozen(model) && Object.isFrozen(model.competitors) && Object.isFrozen(model.neighbours) && Object.isFrozen(model.stumps));
  assert.equal(model.crop.treeId, 'R1-001');
  assert.equal(model.crop.heightM, 21.5);
  assert.equal(model.crop.radiusM, 2.8);
  assert.equal(model.crop.speciesLabel, 'Sitka spruce');
  assert.equal(model.neighbourRadiusM, 9.5);
});

check('competitor ranks follow exactly the engine order (not id or distance order)', () => {
  const byId = model.competitors.map((c) => c.treeId).slice().sort();
  const engine = model.competitors.map((c) => c.treeId);
  assert.deepEqual(engine, ['R1-040', 'R1-009', 'R1-005']);
  assert.notDeepEqual(engine, byId, 'fixture must differ from id order');
  const dist = (id) => { const t = items.find((i) => i.treeId === id); return Math.hypot(t.xM - CROP.x, t.zM - CROP.z); };
  assert.notDeepEqual(engine, engine.slice().sort((a, b) => dist(a) - dist(b)), 'fixture must differ from distance order');
  assert.deepEqual(model.competitors.map((c) => c.rank), [1, 2, 5]);
});

check('an engine entry without a drawable tree is skipped without renumbering the others', () => {
  assert.deepEqual(model.competitorsNotDrawn.map((c) => [c.rank, c.treeId, c.reason]),
    [[3, 'R1-777', 'not-in-rack'], [4, 'R1-020', 'no-recorded-size']]);
  assert.equal(model.counts.competitors, 3);
  assert.equal(model.counts.competitorsNotDrawn, 2);
  const ranks = [...model.competitors, ...model.competitorsNotDrawn].map((c) => c.rank).sort();
  assert.deepEqual(ranks, [1, 2, 3, 4, 5]);
});

check('shares pass through verbatim; an absent share stays absent (never filled or computed)', () => {
  const [first, second, fifth] = model.competitors;
  assert.equal(first.sharePercent, 32.4);
  assert.equal(Object.hasOwn(second, 'sharePercent'), false);
  assert.equal(fifth.sharePercent, 0);
  assert.equal(Object.hasOwn(first, 'blockedReason'), false, 'no blocked reason invented');
  const withReason = buildTurntableModel({ items, competition: { targetTreeId: 'R1-001', topFive: [{ treeId: 'R1-040', blockedReason: 'Please wait' }] } }, 'R1-001');
  assert.equal(withReason.competitors[0].blockedReason, 'Please wait');
  assert.equal(Object.hasOwn(withReason.competitors[0], 'sharePercent'), false);
});

check('an engine competitor that cannot be drawn keeps its engine share; an absent share stays absent', () => {
  const [third, fourth] = model.competitorsNotDrawn;
  assert.equal(third.sharePercent, 12, 'R1-777 keeps the engine share although it is not in this rack');
  assert.equal(fourth.sharePercent, 9.5, 'R1-020 keeps the engine share although it has no recorded height');
  const noShare = buildTurntableModel({ items, competition: { targetTreeId: 'R1-001', topFive: [{ treeId: 'R1-888' }, { treeId: 'R1-889', sharePercent: 0 }] } }, 'R1-001');
  assert.equal(Object.hasOwn(noShare.competitorsNotDrawn[0], 'sharePercent'), false, 'no share invented');
  assert.equal(noShare.competitorsNotDrawn[1].sharePercent, 0, 'a real zero share is kept');
  assert.ok(Object.isFrozen(noShare.competitorsNotDrawn[0]));
});

check('competitor tree records copy the frame values unchanged', () => {
  const t = model.competitors[0].tree;
  const src = items.find((i) => i.treeId === 'R1-040');
  for (const key of ['treeId', 'label', 'speciesLabel', 'xM', 'zM', 'elevationM', 'heightM', 'dbhCm', 'radiusM', 'crownBaseM', 'status']) {
    assert.equal(t[key], src[key], key);
  }
});

// ---- Model: neighbours and stumps ---------------------------------------------------------------------------------------
check('neighbours are the living trees within the 9.5 m display radius by xM / zM', () => {
  const ids = model.neighbours.map((n) => n.treeId);
  assert.deepEqual(ids, ['R1-100', 'R1-102']);
  assert.ok(ids.includes('R1-100'), 'exactly 9.5 m is inside');
  assert.ok(!ids.includes('R1-101'), '9.51 m is outside');
  assert.ok(!ids.includes('R1-200'));
  assert.equal(NEIGHBOUR_RADIUS_M, 9.5);
});

check('the Crop Tree and competitors are never double-counted as neighbours', () => {
  const ids = new Set(model.neighbours.map((n) => n.treeId));
  assert.ok(!ids.has('R1-001'));
  for (const id of ['R1-040', 'R1-009', 'R1-005', 'R1-020']) assert.ok(!ids.has(id), id);
});

check('a tree missing heightM or radiusM produces no 3D record (missing is never zero)', () => {
  const all = [...model.neighbours, ...model.stumps, ...model.competitors.map((c) => c.tree)].map((t) => t.treeId);
  assert.ok(!all.includes('R1-103'));
  assert.ok(!all.includes('R1-104'));
  assert.equal(model.counts.skippedMissingSize, 3); // R1-103, R1-104 and the felled R1-106 with no stem size
  for (const t of [...model.neighbours, ...model.competitors.map((c) => c.tree)]) {
    assert.ok(Number.isFinite(t.heightM) && Number.isFinite(t.radiusM), t.treeId);
  }
});

check('felled trees become stumps with no crown footprint fields; other dead trees are not drawn', () => {
  assert.deepEqual(model.stumps.map((s) => s.treeId), ['R1-105']);
  const stump = model.stumps[0];
  assert.equal(stump.stumpDiameterM, 0.3);
  assert.equal(Object.hasOwn(stump, 'radiusM'), false);
  assert.equal(Object.hasOwn(stump, 'heightM'), false);
  assert.ok(!model.neighbours.some((n) => n.treeId === 'R1-105'));
  const everything = [...model.neighbours, ...model.stumps].map((t) => t.treeId);
  assert.ok(!everything.includes('R1-107'), 'NaturalDead is not part of this view');
  assert.ok(!everything.includes('R1-108'), 'no position, nothing drawn');
});

check('any living tree with recorded size builds a model (empty competitors without a matching report); dead or unsized trees return null', () => {
  // Wave 2 Stand Inspection generalised buildTurntableModel to inspect any living tree, not only a Crop Tree with a matching
  // competition report: a missing or other-tree report produces zero invented competitors rather than refusing the view.
  const otherTree = buildTurntableModel(frameData, 'R1-040');
  assert.equal(otherTree.crop.treeId, 'R1-040');
  assert.equal(otherTree.competitors.length, 0, 'competition report for another tree adds zero competitors');
  const noReport = buildTurntableModel({ items, competition: null }, 'R1-001');
  assert.equal(noReport.crop.treeId, 'R1-001');
  assert.equal(noReport.competitors.length, 0, 'null competition adds zero competitors');
  const wrongTarget = buildTurntableModel({ items, competition: { targetTreeId: 'R1-009', topFive: [] } }, 'R1-001');
  assert.equal(wrongTarget.competitors.length, 0, 'mismatched target adds zero competitors');
  const notCrop = items.map((i) => (i.treeId === 'R1-001' ? { ...i, isCrop: false } : i));
  const livingOrdinary = buildTurntableModel({ items: notCrop, competition: report }, 'R1-001');
  assert.equal(livingOrdinary.crop.treeId, 'R1-001');
  assert.equal(livingOrdinary.crop.isCrop, false, 'non-crop living tree is inspectable');
  // Trees without recorded size, non-living trees, missing trees and null frames still return null.
  const noHeight = items.map((i) => (i.treeId === 'R1-001' ? { ...i, heightM: null } : i));
  assert.equal(buildTurntableModel({ items: noHeight, competition: report }, 'R1-001'), null);
  assert.equal(buildTurntableModel({ items, competition: report }, 'R1-105'), null, 'felled stump cannot be inspected');
  assert.equal(buildTurntableModel({ items, competition: report }, 'R1-107'), null, 'NaturalDead cannot be inspected');
  assert.equal(buildTurntableModel({ items, competition: report }, 'R1-MISSING'), null, 'unknown tree returns null');
  assert.equal(buildTurntableModel(null, 'R1-001'), null);
  const empty = buildTurntableModel({ items, competition: { targetTreeId: 'R1-001', topFive: [] } }, 'R1-001');
  assert.equal(empty.competitors.length, 0, 'an empty engine list gives no invented competitors');
});

check('items from another rack in the frame: neighbours across the rack line count once; the selected rack wins', () => {
  const otherRack = [
    tree('R2-001', 0, -8.0), // across the rack line, inside the radius -> a neighbour
    { ...items.find((i) => i.treeId === 'R1-100'), xM: CROP.x + 1, zM: CROP.z + 1 }, // repeated id later in the list -> ignored
    { ...items.find((i) => i.treeId === 'R1-001'), isCrop: false }, // repeated crop id -> ignored, the crop stays a Crop Tree
  ];
  const m = buildTurntableModel({ items: [...items, ...otherRack], competition: report }, 'R1-001');
  assert.deepEqual(m.neighbours.map((n) => n.treeId), ['R1-100', 'R1-102', 'R2-001']);
  assert.equal(m.neighbours[0].xM, CROP.x + 9.5, 'first occurrence kept');
  assert.equal(m.crop.treeId, 'R1-001');
});

// ---- Rack completeness (repair round 2) -----------------------------------------------------------------------------------
const rack2Items = Object.freeze([tree('R2-001', 0, -8.0), tree('R2-002', 30, 30)]);
const rack3Items = Object.freeze([tree('R3-001', -8.0, 1.0)]);

check('complete context: three racks all loaded -> contextComplete, 3 of 3, no caveat, neighbours from every rack', () => {
  const m = buildTurntableModel({ racks: [
    { areaId: 'A', label: 'Rack 1', items },
    { areaId: 'B', label: 'Rack 2', items: rack2Items },
    { areaId: 'C', label: 'Rack 3', items: rack3Items },
  ], competition: report }, 'R1-001');
  assert.equal(m.racksTotal, 3);
  assert.equal(m.racksLoaded, 3);
  assert.equal(m.contextComplete, true);
  assert.deepEqual([...m.loadedRackLabels], ['Rack 1', 'Rack 2', 'Rack 3']);
  assert.equal(contextCaveat(m), null, 'nothing extra is said when the context is complete');
  assert.deepEqual(m.neighbours.map((n) => n.treeId), ['R1-100', 'R1-102', 'R2-001', 'R3-001']);
  assert.deepEqual(m.competitors.map((c) => c.treeId), ['R1-040', 'R1-009', 'R1-005'], 'engine order unchanged');
});

check('single-rack input: only the selected rack loaded -> incomplete, 1 of 3, caveat names the loaded rack', () => {
  const m = buildTurntableModel({ racks: [
    { areaId: 'A', label: 'Rack 2', items },
    { areaId: 'B', label: 'Rack 1', items: null }, // detail not loaded by the page
    { areaId: 'C', label: 'Rack 3' }, // no items field at all
  ], competition: report }, 'R1-001');
  assert.equal(m.racksTotal, 3);
  assert.equal(m.racksLoaded, 1);
  assert.equal(m.contextComplete, false);
  assert.deepEqual(m.racks.map((r) => [r.areaId, r.loaded]), [['A', true], ['B', false], ['C', false]]);
  assert.equal(contextCaveat(m), 'This view has Rack 2 loaded only. Trees on the other racks are not shown, so bare floor may not be open ground.');
  assert.deepEqual(m.neighbours.map((n) => n.treeId), ['R1-100', 'R1-102'], 'only the loaded rack contributes trees');
});

check('a rack listed in the overview with no items counts as not loaded', () => {
  const m = buildTurntableModel({ racks: [
    { areaId: 'A', label: 'Rack 1', items },
    { areaId: 'B', label: 'Rack 2', items: rack2Items },
    { areaId: 'C', label: 'Rack 3', items: [] },
  ], competition: report }, 'R1-001');
  assert.equal(m.racksTotal, 3);
  assert.equal(m.racksLoaded, 2);
  assert.equal(m.contextComplete, false);
  assert.equal(m.racks[2].loaded, false);
  assert.equal(contextCaveat(m), 'This view has Rack 1 and Rack 2 loaded only. Trees on the other rack are not shown, so bare floor may not be open ground.');
  // A plain items list (one rack that is the whole woodland) keeps reporting complete context.
  assert.equal(model.contextComplete, true);
  assert.equal(contextCaveat(model), null);
});

check('the model does not mutate its inputs', () => {
  assert.equal(report.topFive[1].sharePercent, undefined);
  assert.equal(items[0].heightM, 21.5);
  assert.ok(Object.isFrozen(items[0]));
});

// ---- Constants and framing ----------------------------------------------------------------------------------------------
check('one see-through strength only (25 %, owner decision); no strength buttons on the page', () => {
  assert.deepEqual({ ...GHOST_OPACITY }, { subtle: 0.25 });
  assert.equal(DEFAULT_GHOST_STRENGTH, 'subtle');
  assert.deepEqual([...GHOST_STRENGTHS], ['subtle']);
  assert.deepEqual({ ...GHOST_LABELS }, { subtle: 'See-through 25%' });
  assert.deepEqual({ ...GHOST_EDGE.edgeOpacity }, { subtle: 0.88 });
  const html = readFileSync(new URL('../../src/Ui/multi/multi.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('crop-inspect-ghost-'), 'the Subtle / Medium / Firm buttons are gone');
  // Inspection HUD cleanup (2026-12-11): the long key / hint notes and the Whole trees / Floor close-up toggle are gone.
  assert.ok(!html.includes('crop-inspect-hint') && !html.includes('crop-inspect-key'), 'no key or hint note over the inspection');
  assert.ok(!html.includes('crop-inspect-view-whole') && !html.includes('crop-inspect-view-floor'), 'no Whole trees / Floor close-up toggle');
  assert.ok(Object.isFrozen(GHOST_OPACITY));
  // Trees only in the way are a touch fainter than near neighbours: a subtle difference, never a second strength.
  assert.ok(FAR_GHOST_FACTOR.interior >= 0.75 && FAR_GHOST_FACTOR.interior < 1 && FAR_GHOST_FACTOR.edge >= 0.85 && FAR_GHOST_FACTOR.edge < 1);
  assert.ok(GHOST_MAX_PIXEL_RATIO >= 1 && GHOST_MAX_PIXEL_RATIO <= 1.5);
});

check('floor ring colours by role: Crop Trees gold, Habitat Trees green, selected/ordinary white, competitors by engine rank', () => {
  const ctx = { cropTreeId: 'C', competitorRanks: new Map([['K2', 2]]) };
  const style = (t) => baseRingStyleOf(baseRingRoleOf(t, ctx));
  assert.equal(style({ treeId: 'C', isCrop: true }).rim, '#f5d57a', 'an inspected Crop Tree: the page --crop gold');
  assert.equal(style({ treeId: 'C' }).rim, '#ffffff', 'an inspected non-crop tree: selected white');
  assert.equal(style({ treeId: 'X', isCrop: true }).rim, '#f5d57a', 'any other Crop Tree: gold too');
  assert.equal(style({ treeId: 'H', isHabitat: true }).rim, '#6fbf73', 'Habitat Tree: simulator habitat green');
  assert.equal(style({ treeId: 'H', isHabitat: true }).fill, '#3f9b54');
  assert.equal(style({ treeId: 'O' }).rim, '#ffffff', 'ordinary tree: clean white');
  assert.equal(style({ treeId: 'K2' }).rim, BASE_RING_STYLES.competitor.rims[1], 'competitor: its engine rank colour');
  assert.equal(style({ treeId: 'K2', isHabitat: true }).key, 'habitat', 'habitat beats competitor');
  assert.equal(style({ treeId: 'C', isCrop: true, isHabitat: true }).key, 'crop', 'crop beats habitat');
  assert.equal(style({ treeId: 'C', isHabitat: true }).key, 'habitat', 'an inspected Habitat Tree keeps its habitat ring');
  assert.equal(style(null).key, 'ordinary');
  assert.equal(baseRingStyleOf({ role: 'unknown-overlay' }).key, 'ordinary', 'an unknown role falls back to white');
  assert.equal(BASE_RING_STYLES.crop.rim, TURNTABLE_COLOURS.crop, 'same gold as the rest of the inspection');
});

check('floor rings reach three typical tree gaps beyond the see-through ring', () => {
  // A 3 m grid: the typical gap is 3 m, so the rings reach 9.5 + 3 x 3 = 18.5 m.
  const grid = [];
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) grid.push({ xM: i * 3, zM: j * 3 });
  assert.equal(typicalSpacingOf(grid, { xM: 0, zM: 0 }, 9.5), 3);
  assert.equal(typicalSpacingOf([{ xM: 0, zM: 0 }], { xM: 0, zM: 0 }, 9.5), 3, 'a lone tree falls back to 3 m');
  assert.equal(typicalSpacingOf([{ xM: 0, zM: 0 }, { xM: 0.2, zM: 0 }], { xM: 0, zM: 0 }, 9.5), 1.5, 'clamped to at least 1.5 m');
  assert.equal(BASE_RING_EXTRA_TREES, 3);
  assert.ok(Math.abs(model.ringReachM - (model.neighbourRadiusM + 3 * model.ringSpacingM)) < 1e-9);
  const ringIds = model.ringTrees.map((t) => t.treeId);
  assert.ok(ringIds.includes('R1-101'), 'the tree just outside the see-through ring gets a ring');
  assert.ok(!ringIds.includes('R1-200'), 'a tree far beyond the reach does not');
  assert.ok(model.ringTrees.every((t) => Math.hypot(t.xM - model.crop.xM, t.zM - model.crop.zM) <= model.ringReachM));
});

check('Candidate rings in the regular 2.5D view are one solid band (Wave 2), slimmer than the Crop Tree halo, open in the middle', () => {
  assert.equal(CANDIDATE_RING_BAND.length, 2, 'inner and outer radius only: no fade-in / fade-out stops');
  const [inner, outer] = CANDIDATE_RING_BAND;
  assert.equal(outer, 1, 'the ring sits at its full radius');
  assert.ok(inner >= 0.85 && inner < outer, 'a band, not a disc: the inside stays unfilled');
  assert.ok(outer - inner <= (HALO_RINGS[3] - HALO_RINGS[0]) * 0.55, 'slimmer than the Crop Tree halo');
});

check('the two view modes are the named modes, Whole trees by default', () => {
  assert.deepEqual({ ...VIEW_MODES }, { wholeTrees: 'whole-trees', floorCloseUp: 'floor-close-up' });
  assert.equal(DEFAULT_VIEW_MODE, 'whole-trees');
});

// ---- Framing for the stand's orthographic camera (pure) -------------------------------------------------------------------
check('framing is deterministic; Floor close-up aims lower and closer than Whole trees; angles stay above the floor', () => {
  const whole = inspectionFraming(model, VIEW_MODES.wholeTrees, 16 / 9);
  const close = inspectionFraming(model, VIEW_MODES.floorCloseUp, 16 / 9);
  assert.deepEqual(inspectionFraming(model, VIEW_MODES.wholeTrees, 16 / 9), whole);
  assert.ok(Object.isFrozen(whole));
  assert.ok(close.targetY < whole.targetY, 'close-up aims just above the floor');
  assert.ok(close.halfHeightM < whole.halfHeightM, 'close-up is a closer zoom');
  for (const f of [whole, close]) {
    assert.ok(f.polarRad >= INSPECTION_DISPLAY.minPolarRad && f.polarRad < Math.PI / 2, 'camera looks down at the floor');
    assert.ok(f.minHalfHeightM > 0 && f.maxHalfHeightM > f.halfHeightM);
  }
  assert.ok(groundRadiusOf(model) >= NEIGHBOUR_RADIUS_M);
});

check('framing keeps the camera angle it is given (opening never tilts the view) and still fits the group at that angle', () => {
  const R = groundRadiusOf(model);
  const deg = (d) => (d * Math.PI) / 180;
  for (const polar of [1e-4, deg(30), deg(55), Math.PI * 0.44]) {
    for (const mode of [VIEW_MODES.wholeTrees, VIEW_MODES.floorCloseUp]) {
      const f = inspectionFraming(model, mode, 16 / 9, polar);
      assert.equal(f.polarRad, polar, 'the given camera angle is kept');
      assert.ok(Number.isFinite(f.halfHeightM) && f.halfHeightM > 0 && f.maxHalfHeightM > f.halfHeightM);
      if (mode === VIEW_MODES.wholeTrees) assert.ok(2 * f.halfHeightM >= 2 * R * Math.cos(polar), 'floor disc fits at ' + polar);
    }
  }
  assert.equal(inspectionFraming(model, VIEW_MODES.wholeTrees, 16 / 9, Number.NaN).polarRad, INSPECTION_DISPLAY.wholeTreesPolarRad, 'no angle: fallback');
  assert.ok(!('approachTurnRad' in INSPECTION_DISPLAY), 'no extra turn on the way in');
});

check('Whole trees fits the tallest tree plus its badge and the floor disc from any side, at any aspect', () => {
  const R = groundRadiusOf(model);
  const tallest = Math.max(model.crop.heightM, ...model.competitors.map((c) => c.tree.heightM), ...model.neighbours.map((t) => t.heightM));
  for (const aspect of [16 / 9, 4 / 3, 0.8]) {
    const f = inspectionFraming(model, VIEW_MODES.wholeTrees, aspect);
    const top = tallest + INSPECTION_DISPLAY.badgeLiftM;
    // On screen: a tree of height h covers h sin(polar), the floor disc 2R cos(polar); the view is 2 x halfHeight tall.
    assert.ok(2 * f.halfHeightM >= top * Math.sin(f.polarRad) + 2 * R * Math.cos(f.polarRad), 'tall enough at aspect ' + aspect);
    assert.ok(2 * f.halfHeightM * aspect >= 2 * R, 'wide enough at aspect ' + aspect);
  }
  const narrow = inspectionFraming(model, VIEW_MODES.wholeTrees, 0.8);
  const wide = inspectionFraming(model, VIEW_MODES.wholeTrees, 2.4);
  assert.ok(narrow.halfHeightM >= wide.halfHeightM, 'a narrow viewport zooms out further to keep the disc in view');
});

// ---- Flight path (pure) -------------------------------------------------------------------------------------------------
check('the flight eases in and out: 0 -> 0, 1/2 -> 1/2, 1 -> 1, never backwards, clamped outside 0..1', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(-3), 0);
  assert.equal(easeInOutCubic(7), 1);
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const e = easeInOutCubic(i / 100);
    assert.ok(e >= prev);
    prev = e;
  }
  assert.ok(easeInOutCubic(0.1) < 0.1 && easeInOutCubic(0.9) > 0.9, 'slow start and slow finish');
});

check('the camera always turns the short way round, and the flight starts and ends exactly on its poses', () => {
  const deg = (d) => (d * Math.PI) / 180;
  assert.ok(Math.abs(shortestAngleDelta(deg(350), deg(10)) - deg(20)) < 1e-12);
  assert.ok(Math.abs(shortestAngleDelta(deg(10), deg(350)) + deg(20)) < 1e-12);
  assert.ok(Math.abs(shortestAngleDelta(deg(-170), deg(170)) + deg(20)) < 1e-12);
  const from = { x: 10, y: 2, z: -40, zoom: 1, polarRad: deg(40), azimuthRad: deg(350) };
  const to = { x: 50, y: 12, z: -50, zoom: 4, polarRad: deg(62), azimuthRad: deg(10) };
  assert.deepEqual({ ...flightPose(from, to, 0) }, from);
  const end = flightPose(from, to, 1);
  for (const k of ['x', 'y', 'z', 'zoom', 'polarRad']) assert.ok(Math.abs(end[k] - to[k]) < 1e-9, k);
  assert.ok(Math.abs(shortestAngleDelta(end.azimuthRad, to.azimuthRad)) < 1e-9, 'lands on the target azimuth');
  const mid = flightPose(from, to, 0.5);
  assert.ok(Math.abs(mid.zoom - 2) < 1e-12, 'zoom glides geometrically (half way between x1 and x4 is x2)');
  assert.ok(Math.abs(shortestAngleDelta(from.azimuthRad, mid.azimuthRad) - deg(10)) < 1e-9, 'half way round is +10 degrees, not -170');
  assert.ok(Object.isFrozen(mid));
});

check('the glide back is proportional to how far in the camera got, never shorter than the minimum, instant with reduced motion', () => {
  assert.equal(returnDurationMs(1, false), INSPECTION_DISPLAY.flightMs);
  assert.equal(returnDurationMs(0.02, false), INSPECTION_DISPLAY.minReturnMs);
  assert.equal(returnDurationMs(0.5, false), Math.max(INSPECTION_DISPLAY.minReturnMs, INSPECTION_DISPLAY.flightMs * 0.5));
  for (const p of [0, 0.3, 1]) assert.equal(returnDurationMs(p, true), 0, 'reduced motion snaps back');
  assert.equal(returnDurationMs(Number.NaN, false), INSPECTION_DISPLAY.minReturnMs);
  assert.ok(INSPECTION_DISPLAY.flightMs >= 600 && INSPECTION_DISPLAY.flightMs <= 2000, 'a single smooth flight, neither a jump nor a wait');
});

// ---- Keyboard orbit and zoom (pure) ---------------------------------------------------------------------------------------
check('keyboard: arrows orbit and tilt, + / = / - zoom, other keys do nothing', () => {
  assert.deepEqual({ ...cameraKeyStep('ArrowLeft') }, { azimuthRad: -CAMERA_KEY_STEPS.azimuthRad, polarRad: 0, zoomFactor: 1 });
  assert.deepEqual({ ...cameraKeyStep('ArrowRight') }, { azimuthRad: CAMERA_KEY_STEPS.azimuthRad, polarRad: 0, zoomFactor: 1 });
  assert.deepEqual({ ...cameraKeyStep('ArrowUp') }, { azimuthRad: 0, polarRad: -CAMERA_KEY_STEPS.polarRad, zoomFactor: 1 });
  assert.deepEqual({ ...cameraKeyStep('ArrowDown') }, { azimuthRad: 0, polarRad: CAMERA_KEY_STEPS.polarRad, zoomFactor: 1 });
  assert.equal(cameraKeyStep('+').zoomFactor, CAMERA_KEY_STEPS.zoomFactor);
  assert.equal(cameraKeyStep('=').zoomFactor, CAMERA_KEY_STEPS.zoomFactor);
  assert.equal(cameraKeyStep('-').zoomFactor, 1 / CAMERA_KEY_STEPS.zoomFactor);
  for (const key of ['a', 'w', 'Escape', 'Tab', ' ', 'Enter', 'PageUp']) assert.equal(cameraKeyStep(key), null, key);
});

check('keyboard: Ctrl / Meta / Alt chords are left to the browser (null); plain and Shift keys still map', () => {
  for (const key of ['+', '=', '-', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    assert.equal(cameraKeyStep(key, { ctrlKey: true }), null, 'Ctrl+' + key);
    assert.equal(cameraKeyStep(key, { metaKey: true }), null, 'Meta+' + key);
    assert.equal(cameraKeyStep(key, { altKey: true }), null, 'Alt+' + key);
    assert.ok(cameraKeyStep(key, { shiftKey: true }), 'Shift+' + key);
    assert.ok(cameraKeyStep(key, {}), key);
  }
});

check('keyboard: camera steps stay inside the polar and zoom clamps, so the camera never goes below the floor', () => {
  const limits = { minPolarRad: INSPECTION_DISPLAY.minPolarRad, maxPolarRad: Math.PI * 0.44, minHalfHeightM: 2.5, maxHalfHeightM: 80 };
  let view = { azimuthRad: 0, polarRad: 1, halfHeightM: 20 };
  for (let i = 0; i < 40; i++) view = applyCameraStep(view, cameraKeyStep('ArrowDown'), limits);
  assert.equal(view.polarRad, limits.maxPolarRad, 'lowest camera is the stand view clamp');
  assert.ok(view.polarRad < Math.PI / 2);
  for (let i = 0; i < 60; i++) view = applyCameraStep(view, cameraKeyStep('ArrowUp'), limits);
  assert.equal(view.polarRad, limits.minPolarRad);
  for (let i = 0; i < 60; i++) view = applyCameraStep(view, cameraKeyStep('+'), limits);
  assert.equal(view.halfHeightM, 2.5);
  for (let i = 0; i < 60; i++) view = applyCameraStep(view, cameraKeyStep('-'), limits);
  assert.equal(view.halfHeightM, 80);
  const turned = applyCameraStep({ azimuthRad: 0, polarRad: 1, halfHeightM: 30 }, cameraKeyStep('ArrowRight'), limits);
  assert.deepEqual({ ...turned }, { azimuthRad: CAMERA_KEY_STEPS.azimuthRad, polarRad: 1, halfHeightM: 30 });
  let around = { azimuthRad: 0, polarRad: 1, halfHeightM: 30 };
  for (let i = 0; i < 24; i++) around = applyCameraStep(around, cameraKeyStep('ArrowRight'), limits);
  assert.ok(Math.abs(around.azimuthRad - 2 * Math.PI) < 1e-9, '24 presses walk a full 360 degrees round the tree');
});

check('keyboard glide (review repair): a fast key repeat never turns the camera the wrong way round', () => {
  for (const dir of [1, -1]) {
    const step = dir * CAMERA_KEY_STEPS.azimuthRad;
    let current = 0.3;
    let goal = null;
    for (let i = 0; i < 60; i++) {
      goal = keyGlideAzimuth(current, goal, step);
      const ahead = shortestAngleDelta(current, goal);
      assert.ok(Math.sign(ahead) === dir && Math.abs(ahead) <= MAX_KEY_GOAL_AHEAD_RAD + 1e-12, 'goal ahead in the key direction, capped');
      // The eased glide restarts every repeat and only gets a small part of the way before the next press.
      const next = flightPose({ x: 0, y: 0, z: 0, zoom: 1, polarRad: 1, azimuthRad: current }, { x: 0, y: 0, z: 0, zoom: 1, polarRad: 1, azimuthRad: goal }, easeInOutCubic(30 / 160)).azimuthRad;
      assert.ok(dir * (next - current) > 0, 'moved in the key direction at repeat ' + i);
      current = next;
    }
  }
  assert.ok(MAX_KEY_GOAL_AHEAD_RAD < Math.PI, 'the cap stays under half a turn');
  // Re-review repair: after fast Right repeats (a capped turn still to go), one Left press turns left from where the camera is.
  const pendingRight = keyGlideAzimuth(0, 0 + MAX_KEY_GOAL_AHEAD_RAD, CAMERA_KEY_STEPS.azimuthRad);
  assert.ok(pendingRight > 0);
  const left = keyGlideAzimuth(0.2, pendingRight, -CAMERA_KEY_STEPS.azimuthRad);
  assert.ok(Math.abs(left - (0.2 - CAMERA_KEY_STEPS.azimuthRad)) < 1e-12, 'the opposite arrow drops the turn still to go and steps its own way');
  const right = keyGlideAzimuth(0.2, 0.2 - 0.5, CAMERA_KEY_STEPS.azimuthRad);
  assert.ok(Math.abs(right - (0.2 + CAMERA_KEY_STEPS.azimuthRad)) < 1e-12, 'and the same the other way round');
  assert.equal(keyGlideAzimuth(1, null, CAMERA_KEY_STEPS.azimuthRad), 1 + CAMERA_KEY_STEPS.azimuthRad, 'a single press is one plain step');
});

// ---- Resource tracker -------------------------------------------------------------------------------------------------------
function fakeResource(log, name) {
  return { name, disposeCount: 0, dispose() { this.disposeCount += 1; log.push(name); } };
}

check('the resource tracker releases each handle exactly once, newest first; a second dispose is a no-op', () => {
  const log = [];
  const tracker = createResourceTracker();
  const a = tracker.add('a', fakeResource(log, 'a'));
  const b = tracker.add('b', fakeResource(log, 'b'));
  tracker.add('a-again', a); // same object registered twice -> released once
  let fnCalls = 0;
  tracker.add('fn', () => { fnCalls += 1; log.push('fn'); });
  assert.equal(tracker.size, 3);
  assert.equal(tracker.disposeAll(), 3);
  assert.deepEqual(log, ['fn', 'b', 'a']);
  assert.equal(a.disposeCount, 1);
  assert.equal(b.disposeCount, 1);
  assert.equal(fnCalls, 1);
  assert.equal(tracker.disposeAll(), 0);
  assert.equal(a.disposeCount, 1);
  assert.ok(tracker.disposed);
  assert.throws(() => createResourceTracker().add('bad', {}), /no dispose/);
});

check('a resource added after dispose is released at once; a failing release does not stop the others', () => {
  const log = [];
  const tracker = createResourceTracker();
  tracker.add('ok', fakeResource(log, 'ok'));
  tracker.add('boom', () => { throw new Error('boom'); });
  tracker.add('last', fakeResource(log, 'last'));
  tracker.disposeAll();
  assert.deepEqual(log, ['last', 'ok']);
  assert.equal(tracker.failedReleases, 1);
  const late = fakeResource(log, 'late');
  tracker.add('late', late);
  assert.equal(late.disposeCount, 1);
  assert.equal(tracker.size, 0);
});

// ---- Material fader -----------------------------------------------------------------------------------------------------
function snapshotMaterial(m) {
  return { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, alphaTest: m.alphaTest };
}

function fadeFixture() {
  const shared = new MeshLambertMaterial({ name: 'bark-shared' }); // used by two trees: recorded and restored once
  const foliage = new MeshLambertMaterial({ name: 'foliage', alphaTest: 0.45 });
  const already = new MeshBasicMaterial({ name: 'halo', transparent: true, opacity: 0.42, depthWrite: false });
  const floor = new MeshLambertMaterial({ name: 'ground-relief' });
  const sharedWithFloor = new MeshBasicMaterial({ name: 'shared-with-floor' });
  const geo = new BoxGeometry(1, 1, 1);
  const root = new Group();
  const treeA = new Mesh(geo, [shared, foliage]);
  const treeB = new Mesh(geo, shared);
  const halo = new Mesh(geo, already);
  const proxy = new Mesh(geo, new MeshLambertMaterial({ name: 'proxy' }));
  proxy.visible = false; // an invisible pick proxy: never shown, never touched
  const ground = new Mesh(geo, floor);
  ground.name = 'ground-relief:A';
  const floorTwin = new Mesh(geo, sharedWithFloor);
  floorTwin.name = 'floor-scatter-x';
  const treeC = new Mesh(geo, sharedWithFloor); // shares a material with a kept floor object
  const grid = new LineSegments(geo, new MeshBasicMaterial({ name: 'grid' }));
  root.add(treeA, treeB, halo, proxy, ground, floorTwin, treeC, grid);
  const keep = (o) => /^(ground|floor-scatter)/.test(o.name) || (o.isLineSegments && o.name === '');
  return { root, shared, foliage, already, floor, sharedWithFloor, treeA, treeB, halo, proxy, ground, floorTwin, treeC, grid, keep };
}

check('the fader fades every drawn object except kept floor objects, hidden objects and materials shared with the floor', () => {
  const f = fadeFixture();
  const fader = createMaterialFader([f.root, null], { keep: f.keep });
  const s = fader.stats();
  assert.equal(s.objects, 3, 'tree A, tree B and the halo (the proxy is hidden, tree C only uses a floor material)');
  assert.equal(s.materials, 3, 'bark (shared, once), foliage and halo');
  fader.setAmount(0.5);
  assert.equal(f.shared.opacity, 0.5);
  assert.equal(f.shared.transparent, true);
  assert.equal(f.already.opacity, 0.21, 'a see-through material fades from its own opacity');
  assert.ok(Math.abs(f.foliage.alphaTest - 0.225) < 1e-12, 'leaf cut-out threshold scales with the opacity');
  assert.equal(f.shared.depthWrite, false, 'a fading object writes no depth, so it cannot hide the floor marks and ghosts behind it');
  assert.equal(f.floor.depthWrite, true, 'the kept floor still writes depth');
  assert.equal(f.floor.opacity, 1);
  assert.equal(f.floor.transparent, false);
  assert.equal(f.sharedWithFloor.opacity, 1, 'a material the floor also uses is never faded');
  fader.setAmount(0);
  assert.equal(f.treeA.visible, false);
  assert.equal(f.halo.visible, false);
  assert.equal(f.ground.visible, true);
  assert.equal(f.grid.visible, true);
  assert.ok(f.foliage.alphaTest > 0, 'a positive cut-out stays positive (no shader variant switch mid-fade)');
  fader.setAmount(Number.NaN);
  assert.equal(fader.amount, 0, 'a bad amount is ignored');
});

check('restore() puts every faded value back exactly, once; the fader does nothing afterwards', () => {
  const f = fadeFixture();
  const before = new Map([f.shared, f.foliage, f.already, f.floor, f.sharedWithFloor].map((m) => [m, snapshotMaterial(m)]));
  const visibleBefore = [f.treeA, f.treeB, f.halo, f.proxy, f.ground, f.treeC].map((o) => o.visible);
  const versions = new Map([...before.keys()].map((m) => [m, m.version]));
  const fader = createMaterialFader([f.root], { keep: f.keep });
  for (const a of [0.8, 0.3, 0, 0.6]) fader.setAmount(a);
  assert.equal(fader.restore(), true);
  for (const [m, snap] of before) assert.deepEqual(snapshotMaterial(m), snap, m.name);
  assert.deepEqual([f.treeA, f.treeB, f.halo, f.proxy, f.ground, f.treeC].map((o) => o.visible), visibleBefore);
  assert.equal(f.proxy.visible, false, 'a hidden pick proxy is never shown by restore');
  assert.ok(f.shared.version > versions.get(f.shared), 'a material whose transparency flipped is recompiled after restore');
  assert.equal(f.floor.version, versions.get(f.floor), 'a kept material is never touched');
  assert.equal(fader.restore(), false, 'a second restore does nothing');
  fader.setAmount(0);
  assert.equal(f.shared.opacity, 1, 'setAmount after restore does nothing');
  assert.equal(f.treeA.visible, true);
});

check('background stays faintly in view: floorOf keeps trees at their floor, marks go fully; shadows off and back exactly', () => {
  const f = fadeFixture();
  const mark = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ name: 'mg-ring' }));
  mark.name = 'mg-ring';
  f.root.add(mark);
  f.treeA.castShadow = true;
  f.treeB.castShadow = false;
  const floorOf = (o) => (/^mg-/.test(o.name) ? 0 : 0.12);
  const fader = createMaterialFader([f.root], { keep: f.keep, floorOf });
  fader.setAmount(0);
  assert.ok(Math.abs(f.shared.opacity - 0.12) < 1e-12, 'a tree stays at its floor opacity');
  assert.ok(Math.abs(f.foliage.alphaTest - 0.45 * 0.12) < 1e-12, 'leaf cut-out scaled to the floor opacity');
  assert.equal(f.treeA.visible, true, 'a faint tree is still drawn');
  assert.equal(mark.visible, false, 'a management mark is gone');
  assert.equal(mark.material.opacity, 0);
  fader.setAmount(0.5);
  assert.ok(Math.abs(f.shared.opacity - (0.12 + 0.88 * 0.5)) < 1e-12, 'half way between the floor and full');
  assert.equal(fader.stats().faintMaterials, 3);
  fader.setCastShadows(false);
  assert.equal(f.treeA.castShadow, false);
  fader.setCastShadows(true);
  assert.equal(f.treeA.castShadow, true, 'own setting back');
  assert.equal(f.treeB.castShadow, false, 'own setting back (it never cast)');
  fader.setCastShadows(false);
  fader.restore();
  assert.equal(f.treeA.castShadow, true, 'restore puts shadows back');
  // With a background render order, faint objects are drawn after the inspection layer and keep writing depth (one even layer).
  const g = fadeFixture();
  g.treeA.renderOrder = 7;
  const ordered = createMaterialFader([g.root], { keep: g.keep, floorOf: () => 0.12, renderOrder: INSPECTION_ORDER.background });
  ordered.setAmount(0.3);
  assert.equal(g.treeA.renderOrder, INSPECTION_ORDER.background);
  assert.equal(g.shared.depthWrite, true, 'keeps writing depth: drawn after the floor marks and ghosts, it cannot hide them');
  assert.ok(INSPECTION_ORDER.background > INSPECTION_ORDER.ghostColour && INSPECTION_ORDER.background < 45);
  ordered.setAmount(1);
  assert.equal(g.treeA.renderOrder, 7, 'own draw order back at full');
  ordered.setAmount(0);
  ordered.restore();
  assert.equal(g.treeA.renderOrder, 7, 'and after restore');
  assert.equal(g.shared.transparent, false);
  assert.equal(f.shared.opacity, 1);
  assert.equal(mark.visible, true);
  assert.equal(mark.material.opacity, 1);
});

// ---- Inspection layer ---------------------------------------------------------------------------------------------------
function watchDisposals(objects) {
  const counts = new Map();
  for (const o of objects) {
    if (counts.has(o)) continue;
    counts.set(o, 0);
    o.addEventListener('dispose', () => counts.set(o, counts.get(o) + 1));
  }
  return counts;
}

// A stand like the adapter hands over: asset records for the Crop Tree, two competitors and one neighbour (with a two-primitive
// model: bark trunk + alpha-tested foliage crown), plus a procedural instanced batch for a second neighbour and a stump batch.
function standFixture() {
  const barkGeo = new BoxGeometry(1, 1, 1);
  const crownGeo = new BoxGeometry(2, 2, 2);
  const bark = new MeshLambertMaterial({ name: 'asset-bark' });
  const foliage = new MeshLambertMaterial({ name: 'asset-foliage', alphaTest: 0.45 });
  const assetModel = { primitives: [
    { geometry: barkGeo, material: bark, node: 'Trunk', role: 'bark' },
    { geometry: crownGeo, material: foliage, node: 'Crown', role: 'foliage' },
  ] };
  const lodsAsked = [];
  const modelFor = (speciesId, variant, lod) => { lodsAsked.push(lod); return speciesId === 'sitka-spruce' ? assetModel : null; };
  const rec = (treeId, x, z) => ({ treeId, speciesId: 'sitka-spruce', variant: 'mature', trunkMatrix: new Matrix4().makeTranslation(x, 0, -z).toArray(),
    crownMatrix: new Matrix4().makeTranslation(x, 8, -z).toArray(), barkColor: [0.9, 0.9, 0.9], foliageColor: [0.5, 0.7, 0.4] });
  const at = (id) => items.find((i) => i.treeId === id);
  const assetRecords = ['R1-001', 'R1-040', 'R1-009', 'R1-100', 'R1-200'].map((id) => rec(id, at(id).xM, at(id).zM));
  const procGeo = new BoxGeometry(1, 3, 1);
  const procMat = new MeshLambertMaterial({ name: 'crown-broadleaf', vertexColors: true });
  const proc = new InstancedMesh(procGeo, procMat, 3);
  proc.userData = { hitKind: 'tree', lookup: [{ treeId: 'R1-102' }, { treeId: 'R1-005' }, { treeId: 'R1-200' }] };
  for (let i = 0; i < 3; i++) proc.setMatrixAt(i, new Matrix4().makeTranslation(i, 0, 0));
  const stumpGeo = new BoxGeometry(1, 0.4, 1);
  const stumpMat = new MeshLambertMaterial({ name: 'stump-body' });
  const stumps = new InstancedMesh(stumpGeo, stumpMat, 1);
  stumps.userData = { hitKind: 'tree', lookup: [{ treeId: 'R1-105' }] };
  const proxy = new InstancedMesh(procGeo, procMat, 1);
  proxy.visible = false;
  proxy.userData = { hitKind: 'tree', role: 'pick-proxy', lookup: [{ treeId: 'R1-001' }] };
  const lodBatch = new InstancedMesh(barkGeo, bark, 1);
  lodBatch.userData = { hitKind: 'tree', lod: 0, lookup: [{ treeId: 'R1-001' }] };
  const shared = { geometries: [barkGeo, crownGeo, procGeo, stumpGeo], materials: [bark, foliage, procMat, stumpMat] };
  return { assetRecords, modelFor, lodsAsked, standBatches: [proc, stumps, proxy, lodBatch, null], shared, bark, foliage, procMat };
}

function openLayer(stand, extra = {}) {
  return createInspectionLayer({ model, groundAt: (x, z) => 0.01 * x + 0.02 * z, sceneZ: (zM) => -zM, assetRecords: stand.assetRecords,
    modelFor: stand.modelFor, standBatches: stand.standBatches, ...extra });
}

function meshesOf(group) {
  const out = [];
  group.traverse((o) => { if (o !== group) out.push(o); });
  return out;
}

check('tree sets: the Crop Tree and drawn competitors are solid, near neighbours are ghosts, nearby cut stumps stay', () => {
  const sets = inspectionTreeSets(model);
  assert.deepEqual([...sets.solid], ['R1-001', 'R1-040', 'R1-009', 'R1-005']);
  assert.deepEqual([...sets.ghost], ['R1-100', 'R1-102']);
  assert.deepEqual([...sets.stump], ['R1-105']);
  for (const id of ['R1-200', 'R1-101', 'R1-020', 'R1-777']) assert.ok(!sets.solid.has(id) && !sets.ghost.has(id), id + ' is not kept');
});

check('a competitor ticked for felling is drawn see-through (faintly, over a stump: Preview Fell); its ring keeps its rank colour', () => {
  const sets = inspectionTreeSets(model, new Set(['R1-009', 'R1-777']));
  assert.ok(!sets.solid.has('R1-009') && sets.ghost.has('R1-009'), 'ticked competitor moves to the see-through copies');
  assert.ok(sets.solid.has('R1-040') && sets.solid.has('R1-001'), 'unticked competitors and the Crop Tree stay solid');
  assert.ok(!sets.ghost.has('R1-777'), 'a ticked tree that is not a drawn competitor changes nothing');
  const stand = standFixture();
  const plain = openLayer(stand);
  const ticked = openLayer(stand, { proposedIds: new Set(['R1-009']) });
  assert.equal(ticked.stats().solidTrees, plain.stats().solidTrees - 1);
  assert.equal(ticked.stats().ghostTrees, plain.stats().ghostTrees + 1);
  assert.ok(ticked.coveredTreeIds().has('R1-009'), 'the stand still hands that tree over');
  assert.ok(meshesOf(ticked.group).some((o) => o.isLine && o.material.name === 'inspection-rim-competitor-2'), 'rank 2 ring colour kept');
  // Inspect Stand Preview Fell (2026-12-10): the ticked competitor is the felled set, drawn with the fainter felled flag over a stump.
  assert.deepEqual([...sets.felled], ['R1-009']);
  assert.ok(meshesOf(ticked.ghostIdScene).some((o) => o.isInstancedMesh && o.count > 0 && o.material.uniforms.uIsFar.value === 2), 'felled flag in the ID pass');
  assert.equal(ticked.stats().clarity.previewFelled, 1);
  assert.ok(meshesOf(ticked.group).some((o) => o.isMesh && o.material.name === 'inspection-preview-stump'), 'a stump where it stood');
  plain.dispose();
  ticked.dispose();
});

check('Inspect Stand clarity: other selected Crop Trees stay solid; the 1.6x blow-up moves only the inspected trees', () => {
  const withCrop = buildTurntableModel({ items: items.map((i) => (i.treeId === 'R1-102' ? { ...i, isCrop: true } : i)), competition: report }, 'R1-001');
  const sets = inspectionTreeSets(withCrop);
  assert.ok(sets.solid.has('R1-102') && !sets.ghost.has('R1-102'), 'a nearby selected Crop Tree is never see-through');
  assert.equal(TurntableModule.DEFAULT_BLOW_UP, 1.6, 'default inspection spread 1.6x');
  const stand = standFixture();
  const flat = openLayer(stand);
  const blown = openLayer(stand, { blowUp: TurntableModule.DEFAULT_BLOW_UP });
  assert.equal(flat.blowUp, 1, 'a bare layer shows true positions');
  assert.equal(flat.stats().clarity.movedTrees, 0);
  assert.ok(blown.stats().clarity.movedTrees > 0 && blown.shiftOf('R1-001') === null && blown.shiftOf('R1-040') !== null, 'the Crop Tree stays, its rivals move out');
  assert.equal(blown.shiftOf('R1-200'), null, 'trees beyond the inspection are never moved');
  assert.equal(blown.stats().footprints, flat.stats().footprints, 'the same floor marks, at the drawn places');
  flat.dispose();
  blown.dispose();
});

check('the layer draws the real models: every tree on its single LOD0 model, other trees only once in the way', () => {
  const stand = standFixture();
  const layer = openLayer(stand);
  const s = layer.stats();
  assert.equal(s.solidTrees, 4, 'Crop Tree + competitors 1, 2 (assets) and 5 (procedural batch)');
  assert.equal(s.ghostTrees, 2, 'R1-100 (asset) and R1-102 (procedural batch)');
  assert.equal(s.stumps, 1, 'the cut stump inside the radius');
  assert.ok(stand.lodsAsked.length > 0 && stand.lodsAsked.every((lod) => lod === undefined),
    'solid and ghost trees alike ask for the one model of their species / variant (no LOD argument, no mid / far tier)');
  const allInstanced = [
    ...meshesOf(layer.group),
    ...meshesOf(layer.ghostScene),
    ...meshesOf(layer.ghostIdScene),
  ].filter((o) => o.isInstancedMesh);
  for (const m of allInstanced) {
    assert.ok(stand.shared.geometries.includes(m.geometry), 'real stand geometry, shared, never copied');
    assert.ok(!stand.shared.materials.includes(m.material), 'materials are clones or dedicated ID shaders, never stand materials');
  }
  const counts = allInstanced.reduce((n, m) => n + m.count, 0);
  // Solid asset batch: 3 trees x 2 primitives; ghost asset: 1 tree x 2 primitives x 2 scenes (colour + ID); procedural: 1 solid,
  // 1 ghost x 2 scenes; stump: 1. Faded copies of far tree R1-200 (asset 2 primitives + procedural 1, 2 scenes each) start empty.
  assert.equal(counts, 3 * 2 + 1 * 2 * 2 + 1 + 1 * 2 + 1);
  const empty = allInstanced.filter((m) => m.count === 0);
  assert.equal(empty.length, 6, 'faded copies wait, empty and hidden, until a tree is in the way');
  assert.ok(empty.every((m) => m.visible === false));
  assert.equal(s.fadedTrees, 0);
  assert.equal(s.fadeableTrees, 1, 'R1-200 is the only other tree the stand draws');
  assert.deepEqual([...layer.coveredTreeIds()].sort(), ['R1-001', 'R1-005', 'R1-009', 'R1-040', 'R1-100', 'R1-102', 'R1-105'],
    'the stand hides its own copies of exactly the trees the layer draws');
  // Once R1-200 stands in the way its copies show; R1-101 has no stand copy, so it is never claimed.
  const shown = layer.setFaded(new Set(['R1-200', 'R1-101']));
  assert.deepEqual([...shown], ['R1-200']);
  assert.equal(empty.reduce((n, m) => n + m.count, 0), 6, 'R1-200 drawn faded: 2 asset primitives + 1 procedural, colour + ID passes');
  assert.ok(empty.every((m) => m.visible === true));
  assert.ok(layer.coveredTreeIds().has('R1-200') && layer.stats().fadedTrees === 1);
  layer.setFaded(new Set());
  assert.ok(empty.every((m) => m.count === 0 && m.visible === false) && !layer.coveredTreeIds().has('R1-200'), 'and go again once out of the way');
  layer.dispose();
});

check('trees in the way: only other trees whose crowns hide the inspected trees or their floor from this angle', () => {
  // Crop Tree at (0, 0), 20 m tall; one other tree 15 m to the east, one 15 m to the west, one far north; camera from the east.
  const t = (treeId, xM, zM, extra = {}) => ({ treeId, xM, zM, heightM: 20, radiusM: 2.5, crownBaseM: 8, ...extra });
  const m = { crop: t('C', 0, 0), competitors: [], neighbours: [], stumps: [], neighbourRadiusM: 9.5,
    others: [t('E', 15, 0), t('W', -15, 0), t('N', 0, 40), t('LOW', 13, 0, { heightM: 3, crownBaseM: 0.5, radiusM: 1 })] };
  const fromEast = { azimuthRad: Math.PI / 2, polarRad: (50 * Math.PI) / 180 }; // camera on +x, 40 degrees above the ground
  const ids = blockingTreeIds(m, fromEast);
  assert.ok(ids.has('E'), 'the tree between the camera and the Crop Tree fades');
  assert.ok(!ids.has('W'), 'the tree behind the Crop Tree stays');
  assert.ok(!ids.has('N'), 'a tree off to the side stays');
  const fromWest = blockingTreeIds(m, { azimuthRad: -Math.PI / 2, polarRad: fromEast.polarRad });
  assert.ok(fromWest.has('W') && !fromWest.has('E'), 'walking round swaps which tree is in the way');
  const overhead = blockingTreeIds(m, { azimuthRad: 0, polarRad: 0 });
  assert.equal(overhead.size, 0, 'straight down nothing outside the floor disc covers it');
  const overhang = blockingTreeIds({ ...m, others: [t('O', 10, 0, { radiusM: 3 }), t('EDGE', 12.5, 0, { radiusM: 3 })] }, { azimuthRad: 0, polarRad: 0 });
  assert.ok(overhang.has('O'), 'straight down a crown reaching well over the floor disc fades');
  assert.ok(!overhang.has('EDGE'), 'a crown over only the outer edge of the floor stays (the outermost ring of the way is kept)');
  assert.deepEqual([...blockingTreeIds(m, fromEast)], [...ids], 'deterministic');
  assert.equal(blockingTreeIds({ ...m, others: [] }, fromEast).size, 0);
  assert.equal(blockingTreeIds(null, fromEast).size, 0);
  // The real fixture: R1-101 just outside the radius, seen from beyond it, is in the way; R1-200 far off is not.
  const fx = blockingTreeIds(model, { azimuthRad: Math.PI / 2, polarRad: (55 * Math.PI) / 180 });
  assert.ok(fx.has('R1-101') && !fx.has('R1-200'));
});

check('the stand hides only the trees handed to it and puts every instance back exactly', () => {
  const stand = standFixture();
  const [proc, stumps, proxy, lodBatch] = stand.standBatches;
  const before = [proc, stumps, proxy, lodBatch].map((b) => b.instanceMatrix.array.slice());
  const assetCalls = [];
  const assetLayer = { setHidden: (ids) => assetCalls.push(ids ? [...ids].sort() : null) };
  const hider = createStandTreeHider({ standBatches: stand.standBatches, assetLayer });
  assert.equal(hider.stats().batches, 2, 'drawn procedural and stump batches; never the pick proxy or the asset LOD batch');
  assert.equal(hider.setHidden(new Set(['R1-005', 'R1-105'])), 2);
  const zero = (b, i) => b.instanceMatrix.array.slice(i * 16, i * 16 + 16).every((v) => v === 0);
  assert.ok(!zero(proc, 0) && zero(proc, 1) && !zero(proc, 2) && zero(stumps, 0));
  assert.deepEqual(assetCalls.pop(), ['R1-005', 'R1-105'], 'asset trees are left out by the asset layer itself');
  assert.equal(hider.setHidden(new Set(['R1-200'])), 1);
  assert.ok(!zero(proc, 1) && zero(proc, 2) && !zero(stumps, 0), 'a tree back out of the way is drawn again with its own matrix');
  assert.equal(hider.restore(), true);
  assert.equal(hider.restore(), false);
  assert.equal(assetCalls.pop(), null);
  [proc, stumps, proxy, lodBatch].forEach((b, i) => assert.deepEqual([...b.instanceMatrix.array], [...before[i]], 'exactly as before'));
  assert.equal(hider.setHidden(new Set(['R1-005'])), 0, 'a restored hider does nothing');
});

check('ghosts use per-tree offscreen ID + lit colour + depth silhouette pass; floor marks fade in; nothing is pickable', () => {
  const stand = standFixture();
  const layer = openLayer(stand);
  const all = meshesOf(layer.group);
  const colourMeshes = meshesOf(layer.ghostScene).filter((o) => o.isInstancedMesh);
  const idMeshes = meshesOf(layer.ghostIdScene).filter((o) => o.isInstancedMesh);
  assert.equal(colourMeshes.length, idMeshes.length);
  assert.equal(colourMeshes.length, 6, 'asset bark + foliage, procedural crown; the same again for the faded copies of other trees');
  for (const m of colourMeshes) {
    assert.ok(m.material.transparent === false && m.material.depthWrite === true && m.material.opacity === 1, 'offscreen colour pass is opaque depth-buffered');
    assert.ok(m.material.emissive.getHex() === 0 && m.material.color.getHex() === 0xffffff, 'each tree keeps its own stand colours');
  }
  // Per-tree ID pass: every tree gets a unique base ID >= 1, and asset Trunk + Crown primitives of the same group share one base ID with distinct uIsTrunk flags.
  const idInfos = idMeshes.map((m) => ({ name: m.material.name, base: m.material.uniforms.uIdBase.value, isTrunk: m.material.uniforms.uIsTrunk.value, shader: m.material.vertexShader }));
  assert.ok(idInfos.every((x) => x.base >= 1 && x.shader.includes('gl_InstanceID')), 'every ID shader assigns per-instance IDs via gl_InstanceID');
  assert.equal(idInfos[0].base, idInfos[1].base, 'asset Trunk and Crown of the same ghost group share one tree ID base');
  assert.equal(idInfos[0].isTrunk, 1, 'Trunk primitive carries the trunk flag');
  assert.equal(idInfos[1].isTrunk, 0, 'Crown primitive carries the crown flag');
  assert.notEqual(idInfos[0].base, idInfos[2].base, 'different ghost/faded groups never collide in ID space');
  assert.ok(idMeshes.every((m, i) => m.instanceMatrix === colourMeshes[i].instanceMatrix), 'ID meshes share instanceMatrix buffers with colour meshes');

  const composite = all.find((o) => o.renderOrder === INSPECTION_ORDER.ghostColour);
  assert.ok(composite && composite.name === 'inspection-ghost-composite' && composite.visible, 'fullscreen composite quad sits at ghostColour renderOrder');
  assert.ok(composite.material.transparent === true && composite.material.depthTest === true && composite.material.depthWrite === false, 'composite quad depth-tests against solid stand');
  assert.ok(composite.material.fragmentShader.includes('gl_FragDepth') && composite.material.fragmentShader.includes('outsideFraction')
    && composite.material.fragmentShader.includes('ownOutlineColor') && composite.material.fragmentShader.includes('ownInteriorColor'),
    'composite shader uses hardware depth, pinhole-resistant per-tree silhouette, and own-colour outline / interior');
  assert.ok(INSPECTION_ORDER.footprint < INSPECTION_ORDER.dot && INSPECTION_ORDER.dot < INSPECTION_ORDER.ghostDepth && INSPECTION_ORDER.ghostDepth < INSPECTION_ORDER.ghostColour);
  assert.ok(INSPECTION_ORDER.ghostColour < 45, 'the stand competitor badges (render order 45) stay on top');
  // At progress 0 the copies match the stand trees pixel-for-pixel.
  assert.equal(composite.material.opacity, 1);
  assert.equal(composite.material.uniforms.uProgress.value, 0);
  const footprints = all.filter((o) => o.renderOrder === INSPECTION_ORDER.footprint);
  assert.equal(layer.stats().footprints, 1 + 3 + 2, 'one true crown footprint per inspected tree (Crop Tree, 3 competitors, 2 neighbours)');
  assert.ok(layer.stats().outerRings >= 1 && footprints.length === 6 + layer.stats().outerRings, 'plus a ring for each tree in the wider reach');
  // Ring colours by role: the Crop Tree gold, the Habitat Tree neighbour green, the plain neighbour white.
  const rimHex = (key) => {
    const rim = all.find((o) => o.isLine && o.material.name === 'inspection-rim-' + key);
    return rim ? rim.material.color.getHexString() : null;
  };
  assert.equal(rimHex('crop'), 'f5d57a');
  assert.equal(rimHex('habitat'), new Color('#6fbf73').getHexString());
  assert.equal(rimHex('ordinary'), 'ffffff');
  // Ticked-for-felling competitors are part of the see-through copies; trees only in the way carry the "far" flag.
  const fadedIdMats = idMeshes.filter((m) => m.material.name.startsWith('inspection-ghost-id') && m.count === 0).map((m) => m.material);
  assert.ok(fadedIdMats.length > 0 && fadedIdMats.every((m) => m.uniforms.uIsFar.value === 1), 'faded (in the way) copies are flagged far');
  assert.ok(idMeshes.filter((m) => m.count > 0).every((m) => m.material.uniforms.uIsFar.value === 0), 'near neighbours are not');
  // Stem peek: every see-through trunk also has a copy in the trunk-only scene, sharing its ID material and instance buffer.
  const trunkMeshes = meshesOf(layer.ghostTrunkScene).filter((o) => o.isInstancedMesh);
  assert.ok(trunkMeshes.length > 0 && trunkMeshes.every((m) => m.material.uniforms.uIsTrunk.value === 1));
  assert.ok(trunkMeshes.every((m) => idMeshes.some((i) => i.material === m.material && i.instanceMatrix === m.instanceMatrix)));
  assert.ok(composite.material.fragmentShader.includes('uTrunkTex') && composite.material.fragmentShader.includes('farOf'), 'composite has the stem peek and the far fade');
  assert.ok(footprints.every((o) => o.material.opacity === 0));
  layer.setProgress(1);
  assert.equal(composite.material.opacity, GHOST_OPACITY.subtle);
  assert.equal(composite.material.uniforms.uProgress.value, 1);
  assert.equal(composite.material.uniforms.uGhostOpacity.value, GHOST_OPACITY.subtle);
  assert.equal(composite.material.uniforms.uEdgeOpacity.value, GHOST_EDGE.edgeOpacity.subtle);
  assert.ok(stand.foliage.onBeforeCompile.toString() === MeshLambertMaterial.prototype.onBeforeCompile.toString(), 'the stand materials themselves are never changed');
  assert.ok(footprints.some((o) => o.material.opacity === INSPECTION_DISPLAY.footprintOpacity.crop));
  assert.ok(all.filter((o) => o.renderOrder === INSPECTION_ORDER.dot).every((o) => o.material.opacity === 1), 'dark stem dots fully in');
  for (const name of GHOST_STRENGTHS) {
    assert.equal(layer.setGhostStrength(name), true);
    assert.equal(composite.material.opacity, GHOST_OPACITY[name], name);
    assert.equal(composite.material.uniforms.uGhostOpacity.value, GHOST_OPACITY[name], name);
    assert.equal(composite.material.uniforms.uEdgeOpacity.value, GHOST_EDGE.edgeOpacity[name], name);
  }
  assert.equal(layer.setGhostStrength('loud'), false);
  layer.setProgress(0.5);
  assert.equal(composite.material.opacity, GHOST_OPACITY.subtle * 0.5 + 0.5, 'half way between opaque and the see-through strength');
  // Exported shader material helpers construct cleanly (textured foliage gets USE_ALPHA_MAP; untextured keeps uAlphaTest = 0).
  const idMatPlain = createGhostIdMaterial(stand.foliage, 7, false);
  assert.equal(idMatPlain.uniforms.uIdBase.value, 7);
  assert.equal(idMatPlain.uniforms.uAlphaTest.value, 0);
  idMatPlain.dispose();
  const idMatTextured = createGhostIdMaterial({ name: 'foliage', map: {}, alphaTest: 0.45, side: 2 }, 11, false);
  assert.equal(idMatTextured.uniforms.uIdBase.value, 11);
  assert.equal(idMatTextured.uniforms.uAlphaTest.value, 0.45);
  assert.ok('USE_ALPHA_MAP' in idMatTextured.defines);
  idMatTextured.dispose();
  const compMat = createGhostCompositeMaterial();
  assert.equal(compMat.uniforms.uCrownRadiusPx.value, GHOST_EDGE.crownRadiusPx);
  compMat.dispose();
  // Solid copies stay solid: same opacity / transparency as the stand's own materials.
  const solid = all.filter((o) => o.isInstancedMesh && o.renderOrder === 0);
  assert.ok(solid.length > 0 && solid.every((m) => m.material.opacity === 1 && m.material.transparent === false));
  // Picking: every object's raycast is a no-op.
  for (const o of [...all, ...colourMeshes, ...idMeshes].filter((x) => x.isMesh || x.isLine)) {
    const hits = [];
    o.raycast({}, hits);
    assert.equal(hits.length, 0);
  }
  layer.dispose();
});

check('the footprints lie on the drawn ground relief at the engine crown radius', () => {
  const stand = standFixture();
  const groundAt = (x, z) => 0.01 * x + 0.02 * z;
  const layer = openLayer(stand);
  const crop = model.crop;
  const disc = meshesOf(layer.group).filter((o) => o.renderOrder === INSPECTION_ORDER.footprint).pop(); // the Crop Tree's, drawn last
  const pos = disc.geometry.getAttribute('position');
  let maxR = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    maxR = Math.max(maxR, Math.hypot(x - crop.xM, z + crop.zM));
    assert.ok(Math.abs(y - (groundAt(x, z) + INSPECTION_DISPLAY.footprintLiftM)) < 1e-4, 'vertex on the ground');
  }
  assert.ok(Math.abs(maxR - crop.radiusM) < 1e-4, 'outer edge = the engine crown radius ' + crop.radiusM);
  layer.dispose();
});

check('20 open / close cycles: every layer geometry and material released exactly once, the stand\'s own never touched', () => {
  const stand = standFixture();
  const sharedCounts = watchDisposals([...stand.shared.geometries, ...stand.shared.materials]);
  const sharedBefore = new Map(stand.shared.materials.map((m) => [m, snapshotMaterial(m)]));
  for (let cycle = 0; cycle < 20; cycle++) {
    const parent = new Group();
    const layer = openLayer(stand, { ghostStrength: GHOST_STRENGTHS[cycle % GHOST_STRENGTHS.length], proposedIds: cycle % 2 ? new Set(['R1-009']) : null });
    parent.add(layer.group);
    layer.setProgress(cycle % 2 ? 1 : 0.4);
    const owned = [];
    const allNodes = [...meshesOf(layer.group), ...meshesOf(layer.ghostScene), ...meshesOf(layer.ghostIdScene), ...meshesOf(layer.ghostTrunkScene)];
    for (const o of allNodes) {
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) owned.push(m);
      if (o.geometry && !stand.shared.geometries.includes(o.geometry)) owned.push(o.geometry);
    }
    const instanced = allNodes.filter((o) => o.isInstancedMesh);
    const counts = watchDisposals(owned);
    const meshCounts = watchDisposals(instanced);
    assert.ok(layer.stats().liveResources > 0);
    const released = layer.dispose();
    assert.ok(released > 0);
    assert.equal(layer.dispose(), 0, 'a second dispose does nothing');
    for (const [r, n] of counts) assert.equal(n, 1, 'released once: ' + (r.name || r.type));
    for (const [, n] of meshCounts) assert.equal(n, 1, 'instance buffers released once');
    assert.equal(layer.group.children.length, 0);
    assert.equal(layer.ghostScene.children.length, 0);
    assert.equal(layer.ghostIdScene.children.length, 0);
    assert.equal(layer.ghostTrunkScene.children.length, 0);
    assert.equal(layer.group.parent, null, 'the layer leaves the scene');
    assert.equal(parent.children.length, 0);
    assert.equal(layer.stats().liveResources, 0);
    assert.equal(layer.stats().failedReleases, 0);
    assert.equal(layer.setProgress(1), layer.progress, 'a disposed layer ignores progress');
    assert.equal(layer.setGhostStrength('firm'), false);
  }
  for (const [r, n] of sharedCounts) assert.equal(n, 0, 'stand resource never released by the inspection: ' + (r.name || r.type));
  for (const [m, snap] of sharedBefore) assert.deepEqual(snapshotMaterial(m), snap, 'stand material unchanged: ' + m.name);
});

check('renderOffscreen allocates, resizes, restores renderer state, and disposes render targets and depth texture once', () => {
  const stand = standFixture();
  const layer = openLayer(stand);
  let target = null;
  let size = { x: 800, y: 600 };
  const rendered = [];
  const targetsSeen = [];
  const stubRenderer = {
    autoClear: true,
    shadowMap: { enabled: true },
    extensions: { has: () => true },
    getDrawingBufferSize(out) { out.set(size.x, size.y); return out; },
    getPixelRatio() { return 2; },
    getRenderTarget() { return target; },
    setRenderTarget(t) { target = t; if (t && !targetsSeen.includes(t)) targetsSeen.push(t); },
    getClearColor(out) { out.setHex(0x112233); return out; },
    getClearAlpha() { return 1; },
    setClearColor() {},
    clear() {},
    render(sc) { rendered.push(sc); },
  };
  assert.equal(layer.renderOffscreen(stubRenderer, {}), true);
  assert.deepEqual(rendered, [layer.ghostScene, layer.ghostIdScene, layer.ghostTrunkScene], 'renders colour+depth pass, ID pass, then the trunk-only pass');
  assert.equal(target, null, 'restores previous render target');
  assert.equal(stubRenderer.shadowMap.enabled, true, 'restores shadowMap.enabled');
  assert.equal(targetsSeen.length, 3, 'allocated colorRT, idRT and trunkRT');
  assert.equal(layer.offscreenScale, 0.75, 'pixel ratio 2 renders the offscreen pass at 1.5 (GHOST_MAX_PIXEL_RATIO)');
  assert.equal(targetsSeen[0].width, 600);
  assert.ok(targetsSeen[0].depthTexture, 'colorRT has a hardware depthTexture');
  // Resize updates render targets in place without allocating new ones.
  size = { x: 1200, y: 700 };
  assert.equal(layer.renderOffscreen(stubRenderer, {}), true);
  assert.equal(targetsSeen.length, 3, 'resizes in place without creating extra render targets');
  assert.equal(targetsSeen[0].width, 900);
  assert.equal(targetsSeen[1].height, 525);
  assert.equal(targetsSeen[2].width, 900);
  // Watch disposals on close: every offscreen render target and the depth texture must be disposed exactly once.
  const rtCounts = watchDisposals([...targetsSeen, targetsSeen[0].depthTexture]);
  layer.dispose();
  for (const [r, n] of rtCounts) assert.equal(n, 1, 'offscreen target/depthTexture released exactly once on close');
  assert.equal(layer.dispose(), 0, 'a second dispose does nothing');
  for (const [r, n] of rtCounts) assert.equal(n, 1, 'still released exactly once after second dispose');
});

check('a layer without a model refuses to build; one with no stand data still draws the floor marks', () => {
  assert.throws(() => createInspectionLayer({}), /model/);
  assert.throws(() => createInspectionLayer(), /model/);
  const bare = createInspectionLayer({ model });
  assert.equal(bare.stats().footprints, 6);
  assert.ok(bare.stats().outerRings >= 1);
  assert.equal(bare.stats().solidTrees, 0);
  bare.dispose();
});

// ---- The separate turntable canvas is retired --------------------------------------------------------------------------------
check('no separate canvas, renderer, OrbitControls or cone placeholder is left in the module', () => {
  const src = readFileSync(new URL('../../src/Ui/multi/map/view25d/turntable.js', import.meta.url), 'utf8');
  const code = src.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  for (const gone of ['WebGLRenderer', 'OrbitControls', 'ConeGeometry', 'createElement', 'getContext', 'PerspectiveCamera', 'requestAnimationFrame']) {
    assert.ok(!code.includes(gone), gone + ' is gone');
  }
  for (const gone of ['openTurntable', 'createTurntableControls', 'releaseWebGLContext', 'cameraFraming']) {
    assert.equal(Object.hasOwn(TurntableModule, gone), false, gone + ' is no longer exported');
  }
});

console.log(`crop-turntable: ${passed} checks PASS`);
