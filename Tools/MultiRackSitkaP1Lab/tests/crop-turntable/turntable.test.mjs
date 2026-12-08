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
//   what it had created (the canvas it put in the host) before rethrowing.
import assert from 'node:assert/strict';
import {
  DEFAULT_GHOST_STRENGTH, DEFAULT_VIEW_MODE, GHOST_LABELS, GHOST_OPACITY, GHOST_STRENGTHS, NEIGHBOUR_RADIUS_M, TURNTABLE_DISPLAY,
  VIEW_MODES, buildTurntableModel, cameraFraming, createResourceTracker, groundRadiusOf, openTurntable,
} from '../../src/Ui/multi/map/view25d/turntable.js';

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

check('open refuses a missing host or model before creating anything', () => {
  let created = 0;
  const createCanvas = () => { created += 1; return fakeCanvas(null); };
  assert.throws(() => openTurntable({ model, createCanvas }), /host/);
  assert.throws(() => openTurntable({ host: fakeHost(), model: null, createCanvas }), /model/);
  assert.equal(created, 0);
});

console.log(`crop-turntable: ${passed} checks PASS`);
