// Multi-2D Tab / Shift+Tab candidate and Crop Tree cycling: the pure helpers in src/Ui/multi/candidate-cycling.js.
// Runs under plain Linux node with no packages: node tests/candidate-cycling/candidate-cycling.test.mjs
// It imports the real browser module (it has no DOM access), so these cases check exactly what main.js calls.
import assert from 'node:assert/strict';

const moduleUrl = new URL('../../src/Ui/multi/candidate-cycling.js', import.meta.url).href;
const {
  chooseTabCycleSource, classifyFocus, firstCandidatePick, landAfterRackLoad, nextCycleIndex, orderSpatially, screenXKeyM,
  shouldHandleTab, stepThrough,
} = await import(moduleUrl);

let passed = 0;
let failed = 0;
function check(name, body) {
  try {
    body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.message ? error.message : error).split('\n').join('\n  '));
  }
}
const ids = (list) => list.map((entry) => entry.areaId + ':' + entry.treeId);

// ---- (a) deterministic rack-by-rack, left-to-right order -----------------------------------------------------------------
const RACKS = ['area-1', 'area-2', 'area-3'];

check('a1 two racks interleaved in input come out rack by rack, ascending zM along each rack', () => {
  const input = [
    { areaId: 'area-2', treeId: 'T-0001', zM: 9 },
    { areaId: 'area-1', treeId: 'T-0005', zM: 12 },
    { areaId: 'area-2', treeId: 'T-0003', zM: 2 },
    { areaId: 'area-1', treeId: 'T-0002', zM: 3.5 },
    { areaId: 'area-1', treeId: 'T-0009', zM: 0 },
  ];
  assert.deepEqual(ids(orderSpatially(input, RACKS)),
    ['area-1:T-0009', 'area-1:T-0002', 'area-1:T-0005', 'area-2:T-0003', 'area-2:T-0001']);
});

check('a2 rack order comes from rackOrder, not from area ID text or input order', () => {
  const input = [
    { areaId: 'b', treeId: 'T-1', zM: 0 },
    { areaId: 'a', treeId: 'T-2', zM: 0 },
  ];
  assert.deepEqual(ids(orderSpatially(input, ['b', 'a'])), ['b:T-1', 'a:T-2']);
});

check('a3 equal positions are broken by treeId, whatever the input order', () => {
  const forward = [
    { areaId: 'area-1', treeId: 'T-0030', zM: 4 },
    { areaId: 'area-1', treeId: 'T-0010', zM: 4 },
    { areaId: 'area-1', treeId: 'T-0020', zM: 4 },
  ];
  const expected = ['area-1:T-0010', 'area-1:T-0020', 'area-1:T-0030'];
  assert.deepEqual(ids(orderSpatially(forward, RACKS)), expected);
  assert.deepEqual(ids(orderSpatially(forward.slice().reverse(), RACKS)), expected);
});

check('a4 one unpositioned tree puts its WHOLE rack in treeId order (never interleaved with positions)', () => {
  // By zM the positioned two would be T-0008 (1) then T-0004 (6); by ID the rack is T-0001, T-0004, T-0008.
  const input = [
    { areaId: 'area-1', treeId: 'T-0008', zM: 1 },
    { areaId: 'area-1', treeId: 'T-0001', zM: null },
    { areaId: 'area-1', treeId: 'T-0004', zM: 6 },
  ];
  assert.deepEqual(ids(orderSpatially(input, RACKS)), ['area-1:T-0001', 'area-1:T-0004', 'area-1:T-0008']);
});

check('a5 the ID fallback is per rack: a fully positioned rack still sorts by zM; NaN / missing count as unpositioned', () => {
  const input = [
    { areaId: 'area-2', treeId: 'T-0007', zM: 30 },
    { areaId: 'area-2', treeId: 'T-0006', zM: 31 },
    { areaId: 'area-1', treeId: 'T-0003' },
    { areaId: 'area-1', treeId: 'T-0002', zM: Number.NaN },
    { areaId: 'area-1', treeId: 'T-0009', zM: 20 },
    { areaId: 'area-2', treeId: 'T-0005', zM: 32 },
  ];
  assert.deepEqual(ids(orderSpatially(input, RACKS)),
    ['area-1:T-0002', 'area-1:T-0003', 'area-1:T-0009', 'area-2:T-0007', 'area-2:T-0006', 'area-2:T-0005']);
});

