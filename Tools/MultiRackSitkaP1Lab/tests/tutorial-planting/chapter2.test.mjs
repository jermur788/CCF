// Chapter 2 (Bringing On the Next Generation) targeted test suite.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/tutorial-planting/chapter2.test.mjs
//
// This checks the lesson data, its registration, the read-only checks it depends on and, through the REAL tutorial runner
// with a small DOM stand-in and a fake fenced stand service, the two rack-switch regressions of the independent G2 review
// (planting evidence must cover the whole woodland, never just the racks on display). It does NOT run a browser, the C# UI
// server or the simulation; a rendered, engine-backed playthrough remains a separate qualification gate.
//
// Replay modes (the same file can be pointed at an older checkout; see the R2 and R3 handoffs):
//   CHAPTER2_REGRESSIONS_ONLY=1  runs only the two R2 rack-switch regression cases, using nothing but exports that already
//                                existed before the whole-woodland repair.
//   CHAPTER2_R3_ONLY=1           runs only the two R3 regression cases (stale R1 baseline; slow first read refused, then an
//                                immediate approve and execute). It needs no export added by R3, so it runs unchanged on the R2
//                                candidate e62a9232 and must fail there at the behaviour assertions.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSONS, isStartable, lessonById } from '../../src/Ui/multi/tutorial/curriculum.js';
import * as checksModule from '../../src/Ui/multi/tutorial/checks.js';
import { hooks, state } from '../../src/Ui/multi/store.js';

const { CHECKS, captureBaseline, evaluateCheck, isCheckable, progressFigures } = checksModule;
// Added by the whole-woodland repair (R2) and by R3; absent (undefined) on an older checkout, where only the replay cases run.
const { buildWholeWoodlandEvidence, completedPlantedBaseline, evidenceMatchesView, rackIdsOf } = checksModule;
const { buildPlantingWorkLog, hasWholeWoodlandProvenance, plantingLogWanted } = checksModule;

