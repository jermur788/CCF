#!/usr/bin/env node
// Crop Tree turntable inspection, Style E "Grounded Ghosts" (task crop-turntable-style-e, 2026-12-08).
// Plain Node, no DOM, no browser, deterministic. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/crop-turntable/turntable.test.mjs
// Asserts on src/Ui/multi/map/view25d/turntable.js:
// - model: competitor ranks are 1..5 in exactly the engine order (the fixture's id order and distance order both differ);
//   an engine entry without a drawable tree is skipped without renumbering; shares pass through verbatim, absent stays absent;
// - neighbours: the 9.5 m display radius by xM / zM; felled trees become stumps with no crown fields; a tree missing heightM or
//   radiusM gets no 3D record; the Crop Tree and competitors are never counted as neighbours; no report -> no model;
// - constants: ghost opacities exactly 0.10 / 0.16 / 0.22 with subtle as default; the two named view modes;
// - disposal: the resource tracker releases each handle exactly once, a second dispose is a no-op, and a failed open releases
//   what it had created (the canvas it put in the host, and an acquired WebGL context when the renderer fails) before rethrowing;
// - Control-key cleanup (repair round 1): with the real vendored OrbitControls on a DOM-like stand-in, no document key listener
//   survives close over three cycles with Control held, nor after Control is released;
// - keyboard orbit / zoom (repair round 1): the pure key mapping and the camera clamps;
// - an undrawn engine competitor keeps its engine share (repair round 1);
// - rack completeness (repair round 2): racks total / loaded, contextComplete and the caveat trigger, a rack with no items
//   counted as not loaded; Ctrl / Meta / Alt key chords left to the browser.
// - Option A map-handoff fly-in: the start pose from the map state (2D overhead, 2.5D tilt / compass direction, zoom ->
//   distance), monotone eased progress driving camera and fade together, the exact final framing; the reverse-out back to the
//   start pose before release, a second close mid-flight, context loss / page unload mid-flight; reduced motion with no
//   in-between frame. The live checks run the real openTurntable with an injected fake renderer, clock and frame queue.
// - Option A repair round 1: a measured in-progress 2.5D tilt wins over the overhead flag; zoom -> start distance is
//   responsive and monotone over the 2D (1..4) and 2.5D (0.45..8) ranges; the flat 2D map always starts overhead; source-text
//   guards for the card position, the chrome fade and the keyboard-reachable scroll column (not browser behaviour).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CAMERA_KEY_STEPS, DEFAULT_GHOST_STRENGTH, DEFAULT_VIEW_MODE, FLIGHT, GHOST_LABELS, GHOST_OPACITY, GHOST_STRENGTHS, NEIGHBOUR_RADIUS_M,
  TURNTABLE_DISPLAY, VIEW_MODES, applyCameraStep, buildTurntableModel, cameraFraming, cameraKeyStep, contextCaveat, createFlight,
  createResourceTracker, createTurntableControls, easeInOutCubic, flightStartPose, framingPose, groundRadiusOf, interpolatePose,
  openTurntable, prefersReducedMotion, releaseWebGLContext, startDistanceScaleFor,
} from '../../src/Ui/multi/map/view25d/turntable.js';
import { PerspectiveCamera } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import { OrbitControls } from '../../src/Ui/multi/map/view25d/vendor/OrbitControls.js';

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
  tree('R1-100', 9.5, 0), // neighbour exactly on the radius -> included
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