check('a6 an area missing from rackOrder goes after every known rack; duplicates appear once; input is not mutated', () => {
  const input = [
    { areaId: 'zz', treeId: 'T-1', zM: 0 },
    { areaId: 'area-3', treeId: 'T-5', zM: 1 },
    { areaId: 'area-3', treeId: 'T-5', zM: 1 },
  ];
  const before = JSON.stringify(input);
  assert.deepEqual(ids(orderSpatially(input, RACKS)), ['area-3:T-5', 'zz:T-1']);
  assert.equal(JSON.stringify(input), before);
});

check('a7 the order is a pure function: same inputs give the same output every time; extra fields are carried', () => {
  const input = [
    { areaId: 'area-2', treeId: 'T-2', zM: 1, kind: 'crop' },
    { areaId: 'area-1', treeId: 'T-1', zM: 5, kind: 'crop' },
  ];
  const first = orderSpatially(input, RACKS);
  const second = orderSpatially(input, RACKS);
  assert.deepEqual(first, second);
  assert.equal(first[0].kind, 'crop');
  assert.deepEqual(orderSpatially([], RACKS), []);
  assert.deepEqual(orderSpatially(undefined, undefined), []);
});

// ---- (e) the display axis: the 2D map is rotated 90 degrees -------------------------------------------------------------
// renderer-svg.js: #map-world has transform="rotate(90)", so map (U, V) shows at display (X, Y) = (-V, U), with
// U = xm - minXM and V = minZM + sideM - zm. This reproduces that transform independently of the module.
const EXTENT = { minXM: 100, minZM: 200, sideM: 40 };
const displayX = (tree) => -(EXTENT.minZM + EXTENT.sideM - tree.zm);
const displayY = (tree) => tree.xm - EXTENT.minXM;

check('e1 screenXKeyM is the world zM (the left-to-right axis), never xm; null without geometry', () => {
  assert.equal(screenXKeyM({ treeId: 'T', xm: 101, zm: 239 }), 239);
  assert.equal(screenXKeyM({ treeId: 'T', xm: 101 }), null);
  assert.equal(screenXKeyM({ treeId: 'T', xm: 101, zm: Number.NaN }), null);
  assert.equal(screenXKeyM(null), null);
  assert.equal(screenXKeyM(undefined), null);
});

check('e2 ordering via screenXKeyM follows ascending screen x, not ascending xm / u (screen y)', () => {
  // A is left of B on screen (smaller display x) but below it (larger xm); an xm / u key would put B first.
  const trees = {
    A: { treeId: 'A', xm: 135, zm: 205 },
    B: { treeId: 'B', xm: 105, zm: 230 },
    C: { treeId: 'C', xm: 120, zm: 215 },
  };
  assert.ok(displayX(trees.A) < displayX(trees.C) && displayX(trees.C) < displayX(trees.B));
  assert.ok(displayY(trees.A) > displayY(trees.B));
  const entries = Object.values(trees).map((tree) => ({ areaId: 'area-1', treeId: tree.treeId, zM: screenXKeyM(tree) }));
  const order = orderSpatially(entries, RACKS).map((entry) => entry.treeId);
  const byScreenX = Object.values(trees).slice().sort((p, q) => displayX(p) - displayX(q)).map((tree) => tree.treeId);
  assert.deepEqual(order, byScreenX);
  assert.deepEqual(order, ['A', 'C', 'B']);
});

// ---- (b) priority of the Tab list ----------------------------------------------------------------------------------------
const CROP = [{ areaId: 'area-1', treeId: 'C-1' }];
const HABITAT = [{ areaId: 'area-1', treeId: 'H-1' }];
const MARKED = [{ areaId: 'area-2', treeId: 'M-1' }];

check('b1 Crop ON beats Habitat ON', () => {
  const pick = chooseTabCycleSource({ cropOn: true, habitatOn: true, cropCandidates: CROP, habitatCandidates: HABITAT,
    markedCropTrees: MARKED });
  assert.equal(pick.kind, 'crop');
  assert.deepEqual(pick.entries, CROP);
});

check('b2 Habitat ON is used only when Crop is OFF', () => {
  const pick = chooseTabCycleSource({ cropOn: false, habitatOn: true, cropCandidates: CROP, habitatCandidates: HABITAT,
    markedCropTrees: MARKED });
  assert.equal(pick.kind, 'habitat');
  assert.deepEqual(pick.entries, HABITAT);
});

