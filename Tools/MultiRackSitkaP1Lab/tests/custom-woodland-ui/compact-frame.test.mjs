// Custom woodland builder Part 2, Repair Cycles 2 to 4, finding C: a malformed lane frame must never change UI state.
// Runs under plain Linux node with no packages: node tests/custom-woodland-ui/compact-frame.test.mjs
// It imports the real browser modules (api.js, store.js, commands.js), stubs only fetch and the few DOM handles these paths
// touch, and drives the real refreshMultiStandFrame / applyComposedStandFrame / applyPayload / reread paths.
//
// Repair Cycle 4 adds a schema walker: it enumerates every node of the lane-frame schema exported by api.js
// (LANE_FRAME_SCHEMA, the one declaration the page checks) and corrupts each node in a real-shaped frame, both in the
// server's compact table form and as a plain frame. Every corruption must be an ordinary read failure that leaves the
// last good frame untouched, on every publication path.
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
// Stand-in for the real map renderer's contract: it makes the same collection reads as renderer-svg.js, minimap.js,
// panels/inspector.js and store.js (crowns, moisture cells, deadwood, ground cells, ecology lookups), so a malformed frame
// that slipped through publication would throw here exactly as it does in the browser.
let renderThrowsOnce = false;
hooks.renderAll = () => {
  if (renderThrowsOnce) { renderThrowsOnce = false; throw new TypeError('test: unexpected renderer exception'); }
  for (const area of (state.view ? state.view.areas : [])) {
    for (const tree of area.trees) void tree.treeId;
    for (const p of area.polygon) void p.xm;
    void area.extent.sideM;
    store.sceneOf(area.areaId).map((item) => item.treeId);
    store.sceneOf(area.areaId).slice().sort((a, b) => a.paintOrder - b.paintOrder);
    (area.moistureCells || []).map((c) => c.moistureClass.length + c.cellX + c.cellZ + c.xm + c.zm + c.sizeM);
    const s4 = store.s4Area(area.areaId);
    if (s4) {
      s4.canopy.fallenDeadwood.filter((r) => !r.life || r.life.posture.length > 0)
        .map((r) => r.deadwoodId.length + r.treeId.length + r.u + r.v + r.cause.length + r.deathYear);
      for (const cell of s4.ground) cell.polygon.map((p) => p.u + p.v);
      store.deadwoodOfTree(area.areaId, 'T7');
      store.s4Tree(area.areaId, 'T1');
      store.groundCell(area.areaId, 0, 0);
    }
    store.ecoArea(area.areaId);
    store.compactCellsFor(area.areaId);
  }
  void store.pendingPrunes().length;
  void store.approvedPrunes().length;
  if (state.stage4 && state.stage4.jayWindstorms) void state.stage4.jayWindstorms.fallenStemBearings[1];
};
hooks.reread = commands.reread;

const fence = { sessionId: 's-1', source: { ecologicalYear: 1, annualRevision: 2, workRevision: 3 }, planStateRevision: 4 };
const overviewAreas = ['MA-A', 'MA-B', 'MA-C', 'MA-D', 'MA-E'].map((areaId) => ({ areaId, label: areaId }));

// Encodes rows in the server's version-1 column-table format (explicit columns; all-text columns as $strings indexes).
function encodeTable(strings, rows, keys) {
  const cols = [];
  for (const row of rows) for (const key of Object.keys(row)) if (!cols.includes(key)) cols.push(key);
  const indexOf = (s) => { let i = strings.indexOf(s); if (i < 0) { i = strings.length; strings.push(s); } return i; };
  const textCols = cols.map((c, i) => (rows.every((r) => r[c] === undefined || typeof r[c] === 'string') ? i : -1)).filter((i) => i >= 0);
  const data = cols.map((c, i) => rows.map((r) => (r[c] === undefined ? null : (textCols.includes(i) ? indexOf(r[c]) : r[c]))));
  const table = { $t: 1, $cols: cols, $n: rows.length, $s: textCols, $data: data };
  if (keys) table.$keys = keys.map(indexOf);
  return table;
}