check('no model when the tree is not a Crop Tree, has no matching report, or lacks a recorded size', () => {
  assert.equal(buildTurntableModel(frameData, 'R1-040'), null, 'competition report is for another tree');
  assert.equal(buildTurntableModel({ items, competition: null }, 'R1-001'), null);
  assert.equal(buildTurntableModel({ items, competition: { targetTreeId: 'R1-009', topFive: [] } }, 'R1-001'), null);
  const notCrop = items.map((i) => (i.treeId === 'R1-001' ? { ...i, isCrop: false } : i));
  assert.equal(buildTurntableModel({ items: notCrop, competition: report }, 'R1-001'), null);
  const noHeight = items.map((i) => (i.treeId === 'R1-001' ? { ...i, heightM: null } : i));
  assert.equal(buildTurntableModel({ items: noHeight, competition: report }, 'R1-001'), null);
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
check('ghost opacities are exactly 0.10 / 0.16 / 0.22 and the default is subtle', () => {
  assert.deepEqual({ ...GHOST_OPACITY }, { subtle: 0.10, medium: 0.16, firm: 0.22 });
  assert.equal(DEFAULT_GHOST_STRENGTH, 'subtle');
  assert.deepEqual([...GHOST_STRENGTHS], ['subtle', 'medium', 'firm']);
  assert.deepEqual({ ...GHOST_LABELS }, { subtle: 'Subtle 10%', medium: 'Medium 16%', firm: 'Firm 22%' });
  assert.ok(Object.isFrozen(GHOST_OPACITY));
});

check('the two view modes are the named modes, Whole trees by default', () => {
  assert.deepEqual({ ...VIEW_MODES }, { wholeTrees: 'whole-trees', floorCloseUp: 'floor-close-up' });
  assert.equal(DEFAULT_VIEW_MODE, 'whole-trees');
});

check('camera framing is deterministic; close-up aims lower with a narrower lens; never below the floor', () => {
  const whole = cameraFraming(model, VIEW_MODES.wholeTrees);
  const close = cameraFraming(model, VIEW_MODES.floorCloseUp);
  assert.deepEqual(cameraFraming(model, VIEW_MODES.wholeTrees), whole);
  assert.ok(close.targetY < whole.targetY);
  assert.ok(close.fovDeg < whole.fovDeg);
  for (const f of [whole, close]) {
    assert.ok(f.polarRad >= TURNTABLE_DISPLAY.minPolarRad && f.polarRad <= TURNTABLE_DISPLAY.maxPolarRad);
    assert.ok(f.targetY + f.distanceM * Math.cos(TURNTABLE_DISPLAY.maxPolarRad) > 0, 'camera above the floor at the lowest orbit');
  }
  assert.ok(TURNTABLE_DISPLAY.maxPolarRad < Math.PI / 2);
  assert.ok(groundRadiusOf(model) >= NEIGHBOUR_RADIUS_M);
});

// ---- Disposal -----------------------------------------------------------------------------------------------------------
function fakeResource(log, name) {
  return { name, disposeCount: 0, dispose() { this.disposeCount += 1; log.push(name); } };
}

check('the resource tracker releases each handle exactly once, newest first; a second dispose is a no-op', () => {
  const log = [];
  const tracker = createResourceTracker();
  const geometry = fakeResource(log, 'geometry');
  const material = fakeResource(log, 'material');
  let listenerRemoved = 0;
  const removeListener = () => { listenerRemoved += 1; log.push('listener'); };
  assert.equal(tracker.add('geometry', geometry), geometry);
  tracker.add('material', material);
  tracker.add('geometry-again', geometry); // same object registered twice -> still released once
  tracker.add('listener', removeListener);
  assert.equal(tracker.size, 3);
  assert.equal(tracker.disposeAll(), 3);
  assert.deepEqual(log, ['listener', 'material', 'geometry']);
  assert.equal(geometry.disposeCount, 1);
  assert.equal(material.disposeCount, 1);
  assert.equal(listenerRemoved, 1);
  assert.equal(tracker.disposed, true);
  assert.equal(tracker.disposeAll(), 0);
  assert.equal(geometry.disposeCount, 1);
  assert.equal(listenerRemoved, 1);
  assert.deepEqual(tracker.releasedLabels(), ['listener', 'material', 'geometry']);
});

check('a resource added after dispose is released at once; a failing release does not stop the others', () => {
  const log = [];
  const tracker = createResourceTracker();
  tracker.add('first', fakeResource(log, 'first'));
  tracker.add('broken', () => { throw new Error('boom'); });
  tracker.add('last', fakeResource(log, 'last'));
  tracker.disposeAll();
  assert.deepEqual(log, ['last', 'first']);
  assert.equal(tracker.failedReleases, 1);
  const late = fakeResource(log, 'late');
  tracker.add('late', late);
  assert.equal(late.disposeCount, 1);
  assert.throws(() => createResourceTracker().add('bad', {}), /has no dispose/);
});

function fakeHost() {
  return {
    children: [],
    clientWidth: 800,
    clientHeight: 500,
    replaceChildren(...nodes) {
      this.children = nodes;
      for (const n of nodes) n.parentHost = this;
    },
  };
}

function fakeCanvas(context) {
  const listeners = new Map();
  return {
    className: '',
    attributes: {},
    style: {},
    width: 300,
    height: 150,
    getContextCalls: 0,
    setAttribute(k, v) { this.attributes[k] = v; },
    getContext() { this.getContextCalls += 1; return context; },
    addEventListener(type, fn) { listeners.set(type, (listeners.get(type) || 0) + 1); },
    removeEventListener(type) { listeners.set(type, (listeners.get(type) || 1) - 1); },
    listenerCount(type) { return listeners.get(type) || 0; },
    remove() {
      if (this.parentHost) this.parentHost.children = this.parentHost.children.filter((n) => n !== this);
      this.parentHost = null;
    },
  };
}

check('a failed open (WebGL2 unavailable) releases the canvas it had created and rethrows', () => {
  const host = fakeHost();
  const canvas = fakeCanvas(null);
  const tracker = createResourceTracker();
  let closed = 0;
  assert.throws(() => openTurntable({ host, model, onClose: () => { closed += 1; }, createCanvas: () => canvas, tracker }),
    (error) => error.code === 'webgl2-unavailable' && /WebGL2 unavailable/.test(error.message));
  assert.equal(canvas.getContextCalls, 1);
  assert.equal(tracker.disposed, true);
  assert.deepEqual(tracker.releasedLabels(), ['host-canvas']);
  assert.equal(host.children.length, 0, 'canvas removed from the host');
  assert.equal(closed, 0, 'onClose is not called for a view that never opened');
});

check('a failure while creating the renderer also releases what was created before it', () => {
  const host = fakeHost();
  const canvas = fakeCanvas({}); // a context object without any WebGL methods: the renderer constructor throws
  const tracker = createResourceTracker();
  const originalError = console.error;
  console.error = () => {}; // Three.js logs its own construction error; keep the test output readable
  try {
    assert.throws(() => openTurntable({ host, model, createCanvas: () => canvas, tracker }));
  } finally {
    console.error = originalError;
  }
  assert.equal(tracker.disposed, true);
  assert.ok(tracker.releasedLabels().includes('host-canvas'));
  assert.ok(!tracker.releasedLabels().includes('renderer'), 'no renderer was created, so none is released');
  assert.equal(tracker.size, 0);
  assert.equal(host.children.length, 0);
});

check('a renderer that fails to build after the context was acquired: context loss requested, host empty, error rethrown', () => {
  const host = fakeHost();
  let losses = 0;
  const requested = [];
  const gl = {
    getExtension(name) {
      requested.push(name);
      return name === 'WEBGL_lose_context' ? { loseContext() { losses += 1; } } : null;
    },
  }; // no getParameter etc., so the real WebGLRenderer constructor throws part-way
  const canvas = fakeCanvas(gl);
  const tracker = createResourceTracker();
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.throws(() => openTurntable({ host, model, createCanvas: () => canvas, tracker }), TypeError);
  } finally {
    console.error = originalError;
  }
  assert.equal(losses, 1, 'WEBGL_lose_context.loseContext() requested exactly once');
  assert.ok(requested.includes('WEBGL_lose_context'));
  assert.equal(host.children.length, 0);
  assert.equal(tracker.disposed, true);
  assert.deepEqual(tracker.releasedLabels(), ['host-canvas']);
  assert.equal(releaseWebGLContext({}), false, 'a context without the extension is skipped quietly');
  assert.equal(releaseWebGLContext(null), false);
  assert.equal(releaseWebGLContext({ getExtension() { throw new Error('lost'); } }), false);
});

// ---- Control-key listener cleanup with the real vendored OrbitControls ----------------------------------------------------
// A DOM-like stand-in: a document root that counts listeners by (type, capture), and canvases whose getRootNode() is the
// document while attached and the canvas itself once removed (what a browser does).
function listenerTarget() {
  const entries = [];
  const captureOf = (options) => (typeof options === 'boolean' ? options : Boolean(options && options.capture));
  return {
    addEventListener(type, fn, options) {
      const capture = captureOf(options);
      if (!entries.some((e) => e.type === type && e.fn === fn && e.capture === capture)) entries.push({ type, fn, capture });
    },
    removeEventListener(type, fn, options) {
      const capture = captureOf(options);
      const i = entries.findIndex((e) => e.type === type && e.fn === fn && e.capture === capture);
      if (i >= 0) entries.splice(i, 1);
    },
    dispatch(type, event) { for (const e of entries.filter((x) => x.type === type)) e.fn(event); },
    count(type) { return entries.filter((e) => (type ? e.type === type : true)).length; },
  };
}
function stubDocument() { return listenerTarget(); }
function stubCanvas(doc) {
  const canvas = Object.assign(listenerTarget(), {
    attached: true, style: {}, clientWidth: 800, clientHeight: 500, ownerDocument: doc,
    getRootNode() { return this.attached ? doc : this; },
    remove() { this.attached = false; },
  });
  return canvas;
}
const controlDown = { key: 'Control' };

check('stand-in reproduces the vendored leak: dispose + detach while Control is held leaves a document keyup listener', () => {
  const doc = stubDocument();
  const canvas = stubCanvas(doc);
  const controls = new OrbitControls(new PerspectiveCamera(42, 1, 0.1, 500), canvas);
  doc.dispatch('keydown', controlDown);
  assert.equal(doc.count('keyup'), 1, 'Control down adds the keyup interceptor');
  controls.dispose();
  canvas.remove();
  doc.dispatch('keyup', controlDown); // the vendor handler now removes from the detached canvas, not the document
  assert.equal(doc.count('keyup'), 1, 'vendored controls alone leave the listener behind (the bug the turntable guards)');
});

check('turntable controls: no document key listener survives close, Control held or not, over three cycles and after release', () => {
  const doc = stubDocument();
  const counts = [];
  for (let cycle = 0; cycle < 3; cycle++) {
    const canvas = stubCanvas(doc);
    const tracker = createResourceTracker();
    const track = (label, resource) => tracker.add(label, resource);
    track('host-canvas', () => canvas.remove()); // registered first, so released last (as in openTurntable)
    const controls = createTurntableControls(new PerspectiveCamera(42, 1, 0.1, 500), canvas, track);
    assert.equal(controls.enablePan, false);
    assert.equal(doc.count('keydown'), 1, 'the controls watch the document for Control while open');
    doc.dispatch('keydown', controlDown); // Control is held when the view closes
    assert.equal(doc.count('keyup'), 1);
    tracker.disposeAll();
    assert.equal(canvas.attached, false, 'canvas detached');
    assert.equal(canvas.count(), 0, 'no listener left on the canvas');
    counts.push([doc.count('keydown'), doc.count('keyup')]);
  }
  assert.deepEqual(counts, [[0, 0], [0, 0], [0, 0]], 'document keydown / keyup listeners after each close');
  doc.dispatch('keyup', controlDown); // Control released after the last close
  assert.equal(doc.count(), 0, 'nothing on the document after release');
  // A close without Control ever pressed is clean too.
  const canvas = stubCanvas(doc);
  const tracker = createResourceTracker();
  tracker.add('host-canvas', () => canvas.remove());
  createTurntableControls(new PerspectiveCamera(42, 1, 0.1, 500), canvas, (label, r) => tracker.add(label, r));
  tracker.disposeAll();
  assert.equal(doc.count(), 0);
});

// ---- Keyboard orbit and zoom (pure) ---------------------------------------------------------------------------------------
check('keyboard: arrows orbit and tilt, + / = / - zoom, other keys do nothing', () => {
  const S = CAMERA_KEY_STEPS;
  assert.deepEqual({ ...cameraKeyStep('ArrowLeft') }, { azimuthRad: -S.azimuthRad, polarRad: 0, zoomFactor: 1 });
  assert.deepEqual({ ...cameraKeyStep('ArrowRight') }, { azimuthRad: S.azimuthRad, polarRad: 0, zoomFactor: 1 });
  assert.deepEqual({ ...cameraKeyStep('ArrowUp') }, { azimuthRad: 0, polarRad: -S.polarRad, zoomFactor: 1 });
  assert.deepEqual({ ...cameraKeyStep('ArrowDown') }, { azimuthRad: 0, polarRad: S.polarRad, zoomFactor: 1 });
  assert.equal(cameraKeyStep('+').zoomFactor, S.zoomFactor);
  assert.equal(cameraKeyStep('=').zoomFactor, S.zoomFactor);
  assert.equal(cameraKeyStep('-').zoomFactor, 1 / S.zoomFactor);
  assert.ok(S.zoomFactor < 1, '+ moves the camera closer');
  for (const key of ['Escape', 'Tab', 'Enter', ' ', '1', 'a', 'w', 'Control']) assert.equal(cameraKeyStep(key), null, key);
});

check('keyboard: Ctrl / Meta / Alt chords are left to the browser (null); plain and Shift keys still map', () => {
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'];
  for (const key of keys) {
    assert.ok(cameraKeyStep(key), key + ' plain');
    assert.ok(cameraKeyStep(key, {}), key + ' no modifiers');
    assert.ok(cameraKeyStep(key, { shiftKey: true }), key + ' with Shift (+ needs Shift on many keyboards)');
    for (const mod of ['ctrlKey', 'metaKey', 'altKey']) assert.equal(cameraKeyStep(key, { [mod]: true }), null, key + ' with ' + mod);
  }
  assert.equal(cameraKeyStep('-', { ctrlKey: true }), null, 'Ctrl+- stays browser zoom');
  assert.equal(cameraKeyStep('=', { metaKey: true }), null, 'Cmd+= stays browser zoom');
  assert.equal(cameraKeyStep('ArrowLeft', { altKey: true }), null, 'Alt+Left stays browser back');
  assert.equal(cameraKeyStep('+').zoomFactor, CAMERA_KEY_STEPS.zoomFactor, 'plain + unchanged');
});

check('keyboard: camera steps stay inside the polar and distance clamps, so the camera never goes below the floor', () => {
  const limits = { minPolarRad: TURNTABLE_DISPLAY.minPolarRad, maxPolarRad: TURNTABLE_DISPLAY.maxPolarRad, minDistanceM: 3, maxDistanceM: 80 };
  let view = { azimuthRad: 0, polarRad: 1.0, distanceM: 30 };
  for (let i = 0; i < 40; i++) view = applyCameraStep(view, cameraKeyStep('ArrowDown'), limits);
  assert.equal(view.polarRad, TURNTABLE_DISPLAY.maxPolarRad, 'lowest camera is the existing clamp');
  for (let i = 0; i < 60; i++) view = applyCameraStep(view, cameraKeyStep('ArrowUp'), limits);
  assert.equal(view.polarRad, TURNTABLE_DISPLAY.minPolarRad);
  for (let i = 0; i < 60; i++) view = applyCameraStep(view, cameraKeyStep('+'), limits);
  assert.equal(view.distanceM, 3);
  for (let i = 0; i < 60; i++) view = applyCameraStep(view, cameraKeyStep('-'), limits);
  assert.equal(view.distanceM, 80);
  const turned = applyCameraStep({ azimuthRad: 0, polarRad: 1, distanceM: 30 }, cameraKeyStep('ArrowRight'), limits);
  assert.equal(turned.azimuthRad, CAMERA_KEY_STEPS.azimuthRad);
  assert.equal(turned.polarRad, 1);
  assert.equal(turned.distanceM, 30);
  // Height above the floor at the lowest keyboard camera, for both framings (targets are at or above the floor).
  for (const mode of [VIEW_MODES.wholeTrees, VIEW_MODES.floorCloseUp]) {
    const f = cameraFraming(model, mode);
    const lowest = applyCameraStep({ azimuthRad: 0, polarRad: f.polarRad, distanceM: f.maxDistanceM }, { azimuthRad: 0, polarRad: 10, zoomFactor: 1 },
      { ...limits, minDistanceM: f.minDistanceM, maxDistanceM: f.maxDistanceM });
    assert.ok(f.targetY + lowest.distanceM * Math.cos(lowest.polarRad) > 0, mode);
  }
});

check('open refuses a missing host or model before creating anything', () => {
  let created = 0;
  const createCanvas = () => { created += 1; return fakeCanvas(null); };
  assert.throws(() => openTurntable({ model, createCanvas }), /host/);
  assert.throws(() => openTurntable({ host: fakeHost(), model: null, createCanvas }), /model/);
  assert.equal(created, 0);
});

// ---- Option A: map-handoff fly-in (pure helpers) ---------------------------------------------------------------------------
const WHOLE = cameraFraming(model, VIEW_MODES.wholeTrees);
const CLOSE_UP = cameraFraming(model, VIEW_MODES.floorCloseUp);
const DEG = Math.PI / 180;
function near(actual, expected, eps, label) {
  assert.ok(Math.abs(actual - expected) <= eps, label + ': ' + actual + ' vs ' + expected);
}
function nearAngle(actual, expected, eps, label) {
  const d = Math.atan2(Math.sin(actual - expected), Math.cos(actual - expected));
  assert.ok(Math.abs(d) <= eps, label + ': ' + actual + ' vs ' + expected);
}
function assertPose(actual, expected, label, eps = 1e-6) {
  nearAngle(actual.azimuthRad, expected.azimuthRad, eps, label + ' azimuth');
  near(actual.polarRad, expected.polarRad, eps, label + ' polar');
  near(actual.distanceM, expected.distanceM, eps * Math.max(1, expected.distanceM), label + ' distance');
  near(actual.targetY, expected.targetY, eps, label + ' targetY');
  near(actual.fovDeg, expected.fovDeg, eps, label + ' fov');
}

check('fly-in start pose: the flat 2D map starts straight overhead with the 2D orientation; zoom sets the starting distance', () => {
  const start = flightStartPose({ mode: '2d', zoom: 1 }, WHOLE);
  assert.ok(Object.isFrozen(start));
  assert.equal(start.polarRad, FLIGHT.overheadPolarRad);
  assert.ok(start.polarRad < TURNTABLE_DISPLAY.minPolarRad, 'more overhead than the orbit clamp allows');
  assert.equal(start.azimuthRad, FLIGHT.map2dAzimuthRad);
  assert.equal(FLIGHT.map2dAzimuthRad, Math.PI / 2, 'west up, north right, like the 2D map');
  near(start.distanceM, WHOLE.distanceM * FLIGHT.startDistanceScale, 1e-9, 'zoom 1 distance');
  assert.equal(start.targetY, 0, 'the map is a ground plan: the flight starts aimed at the floor');
  assert.equal(start.fovDeg, WHOLE.fovDeg);
  // Repair round 1 (B2): the old 2.6 / zoom rule was flat above zoom 2.08; the scale is now read on a log scale between pinned
  // zooms (see the B2 checks below), so zoom 2 is a third of the way, in log terms, from zoom 1 towards zoom 8.
  near(flightStartPose({ mode: '2d', zoom: 2 }, WHOLE).distanceM, WHOLE.distanceM * startDistanceScaleFor(2), 1e-9, 'zoomed-in map starts closer');
  assert.ok(flightStartPose({ mode: '2d', zoom: 2 }, WHOLE).distanceM < start.distanceM, 'zoom 2 starts closer than zoom 1');
  near(flightStartPose({ mode: '2d', zoom: 8 }, WHOLE).distanceM, WHOLE.distanceM * FLIGHT.minStartDistanceScale, 1e-9, 'never closer than the minimum');
  near(flightStartPose({ mode: '2d', zoom: 0.45 }, WHOLE).distanceM, WHOLE.distanceM * FLIGHT.maxStartDistanceScale, 1e-9, 'never further than the maximum');
  // The 2D map reports no tilt: reported angles are ignored outside 2.5D, and a missing map view is the 2D overhead start.
  assert.deepEqual({ ...flightStartPose({ mode: '2d', zoom: 1, polarAngleDeg: 40, azimuthAngleDeg: 22 }, WHOLE) }, { ...start });
  assert.deepEqual({ ...flightStartPose(undefined, WHOLE) }, { ...start });
  assert.deepEqual({ ...flightStartPose({ mode: '2d', zoom: Number.NaN }, WHOLE) }, { ...start });
});

check('fly-in start pose: the 2.5D map gives its tilt and compass direction; overhead keeps the direction and looks down', () => {
  const angled = flightStartPose({ mode: '25d', zoom: 1, polarAngleDeg: 40, azimuthAngleDeg: 22 }, WHOLE);
  near(angled.polarRad, 40 * DEG, 1e-12, 'polar from the map');
  near(angled.azimuthRad, 22 * DEG, 1e-12, 'azimuth from the map');
  const overhead = flightStartPose({ mode: '25d', zoom: 1, polarAngleDeg: 0.01, azimuthAngleDeg: -75, overhead: true }, WHOLE);
  assert.equal(overhead.polarRad, FLIGHT.overheadPolarRad);
  near(overhead.azimuthRad, -75 * DEG, 1e-12, 'screen orientation kept when overhead');
  const low = flightStartPose({ mode: '25d', zoom: 1, polarAngleDeg: 85, azimuthAngleDeg: 0 }, WHOLE);
  assert.equal(low.polarRad, TURNTABLE_DISPLAY.maxPolarRad, 'never starts below the turntable floor clamp');
  const unknown = flightStartPose({ mode: '25d', zoom: 3 }, WHOLE);
  assert.equal(unknown.polarRad, FLIGHT.overheadPolarRad, 'no camera report: straight overhead');
  assert.equal(unknown.azimuthRad, FLIGHT.map2dAzimuthRad);
  near(unknown.distanceM, WHOLE.distanceM * startDistanceScaleFor(3), 1e-9, 'zoom 3 has its own start distance (repair round 1, B2)');
  assert.ok(unknown.distanceM > WHOLE.distanceM * FLIGHT.minStartDistanceScale, 'zoom 3 is not swallowed by the minimum');
});

check('easing and flights: monotone eased progress, exact end pose and fade, short-way azimuth, zero duration is immediate', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(-1), 0);
  assert.equal(easeInOutCubic(2), 1);
  let previous = -1;
  for (let i = 0; i <= 200; i++) {
    const e = easeInOutCubic(i / 200);
    assert.ok(e >= previous, 'never decreasing at ' + i);
    previous = e;
  }
  assert.ok(easeInOutCubic(0.1) < 0.1 && easeInOutCubic(0.9) > 0.9, 'slow start and slow stop');

  const from = flightStartPose({ mode: '2d', zoom: 1 }, WHOLE);
  const to = framingPose(WHOLE);
  const flight = createFlight({ from, to, fadeFrom: 0, fadeTo: 1, durationMs: 1000, startMs: 500 });
  const first = flight.at(500);
  assertPose(first.pose, from, 'progress 0 is the start pose');
  assert.equal(first.fade, 0);
  let last = first;
  for (let ms = 516; ms < 1500; ms += 16) {
    const s = flight.at(ms);
    assert.equal(s.done, false);
    assert.ok(s.eased >= last.eased && s.fade >= last.fade, 'eased progress and fade never go back');
    assert.ok(s.pose.distanceM <= last.pose.distanceM, 'the camera only comes closer');
    assert.ok(s.pose.polarRad >= last.pose.polarRad, 'the camera only tilts down towards the framing');
    assert.equal(s.fade, s.eased, 'one progress value drives camera and fade');
    last = s;
  }
  const end = flight.at(1500);
  assert.equal(end.done, true);
  assert.equal(end.pose, to, 'ends exactly on the framing pose');
  assert.equal(end.fade, 1);
  assert.equal(flight.at(99999).pose, to, 'stays there');

  const turn = interpolatePose({ ...to, azimuthRad: 170 * DEG }, { ...to, azimuthRad: -170 * DEG }, 0.5);
  nearAngle(turn.azimuthRad, 180 * DEG, 1e-9, 'turns 20 degrees the short way, not 340 the long way');
  const instant = createFlight({ from, to, fadeFrom: 0, fadeTo: 1, durationMs: 0, startMs: 0 }).at(0);
  assert.equal(instant.done, true);
  assert.equal(instant.pose, to, 'zero duration has no in-between pose');
});