const REGRESSIONS_ONLY = process.env.CHAPTER2_REGRESSIONS_ONLY === '1';
const R3_ONLY = process.env.CHAPTER2_R3_ONLY === '1';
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

  // ---- 3b. R3: baseline provenance, plan-only edits, the engine's executed-planting record ---------------------------------

  // A baseline is trusted only if the whole-woodland capture wrote it. The first build's baseline (lane-scoped plantedIds, no
  // annualRevision) never is, however plausible it looks; a stored baseline of this build or of the R2 build is.
  const r1Shaped = { sessionId: 'session-a', workRevision: 3, year: 40, cropTreeCount: 0, cropTreeIds: [], plantedIds: [], reviewTargetYear: null, seen: {} };
  assert.equal(hasWholeWoodlandProvenance(r1Shaped), false);
  assert.equal(hasWholeWoodlandProvenance({ ...r1Shaped, annualRevision: 1 }), true);
  assert.equal(hasWholeWoodlandProvenance(captured), true);
  assert.equal(hasWholeWoodlandProvenance(open), true, 'an unread (null) whole-woodland baseline is still a trusted capture');
  assert.equal(hasWholeWoodlandProvenance({ ...stepBaseline, plantedIds: undefined }), false);
  assert.equal(hasWholeWoodlandProvenance({ ...stepBaseline, plantedIds: ['PJ0001', 7] }), false);
  assert.equal(hasWholeWoodlandProvenance({ ...stepBaseline, annualRevision: -1 }), false);
  assert.equal(hasWholeWoodlandProvenance({ ...stepBaseline, annualRevision: 1.5 }), false);
  assert.equal(hasWholeWoodlandProvenance({ ...stepBaseline, sessionId: 7 }), false);
  assert.equal(hasWholeWoodlandProvenance(null), false);
  assert.equal(hasWholeWoodlandProvenance([]), false);
  // The same new sapling in the same evidence: only the baseline's provenance differs.
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, r1Shaped), false);
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, { ...r1Shaped, annualRevision: 1 }), true);
  assert.equal(completedPlantedBaseline({ ...r1Shaped, plantedIds: undefined }, snapshotOf(NO_ORDERS, {}, [juvenile()])), null);
  ok('R3: a baseline without whole-woodland provenance (the first build\'s) is never trusted, however plausible');

  // Work Plan edits change nothing about which saplings stand: replies read at different plan-state revisions combine, while a
  // different work revision, year or session still does not.
  const planReads = RACKS.map((id, index) => ({ laneId: id,
    payload: { fence: { sessionId: 'session-a', source: view3.source, planStateRevision: index }, ecology: { planted: [] } } }));
  assert.ok(buildWholeWoodlandEvidence(RACKS, planReads), 'plan-state revisions 0, 1 and 2 across the racks');
  const otherYear = laneRead('MA-C', [], { fence: { sessionId: 'session-a', source: { ...view3.source, ecologicalYear: 41 }, planStateRevision: 0 } });
  assert.equal(buildWholeWoodlandEvidence(RACKS, [laneRead('MA-A'), laneRead('MA-B'), otherYear]), null, 'a rack read in another year');
  const otherSession = laneRead('MA-C', [], { fence: { sessionId: 'session-b', source: view3.source, planStateRevision: 0 } });
  assert.equal(buildWholeWoodlandEvidence(RACKS, [laneRead('MA-A'), laneRead('MA-B'), otherSession]), null, 'a rack read in another session');
  ok('R3: whole-woodland evidence tolerates plan-only edits between rack reads, not any other change of state');

  // The engine's executed-planting record (history year -> workByArea[].plantingWork[]).
  const plantRow = (juvenileId, areaId, workRevision, extra = {}) => ({ kind: 'Plant', juvenileId, areaId, speciesId: 'beech', workRevision, ...extra });
  const yearPayload = (rows, over = {}) => ({ workYear: 40, workByArea: RACKS.map((areaId) => ({ areaId, plantingWork: rows.filter((row) => row.areaId === areaId) })), ...over });
  const logOf = (rows) => buildPlantingWorkLog('session-a', 40, 40, 4, [yearPayload(rows)]);
  const goodLog = logOf([plantRow('PJ0001', 'MA-A', 2), plantRow('PJ0002', 'MA-C', 4), { kind: 'SpotClear', areaId: 'MA-B', workRevision: 4 }]);
  assert.deepEqual(goodLog.plantings.map((row) => [row.juvenileId, row.areaId, row.workRevision]), [['PJ0001', 'MA-A', 2], ['PJ0002', 'MA-C', 4]]);
  assert.deepEqual(logOf([]).plantings, [], 'a year with no planting work is a valid, empty record');
  assert.equal(buildPlantingWorkLog('session-a', 40, 41, 4, [yearPayload([]), yearPayload([], { workYear: 41 })]).plantings.length, 0);
  const malformed = [
    ['a year that is not the one asked for', [yearPayload([], { workYear: 39 })]],
    ['no workByArea list', [{ workYear: 40 }]],
    ['no payload', [null]],
    ['a rack without a plantingWork list', [{ workYear: 40, workByArea: [{ areaId: 'MA-A' }] }]],
    ['a Plant row without a juvenile', [yearPayload([{ kind: 'Plant', areaId: 'MA-A', speciesId: 'beech', workRevision: 4 }])]],
    ['a Plant row without a work revision', [yearPayload([plantRow('PJ0002', 'MA-A', 'x')])]],
    ['a row that is not an object', [{ workYear: 40, workByArea: [{ areaId: 'MA-A', plantingWork: [7] }] }]],
  ];
  for (const [what, payloads] of malformed) assert.equal(buildPlantingWorkLog('session-a', 40, 40, 4, payloads), null, what);
  assert.equal(buildPlantingWorkLog('session-a', 40, 41, 4, [yearPayload([])]), null, 'fewer replies than years');
  assert.equal(buildPlantingWorkLog('session-a', 40, 46, 4, Array.from({ length: 7 }, (_, i) => yearPayload([], { workYear: 40 + i }))), null, 'a span longer than the reader covers');
  assert.equal(buildPlantingWorkLog(null, 40, 40, 4, [yearPayload([])]), null);
  ok('R3: the execution record is built only from a complete, well-formed history of every year asked for');

  // With the pre-work saplings unknown (plantedIds null) only the engine's record may say what is new.
  const unknown = { ...stepBaseline, plantedIds: null };
  const withLog = (log, planted = [juvenile(), juvenile({ juvenileId: 'PJ0002', areaId: 'MA-C', speciesId: 'beech' })], over = {}) =>
    ({ ...executed(over, planted), plantingWork: log });
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(goodLog), null, unknown), true, 'PJ0002 was planted by work after the baseline');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(goodLog), null, stepBaseline), true, 'a known baseline still decides by IDs');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(logOf([plantRow('PJ0001', 'MA-A', 2)])), null, unknown), false, 'only an older planting is recorded');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(logOf([plantRow('PJ0001', 'MA-A', 3)])), null, unknown), false, 'planted AT the baseline revision is not after it');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(logOf([{ kind: 'SpotClear', areaId: 'MA-A', workRevision: 4 }])), null, unknown), false, 'Spot Clear plants nothing');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(null), null, unknown), false, 'no record');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, unknown), false, 'a new sapling alone, with no record, is never enough');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(goodLog, [juvenile()]), null, unknown), false, 'recorded, but the sapling is not in the whole-woodland evidence');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(goodLog, [juvenile(), juvenile({ juvenileId: 'PJ0002', areaId: 'MA-C', speciesId: 'beech', isActive: false })]), null, unknown), false, 'recorded, but no longer living');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(goodLog, [juvenile(), juvenile({ juvenileId: 'PJ0002', areaId: 'MA-C', speciesId: 'scots-pine' })]), null, unknown), false, 'recorded, but not oak or beech');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(buildPlantingWorkLog('session-a', 40, 40, 5, [yearPayload([plantRow('PJ0002', 'MA-C', 4)])])), null, unknown), false, 'record read at another work revision');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(buildPlantingWorkLog('session-b', 40, 40, 4, [yearPayload([plantRow('PJ0002', 'MA-C', 4)])])), null, unknown), false, 'record read in another session');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(goodLog), null, { ...unknown, year: 39 }), false, 'record that does not start at the baseline year');
  assert.equal(CHECKS.plantingCompletedSinceBaseline(withLog(goodLog), null, { ...unknown, annualRevision: undefined }), false, 'untrusted baseline');
  assert.equal(CHECKS.plantingCompletedSinceBaseline({ ...withLog(goodLog), ecology: { pendingPlanting: [{ kind: 'Plant', speciesId: 'beech' }], approvedPlanting: [] } }, null, unknown), false, 'an open planting order');
  assert.equal(CHECKS.plantingCompletedSinceBaseline({ ...withLog(goodLog), ecology: { pendingPlanting: [] } }, null, unknown), false, 'a missing order list');
  ok('R3: with unknown pre-work saplings, only a living oak/beech the engine recorded as planted after the baseline counts');

  assert.equal(plantingLogWanted(executed(), unknown), true);
  assert.equal(plantingLogWanted(executed(), stepBaseline), false, 'a known baseline needs no record');
  assert.equal(plantingLogWanted(snapshotOf(NO_ORDERS, {}, []), unknown), false, 'no work executed since the baseline');
  assert.equal(plantingLogWanted(snapshotOf({ pendingPlanting: [{ kind: 'Plant' }], approvedPlanting: [] }, at4, []), unknown), false, 'planting still open');
  assert.equal(plantingLogWanted(snapshotOf({ pendingPlanting: [] }, at4, []), unknown), false, 'a missing order list');
  assert.equal(plantingLogWanted(executed(), { ...unknown, annualRevision: undefined }), false, 'an untrusted baseline');
  assert.equal(plantingLogWanted(executed(), { ...unknown, sessionId: 'session-b' }), false, 'another session');
  assert.equal(plantingLogWanted(executed({ source: { ecologicalYear: 45, annualRevision: 1, workRevision: 4, areaIds: RACKS.join(',') } }), unknown), true);
  assert.equal(plantingLogWanted(executed({ source: { ecologicalYear: 46, annualRevision: 1, workRevision: 4, areaIds: RACKS.join(',') } }), unknown), false, 'more years than the reader covers');
  ok('R3: the runner reads the execution record only when the pre-work saplings are unknown and planting work has finished');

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
    refusals: [], // {lane, code}: every stand read the server answered 409
    failNext: new Set(), // lane ids whose next read is answered with HTTP 503
    failAll: false, // every stand read is answered with HTTP 503
    holds: new Map(), // lane id -> one-shot gate: that lane's next read reaches the server only after release()
    inFlight: 0,
    // The engine's Phase 2 work log as POST api/multi/history/year serves it. Off by default so the original cases keep
    // meaning "no execution record is available"; the R3 cases switch it on, as the real server always has it.
    // The older oak on rack A was planted by earlier work (work revision 2, this year), so the engine's record holds it too.
    workLog: [{ orderId: 'O0', kind: 'Plant', areaId: 'MA-A', speciesId: 'sessile-oak', juvenileId: 'PJ0001', workRevision: 2, ecologicalYear: 40 }],
    historyAvailable: false,
    historyRequests: [], // {year, workRevision}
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
    const revision = world.workRevision + 1;
    for (const order of world.approved) {
      const record = { orderId: order.orderId, kind: order.kind, areaId: order.areaId, speciesId: order.speciesId || null, juvenileId: null,
        workRevision: revision, ecologicalYear: world.year };
      if (order.kind === 'Plant') {
        record.juvenileId = 'PJ' + String(world.nextJuvenile++).padStart(4, '0');
        world.planted.push({ juvenileId: record.juvenileId, areaId: order.areaId, speciesId: order.speciesId, isActive: true });
      }
      world.workLog.push(record);
    }
    world.approved = [];
    world.workRevision = revision;
    world.planStateRevision++;
  };
  // The server's own checks for a fence it was handed, in its own order (MultiApi.Stand.cs WriteStandLanesAsync): each member is
  // compared only when the request carries it.
  const staleStandRefusal = (query) => {
    const fence = world.fence();
    const given = (name) => query.get(name);
    if (given('sessionId') !== null && given('sessionId') !== fence.sessionId) return { code: 'PlayerSessionMismatch' };
    if ((given('ecologicalYear') !== null && given('ecologicalYear') !== String(fence.source.ecologicalYear)) ||
        (given('annualRevision') !== null && given('annualRevision') !== String(fence.source.annualRevision)) ||
        (given('workRevision') !== null && given('workRevision') !== String(fence.source.workRevision))) return { code: 'PlayerSourceStale' };
    if (given('planStateRevision') !== null && given('planStateRevision') !== String(fence.planStateRevision)) return { code: 'PlayerPlanStateStale' };
    return null;
  };
  // POST api/multi/history/year: the page's normal full fence, then HistoryYearDetail (camelCase) with the per-rack plantingWork
  // rows copied from the Phase 2 work log of that WorkYear.
  const historyYear = (body) => {
    if (!world.historyAvailable) return { status: 404, json: async () => ({ error: { code: 'NotFound', message: 'no such route' } }) };
    const fence = world.fence();
    const sent = body && body.fence;
    world.historyRequests.push({ year: body ? body.year : null, workRevision: sent && sent.source ? sent.source.workRevision : null });
    let refusal = null;
    if (!sent || sent.sessionId !== fence.sessionId) refusal = { code: 'PlayerSessionMismatch' };
    else if (JSON.stringify(sent.source) !== JSON.stringify(fence.source)) refusal = { code: 'PlayerSourceStale' };
    else if (sent.planStateRevision !== fence.planStateRevision) refusal = { code: 'PlayerPlanStateStale' };
    else if (!Number.isInteger(body.year) || body.year > world.year) refusal = { code: 'HistoryYearNotRecorded' };
    if (refusal) return { status: 409, json: async () => ({ fence, refusal: { ...refusal, message: refusal.code } }) };
    const year = body.year;
    const detail = { workYear: year, observedYear: year + 1, currentEcologicalYear: world.year, hasRecordedData: true,
      workByArea: RACKS.map((areaId) => ({ areaId, workYear: year,
        plantingWork: world.workLog.filter((row) => row.areaId === areaId && row.ecologicalYear === year).map((row) => ({
          orderId: row.orderId, kind: row.kind, xM: 1, zM: 1, speciesId: row.speciesId, juvenileId: row.juvenileId, shelterId: null,
          patchId: null, workRevision: row.workRevision, planId: 'PLAN-' + row.workRevision, executionKey: 'EXEC-' + row.workRevision })) })) };
    return { status: 200, json: async () => detail };
  };
  world.fetch = async (url, init) => {
    if (init && init.method === 'POST' && String(url) === 'api/multi/history/year') {
      world.inFlight++;
      try {
        await Promise.resolve();
        return historyYear(JSON.parse(init.body));
      } finally {
        world.inFlight--;
      }
    }
    const query = new URL(String(url), 'http://stand.test/').searchParams;
    const lane = query.get('lanes');
    const hold = world.holds.get(lane);
    if (hold) { // a slow request: it is on its way, and reaches the server only when released (not counted as settled work)
      world.holds.delete(lane);
      await hold.promise;
    }
    world.inFlight++;
    try {
      await Promise.resolve();
      const refusal = staleStandRefusal(query);
      if (refusal) {
        const fence = world.fence();
        world.refusals.push({ lane, code: refusal.code });
        return { status: 409, json: async () => ({ fence, refusal }) };
      }
      if (world.failAll || world.failNext.delete(lane)) return { status: 503, json: async () => ({ code: 'MultiViewPayloadBudgetExceeded' }) };
      world.reads.push({ lane, workRevision: world.workRevision });
      return { status: 200, json: async () => ({ fence: world.fence(), requestedLanes: [lane], view: { areas: [] }, ecology: world.ecologyFor([lane]) }) };
    } finally {
      world.inFlight--;
    }
  };
  // hold(lane): the next read of that lane is delayed until the returned release() is called.
  world.hold = (lane) => {
    let release;
    const promise = new Promise((resolve) => { release = resolve; });
    world.holds.set(lane, { promise });
    return release;
  };
  return world;
}

