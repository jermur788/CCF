// Multi-2D Tab / Shift+Tab candidate and Crop Tree cycling: the pure helpers in src/Ui/multi/candidate-cycling.js.
// Runs under plain Linux node with no packages: node tests/candidate-cycling/candidate-cycling.test.mjs
// It imports the real browser module (it has no DOM access), so these cases check exactly what main.js calls.
import assert from 'node:assert/strict';

const moduleUrl = new URL('../../src/Ui/multi/candidate-cycling.js', import.meta.url).href;
const { chooseTabCycleSource, nextCycleIndex, orderSpatially, shouldHandleTab } = await import(moduleUrl);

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

// ---- (a) deterministic rack-by-rack spatial order -----------------------------------------------------------------------
const RACKS = ['area-1', 'area-2', 'area-3'];

check('a1 two racks interleaved in input come out rack by rack, ascending along each rack', () => {
  const input = [
    { areaId: 'area-2', treeId: 'T-0001', alongM: 9 },
    { areaId: 'area-1', treeId: 'T-0005', alongM: 12 },
    { areaId: 'area-2', treeId: 'T-0003', alongM: 2 },
    { areaId: 'area-1', treeId: 'T-0002', alongM: 3.5 },
    { areaId: 'area-1', treeId: 'T-0009', alongM: 0 },
  ];
  assert.deepEqual(ids(orderSpatially(input, RACKS)),
    ['area-1:T-0009', 'area-1:T-0002', 'area-1:T-0005', 'area-2:T-0003', 'area-2:T-0001']);
});

check('a2 rack order comes from rackOrder, not from area ID text or input order', () => {
  const input = [
    { areaId: 'b', treeId: 'T-1', alongM: 0 },
    { areaId: 'a', treeId: 'T-2', alongM: 0 },
  ];
  assert.deepEqual(ids(orderSpatially(input, ['b', 'a'])), ['b:T-1', 'a:T-2']);
});

check('a3 equal positions are broken by treeId, whatever the input order', () => {
  const forward = [
    { areaId: 'area-1', treeId: 'T-0030', alongM: 4 },
    { areaId: 'area-1', treeId: 'T-0010', alongM: 4 },
    { areaId: 'area-1', treeId: 'T-0020', alongM: 4 },
  ];
  const expected = ['area-1:T-0010', 'area-1:T-0020', 'area-1:T-0030'];
  assert.deepEqual(ids(orderSpatially(forward, RACKS)), expected);
  assert.deepEqual(ids(orderSpatially(forward.slice().reverse(), RACKS)), expected);
});

check('a4 an unpositioned tree lands last (after the positioned ones) exactly once', () => {
  const input = [
    { areaId: 'area-1', treeId: 'T-0001', alongM: null },
    { areaId: 'area-1', treeId: 'T-0008', alongM: 6 },
    { areaId: 'area-1', treeId: 'T-0004', alongM: 1 },
  ];
  const out = orderSpatially(input, RACKS);
  assert.deepEqual(ids(out), ['area-1:T-0004', 'area-1:T-0008', 'area-1:T-0001']);
  assert.equal(out.filter((entry) => entry.treeId === 'T-0001').length, 1);
});

check('a5 unpositioned trees stay inside their own rack and keep stable id order; non-finite counts as unpositioned', () => {
  const input = [
    { areaId: 'area-2', treeId: 'T-0007', alongM: 3 },
    { areaId: 'area-1', treeId: 'T-0003' },
    { areaId: 'area-1', treeId: 'T-0002', alongM: Number.NaN },
    { areaId: 'area-1', treeId: 'T-0009', alongM: 20 },
  ];
  assert.deepEqual(ids(orderSpatially(input, RACKS)), ['area-1:T-0009', 'area-1:T-0002', 'area-1:T-0003', 'area-2:T-0007']);
});

