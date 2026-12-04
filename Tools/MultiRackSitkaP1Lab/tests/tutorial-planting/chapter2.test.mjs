// Chapter 2 (Bringing On the Next Generation) targeted test suite.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/tutorial-planting/chapter2.test.mjs
//
// This checks the lesson data, its registration, the read-only checks it depends on and, through the REAL tutorial runner
// with a small DOM stand-in and a fake fenced stand service, the two rack-switch regressions of the independent G2 review
// (planting evidence must cover the whole woodland, never just the racks on display). It does NOT run a browser, the C# UI
// server or the simulation; a rendered, engine-backed playthrough remains a separate qualification gate.
//
// Replay mode: CHAPTER2_REGRESSIONS_ONLY=1 runs only the two regression cases, using nothing but exports that already
// existed before the whole-woodland repair, so the same file can be pointed at an older checkout (see the R2 handoff).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSONS, isStartable, lessonById } from '../../src/Ui/multi/tutorial/curriculum.js';
import * as checksModule from '../../src/Ui/multi/tutorial/checks.js';
import { hooks, state } from '../../src/Ui/multi/store.js';

const { CHECKS, captureBaseline, evaluateCheck, isCheckable, progressFigures } = checksModule;
// Added by the whole-woodland repair; absent (undefined) on an older checkout, where only the replay cases run.
const { buildWholeWoodlandEvidence, completedPlantedBaseline, evidenceMatchesView, rackIdsOf } = checksModule;

const REGRESSIONS_ONLY = process.env.CHAPTER2_REGRESSIONS_ONLY === '1';
let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };

const EXPECTED_STEPS = ['regen-lens', 'inspect-gap', 'choose-planting', 'review-plant-plan', 'advance-regen',
  'inspect-young-trees', 'chapter2-complete'];
const MAX_PROMPT = 55;
const RACKS = ['MA-A', 'MA-B', 'MA-C'];