const GROUND_ROW = [0, 0, 1.25, 1.25, 1.25, 8.75, 6.25, 0.5, 0.8, 0, 0, 7.5, 2.5, 7.5, 2.5, 10, 0, 10];
const zone = { moistureClass: 'FreshMoistMineral', label: 'Fresh moist mineral', minXM: 0, maxXM: 10, minZM: 0, maxZM: 10 };

// A compact lane frame in the server's table format: eight trees in one table, a run column and a string column, plus
// every lane, scenes, Stage 4 and ecology member the page reads (one item in every list, one key in every keyed record),
// shaped like a real custom woodland lane read.
function compactLanes() {
  const strings = ['MA-B', 'sitka', 'oak', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'];
  const table = (rows, keys) => encodeTable(strings, rows, keys);
  const treeIds = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'];
  // Fresh copies: a corruption of this frame must never reach the shared fence used by the overview.
  const body = {
    fence: structuredClone(fence),
    tablesCompacted: true,
    $strings: strings,
    view: {
      sessionId: fence.sessionId,
      source: structuredClone(fence.source),
      planStateRevision: fence.planStateRevision,
      pending: [{ areaId: 'MA-B', treeId: 'T2' }],
      events: [{ executionKey: 'E1' }],
      approved: { orders: [{ areaId: 'MA-B', treeId: 'T3' }] },
      annualHistory: [{ yearBefore: 0, yearAfter: 1, areas: [{ areaId: 'MA-B', naturalDeaths: [{ treeId: 'T8', cause: 'DensitySuppression' }] }] }],
      areas: [{
        areaId: 'MA-B',
        label: 'MA-B',
        polygon: [{ xm: 0, zm: 0 }, { xm: 10, zm: 0 }, { xm: 10, zm: 10 }],
        extent: { minXM: 0, minZM: 0, sideM: 10, areaHa: 0.01 },
        stand: { livingCount: 8 },
        cropTreeIds: ['T1'],
        trees: {
          $t: 1,
          $cols: ['treeId', 'species', 'heightM'],
          $n: 8,
          $s: [0, 1],
          $data: [[3, 4, 5, 6, 7, 8, 9, 10], { r: [1, 5, 2, 3] }, { r: [4.5, 8] }],
        },
        moistureCells: null,
      }],
    },
    scenes: {},
    stage4: {
      models: { adultModelVersion: 1 },
      pendingPrunes: [{ areaId: 'MA-B', treeId: 'T4' }],
      approvedPrunes: [{ areaId: 'MA-B', treeId: 'T5' }],
      pruneLog: [{ executionKey: 'E1', treeId: 'T6' }],
      jayWindstorms: { fallenStemBearings: { 1: 90 }, pendingSalvage: [{ deadwoodId: 'DW2' }], approvedSalvage: [{ deadwoodId: 'DW2' }] },
      deadwoodLifecycle: {
        activeStages: ['Fresh', 'Early'],
        areas: [{ areaId: 'MA-B', summary: { standingCount: 1, fallenCount: 1 } }],
        postureLabels: { Fallen: 'Fallen deadwood', Standing: 'Standing deadwood' },
        stageLabels: { Fresh: 'Fresh', Early: 'Early decay' },
      },
      areas: [{
        areaId: 'MA-B',
        summary: { totalCount: 2 },
        canopy: { fallenDeadwoodCount: 2, fallenDeadwood: null },
        trees: null,
        groundCompact: [GROUND_ROW.slice()],
      }],
    },
    ecology: {
      areas: [{ areaId: 'MA-B', liveAdultsBySpecies: { 'sitka-spruce': 5 } }],
      cellSchema: ['areaIndex', 'column', 'row'],
      cellsCompact: [[0, 0, 0, 0, 0.2, 0.1, 1, 2]],
      models: { species: 1 },
      approvedClear: [{ areaId: 'MA-B', column: 0, row: 0 }],
      approvedPlanting: [{ areaId: 'MA-B', orderId: 'P1', kind: 'Plant', u: 1, v: 1 }],
      pendingClear: [{ areaId: 'MA-B', column: 0, row: 0 }],
      pendingPlanting: [{ areaId: 'MA-B', orderId: 'P2', kind: 'SpotClear', u: 2, v: 2 }],
      planted: [{ juvenileId: 'J1', areaId: 'MA-B', isActive: true, u: 1, v: 1 }],
      shelters: [{ shelterId: 'S1', areaId: 'MA-B', juvenileId: 'J1', isEffective: true, u: 1, v: 1 }],
      patches: [{ patchId: 'X1', areaId: 'MA-B', u: 1, v: 1, radiusM: 0.5 }],
      pruneStatusByTreeId: null,
      speciesByTreeId: { T1: 'sitka-spruce' },
      scotsPine: { site: { mode: 'CustomGrid', zones: [{ ...zone }] }, recruits: [{ recruitId: 'R1', areaId: 'MA-B', u: 1, v: 1 }] },
      birchAlder: { site: { mode: 'CustomGrid', zones: [{ ...zone }] }, recruits: [{ recruitId: 'R2', areaId: 'MA-B', u: 1, v: 1 }] },
    },
  };
  const lane = body.view.areas[0];
  lane.moistureCells = table([
    { moistureClass: 'FreshMoistMineral', cellX: 0, cellZ: 0, xm: 0, zm: 0, sizeM: 2.5 },
    { moistureClass: 'WetMovingAlluvial', cellX: 1, cellZ: 0, xm: 2.5, zm: 0, sizeM: 2.5 },
  ]);
  body.scenes['MA-B'] = table(treeIds.map((treeId, i) => ({ treeId, paintOrder: i, u: i, v: i, radiusM: 1, status: 'Living' })));
  const s4 = body.stage4.areas[0];
  s4.canopy.fallenDeadwood = table([
    { deadwoodId: 'DW1', treeId: 'T7', u: 1, v: 2, cause: 'DensitySuppression', deathYear: 1, life: { posture: 'Fallen', stage: 'Fresh', remainingVolumeM3: 0.1 } },
    { deadwoodId: 'DW2', treeId: 'T8', u: 3, v: 4, cause: 'windthrow', deathYear: 1, life: { posture: 'Standing', stage: 'Early', remainingVolumeM3: 0.2 } },
  ]);
  s4.trees = table(treeIds.map((treeId) => ({ treeId, lifeState: 'Living', pruningLifts: 0 })));
  body.ecology.pruneStatusByTreeId = table([{ speciesId: 'sitka-spruce', eligible: true }, { speciesId: 'sitka-spruce', eligible: false }], ['T1', 'T2']);
  return body;
}

// An independent decoder for test fixtures only (the code under test is never used to build its own inputs).
function decodeForTest(node, strings) {
  if (Array.isArray(node)) return node.map((x) => decodeForTest(x, strings));
  if (!node || typeof node !== 'object') return node;
  if (Object.prototype.hasOwnProperty.call(node, '$t')) {
    const text = new Set(node.$s || []);
    const columns = node.$data.map((column, c) => {
      let values = column;
      if (!Array.isArray(column)) {
        values = [];
        for (let i = 0; i < column.r.length; i += 2) for (let k = 0; k < column.r[i + 1]; k++) values.push(column.r[i]);
      }
      return text.has(c) ? values.map((v) => (v === null ? null : strings[v])) : values;
    });
    const rows = [];
    for (let i = 0; i < node.$n; i++) {
      const row = {};
      node.$cols.forEach((name, c) => { const v = columns[c][i]; if (v !== null && v !== undefined) row[name] = decodeForTest(v, strings); });
      rows.push(row);
    }
    return node.$keys ? Object.fromEntries(node.$keys.map((k, i) => [strings[k], rows[i]])) : rows;
  }
  return Object.fromEntries(Object.keys(node).map((key) => [key, decodeForTest(node[key], strings)]));
}

// The same frame as an ordinary plain (never compacted) lane read, with the Stage 4 ground cells already expanded too.
function plainLanes() {
  const compact = compactLanes();
  const body = { ...compact, view: decodeForTest(compact.view, compact.$strings), scenes: decodeForTest(compact.scenes, compact.$strings),
    stage4: decodeForTest(compact.stage4, compact.$strings), ecology: decodeForTest(compact.ecology, compact.$strings) };
  delete body.$strings;
  delete body.tablesCompacted;
  body.stage4.areas[0].ground = [{
    column: 0, row: 0, centreXM: 1.25, centreZM: 1.25, centreU: 1.25, centreV: 8.75, clippedAreaM2: 6.25, lightIndex: 0.5,
    geometricCoveredFraction: 0.8, crossBorderTrees: 0,
    polygon: [{ xm: 0, zm: 2.5, u: 0, v: 7.5 }, { xm: 2.5, zm: 2.5, u: 2.5, v: 7.5 }, { xm: 2.5, zm: 0, u: 2.5, v: 10 }],
  }];
  return body;
}

let laneBody = compactLanes;
globalThis.fetch = async (url) => {
  const body = url.startsWith('api/multi/stand?') ? laneBody() : { fence, areas: overviewAreas, labels: {} };
  return { status: 200, json: async () => JSON.parse(JSON.stringify(body)) };
};

let failures = 0;
let skipped = 0;
let passed = 0;
const caseCounts = { walker: 0, named: 0 };
async function check(name, body) {
  try {
    await body();
    passed++;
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

async function assertRefusedWithoutMutation(what, malform, base = compactLanes) {
  await loadGoodFrame();
  const before = snapshot();
  laneBody = () => { const body = base(); malform(body); return body; };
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
  const lanes = base();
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
async function assertRereadFailsCleanly(what, malform, base = compactLanes) {
  await loadGoodFrame();
  const before = snapshot();
  announceRegion.textContent = '';
  laneBody = () => { const body = base(); malform(body); return body; };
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

// The direct publication path (two-area reads and command replies): applyPayload refuses, shows the ordinary
// read-failure alert and publishes nothing.
async function assertApplyPayloadRefuses(what, malform, base = plainLanes) {
  await loadGoodFrame();
  const before = snapshot();
  announceRegion.textContent = '';
  const payload = base();
  malform(payload);
  let applied;
  try {
    applied = api.applyPayload(payload, false);
  } catch (err) {
    assert.fail(what + ': applyPayload threw: ' + err);
  }
  assert.equal(applied, false, what + ': applyPayload refuses the frame');
  assert.ok(state.manualAlert && state.manualAlert.tier === 'blocking', what + ': applyPayload shows the ordinary read-error alert');
  assert.equal(announceRegion.textContent, 'The local session process did not answer the read. Re-read current state',
    what + ': applyPayload announces the ordinary read-error text');
  assertUnchanged(before, what + ' (applyPayload)');
}

// Every publication path at once: refresh, composer, Re-read and (for plain frames) applyPayload.
async function assertRejectedEverywhere(what, malform, base) {
  await assertRefusedWithoutMutation(what, malform, base);
  await assertRereadFailsCleanly(what, malform, base);
  if (base === plainLanes) await assertApplyPayloadRefuses(what, malform, base);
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

// ---- Repair Cycle 4: the whole declared schema --------------------------------------------------------------------

// Any exception that escapes a publication path (for example a TypeError from the renderer stand-in after an unchecked
// frame was published) is recorded here and must stay empty.
const escaped = [];
const recordEscape = (kind) => (err) => escaped.push(kind + ': ' + ((err && err.stack) || err));
process.on('uncaughtException', recordEscape('uncaughtException'));
process.on('unhandledRejection', recordEscape('unhandledRejection'));

// Removes one column of a compact table: the table then decodes to rows with that member absent.
function dropColumn(table, name) {
  const c = table.$cols.indexOf(name);
  if (c < 0) return false;
  table.$cols.splice(c, 1);
  table.$data.splice(c, 1);
  table.$s = (table.$s || []).filter((i) => i !== c).map((i) => (i > c ? i - 1 : i));
  return true;
}

// Turns a valid array table into a valid table that decodes to a keyed record (distinct new dictionary keys).
function keyTable(body, table) {
  const first = body.$strings.length;
  for (let i = 0; i < table.$n; i++) body.$strings.push('walker-key-' + i);
  table.$keys = Array.from({ length: table.$n }, (_, i) => first + i);
}

const isTable = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value) && Object.prototype.hasOwnProperty.call(value, '$t');

// Finds the first concrete place in a frame for a schema path ('[]' = first list item, '{}' = first keyed value).
// In a compact frame, a path that enters a table stops at the table; the remainder is returned for column edits.
function locate(frame, path) {
  let parent = null;
  let key = null;
  let value = frame;
  for (let i = 0; i < path.length; i++) {
    if (isTable(value)) return { table: value, parent, key, rest: path.slice(i) };
    const segment = path[i];
    if (segment === '[]') {
      if (!Array.isArray(value) || value.length === 0) return null;
      parent = value; key = 0;
    } else if (segment === '{}') {
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length === 0) return null;
      parent = value; key = Object.keys(value)[0];
    } else {
      if (!value || typeof value !== 'object' || Array.isArray(value) || value[segment] === undefined || value[segment] === null) return null;
      parent = value; key = segment;
    }
    value = parent[key];
  }
  return { parent, key, value, table: isTable(value) ? value : null, rest: [] };
}

// Lists every node of the exported schema with its path and whether it is required.
function schemaNodes(node, path, required, parentKind, out) {
  out.push({ path, node, required, parentKind });
  if (node.kind === 'list') schemaNodes(node.item, path.concat('[]'), true, 'list', out);
  else if (node.kind === 'dict') schemaNodes(node.value, path.concat('{}'), true, 'dict', out);
  else if (node.kind === 'record') {
    for (const name of Object.keys(node.fields)) schemaNodes(node.fields[name].node, path.concat(name), node.fields[name].required, 'record', out);
  }
  return out;
}

// The corruptions for one schema node. Each returns false when it cannot be applied to this variant of the frame.
function corruptionsFor(entry) {
  const { node, required, parentKind } = entry;
  const out = [];
  const replace = (label, make) => out.push({ label, apply: (body, at) => {
    if (at.rest.length > 0) return false;
    at.parent[at.key] = make(at.value, body, at);
    return true;
  } });
  // A reply with no view at all never reaches the decoder: the fence/shape gate in fetchMultiStandFrame already treats it
  // as an unanswered read (an ordinary transport failure without the unreadable-lane flag), so the walker only gives
  // the top-level view the wrong-kind corruptions below.
  const topLevelView = entry.path.length === 1 && entry.path[0] === 'view';
  if (required && !topLevelView) replace('null', () => null);
  if (required && parentKind === 'record' && !topLevelView) {
    out.push({ label: 'required member removed', apply: (body, at) => {
      if (at.rest.length === 0) { delete at.parent[at.key]; return true; }
      // A member of the rows of a compact table: drop its column.
      return at.rest.length === 2 && at.rest[0] === '[]' && dropColumn(at.table, at.rest[1]);
    } });
  }
  if (node.kind === 'list') {
    out.push({ label: 'plain object or dictionary', apply: (body, at) => {
      if (at.rest.length > 0) return false;
      if (at.table) { keyTable(body, at.table); return true; }
      at.parent[at.key] = Object.fromEntries(at.value.map((item, i) => ['k' + i, item]));
      return true;
    } });
    replace('string', () => 'corrupt');
    replace('number', () => 7);
  } else if (node.kind === 'record' || node.kind === 'dict') {
    replace('list instead of a record', (value) => [value]);
    replace('string', () => 'corrupt');
    replace('number', () => 7);
  } else if (node.kind === 'string') {
    replace('number instead of text', () => 7);
    replace('object instead of text', () => ({}));
  } else if (node.kind === 'number') {
    replace('text instead of a number', () => '7');
    replace('object instead of a number', () => ({}));
  }
  return out;
}

const schema = api.LANE_FRAME_SCHEMA;
await check('CWB-R4-C10 api.js exports the declared lane-frame schema that the walker enumerates', async () => {
  assert.ok(schema && schema.kind === 'record' && schema.fields && schema.fields.view, 'LANE_FRAME_SCHEMA is exported by api.js');
  assert.equal(typeof api.requireLaneFrame, 'function', 'requireLaneFrame is exported');
});

if (schema && schema.kind === 'record') {
  const entries = schemaNodes(schema, [], true, null, []).filter((e) => e.path.length > 0 && e.node.kind !== 'any');
  const exercised = new Map();
  for (const entry of entries) {
    const name = entry.path.join('.').replace(/\.\[\]/g, '[]').replace(/\.\{\}/g, '{}');
    await check('CWB-R4-W ' + name + ' (' + entry.node.kind + (entry.required ? ', required' : ', optional') + ')', async () => {
      let ran = 0;
      for (const corruption of corruptionsFor(entry)) {
        for (const [variant, base] of [['plain', plainLanes], ['compact', compactLanes]]) {
          // Probe once: can this corruption be applied to this variant of the frame?
          const probe = base();
          const at = locate(probe, entry.path);
          if (!at || !corruption.apply(probe, at)) continue;
          const malform = (body) => {
            const target = locate(body, entry.path);
            if (!target || !corruption.apply(body, target)) throw new Error('corruption no longer applies');
          };
          await assertRejectedEverywhere(name + ' — ' + corruption.label + ' (' + variant + ')', malform, base);
          ran++;
          caseCounts.walker++;
        }
      }
      exercised.set(name, ran);
      assert.ok(ran > 0, name + ': at least one corruption was applied (the fixture covers this schema node)');
    });
  }
  await check('CWB-R4-C11 every schema node was exercised by the walker (fixture and schema cannot drift apart)', async () => {
    const missing = entries.map((e) => e.path.join('.').replace(/\.\[\]/g, '[]').replace(/\.\{\}/g, '{}')).filter((n) => !(exercised.get(n) > 0));
    assert.deepEqual(missing, [], 'schema nodes without a walker case');
    assert.ok(entries.length >= 100, 'the schema declares the whole frame (' + entries.length + ' nodes)');
  });
}

// The named Finding C cases from the Repair Cycle 3 review, each driven through every publication path.
const s4Areas = (b) => b.stage4.areas;
const NAMED = {
  'stage4.areas[].canopy.fallenDeadwood = null (compact)': [compactLanes, (b) => { for (const a of s4Areas(b)) a.canopy.fallenDeadwood = null; }],
  'stage4.areas[].canopy.fallenDeadwood = null (plain)': [plainLanes, (b) => { for (const a of s4Areas(b)) a.canopy.fallenDeadwood = null; }],
  'stage4.areas[].canopy = null on a present Stage 4 area': [compactLanes, (b) => { s4Areas(b)[0].canopy = null; }],
  'stage4.areas[].canopy missing on a present Stage 4 area': [plainLanes, (b) => { delete s4Areas(b)[0].canopy; }],
  'stage4.areas[].trees as a dictionary (compact keyed table)': [compactLanes, (b) => { keyTable(b, s4Areas(b)[0].trees); }],
  'stage4.areas[].trees as a plain object': [plainLanes, (b) => { s4Areas(b)[0].trees = { T1: { treeId: 'T1' } }; }],
  'per-lane scenes as a dictionary (compact keyed table)': [compactLanes, (b) => { keyTable(b, b.scenes['MA-B']); }],
  'per-lane scenes as a plain object': [plainLanes, (b) => { b.scenes['MA-B'] = { T1: { treeId: 'T1' } }; }],
  'scenes without a crown list for a loaded lane': [plainLanes, (b) => { delete b.scenes['MA-B']; }],
  'ecology.areas as a dictionary': [plainLanes, (b) => { b.ecology.areas = { 'MA-B': { areaId: 'MA-B' } }; }],
  'ecology.areas as a plain object (compact frame)': [compactLanes, (b) => { b.ecology.areas = { areaId: 'MA-B' }; }],
  'moisture record missing cellX (compact column dropped)': [compactLanes, (b) => { dropColumn(b.view.areas[0].moistureCells, 'cellX'); }],
  'moisture record missing xm (compact column dropped)': [compactLanes, (b) => { dropColumn(b.view.areas[0].moistureCells, 'xm'); }],
  'moisture record missing every coordinate (plain)': [plainLanes, (b) => {
    for (const k of ['cellX', 'cellZ', 'xm', 'zm', 'sizeM']) delete b.view.areas[0].moistureCells[0][k];
  }],
  'Stage 4 area with neither ground form': [plainLanes, (b) => { delete s4Areas(b)[0].ground; delete s4Areas(b)[0].groundCompact; }],
  'compact ground row of the wrong length': [compactLanes, (b) => { s4Areas(b)[0].groundCompact[0] = GROUND_ROW.slice(0, 11); }],
  'jayWindstorms.fallenStemBearings as a list': [compactLanes, (b) => { b.stage4.jayWindstorms.fallenStemBearings = [90]; }],
};
await check('CWB-R4-C12 the named Finding C cases are refused before publication on every path', async () => {
  for (const [what, [base, malform]] of Object.entries(NAMED)) {
    await assertRejectedEverywhere(what, malform, base);
    caseCounts.named++;
  }
});

await check('CWB-R4-C13 valid frames are still accepted: plain two-area-style frames, absent optional sections, null optional fields', async () => {
  const accepted = async (what, base, adjust) => {
    await loadGoodFrame();
    laneBody = () => { const b = base(); adjust(b); return b; };
    const outcome = await api.refreshMultiStandFrame('MA-B', false, 'test');
    laneBody = compactLanes;
    assert.equal(outcome.kind, 'ok', what + ': accepted by refresh');
    const payload = base();
    adjust(payload);
    state.manualAlert = null;
    assert.equal(api.applyPayload(payload, false), true, what + ': accepted by applyPayload');
    assert.equal(state.manualAlert, null, what + ': no alert');
    assert.ok(Array.isArray(state.view.areas[0].trees), what + ': published');
  };
  await accepted('plain frame', plainLanes, () => {});
  await accepted('compact frame', compactLanes, () => {});
  await accepted('no scenes, Stage 4 or ecology', plainLanes, (b) => { delete b.scenes; delete b.stage4; delete b.ecology; });
  await accepted('null Stage 4 and ecology (read-out unavailable)', compactLanes, (b) => { b.stage4 = null; b.ecology = null; });
  await accepted('optional members absent', plainLanes, (b) => {
    const lane = b.view.areas[0];
    delete lane.label; delete lane.cropTreeIds; delete lane.moistureCells;
    delete b.view.approved; delete b.view.annualHistory;
    delete b.stage4.jayWindstorms; delete b.stage4.deadwoodLifecycle; delete b.stage4.areas[0].summary;
    delete b.stage4.areas[0].groundCompact;
    for (const k of ['models', 'approvedClear', 'approvedPlanting', 'pendingClear', 'pendingPlanting', 'planted', 'shelters', 'patches',
      'pruneStatusByTreeId', 'speciesByTreeId', 'scotsPine', 'birchAlder']) delete b.ecology[k];
    delete b.stage4.areas[0].canopy.fallenDeadwood[0].life;
  });
  await accepted('optional members null', plainLanes, (b) => { b.view.approved = null; b.view.areas[0].moistureCells = null; b.ecology.scotsPine = null; });
  await accepted('empty lists', plainLanes, (b) => {
    b.view.areas[0].moistureCells = []; b.stage4.areas[0].canopy.fallenDeadwood = []; b.ecology.areas = []; b.ecology.cellsCompact = [];
  });
});

await check('CWB-R4-C14 Re-read clears busy in its finally block even when the renderer throws unexpectedly', async () => {
  await loadGoodFrame();
  renderThrowsOnce = true;
  let threw = null;
  try {
    await commands.reread(false);
  } catch (err) {
    threw = err;
  } finally {
    renderThrowsOnce = false;
  }
  assert.ok(threw instanceof TypeError, 'the unexpected renderer exception reached the caller (not swallowed)');
  assert.equal(state.busy, false, 'state.busy is cleared by the finally backstop');
  // A later Re-read works normally (busy is not stranded).
  state.manualAlert = null;
  await commands.reread(false);
  assert.equal(state.busy, false, 'a later re-read completes');
  assert.equal(state.manualAlert, null, 'and shows no alert');
});

await check('CWB-R4-C15 zero uncaught exceptions or unhandled rejections escaped during the whole run', async () => {
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(escaped, [], 'escaped exceptions');
});

console.log('compact-frame: ' + passed + ' passed, ' + failures + ' failed' + (skipped ? ', ' + skipped + ' skipped' : '') +
  '; walker corruption cases ' + caseCounts.walker + ', named cases ' + caseCounts.named);
console.log(failures === 0
  ? 'compact-frame: all checks passed' + (skipped ? ' (' + skipped + ' skipped)' : '')
  : 'compact-frame: ' + failures + ' check(s) failed' + (skipped ? ' (' + skipped + ' skipped)' : ''));
process.exit(failures === 0 ? 0 : 1);