check('reduced motion is read safely: missing or throwing matchMedia means motion allowed', () => {
  assert.equal(prefersReducedMotion(undefined), false);
  assert.equal(prefersReducedMotion({}), false);
  assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: false }) }), false);
  let asked = null;
  assert.equal(prefersReducedMotion({ matchMedia: (q) => { asked = q; return { matches: true }; } }), true);
  assert.equal(asked, '(prefers-reduced-motion: reduce)');
  assert.equal(prefersReducedMotion({ matchMedia: () => { throw new Error('no'); } }), false);
});

// ---- Option A: the live view with an injected renderer, clock and animation frames ------------------------------------------
// The real openTurntable (real Three.js scene, real vendored OrbitControls on the DOM-like stand-in) with a fake WebGL
// renderer, a manual millisecond clock and a manual animation-frame queue, so every flight frame is deterministic.
function fake2dContext() {
  const noop = () => {};
  return { beginPath: noop, arc: noop, fill: noop, stroke: noop, fillText: noop };
}
function openLive(extra = {}) {
  const doc = stubDocument();
  const canvas = Object.assign(stubCanvas(doc), { className: '', attributes: {}, setAttribute(k, v) { this.attributes[k] = v; },
    getContext(kind, attrs) { this.contextAttrs = attrs; return kind === 'webgl2' ? {} : null; } });
  const host = fakeHost();
  const frames = { next: 1, queue: new Map() };
  let clockMs = 10000;
  const renderer = { renders: 0, disposed: 0, losses: 0, clearAlpha: null,
    setPixelRatio() {}, setSize() {}, setClearColor(colour, alpha) { this.clearAlpha = alpha; },
    render() { this.renders += 1; }, dispose() { this.disposed += 1; }, forceContextLoss() { this.losses += 1; } };
  const closes = [];
  const tracker = createResourceTracker();
  let canvases = 0;
  const live = {
    doc, canvas, host, renderer, closes, tracker,
    frame(ms = 16) {
      clockMs += ms;
      const due = [...frames.queue.values()];
      frames.queue.clear();
      for (const fn of due) fn();
    },
    get pendingFrames() { return frames.queue.size; },
  };
  live.handle = openTurntable({
    host, model, tracker,
    onClose: (event) => closes.push({ ...event, disposed: tracker.disposed, pose: live.handle.cameraPose(), fade: live.handle.fade }),
    createCanvas: () => (canvases++ === 0 ? canvas : { width: 0, height: 0, getContext: () => fake2dContext() }),
    createRenderer: () => renderer,
    now: () => clockMs,
    requestFrame: (fn) => { const id = frames.next++; frames.queue.set(id, fn); return id; },
    cancelFrame: (id) => { frames.queue.delete(id); },
    ...extra,
  });
  return live;
}
const MAP_25D = Object.freeze({ mode: '25d', zoom: 1, overhead: false, polarAngleDeg: 40, azimuthAngleDeg: 22 });