function staticSuite() {
  // ---- 1. lesson data and copy rules -----------------------------------------------------------------------------------

  assert.equal(LESSON.lessonId, '02-bringing-on-next-generation');
  assert.equal(LESSON.schemaVersion, 1);
  assert.equal(LESSON.availability, 'available');
  assert.ok(LESSON.title.includes('Chapter 2'));
  ok('lesson identity, schema and availability');

  assert.equal(LESSON.steps.length, 7);
  assert.deepEqual(LESSON.steps.map((step) => step.id), EXPECTED_STEPS);
  ok('exactly seven steps in the agreed order');

  for (const step of LESSON.steps) {
    assert.equal(typeof step.prompt, 'string');
    assert.ok(step.prompt.length > 0, step.id + ' has a prompt');
    assert.ok(step.prompt.length <= MAX_PROMPT, step.id + ' prompt is <= ' + MAX_PROMPT + ' characters: ' + step.prompt);
    for (const field of ['note', 'how', 'why']) {
      assert.equal(typeof step[field], 'string', step.id + ' has ' + field);
      assert.ok(step[field].trim().length > 0, step.id + ' ' + field + ' is not empty');
    }
    assert.ok(['read', 'action'].includes(step.kind), step.id + ' has a known kind');
    assert.ok(!/correct spot/i.test(step.prompt), step.id + ' does not grade a single correct spot');
    assert.ok(!/\bSPEC-|\bTUT-|https?:\/\/|§/.test(step.prompt + step.note + step.how + step.why),
      step.id + ' avoids internal tags and citations');
  }
  ok('every step has complete plain-language copy and a short top-bar prompt');

  assert.deepEqual(LESSON.steps.map((step) => step.kind),
    ['read', 'read', 'action', 'action', 'action', 'read', 'read']);
  ok('step kinds: reading, planning, executing and advancing are actions');

  // Chapter 2 must never replace the player's woodland or hide the controls it asks them to use.
  assert.equal('starter' in LESSON, false);
  ok('no starter recipe: starting Chapter 2 keeps the current woodland');
  assert.equal('simplify' in LESSON, false);
  ok('no simplify flag: Regeneration, Plant and Spot Clear controls stay visible');

  // ---- 2. registration and check wiring --------------------------------------------------------------------------------

  assert.equal(lessonById(LESSON.lessonId), LESSON);
  assert.equal(isStartable(LESSON), true);
  const chapter2 = LESSONS.filter((lesson) => lesson.lessonId === LESSON.lessonId);
  assert.equal(chapter2.length, 1);
  assert.equal(LESSONS.some((lesson) => lesson.lessonId === '02-next-generation'), false);
  ok('registered once and startable under its new lesson id');

  for (const step of LESSON.steps) {
    if (!step.check) continue;
    assert.equal(isCheckable(step.check), true, step.id + ' check is known');
  }
  const choose = LESSON.steps.find((step) => step.id === 'choose-planting');
  const review = LESSON.steps.find((step) => step.id === 'review-plant-plan');
  const advance = LESSON.steps.find((step) => step.id === 'advance-regen');
  assert.equal(choose.check.id, 'broadleafPlantQueued');
  assert.equal(review.check.id, 'plantingCompletedSinceBaseline');
  assert.equal(review.baselineFrom, 'choose-planting');
  assert.equal(review.progress.kind, 'plantExecution');
  assert.equal(advance.check.id, 'yearReachedReviewTarget');
  ok('planting, execution and review checks use engine-backed check ids');

  // ---- 3. check behaviour on synthetic engine snapshots ----------------------------------------------------------------

  const viewOf = (over = {}) => ({
    sessionId: 'session-a',
    planStateRevision: 0,
    source: { ecologicalYear: 40, annualRevision: 1, workRevision: 3, areaIds: RACKS.join(',') },
    areas: [],
    woodlandSummary: { cropTreeCount: 0 },
    pending: [],
    approved: null,
    events: [],
    ...over,
  });
  const juvenile = (over = {}) => ({ juvenileId: 'PJ0001', areaId: 'MA-A', speciesId: 'sessile-oak', isActive: true, ...over });
  // What the runner's whole-woodland read produces for a view: one fenced lane read per rack, combined.
  const evidenceFor = (view, planted) => {
    const rackIds = rackIdsOf(view);
    const reads = rackIds.map((laneId) => ({
      laneId,
      payload: { fence: { sessionId: view.sessionId, source: view.source, planStateRevision: view.planStateRevision },
        ecology: { planted: planted.filter((row) => row.areaId === laneId) } },
    }));
    return buildWholeWoodlandEvidence(rackIds, reads);
  };
  // planted === undefined: no whole-woodland evidence for the frame (not read yet, or the read failed).
  const snapshotOf = (ecology, over = {}, planted = undefined) => {
    const view = viewOf(over);
    return { view, ecology, wholeWoodland: planted === undefined ? null : evidenceFor(view, planted), economyEnabled: true,
      economy: null, recipe: null, reviewPreview: null };
  };

  // broadleafPlantQueued: only a pending or approved Plant order for oak or beech counts.
  assert.equal(CHECKS.broadleafPlantQueued(snapshotOf(null), null, null), false);
  assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [], approvedPlanting: [] }), null, null), false);
  assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [{ kind: 'Plant', speciesId: 'sessile-oak' }] }), null, null), true);
  assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ approvedPlanting: [{ kind: 'Plant', speciesId: 'beech' }] }), null, null), true);
  assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [{ kind: 'Plant', speciesId: 'scots-pine' }] }), null, null), false);
  assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [{ kind: 'Shelter' }, { kind: 'SpotClear' }] }), null, null), false);
  ok('broadleafPlantQueued accepts queued oak/beech and rejects other species and non-plant orders');

  // plantingCompletedSinceBaseline: execution evidence only, read from the whole woodland.
  const stepBaseline = { sessionId: 'session-a', workRevision: 3, annualRevision: 1, year: 40, plantedIds: [] };
  const NO_ORDERS = { pendingPlanting: [], approvedPlanting: [] };
  const at4 = { source: { ecologicalYear: 40, annualRevision: 1, workRevision: 4, areaIds: RACKS.join(',') } };
  const executed = (over = {}, planted = [juvenile()]) => snapshotOf(NO_ORDERS, { ...at4, ...over }, planted);

  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, stepBaseline), true);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, null), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf(NO_ORDERS, {}, [juvenile()]), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ pendingPlanting: [{ kind: 'Plant', speciesId: 'sessile-oak' }], approvedPlanting: [] },
    at4, [juvenile()]), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ pendingPlanting: [], approvedPlanting: [{ kind: 'Plant', speciesId: 'beech' }] },
    at4, [juvenile()]), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, { ...stepBaseline, plantedIds: ['PJ0001'] }), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed({}, [juvenile({ isActive: false })]), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed({}, [juvenile({ speciesId: 'scots-pine' })]), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf(null, at4, [juvenile()]), null, stepBaseline), false);
  ok('plantingCompletedSinceBaseline accepts a real new sapling and rejects stale, pending, removed or non-broadleaf cases');

  // Missing or incomplete evidence is never read as "no saplings" (nor as "no saplings before").
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf(NO_ORDERS, at4), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, { ...stepBaseline, plantedIds: null }), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, { ...stepBaseline, plantedIds: undefined }), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ planted: [juvenile()] }, at4), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ pendingPlanting: [] }, at4, [juvenile()]), null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ approvedPlanting: [] }, at4, [juvenile()]), null, stepBaseline), false);
  const staleEvidence = { ...snapshotOf(NO_ORDERS, at4, [juvenile()]), wholeWoodland: evidenceFor(viewOf(), [juvenile()]) };
  assert.equal(CHECKS.plantingCompletedSinceBaseline(staleEvidence, null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline({ ...executed(), wholeWoodland: { ...executed().wholeWoodland, workRevision: 9 } }, null, stepBaseline), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline({ ...executed(), view: { ...executed().view, sessionId: 'session-b' } }, null, stepBaseline), false);
  // The displayed racks' own planted list never counts, even when it shows a brand-new sapling.
  assert.equal(CHECKS.plantingCompletedSinceBaseline({ ...snapshotOf({ ...NO_ORDERS, planted: [juvenile({ juvenileId: 'PJ0009' })] }, at4, []) }, null, stepBaseline), false);
  ok('missing, stale or incomplete whole-woodland evidence fails closed and the displayed frame never decides');

  // buildWholeWoodlandEvidence: every rack, one consistent fence, a real planted list on each reply.
  const view3 = viewOf();
  const laneRead = (laneId, planted = [], over = {}) => ({ laneId,
    payload: { fence: { sessionId: 'session-a', source: view3.source, planStateRevision: 0 }, ecology: { planted }, ...over } });
  const allReads = () => RACKS.map((id) => laneRead(id));
  assert.deepEqual(rackIdsOf(view3), RACKS);
  assert.equal(rackIdsOf({ source: { areaIds: 'MA-A,MA-A' } }), null);
  assert.equal(rackIdsOf({ source: {} }), null);
  assert.ok(buildWholeWoodlandEvidence(RACKS, allReads()));
  assert.equal(buildWholeWoodlandEvidence(RACKS, allReads().slice(1)), null, 'a rack not read');
  assert.equal(buildWholeWoodlandEvidence(RACKS, [allReads()[0], allReads()[0], allReads()[2]]), null, 'a rack read twice');
  assert.equal(buildWholeWoodlandEvidence(RACKS, [laneRead('MA-A'), laneRead('MA-B'), laneRead('MA-C', [], { ecology: null })]), null, 'no ecology block');
  assert.equal(buildWholeWoodlandEvidence(RACKS, [laneRead('MA-A'), laneRead('MA-B'), laneRead('MA-C', [], { ecology: {} })]), null, 'planted is not a list');
  assert.equal(buildWholeWoodlandEvidence(RACKS, [laneRead('MA-A'), laneRead('MA-B', [juvenile()]), laneRead('MA-C')]), null, 'juvenile from another rack');
  const moved = laneRead('MA-C', [], { fence: { sessionId: 'session-a', source: { ...view3.source, workRevision: 4 }, planStateRevision: 0 } });
  assert.equal(buildWholeWoodlandEvidence(RACKS, [laneRead('MA-A'), laneRead('MA-B'), moved]), null, 'a rack read at another revision');
  assert.equal(evidenceMatchesView(buildWholeWoodlandEvidence(RACKS, allReads()), view3), true);
  assert.equal(evidenceMatchesView(buildWholeWoodlandEvidence(RACKS, allReads()), viewOf({ source: { ...view3.source, workRevision: 4 } })), false);
  ok('whole-woodland evidence is built only from a complete, same-fence read of every rack');

  // captureBaseline records the engine facts Chapter 2 needs; planted IDs only from whole-woodland evidence.
  const captured = captureBaseline(snapshotOf({ planted: [] }, {}, [juvenile(), juvenile({ juvenileId: 'PJ0002', areaId: 'MA-C', speciesId: 'beech' })]));
  assert.deepEqual(captured.plantedIds, ['PJ0001', 'PJ0002']);
  assert.equal(captured.workRevision, 3);
  assert.equal(captured.annualRevision, 1);
  assert.equal(captured.year, 40);
  assert.equal(captureBaseline(snapshotOf(null)).plantedIds, null, 'no evidence yet is null, not an empty list');
  assert.deepEqual(captureBaseline(snapshotOf(null, {}, [])).plantedIds, []);
  // A baseline taken before the read arrived is completed only from evidence for that same woodland state.
  const open = captureBaseline(snapshotOf(NO_ORDERS));
  assert.deepEqual(completedPlantedBaseline(open, snapshotOf(NO_ORDERS, {}, [juvenile()])), ['PJ0001']);
  assert.equal(completedPlantedBaseline(open, snapshotOf(NO_ORDERS, at4, [juvenile()])), null, 'work executed since the baseline');
  assert.equal(completedPlantedBaseline(open, snapshotOf(NO_ORDERS)), null, 'no evidence');
  assert.equal(completedPlantedBaseline(captured, snapshotOf(NO_ORDERS, {}, [])), null, 'an already complete baseline is never overwritten');
  ok('captureBaseline records whole-woodland planted IDs, work revision and year; an unread baseline stays null');

  // Live progress for the execution step.
  const waiting = progressFigures('plantExecution',
    snapshotOf({ pendingPlanting: [{ kind: 'Plant' }, { kind: 'SpotClear' }], approvedPlanting: [] }, {}, []), stepBaseline, null);
  assert.deepEqual(waiting, { waiting: 2, executed: false });
  const done = progressFigures('plantExecution', executed(), stepBaseline, null);
  assert.deepEqual(done, { waiting: 0, executed: true });
  assert.equal(progressFigures('plantExecution', snapshotOf(null), stepBaseline, null), null);
  assert.equal(progressFigures('plantExecution', snapshotOf({ pendingPlanting: [] }), stepBaseline, null), null);
  ok('plantExecution progress counts planting orders and reports execution');

  // The chapter's own check specs, evaluated exactly as the runner evaluates them.
  assert.equal(evaluateCheck(choose.check, snapshotOf({ pendingPlanting: [] }), null), false);
  assert.equal(evaluateCheck(choose.check, snapshotOf({ pendingPlanting: [{ kind: 'Plant', speciesId: 'beech' }] }), null), true);
  assert.equal(evaluateCheck(review.check, executed(), stepBaseline), true);
  assert.equal(evaluateCheck(advance.check, snapshotOf(null, { source: { ecologicalYear: 45, annualRevision: 2, workRevision: 4 } }),
    { reviewTargetYear: 45 }), true);
  assert.equal(evaluateCheck(advance.check, snapshotOf(null, { source: { ecologicalYear: 41, annualRevision: 2, workRevision: 4 } }),
    { reviewTargetYear: 45 }), false);
  ok('the chapter check specs pass only on the intended engine state');

  // ---- 4. tutorial plumbing (structural) -------------------------------------------------------------------------------
  // The checks read snapshot.ecology (orders) and snapshot.wholeWoodland (saplings), so the runner must pass both through;
  // the progress line has its own chrome string.
  const runner = readFileSync(new URL('../../src/Ui/multi/tutorial/runner.js', import.meta.url), 'utf8');
  assert.ok(runner.includes('ecology: st.ecology'), 'runner snapshot includes ecology');
  assert.ok(runner.includes('wholeWoodland: wholeEvidenceOf(st.view)'), 'runner snapshot includes the whole-woodland evidence');
  assert.ok(runner.includes("step.progress.kind === 'plantExecution'"), 'runner renders the plantExecution progress');
  assert.ok(runner.includes('CHROME.progressPlantWaiting'), 'runner uses the planting-specific progress wording');
  const curriculum = readFileSync(new URL('../../src/Ui/multi/tutorial/curriculum.js', import.meta.url), 'utf8');
  assert.ok(curriculum.includes("./lessons/02-next-generation.js"), 'curriculum imports the registered chapter module');
  // The module must also be served: the UI route table and the embedded-resource list are explicit, so a lesson file that is
  // not registered there would 404 in a browser even though a Node import works.
  const routes = readFileSync(new URL('../../src/Ui/MultiRoutes.cs', import.meta.url), 'utf8');
  const csproj = readFileSync(new URL('../../src/Ui/SitkaP1.Ui.csproj', import.meta.url), 'utf8');
  assert.ok(routes.includes('multi/tutorial/lessons/02-next-generation.js'), 'route table serves the chapter module');
  assert.ok(csproj.includes('multi/tutorial/lessons/02-next-generation.js'), 'csproj embeds the chapter module');
  ok('runner, curriculum and the served-module registration are wired');
}