check('b3 both filters OFF falls to marked Crop Trees', () => {
  const pick = chooseTabCycleSource({ cropOn: false, habitatOn: false, cropCandidates: CROP, habitatCandidates: HABITAT,
    markedCropTrees: MARKED });
  assert.equal(pick.kind, 'marked');
  assert.deepEqual(pick.entries, MARKED);
});

check('b4 nothing available returns an empty, no-op list', () => {
  const pick = chooseTabCycleSource({ cropOn: false, habitatOn: false, cropCandidates: CROP, habitatCandidates: HABITAT,
    markedCropTrees: [] });
  assert.equal(pick.kind, 'none');
  assert.deepEqual(pick.entries, []);
  assert.deepEqual(chooseTabCycleSource(undefined), { kind: 'none', entries: [] });
});

check('b5 a filter that is ON never falls through while its list is empty (reading or refused)', () => {
  const crop = chooseTabCycleSource({ cropOn: true, habitatOn: true, cropCandidates: [], habitatCandidates: HABITAT,
    markedCropTrees: MARKED });
  assert.equal(crop.kind, 'crop');
  assert.deepEqual(crop.entries, []);
  const habitat = chooseTabCycleSource({ cropOn: false, habitatOn: true, cropCandidates: CROP, habitatCandidates: null,
    markedCropTrees: MARKED });
  assert.equal(habitat.kind, 'habitat');
  assert.deepEqual(habitat.entries, []);
});

// ---- (c) wrap-around and stepping ---------------------------------------------------------------------------------------
check('c1 forward from the last wraps to the first; backward from the first wraps to the last', () => {
  assert.equal(nextCycleIndex(4, 5, 1), 0);
  assert.equal(nextCycleIndex(0, 5, -1), 4);
});

check('c2 ordinary steps move by one in both directions', () => {
  assert.equal(nextCycleIndex(0, 5, 1), 1);
  assert.equal(nextCycleIndex(3, 5, -1), 2);
});

check('c3 not on the list yet: forward starts at the first, backward at the last', () => {
  assert.equal(nextCycleIndex(-1, 5, 1), 0);
  assert.equal(nextCycleIndex(-1, 5, -1), 4);
  assert.equal(nextCycleIndex(9, 5, 1), 0);
});

check('c4 a one-item list stays on that item; an empty list has no index', () => {
  assert.equal(nextCycleIndex(0, 1, 1), 0);
  assert.equal(nextCycleIndex(0, 1, -1), 0);
  assert.equal(nextCycleIndex(-1, 0, 1), -1);
  assert.equal(nextCycleIndex(0, 0, -1), -1);
});

check('c5 stepThrough starts from the selected tree (same rack AND tree), else from the ends; null for an empty list', () => {
  const list = [{ areaId: 'a', treeId: '1' }, { areaId: 'a', treeId: '2' }, { areaId: 'b', treeId: '1' }];
  assert.deepEqual(stepThrough(list, { areaId: 'a', treeId: '2' }, 1), { index: 2, entry: list[2], length: 3 });
  assert.deepEqual(stepThrough(list, { areaId: 'b', treeId: '1' }, 1), { index: 0, entry: list[0], length: 3 });
  // Tree '2' of another rack is not on the list: forward starts at the first, backward at the last.
  assert.equal(stepThrough(list, { areaId: 'b', treeId: '2' }, 1).index, 0);
  assert.equal(stepThrough(list, null, -1).index, 2);
  assert.equal(stepThrough([], null, 1), null);
});

check('c6 landAfterRackLoad keeps the place in the list; falls back to the same tree, or null, when the list changed', () => {
  const before = [{ areaId: 'r1', treeId: 'A' }, { areaId: 'r2', treeId: 'B' }, { areaId: 'r2', treeId: 'C' }];
  const step = { index: 1, entry: before[1], length: 3 };
  const after = [before[0], before[2], before[1]];
  assert.deepEqual(landAfterRackLoad(after, step), { index: 1, entry: before[2], length: 3 });
  const grown = [before[0], { areaId: 'r1', treeId: 'Z' }, before[2], before[1]];
  assert.deepEqual(landAfterRackLoad(grown, step), { index: 3, entry: before[1], length: 4 });
  assert.equal(landAfterRackLoad([{ areaId: 'r9', treeId: 'Q' }], step), null);
  assert.equal(landAfterRackLoad([], step), null);
});

