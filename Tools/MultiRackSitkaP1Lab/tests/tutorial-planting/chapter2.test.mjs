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
//   CHAPTER2_R4_ONLY=1           runs only the R4 cases (history fallback across a woodland replacement). The two C# source-contract
//                                cases read src/Ui/*.cs next to this file, so pointing the file at the R3 candidate 5ecbc320's
//                                MultiApi.History.cs makes the first of them fail (see the R4 handoff for the replay).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSON as CHAPTER1, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSONS, isStartable, lessonById } from '../../src/Ui/multi/tutorial/curriculum.js';
import * as checksModule from '../../src/Ui/multi/tutorial/checks.js';
import { hooks, SHORTCUTS, state } from '../../src/Ui/multi/store.js';

const { CHECKS, captureBaseline, evaluateCheck, isCheckable, progressFigures } = checksModule;
// Added by the whole-woodland repair (R2) and by R3; absent (undefined) on an older checkout, where only the replay cases run.
const { buildWholeWoodlandEvidence, completedPlantedBaseline, evidenceMatchesView, rackIdsOf } = checksModule;
const { buildPlantingWorkLog, hasWholeWoodlandProvenance, plantingLogWanted } = checksModule;

const REGRESSIONS_ONLY = process.env.CHAPTER2_REGRESSIONS_ONLY === '1';
const R3_ONLY = process.env.CHAPTER2_R3_ONLY === '1';
const R4_ONLY = process.env.CHAPTER2_R4_ONLY === '1';
let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };

const EXPECTED_STEPS = ['gap', 'inspect-gap', 'choose-planting', 'pin-beech', 'plant-beech', 'review-plant-plan', 'advance-regen', 'inspect-young-trees'];
const MAX_PROMPT = 100; // the four-stage script's prompts are whole questions; the longest is 88 characters
const RACKS = ['MA-A', 'MA-B', 'MA-C'];