// ---- 5. rack-switch regressions through the real runner ------------------------------------------------------------------
// A DOM stand-in just big enough for tutorial/runner.js, plus a fake woodland whose lane reads follow the real server's
// rules (api/multi/stand?lanes=…: one fence, ecology.planted filtered to the lanes asked for, whole-stand order lists, a
// stale fence refused with 409). The page publishes frames the way main.js does: view + ecology of the DISPLAYED racks only.

class FakeNode {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase();
    this.attrs = new Map();
    this.children = [];
    this.listeners = new Map();
    this.hidden = false;
    this.open = false;
    this.textContent = '';
    this.style = {};
    this.dataset = {};
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  get childElementCount() { return this.children.length; }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  removeAttribute(name) { this.attrs.delete(name); }
  hasAttribute(name) { return this.attrs.has(name); }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = nodes; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  addEventListener(type, handler) { this.listeners.set(type, (this.listeners.get(type) || []).concat(handler)); }
  removeEventListener() {}
  focus() {}
  scrollIntoView() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
}

function findNode(root, test) {
  if (!(root instanceof FakeNode)) return null;
  if (test(root)) return root;
  for (const child of root.children) {
    const found = findNode(child, test);
    if (found) return found;
  }
  return null;
}

function installBrowserStandIn() {
  const nodes = new Map();
  const memory = new Map();
  const timers = [];
  const rafQueue = [];
  const clock = { now: 1_000_000 };
  globalThis.Node = FakeNode;
  globalThis.CSS = { escape: (value) => String(value) };
  globalThis.document = {
    body: new FakeNode('body'),
    documentElement: new FakeNode('html'),
    getElementById(id) { if (!nodes.has(id)) { const node = new FakeNode('div'); node.setAttribute('id', id); nodes.set(id, node); } return nodes.get(id); },
    createElement: (tag) => new FakeNode(tag),
    createElementNS: (ns, tag) => new FakeNode(tag),
    createTextNode: (text) => String(text),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  globalThis.window = {
    innerWidth: 1400,
    localStorage: { getItem: (key) => (memory.has(key) ? memory.get(key) : null), setItem: (key, value) => { memory.set(key, String(value)); }, removeItem: (key) => { memory.delete(key); } },
    requestAnimationFrame: (callback) => { rafQueue.push(callback); return rafQueue.length; },
    setTimeout: (callback, ms) => { timers.push({ callback, due: clock.now + ms }); return timers.length; },
  };
  Date.now = () => clock.now;
  return { nodes, memory, timers, rafQueue, clock };
}

const STORAGE_KEY = 'ccf.multi.tutorial.v1';

function makeWorld() {
  const world = {
    sessionId: 'session-reg',
    year: 40,
    annualRevision: 1,
    workRevision: 3,
    planStateRevision: 0,
    pending: [],
    approved: [],
    planted: [{ juvenileId: 'PJ0001', areaId: 'MA-A', speciesId: 'sessile-oak', isActive: true }], // an older oak on rack A
    nextJuvenile: 2,
    reads: [], // {lane, workRevision}
    failNext: new Set(), // lane ids whose next read is answered with HTTP 503
    inFlight: 0,
  };
  world.source = () => ({ ecologicalYear: world.year, annualRevision: world.annualRevision, workRevision: world.workRevision, areaIds: RACKS.join(',') });
  world.fence = () => ({ sessionId: world.sessionId, source: world.source(), planStateRevision: world.planStateRevision });
  world.ecologyFor = (lanes) => ({
    planted: world.planted.filter((row) => lanes.includes(row.areaId)).map((row) => ({ ...row })),
    shelters: [], patches: [],
    pendingPlanting: world.pending.map((order) => ({ ...order })), // whole-stand, never rack-filtered (MultiApi.Stand.cs)
    approvedPlanting: world.approved.map((order) => ({ ...order })),
  });
  // The frame the page holds: only the displayed racks' saplings, the engine's whole-stand source token and order lists.
  world.frame = (shown) => ({
    view: { ...world.fence(), areas: shown.map((areaId) => ({ areaId, cropTreeIds: [], trees: [] })), woodlandSummary: { cropTreeCount: 0, livingCount: 0 },
      pending: [], approved: null, events: [], experiment: { experimentId: 'x', manifestContentHash: 'h' } },
    ecology: world.ecologyFor(shown),
  });
  world.queue = (kind, areaId, speciesId) => { world.pending.push({ orderId: 'O' + (world.pending.length + world.approved.length + 1), kind, areaId, ...(speciesId ? { speciesId } : {}) }); world.planStateRevision++; };
  world.cancel = () => { world.pending = []; world.approved = []; world.planStateRevision++; };
  world.approve = () => { world.approved = world.approved.concat(world.pending); world.pending = []; world.planStateRevision++; };
  world.execute = () => {
    for (const order of world.approved) {
      if (order.kind === 'Plant') {
        world.planted.push({ juvenileId: 'PJ' + String(world.nextJuvenile++).padStart(4, '0'), areaId: order.areaId, speciesId: order.speciesId, isActive: true });
      }
    }
    world.approved = [];
    world.workRevision++;
    world.planStateRevision++;
  };
  world.fetch = async (url) => {
    world.inFlight++;
    try {
      await Promise.resolve();
      const query = new URL(String(url), 'http://stand.test/').searchParams;
      const lane = query.get('lanes');
      const fence = world.fence();
      const stale = query.get('sessionId') !== fence.sessionId || query.get('planStateRevision') !== String(fence.planStateRevision) ||
        query.get('ecologicalYear') !== String(fence.source.ecologicalYear) || query.get('annualRevision') !== String(fence.source.annualRevision) ||
        query.get('workRevision') !== String(fence.source.workRevision);
      if (stale) return { status: 409, json: async () => ({ fence, refusal: { code: 'PlayerSourceStale' } }) };
      if (world.failNext.delete(lane)) return { status: 503, json: async () => ({ code: 'MultiViewPayloadBudgetExceeded' }) };
      world.reads.push({ lane, workRevision: world.workRevision });
      return { status: 200, json: async () => ({ fence, requestedLanes: [lane], view: { areas: [] }, ecology: world.ecologyFor([lane]) }) };
    } finally {
      world.inFlight--;
    }
  };
  return world;
}

// A fresh runner instance per case (module-level runner state starts empty); every other module is shared.
async function startCase(label) {
  const browser = installBrowserStandIn();
  const world = makeWorld();
  globalThis.fetch = world.fetch;
  browser.memory.set(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, opening: 'none', activeLessonId: LESSON.lessonId, lessons: {}, simplifyOverride: false }));
  const runner = await import('../../src/Ui/multi/tutorial/runner.js?case=' + encodeURIComponent(label));
  Object.assign(state, { economyEnabled: true, economy: null, recipe: null, reviewPreview: null, competition: null, scenes: {}, standOverview: null });
  const ctx = { world, browser, runner, shown: ['MA-A'] };
  const publish = () => { const frame = world.frame(ctx.shown); state.view = frame.view; state.ecology = frame.ecology; };
  ctx.render = () => { publish(); runner.tutorialAfterRender(state); };
  hooks.renderAll = ctx.render;
  // Lets queued renders and in-flight reads finish, the way the page's event loop would. Timers wait for runTimers().
  ctx.settle = async () => {
    for (let quiet = 0; quiet < 3;) {
      await new Promise((resolve) => setImmediate(resolve));
      const queued = browser.rafQueue.splice(0);
      for (const callback of queued) callback();
      quiet = queued.length === 0 && world.inFlight === 0 ? quiet + 1 : 0;
    }
  };
  ctx.runTimers = async (ms) => {
    browser.clock.now += ms;
    const due = browser.timers.filter((timer) => timer.due <= browser.clock.now);
    browser.timers.splice(0, browser.timers.length, ...browser.timers.filter((timer) => !due.includes(timer)));
    for (const timer of due) timer.callback();
    await ctx.settle();
  };
  ctx.show = async (racks) => { ctx.shown = racks; ctx.render(); await ctx.settle(); };
  ctx.step = () => {
    const card = findNode(globalThis.document.getElementById('learn-step'), (node) => node.getAttribute('data-tutorial-step') !== null);
    return card ? card.getAttribute('data-tutorial-step') : null;
  };
  ctx.progress = () => JSON.parse(browser.memory.get(STORAGE_KEY));
  ctx.continue = async () => {
    const button = findNode(globalThis.document.getElementById('learn-step'), (node) => node.getAttribute('id') === 'tutorial-continue');
    assert.ok(button, 'a Continue button on step ' + ctx.step());
    for (const handler of button.listeners.get('click') || []) handler();
    await ctx.settle();
  };
  runner.initTutorial();
  return ctx;
}

