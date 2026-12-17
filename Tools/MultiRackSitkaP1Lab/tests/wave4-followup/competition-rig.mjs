import assert from 'node:assert/strict';
import { reread } from '../../src/Ui/multi/commands.js';
import { clearCompetition, competitionTag, reconcileDrafts, refreshCompetition } from '../../src/Ui/multi/panels/fell-draft.js';
import { hooks, state } from '../../src/Ui/multi/store.js';

// A one-rack woodland behind a fake server that checks the plan-state revision like the real one. A competition read reaches
// it a little after an edit sent at the same moment, which is the order that gave the unexpected 409s in the browser.
export function competitionRaceRig(t) {
  const node = () => ({
    children: [], childNodes: [], parentElement: {}, value: '', checked: false, hidden: false, disabled: false, open: false, textContent: '', dataset: {}, style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    append() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {}, addEventListener() {}, focus() {}, scrollIntoView() {},
    getAttribute: () => null, hasAttribute: () => false, querySelector: () => null, querySelectorAll: () => [], closest: () => null,
    contains: () => false, getClientRects: () => [],
  });
  const saved = { state: { ...state }, hooks: { ...hooks } };
  for (const name of ['Node', 'window', 'document', 'fetch']) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => { if (before) Object.defineProperty(globalThis, name, before); else delete globalThis[name]; });
  }
  t.after(() => { Object.assign(state, saved.state); Object.assign(hooks, saved.hooks); });
  const nodes = new Map();
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('Node', class {});
  set('window', { innerWidth: 1280, innerHeight: 720, setTimeout: () => 0, clearTimeout() {} });
  set('document', {
    getElementById: (id) => { if (!nodes.has(id)) nodes.set(id, node()); return nodes.get(id); },
    createElement: node, createElementNS: node, createTextNode: node, documentElement: node(), body: node(), activeElement: null,
    querySelector: () => null, querySelectorAll: () => [],
  });

  const server = { revision: 10, pending: [], planting: [], approved: null, fail: null, log: [], refusedReads: 0, queueDuringRead: 0 };
  const view = () => ({
    sessionId: 's1', source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, areaIds: ['MA-A'] }, planStateRevision: server.revision,
    pending: server.pending.slice(), approved: server.approved, events: [], annualHistory: [],
    areas: [{
      areaId: 'MA-A', label: 'A', polygon: [{ xm: 0, zm: 0 }, { xm: 10, zm: 0 }, { xm: 10, zm: 10 }],
      extent: { minXM: 0, minZM: 0, sideM: 10, areaHa: 0.01 }, stand: { livingCount: 4 }, cropTreeIds: ['T1'], habitatTreeIds: [],
      trees: ['T1', 'T2', 'T3', 'T4'].map((treeId) => ({ treeId, isLiving: true })),
    }],
  });
  const frame = () => ({
    view: view(),
    scenes: { 'MA-A': ['T1', 'T2', 'T3', 'T4'].map((treeId, i) => ({ treeId, u: i, v: i, radiusM: 1, paintOrder: i, status: 'Living' })) },
    ecology: {
      areas: [{ areaId: 'MA-A' }], cellsCompact: [], approvedClear: [], approvedPlanting: [], pendingClear: [],
      pendingPlanting: server.planting.slice(), planted: [], shelters: [], patches: [],
    },
  });
  const reply = (status, body) => ({ status, json: async () => structuredClone(body) });
  const refuse = (code) => reply(409, { ...frame(), refusal: { code, message: code } });
  set('fetch', async (path, init) => {
    if (path === 'api/multi/view') return reply(200, frame());
    const body = JSON.parse(init.body);
    const name = path.replace('api/multi/', '');
    server.log.push(name);
    if (name === 'competition') {
      if (state.queueRunning) server.queueDuringRead += 1;
      await new Promise((done) => setTimeout(done, 2));
    }
    if (body.fence.planStateRevision !== server.revision) {
      if (name === 'competition') server.refusedReads += 1;
      return refuse('StaleFence');
    }
    if (name === 'competition') {
      return reply(200, { view: view(), areaId: body.areaId, competition: { targetTreeId: body.treeId, readAtRevision: server.revision, topFive: [], neighbours: [] } });
    }
    const fail = server.fail && server.fail.path === name && (!server.fail.treeId || server.fail.treeId === body.treeId) ? server.fail.kind : null;
    if (fail === 'refused') return refuse('TestRefusal');
    if (fail === 'guard') return reply(400, { error: { code: 'TestGuard', message: 'TestGuard' } });
    server.revision += 1;
    if (name === 'plan/cancel') { server.approved = null; server.pending = []; }
    else if (name === 'pending/add') server.pending.push({ areaId: body.areaId, treeId: body.treeId });
    else server.planting.push({ orderId: 'P' + server.revision, kind: name === 'plant/add' ? 'Plant' : 'Shelter', areaId: body.areaId, u: 1, v: 1 });
    if (fail === 'budget') return reply(503, { code: 'MultiViewPayloadBudgetExceeded' });
    if (fail === 'lost') throw new Error('connection lost');
    return reply(200, fail === 'unreadable' ? { ...frame(), view: { ...view(), areas: null } } : frame());
  });

  for (const name of Object.keys(hooks)) hooks[name] = () => null;
  Object.assign(hooks, { clearCompetition, competitionTag, reconcileDrafts, refreshCompetition });
  const settle = () => new Promise((done) => setTimeout(done, 25));

  // Runs one queue from a settled page with a current reading of T1, and returns what the server saw.
  async function run(start, { approved = null, fail = null } = {}) {
    Object.assign(server, { revision: server.revision + 10, pending: [], planting: [], approved, fail: null });
    const first = frame();
    Object.assign(state, {
      view: first.view, scenes: first.scenes, ecology: first.ecology, stage4: null, standOverview: null, areaId: 'MA-A', economyEnabled: false, economy: null,
      selected: { 'MA-A': 'T1' }, drafts: {}, busy: false, batch: null, queueRunning: false, lock: null, inspection: null,
      competition: null, competitionTag: null, competitionTarget: { areaId: 'MA-A', treeId: 'T1' },
      plantDraft: { areaId: 'MA-A', xM: 1, zM: 1 },
    });
    await refreshCompetition();
    assert.equal(state.competition.report.readAtRevision, server.revision, 'rig: the reading is current before the queue starts');
    Object.assign(server, { fail, log: [], refusedReads: 0, queueDuringRead: 0 });
    await start();
    await settle();
    const seen = {
      edits: server.log.filter((name) => name !== 'competition'),
      reads: server.log.filter((name) => name === 'competition').length,
      duringQueue: server.queueDuringRead, refused: server.refusedReads,
      current: Boolean(state.competition) && state.competition.report.readAtRevision === server.revision && state.competitionTag === competitionTag(),
      locked: state.lock !== null, released: !state.queueRunning && !state.busy,
    };
    // Where the queue leaves the reading to the alert's Re-read, that Re-read brings it back with one accepted read.
    if (!seen.current) {
      server.log = [];
      await reread(false);
      await settle();
      assert.deepEqual([server.log, server.refusedReads - seen.refused], [['competition'], 0], 'Re-read asks for one current reading');
      assert.equal(state.competition.report.readAtRevision, server.revision, 'Re-read restores the reading');
    }
    return seen;
  }
  return run;
}