// A fresh runner instance per case (module-level runner state starts empty); every other module is shared.
// `lessons` seeds the browser-stored tutorial progress (default: a player who has just started the chapter).
async function startCase(label, lessons = {}) {
  const browser = installBrowserStandIn();
  const world = makeWorld();
  globalThis.fetch = world.fetch;
  browser.memory.set(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, opening: 'none', activeLessonId: LESSON.lessonId, lessons, simplifyOverride: false }));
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

// ---- 6. R3: the two High blockers of the R2 review ---------------------------------------------------------------------------
// Both cases drive the REAL runner against the fake fenced service above (which checks a read's fence the way the real server
// does, member by member, and serves POST api/multi/history/year). Neither pre-seeds a complete baseline, nor assumes a later
// pre-work retry, nor bypasses the fence: the pre-work read is genuinely slow or refused, exactly as in the review.

// What the first Chapter 2 build (R1, 854e30d2) stored for 'choose-planting' when the player worked on rack B: plantedIds were
// read from the racks on display, so the older oak on hidden rack A is missing, and there is no annualRevision.
const r1BaselineOnRackB = () => ({ sessionId: 'session-reg', workRevision: 3, year: 40, cropTreeCount: 0,
  cropTreeIds: [{ areaId: 'MA-B', ids: [] }], plantedIds: [], reviewTargetYear: null, seen: {} });