// The player reads steps 1-2 with `rack` on display and reaches "plan oak or beech planting".
async function reachChoosePlanting(label, rack = 'MA-A') {
  const ctx = await startCase(label);
  await ctx.show([rack]);
  assert.equal(ctx.step(), 'regen-lens');
  await ctx.continue();
  assert.equal(ctx.step(), 'inspect-gap');
  await ctx.continue();
  assert.equal(ctx.step(), 'choose-planting');
  return ctx;
}

const caseResults = [];
async function regressionCase(name, body) {
  try {
    await body();
    caseResults.push({ name, pass: true });
    ok(name);
  } catch (failure) {
    caseResults.push({ name, pass: false, failure });
    console.log('not ok - ' + name + '\n  ' + String(failure && failure.message ? failure.message : failure).split('\n').join('\n  '));
  }
}

async function regressions() {
  // Regression 1 (G2 finding, false completion): an older oak stands on another rack. The player queues and approves a beech
  // on rack B, cancels the plan, then executes a Spot Clear-only plan. Nothing was planted, so switching racks (which brings
  // the old oak into view) must not complete "Review your Work Plan, approve, and execute".
  await regressionCase('Chapter 2: a pre-existing oak on another rack, a cancelled planting plan and a Spot Clear-only execution do not complete planting', async () => {
    const ctx = await reachChoosePlanting('case-1', 'MA-B'); // the player works on rack B; the old oak is on rack A, out of view
    const { world } = ctx;
    world.queue('Plant', 'MA-B', 'beech');
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan', 'queuing a beech completes the planning step');
    world.approve();
    await ctx.show(['MA-B']);
    world.cancel(); // the player cancels the planting plan
    world.queue('SpotClear', 'MA-B');
    world.approve();
    world.execute(); // Spot Clear only: the work revision advances, no sapling is created
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan', 'Spot Clear alone does not complete planting (rack B in view)');
    await ctx.show(['MA-A']); // switch racks: the older oak is now in view
    assert.equal(ctx.step(), 'review-plant-plan', 'the older oak on another rack is not new planting');
    await ctx.show(['MA-C']);
    await ctx.show(['MA-A', 'MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan', 'no rack combination turns the older oak into new planting');
  });

  // Regression 2 (G2 finding, delayed recognition): the player really plants a beech on rack A but the display is filtered to
  // rack B when the work is executed. The new sapling is on a rack that is not shown; the step must still complete, once,
  // and the chapter must carry on to the next step.
  await regressionCase('Chapter 2: genuine planting on rack A is recognised while the display is filtered to rack B and the chapter advances cleanly', async () => {
    const ctx = await reachChoosePlanting('case-2');
    const { world } = ctx;
    world.queue('Plant', 'MA-A', 'beech');
    await ctx.show(['MA-A']);
    assert.equal(ctx.step(), 'review-plant-plan');
    await ctx.show(['MA-B']); // the player moves the display to rack B before carrying the plan out
    world.approve();
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan', 'approved but not executed is not complete');
    world.execute(); // PJ0002, a beech, appears on rack A; rack B is on display
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'advance-regen', 'the new sapling on the hidden rack completes the step and the chapter advances');
    await ctx.show(['MA-B']);
    await ctx.show(['MA-A']);
    assert.equal(ctx.step(), 'advance-regen', 'the chapter stays on its next step');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['regen-lens', 'inspect-gap', 'choose-planting', 'review-plant-plan']);
  });
}