check('live fly-in: starts on the map-derived pose with the scene faded out, eases in, lands on the chosen framing', () => {
  const live = openLive({ mapView: MAP_25D });
  const { handle, renderer } = live;
  const expectedStart = flightStartPose(MAP_25D, WHOLE);
  assertPose(handle.startPose, expectedStart, 'start pose from the map state');
  assertPose(handle.cameraPose(), expectedStart, 'camera on the start pose at open');
  assert.equal(handle.flight, 'in');
  assert.equal(handle.fade, 0, 'scene faded out: the map shows through');
  assert.equal(renderer.clearAlpha, 0, 'see-through backdrop at the start');
  assert.equal(live.canvas.contextAttrs.alpha, true, 'the canvas can be see-through');
  let last = { fade: 0, distanceM: handle.cameraPose().distanceM, polarRad: handle.cameraPose().polarRad };
  let inBetween = 0;
  for (let i = 0; i < 200 && handle.flight === 'in'; i++) {
    live.frame(16);
    const pose = handle.cameraPose();
    assert.ok(handle.fade >= last.fade, 'fade only grows');
    assert.ok(pose.distanceM <= last.distanceM + 1e-9, 'camera only comes closer');
    assert.ok(pose.polarRad >= last.polarRad - 1e-9, 'camera only tilts towards the framing');
    assert.equal(renderer.clearAlpha, handle.fade, 'backdrop follows the same fade');
    if (handle.fade > 0 && handle.fade < 1) inBetween += 1;
    last = { fade: handle.fade, distanceM: pose.distanceM, polarRad: pose.polarRad };
  }
  assert.ok(inBetween >= 30, 'a smooth flight with many in-between frames (' + inBetween + ')');
  assert.equal(handle.flight, null);
  assert.equal(handle.fade, 1);
  assert.equal(renderer.clearAlpha, 1, 'opaque backdrop once landed');
  assertPose(handle.cameraPose(), framingPose(WHOLE), 'lands exactly on the Whole trees framing');
  assert.equal(handle.stepCamera('ArrowRight'), true, 'keyboard orbit works after landing');
  nearAngle(handle.cameraPose().azimuthRad, TURNTABLE_DISPLAY.initialAzimuthRad + CAMERA_KEY_STEPS.azimuthRad, 1e-9, 'orbit step');
  assert.ok(renderer.renders > 30);
  handle.dispose();
});