const storedProgress = (completedStepIds, activeStepId, baselines) =>
  ({ [LESSON.lessonId]: { completedStepIds, completed: false, activeStepId, baselines, thenSnapshot: null } });
const baselineOf = (ctx, stepId) => ctx.progress().lessons[LESSON.lessonId].baselines[stepId];

async function r3Regressions() {
  // R3 blocker 1: a same-session R1 baseline (lane-scoped plantedIds, no whole-woodland provenance) must not credit an old oak.
  // Seeded exactly as the review did: R1 baseline taken on rack B, one older oak on hidden rack A, unchanged session. The player
  // queues and approves a beech, cancels, then executes Spot Clear alone. Nothing was planted.
  await regressionCase('Chapter 2 R3: a stored R1 baseline cannot credit an older oak on another rack after a cancelled plan and a Spot Clear-only execution', async () => {
    const ctx = await startCase('r3-stale-r1-baseline',
      storedProgress(['regen-lens', 'inspect-gap'], 'choose-planting', { 'choose-planting': r1BaselineOnRackB() }));
    const { world } = ctx;
    world.historyAvailable = true;
    await ctx.show(['MA-B']); // rack B on display; the older oak PJ0001 is on rack A
    assert.equal(ctx.step(), 'choose-planting');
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
    assert.equal(ctx.step(), 'review-plant-plan', 'Spot Clear alone does not complete planting, whatever an old baseline says (rack B in view)');
    await ctx.show(['MA-A']); // the older oak is now on display
    assert.equal(ctx.step(), 'review-plant-plan', 'the older oak on another rack is not new planting');
    await ctx.show(['MA-C']);
    await ctx.show(['MA-A', 'MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan', 'no rack combination turns the older oak into new planting');
    // The old state was rejected explicitly and replaced by a whole-woodland capture of the original work revision.
    const baseline = baselineOf(ctx, 'choose-planting');
    assert.equal(baseline.annualRevision, 1, 'the stored R1 baseline was replaced by a whole-woodland capture');
    assert.equal(baseline.workRevision, 3, 'the replacement was taken before any work was executed');
    assert.deepEqual(baseline.plantedIds, ['PJ0001'], 'the pre-work saplings of the WHOLE woodland, including the older oak on rack A');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['regen-lens', 'inspect-gap', 'choose-planting']);
    assert.equal(world.historyRequests.length, 0, 'a complete pre-work baseline needs no execution-record read');
  });

  // R3 blocker 2: the pre-work whole-woodland read is slow. The player queues (a plan-only edit), and the work is then approved
  // and executed immediately, so the read reaches the server only after the work revision moved on and is refused 409. No pre-work
  // read ever succeeds and nothing retries before execute. Genuine planting on the hidden rack must still be recognised, and from
  // the engine's own execution record, not from a revision, the queued plan or the display.
  await regressionCase('Chapter 2 R3: a slow first read refused after the work moved on, then an immediate approve and execute, still recognises genuine planting', async () => {
    const ctx = await startCase('r3-late-first-read');
    const { world } = ctx;
    world.historyAvailable = true;
    const release = world.hold('MA-A'); // the first whole-woodland read is slow
    await ctx.show(['MA-B']); // the older oak PJ0001 is on rack A; the display is rack B
    await ctx.continue();
    await ctx.continue();
    assert.equal(ctx.step(), 'choose-planting');
    world.queue('Plant', 'MA-A', 'beech'); // a normal plan edit while the first read is still on its way
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan');
    assert.equal(baselineOf(ctx, 'choose-planting').plantedIds, null, 'no pre-work evidence has been acquired');
    release(); // the slow read now lands...
    world.approve();
    world.execute(); // ...after the plan was approved and executed: PJ0002, a beech, stands on hidden rack A
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'advance-regen', 'genuine planting is recognised although no pre-work read ever succeeded');
    // The scenario really was as reviewed: the slow read was refused 409, and no read ever succeeded at the pre-work revision.
    assert.ok(world.refusals.some((refusal) => refusal.lane === 'MA-A' && refusal.code === 'PlayerSourceStale'), 'the late first read was refused 409');
    assert.ok(world.reads.length >= 3 && world.reads.every((read) => read.workRevision === 4), 'no pre-work read ever succeeded');
    assert.equal(baselineOf(ctx, 'choose-planting').plantedIds, null, 'the pre-work saplings were never known, and were not guessed');
    assert.ok(world.historyRequests.length >= 1, 'the engine execution record was read');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['regen-lens', 'inspect-gap', 'choose-planting', 'review-plant-plan']);
    await ctx.show(['MA-A']);
    assert.equal(ctx.step(), 'advance-regen', 'the chapter stays on its next step');
  });
}

