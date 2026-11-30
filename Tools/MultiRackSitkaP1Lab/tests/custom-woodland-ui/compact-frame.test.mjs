// Custom woodland builder Part 2, Repair Cycle 2, finding C: a malformed compact lane table must never change UI state.
// Runs under plain Linux node with no packages: node tests/custom-woodland-ui/compact-frame.test.mjs
// It imports the real browser modules (api.js, store.js), stubs only fetch and the few DOM handles applyPayload touches,
// and drives the real refreshMultiStandFrame / applyComposedStandFrame paths.
import assert from 'node:assert/strict';

const domNode = () => ({ open: false, textContent: '', getAttribute: () => null, classList: { add() {}, remove() {} } });
globalThis.window = { innerWidth: 1920, innerHeight: 1080, setTimeout: () => 0, clearTimeout() {} };
globalThis.document = { getElementById: () => domNode(), documentElement: domNode() };

const api = await import('../../src/Ui/multi/api.js');
const store = await import('../../src/Ui/multi/store.js');
const { state, hooks } = store;
for (const name of Object.keys(hooks)) hooks[name] = () => null;

const fence = { sessionId: 's-1', source: { ecologicalYear: 1, annualRevision: 2, workRevision: 3 }, planStateRevision: 4 };
const overviewAreas = ['MA-A', 'MA-B', 'MA-C', 'MA-D', 'MA-E'].map((areaId) => ({ areaId, label: areaId }));

// A compact lane frame in the server's table format: eight trees in one table, a run column and a string column.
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
        polygon: [{ xm: 0, zm: 0 }, { xm: 10, zm: 0 }, { xm: 10, zm: 10 }],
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

await check('CWB-R2-C0 a valid compact lane frame decodes and publishes the overview and lanes', async () => {
  await loadGoodFrame();
  assert.equal(state.standOverview.areas.length, 5, 'overview published');
  const trees = state.view.areas[0].trees;
  assert.ok(Array.isArray(trees) && trees.length === 8, 'eight trees decoded');
  assert.deepEqual(trees[0], { treeId: 'T1', species: 'sitka', heightM: 4.5 }, 'first tree decoded');
  assert.deepEqual(trees.map((t) => t.species), ['sitka', 'sitka', 'sitka', 'sitka', 'sitka', 'oak', 'oak', 'oak'], 'runs and strings');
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

console.log(failures === 0 ? 'compact-frame: all checks passed' : 'compact-frame: ' + failures + ' check(s) failed');
process.exit(failures === 0 ? 0 : 1);