check('a6 an area missing from rackOrder goes after every known rack; duplicates appear once; input is not mutated', () => {
  const input = [
    { areaId: 'zz', treeId: 'T-1', alongM: 0 },
    { areaId: 'area-3', treeId: 'T-5', alongM: 1 },
    { areaId: 'area-3', treeId: 'T-5', alongM: 1 },
  ];
  const before = JSON.stringify(input);
  assert.deepEqual(ids(orderSpatially(input, RACKS)), ['area-3:T-5', 'zz:T-1']);
  assert.equal(JSON.stringify(input), before);
});

check('a7 the order is a pure function: same inputs give the same output every time; extra fields are carried', () => {
  const input = [
    { areaId: 'area-2', treeId: 'T-2', alongM: 1, kind: 'crop' },
    { areaId: 'area-1', treeId: 'T-1', alongM: 5, kind: 'crop' },
  ];
  const first = orderSpatially(input, RACKS);
  const second = orderSpatially(input, RACKS);
  assert.deepEqual(first, second);
  assert.equal(first[0].kind, 'crop');
  assert.deepEqual(orderSpatially([], RACKS), []);
  assert.deepEqual(orderSpatially(undefined, undefined), []);
});

// ---- (b) priority of the Tab list ----------------------------------------------------------------------------------------
const CROP = [{ areaId: 'area-1', treeId: 'C-1' }];
const HABITAT = [{ areaId: 'area-1', treeId: 'H-1' }];
const MARKED = [{ areaId: 'area-2', treeId: 'M-1', areaLabel: 'Rack 2' }];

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

// ---- (c) wrap-around -----------------------------------------------------------------------------------------------------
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

// ---- (d) the focus / dialog guard ---------------------------------------------------------------------------------------
// A plain Tab on the map workspace with a woodland open: the one case that is handled.
const MAP_TAB = Object.freeze({
  key: 'Tab', defaultPrevented: false, ctrlKey: false, metaKey: false, altKey: false,
  dialogOpen: false, encyclopediaOpen: false, startMenuOpen: false, historyOpen: false, inspection: false,
  typingContext: false, focusInsideDialog: false, focusInContainer: false, focusIsFormControl: false, focusIsControl: false,
  focusOnMap: true, mapReady: true,
});

check('d1 a plain map-workspace Tab and Shift+Tab are handled', () => {
  assert.equal(shouldHandleTab(MAP_TAB), true);
  assert.equal(shouldHandleTab({ ...MAP_TAB, shiftKey: true }), true);
});

const REFUSALS = [
  ['dialog open', { dialogOpen: true }],
  ['focus inside a dialog', { focusInsideDialog: true }],
  ['focus in an input (form control)', { focusIsFormControl: true }],
  ['focus in a textarea / select / contenteditable (typing context)', { typingContext: true }],
  ['focus inside a form or button group', { focusInContainer: true }],
  ['focus on a button or link', { focusIsControl: true }],
  ['encyclopedia open', { encyclopediaOpen: true }],
  ['start menu open', { startMenuOpen: true }],
  ['history drawer open', { historyOpen: true }],
  ['survey inspection', { inspection: true }],
  ['defaultPrevented', { defaultPrevented: true }],
  ['ctrl held', { ctrlKey: true }],
  ['meta held', { metaKey: true }],
  ['alt held', { altKey: true }],
  ['focus not on the map workspace', { focusOnMap: false }],
  ['no woodland open', { mapReady: false }],
  ['a different key', { key: 'Enter' }],
];
for (const [name, change] of REFUSALS) {
  check('d2 not intercepted: ' + name, () => {
    assert.equal(shouldHandleTab({ ...MAP_TAB, ...change }), false);
    assert.equal(shouldHandleTab({ ...MAP_TAB, ...change, shiftKey: true }), false);
  });
}

check('d3 a missing or empty descriptor is never handled', () => {
  assert.equal(shouldHandleTab(undefined), false);
  assert.equal(shouldHandleTab({ key: 'Tab' }), false);
});

console.log('');
console.log('candidate-cycling: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