// Extra runner-level cases for the repaired behaviour (need the whole-woodland read, so not part of the older-checkout replay).
async function evidenceTimingCases() {
  await regressionCase('Chapter 2: every rack is read under one fence at the baseline and again after execution', async () => {
    const ctx = await reachChoosePlanting('timing-reads');
    const { world } = ctx;
    const racksAt = (revision) => [...new Set(world.reads.filter((read) => read.workRevision === revision).map((read) => read.lane))].sort();
    assert.deepEqual(racksAt(3), RACKS, 'baseline: all three racks were read though only rack A is displayed');
    world.queue('Plant', 'MA-C', 'sessile-oak');
    await ctx.show(['MA-A']);
    world.approve();
    world.execute();
    await ctx.show(['MA-A']);
    assert.deepEqual(racksAt(4), RACKS, 'evaluation: all three racks were read after execution');
    assert.equal(ctx.step(), 'advance-regen');
  });

  await regressionCase('Chapter 2: a baseline taken before the rack reads arrive is completed from the same woodland state, not read as empty', async () => {
    const ctx = await startCase('timing-late-baseline');
    const { world } = ctx;
    world.failNext.add('MA-B'); // the first whole-woodland read fails: no evidence when the baseline is captured
    await ctx.show(['MA-A']);
    assert.equal(ctx.step(), 'regen-lens');
    await ctx.continue();
    await ctx.continue();
    assert.equal(ctx.step(), 'choose-planting');
    const baseline = ctx.progress().lessons[LESSON.lessonId].baselines['choose-planting'];
    assert.equal(baseline.plantedIds, null, 'incomplete evidence is stored as unknown, not as an empty list');
    world.queue('Plant', 'MA-A', 'beech');
    await ctx.show(['MA-A']);
    assert.equal(ctx.step(), 'review-plant-plan');
    await ctx.runTimers(400); // the retry back-off elapses; the read now succeeds
    const completed = ctx.progress().lessons[LESSON.lessonId].baselines['choose-planting'];
    assert.deepEqual(completed.plantedIds, ['PJ0001'], 'the older oak is in the completed baseline');
    world.approve();
    world.execute();
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'advance-regen');
  });

  await regressionCase('Chapter 2: when the baseline can never be proven pre-execution the step stays closed instead of guessing', async () => {
    const ctx = await startCase('timing-lost-baseline');
    const { world } = ctx;
    for (const lane of RACKS) world.failNext.add(lane);
    await ctx.show(['MA-A']);
    await ctx.continue();
    await ctx.continue();
    assert.equal(ctx.step(), 'choose-planting');
    world.queue('Plant', 'MA-A', 'beech');
    world.approve();
    world.execute(); // work executed before any whole-woodland read could be taken
    await ctx.show(['MA-A']);
    await ctx.runTimers(400);
    await ctx.runTimers(1000);
    assert.equal(ctx.progress().lessons[LESSON.lessonId].baselines['choose-planting'].plantedIds, null);
    assert.notEqual(ctx.step(), 'advance-regen', 'no completion without a provable baseline');
  });
}

if (!REGRESSIONS_ONLY) staticSuite();
await regressions();
if (!REGRESSIONS_ONLY) await evidenceTimingCases();

const failed = caseResults.filter((result) => !result.pass);
console.log('\n' + n + ' tutorial-planting assertions PASS' + (failed.length > 0 ? ', ' + failed.length + ' FAILED' : '') +
  (REGRESSIONS_ONLY ? ' (regression replay only)' : ''));
process.exit(failed.length > 0 ? 1 : 0);
