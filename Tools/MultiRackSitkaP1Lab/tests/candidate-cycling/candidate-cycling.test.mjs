// Multi-2D Tab / Shift+Tab candidate and Crop Tree cycling: the pure helpers and their main.js adapter.
// Runs under plain Linux node with no packages: node tests/candidate-cycling/candidate-cycling.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const moduleUrl = new URL('../../src/Ui/multi/candidate-cycling.js', import.meta.url).href;
const {
  candidateCacheFrom, chooseTabCycleSource, classifyFocus, firstCandidatePick, landAfterRackLoad, nextCycleIndex, orderSpatially,
  rackTabCycle, screenXKeyM, settleWithin, shouldHandleTab, stepThrough, storedDraftHasTicks, tabStepHeading, tabStepOutcome,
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
const asyncChecks = [];
function checkAsync(name, body) { asyncChecks.push([name, body]); }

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

// ---- (e) stable world-coordinate ordering within a rack ----
check('e1 screenXKeyM is the world zM and ignores xm; null without geometry', () => {
  assert.equal(screenXKeyM({ treeId: 'T', xm: 101, zm: 239 }), 239);
  assert.equal(screenXKeyM({ treeId: 'T', xm: 101 }), null);
  assert.equal(screenXKeyM({ treeId: 'T', xm: 101, zm: Number.NaN }), null);
  assert.equal(screenXKeyM(null), null);
  assert.equal(screenXKeyM(undefined), null);
});

check('e2 ordering via screenXKeyM follows ascending world zM across the rack', () => {
  const trees = {
    A: { treeId: 'A', xm: 135, zm: 205 },
    B: { treeId: 'B', xm: 105, zm: 230 },
    C: { treeId: 'C', xm: 120, zm: 215 },
  };
  const entries = Object.values(trees).map((tree) => ({ areaId: 'area-1', treeId: tree.treeId, zM: screenXKeyM(tree) }));
  const order = orderSpatially(entries, RACKS).map((entry) => entry.treeId);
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

check('b2 Habitat ON is used when Crop is OFF', () => {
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

check('b5 the visible list wins even after C, then Habitat, then the marked trees', () => {
  const options = { cropOn: true, habitatOn: true, selectedId: 'M-1', markedCropTrees: MARKED,
    cropCandidates: CROP, habitatCandidates: HABITAT };
  assert.deepEqual(chooseTabCycleSource(options), { kind: 'crop', entries: CROP });
  options.cropCandidates = [];
  assert.deepEqual(chooseTabCycleSource(options), { kind: 'habitat', entries: HABITAT });
  options.habitatCandidates = [];
  assert.deepEqual(chooseTabCycleSource(options), { kind: 'marked', entries: MARKED });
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
  assert.deepEqual(stepThrough(list, { areaId: 'a', treeId: '2' }, 1), { index: 2, entry: list[2], length: 3, fromIndex: 1 });
  assert.deepEqual(stepThrough(list, { areaId: 'b', treeId: '1' }, 1), { index: 0, entry: list[0], length: 3, fromIndex: 2 });
  // Tree '2' of another rack is not on the list: forward starts at the first, backward at the last.
  assert.equal(stepThrough(list, { areaId: 'b', treeId: '2' }, 1).index, 0);
  assert.equal(stepThrough(list, null, -1).index, 2);
  assert.equal(stepThrough([], null, 1), null);
});

// ---- (h) landing after a rack load: never outside the destination rack, never a stale entry --------------------------------
const e = (areaId, treeId) => ({ areaId, treeId });
// Every landed result must be an entry of the destination rack and the very entry at that index of the fresh list.
function assertLandedSafely(result, reordered, destination) {
  assert.equal(result.status, 'landed');
  assert.equal(result.entry.areaId, destination);
  assert.equal(reordered[result.index], result.entry);
  assert.ok(reordered.includes(result.entry));
  assert.equal(result.length, reordered.length);
}
const land = (reordered, before, step, direction) => landAfterRackLoad({ reordered, before, step, direction });

check('c6 same length and same place still in the destination rack: lands there (the leftmost after reordering)', () => {
  const before = [e('r1', 'A'), e('r2', 'B'), e('r2', 'C')];
  const step = stepThrough(before, { areaId: 'r1', treeId: 'A' }, 1);
  const after = [before[0], before[2], before[1]];
  const result = land(after, before, step, 1);
  assertLandedSafely(result, after, 'r2');
  assert.equal(result.index, 1);
  assert.equal(result.entry, before[2]);
});

check('h1 destination rack grew: the same tree when still listed, else the same place when it is still in the rack', () => {
  const before = [e('r1', 'A'), e('r2', 'B'), e('r2', 'C'), e('r3', 'D')];
  const step = stepThrough(before, e('r1', 'A'), 1);
  const grown = [before[0], e('r2', 'Z'), before[1], before[2], before[3]];
  const same = land(grown, before, step, 1);
  assertLandedSafely(same, grown, 'r2');
  assert.equal(same.entry, before[1]);
  const grownWithout = [before[0], e('r2', 'Y'), e('r2', 'Z'), before[2], before[3]];
  const position = land(grownWithout, before, step, 1);
  assertLandedSafely(position, grownWithout, 'r2');
  assert.equal(position.index, 1);
});

check('h2 destination rack shrank and the pre-load ID is gone: same place if still in the rack, else first / last of it', () => {
  const before = [e('r1', 'A'), e('r2', 'B'), e('r2', 'C'), e('r2', 'D'), e('r3', 'E')];
  // Forward into r2 at index 1; B vanished, index 1 is still r2.
  const forward = stepThrough(before, e('r1', 'A'), 1);
  const shrank = [before[0], before[3], before[2], before[4]];
  const kept = land(shrank, before, forward, 1);
  assertLandedSafely(kept, shrank, 'r2');
  assert.equal(kept.index, 1);
  // Backward into r2 at index 3 (D); D vanished and index 3 now belongs to r3: the last r2 entry.
  const backward = stepThrough(before, e('r3', 'E'), -1);
  assert.equal(backward.index, 3);
  const shrankBack = [before[0], before[1], before[2], before[4]];
  const last = land(shrankBack, before, backward, -1);
  assertLandedSafely(last, shrankBack, 'r2');
  assert.equal(last.entry, before[2]);
});

check('h3 the old list position now belongs to another rack: forward takes the rack\'s first entry, never the other rack', () => {
  const before = [e('r1', 'A'), e('r1', 'B'), e('r2', 'C'), e('r2', 'D'), e('r3', 'E')];
  const step = stepThrough(before, e('r1', 'B'), 1);
  assert.equal(step.index, 2);
  // r1 lost a tree and C vanished: index 2 is now r3.
  const after = [before[0], e('r2', 'X'), before[4]];
  const result = land(after, before, step, 1);
  assertLandedSafely(result, after, 'r2');
  assert.equal(result.index, 1);
  assert.notEqual(result.entry, before[2]);
});

check('h4 destination rack empty after the load: cancelled (distinguishable from landed), no entry returned', () => {
  const before = [e('r1', 'A'), e('r2', 'B'), e('r3', 'C')];
  const step = stepThrough(before, e('r1', 'A'), 1);
  const result = land([before[0], before[2]], before, step, 1);
  assert.deepEqual(result, { status: 'cancelled', reason: 'rack-empty' });
  assert.equal(result.entry, undefined);
  assert.deepEqual(land([], before, step, 1), { status: 'cancelled', reason: 'no-list' });
  assert.deepEqual(land(before, before, null, 1), { status: 'cancelled', reason: 'no-list' });
});

check('h5 rack order changed so the crossing no longer exists: cancelled, never a guess', () => {
  const before = [e('r1', 'A'), e('r2', 'B'), e('r3', 'C')];
  const forward = stepThrough(before, e('r1', 'A'), 1);
  // r3 now sits between r1 and r2: going forward from r1 no longer enters r2.
  assert.deepEqual(land([before[0], before[2], before[1]], before, forward, 1), { status: 'cancelled', reason: 'rack-order' });
  // The rack the step came from is gone altogether.
  assert.deepEqual(land([before[1], before[2]], before, forward, 1), { status: 'cancelled', reason: 'rack-order' });
  const backward = stepThrough(before, e('r3', 'C'), -1);
  assert.deepEqual(land([before[1], before[0], before[2]], before, backward, -1), { status: 'cancelled', reason: 'rack-order' });
  // Entered from outside the list (nothing selected): forward must still land on the first rack.
  const fresh = stepThrough(before, null, 1);
  assert.deepEqual(land([before[2], before[0], before[1]], before, fresh, 1), { status: 'cancelled', reason: 'rack-order' });
  // Wrap-around crossings still count: last rack -> first rack forward.
  const wrap = stepThrough(before, e('r3', 'C'), 1);
  const wrapped = [e('r1', 'Z'), before[1], before[2]];
  assertLandedSafely(land(wrapped, before, wrap, 1), wrapped, 'r1');
});

check('h6 property: over many random list changes, every landing is inside the destination rack and in the fresh list', () => {
  let seed = 7;
  // mulberry32: a small deterministic generator, so the run is the same every time.
  const rand = (n) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  const racks = ['r1', 'r2', 'r3', 'r4'];
  let landedCount = 0;
  let cancelledCount = 0;
  for (let round = 0; round < 2000; round += 1) {
    const make = (prefix) => racks.flatMap((rack) => Array.from({ length: rand(4) }, (_, i) => e(rack, prefix + rack + '-' + i)));
    const before = make('T');
    if (before.length === 0) continue;
    const selected = rand(3) === 0 ? null : before[rand(before.length)];
    const direction = rand(2) === 0 ? 1 : -1;
    const step = stepThrough(before, selected, direction);
    // The fresh list keeps some old entries (possibly reordered within racks), drops some and adds new ones.
    const kept = before.filter(() => rand(3) !== 0).concat(make('N').filter(() => rand(2) === 0));
    const rackOrder = rand(4) === 0 ? racks.slice().reverse() : racks;
    const reordered = orderSpatially(kept.map((x) => ({ ...x, zM: rand(50) })), rackOrder).map((x) => {
      const original = before.find((b) => b.areaId === x.areaId && b.treeId === x.treeId);
      return original || x;
    });
    const result = land(reordered, before, step, direction);
    if (result.status === 'landed') {
      landedCount += 1;
      assertLandedSafely(result, reordered, step.entry.areaId);
    } else {
      cancelledCount += 1;
      assert.equal(result.entry, undefined);
      assert.ok(['no-list', 'rack-empty', 'rack-order'].includes(result.reason));
    }
  }
  assert.ok(landedCount > 100 && cancelledCount > 100, landedCount + ' / ' + cancelledCount);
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
function simulate(direction, steps, { land: withLanding = true, active = 'r4' } = {}) {
  let selected = null;
  const visits = [];
  for (let i = 0; i < steps; i += 1) {
    const before = simOrder(active);
    let step = stepThrough(before, selected, direction);
    if (!drawnRacks(active).has(step.entry.areaId)) {
      active = step.entry.areaId;
      if (withLanding) {
        const landed = landAfterRackLoad({ reordered: simOrder(active), before, step, direction });
        assert.equal(landed.status, 'landed');
        step = landed;
      }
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

// ---- (j) the single post-load decision (tabStepOutcome) and the main.js adapter that must use it ---------------------------
const outcome = (before, after, selected, direction, kinds = ['crop', 'crop']) =>
  tabStepOutcome({ kindBefore: kinds[0], kindAfter: kinds[1], before, after, selected, direction });

check('j1 the old tree is still selectable in the loaded rack but left the fresh list: cancel, no entry, never the old tree', () => {
  // The reviewer's case: the step headed for r2:B; after the load r2 is drawn and B is still a real tree there, but B is no
  // longer a candidate and r2 has no candidates left. The old pre-load choice (B) must not come back.
  const before = [e('r1', 'A'), e('r2', 'B'), e('r3', 'C')];
  const heading = tabStepHeading(before, e('r1', 'A'), 1);
  assert.deepEqual(heading, { areaId: 'r2', treeId: 'B' });
  const result = outcome(before, [before[0], before[2]], e('r1', 'A'), 1);
  assert.deepEqual(result, { action: 'cancel', reason: 'rack-empty' });
  assert.equal(result.entry, undefined);
  // The rack order changed, so the crossing into r2 is gone: cancel too, even though B is still listed.
  assert.deepEqual(outcome(before, [before[0], before[2], before[1]], e('r1', 'A'), 1), { action: 'cancel', reason: 'rack-order' });
});

check('j2 the list kind changed during the load (a filter turned on or off): cancel, whatever the lists hold', () => {
  const before = [e('r1', 'A'), e('r2', 'B')];
  for (const kinds of [['crop', 'habitat'], ['marked', 'crop'], ['habitat', 'none']]) {
    assert.deepEqual(outcome(before, before, e('r1', 'A'), 1, kinds), { action: 'cancel', reason: 'list-changed' });
  }
  assert.deepEqual(outcome(before, [], e('r1', 'A'), 1), { action: 'cancel', reason: 'no-list' });
  assert.deepEqual(tabStepOutcome(undefined), { action: 'cancel', reason: 'no-list' });
  assert.equal(tabStepHeading([], null, 1), null);
});

check('j3 no load (after is before): selects exactly the tree stepThrough picks, both directions, with its n / m', () => {
  const list = [e('r1', 'A'), e('r1', 'B'), e('r2', 'C')];
  for (const selected of [null, list[0], list[1], list[2], e('r9', 'Z')]) {
    for (const direction of [1, -1]) {
      const step = stepThrough(list, selected, direction);
      assert.deepEqual(outcome(list, list, selected, direction),
        { action: 'select', entry: step.entry, index: step.index, length: step.length });
      assert.deepEqual(tabStepHeading(list, selected, direction), { areaId: step.entry.areaId, treeId: step.entry.treeId });
    }
  }
});

check('j4 property: every select is an entry of the fresh list in the heading rack; every cancel carries no entry', () => {
  let seed = 11;
  const rand = (n) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  const racks = ['r1', 'r2', 'r3', 'r4'];
  let selects = 0;
  let cancels = 0;
  for (let round = 0; round < 2000; round += 1) {
    const make = (prefix) => racks.flatMap((rack) => Array.from({ length: rand(4) }, (_, i) => e(rack, prefix + rack + '-' + i)));
    const before = make('T');
    if (before.length === 0) continue;
    const selected = rand(3) === 0 ? null : before[rand(before.length)];
    const direction = rand(2) === 0 ? 1 : -1;
    const heading = tabStepHeading(before, selected, direction);
    const kept = before.filter(() => rand(3) !== 0).concat(make('N').filter(() => rand(2) === 0));
    const after = orderSpatially(kept.map((x) => ({ ...x, zM: rand(50) })), rand(4) === 0 ? racks.slice().reverse() : racks);
    const result = outcome(before, after, selected, direction);
    if (result.action === 'select') {
      selects += 1;
      assert.equal(result.entry.areaId, heading.areaId);
      assert.equal(after[result.index], result.entry);
      assert.equal(result.length, after.length);
    } else {
      cancels += 1;
      assert.equal(result.action, 'cancel');
      assert.equal(result.entry, undefined);
    }
  }
  assert.ok(selects > 100 && cancels > 100, selects + ' / ' + cancels);
});

check('j5 the c7 woodland walk driven through tabStepOutcome visits every tree once, left to right, both directions', () => {
  const walk = (direction, steps, active) => {
    let selected = null;
    const visits = [];
    for (let i = 0; i < steps; i += 1) {
      const before = simOrder(active);
      const heading = tabStepHeading(before, selected, direction);
      if (!drawnRacks(active).has(heading.areaId)) active = heading.areaId;
      const result = outcome(before, simOrder(active), selected, direction);
      assert.equal(result.action, 'select');
      active = result.entry.areaId;
      selected = { areaId: result.entry.areaId, treeId: result.entry.treeId };
      visits.push(active + ':' + result.entry.treeId);
    }
    return visits;
  };
  assert.deepEqual(walk(1, SIM_TREES.length, 'r4'), LEFT_TO_RIGHT);
  assert.deepEqual(walk(-1, SIM_TREES.length, 'r2'), LEFT_TO_RIGHT.slice().reverse());
});

const mainUrl = new URL('../../src/Ui/multi/main.js', import.meta.url);

checkAsync('j6 Q and E select the previous and next rack', async () => {
  const { shortcutAction } = await import(new URL('./store.js', mainUrl));
  assert.deepEqual(shortcutAction({ key: 'q' }), { action: 'rack', delta: -1 });
  assert.deepEqual(shortcutAction({ key: 'e' }), { action: 'rack', delta: 1 });
});

const moduleFrom = (source) => 'data:text/javascript,' + encodeURIComponent(source);

checkAsync('j7 Tab and Shift+Tab wrap inside the active rack until Q or E changes it', () => exerciseAdapter(false));
checkAsync('j8 immediate Tab and Shift+Tab survive a Crop save, candidate refresh and failed save', () => exerciseAdapter(true));

async function exerciseAdapter(testSave) {
  const mainUrl = new URL('../../src/Ui/multi/main.js?save=' + testSave, import.meta.url);
  const { rootKey, state, shortcutAction } = await import(new URL('./store.js', mainUrl));
  const { MAP_RENDERER_METHODS } = await import(new URL('./map/contract.js', mainUrl));
  const a = e('r1', 'A');
  const b = e('r2', 'B');
  const c = e('r3', 'C');
  const d = e('r2', 'D');
  const areas = [
    { areaId: 'r1', trees: [{ treeId: 'A', isLiving: true, zm: 1 }] },
    { areaId: 'r2', trees: [{ treeId: 'B', isLiving: true, zm: 1 }, { treeId: 'D', isLiving: true, zm: 2 }] },
    { areaId: 'r3', trees: [{ treeId: 'C', isLiving: true, zm: 1 }] },
  ];
  const loads = [];
  const selections = [];
  const camera = [];
  const announcements = [];
  // Keep the real selection and shortcut handlers, replacing only UI and API boundaries.
  const bridgeUrl = moduleFrom('export const bindings = {};') + '#' + testSave;
  const { bindings } = await import(bridgeUrl);
  Object.assign(bindings, {
    announce(message) { announcements.push(message); },
    async refreshMultiStandFrame(areaId) {
      loads.push(areaId);
      await Promise.resolve();
      state.view = { ...state.view, areas };
      state.areaId = areaId;
      return { kind: 'ok' };
    },
    refreshCompetition() {},
    onCrop() { return bindings.saveCrop(); },
    createView25dRenderer: () => ({
      ...Object.fromEntries(MAP_RENDERER_METHODS.map((method) => [method, () => {}])),
      setSelection({ areaId, id }) { selections.push(e(areaId, id)); },
      setCamera(command) { camera.push(command); },
    }),
  });
  const stubs = new Map([
    ['./api.js', ['announce', 'refreshMultiStandFrame']],
    ['./commands.js', ['onCrop']],
    ['./map/view25d/adapter.js', ['createView25dRenderer']],
    ['./panels/fell-draft.js', ['refreshCompetition']],
  ].map(([specifier, names]) => [specifier, moduleFrom(
    `export * from ${JSON.stringify(new URL(specifier, mainUrl).href)};
     import { bindings } from ${JSON.stringify(bridgeUrl)};
     export const { ${names.join(', ')} } = bindings;`,
  )]));
  const loader = registerHooks({
    resolve(specifier, context, nextResolve) {
      const stub = context.parentURL === mainUrl.href && stubs.get(specifier);
      return stub ? { url: stub, shortCircuit: true } : nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url !== mainUrl.href) return nextLoad(url, context);
      const source = String(nextLoad(url, { ...context, format: 'module' }).source);
      // Expose the private entry points and stop before the page bootstrap. Their bodies are untouched.
      const bootstrap = /^[ \t]*\/\/\s*S0c\s+P4\s+hook\s+assignments\b/m.exec(source);
      assert.ok(bootstrap, 'main.js bootstrap marker missing');
      return { format: 'module', source: source.slice(0, bootstrap.index) + '\nexport { stepTabCycle, tabCycleList, onCropRequest, onCandidateTab, SHORTCUT_HANDLERS };' };
    },
  });

  let adapter;
  try {
    adapter = await import(mainUrl.href);
  } finally {
    loader.deregister();
  }

  // Enough DOM for the actual chooseTree and candidate controls to run if a selection is made.
  const element = { getAttribute: () => null, setAttribute() {} };
  const savedDocument = globalThis.document;
  const savedState = { ...state };
  globalThis.document = {
    body: element,
    getElementById() { return element; },
    documentElement: { classList: { add() {}, remove() {} } },
    querySelectorAll: () => [],
  };
  try {
    Object.assign(state, {
      areaId: 'r2', selected: { r2: 'D' }, view: { source: {}, areas },
      standOverview: { areas }, candidateFilter: { crop: true, habitat: false },
      scenes: { r2: [{ treeId: 'B' }, { treeId: 'D' }] },
    });
    state.candidates = { key: rootKey(), crop: [a, b, c, d], habitat: [a, b, c, d] };
    if (testSave) {
      // Exercise the real Crop and Tab adapters with independently delayed command and candidate replies.
      const rack = areas[1];
      rack.trees.push({ treeId: 'E', isLiving: true, zm: 3 }, { treeId: 'F', isLiving: true, zm: 4 });
      rack.cropTreeIds = [];
      state.selected.r2 = 'D';
      state.candidateFilter = { crop: true, habitat: false };
      const candidates = { key: rootKey(), crop: [a, b, c, d, e('r2', 'E'), e('r2', 'F')], habitat: [] };
      state.candidates = candidates;
      const save = Promise.withResolvers();
      const refresh = Promise.withResolvers();
      bindings.saveCrop = async () => {
        state.busy = true;
        await save.promise;
        rack.cropTreeIds = ['D'];
        state.candidates = { pending: rootKey(), read: refresh.promise };
        state.busy = false;
      };
      const press = (shiftKey = false) => adapter.onCandidateTab({ shiftKey, preventDefault() {} });
      const before = selections.length;
      const marking = adapter.onCropRequest();
      assert.equal(state.busy, true);
      press();
      press();
      press(true);
      save.resolve();
      await marking;
      press(true);
      assert.equal(selections.length, before);
      state.candidates = candidates;
      refresh.resolve();
      await new Promise(resolve => setImmediate(resolve));
      assert.deepEqual(selections.slice(before).map(entry => entry.treeId), ['E', 'F', 'E', 'B']);

      // The command layer resolves a refusal without changing the list. A thrown error must also release the wait.
      bindings.saveCrop = () => Promise.resolve();
      const refused = adapter.onCropRequest();
      press(true);
      await refused;
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(state.selected.r2, 'F');
      bindings.saveCrop = () => Promise.reject(new Error('save failed'));
      const failed = adapter.onCropRequest();
      press();
      await assert.rejects(failed, /save failed/);
      press();
      assert.equal(state.selected.r2, 'B');
      return;
    }
    for (const kind of ['crop', 'habitat']) {
      state.candidateFilter = { crop: kind === 'crop', habitat: kind === 'habitat' };
      const cycle = adapter.tabCycleList();
      assert.equal(cycle.kind, kind);
      assert.deepEqual(cycle.entries.map(({ treeId }) => treeId), ['B', 'D']);
      await adapter.stepTabCycle(cycle, 1);
      assert.equal(state.selected.r2, 'B');
      await adapter.stepTabCycle(cycle, -1);
      assert.equal(state.selected.r2, 'D');
      assert.equal(state.areaId, 'r2');
    }
    assert.deepEqual(selections, [b, d, b, d]);
    assert.deepEqual(camera.map(({ kind, areaId }) => [kind, areaId]), Array(4).fill(['focus', 'r2']));
    // The map adapter uses the visible Habitat list even when the legacy helper would return noOp.
    for (const kind of ['crop', 'habitat']) {
      state.candidateFilter = { crop: kind === 'crop', habitat: kind === 'habitat' };
      state.candidates[kind] = [a, b, c];
      state.selected.r2 = 'D';
      for (const direction of [1, -1, 1]) {
        const cycle = adapter.tabCycleList();
        assert.equal(cycle.noOp, false);
        assert.deepEqual(cycle.entries.map(t => t.treeId), ['B']);
        await adapter.stepTabCycle(cycle, direction);
        assert.equal(state.selected.r2, 'B');
      }
    }
    assert.deepEqual(selections.slice(4), Array(6).fill(b));
    assert.deepEqual(camera.slice(4).map(({ kind, areaId }) => [kind, areaId]), Array(6).fill(['focus', 'r2']));
    assert.deepEqual(loads, []);
    for (const [key, expected] of [['q', 'r1'], ['e', 'r2']]) {
      state.selected = {};
      const shortcut = shortcutAction({ key });
      adapter.SHORTCUT_HANDLERS[shortcut.action](shortcut, { preventDefault() {} });
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(state.areaId, expected);
    }
    assert.deepEqual(loads, ['r1', 'r2']);
  } finally {
    Object.assign(state, savedState);
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  }
}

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

check('f5 a STORED draft for an unloaded destination rack defers the pick before any selection change', () => {
  // Mirrors main.js hasUnsentTicksFor for a rack that is not drawn: draftOf reports nothing there, so the stored draft
  // (state.drafts[areaId] = { ref, ids }) and the stored reference (state.selected[areaId]) are read directly, before
  // loadRackOf publishes a frame and before anything is selected.
  const drafts = { r2: { ref: 'R-7', ids: ['T-1', 'T-2'] } };
  const selected = { r1: 'S-1', r2: 'R-7' };
  const target = PICK_LIST[1];
  const hasUnsentTicks = storedDraftHasTicks(drafts[target.areaId], selected[target.areaId]);
  assert.equal(hasUnsentTicks, true);
  const pick = firstCandidatePick({ entries: [target], selectedKey: { areaId: 'r1', treeId: 'S-1' }, hasUnsentTicks });
  assert.deepEqual(pick, { action: 'defer', entry: null });
  // The selection inputs were only read, never changed.
  assert.deepEqual(selected, { r1: 'S-1', r2: 'R-7' });
  assert.deepEqual(drafts.r2.ids, ['T-1', 'T-2']);
});

check('f6 stored drafts that do not block: no ticks, no draft, no reference, or ticks for an older reference', () => {
  assert.equal(storedDraftHasTicks({ ref: 'R-7', ids: [] }, 'R-7'), false);
  assert.equal(storedDraftHasTicks(undefined, 'R-7'), false);
  assert.equal(storedDraftHasTicks({ ref: 'R-7', ids: ['T-1'] }, undefined), false);
  assert.equal(storedDraftHasTicks({ ref: 'R-6', ids: ['T-1'] }, 'R-7'), false);
  assert.equal(storedDraftHasTicks({ ref: 'R-7', ids: 'T-1' }, 'R-7'), false);
});

// ---- (i) a stalled candidate read settles as a refusal ------------------------------------------------------------------
// A fake clock: set() records the callback, tick() fires every pending callback, clear() removes one.
function fakeTimers() {
  const pending = new Map();
  let next = 1;
  return {
    set(callback, ms) { const handle = next; next += 1; pending.set(handle, { callback, ms }); return handle; },
    clear(handle) { pending.delete(handle); },
    tick() { for (const [handle, timer] of [...pending]) { pending.delete(handle); timer.callback(); } },
    pending,
  };
}

check('i0 candidateCacheFrom: lists reduced to IDs; malformed, refused, transport and timeout replies are refusals', () => {
  const ok = candidateCacheFrom('k', { kind: 'ok', payload: { crop: [{ areaId: 'r1', treeId: 'C', extra: 1 }], habitat: [] } });
  assert.deepEqual(ok, { key: 'k', crop: [{ areaId: 'r1', treeId: 'C' }], habitat: [] });
  assert.equal(candidateCacheFrom('k', { kind: 'ok', payload: { crop: [{ areaId: 1 }], habitat: [] } }).refusal.code, 'Transport');
  assert.deepEqual(candidateCacheFrom('k', { kind: 'refused', refusal: { code: 'Stale', message: 'm' } }).refusal, { code: 'Stale', message: 'm' });
  assert.equal(candidateCacheFrom('k', { kind: 'timeout', detail: 'No reply within 15 seconds.' }).refusal.message, 'No reply within 15 seconds.');
  assert.equal(candidateCacheFrom('k', undefined).refusal.code, 'Transport');
});

checkAsync('i1 a read that never resolves settles as a refusal at the bound; a late reply does not overwrite it', async () => {
  const timers = fakeTimers();
  let lateReply;
  const never = new Promise((resolve) => { lateReply = resolve; });
  let settled = 0;
  let cache = { pending: 'k' };
  const shared = settleWithin(never, 15000, timers).then((outcome) => { settled += 1; cache = candidateCacheFrom('k', outcome); });
  assert.equal(timers.pending.size, 1);
  assert.equal([...timers.pending.values()][0].ms, 15000);
  await Promise.resolve();
  assert.equal(settled, 0);
  timers.tick();
  await shared;
  assert.equal(settled, 1);
  assert.equal(cache.key, 'k');
  assert.equal(cache.pending, undefined);
  assert.equal(cache.refusal.code, 'Transport');
  assert.match(cache.refusal.message, /No reply within 15 seconds/);
  lateReply({ kind: 'ok', payload: { crop: [{ areaId: 'r1', treeId: 'C' }], habitat: [] } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(settled, 1);
  assert.equal(cache.refusal.code, 'Transport');
  assert.equal(cache.crop, undefined);
});

checkAsync('i2 a reply in time wins and clears the timer; a rejected read settles once as a transport refusal', async () => {
  const timers = fakeTimers();
  const outcome = await settleWithin(Promise.resolve({ kind: 'ok', payload: { crop: [], habitat: [] } }), 15000, timers);
  assert.equal(outcome.kind, 'ok');
  assert.equal(timers.pending.size, 0);
  timers.tick();
  const rejected = await settleWithin(Promise.reject(new Error('boom')), 15000, fakeTimers());
  assert.deepEqual(rejected, { kind: 'transport', detail: 'boom' });
});

// ---- (g) where focus is -------------------------------------------------------------------------------------------------
const node = (tag, extra) => ({ tag, id: '', role: '', href: false, editable: false, ...extra });
const MAP_PANE = node('div', { id: 'map-pane' });
const WORKSPACE = [node('section'), node('main', { id: 'workspace' })];
const PATHS = {
  body: [],
  canvas25d: [node('canvas'), node('div', { id: 'view25d-host' }), MAP_PANE, ...WORKSPACE],
  host25d: [node('div', { id: 'view25d-host' }), MAP_PANE, ...WORKSPACE],
  mapHeading: [node('h2', { id: 'map-heading' }), ...WORKSPACE],
  panButton: [node('button', { id: 'pan-west' }), node('div', { id: 'map-nav', role: 'group' }), MAP_PANE, ...WORKSPACE],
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

check('g2 the stand view host and canvas are the map', () => {
  for (const name of ['canvas25d', 'host25d']) {
    const focus = classifyFocus(PATHS[name]);
    assert.equal(focus.focusInsideMap, true, name);
    assert.equal(focus.focusOnPageBody, false, name);
    assert.equal(focus.focusIsControl || focus.focusInContainer || focus.focusIsFormControl || focus.focusInsideDialog, false, name);
  }
});

check('g3 the hidden map heading, controls, groups, fields and dialogs are not plain map focus', () => {
  assert.equal(classifyFocus(PATHS.mapHeading).focusInsideMap, false);
  assert.equal(classifyFocus(PATHS.panButton).focusIsControl, true);
  assert.equal(classifyFocus(PATHS.panButton).focusInContainer, true);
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

check('d1 Tab and Shift+Tab with the stand view focused are handled', () => {
  for (const name of ['canvas25d', 'host25d']) {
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
  assert.equal(shouldHandleTab(tabWith(PATHS.host25d, { mapFocusFromPress: undefined })), false);
});

check('d3 busy, batch or queue running: Tab is not consumed', () => {
  assert.equal(shouldHandleTab(tabWith(PATHS.host25d, { pageBusy: true })), false);
  assert.equal(shouldHandleTab(tabWith(PATHS.canvas25d, { pageBusy: true, shiftKey: true })), false);
});

check('d4 nothing to visit: Tab is not consumed', () => {
  assert.equal(shouldHandleTab(tabWith(PATHS.host25d, { cycleLength: 0 })), false);
  assert.equal(shouldHandleTab(tabWith(PATHS.host25d, { cycleLength: undefined })), false);
});

const REFUSALS = [
  ['dialog open', PATHS.host25d, { dialogOpen: true }],
  ['focus inside a <dialog>', PATHS.inDialog, {}],
  ['focus inside a role=dialog', PATHS.roleDialog, {}],
  ['focus in an input inside a form', PATHS.input, {}],
  ['focus in a contenteditable', PATHS.editable, {}],
  ['typing context target', PATHS.host25d, { typingContext: true }],
  ['focus on the pan pad (group)', PATHS.panButton, {}],
  ['focus on the Prev / Next stepper', PATHS.stepperButton, {}],
  ['focus on a link', PATHS.link, {}],
  ['encyclopedia open', PATHS.host25d, { encyclopediaOpen: true }],
  ['start menu open', PATHS.host25d, { startMenuOpen: true }],
  ['history drawer open', PATHS.host25d, { historyOpen: true }],
  ['survey inspection', PATHS.host25d, { inspection: true }],
  ['defaultPrevented', PATHS.host25d, { defaultPrevented: true }],
  ['ctrl held', PATHS.host25d, { ctrlKey: true }],
  ['meta held', PATHS.host25d, { metaKey: true }],
  ['alt held', PATHS.host25d, { altKey: true }],
  ['no woodland open', PATHS.host25d, { mapReady: false }],
  ['a different key', PATHS.host25d, { key: 'Enter' }],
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

// ---- (s) Stage 1 playtest polish 2026-12-11: independent switches, Tab from the Overlays card, no Prev / Next stepper -----
const storeModule = await import(new URL('../../src/Ui/multi/store.js', import.meta.url).href);
const { toggledCandidateFilter, candidateTabTakesFocus } = storeModule;
const multiSource = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');

// Wave 4 (2026-12-15): the Overlays switches are mutually exclusive (the Rack tab copies are gone). From every state,
// turning one on leaves only that one on; turning one off leaves both off.
check('s1 Overlays switches are mutually exclusive from every state', () => {
  for (const crop of [false, true]) for (const habitat of [false, true]) {
    const f = Object.freeze({ crop, habitat });
    assert.deepEqual({ ...toggledCandidateFilter(f, 'crop') }, { crop: !crop, habitat: false });
    assert.deepEqual({ ...toggledCandidateFilter(f, 'habitat') }, { crop: false, habitat: !habitat });
  }
  assert.deepEqual({ ...toggledCandidateFilter(undefined, 'crop') }, { crop: true, habitat: false });
  const main = multiSource('main.js');
  const toggle = main.slice(main.indexOf('async function toggleCandidateFilter(kind)'), main.indexOf('function onCandidateToggle(kind)'));
  assert.match(toggle, /state\.candidateFilter = toggledCandidateFilter\(state\.candidateFilter, kind\);/, 'the Overlays switch goes through the pure rule');
  assert.ok(!/state\.candidateFilter = \{ \.\.\.state\.candidateFilter, \[kind\]/.test(main), 'switches use the shared rule');
});

check('s2 Tab steps candidates (not focus) from the page, the Overlays button or inside the open card, only while a switch is on', () => {
  const base = { candidatesShown: true, standReady: true, blocked: false };
  for (const focus of ['page', 'overlays-button', 'overlays-card']) assert.equal(candidateTabTakesFocus({ ...base, focus }), true, focus);
  for (const focus of ['map', 'other', undefined]) assert.equal(candidateTabTakesFocus({ ...base, focus }), false, String(focus));
  assert.equal(candidateTabTakesFocus({ ...base, candidatesShown: false, focus: 'overlays-card' }), false, 'no switch on: existing Tab behaviour');
  assert.equal(candidateTabTakesFocus({ ...base, standReady: false, focus: 'overlays-card' }), false, 'no stand drawn');
  assert.equal(candidateTabTakesFocus({ ...base, blocked: true, focus: 'overlays-card' }), false, 'dialog / typing / modifier / encyclopedia');
  assert.equal(candidateTabTakesFocus(undefined), false);
  // main.js: the candidate rule runs first in the Tab branch, before the map rule; the foot-card Tab listeners stand aside
  // while a switch is on (so focus never walks into the card); the press is always taken from the browser.
  const main = multiSource('main.js');
  const tabBranch = main.slice(main.indexOf("    if (key === 'Tab') {"), main.indexOf('    // Every other key goes through the locked left-hand key map'));
  assert.ok(tabBranch.indexOf('candidateTabOwnsFocus(event)') >= 0 && tabBranch.indexOf('candidateTabOwnsFocus(event)') < tabBranch.indexOf('tabKeyContext(event)'),
    'the candidate rule is checked before the map rule');
  const onTab = main.slice(main.indexOf('function onCandidateTab(event)'), main.indexOf('// ---- UI Redesign Slice 3: the Overlays menu'));
  assert.match(onTab, /^function onCandidateTab\(event\) \{\n\s*event\.preventDefault\(\);/, 'the Tab press is always taken (focus never moves into the card)');
  assert.match(onTab, /stepTabCycle\(cycle, event\.shiftKey \? -1 : 1\)/, 'Shift+Tab goes back');
  assert.match(onTab, /const cycle = tabCycleList\(\);/, 'the same Tab list (only the shown kind) as the map rule');
  const foot = main.slice(main.indexOf('  function wireFootCardFocus(toggleId, popupId) {'), main.indexOf('  function onOverlayChoiceKey(event) {'));
  // Wave 2 (Wave 1 F-01 fix): all three listeners share one stand-aside rule: the Overlays card while candidates are shown, or
  // any Tab the candidate cycle really takes. The Map Key card keeps its own Tab path while candidates are on.
  assert.match(foot, /const candidatesOwnCard = \(\) => popupId === 'overlays-panel' && candidatesShown\(\);/, 'only the Overlays card stands aside for the switch itself');
  assert.match(foot, /const standAside = \(event\) => candidatesOwnCard\(\) \|\| candidateTabOwnsFocus\(event\);/);
  assert.equal((foot.match(/standAside\(event\)/g) || []).length, 3, 'all three foot-card Tab listeners use the stand-aside rule');
  const owns = main.slice(main.indexOf('  function candidateTabFocus() {'), main.indexOf('  function onCandidateTab(event) {'));
  assert.match(owns, /card && !card\.hidden && card\.contains\(active\)/, 'only an OPEN Overlays card counts');
  // Playtest fixes 2026-12-17: a focused tick box is not typing for Tab (isTextEntryContext); a text field still is.
  assert.match(owns, /isTextEntryContext\(event\.target\)/, 'typing in a field is never taken');
});

check('s3 the Prev / Next candidate stepper is gone (page, wiring, state and styles); the Overlays card has a × close button', () => {
  const html = multiSource('multi.html');
  const main = multiSource('main.js');
  const store = multiSource('store.js');
  const css = multiSource('multi.css');
  for (const id of ['cand-prev', 'cand-next', 'cand-stepper', 'cand-pos']) {
    assert.ok(!html.includes('id="' + id + '"'), 'multi.html still has #' + id);
    assert.ok(!main.includes("'" + id + "'"), 'main.js still wires #' + id);
    assert.ok(!css.includes('.' + id.replace('cand-prev', 'cand-step').replace('cand-next', 'cand-step')), 'multi.css still styles ' + id);
  }
  assert.ok(!/stepCandidate|stepperList|labelCandidateStepper|candidateCursor/.test(main + store), 'no stepper code or cursor state left');
  assert.ok(!/&lt; Prev|Next &gt;/.test(html), 'no Prev / Next labels in the page');
  const head = html.slice(html.indexOf('<section id="overlays-panel"'), html.indexOf('<div class="pop-section" role="group" aria-labelledby="overlay-ground-label">'));
  assert.match(head, /<button type="button" id="overlays-close" class="pop-close" aria-label="Close overlays"[^>]*><span aria-hidden="true">×<\/span><\/button>/,
    'the card header has a × button labelled "Close overlays"');
  assert.ok(!/style=/.test(head), 'no inline style (CSP style-src self)');
  assert.match(main, /byId\('overlays-close'\)\.addEventListener\('click', \(\) => \{\n\s*setPopup\('overlays-toggle', 'overlays-panel', false\);\n\s*byId\('overlays-toggle'\)\.focus\(\);/,
    '× closes the card and returns focus to Overlays');
  // Esc, an outside click and Overlays again still close it (unchanged paths).
  assert.match(main, /\['overlays-toggle', 'overlays-panel'\]/, 'Overlays is still one of the floating menus Esc and an outside click close');
  assert.match(main, /byId\('overlays-toggle'\)\.addEventListener\('click', \(\) => toggleFootPopup\('overlays-toggle', 'overlays-panel'\)\);/);
  assert.match(css, /\.ov-pop \.pop-close \{[^}]*grid-column: 3;/, 'the × sits in the header\'s right-hand column');
});

// ---- (p) playtest controls pass 2026-12-14: overlay-scoped Tab within the active rack ---------------------------------------
const pc = (treeId, zM, areaId = 'area-1') => ({ areaId, treeId, zM });
const rackCycle = (kind, entries, marked = [], dead = []) => rackTabCycle({ source: { kind, entries }, areaId: 'area-1',
  isLiving: (id) => !dead.includes(id), isMarked: (id) => marked.includes(id) });

check('p1 Crop candidates on: only unmarked candidates of the active rack (marked Crop / Habitat Trees, dead trees and other racks skipped)', () => {
  const entries = [pc('C1', 1), pc('K1', 2), pc('H1', 3), pc('K2', 4), pc('D1', 5), pc('X9', 1, 'area-2')];
  const cycle = rackCycle('crop', entries, ['C1', 'H1'], ['D1']);
  assert.deepEqual(ids(cycle.entries), ['area-1:K1', 'area-1:K2']);
  assert.equal(cycle.noOp, false);
  assert.equal(cycle.kind, 'crop');
});

check('p2 single Crop candidate remains reachable, Habitat stays separate and no step crosses racks', () => {
  for (const kind of ['crop', 'habitat']) {
    const one = rackCycle(kind, [pc('C1', 1), pc('K1', 2), pc('X9', 1, 'area-2'), pc('X8', 2, 'area-2')], ['C1']);
    assert.deepEqual(one, { kind, entries: [pc('K1', 2)], noOp: false });
    const none = rackCycle(kind, [pc('C1', 1)], ['C1']);
    assert.deepEqual(none, { kind, entries: [], noOp: true }, kind + ': none unmarked');
    assert.deepEqual(rackCycle(kind, []), { kind, entries: [], noOp: true }, kind + ': empty or still reading');
  }
});

check('p2b either exhausted overlay steps living marked Crop Trees in this rack, both ways', () => {
  const markedCropTrees = [pc('a', 1), pc('b', 3), pc('dead', 4), pc('foreign', 5, 'area-2')];
  for (const kind of ['crop', 'habitat']) {
    const cycle = rackTabCycle({ source: { kind, entries: markedCropTrees }, areaId: 'area-1', markedCropTrees,
      isLiving: id => id !== 'dead', isMarked: () => true });
    assert.equal(cycle.kind, 'marked');
    assert.deepEqual(ids(cycle.entries), ['area-1:a', 'area-1:b']);
    for (const dir of [-1, 1]) assert.equal(stepThrough(cycle.entries, pc('clicked', 2), dir).entry.treeId, dir > 0 ? 'b' : 'a');
  }
});

check('p3 Habitat candidates on: only unmarked Habitat candidates; neither switch: the rack\'s existing Crop Trees', () => {
  const habitat = rackCycle('habitat', [pc('H1', 1), pc('K4', 2), pc('K5', 3)], ['H1']);
  assert.deepEqual(ids(habitat.entries), ['area-1:K4', 'area-1:K5']);
  const marked = chooseTabCycleSource({ markedCropTrees: [pc('C1', 1), pc('C2', 2), pc('X1', 0, 'area-2')] });
  const cycle = rackTabCycle({ source: marked, areaId: 'area-1', isLiving: () => true, isMarked: () => true });
  assert.deepEqual(ids(cycle.entries), ['area-1:C1', 'area-1:C2'], 'existing Crop Trees are visited (they are the review list)');
  assert.equal(cycle.noOp, false);
  assert.deepEqual(rackTabCycle({ source: chooseTabCycleSource({}), areaId: 'area-1' }), { kind: 'none', entries: [], noOp: false });
});

check('p4 a Tab from a tree that just left the list continues along the rack by position (both directions, wrapping)', () => {
  const list = orderSpatially([pc('K1', 2), pc('K2', 4), pc('K3', 6)], RACKS);
  assert.equal(stepThrough(list, { areaId: 'area-1', treeId: 'C1', zM: 3 }, 1).entry.treeId, 'K2');
  assert.equal(stepThrough(list, { areaId: 'area-1', treeId: 'C1', zM: 3 }, -1).entry.treeId, 'K1');
  assert.equal(stepThrough(list, { areaId: 'area-1', treeId: 'C1', zM: 9 }, 1).entry.treeId, 'K1', 'past the last: wraps to the first');
  assert.equal(stepThrough(list, { areaId: 'area-1', treeId: 'C1', zM: 1 }, -1).entry.treeId, 'K3', 'before the first: wraps to the last');
  assert.equal(stepThrough(list, { areaId: 'area-1', treeId: 'C1' }, 1).entry.treeId, 'K1', 'no position: the usual first tree');
  assert.equal(stepThrough(list, { areaId: 'area-1', treeId: 'K2', zM: 4 }, 1).entry.treeId, 'K3', 'on the list: the usual next tree');
});

check('p5 the same cycle in the stand view and inside Stand Inspection: main.js builds one list for both', () => {
  const main = readFileSync(new URL('../../src/Ui/multi/main.js', import.meta.url), 'utf8');
  const body = main.slice(main.indexOf('  function tabCycleList() {'), main.indexOf('  function selectedCycleKey() {'));
  assert.match(body, /rackTabCycle\(/);
  assert.doesNotMatch(body, /cropInspection|tutorialStepOnScreen|'living'/);
});

for (const [name, body] of asyncChecks) {
  try {
    await body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.message ? error.message : error).split('\n').join('\n  '));
  }
}

console.log('');
console.log('candidate-cycling: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
