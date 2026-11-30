// Custom woodland builder Part 2, Repair Cycles 2 and 3, finding C: a malformed compact lane table must never change UI state.
// Runs under plain Linux node with no packages: node tests/custom-woodland-ui/compact-frame.test.mjs
// It imports the real browser modules (api.js, store.js, commands.js), stubs only fetch and the few DOM handles these paths
// touch, and drives the real refreshMultiStandFrame / applyComposedStandFrame / reread paths.
//
// Negative control: CWB_MULTI_ROOT=<dir> points the imports at another copy of src/Ui/multi (for example the pre-fix
// revision exported with git archive). CWB_NEGATIVE_CONTROL=1 skips only the one case whose pre-fix behaviour is to try
// to allocate two billion values (it would exhaust memory instead of failing an assertion).
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const negativeControl = process.env.CWB_NEGATIVE_CONTROL === '1';
const multiRoot = process.env.CWB_MULTI_ROOT
  ? pathToFileURL(resolve(process.env.CWB_MULTI_ROOT) + '/').href
  : new URL('../../src/Ui/multi/', import.meta.url).href;

// Minimal DOM: just enough for el(), showAlert() and announce(). The alert strip itself is absent (byId('alert') is null),
// so the ordinary read-failure alert is observed through state.manualAlert and the announce region.
class FakeNode {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.open = false; this.disabled = false; this.ownText = ''; }
  get textContent() { return this.ownText + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  set textContent(value) { this.ownText = String(value); this.children = []; }
  append(...items) { this.children.push(...items); }
  setAttribute(name, value) { this.attrs[name] = value; }
  getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; }
  removeAttribute(name) { delete this.attrs[name]; }
  addEventListener() {}
  focus() {}
  get classList() { return { add() {}, remove() {}, contains: () => false, toggle() {} }; }
}
globalThis.Node = FakeNode;
const announceRegion = new FakeNode('div');
const handles = new Map([['announce', announceRegion]]);
globalThis.window = { innerWidth: 1920, innerHeight: 1080, setTimeout: (fn) => { fn(); return 0; }, clearTimeout() {} };
globalThis.document = {
  getElementById: (id) => (id === 'alert' ? null : (handles.get(id) || new FakeNode('div'))),
  createElement: (tag) => new FakeNode(tag),
  createElementNS: (_ns, tag) => new FakeNode(tag),
  documentElement: new FakeNode('html'),
  querySelectorAll: () => [],
  querySelector: () => null,
};

const api = await import(multiRoot + 'api.js');
const store = await import(multiRoot + 'store.js');
const commands = await import(multiRoot + 'commands.js');
const { state, hooks } = store;
for (const name of Object.keys(hooks)) hooks[name] = () => null;
// Stand-in for the real map renderer's contract: it iterates every lane's trees and polygon (renderer-svg.js, minimap.js).
hooks.renderAll = () => {
  for (const area of (state.view ? state.view.areas : [])) {
    for (const tree of area.trees) void tree.treeId;
    for (const p of area.polygon) void p.xm;
    void area.extent.sideM;
  }
};
hooks.reread = commands.reread;

const fence = { sessionId: 's-1', source: { ecologicalYear: 1, annualRevision: 2, workRevision: 3 }, planStateRevision: 4 };
const overviewAreas = ['MA-A', 'MA-B', 'MA-C', 'MA-D', 'MA-E'].map((areaId) => ({ areaId, label: areaId }));