// A woodland of six racks where only the active rack and its neighbours are drawn (as on a multi-rack stand). Tree ID order
// and left-to-right order disagree inside every rack, so a step that landed on the first-by-ID tree of a newly loaded rack
// would skip or repeat trees.
const SIM_RACKS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];
const SIM_TREES = [
  ['r1', 'T-03', 2], ['r1', 'T-01', 9], ['r1', 'T-02', 5],
  ['r3', 'T-12', 1], ['r3', 'T-10', 7],
  ['r4', 'T-20', 8], ['r4', 'T-21', 3],
  ['r6', 'T-33', 4], ['r6', 'T-31', 6], ['r6', 'T-30', 11], ['r6', 'T-32', 0],
].map(([areaId, treeId, zm]) => ({ areaId, treeId, zm }));
function drawnRacks(active) {
  const at = SIM_RACKS.indexOf(active);
  return new Set(SIM_RACKS.filter((_, index) => Math.abs(index - at) <= 1));
}
function simOrder(active) {
  const drawn = drawnRacks(active);
  return orderSpatially(SIM_TREES.map((tree) => ({ areaId: tree.areaId, treeId: tree.treeId,
    zM: screenXKeyM(drawn.has(tree.areaId) ? tree : null) })), SIM_RACKS);
}
// Mirrors main.js stepTabCycle: step, load the rack when it is not drawn, then land in the reordered list.
function simulate(direction, steps, { land = true, active = 'r4' } = {}) {
  let selected = null;
  const visits = [];
  for (let i = 0; i < steps; i += 1) {
    let step = stepThrough(simOrder(active), selected, direction);
    if (!drawnRacks(active).has(step.entry.areaId)) {
      active = step.entry.areaId;
      const landed = land ? landAfterRackLoad(simOrder(active), step) : null;
      if (landed) step = landed;
    }
    active = step.entry.areaId;
    selected = { areaId: step.entry.areaId, treeId: step.entry.treeId };
    visits.push(step.entry.areaId + ':' + step.entry.treeId);
  }
  return visits;
}
const ALL_KEYS = SIM_TREES.map((tree) => tree.areaId + ':' + tree.treeId).sort();
const LEFT_TO_RIGHT = SIM_RACKS.flatMap((rack) => SIM_TREES.filter((tree) => tree.areaId === rack)
  .sort((p, q) => p.zm - q.zm).map((tree) => tree.areaId + ':' + tree.treeId));

check('c7 one full forward pass visits every tree exactly once, left to right per rack, across rack loads, then wraps', () => {
  const visits = simulate(1, SIM_TREES.length + 1);
  const pass = visits.slice(0, SIM_TREES.length);
  assert.deepEqual(pass.slice().sort(), ALL_KEYS);
  assert.equal(new Set(pass).size, SIM_TREES.length);
  assert.deepEqual(pass, LEFT_TO_RIGHT);
  assert.equal(visits[SIM_TREES.length], visits[0]);
});

check('c8 one full backward pass visits every tree exactly once, right to left, across rack loads, then wraps', () => {
  const visits = simulate(-1, SIM_TREES.length + 1, { active: 'r2' });
  const pass = visits.slice(0, SIM_TREES.length);
  assert.equal(new Set(pass).size, SIM_TREES.length);
  assert.deepEqual(pass, LEFT_TO_RIGHT.slice().reverse());
  assert.equal(visits[SIM_TREES.length], visits[0]);
});

check('c9 the fixture really exercises loads: without landing, a pass would repeat or skip a tree', () => {
  const pass = simulate(1, SIM_TREES.length, { land: false });
  assert.notDeepEqual(pass, LEFT_TO_RIGHT);
  assert.ok(new Set(pass).size < SIM_TREES.length || pass.join() !== LEFT_TO_RIGHT.join());
});

// ---- (f) the first-candidate pick when a filter is turned on ------------------------------------------------------------
const PICK_LIST = [{ areaId: 'r1', treeId: 'C-2' }, { areaId: 'r2', treeId: 'C-1' }];

check('f1 nothing selected, no ticks: select the first candidate in spatial order', () => {
  assert.deepEqual(firstCandidatePick({ entries: PICK_LIST, selectedKey: null, hasUnsentTicks: false }),
    { action: 'select', entry: PICK_LIST[0] });
});