check('live fly-in from the flat 2D map starts straight overhead; a floor close-up open lands on that framing', () => {
  const live = openLive({ mapView: { mode: '2d', zoom: 2 }, viewMode: VIEW_MODES.floorCloseUp });
  const start = live.handle.cameraPose();
  near(start.polarRad, FLIGHT.overheadPolarRad, 1e-9, 'overhead');
  nearAngle(start.azimuthRad, Math.PI / 2, 1e-9, '2D orientation');
  near(start.distanceM, CLOSE_UP.distanceM * startDistanceScaleFor(2), 1e-6, 'distance from the 2D zoom');
  for (let i = 0; i < 200 && live.handle.flight; i++) live.frame(16);
  assertPose(live.handle.cameraPose(), framingPose(CLOSE_UP), 'floor close-up framing');
  live.handle.dispose();
});

check('live reverse-out: Close flies back to the start pose, fading out, and only then releases everything and tells the page once', () => {
  const live = openLive({ mapView: MAP_25D });
  const { handle, tracker } = live;
  for (let i = 0; i < 200 && handle.flight; i++) live.frame(16);
  handle.stepCamera('ArrowLeft'); // the player walked round a little before closing
  live.doc.dispatch('keydown', { key: 'Control' }); // and holds Control while the view closes
  assert.equal(handle.close('closed'), 'flying-out');
  assert.equal(handle.closing, true);
  assert.equal(handle.flight, 'out');
  assert.equal(live.closes.length, 0, 'the page is told only when the flight has landed');
  assert.equal(tracker.disposed, false);
  assert.equal(handle.stepCamera('ArrowRight'), false, 'no orbiting while flying out');
  assert.equal(handle.setGhostStrength('firm'), false);
  assert.equal(handle.setViewMode(VIEW_MODES.floorCloseUp), false);
  let lastFade = handle.fade;
  let lastDistance = handle.cameraPose().distanceM;
  let frames = 0;
  while (!tracker.disposed && frames < 200) {
    live.frame(16);
    frames += 1;
    if (tracker.disposed) break;
    assert.ok(handle.fade <= lastFade, 'fade only drops');
    assert.ok(handle.cameraPose().distanceM >= lastDistance - 1e-9, 'camera only moves away');
    lastFade = handle.fade;
    lastDistance = handle.cameraPose().distanceM;
  }
  assert.ok(frames >= 30, 'a smooth reverse (' + frames + ' frames)');
  assert.equal(live.closes.length, 1);
  assert.equal(live.closes[0].reason, 'closed');
  assert.equal(live.closes[0].disposed, true, 'released before the page is told');
  assertPose(live.closes[0].pose, handle.startPose, 'back on the start pose when it closes');
  assert.equal(live.closes[0].fade, 0, 'scene fully faded out');
  assert.equal(live.pendingFrames, 0, 'no animation frame left');
  assert.equal(live.canvas.attached, false, 'canvas removed from the page');
  assert.equal(live.renderer.disposed, 1);
  assert.equal(live.renderer.losses, 1, 'context handed back once');
  assert.equal(live.doc.count(), 0, 'no document key listener left (Control was held)');
  const labels = tracker.releasedLabels();
  assert.equal(new Set(labels).size, labels.length, 'every resource released exactly once');
  assert.equal(handle.close('closed'), 'closed');
  handle.close('page-unload');
  live.frame(16);
  assert.equal(live.closes.length, 1, 'later closes do nothing');
  assert.equal(live.renderer.disposed, 1);
});