function staticSuite() {
  // ---- 1. lesson data and copy rules -----------------------------------------------------------------------------------

  assert.equal(LESSON.lessonId, '02-bringing-on-next-generation');
  assert.equal(LESSON.schemaVersion, 1);
  assert.equal(LESSON.availability, 'available');
  // S1-50YR: this chapter is now Scenario 1 Stage 3 (same lessonId and step ids, so links and stored progress still match).
  assert.equal(LESSON.title, 'Stage 3 · Regeneration and Underplanting');
  assert.equal(LESSON.chapterLabel, 'Stage 3');
  assert.equal(LESSON.scenarioId, 'scenario-1');
  assert.equal(LESSON.stage, 3);
  ok('lesson identity, schema, availability and its place as Scenario 1 Stage 3');

  assert.deepEqual(LESSON.steps.map((step) => step.id), EXPECTED_STEPS);
  ok('eight steps in the agreed order');

  assert.equal('intro' in LESSON, false);
  for (const step of LESSON.steps) {
    assert.equal(typeof step.prompt, 'string');
    assert.ok(step.prompt.length > 0, step.id + ' has a prompt');
    assert.ok(step.prompt.length <= MAX_PROMPT, step.id + ' prompt is <= ' + MAX_PROMPT + ' characters: ' + step.prompt);
    assert.equal(typeof step.how, 'string', step.id + ' has how');
    assert.ok(step.how.trim().length > 0, step.id + ' how is not empty');
    assert.equal('note' in step, false, step.id + ' has no separate note');
    if (step.why != null) assert.ok(typeof step.why === 'string' && step.why.trim().length > 0, step.id + ' why is text or absent');
    assert.ok(['read', 'action'].includes(step.kind), step.id + ' has a known kind');
    assert.ok(!/correct spot/i.test(step.prompt), step.id + ' does not grade a single correct spot');
    const overhead = step.overhead ? step.overhead.prompt + step.overhead.how : '';
    assert.ok(!/\bSPEC-|\bTUT-|https?:\/\/|§/.test(step.prompt + step.how + (step.why ?? '') + overhead),
      step.id + ' avoids internal tags and citations');
  }
  assert.deepEqual(LESSON.steps.filter((step) => step.why == null).map((step) => step.id), ['pin-beech', 'plant-beech', 'review-plant-plan', 'advance-regen'],
    'the routine cards have no reason to give');
  ok('every step has complete plain-language copy and a short top-bar prompt');

  assert.deepEqual(LESSON.steps.map((step) => step.kind), ['read', 'read', 'action', 'action', 'action', 'action', 'action', 'read']);
  assert.ok(LESSON.steps.every(step => !step.visit));
  assert.match(LESSON.steps[0].prompt, /at least two European beech/);
  assert.match(LESSON.steps[0].how, /Sessile oak.*more light.*later.*Stand Map/);
  ok('the introduction and inspection are map readings, and no card launches an observation');

  const stepById = (id) => LESSON.steps.find((step) => step.id === id);
  const inspectGap = stepById('inspect-gap');
  assert.match(inspectGap.prompt, /dappled shade/);
  assert.match(inspectGap.how, /Overlays and choose Light Guide.*Low or Moderate light/);
  assert.match(inspectGap.why, /European beech.*Low light.*Moderate light.*Very shaded/);
  const plantStep = stepById('choose-planting');
  assert.match(plantStep.how, /Regeneration.*Plant, then European beech.*Queue to Work Plan.*8-year shelter if you like/);
  assert.match(stepById('pin-beech').how, /Inspect Cell.*Pin spot for 3D walk/);
  assert.match(stepById('plant-beech').how, /Walk This Rack in 3D.*pin.*European beech/);
  assert.equal(plantStep.why, 'A shelter helps protect a young tree from browsing. It cannot give the tree more light.');
  assert.match(stepById('review-plant-plan').how, /Approve, then Execute/);
  assert.equal(stepById('inspect-young-trees').why, 'A young tree can grow, struggle or die. All three outcomes tell you something about the place you chose.');
  assert.deepEqual({ ...LESSON.completion }, { title: 'Stage 3 complete', note: 'Step back and consider the woodland as a whole.',
    nextLessonId: 's1-04-expanding-light', nextLabel: 'Start Stage 4', pauseLabel: 'Pause this lesson' });
  ok('Stage 3 compares light, teaches two beech with optional shelter and reads every outcome');

  // Chapter 2 must never replace the player's woodland or hide the controls it asks them to use.
  assert.equal(LESSON.starter.economyEnabled, false);
  ok('Stage 3 uses the Money-off Scenario 1 starter');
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
  assert.deepEqual([choose, stepById('pin-beech'), stepById('plant-beech'), review, advance].map((step) => step.check.all.map((check) => check.id)), [
    ['woodlandIsStarter', 'beechQueued'], ['woodlandIsStarter', 'beechSpotReady'], ['woodlandIsStarter', 'beechQueued'],
    ['woodlandIsStarter', 'beechExecuted'], ['woodlandIsStarter', 'stageThreeReviewComplete']]);
  assert.equal(advance.time, true, 'the review waits for an empty Work Plan');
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
    return { view, ecology, wholeWoodland: planted === undefined ? null : evidenceFor(view, planted), economyEnabled: false,
      economy: null, recipe: { presetId: null, ...LESSON.starter }, reviewPreview: null };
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

  // ---- 3c. the thinning figures and the 20% guardrail (S1-50YR; replaces the PLAYTEST FIXES 20261207 15.0% target) ----------
  // The reduction is still read at one decimal, exactly as the page shows it, so the guardrail caution and the figure beside
  // it never disagree. There is no longer any minimum: no check compares a reduction with a target.
  const { reductionPercent, thinningTotalReduction } = checksModule;
  assert.equal(reductionPercent(14.96), 15);
  assert.equal(reductionPercent(14.94), 14.9);
  assert.equal(reductionPercent(0), 0);
  assert.equal(reductionPercent(null), null);
  assert.equal(reductionPercent(Number.NaN), null);
  ok('reductionPercent rounds an engine reduction to the one decimal the page shows');

  const thin = { id: 'thinningReductionReached', params: { minimum: 15 } };
  const thinBase = { sessionId: 'session-a', workRevision: 3, annualRevision: 1, year: 40, plantedIds: [], basalAreaM2PerHa: 40 };
  const snapshotBa = (basalAreaM2PerHa) => ({ view: viewOf({ woodlandSummary: { cropTreeCount: 4, basalAreaM2PerHa } }), planProjection: null });
  assert.equal(Object.hasOwn(CHECKS, 'thinningReductionReached'), false, 'the minimum-reduction check is gone');
  assert.equal(isCheckable(thin), false, 'a stored or hand-written spec naming it is reported as uncheckable');
  for (const ba of [34, 34.05, 33.9, 20]) assert.equal(evaluateCheck(thin, snapshotBa(ba), thinBase), false, 'never passes at ' + ba);
  ok('no check grades a thinning against a minimum reduction (thinningReductionReached removed; unknown ids fail closed)');

  // The pre-Execute warning reads the whole plan from the step baseline: an unexecuted draft, a partially executed thinning
  // plus its new plan, and the plain executed case that has no projection to read.
  const projected = (after) => ({ view: viewOf(), planProjection: { fellSet: 'Computed', before: { basalAreaM2PerHa: 40 }, after: { basalAreaM2PerHa: after } } });
  assert.equal(thinningTotalReduction(projected(33), thinBase), 17.5);
  assert.equal(reductionPercent(thinningTotalReduction(projected(33), thinBase)), 17.5);
  assert.equal(thinningTotalReduction(projected(34.01), thinBase).toFixed(1), '15.0');
  assert.equal(thinningTotalReduction(snapshotBa(34), thinBase), 15);
  assert.equal(thinningTotalReduction({ view: viewOf(), planProjection: null }, null), null, 'no baseline, no claim');
  assert.equal(thinningTotalReduction({ view: viewOf(), planProjection: null }, { sessionId: 'session-a' }), null);
  ok('thinningTotalReduction measures the draft/approved plan against the step baseline, or reports nothing');

  const runnerSrc = readFileSync(new URL('../../src/Ui/multi/tutorial/runner.js', import.meta.url), 'utf8');
  assert.ok(runnerSrc.includes('renderGuardrailCaution'), 'the runner draws the over-guardrail caution');
  assert.ok(!runnerSrc.includes('renderThinningWarning') && !runnerSrc.includes('data-tutorial-thinning-warning'),
    'the under-target warning is gone');
  assert.ok(runnerSrc.includes('data-tutorial-guardrail'), 'the caution is identifiable on the card');
  assert.ok(runnerSrc.includes('reductionPercent(thinningTotalReduction('), 'the caution uses the same one-decimal figure');
  assert.ok(runnerSrc.includes('percent <= guardrail) return null'), 'the caution shows only ABOVE the guardrail');
  const curriculumSrc = readFileSync(new URL('../../src/Ui/multi/tutorial/curriculum.js', import.meta.url), 'utf8');
  assert.ok(curriculumSrc.includes('guardrailOverPlan') && curriculumSrc.includes('guardrailOverExecuted'));
  assert.ok(/more than the 20% guardrail/.test(curriculumSrc) && /exposed to wind/.test(curriculumSrc),
    'the caution names the 20% guardrail and the wind reason');
  assert.ok(!/15\.0% target|15–25%|at least 15%|second harvest visit/.test(curriculumSrc), 'no 15% floor or early-execute warning copy');
  // The guardrail figure: the plan's total reduction from the step baseline, at one decimal.
  assert.equal(reductionPercent(thinningTotalReduction(projected(32), thinBase)), 20, 'exactly 20.0% is at, not over, the guardrail');
  assert.equal(reductionPercent(thinningTotalReduction(projected(31.9), thinBase)), 20.3, '20.3% is over it');
  ok('the guardrail caution names the 20% upper limit for wind and nothing below it');


  // The chapter's own check specs, evaluated exactly as the runner evaluates them.
  const bindStarter = (spec) => ({ all: spec.all.map((check) => check.id === 'woodlandIsStarter'
    ? { id: check.id, params: { starter: LESSON.starter } } : check) });
  const plantAt = (over = {}) => ({ kind: 'Plant', speciesId: 'beech', areaId: 'MA-B', xm: 4, zm: 5, ...over });
  const shelterAt = (over = {}) => ({ kind: 'Shelter', areaId: 'MA-B', xm: 4, zm: 5, ...over });
  const chosen = (orders, extra = {}) => evaluateCheck(bindStarter(choose.check), snapshotOf({ pendingPlanting: orders, approvedPlanting: [], planted: [], shelters: [], ...extra }), null);
  assert.equal(chosen([]), false);
  assert.equal(chosen([plantAt()]), true, 'the first beech needs no shelter');
  assert.equal(chosen([shelterAt()]), false, 'a shelter without a planting');
  assert.equal(chosen([plantAt({ speciesId: 'scots-pine' }), shelterAt()]), false, 'another species');
  assert.equal(chosen([plantAt(), shelterAt()]), true);
  assert.equal(chosen([plantAt({ speciesId: 'sessile-oak' })], { approvedPlanting: [shelterAt()] }), false, 'oak does not count');
  assert.equal(chosen([], { approvedPlanting: [plantAt()] }), true, 'approval keeps the beech');
  const beech = juvenile({ speciesId: 'beech' });
  const carried = (ecology, over = {}) => evaluateCheck(bindStarter(review.check),
    snapshotOf({ pendingPlanting: [], approvedPlanting: [], planted: [beech, { ...beech, juvenileId: 'PJ0002' }], shelters: [], ...ecology }, over), stepBaseline);
  assert.equal(carried({}), true);
  assert.equal(carried({ planted: [] }), false, 'nothing planted');
  assert.equal(carried({ planted: [beech], shelters: [{ juvenileId: beech.juvenileId }] }), false, 'only one sheltered beech');
  assert.equal(carried({ planted: [beech, juvenile({ juvenileId: 'PJ0002' })] }), false, 'one beech and an oak');
  assert.equal(carried({ pendingPlanting: [plantAt()] }), false, 'planting is still in the draft');
  assert.equal(carried({ approvedPlanting: [plantAt()] }), false, 'planting is approved, not executed');
  assert.equal(carried({}, { pending: [{ treeId: 't' }] }), false, 'other work is still in the plan');
  assert.equal(evaluateCheck(bindStarter(advance.check), snapshotOf(null, { source: { ecologicalYear: 45, annualRevision: 2, workRevision: 4 } }),
    { year: 41, reviewTargetYear: 42 }), true);
  assert.equal(evaluateCheck(bindStarter(advance.check), snapshotOf(null, { source: { ecologicalYear: 44, annualRevision: 2, workRevision: 4 } }),
    { year: 41, reviewTargetYear: 42 }), false, 'three years is not a four-year review');
  assert.equal(evaluateCheck(bindStarter(advance.check), snapshotOf(null, { source: { ecologicalYear: 41, annualRevision: 2, workRevision: 4 } }),
    { year: 41, reviewTargetYear: 42 }), false);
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

  // ---- 4b. Chapter 1 playtest polish 20261207 (copy and the two runner seams) --------------------------------------------
  const ch1 = (id) => CHAPTER1.steps.find((s) => s.id === id);
  const ch1Text = JSON.stringify(CHAPTER1);
  assert.ok(!/walk the plot/i.test(ch1Text) && !/walk the plot/i.test(runner) && !/walk the plot/i.test(curriculum),
    'no "walk the plot" in Chapter 1, runner or curriculum');
  // The four-stage course of 2026-12-27 opens in the wood: the stand-figure and marks-check cards joined the earlier retired steps.
  assert.deepEqual(['camera', 'observe', 'trees', 'competitors', 'stand-metrics', 'check-marks', 'overhead-scan', 'draft-review'].filter((id) => ch1(id)), [],
    'the retired steps stay retired');
  const look = ch1('look-around');
  assert.equal(look.prompt, 'Take a moment to look up into the crowns in Rack 1.');
  assert.equal(look.overhead.prompt, 'Welcome to the Stand Map.');
  assert.equal(look.overhead.how, 'These two racks are your stand. Start in Rack 1. Overhead (O) shows where crowns meet. Click a tree to see its details in the Tree panel.');
  assert.ok(!/Make sure the Woodland lens is active/.test(ch1Text), 'no step asks for the Woodland lens');
  assert.deepEqual(CHAPTER1.steps.filter((s) => s.title !== undefined).map((s) => s.id), [], 'every card is headed by its own prompt');
  ok('Chapter 1 opens on the crowns with a map route; no "walk the plot"');

  assert.equal(ch1('crop').how, 'Select R1-99 and press C to keep it as a Crop Tree. You can also choose another promising tree in Rack 1.');
  assert.match(new Map(SHORTCUTS).get('Left-drag'), /^Pan across/, 'the ? card names left-drag');
  assert.match(new Map(SHORTCUTS).get('Right-drag'), /^Rotate \(orbit\) the 2\.5D Stand Map\./, 'the ? card names right-drag');
  assert.ok(!/left (mouse )?button to turn/.test(ch1Text) && !/right button to slide/.test(ch1Text), 'the inverted wording is gone');
  ok('Chapter 1 marks its first tree by name and the ? card owns pan and rotate');

  assert.equal(ch1('crop').spotlight, undefined, 'the Crop Tree step no longer spotlights Overlays');
  assert.deepEqual({ ...ch1('crop').exampleTree }, { rack: 1, label: 'R1-99', button: 'Find R1-99' }, 'it offers the example tree instead');
  assert.deepEqual({ ...ch1('habitat').exampleTree }, { rack: 1, label: 'R1-122', button: 'Find R1-122' }, 'so does the first Habitat Tree step');
  assert.equal(ch1('habitat').spotlight, undefined);
  assert.equal(ch1('rack2-habitat').spotlight, 'overlays', 'the Rack 2 Habitat Tree step, which has no example, spotlights Overlays');
  // The guided control follows the player from the closed panel to the correct switch.
  assert.match(runner, /spot === 'overlays' && !state\.candidateFilter\?\.\[filter\][\s\S]{0,80}byId\('overlays-panel'\)\.hidden \? 'overlays-toggle' : 'cand-' \+ filter \+ '-toggle'/);
  assert.match(runner, /if \(show && hasGuidedControl\(step\)\) paintGuidedControl\(step\);\s*else clearSpotlights\(\);/);
  assert.match(runner, /const target = guidedControl\(step\);[\s\S]{0,200}clearSpotlights\(\);\s*if \(!visible\(target\)\) return;\s*target\.classList\.add\('tutorial-spotlight'\);\s*describeCue\(target, true\);/);
  assert.match(runner, /function clearSpotlights\(\)[\s\S]{0,120}node\.classList\.remove\('tutorial-spotlight'\);\s*if \(!node\.hasAttribute\('data-next-action'\)\) describeCue\(node, false\);/);
  const css = readFileSync(new URL('../../src/Ui/multi/multi.css', import.meta.url), 'utf8');
  assert.match(css, /\.tutorial-spotlight \{ outline: 3px solid var\(--gold-edge\) !important; outline-offset: 2px; box-shadow: 0 0 0 5px rgba\(241, 213, 142, \.25\);/);
  const escapeSrc = runner.match(/export function tutorialEscape\(\) \{\n([\s\S]*?)\n\}/);
  assert.ok(escapeSrc && escapeSrc[1].includes('clearSpotlights();'), 'tutorialEscape uses the shared clear path');
  ok('Overlays spotlight tracks the guided control and Escape clears it');

  // The first tree is named, its rivals are ticked in the Tree panel, and Show Crop Candidates waits until the player chooses alone.
  const cropStep = ch1('crop');
  assert.deepEqual(CHAPTER1.steps.slice(0, 6).map((s) => s.id), ['look-around', 'crop', 'mark', 'habitat', 'solo-one', 'solo-two']);
  assert.ok(!/candidate|Overlays|lens/i.test(cropStep.prompt + cropStep.how + ch1('mark').how), 'no Overlays passage or lens switch in the guided Crop Tree cards');
  assert.equal(cropStep.kind, 'action');
  assert.equal(ch1('mark').how, 'Select the marked tree. Tick one rival in the Tree panel, or two if needed. Choose Add to Fell Plan.');
  assert.match(ch1('solo-one').how, /^In Overlays, turn on Show Crop Candidates\./);
  assert.equal(ch1('rack1-framework').how, 'Open Overlays and choose Show Crop Candidates. Tab visits suggestions in this rack. With none showing, it visits marked Crop Trees. ' +
    'Shift+Tab goes back. C keeps a tree. Use 1–5 to tick rivals and Spacebar to add just those ticks.');
  assert.equal(ch1('walk-mark').overhead.how, ch1('rack1-framework').how, 'both halves teach the same keys');
  ok('the guided cards use the Tree panel; Show Crop Candidates and Tab arrive with the player\'s own choices');

  assert.ok(runner.includes("{ id: 'tutorial-step-prompt', class: 'tutorial-step-prompt' }, stepHeadline(step))"), 'card headline uses stepHeadline');
  assert.ok(/const text = step \? step\.prompt : ''/.test(runner), 'top-bar prompt keeps rendering step.prompt');
  const headlineSrc = runner.match(/export function stepHeadline\(step\) \{\n([^}]*)\n\}/);
  assert.ok(headlineSrc, 'stepHeadline is defined');
  const stepHeadline = new Function('step', headlineSrc[1]);
  assert.equal(stepHeadline({ title: 'T', prompt: 'P' }), 'T');
  assert.equal(stepHeadline({ title: '', prompt: 'P' }), 'P');
  assert.equal(stepHeadline({ prompt: 'P' }), 'P');
  ok('optional step title is the Learn-card headline, falling back to the prompt');

  const habitatStep = ch1('habitat');
  assert.equal(habitatStep.prompt, 'Look at the branches of R1-122. Keep a tree for wildlife.');
  assert.equal(habitatStep.how, 'Select R1-122 or another suitable tree and press H. On the map a dashed green ring suggests a tree. The unbroken double ring shows your choice.');
  assert.equal(habitatStep.why, 'Heavy branches and unusual features can provide shelter.');
  // The keyboard rhythm is one sentence on each half of Rack 1 (pinned above). It only drafts, and right-click stays off the cards.
  assert.deepEqual(CHAPTER1.steps.filter((s) => /Spacebar/.test(s.how + (s.overhead?.how ?? ''))).map((s) => s.id), ['rack1-framework', 'walk-mark']);
  assert.ok(!/right-click/i.test(ch1Text), 'the first releases stay on the panel route');
  assert.equal(STAGE_2.steps.find((s) => s.id === 'crop'), undefined, 'Stage 2 has no new-Crop-Tree step');
  ok('Stage 1 Habitat Tree wording, one keyboard rhythm on the two halves, and no Stage 2 marking step');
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

// The live Stage 3 counts the two beech on the starter racks, so no lesson
// asks for the whole-woodland evidence any more. The runner still carries that reader, its baseline repair and the history
// fallback, and any lesson can switch them on by naming plantingCompletedSinceBaseline. These cases therefore run the real runner
// on this fixture, which has the planting steps the checks were written for, put in the lesson's place while they run.
const starterCheck = { id: 'woodlandIsStarter' };
const fixtureStep = (id, check, extra = {}) => ({ id, kind: check ? 'action' : 'read', prompt: id, how: id, why: null,
  ...(check ? { check: { all: [starterCheck, check] } } : {}), ...extra });
const EVIDENCE_STEPS = [
  fixtureStep('compare1'), fixtureStep('regen-lens'), fixtureStep('inspect-gap'),
  fixtureStep('choose-planting', { id: 'broadleafPlantQueued' }),
  fixtureStep('review-plant-plan', { id: 'plantingCompletedSinceBaseline' }, { baselineFrom: 'choose-planting', progress: { kind: 'plantExecution' } }),
  fixtureStep('advance-regen', { id: 'stageThreeReviewComplete' }),
  fixtureStep('inspect-young-trees'),
];
async function withEvidenceLesson(body) {
  const live = LESSON.steps.splice(0, LESSON.steps.length, ...EVIDENCE_STEPS);
  try { await body(); } finally { LESSON.steps.splice(0, LESSON.steps.length, ...live); }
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
    shelters: [], // {shelterId, juvenileId, areaId}: made when an executed Shelter order matches a planting at the same point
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
    // R4: how the history route reads its two inputs. 'atomic' (default; what the repaired MultiApi.History.cs does, one host-lock
    // acquisition covers the fence check and the history read) validates the fence and builds the answer in one synchronous step,
    // so a concurrent Save v2 restore lands wholly before or wholly after it. 'split' models the R3 candidate's route: the fence is
    // checked against one root snapshot and the history read from a second one taken later, with the restore able to land between.
    historyModel: 'atomic',
    historyResults: [], // HTTP status of every history answer, in order
    restoreBeforeHistory: null, // one-shot: a Save v2 restore (second tab) that lands before the request is handled
    restoreBetweenCheckAndRead: null, // one-shot, 'split' model only: lands between the fence check and the history read
    restoreAfterHistory: null, // one-shot: lands after the request was answered
    failNextHistory: false, // one-shot: the next history request is answered 503 (a transient transport or budget failure)
  };
  world.source = () => ({ ecologicalYear: world.year, annualRevision: world.annualRevision, workRevision: world.workRevision, areaIds: RACKS.join(',') });
  world.fence = () => ({ sessionId: world.sessionId, source: world.source(), planStateRevision: world.planStateRevision });
  world.ecologyFor = (lanes) => ({
    planted: world.planted.filter((row) => lanes.includes(row.areaId)).map((row) => ({ ...row })),
    shelters: world.shelters.map((row) => ({ ...row })), patches: [],
    pendingPlanting: world.pending.map((order) => ({ ...order })), // whole-stand, never rack-filtered (MultiApi.Stand.cs)
    approvedPlanting: world.approved.map((order) => ({ ...order })),
  });
  // The frame the page holds: only the displayed racks' saplings, the engine's whole-stand source token and order lists.
  world.frame = (shown) => ({
    view: { ...world.fence(), areas: shown.map((areaId) => ({ areaId, cropTreeIds: [], trees: [] })), woodlandSummary: { cropTreeCount: 0, livingCount: 0 },
      pending: [], approved: null, events: [], experiment: { experimentId: 'x', manifestContentHash: 'h' } },
    ecology: world.ecologyFor(shown),
  });
  world.queue = (kind, areaId, speciesId, at = {}) => { world.pending.push({ orderId: 'O' + (world.pending.length + world.approved.length + 1), kind, areaId, ...(speciesId ? { speciesId } : {}), ...at }); world.planStateRevision++; };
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
        if (world.approved.some((other) => other.kind === 'Shelter' && other.areaId === order.areaId && other.xm === order.xm && other.zm === order.zm)) {
          world.shelters.push({ shelterId: 'SH' + record.juvenileId, juvenileId: record.juvenileId, areaId: order.areaId });
        }
      }
      world.workLog.push(record);
    }
    world.approved = [];
    world.workRevision = revision;
    world.planStateRevision++;
  };
  // A second tab's Save v2 load (MultiAreaContinuation.Restore): the SAME session object gets a different root and a freshly minted
  // session id. This branch has the same year and the same work revision as the original, and one Plant row for an oak named
  // PJ0001 on rack A at work revision 4 (juvenile ids are one counter per woodland history, so a divergent branch reuses them).
  world.restoreDivergentBranch = () => {
    world.sessionId = 'session-restored';
    world.workLog = [{ orderId: 'R1', kind: 'Plant', areaId: 'MA-A', speciesId: 'sessile-oak', juvenileId: 'PJ0001', workRevision: 4, ecologicalYear: 40 }];
    world.planted = [{ juvenileId: 'PJ0001', areaId: 'MA-A', speciesId: 'sessile-oak', isActive: true }];
    world.pending = [];
    world.approved = [];
    world.workRevision = 4;
    world.planStateRevision = 0;
    world.nextJuvenile = 2;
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
  const notFound = () => ({ status: 404, json: async () => ({ error: { code: 'NotFound', message: 'no such route' } }) });
  const noteHistoryRequest = (body) => {
    const sent = body && body.fence;
    world.historyRequests.push({ year: body ? body.year : null, workRevision: sent && sent.source ? sent.source.workRevision : null });
  };
  // The route's fence validation (ValidateFenceNotice, then the year checks), against the root as it stands NOW.
  const historyRefusal = (body) => {
    const fence = world.fence();
    const sent = body && body.fence;
    if (!sent || sent.sessionId !== fence.sessionId) return { code: 'PlayerSessionMismatch' };
    if (JSON.stringify(sent.source) !== JSON.stringify(fence.source)) return { code: 'PlayerSourceStale' };
    if (sent.planStateRevision !== fence.planStateRevision) return { code: 'PlayerPlanStateStale' };
    if (!Number.isInteger(body.year) || body.year > world.year) return { code: 'HistoryYearNotRecorded' };
    return null;
  };
  const refusedAnswer = (refusal) => {
    const fence = world.fence();
    world.historyResults.push(409);
    return { status: 409, json: async () => ({ fence, refusal: { ...refusal, message: refusal.code } }) };
  };
  // ReadHistoryYear(year): HistoryYearDetail (camelCase) read from the root as it stands NOW.
  const historyDetail = (year) => ({ workYear: year, observedYear: year + 1, currentEcologicalYear: world.year, hasRecordedData: true,
    workByArea: RACKS.map((areaId) => ({ areaId, workYear: year,
      plantingWork: world.workLog.filter((row) => row.areaId === areaId && row.ecologicalYear === year).map((row) => ({
        orderId: row.orderId, kind: row.kind, xM: 1, zM: 1, speciesId: row.speciesId, juvenileId: row.juvenileId, shelterId: null,
        patchId: null, workRevision: row.workRevision, planId: 'PLAN-' + row.workRevision, executionKey: 'EXEC-' + row.workRevision })) })) });
  const okAnswer = (year) => {
    const detail = historyDetail(year);
    world.historyResults.push(200);
    return { status: 200, json: async () => detail };
  };
  // 'atomic': the check and the read happen in this one synchronous step. Nothing can run between them, exactly as the repaired
  // route's single host-lock acquisition guarantees against Restore, Execute, Advance and the woodland swaps.
  const historyYear = (body) => {
    if (!world.historyAvailable) return notFound();
    noteHistoryRequest(body);
    const refusal = historyRefusal(body);
    return refusal ? refusedAnswer(refusal) : okAnswer(body.year);
  };
  // 'split' (the R3 candidate): the fence is validated against one snapshot; the history is read from another, afterwards.
  const splitHistoryYear = async (body) => {
    if (!world.historyAvailable) return notFound();
    noteHistoryRequest(body);
    const refusal = historyRefusal(body);
    if (refusal) return refusedAnswer(refusal);
    const gap = world.restoreBetweenCheckAndRead; // a second tab's Save v2 load, between ReadView() and ReadHistoryYear()
    world.restoreBetweenCheckAndRead = null;
    if (gap) gap();
    await Promise.resolve();
    return okAnswer(body.year);
  };
  const runOnce = (name) => { const hook = world[name]; world[name] = null; if (hook) hook(); };
  world.fetch = async (url, init) => {
    if (init && init.method === 'POST' && String(url) === 'api/multi/history/year') {
      world.inFlight++;
      try {
        await Promise.resolve();
        const body = JSON.parse(init.body);
        if (world.failNextHistory && world.historyAvailable) {
          world.failNextHistory = false;
          noteHistoryRequest(body);
          world.historyResults.push(503);
          return { status: 503, json: async () => ({ code: 'MultiViewPayloadBudgetExceeded' }) };
        }
        if (world.historyModel === 'split') {
          runOnce('restoreBeforeHistory');
          const answered = await splitHistoryYear(body);
          runOnce('restoreAfterHistory');
          return answered;
        }
        runOnce('restoreBeforeHistory');
        const answered = historyYear(body);
        runOnce('restoreAfterHistory');
        return answered;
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
  Object.assign(state, { lens: 'woodland', cellDetail: null });
  // woodlandChosen: the tutorial waits on the unchosen start-up woodland; these players have picked theirs.
  Object.assign(state, { woodlandChosen: true, economyEnabled: false, economy: null, recipe: { presetId: null, ...LESSON.starter }, reviewPreview: null, competition: null, scenes: {}, standOverview: null });
  const ctx = { world, browser, runner, shown: ['MA-A'] };
  // ctx.pinned: a tab that has not re-read the woodland keeps publishing the frame it holds (R4: the original tab while a second tab
  // loads a save into the same session). Unset (default) the page always shows the current world, as every earlier case assumes.
  const publish = () => { const frame = ctx.pinned || world.frame(ctx.shown); state.view = frame.view; state.ecology = frame.ecology; };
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
    const card = findNode(globalThis.document.getElementById('learn-step'), (node) => node.getAttribute('data-tutorial-step-id') !== null);
    return card ? card.getAttribute('data-tutorial-step-id') : null;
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

const INSPECTED_CELL = { lens: 'regeneration', overlay: 'light', mapMode: 'cell', cellDetail: { areaId: state.areaId, cohorts: [] } };

async function readPlantingIntro(ctx) {
  Object.assign(state, INSPECTED_CELL); // 'inspect-gap' counts only once a patch has been read in Regeneration
  for (const step of ['compare1', 'regen-lens', 'inspect-gap']) {
    assert.equal(ctx.step(), step);
    await ctx.continue();
  }
  assert.equal(ctx.step(), 'choose-planting');
}

async function reachChoosePlanting(label, rack = 'MA-A') {
  const ctx = await startCase(label);
  await ctx.show([rack]);
  await readPlantingIntro(ctx);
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
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['compare1', 'regen-lens', 'inspect-gap', 'choose-planting', 'review-plant-plan']);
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
    await readPlantingIntro(ctx);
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
    await readPlantingIntro(ctx);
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
  ({ [LESSON.lessonId]: { course: 4, completedStepIds, completed: false, activeStepId, baselines, thenSnapshot: null } });
const baselineOf = (ctx, stepId) => ctx.progress().lessons[LESSON.lessonId].baselines[stepId];

async function r3Regressions() {
  // R3 blocker 1: a same-session R1 baseline (lane-scoped plantedIds, no whole-woodland provenance) must not credit an old oak.
  // Seeded exactly as the review did: R1 baseline taken on rack B, one older oak on hidden rack A, unchanged session. The player
  // queues and approves a beech, cancels, then executes Spot Clear alone. Nothing was planted.
  await regressionCase('Chapter 2 R3: a stored R1 baseline cannot credit an older oak on another rack after a cancelled plan and a Spot Clear-only execution', async () => {
    const ctx = await startCase('r3-stale-r1-baseline',
      storedProgress(['compare1', 'regen-lens', 'inspect-gap'], 'choose-planting', { 'choose-planting': r1BaselineOnRackB() }));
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
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['compare1', 'regen-lens', 'inspect-gap', 'choose-planting']);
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
    await readPlantingIntro(ctx);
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
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['compare1', 'regen-lens', 'inspect-gap', 'choose-planting', 'review-plant-plan']);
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
    await readPlantingIntro(ctx);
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
    await readPlantingIntro(ctx);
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
    const ctx = await startCase('r3-stale-mid-chapter', storedProgress(['compare1', 'regen-lens', 'inspect-gap', 'choose-planting'], 'review-plant-plan',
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
    const ctx = await startCase('r3-stale-restart-empty', storedProgress(['compare1', 'regen-lens', 'inspect-gap', 'choose-planting'], 'review-plant-plan',
      { 'choose-planting': r1BaselineOnRackB(), 'review-plant-plan': { ...r1BaselineOnRackB() } }));
    await ctx.show(['MA-B']);
    assert.equal(ctx.step(), 'choose-planting');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['compare1', 'regen-lens', 'inspect-gap']);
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

// ---- 7. R4: the history fallback must not mix the fence's root with another root --------------------------------------------
// The R3 review's High blocker: ReadMultiHistoryYearAsync checked the caller's fence against Adapter.Read() and, separately, took
// ReadHistoryYear(year). A Save v2 load restores the SAME session object in place (new root, new session id) under
// multiHost.SyncLock, so it could land between the two, and the runner would credit the replacement root's Plant row to the
// original frame. R4 puts the fence check and the history read in ONE host-lock acquisition (no Core change needed: every path
// that can replace the root already runs under that lock). The C# cannot be executed from Node, so this section does three things:
//   1. the runner cases below drive the REAL runner against a fake route in two models, 'split' (the R3 route) and 'atomic' (the
//      repaired route), to show what the runner does with each answer. The split-model case is a CONTROL: it reproduces the R3
//      failure and so proves the atomic cases have the power to catch it. It is not a claim about the C#.
//   2. a source contract on the real C#: the fence check, the history read and every use of the active woodland are inside one
//      host-lock span with no await, and the replacement paths (Restore, SwapLocked, AtomicReplace, AdvanceYears, the command
//      routes) are covered by that same lock.
//   3. mutation witnesses for that contract: the R3 candidate's exact handler (embedded below, byte for byte from 5ecbc320) and
//      three mutants of the repaired handler (lock removed, lock on another object, a second history read outside the lock)
//      must each be reported as violating it.
// The production handler itself is exercised by r4/replay-csharp-witness.sh (see the R4 handoff); that harness is not run here.

const uiSource = (name) => readFileSync(new URL('../../src/Ui/' + name, import.meta.url), 'utf8');

// Replaces the inside of comments and string literals with spaces (length and newlines kept) so braces and keywords in text
// cannot confuse the span finder. Handles //, /* */, "..." (with escapes, interpolated or not) and 'c'.
function blankCSharp(source) {
  const out = source.split('');
  let i = 0;
  const blank = (from, to) => { for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' '; };
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (c === '/' && next === '/') { let j = source.indexOf('\n', i); if (j < 0) j = source.length; blank(i, j); i = j; continue; }
    if (c === '/' && next === '*') { let j = source.indexOf('*/', i + 2); j = j < 0 ? source.length : j + 2; blank(i, j); i = j; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < source.length && source[j] !== c) j += source[j] === '\\' ? 2 : 1;
      blank(i + 1, j);
      i = j + 1;
      continue;
    }
    i++;
  }
  return out.join('');
}

function matchBrace(code, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < code.length; i++) {
    if (code[i] === '{') depth++;
    else if (code[i] === '}' && --depth === 0) return i;
  }
  throw new Error('unbalanced braces');
}

function lockSpans(code, lockExpression = /lock\s*\(\s*multiHost\.SyncLock\s*\)\s*\{/g) {
  return [...code.matchAll(lockExpression)].map((match) => {
    const open = match.index + match[0].length - 1;
    return { start: match.index, open, close: matchBrace(code, open) };
  });
}

const insideAnyLock = (spans, index) => spans.some((span) => index > span.open && index < span.close);

// What the history-year route must look like. Returns the list of violations (empty = the contract holds).
function historyHandlerViolations(source) {
  const code = blankCSharp(source);
  const head = /\bTask ReadMultiHistoryYearAsync\s*\(\s*HttpContext context\s*\)\s*\{/.exec(code);
  if (!head) return ['the ReadMultiHistoryYearAsync handler was not found'];
  const open = head.index + head[0].length - 1;
  const body = code.slice(open, matchBrace(code, open) + 1);
  const locks = lockSpans(body);
  if (locks.length !== 1) return ['expected exactly one host-lock acquisition in the handler, found ' + locks.length];
  const [span] = locks;
  const before = body.slice(0, span.start);
  const inside = body.slice(span.open, span.close + 1);
  const after = body.slice(span.close + 1);
  const violations = [];
  // Every read of the woodland (and the capture of the active instance) belongs to the one locked step.
  for (const needle of ['multiHost.Current', 'Adapter.Read()', 'ValidateFenceNotice(', 'ReadHistoryYear(', 'GenesisStemCount']) {
    if (!inside.includes(needle)) violations.push(needle + ' is not inside the lock');
    if (before.includes(needle) || after.includes(needle)) violations.push(needle + ' is used outside the lock');
  }
  if (body.split('ReadHistoryYear(').length - 1 !== 1) violations.push('ReadHistoryYear must be called exactly once');
  if (/\bawait\b/.test(inside)) violations.push('an await inside the lock');
  if (!before.includes('ReadMultiRequestAsync')) violations.push('the request body must be read before the lock is taken');
  return violations;
}

// Every path that can change the root, the session id or the active woodland instance runs under the same host lock.
function replacementPathViolations() {
  const violations = [];
  const requireLocked = (file, needle, label) => {
    const code = blankCSharp(uiSource(file));
    const spans = lockSpans(code);
    const hits = [...code.matchAll(new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))];
    if (hits.length === 0) violations.push(label + ': not found in ' + file);
    for (const hit of hits) if (!insideAnyLock(spans, hit.index)) violations.push(label + ' is outside multiHost.SyncLock in ' + file);
  };
  requireLocked('MultiApi.Saves.cs', 'Session.Restore(', 'Save v2 Restore (in-place root replacement, new session id)');
  requireLocked('MultiApi.Saves.cs', 'multiHost.SwapLocked(', 'Save v3 woodland swap');
  requireLocked('MultiApi.Commands.cs', 'multiHost.SwapLocked(', 'Money-mode woodland swap');
  requireLocked('MultiApi.Commands.cs', 'command(active, request)', 'every command route (Execute, Advance, plan and planting edits)');
  requireLocked('MultiApi.History.cs', 'Session.AdvanceYears(', 'multi-year skip');
  // AtomicReplace (new-woodland) takes the host's own lock for the check, the build and the swap together.
  const host = blankCSharp(uiSource('MultiSessionHost.cs'));
  const atomic = /AtomicReplace\s*\([^)]*\)\s*\{/s.exec(host);
  if (!atomic) violations.push('AtomicReplace not found');
  else {
    const open = atomic.index + atomic[0].length - 1;
    const method = host.slice(open, matchBrace(host, open) + 1);
    const inner = lockSpans(method, /lock\s*\(\s*sync\s*\)\s*\{/g)[0];
    if (!inner || !method.slice(inner.open, inner.close).includes('Volatile.Write(ref current')) violations.push('AtomicReplace swaps outside the host lock');
  }
  return violations;
}

// The R3 candidate's handler, byte for byte from 5ecbc320 (Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs lines 181-237).
const R3_CANDIDATE_HANDLER = `    private async Task ReadMultiHistoryYearAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiHistoryYearRequest>(context, MultiHistoryYearMembers);
        if (request is null) return;
        var active = multiHost.Current;
        var currentView = active.Adapter.Read();
        var budget = ActiveStandBudget(currentView.Areas.Count, active.Session.GenesisStemCount);
        Notice? fenceRefusal = ValidateFenceNotice(request.Fence!, currentView);
        if (fenceRefusal is not null)
        {
            await WriteBoundedJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiHistoryYearRefusalPayload(FenceOf(currentView), BoundSessionViewForAux(currentView), fenceRefusal), budget);
            return;
        }

        int year = request.Year!.Value;
        if (year < 0)
        {
            await WriteBoundedJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiHistoryYearRefusalPayload(FenceOf(currentView), BoundSessionViewForAux(currentView),
                    new Notice("HistoryYearInvalid", "history year must be non-negative")), budget);
            return;
        }
        if (year > currentView.Source.EcologicalYear)
        {
            await WriteBoundedJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiHistoryYearRefusalPayload(FenceOf(currentView), BoundSessionViewForAux(currentView),
                    new Notice("HistoryYearNotRecorded",
                        FormattableString.Invariant($"year {year} exceeds the current ecological year ({currentView.Source.EcologicalYear}) and has no recorded data"))), budget);
            return;
        }

        HistoryYearDetail detail;
        try
        {
            detail = active.Session.ReadHistoryYear(year);
        }
        catch (P1Refusal refusal)
        {
            var fresh = active.Adapter.Read();
            await WriteBoundedJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiHistoryYearRefusalPayload(FenceOf(fresh), BoundSessionViewForAux(fresh),
                    new Notice(refusal.Code, refusal.Message)), budget);
            return;
        }

        if (!detail.HasRecordedData)
        {
            await WriteBoundedJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiHistoryYearRefusalPayload(FenceOf(currentView), BoundSessionViewForAux(currentView),
                    new Notice("HistoryYearNotRecorded",
                        FormattableString.Invariant($"year {year} has no recorded work or annual outcome in this session"))), budget);
            return;
        }

        await WriteBoundedJsonAsync(context, StatusCodes.Status200OK, detail, budget);
    }`;

// The reviewed scenario: a Chapter 2 player whose pre-work saplings are unknown executes a Spot Clear-only plan (nothing is
// planted), this tab holds that frame, and a second tab loads a save into the same session. `hook` names the world's one-shot
// restore hook to arm, i.e. when the load lands relative to the history route. Returns after the runner's reads have run.
async function spotClearOnlyThenRestore(label, model, hook) {
  const ctx = await startCase(label);
  const { world } = ctx;
  world.historyAvailable = true;
  world.historyModel = model;
  const release = world.hold('MA-A'); // the first whole-woodland read is slow: the pre-work saplings stay unknown
  await ctx.show(['MA-B']); // the older oak PJ0001 stands on rack A; the display is rack B
  await readPlantingIntro(ctx);
  world.queue('Plant', 'MA-B', 'beech');
  await ctx.show(['MA-B']);
  assert.equal(ctx.step(), 'review-plant-plan');
  release();
  world.cancel();
  world.queue('SpotClear', 'MA-B');
  world.approve();
  world.execute(); // work revision 4: a SpotClear row only; nothing was planted
  ctx.pinned = world.frame(['MA-B']); // this tab holds the original root's frame; it has not re-read
  // The runner asks for the rack evidence and the executed-planting record in the same render. Here the first history attempt
  // fails transiently, so the evidence of the ORIGINAL root (all three racks, at revision 4) is in the runner's hands before
  // the retry, as in the reviewed witness ("its revision-4 rack replies and frame still describe tab A's original root").
  world.failNextHistory = true;
  await ctx.show(['MA-B']);
  assert.deepEqual(world.historyResults, [503], 'the first history attempt failed transiently');
  assert.deepEqual([...new Set(world.reads.filter((read) => read.workRevision === 4).map((read) => read.lane))].sort(), RACKS,
    'the original root\'s rack evidence is in hand');
  assert.equal(ctx.step(), 'review-plant-plan');
  world[hook] = () => world.restoreDivergentBranch(); // the second tab's load lands relative to the retry as armed
  await ctx.runTimers(400); // the retry back-off elapses; the history request is sent
  return ctx;
}

async function r4Cases() {
  // (2) the source contract on the real C#, (3) its mutation witnesses ------------------------------------------------------------
  await regressionCase('Chapter 2 R4: the history-year route takes its fence check and its history read in one host-lock step, and every woodland-replacing path holds that lock', async () => {
    assert.deepEqual(historyHandlerViolations(uiSource('MultiApi.History.cs')), []);
    assert.deepEqual(replacementPathViolations(), []);
  });

  await regressionCase('Chapter 2 R4: the contract rejects the R3 candidate\'s split-snapshot handler and three mutants of the repaired one', async () => {
    const legacy = historyHandlerViolations(R3_CANDIDATE_HANDLER);
    assert.ok(legacy.length > 0, 'the R3 handler must violate the contract');
    assert.ok(legacy.some((message) => /exactly one host-lock acquisition/.test(message)), 'it takes no host lock at all: ' + legacy.join('; '));
    const repaired = uiSource('MultiApi.History.cs');
    const handlerStart = repaired.indexOf('private async Task ReadMultiHistoryYearAsync');
    assert.ok(handlerStart > 0);
    const mutate = (from, to) => {
      const at = repaired.indexOf(from, handlerStart);
      assert.ok(at > 0, 'mutation anchor present: ' + from);
      return repaired.slice(0, at) + to + repaired.slice(at + from.length);
    };
    // Mutant A: the lock is removed (the block stays), which is exactly the R3 shape.
    assert.ok(historyHandlerViolations(mutate('lock (multiHost.SyncLock)', '')).length > 0, 'lock removed');
    // Mutant B: the lock is taken on something other than the host lock, so Restore can still interleave.
    const other = historyHandlerViolations(mutate('lock (multiHost.SyncLock)', 'lock (new object())'));
    assert.ok(other.some((message) => /exactly one host-lock acquisition/.test(message)), 'a different lock object: ' + other.join('; '));
    // Mutant C: the history read is moved out of the locked step (a second, later snapshot).
    const moved = mutate('var read = active.Session.ReadHistoryYear(year);', 'var read = multiHost.Current.Session.ReadHistoryYear(year);')
      .replace('        if (detail is not null)', '        var late = multiHost.Current.Session.ReadHistoryYear(0);\n        if (detail is not null)');
    assert.ok(historyHandlerViolations(moved).length > 0, 'a second history read outside the lock');
  });

  // (1) the runner against the fake route ---------------------------------------------------------------------------------------
  // CONTROL. The R3 route (split snapshot) with a Save v2 load landing between its two snapshots hands the original frame the
  // replacement root's Plant row, and the runner credits it. This reproduces the review's witness, so a pass of the cases below
  // is meaningful. The runner cannot tell: it trusts a 200 as belonging to the fence it sent, which is only true if the route is
  // atomic. That is the C# contract above.
  await regressionCase('Chapter 2 R4 control: the R3 split-snapshot route credits a replacement root\'s planting to a Spot Clear-only original action (the defect, reproduced)', async () => {
    const ctx = await spotClearOnlyThenRestore('r4-control-split', 'split', 'restoreBetweenCheckAndRead');
    const { world } = ctx;
    assert.deepEqual(world.historyResults, [503, 200], 'the retry was answered 200 although its fence belonged to the original root');
    assert.equal(world.sessionId, 'session-restored', 'the restore landed between the fence check and the read');
    assert.equal(ctx.step(), 'advance-regen', 'the replacement root\'s Plant row was credited to the original frame');
  });

  // The repaired route: the same restore can only land before the request is handled or after it was answered.
  await regressionCase('Chapter 2 R4: restore lands before the history request is handled, the route refuses it 409 and the Spot Clear-only action stays uncredited', async () => {
    const ctx = await spotClearOnlyThenRestore('r4-atomic-before', 'atomic', 'restoreBeforeHistory');
    const { world } = ctx;
    assert.equal(world.sessionId, 'session-restored');
    assert.deepEqual(world.historyResults, [503, 409], 'the retry met the replaced root and was refused: ' + world.historyResults);
    assert.equal(ctx.step(), 'review-plant-plan', 'no completion from a replaced root');
    for (const wait of [1000, 2500, 5000]) await ctx.runTimers(wait); // the remaining quick retries meet the same refusal
    assert.ok(world.historyResults.length >= 3 && world.historyResults.slice(1).every((status) => status === 409), 'refused every time: ' + world.historyResults);
    assert.equal(ctx.step(), 'review-plant-plan', 'retries never turn the replacement root into credit');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['compare1', 'regen-lens', 'inspect-gap', 'choose-planting']);
  });

  await regressionCase('Chapter 2 R4: restore lands after the history request was answered, the answer describes the original root and the Spot Clear-only action stays uncredited', async () => {
    const ctx = await spotClearOnlyThenRestore('r4-atomic-after', 'atomic', 'restoreAfterHistory');
    const { world } = ctx;
    assert.equal(world.sessionId, 'session-restored', 'the restore landed after the answer');
    assert.deepEqual(world.historyResults.slice(0, 2), [503, 200], 'the retry was answered 200 with the original root\'s record (its fence was valid at the time)');
    assert.equal(ctx.step(), 'review-plant-plan', 'the original root\'s record holds a SpotClear row and an older Plant row, neither is new planting');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['compare1', 'regen-lens', 'inspect-gap', 'choose-planting']);
  });

  // Genuine planting on the same root, with the pre-work saplings unknown, through the real fallback and the atomic route, for
  // both broadleaf species the chapter accepts: it must advance, exactly once, and stay advanced.
  for (const species of ['sessile-oak', 'beech']) {
    await regressionCase('Chapter 2 R4: genuine same-root ' + species + ' planting advances cleanly through the history fallback', async () => {
      const ctx = await startCase('r4-genuine-' + species);
      const { world } = ctx;
      world.historyAvailable = true;
      assert.equal(world.historyModel, 'atomic');
      const release = world.hold('MA-A'); // the pre-work read is slow and will be refused after the work moved on
      await ctx.show(['MA-B']);
      await readPlantingIntro(ctx);
      assert.equal(ctx.step(), 'choose-planting');
      world.queue('Plant', 'MA-A', species);
      await ctx.show(['MA-B']);
      assert.equal(ctx.step(), 'review-plant-plan');
      assert.equal(baselineOf(ctx, 'choose-planting').plantedIds, null, 'no pre-work evidence has been acquired');
      release();
      world.approve();
      world.execute(); // PJ0002 stands on hidden rack A
      await ctx.show(['MA-B']);
      assert.equal(ctx.step(), 'advance-regen', 'the engine\'s execution record credits the genuine sapling');
      assert.ok(world.historyResults.length >= 1 && world.historyResults.every((status) => status === 200), 'production-shaped success: ' + world.historyResults);
      assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, ['compare1', 'regen-lens', 'inspect-gap', 'choose-planting', 'review-plant-plan']);
      await ctx.show(['MA-A']);
      await ctx.show(['MA-C']);
      assert.equal(ctx.step(), 'advance-regen', 'and it stays on the next step');
    });
  }
}

// ---- 8. the live Stage 3 through the real runner -----------------------------------------------------------------------------
async function liveLessonCases() {
  const begun = () => storedProgress(['gap', 'inspect-gap'], 'choose-planting', {});
  const at = { areaId: 'MA-B', xm: 4, zm: 5 };
  const settleWith = async (ctx) => ctx.show(['MA-A', 'MA-B', 'MA-C']);

  await regressionCase('Stage 3: the comparison card needs a patch read in Regeneration before it can be left', async () => {
    const ctx = await startCase('live-inspect-gap', storedProgress(['gap'], 'inspect-gap', {}));
    await settleWith(ctx);
    for (const seen of [{}, { lens: 'regeneration' }, { lens: 'woodland', cellDetail: { cohorts: [] } }]) {
      Object.assign(state, { lens: 'woodland', cellDetail: null }, seen);
      await settleWith(ctx);
      await ctx.continue();
      assert.equal(ctx.step(), 'inspect-gap', 'no patch read yet: ' + JSON.stringify(seen));
    }
    Object.assign(state, INSPECTED_CELL);
    await settleWith(ctx);
    await ctx.continue();
    assert.equal(ctx.step(), 'choose-planting');
  });

  for (const [species, expected] of [['sessile-oak', 'choose-planting'], ['beech', 'pin-beech']]) {
    await regressionCase('Stage 3: old one-tree review with ' + species + ' resumes at ' + expected, async () => {
      const entry = storedProgress(['gap', 'inspect-gap', 'choose-planting'], 'review-plant-plan', {});
      const ctx = await startCase('old-review-' + species, entry);
      ctx.world.queue('Plant', 'MA-B', species, at);
      ctx.world.queue('Shelter', 'MA-B', null, at);
      await settleWith(ctx);
      assert.equal(ctx.step(), expected);
    });
  }

  await regressionCase('Stage 3: a shelter, a cancelled plan and a Spot Clear cannot replace the second beech', async () => {
    const ctx = await startCase('live-false-completion', begun());
    const { world } = ctx; // the older oak on rack A has no shelter
    await settleWith(ctx);
    assert.equal(ctx.step(), 'choose-planting');
    world.queue('Plant', 'MA-B', 'beech', at);
    await settleWith(ctx);
    assert.equal(ctx.step(), 'pin-beech', 'the first beech needs no shelter');
    world.queue('Shelter', 'MA-B', null, at);
    await settleWith(ctx);
    assert.equal(ctx.step(), 'pin-beech', 'a shelter is not another tree');
    world.queue('Plant', 'MA-B', 'beech', { ...at, xm: 10 });
    await settleWith(ctx);
    assert.equal(ctx.step(), 'review-plant-plan');
    world.approve();
    await settleWith(ctx);
    assert.equal(ctx.step(), 'review-plant-plan', 'approval is not execution');
    world.cancel();
    world.queue('SpotClear', 'MA-B');
    world.approve();
    world.execute();
    await settleWith(ctx);
    assert.equal(ctx.step(), 'choose-planting', 'the older oak and a Spot Clear do not count');
  });

  const beech = (id, plantingYear) => ({ juvenileId: id, areaId: 'MA-B', speciesId: 'beech', plantingYear, isActive: true });
  const growing = (year, step = 'advance-regen') => storedProgress(EXPECTED_STEPS.slice(0, EXPECTED_STEPS.indexOf(step)), step,
    { 'pin-beech': { sessionId: 'session-reg' }, 'advance-regen': { sessionId: 'session-reg', year } });

  await regressionCase('Stage 3: a later planting date delays inspection, an earlier one restores it, even after death', async () => {
    const ctx = await startCase('review-date', growing(32, 'inspect-young-trees'));
    const { world } = ctx;
    world.sessionId = 'loaded-later';
    world.planted = [beech('third', 41), beech('first', 31), beech('second', 39)];
    await settleWith(ctx);
    assert.equal(ctx.step(), 'advance-regen');
    assert.equal(baselineOf(ctx, 'advance-regen').year, 38);
    world.sessionId = 'loaded-earlier';
    world.planted = [beech('first', 35), beech('second', 37)];
    for (const tree of world.planted) Object.assign(tree, { alive: false, isActive: false });
    await settleWith(ctx);
    assert.equal(ctx.step(), 'inspect-young-trees');
    assert.equal(baselineOf(ctx, 'advance-regen').year, 36);
    await ctx.continue();
    assert.equal(ctx.progress().lessons[LESSON.lessonId].completed, true);
    world.sessionId = 'loaded-empty';
    world.planted = [];
    await settleWith(ctx);
    assert.equal(ctx.step(), 'choose-planting');
    assert.equal(ctx.progress().lessons[LESSON.lessonId].completed, false);
  });

  await regressionCase('Stage 3: loading while paused on the completion card reopens the unfinished planting', async () => {
    const ctx = await startCase('paused-load', growing(36, 'inspect-young-trees'));
    ctx.world.planted = [beech('first', 37), beech('second', 37)];
    await settleWith(ctx);
    await ctx.continue();
    assert.equal(ctx.progress().lessons[LESSON.lessonId].completed, true);
    hooks.exitGuidedTutorial();
    ctx.world.sessionId = 'restored';
    ctx.world.planted.pop();
    await settleWith(ctx);
    const course = ctx.progress();
    assert.equal(course.activeLessonId, null);
    assert.equal(course.lessons[LESSON.lessonId].completed, false);
    assert.equal(course.lessons[LESSON.lessonId].activeStepId, 'pin-beech');
  });

  await regressionCase('Stage 3: a save ahead of the card uses the recorded execution date through reload', async () => {
    const ctx = await startCase('ahead', begun());
    ctx.world.planted = [beech('first', 34), beech('second', 38)];
    await settleWith(ctx);
    assert.equal(ctx.step(), 'advance-regen');
    assert.equal(baselineOf(ctx, 'advance-regen').year, 37);
    const reload = await startCase('ahead-reload', ctx.progress().lessons);
    reload.world.planted = ctx.world.planted;
    await settleWith(reload);
    assert.equal(reload.step(), 'advance-regen');
    reload.world.year = 41;
    await settleWith(reload);
    assert.equal(reload.step(), 'inspect-young-trees');
    reload.world.sessionId = 'loaded-two-drafts';
    reload.world.planted = [];
    for (const xm of [4, 10]) reload.world.queue('Plant', 'MA-B', 'beech', { ...at, xm });
    reload.world.approve();
    await settleWith(reload);
    assert.equal(reload.step(), 'review-plant-plan');
  });

  for (const route of ['revisit', 'legacy-beech', 'legacy-oak']) {
    await regressionCase('Stage 3: keep ' + route + ' on reload and exact slot restore only', async () => {
      const entry = storedProgress(['gap', 'inspect-gap', 'choose-planting', 'review-plant-plan'], 'advance-regen',
        { 'choose-planting': { sessionId: 'session-reg', revisit: route === 'revisit' },
          'advance-regen': { sessionId: 'session-reg', year: 38 } });
      const ctx = await startCase(route, entry);
      if (route === 'revisit') ctx.world.planted = [];
      if (route === 'legacy-beech') ctx.world.planted = [beech('first', 39)];
      await settleWith(ctx);
      assert.equal(ctx.step(), 'advance-regen');
      hooks.lessonSaved(state.view, { slot: 'patch', checksum: 'saved' });
      const reload = await startCase(route + '-reload', ctx.progress().lessons);
      reload.world.planted = ctx.world.planted;
      await settleWith(reload);
      assert.equal(reload.step(), 'advance-regen');
      reload.world.sessionId = 'different';
      hooks.lessonLoaded(reload.world.frame(['MA-A', 'MA-B']).view, 'patch', { checksum: 'other' });
      await settleWith(reload);
      assert.equal(reload.step(), route === 'legacy-beech' ? 'pin-beech' : 'choose-planting');
      reload.world.sessionId = 'restored';
      hooks.lessonLoaded(reload.world.frame(['MA-A', 'MA-B']).view, 'patch', { checksum: 'saved' });
      await settleWith(reload);
      assert.equal(reload.step(), 'advance-regen');
      reload.world.year = 42;
      await settleWith(reload);
      assert.equal(reload.step(), 'inspect-young-trees');
    });
  }

  await regressionCase('Stage 3: executing both beech moves on once, then waits for the four-year review', async () => {
    const ctx = await startCase('live-genuine', begun());
    const { world } = ctx;
    await settleWith(ctx);
    world.queue('Plant', 'MA-B', 'beech', at);
    world.queue('Plant', 'MA-B', 'beech', { ...at, xm: 10 });
    world.queue('Shelter', 'MA-B', null, at);
    await settleWith(ctx);
    world.approve();
    world.execute();
    await settleWith(ctx);
    assert.equal(ctx.step(), 'advance-regen');
    assert.deepEqual(ctx.progress().lessons[LESSON.lessonId].completedStepIds, EXPECTED_STEPS.slice(0, 6));
    world.year = 43;
    world.annualRevision += 3;
    await settleWith(ctx);
    assert.equal(ctx.step(), 'advance-regen', 'three years is not the review');
    world.year = 44;
    world.annualRevision += 1;
    await settleWith(ctx);
    assert.equal(ctx.step(), 'inspect-young-trees');
    assert.equal(world.historyRequests.length, 0);
    assert.deepEqual(world.reads, [], 'the live lesson asks for no whole-woodland read');
  });
}

if (R4_ONLY) {
  await withEvidenceLesson(r4Cases);
} else if (R3_ONLY) {
  await withEvidenceLesson(r3Regressions);
} else {
  if (!REGRESSIONS_ONLY) staticSuite();
  await withEvidenceLesson(async () => {
    await regressions();
    if (!REGRESSIONS_ONLY) {
      await evidenceTimingCases();
      await r3Regressions();
      await r3ExtraCases();
      await r4Cases();
    }
  });
  if (!REGRESSIONS_ONLY) await liveLessonCases();
}

const failed = caseResults.filter((result) => !result.pass);
console.log('\n' + n + ' tutorial-planting assertions PASS' + (failed.length > 0 ? ', ' + failed.length + ' FAILED' : '') +
  (REGRESSIONS_ONLY ? ' (regression replay only)' : ''));
process.exit(failed.length > 0 ? 1 : 0);