check('f2 unsent competitor ticks: defer (no selection change), whatever else is selected', () => {
  assert.deepEqual(firstCandidatePick({ entries: PICK_LIST, selectedKey: { areaId: 'r1', treeId: 'X' }, hasUnsentTicks: true }),
    { action: 'defer', entry: null });
  assert.deepEqual(firstCandidatePick({ entries: PICK_LIST, selectedKey: null, hasUnsentTicks: true }),
    { action: 'defer', entry: null });
});

check('f3 the selected tree is already a candidate: keep it (ticks or not)', () => {
  for (const hasUnsentTicks of [false, true]) {
    assert.equal(firstCandidatePick({ entries: PICK_LIST, selectedKey: { areaId: 'r2', treeId: 'C-1' }, hasUnsentTicks }).action,
      'already');
  }
  // Same tree ID in another rack is not "already".
  assert.equal(firstCandidatePick({ entries: PICK_LIST, selectedKey: { areaId: 'r1', treeId: 'C-1' } }).action, 'select');
});

check('f4 an empty or missing list picks nothing', () => {
  assert.equal(firstCandidatePick({ entries: [], selectedKey: null }).action, 'none');
  assert.equal(firstCandidatePick(undefined).action, 'none');
});

// ---- (g) where focus is -------------------------------------------------------------------------------------------------
const node = (tag, extra) => ({ tag, id: '', role: '', href: false, editable: false, ...extra });
const MAP_PANE = node('div', { id: 'map-pane' });
const WORKSPACE = [node('section'), node('main', { id: 'workspace' })];
const PATHS = {
  body: [],
  svgMap: [node('svg', { id: 'map', role: 'img' }), MAP_PANE, ...WORKSPACE],
  canvas25d: [node('canvas'), node('div', { id: 'view25d-host' }), MAP_PANE, ...WORKSPACE],
  host25d: [node('div', { id: 'view25d-host' }), MAP_PANE, ...WORKSPACE],
  mapHeading: [node('h2', { id: 'map-heading' }), ...WORKSPACE],
  rankButton: [node('button'), node('div', { id: 'rank-layer', role: 'group' }), MAP_PANE, ...WORKSPACE],
  stepperButton: [node('button', { id: 'cand-next' }), node('span', { id: 'cand-stepper', role: 'group' })],
  link: [node('a', { href: true })],
  anchorNoHref: [node('a'), MAP_PANE],
  input: [node('input'), node('form')],
  editable: [node('div', { editable: true })],
  inDialog: [node('button'), node('dialog')],
  roleDialog: [node('div', { role: 'dialog' })],
};

check('g1 page body focus is not the map', () => {
  const focus = classifyFocus(PATHS.body);
  assert.equal(focus.focusOnPageBody, true);
  assert.equal(focus.focusInsideMap, false);
  assert.deepEqual(classifyFocus(undefined), focus);
});

check('g2 the 2D map SVG, the 2.5D host and the 2.5D canvas inside it are the map', () => {
  for (const name of ['svgMap', 'canvas25d', 'host25d']) {
    const focus = classifyFocus(PATHS[name]);
    assert.equal(focus.focusInsideMap, true, name);
    assert.equal(focus.focusOnPageBody, false, name);
    assert.equal(focus.focusIsControl || focus.focusInContainer || focus.focusIsFormControl || focus.focusInsideDialog, false, name);
  }
});

check('g3 the hidden map heading, controls, groups, fields and dialogs are not plain map focus', () => {
  assert.equal(classifyFocus(PATHS.mapHeading).focusInsideMap, false);
  assert.equal(classifyFocus(PATHS.rankButton).focusIsControl, true);
  assert.equal(classifyFocus(PATHS.rankButton).focusInContainer, true);
  assert.equal(classifyFocus(PATHS.stepperButton).focusIsControl, true);
  assert.equal(classifyFocus(PATHS.link).focusIsControl, true);
  assert.equal(classifyFocus(PATHS.anchorNoHref).focusIsControl, false);
  assert.equal(classifyFocus(PATHS.input).focusIsFormControl, true);
  assert.equal(classifyFocus(PATHS.input).focusInContainer, true);
  assert.equal(classifyFocus(PATHS.editable).focusIsFormControl, true);
  assert.equal(classifyFocus(PATHS.inDialog).focusInsideDialog, true);
  assert.equal(classifyFocus(PATHS.roleDialog).focusInsideDialog, true);
});