check('live reverse-out: a second close mid-flight finishes at once, safely; context loss mid-flight reports itself once', () => {
  const live = openLive({ mapView: MAP_25D });
  for (let i = 0; i < 20; i++) live.frame(16); // still flying in
  assert.equal(live.handle.flight, 'in');
  assert.equal(live.handle.close('closed'), 'flying-out', 'closing mid fly-in reverses from where the camera is');
  for (let i = 0; i < 5; i++) live.frame(16);
  assert.equal(live.handle.close('closed'), 'closed', 'Esc again during the reverse');
  assert.equal(live.closes.length, 1);
  assert.equal(live.closes[0].reason, 'closed');
  assert.equal(live.tracker.disposed, true);
  assert.equal(live.tracker.size, 0);
  assert.equal(live.pendingFrames, 0);
  assert.doesNotThrow(() => { live.handle.close('closed'); live.handle.dispose(); live.frame(16); });
  assert.equal(live.closes.length, 1, 'never a second onClose');
  assert.equal(live.renderer.disposed, 1, 'never a second release');

  const lost = openLive({ mapView: MAP_25D });
  for (let i = 0; i < 200 && lost.handle.flight; i++) lost.frame(16);
  lost.handle.close('closed');
  lost.frame(16);
  lost.canvas.dispatch('webglcontextlost', { preventDefault() {} });
  assert.equal(lost.closes.length, 1);
  assert.equal(lost.closes[0].reason, 'context-lost');
  assert.equal(lost.renderer.losses, 0, 'a lost context is not lost twice');
  assert.equal(lost.tracker.disposed, true);

  const unload = openLive({ mapView: MAP_25D });
  unload.frame(16);
  assert.equal(unload.handle.close('page-unload'), 'closed', 'page unload never waits for a flight');
  assert.equal(unload.closes[0].reason, 'page-unload');
  assert.equal(unload.pendingFrames, 0);
});