// A compact lane frame in the server's table format: eight trees in one table, a run column and a string column, plus
// the lane fields the renderer reads (label, polygon, extent, stand).
function compactLanes() {
  return {
    fence,
    tablesCompacted: true,
    $strings: ['MA-B', 'sitka', 'oak', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'],
    view: {
      sessionId: fence.sessionId,
      source: fence.source,
      planStateRevision: fence.planStateRevision,
      areas: [{
        areaId: 'MA-B',
        label: 'MA-B',
        polygon: [{ xm: 0, zm: 0 }, { xm: 10, zm: 0 }, { xm: 10, zm: 10 }],
        extent: { minXM: 0, minZM: 0, sideM: 10, areaHa: 0.01 },
        stand: { livingCount: 8 },
        trees: {
          $t: 1,
          $cols: ['treeId', 'species', 'heightM'],
          $n: 8,
          $s: [0, 1],
          $data: [[3, 4, 5, 6, 7, 8, 9, 10], { r: [1, 5, 2, 3] }, { r: [4.5, 8] }],
        },
      }],
    },
    scenes: {},
    stage4: { areas: [] },
    ecology: {},
  };
}

let laneBody = compactLanes;
globalThis.fetch = async (url) => {
  const body = url.startsWith('api/multi/stand?') ? laneBody() : { fence, areas: overviewAreas, labels: {} };
  return { status: 200, json: async () => JSON.parse(JSON.stringify(body)) };
};

let failures = 0;
let skipped = 0;
async function check(name, body) {
  try {
    await body();
    console.log('PASS ' + name);
  } catch (err) {
    failures++;
    console.log('FAIL ' + name + ' — ' + ((err && err.stack) || err));
  }
}

// The last good frame: a real refresh through the normal path.
async function loadGoodFrame() {
  laneBody = compactLanes;
  state.busy = false;
  state.manualAlert = null;
  const outcome = await api.refreshMultiStandFrame('MA-B', false, 'test');
  assert.equal(outcome.kind, 'ok', 'the valid compact frame loads');
}

function snapshot() {
  return {
    standOverview: state.standOverview,
    view: state.view,
    scenes: state.scenes,
    stage4: state.stage4,
    ecology: state.ecology,
    areaId: state.areaId,
    json: JSON.stringify({ o: state.standOverview, v: state.view, s: state.scenes, g: state.stage4, e: state.ecology, a: state.areaId }),
  };
}

function assertUnchanged(before, what) {
  const after = snapshot();
  for (const key of ['standOverview', 'view', 'scenes', 'stage4', 'ecology']) {
    assert.ok(after[key] === before[key], what + ': state.' + key + ' is the same last-good object');
  }
  assert.equal(after.areaId, before.areaId, what + ': state.areaId unchanged');
  assert.equal(after.json, before.json, what + ': last good frame is byte-identical');
}

async function assertRefusedWithoutMutation(what, malform) {
  await loadGoodFrame();
  const before = snapshot();
  laneBody = () => { const body = compactLanes(); malform(body); return body; };
  let outcome;
  try {
    outcome = await api.refreshMultiStandFrame('MA-B', false, 'test');
  } catch (err) {
    assert.fail(what + ': refresh threw instead of reporting a read failure: ' + err);
  }
  assert.equal(outcome.kind, 'transport', what + ': an ordinary read failure is reported');
  assert.equal(outcome.unreadableLaneData, true, what + ': the failure names unreadable lane data');
  assert.match(outcome.detail, /^Unreadable lane data: /, what + ': detail explains the failure');
  assertUnchanged(before, what);

  // The lower-level composer also refuses the same malformed frame without publishing anything.
  const overview = { fence, areas: overviewAreas, labels: {} };
  const lanes = compactLanes();
  malform(lanes);
  let applied;
  try {
    applied = api.applyComposedStandFrame(overview, lanes, false, 'MA-B');
  } catch (err) {
    assert.fail(what + ': applyComposedStandFrame threw: ' + err);
  }
  assert.equal(applied, false, what + ': applyComposedStandFrame refuses the frame');
  assertUnchanged(before, what + ' (composer)');
}

// The page-level path behind the Re-read button: the real commands.reread with the renderer stand-in installed.
async function assertRereadFailsCleanly(what, malform) {
  await loadGoodFrame();
  const before = snapshot();
  announceRegion.textContent = '';
  laneBody = () => { const body = compactLanes(); malform(body); return body; };
  try {
    await commands.reread(true);
  } catch (err) {
    assert.fail(what + ': reread threw ' + ((err && err.name) || '') + ' instead of showing a read error: ' + err);
  } finally {
    laneBody = compactLanes;
  }
  assert.equal(state.busy, false, what + ': state.busy is cleared');
  assert.ok(state.manualAlert && state.manualAlert.tier === 'blocking', what + ': the ordinary read-error alert is shown');
  assert.equal(announceRegion.textContent, 'The local session process did not answer the read. Re-read current state',
    what + ': the ordinary read-error text is announced');
  assertUnchanged(before, what + ' (reread)');
}

const nestedDictionary = (b) => { b.view.areas[0].trees.$keys = [3, 4, 5, 6, 7, 8, 9, 10]; };

await check('CWB-R2-C0 a valid compact lane frame decodes and publishes the overview and lanes', async () => {
  await loadGoodFrame();
  assert.equal(state.standOverview.areas.length, 5, 'overview published');
  const trees = state.view.areas[0].trees;
  assert.ok(Array.isArray(trees) && trees.length === 8, 'eight trees decoded');
  assert.deepEqual(trees[0], { treeId: 'T1', species: 'sitka', heightM: 4.5 }, 'first tree decoded');
  assert.deepEqual(trees.map((t) => t.species), ['sitka', 'sitka', 'sitka', 'sitka', 'sitka', 'oak', 'oak', 'oak'], 'runs and strings');
  // The valid frame also passes through the real Re-read path without an alert.
  state.manualAlert = null;
  await commands.reread(false);
  assert.equal(state.busy, false, 'state.busy cleared after a good re-read');
  assert.equal(state.manualAlert, null, 'no alert for a good frame');
});

await check('CWB-R2-C1 an invalid run descriptor: ordinary read failure, zero mutation, last good frame kept', () =>
  assertRefusedWithoutMutation('invalid run descriptor', (body) => { body.view.areas[0].trees.$data[1] = { x: [1, 8] }; }));

await check('CWB-R2-C2 an unknown table version: ordinary read failure, zero mutation, last good frame kept', () =>
  assertRefusedWithoutMutation('unknown table version', (body) => {
    body.view.areas = { $t: 2, $cols: ['areaId'], $n: 1, $data: [[0]] };
  }));

await check('CWB-R2-C3 other malformed tables (run overflow, odd runs, bad string index, short column, no string table) are refused cleanly', async () => {
  const cases = {
    'run longer than the table': (b) => { b.view.areas[0].trees.$data[2] = { r: [4.5, 9] }; },
    'odd-length run list': (b) => { b.view.areas[0].trees.$data[2] = { r: [4.5, 8, 1] }; },
    'zero-length run': (b) => { b.view.areas[0].trees.$data[1] = { r: [1, 0, 1, 5, 2, 3] }; },
    'string index out of range': (b) => { b.view.areas[0].trees.$data[0][7] = 99; },
    'column shorter than the row count': (b) => { b.view.areas[0].trees.$data[0] = [3, 4]; },
    'missing string table': (b) => { delete b.$strings; },
    'nested unknown version': (b) => { b.view.areas[0].trees.$t = 7; },
  };
  for (const [what, malform] of Object.entries(cases)) await assertRefusedWithoutMutation(what, malform);
});

await check('CWB-R2-C4 decoding is idempotent and never mutates on a second pass', async () => {
  const payload = compactLanes();
  api.expandCompactLanePayload(payload);
  const once = JSON.stringify(payload);
  api.expandCompactLanePayload(payload);
  assert.equal(JSON.stringify(payload), once, 'a second expand changes nothing');
  assert.equal(payload.tablesCompacted, false);
  assert.equal(payload.$strings, undefined);
});

await check('CWB-R3-C5 a valid version-1 table that decodes view.areas[].trees to a dictionary is refused with no mutation', () =>
  assertRefusedWithoutMutation('trees decoded as a dictionary', nestedDictionary));

await check('CWB-R3-C6 the Re-read path keeps the last good frame, shows the ordinary error and clears busy (dictionary trees)', () =>
  assertRereadFailsCleanly('trees decoded as a dictionary', nestedDictionary));

await check('CWB-R3-C7 other wrong nested shapes the renderer depends on are refused cleanly', async () => {
  const area = (b) => b.view.areas[0];
  const cases = {
    'trees is a string': (b) => { area(b).trees = 'trees'; },
    'trees is a number': (b) => { area(b).trees = 8; },
    'trees is null': (b) => { area(b).trees = null; },
    'trees is missing': (b) => { delete area(b).trees; },
    'tree element is not an object': (b) => { area(b).trees = [1, 2, 3]; },
    'tree element has no tree id': (b) => { area(b).trees.$cols[0] = 'id'; },
    'polygon is a dictionary': (b) => { area(b).polygon = { a: { xm: 0, zm: 0 } }; },
    'polygon vertex is not numeric': (b) => { area(b).polygon[1].xm = '10'; },
    'extent is missing': (b) => { delete area(b).extent; },
    'extent side is a string': (b) => { area(b).extent.sideM = '10'; },
    'stand summary is an array': (b) => { area(b).stand = [8]; },
    'label is a number': (b) => { area(b).label = 5; },
    'crop tree ids is a dictionary': (b) => { area(b).cropTreeIds = { a: 'T1' }; },
    'moisture cells is a dictionary': (b) => { area(b).moistureCells = { a: { moistureClass: 'Dry' } }; },
    'Stage 4 ground is a dictionary': (b) => { b.stage4.areas = [{ areaId: 'MA-B', ground: { a: { polygon: [] } } }]; },
    'Stage 4 deadwood is a string': (b) => { b.stage4.areas = [{ areaId: 'MA-B', canopy: { fallenDeadwood: 'none' } }]; },
    'plain (uncompacted) frame with dictionary trees': (b) => {
      b.tablesCompacted = false;
      delete b.$strings;
      area(b).trees = { T1: { treeId: 'T1' } };
    },
  };
  for (const [what, malform] of Object.entries(cases)) await assertRefusedWithoutMutation(what, malform);
});

await check('CWB-R3-C8 the advertised row count is bounded and every run must add up to it before anything is allocated', async () => {
  const trees = (b) => b.view.areas[0].trees;
  const cases = {
    'advertised count larger than the explicit columns': (b) => { trees(b).$n = 9; },
    'advertised count smaller than the explicit columns': (b) => { trees(b).$n = 7; },
    'run overshooting the advertised count part-way': (b) => { trees(b).$data[1] = { r: [1, 6, 2, 3] }; },
    'runs shorter than the advertised count': (b) => { trees(b).$data[2] = { r: [4.5, 7] }; },
    'fractional advertised count': (b) => { trees(b).$n = 8.5; },
    'advertised count above the table ceiling (runs agree)': (b) => {
      const n = 100001;
      Object.assign(trees(b), { $n: n, $s: [], $cols: ['treeId'], $data: [{ r: ['T', n] }] });
    },
    'zero-column table above the table ceiling': (b) => {
      b.view.areas[0].trees = { $t: 1, $cols: [], $n: 100001, $data: [] };
    },
    'frame-wide row total above the frame ceiling': (b) => {
      for (let i = 0; i < 11; i++) b.view['extra' + i] = { $t: 1, $cols: [], $n: 100000, $data: [] };
    },
  };
  for (const [what, malform] of Object.entries(cases)) await assertRefusedWithoutMutation(what, malform);
  await assertRereadFailsCleanly('advertised count larger than the explicit columns', cases['advertised count larger than the explicit columns']);
});

if (negativeControl) {
  skipped++;
  console.log('SKIP CWB-R3-C9 (negative control: the pre-fix decoder would try to allocate two billion values)');
} else {
  await check('CWB-R3-C9 a two-billion row count is refused quickly, before any run is expanded', async () => {
    const started = Date.now();
    await assertRefusedWithoutMutation('two-billion row count', (b) => {
      const n = 2000000000;
      Object.assign(b.view.areas[0].trees, { $n: n, $s: [], $cols: ['treeId'], $data: [{ r: ['T', n] }] });
    });
    assert.ok(Date.now() - started < 2000, 'refused without expanding the run');
  });
}

console.log(failures === 0
  ? 'compact-frame: all checks passed' + (skipped ? ' (' + skipped + ' skipped)' : '')
  : 'compact-frame: ' + failures + ' check(s) failed' + (skipped ? ' (' + skipped + ' skipped)' : ''));
process.exit(failures === 0 ? 0 : 1);