// ---- (d) the Tab guard, wired from classifyFocus ------------------------------------------------------------------------
// The page facts of a plain Tab with a woodland open and nothing busy; the focus fields come from classifyFocus so the
// classification and the guard are tested together.
const PAGE = Object.freeze({
  key: 'Tab', defaultPrevented: false, ctrlKey: false, metaKey: false, altKey: false,
  dialogOpen: false, encyclopediaOpen: false, startMenuOpen: false, historyOpen: false, inspection: false,
  typingContext: false, mapFocusFromPress: true, mapReady: true, pageBusy: false, cycleLength: 3,
});
const tabWith = (path, change) => ({ ...PAGE, ...classifyFocus(path), ...change });

check('d1 Tab and Shift+Tab with the 2D map or the 2.5D view focused are handled', () => {
  for (const name of ['svgMap', 'canvas25d', 'host25d']) {
    assert.equal(shouldHandleTab(tabWith(PATHS[name])), true, name);
    assert.equal(shouldHandleTab(tabWith(PATHS[name], { shiftKey: true })), true, name);
  }
});

check('d2 page-body focus alone never takes Tab (the map must hold focus itself)', () => {
  assert.equal(shouldHandleTab(tabWith(PATHS.body)), false);
  // Even a descriptor that claims both is refused.
  assert.equal(shouldHandleTab(tabWith(PATHS.body, { focusInsideMap: true })), false);
  assert.equal(shouldHandleTab(tabWith(PATHS.mapHeading)), false);
});

check('d2b the 2.5D canvas reached by Tab (not by a press on the map) keeps normal Tab, so it is not a keyboard trap', () => {
  assert.equal(shouldHandleTab(tabWith(PATHS.canvas25d, { mapFocusFromPress: false })), false);
  assert.equal(shouldHandleTab(tabWith(PATHS.canvas25d, { mapFocusFromPress: false, shiftKey: true })), false);
  assert.equal(shouldHandleTab(tabWith(PATHS.svgMap, { mapFocusFromPress: undefined })), false);
});

check('d3 busy, batch or queue running: Tab is not consumed', () => {
  assert.equal(shouldHandleTab(tabWith(PATHS.svgMap, { pageBusy: true })), false);
  assert.equal(shouldHandleTab(tabWith(PATHS.canvas25d, { pageBusy: true, shiftKey: true })), false);
});

check('d4 nothing to visit: Tab is not consumed', () => {
  assert.equal(shouldHandleTab(tabWith(PATHS.svgMap, { cycleLength: 0 })), false);
  assert.equal(shouldHandleTab(tabWith(PATHS.svgMap, { cycleLength: undefined })), false);
});

const REFUSALS = [
  ['dialog open', PATHS.svgMap, { dialogOpen: true }],
  ['focus inside a <dialog>', PATHS.inDialog, {}],
  ['focus inside a role=dialog', PATHS.roleDialog, {}],
  ['focus in an input inside a form', PATHS.input, {}],
  ['focus in a contenteditable', PATHS.editable, {}],
  ['typing context target', PATHS.svgMap, { typingContext: true }],
  ['focus on a map rank button (group)', PATHS.rankButton, {}],
  ['focus on the Prev / Next stepper', PATHS.stepperButton, {}],
  ['focus on a link', PATHS.link, {}],
  ['encyclopedia open', PATHS.svgMap, { encyclopediaOpen: true }],
  ['start menu open', PATHS.svgMap, { startMenuOpen: true }],
  ['history drawer open', PATHS.svgMap, { historyOpen: true }],
  ['survey inspection', PATHS.svgMap, { inspection: true }],
  ['defaultPrevented', PATHS.svgMap, { defaultPrevented: true }],
  ['ctrl held', PATHS.svgMap, { ctrlKey: true }],
  ['meta held', PATHS.svgMap, { metaKey: true }],
  ['alt held', PATHS.svgMap, { altKey: true }],
  ['no woodland open', PATHS.svgMap, { mapReady: false }],
  ['a different key', PATHS.svgMap, { key: 'Enter' }],
];
for (const [name, path, change] of REFUSALS) {
  check('d5 not intercepted: ' + name, () => {
    assert.equal(shouldHandleTab(tabWith(path, change)), false);
    assert.equal(shouldHandleTab(tabWith(path, { ...change, shiftKey: true })), false);
  });
}

check('d6 a missing or empty descriptor is never handled', () => {
  assert.equal(shouldHandleTab(undefined), false);
  assert.equal(shouldHandleTab({ key: 'Tab' }), false);
});

console.log('');
console.log('candidate-cycling: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