check('live fly-in: a view switch re-aims the flight; a key press lands it first, then orbits', () => {
  const live = openLive({ mapView: { mode: '2d', zoom: 1 } });
  for (let i = 0; i < 10; i++) live.frame(16);
  assert.equal(live.handle.setViewMode(VIEW_MODES.floorCloseUp), true);
  assert.equal(live.handle.flight, 'in', 'still flying, now towards the close-up');
  for (let i = 0; i < 200 && live.handle.flight; i++) live.frame(16);
  assertPose(live.handle.cameraPose(), framingPose(CLOSE_UP), 'lands on the floor close-up');
  live.handle.dispose();

  const keyed = openLive({ mapView: { mode: '2d', zoom: 1 } });
  keyed.frame(16);
  assert.equal(keyed.handle.stepCamera('ArrowLeft'), true);
  assert.equal(keyed.handle.flight, null, 'landed');
  assert.equal(keyed.handle.fade, 1);
  nearAngle(keyed.handle.cameraPose().azimuthRad, TURNTABLE_DISPLAY.initialAzimuthRad - CAMERA_KEY_STEPS.azimuthRad, 1e-9, 'then orbited');
  assert.equal(keyed.handle.stepCamera('-', { ctrlKey: true }), false, 'browser chords still left alone');
  keyed.handle.dispose();
});

check('reduced motion: opens straight on the final framing with no in-between frame, and closes at once', () => {
  const live = openLive({ mapView: MAP_25D, reducedMotion: true });
  const { handle } = live;
  assert.equal(handle.flight, null, 'no flight');
  assert.equal(handle.fade, 1);
  assert.equal(live.renderer.clearAlpha, 1);
  const landed = framingPose(WHOLE);
  assertPose(handle.cameraPose(), landed, 'already on the framing');
  for (let i = 0; i < 20; i++) {
    live.frame(16);
    assertPose(handle.cameraPose(), landed, 'no intermediate pose at frame ' + i);
    assert.equal(handle.fade, 1);
  }
  assert.equal(handle.setViewMode(VIEW_MODES.floorCloseUp), true);
  assertPose(handle.cameraPose(), framingPose(CLOSE_UP), 'view switch is immediate too');
  assert.equal(handle.close('closed'), 'closed', 'no fly-out');
  assert.equal(live.closes.length, 1);
  assert.equal(live.closes[0].disposed, true);
  assert.equal(live.pendingFrames, 0);
  assert.equal(handle.close('closed'), 'closed');
  assert.equal(live.closes.length, 1);
});

// ---- Repair round 1 -------------------------------------------------------------------------------------------------------
// B2 (a): the 2.5D view sets `overhead` at the START of its own tilt animation while its diagnostics still report the
// in-progress polar angle. The measured angle must win, so the flight starts where the camera really is.
check('repair B2: a measured in-progress 2.5D tilt is honoured during the overhead snap, not replaced by straight down', () => {
  const snapping = flightStartPose({ mode: '25d', zoom: 1, overhead: true, polarAngleDeg: 25, azimuthAngleDeg: 10 }, WHOLE);
  near(snapping.polarRad, 25 * DEG, 1e-12, 'mid-snap towards overhead: the measured 25 degrees');
  near(snapping.azimuthRad, 10 * DEG, 1e-12, 'compass direction kept');
  assert.ok(snapping.polarRad > 10 * FLIGHT.overheadPolarRad, 'clearly not the 1.15 degree overhead start');
  const back = flightStartPose({ mode: '25d', zoom: 1, overhead: false, polarAngleDeg: 12, azimuthAngleDeg: 10 }, WHOLE);
  near(back.polarRad, 12 * DEG, 1e-12, 'mid-snap back to the angled view: the measured 12 degrees');
  const settled = flightStartPose({ mode: '25d', zoom: 1, overhead: true, polarAngleDeg: 0.0057, azimuthAngleDeg: 10 }, WHOLE);
  assert.equal(settled.polarRad, FLIGHT.overheadPolarRad, 'a settled overhead camera still starts straight down (floor clamp)');
  const noReport = flightStartPose({ mode: '25d', zoom: 1, overhead: true, polarAngleDeg: null, azimuthAngleDeg: 10 }, WHOLE);
  assert.equal(noReport.polarRad, FLIGHT.overheadPolarRad, 'no measured angle: the overhead fallback');
  near(noReport.azimuthRad, 10 * DEG, 1e-12, 'with the reported compass direction');

  const live = openLive({ mapView: { mode: '25d', zoom: 1, overhead: true, polarAngleDeg: 25, azimuthAngleDeg: 10 } });
  near(live.handle.cameraPose().polarRad, 25 * DEG, 1e-9, 'live: the real view starts on the measured tilt');
  near(live.handle.startPose.polarRad, 25 * DEG, 1e-9, 'live: and will fly back out to it');
  live.handle.dispose();
});