async function r3ExtraCases() {
  // The literal plan-only variant of the review: the first read is in flight while the plan is edited, and lands BEFORE any work is
  // executed. The execution record is not available here, so recognition rests on pre-work IDs alone.
  await regressionCase('Chapter 2 R3: a plan-only edit while the first read is in flight neither refuses it nor loses the pre-work saplings', async () => {
    const ctx = await startCase('r3-plan-only-edit');
    const { world } = ctx;
    const release = world.hold('MA-A');
    await ctx.show(['MA-B']);
    await ctx.continue();
    await ctx.continue();
    world.queue('Plant', 'MA-A', 'beech'); // planStateRevision 0 -> 1 while the read is on its way
    await ctx.show(['MA-B']);
    release();
    await ctx.settle();
    assert.deepEqual(world.refusals, [], 'a plan-only edit never refuses an evidence read');
    assert.deepEqual(baselineOf(ctx, 'choose-planting').plantedIds, ['PJ0001'], 'the pre-work saplings were acquired and kept');
    world.approve();
    world.execute();
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'advance-regen');
    assert.equal(world.historyRequests.length, 0, 'recognised from the pre-work IDs, no execution-record read needed');
  });

  // The same slow, refused first read, but nothing is planted: a cancelled plan and a Spot Clear-only execution. The pre-work
  // saplings stay unknown, so only the engine's execution record can say what was planted; it lists the older oak PJ0001 at an
  // EARLIER work revision, which must not count.
  await regressionCase('Chapter 2 R3: with the pre-work saplings unknown, an older oak in the execution record is not credited after a Spot Clear-only execution', async () => {
    const ctx = await startCase('r3-late-first-read-spot-clear');
    const { world } = ctx;
    world.historyAvailable = true;
    const release = world.hold('MA-A');
    await ctx.show(['MA-B']);
    await ctx.continue();
    await ctx.continue();
    world.queue('Plant', 'MA-B', 'beech');
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan');
    release();
    world.cancel();
    world.queue('SpotClear', 'MA-B');
    world.approve();
    world.execute(); // work revision 4: a SpotClear row only
    await ctx.show(['MA-B']);
    await ctx.show(['MA-A']);
    assert.equal(baselineOf(ctx, 'choose-planting').plantedIds, null, 'the pre-work saplings stayed unknown');
    assert.ok(world.historyRequests.length >= 1, 'the execution record was read');
    assert.equal(ctx.step(), 'review-plant-plan', 'the older oak (planted at work revision 2) is not new planting');
    // A later genuine planting is still recognised from the same record.
    world.queue('Plant', 'MA-C', 'sessile-oak');
    world.approve();
    world.execute(); // work revision 5: PJ0002 on rack C
    await ctx.show(['MA-A']);
    assert.equal(ctx.step(), 'advance-regen', 'genuine planting after the baseline is recognised');
  });

  // A stored R1 baseline noticed later in the chapter restarts the planting steps (the earliest step whose baseline is read).
  await regressionCase('Chapter 2 R3: a stored R1 baseline met at the execution step restarts the planting steps instead of being trusted', async () => {
    const ctx = await startCase('r3-stale-mid-chapter', storedProgress(['regen-lens', 'inspect-gap', 'choose-planting'], 'review-plant-plan',
      { 'choose-planting': r1BaselineOnRackB(), 'review-plant-plan': { ...r1BaselineOnRackB() } }));
    const { world } = ctx;
    world.queue('Plant', 'MA-B', 'beech'); // already queued under the old build
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'review-plant-plan', 'the queued beech satisfies the restarted planning step again');
    assert.equal(typeof baselineOf(ctx, 'choose-planting').annualRevision, 'number');
    assert.equal(typeof baselineOf(ctx, 'review-plant-plan').annualRevision, 'number');
    world.approve();
    world.cancel();
    world.queue('SpotClear', 'MA-B');
    world.approve();
    world.execute();
    await ctx.show(['MA-A']);
    assert.equal(ctx.step(), 'review-plant-plan', 'Spot Clear alone still completes nothing');
  });

  // The same stale baseline with nothing queued (the old build's planting is already behind the player): the planning step is
  // offered again and is no longer recorded as complete, and the step before it keeps its completion.
  await regressionCase('Chapter 2 R3: a stored R1 baseline with nothing queued sends the player back to the planning step', async () => {
    const ctx = await startCase('r3-stale-restart-empty', storedProgress(['regen-lens', 'inspect-gap', 'choose-planting'], 'review-plant-plan',
      { 'choose-planting': r1BaselineOnRackB(), 'review-plant-plan': { ...r1BaselineOnRackB() } }));
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'choose-planting');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['regen-lens', 'inspect-gap']);
    assert.equal(typeof baselineOf(ctx, 'choose-planting').annualRevision, 'number', 'the planning step holds a whole-woodland baseline');
  });

  // The review's Medium observation, resolved by the shared retry mechanism: after the quick retries are spent the read resumes
  // on its own when the pause ends, without waiting for an unrelated render.
  await regressionCase('Chapter 2 R3: after the quick retries are used up the read resumes by itself when the pause ends', async () => {
    const ctx = await reachChoosePlanting('r3-pause');
    const { world } = ctx;
    world.queue('Plant', 'MA-A', 'beech');
    await ctx.show(['MA-A']);
    world.approve();
    world.failAll = true; // every read after execution is refused
    world.execute();
    await ctx.show(['MA-A']);
    for (const wait of [400, 1000, 2500, 5000]) await ctx.runTimers(wait); // five attempts in all, then the pause
    assert.notEqual(ctx.step(), 'advance-regen');
    world.failAll = false;
    await ctx.runTimers(30000);
    assert.equal(ctx.step(), 'advance-regen', 'the first attempt after the pause succeeds with no other render');
  });
}

if (R3_ONLY) {
  await r3Regressions();
} else {
  if (!REGRESSIONS_ONLY) staticSuite();
  await regressions();
  if (!REGRESSIONS_ONLY) {
    await evidenceTimingCases();
    await r3Regressions();
    await r3ExtraCases();
  }
}

const failed = caseResults.filter((result) => !result.pass);
console.log('\n' + n + ' tutorial-planting assertions PASS' + (failed.length > 0 ? ', ' + failed.length + ' FAILED' : '') +
  (REGRESSIONS_ONLY ? ' (regression replay only)' : ''));
process.exit(failed.length > 0 ? 1 : 0);