// B2 (b): zoom -> start distance stays responsive across each renderer's supported range (2D 1..4 in the store's eleven
// steps; 2.5D orthographic 0.45..8), bounded, and the start only gets nearer as the map zooms in.
check('repair B2: different map zooms give clearly different start distances, monotone and bounded over both ranges', () => {
  // Pinned anchors, and the log-scale points between them, computed independently of the module.
  near(startDistanceScaleFor(0.45), FLIGHT.maxStartDistanceScale, 1e-12, 'zoom 0.45 anchor');
  near(startDistanceScaleFor(1), FLIGHT.startDistanceScale, 1e-12, 'zoom 1 anchor');
  near(startDistanceScaleFor(8), FLIGHT.minStartDistanceScale, 1e-12, 'zoom 8 anchor');
  near(startDistanceScaleFor(2), 2.6 * Math.pow(1.25 / 2.6, 1 / 3), 1e-12, 'zoom 2 is a third of the log way to zoom 8');
  near(startDistanceScaleFor(4), 2.6 * Math.pow(1.25 / 2.6, 2 / 3), 1e-12, 'zoom 4 is two thirds of the log way to zoom 8');
  assert.equal(startDistanceScaleFor(Number.NaN), FLIGHT.startDistanceScale, 'a bad zoom counts as 1');
  assert.equal(startDistanceScaleFor(-2), FLIGHT.startDistanceScale);
  assert.equal(startDistanceScaleFor(100), FLIGHT.minStartDistanceScale, 'beyond the range: the nearest end (bounded)');
  assert.equal(startDistanceScaleFor(0.01), FLIGHT.maxStartDistanceScale);

  // The review's case: 2D zoom steps ~2.297 and 4 both started 50 m out on a 40 m framing.
  const framing40 = { ...WHOLE, distanceM: 40 };
  const a = flightStartPose({ mode: '2d', zoom: Math.pow(4, 6 / 10) }, framing40).distanceM;
  const b = flightStartPose({ mode: '2d', zoom: 4 }, framing40).distanceM;
  assert.ok(a > b * 1.15, 'zoom ~2.297 starts clearly further out than zoom 4 (' + a.toFixed(2) + ' m vs ' + b.toFixed(2) + ' m)');
  assert.ok(b > 40 * 1.25 + 5 && b < 40 * 1.75, 'zoom 4 starts outside the framing, clear of the old 50 m floor (' + b.toFixed(2) + ' m)');

  // Every 2D zoom step (store ZOOMS: 4^(i/10)) has its own start, more than 2% nearer than the step before it.
  let previous = Infinity;
  for (let i = 0; i <= 10; i++) {
    const zoom = Math.pow(4, i / 10);
    const d = flightStartPose({ mode: '2d', zoom }, WHOLE).distanceM;
    assert.ok(d < previous / 1.02, '2D step ' + i + ' (zoom ' + zoom.toFixed(3) + ') is more than 2% nearer than the step before');
    previous = d;
  }
  // The whole 2.5D orthographic range, sampled on a log scale: strictly decreasing, inside the bounds.
  previous = Infinity;
  for (let i = 0; i <= 60; i++) {
    const zoom = 0.45 * Math.pow(8 / 0.45, i / 60);
    const d = flightStartPose({ mode: '25d', zoom, polarAngleDeg: 40, azimuthAngleDeg: 0 }, WHOLE).distanceM;
    assert.ok(d < previous, '2.5D zoom ' + zoom.toFixed(3) + ' starts nearer than a smaller zoom');
    assert.ok(d >= WHOLE.distanceM * FLIGHT.minStartDistanceScale - 1e-9, 'never closer than the minimum');
    assert.ok(d <= WHOLE.distanceM * FLIGHT.maxStartDistanceScale + 1e-9, 'never further than the maximum');
    previous = d;
  }
});

check('repair B2: the flat 2D map still starts straight overhead at every zoom step, whatever flags come with it', () => {
  for (let i = 0; i <= 10; i++) {
    const zoom = Math.pow(4, i / 10);
    for (const extra of [{}, { overhead: true }, { overhead: false, polarAngleDeg: 40, azimuthAngleDeg: 22 }]) {
      const start = flightStartPose({ mode: '2d', zoom, ...extra }, WHOLE);
      assert.equal(start.polarRad, FLIGHT.overheadPolarRad, '2D zoom ' + zoom.toFixed(3) + ' starts straight down');
      assert.equal(start.azimuthRad, FLIGHT.map2dAzimuthRad, 'with the 2D map orientation');
    }
  }
});

// B1, B3, B4 live in multi.css, multi.html and main.js, outside this harness (no CSS engine, no page wiring). These are
// source-text guards only: they stop the fixes being silently undone, they do not prove the browser behaviour.
check('repair B1/B3/B4 source guards: card clears the left rail, no chrome keyframe, scroll column is a labelled Tab stop', () => {
  const uiDir = new URL('../../src/Ui/multi/', import.meta.url);
  const css = readFileSync(new URL('multi.css', uiDir), 'utf8');
  const html = readFileSync(new URL('multi.html', uiDir), 'utf8');
  const mainJs = readFileSync(new URL('main.js', uiDir), 'utf8');
  // B1: the card's left edge is measured from the tools rail (and from the tutorial card when it is showing).
  const overlayRule = css.match(/\n\.turntable-overlay \{[^}]*\}/);
  assert.ok(overlayRule, 'the overlay rule exists');
  assert.match(overlayRule[0], /--tt-rail-left: calc\(2 \* var\(--s2-gap\) \+ var\(--s2-rail-w\)\)/);
  assert.match(overlayRule[0], /left: var\(--tt-rail-left\)/);
  assert.match(css, /body:has\(#tutorial-dock\[data-tutorial-active="true"\]\) \.turntable-overlay \{[^}]*var\(--s2-card-w\)/);
  // B3: the chrome enters with a transition (which reverses from wherever it is), not a keyframe animation.
  assert.doesNotMatch(css, /turntable-chrome-in/, 'no entrance keyframe animation left to fight the close fade');
  const gate = css.indexOf('@media (prefers-reduced-motion: no-preference) {\n  .turntable-overlay');
  assert.ok(gate >= 0, 'the turntable motion block is gated on no-preference');
  const motion = css.slice(gate, css.indexOf('\n}\n', gate));
  assert.match(motion, /@starting-style/, 'the fade-in start sits inside the no-preference gate');
  // B4: the scrolling column is focusable, labelled, and part of the modal Tab loop and the arrow-key hand-off.
  assert.match(html, /<footer id="turntable-foot" class="turntable-foot" tabindex="0" role="region" aria-label="[^"]+"/);
  assert.match(mainJs, /function turntableFocusables\(\)/);
  assert.match(mainJs, /TURNTABLE_SCROLL_KEYS\.has\(event\.key\)/);
});

console.log(`crop-turntable: ${passed} checks PASS`);
