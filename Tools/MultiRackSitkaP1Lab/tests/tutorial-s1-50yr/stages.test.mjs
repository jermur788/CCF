// Scenario 1 as a 5-stage, 50-year pure-forestry tutorial (S1-50YR) — targeted suite.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/tutorial-s1-50yr/stages.test.mjs
//
// (a) all five stages exist, chain in order and every step's check resolves through the real checks.js against synthetic
//     engine snapshots (a passing state and failing states); Continue-only (read) steps are listed by name;
// (b) no 15% minimum-thinning floor, no player-facing "lane"/"lanes" and no "permanent" Habitat Tree wording in tutorial copy;
// (c) tutorial progress migration: an old-shape stored state with unknown/removed step ids and a stale activeStepId loads
//     without throwing, keeps what it can, and never reads or writes any key other than ccf.multi.tutorial.v1;
// (d) the real runner (in a small DOM stand-in, like tests/tutorial-planting/chapter2.test.mjs) resumes a stale state, shows
//     Stage 1's Then picture in Stage 2, ends Scenario 1 without a dead "next" button and groups the menu by scenario.
// It does NOT run a browser, the C# UI server or the simulation; a rendered, engine-backed playthrough is a separate gate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { FAST_RHYTHM, LESSON as STAGE_1, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as STAGE_3, STAGE_4, STAGE_5 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSON as TIMBER, S2_HILLSIDE_GROUND, S2_MIXED_SPECIES, S2_TIMBER_QUOTES_EXTEND } from '../../src/Ui/multi/tutorial/lessons/03-timber-habitat.js';
import { LESSON as S3_OUTLINE } from '../../src/Ui/multi/tutorial/lessons/04-whole-woodland.js';
import { LESSON as CONTROLS } from '../../src/Ui/multi/tutorial/lessons/controls.js';
import { CHROME, LESSONS, OPENING_CHOICES, SCENARIOS, isStartable, lessonById, lessonsOfScenario } from '../../src/Ui/multi/tutorial/curriculum.js';
import { CHECKS, buildWholeWoodlandEvidence, checkIdsOf, evaluateCheck, isCheckable, progressFigures, rackIdsOf } from '../../src/Ui/multi/tutorial/checks.js';
import { EXPLANATIONS, hooks, state } from '../../src/Ui/multi/store.js';
import { topicById } from '../../src/Ui/multi/encyclopedia/discovery.js';
import { STAND_INSPECTION_RING_LEGEND } from '../../src/Ui/multi/map/view25d/turntable.js';

let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };
const STAGES = [STAGE_1, STAGE_2, STAGE_3, STAGE_4, STAGE_5];
const STORAGE_KEY = 'ccf.multi.tutorial.v1';
const src = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');

// ---- (a) the five stages -------------------------------------------------------------------------------------------------

assert.deepEqual(STAGES.map((s) => s.lessonId), ['01-reading-releasing', 's1-02-second-thinning', '02-bringing-on-next-generation',
  's1-04-expanding-light', 's1-05-fifty-year-woodland']);
assert.deepEqual(STAGES.map((s) => s.stage), [1, 2, 3, 4, 5]);
assert.deepEqual(STAGES.map((s) => s.chapterLabel), ['Stage 1', 'Stage 2', 'Stage 3', 'Stage 4', 'Stage 5']);
for (const stage of STAGES) {
  assert.equal(stage.scenarioId, 'scenario-1', stage.lessonId + ' belongs to Scenario 1');
  assert.equal(isStartable(stage), true, stage.lessonId + ' is startable (no locked stage)');
  assert.equal(lessonById(stage.lessonId), stage, stage.lessonId + ' is registered');
  assert.ok(stage.title.startsWith('Stage ' + stage.stage + ': '), stage.lessonId + ' title names its stage');
}
assert.deepEqual(lessonsOfScenario('scenario-1'), STAGES, 'Scenario 1 is exactly the five stages, in order');
// Stage years named in the blurbs: 0–4, 4–8, 8–12, 12–24, 24–50.
assert.deepEqual(STAGES.map((s) => s.blurb.match(/^Year (\d+) to (\d+)\./).slice(1).map(Number)), [[0, 4], [4, 8], [8, 12], [12, 24], [24, 50]]);
// Each stage hands on to the next; the last one has no next lesson.
for (let i = 0; i < 4; i++) assert.equal(STAGES[i].completion.nextLessonId, STAGES[i + 1].lessonId, 'stage ' + (i + 1) + ' leads to stage ' + (i + 2));
assert.equal(STAGE_5.thenNowFrom, STAGE_1.lessonId, 'Year 50 comparison uses the original Stage 1 reading');
assert.equal(STAGE_5.completion.nextLessonId, null, 'Stage 5 ends the scenario');
ok('five Scenario 1 stages, registered, startable, in order, Year 0→4→8→12→24→50, each handing on to the next');

// Money off, pure Sitka, two racks, storms off: one starter recipe for every stage that declares one.
assert.equal(STAGE_1.starter.economyEnabled, false);
assert.equal(STAGE_1.starter.laneCount, 2);
assert.equal(STAGE_1.starter.speciesMix, 'PureSitka');
assert.equal(STAGE_1.starter.stormModel, 0);
for (const stage of [STAGE_2, STAGE_3, STAGE_4, STAGE_5]) assert.deepEqual({ ...stage.starter }, { ...STAGE_1.starter }, stage.lessonId + ' starter');
assert.deepEqual(STAGE_1.lenses, ['woodland']);
assert.deepEqual(STAGE_2.lenses, ['woodland']);
for (const stage of [STAGE_3, STAGE_4, STAGE_5]) assert.deepEqual(stage.lenses, ['woodland', 'regeneration']);
assert.equal(OPENING_CHOICES.find((c) => c.key === 'guided').lessonId, STAGE_1.lessonId, 'Start Guided Tutorial starts Stage 1');
assert.deepEqual(OPENING_CHOICES.map((c) => c.key), ['guided', 'controls', 'none'], 'stored opening keys unchanged');
ok('one Money-off, storms-off, 2-rack Sitka starter; lens limits per stage; the opening choices are unchanged');

// Lesson card shape (the shape every existing card and the copy editor already use). All player strings live in the data.
// `note` is optional in the shared shape (the controls fast path has none; runner.js skips it), required in every stage.
for (const stage of STAGES) for (const step of stage.steps) assert.ok(typeof step.note === 'string' && step.note.trim(), stage.lessonId + '/' + step.id + ' note');
const STEP_FIELDS = ['prompt', 'how', 'why'];
for (const lesson of LESSONS) {
  assert.equal(lesson.schemaVersion, 1, lesson.lessonId);
  assert.ok(['available', 'parked', 'outline'].includes(lesson.availability), lesson.lessonId + ' availability');
  for (const field of ['lessonId', 'title', 'blurb', 'intro']) assert.equal(typeof lesson[field], 'string', lesson.lessonId + ' ' + field);
  assert.ok(Array.isArray(lesson.steps));
  assert.equal(new Set(lesson.steps.map((s) => s.id)).size, lesson.steps.length, lesson.lessonId + ' step ids are unique');
  for (const step of lesson.steps) {
    for (const field of STEP_FIELDS) assert.ok(typeof step[field] === 'string' && step[field].trim(), lesson.lessonId + '/' + step.id + ' ' + field);
    assert.ok(['read', 'action'].includes(step.kind), lesson.lessonId + '/' + step.id + ' kind');
    if (step.kind === 'action') assert.ok(step.check, lesson.lessonId + '/' + step.id + ' action has a check');
    if (step.howTopic) assert.ok(topicById(step.howTopic), step.id + ' howTopic resolves');
    if (step.explainId) assert.ok(EXPLANATIONS[step.explainId], step.id + ' explainId resolves');
    if (step.baselineFrom) assert.ok(lesson.steps.some((s) => s.id === step.baselineFrom), step.id + ' baselineFrom names a step');
  }
}
for (const stage of STAGES) {
  for (const step of stage.steps) assert.ok(step.prompt.length <= 60, stage.lessonId + '/' + step.id + ' prompt fits the top bar: ' + step.prompt);
}
ok('every card has the shared lesson shape; howTopic, explainId and baselineFrom resolve; stage prompts fit the top bar');

// Every check resolves through the real checks.js, and each action step is checked by engine facts only.
const READ_STEPS = {};
for (const stage of STAGES) {
  READ_STEPS[stage.lessonId] = stage.steps.filter((s) => s.kind === 'read').map((s) => s.id);
  for (const step of stage.steps) {
    if (step.kind === 'read') { assert.equal('check' in step, false, step.id + ' is Continue-only and claims no check'); continue; }
    assert.equal(isCheckable(step.check), true, stage.lessonId + '/' + step.id + ' check resolves');
    for (const id of checkIdsOf(step.check)) assert.ok(Object.hasOwn(CHECKS, id), step.id + ' uses known check ' + id);
  }
}
// The Continue-only steps, named (no honest read-only check exists for reading, camera moves, lens or overlay choices).
assert.deepEqual(READ_STEPS, {
  // S1 final behaviour fixes (2026-12-22): Stage 1's History card completes through its saved Continue, not while the
  // History drawer happens to be open (that screen state is not kept across a reload or a Load).
  // Playtest R3 (2026-12-23): the Overhead scan of Rack 1 after the second 3D walk is a Continue-only read step.
  // Sub-Job 2B (2026-12-25): the two navigation cards are Continue-only (no honest check sees a camera move) and the History
  // card is gone from Stage 1.
  // S1 reshuffle (2026-12-25): the marks check has its own card, and the Rack 2 walk after the cut is Continue-only, so it is
  // never a dead end without 3D.
  '01-reading-releasing': ['look-around', 'overhead-view', 'stand-metrics', 'check-marks', 'overhead-scan', 'draft-review', 'rack2-walk', 'growthResponse'],
  // Playtest UI pass 2026-12-12: Stage 2 reviews the growth of the Crop Trees the player already has ('review') instead of
  // stepping through new candidates.
  's1-02-second-thinning': ['review'],
  '02-bringing-on-next-generation': ['compare1', 'regen-lens', 'inspect-gap', 'inspect-young-trees', 'chapter2-complete'],
  's1-04-expanding-light': ['cycle-rhythm', 'quiet-review'],
  's1-05-fifty-year-woodland': ['long-view', 'understorey', 'compare-0-50'],
});
console.log('   Continue-only steps: ' + Object.entries(READ_STEPS).map(([id, steps]) => id + ' [' + steps.join(', ') + ']').join('; '));
ok('every action step resolves through checks.js; the Continue-only steps are named and carry no check');

// ---- synthetic engine snapshots ------------------------------------------------------------------------------------------
const RACKS = ['MA-A', 'MA-B'];
const RECIPE = { presetId: null, ...STAGE_1.starter };
const fell = (treeId) => ({ areaId: 'MA-A', treeId, kind: 'Fell' });

// The runner injects the lesson's starter into woodlandIsStarter (runner.js bindCheck); mirror that here.
const bind = (spec, lesson) => (Array.isArray(spec.all) ? { all: spec.all.map((p) => bind(p, lesson)) }
  : Array.isArray(spec.any) ? { any: spec.any.map((p) => bind(p, lesson)) }
    : spec.id === 'woodlandIsStarter' ? { id: spec.id, params: { starter: lesson.starter || null } } : spec);
// Every {id, params} leaf of a spec; for `any`, only the branch chosen by `branch`.
const leaves = (spec, branch) => (Array.isArray(spec.all) ? spec.all.flatMap((p) => leaves(p, branch))
  : Array.isArray(spec.any) ? leaves(spec.any[branch], branch) : [spec]);
const hasAny = (spec) => Boolean(spec) && (Array.isArray(spec.any) || (Array.isArray(spec.all) && spec.all.some(hasAny)));

// Builds one engine state (and the step baseline) that makes every leaf of the spec true at once.
function passingState(spec, branch = 0) {
  const f = { year: 0, workRevision: 3, crop: 0, habitat: 0, pending: [], events: [], cropIds: [], competition: null,
    historyOpen: false, standInspectionOpen: false, orders: null, planted: null, approved: null };
  const base = { sessionId: 's1', workRevision: 3, annualRevision: 1, year: 0, cropTreeCount: 0, plantedIds: [], reviewTargetYear: null, seen: {} };
  for (const leaf of leaves(spec, branch)) {
    const p = leaf.params || {};
    switch (leaf.id) {
      case 'woodlandIsStarter': break;
      case 'yearAtLeast': f.year = p.year; break;
      case 'stageThreeReviewComplete': f.year = 12; base.year = 8; break;
      case 'cropTreeCountIncreased':
        f.crop = Math.max(f.crop, 5);
        base.cropTreeCount = 4;
        if (p.rack) {
          f.cropIds = ['new-crop'];
          base.cropTreeIds = [{ areaId: RACKS[p.rack - 1], ids: [] }];
        }
        break;
      case 'cropTreesMarkedAndReleased': f.crop = Math.max(f.crop, p.minCrop); f.pending = Array.from({ length: p.minFells }, (_, i) => fell('MA-A-' + (10 + i))); break;
      case 'rack1Habitat': f.habitatIds = ['MA-A-0122']; break;
      case 'rackHasHabitat': f.rackHabitat = { rack: p.rack, ids: ['any-tree'] }; break;
      case 'rackMarksSinceBaseline':
        base.rackMarks = { areaId: RACKS[0], crop: [], habitat: [], rivals: [] };
        f.cropIds = ['crop'];
        f.habitatIds = ['habitat'];
        f.pending = [fell('rival1'), fell('rival2')];
        break;
      case 'rack1CropsReleased':
        f.workRevision = 4;
        f.cropIds = Array.from({ length: p.min }, (_, i) => 'crop-' + i);
        base.rack1ReleaseLinks = f.cropIds.map((crop, i) => ['rival-' + i, crop]);
        f.events = [...f.events, { workRevision: 4, areas: [{ areaId: 'MA-A', fells: base.rack1ReleaseLinks.map(([id]) => fell(id)) }] }];
        break;
      case 'rack2ThinningExecuted':
        f.workRevision = 4;
        f.events = [...f.events, { workRevision: 4, areas: [{ areaId: 'MA-B', fells: [{ treeId: 'rival' }] }] }];
        break;
      // Playtest controls pass: the draft-first ladder reads queued (pending) rivals in Rack 1 and queued orders in Rack 2.
      case 'rack1CropsQueued':
        f.cropIds = Array.from({ length: p.min }, (_, i) => 'crop-' + i);
        base.rack1ReleaseLinks = f.cropIds.map((crop, i) => ['rival-' + i, crop]);
        f.pending = [...f.pending, ...base.rack1ReleaseLinks.map(([id]) => fell(id))];
        break;
      case 'rack2FellsQueued': f.pending = [...f.pending, { areaId: 'MA-B', treeId: 'MA-B-0007', kind: 'Fell' }]; break;
      case 'competitionShownForCropTree': f.cropIds = ['MA-A-0001']; f.competition = { areaId: 'MA-A', report: { targetTreeId: 'MA-A-0001' } }; break;
      case 'pendingFellPresent': f.pending = [fell('MA-A-0002')]; break;
      case 'habitatTreeCountAtLeast': f.habitat = p.min; break;
      case 'fellExecutedSinceBaseline': f.workRevision = 4; f.events = [{ workRevision: 4, areas: [{ areaId: 'MA-A', fells: [fell('MA-A-0003')] }] }]; break;
      case 'workPlanEmpty': f.pending = []; break;
      case 'approvedFellPlanPresent': f.approved = { orders: [fell('MA-A-0004')] }; break;
      case 'historyOpened': f.historyOpen = true; break;
      // Wave 2: the Stand Inspection is open (a display-only page fact the runner reads, like History being open).
      case 'standInspectionOpened': f.standInspectionOpen = true; break;
      case 'broadleafPlantQueued': f.orders = [{ kind: 'Plant', speciesId: p.speciesId || 'beech' }]; break;
      case 'plantingCompletedSinceBaseline':
        f.workRevision = 4; f.orders = []; f.planted = [{ juvenileId: 'PJ0009', areaId: 'MA-B', speciesId: p.speciesId || 'beech', isActive: true }]; break;
      default: throw new Error('no fixture for check ' + leaf.id);
    }
  }
  return { facts: f, baseline: base };
}

function snapshotOf(f, over = {}) {
  const view = {
    sessionId: 's1', planStateRevision: 0,
    source: { ecologicalYear: f.year, annualRevision: 1, workRevision: f.workRevision, areaIds: RACKS.join(',') },
    areas: RACKS.map((areaId, i) => ({ areaId, cropTreeIds: i === 0 ? f.cropIds : [], habitatTreeIds: f.rackHabitat?.rack === i + 1 ? f.rackHabitat.ids : i === 0 ? f.habitatIds || [] : [], trees: i === 0 ? f.trees || [] : [] })),
    woodlandSummary: { cropTreeCount: f.crop, habitatTreeCount: f.habitat, basalAreaM2PerHa: 48, averageDbhCm: 21, livingCount: 280 },
    pending: f.pending, approved: f.approved || null, events: f.events,
  };
  const ecology = f.orders === null ? null : { pendingPlanting: f.orders, approvedPlanting: [], planted: [] };
  const wholeWoodland = f.planted === null ? null : buildWholeWoodlandEvidence(rackIdsOf(view), RACKS.map((laneId) => ({ laneId,
    payload: { fence: { sessionId: 's1', source: view.source, planStateRevision: 0 }, ecology: { planted: f.planted.filter((r) => r.areaId === laneId) } } })));
  return { view, competition: f.competition, historyOpen: f.historyOpen, standInspection: { open: f.standInspectionOpen, living: true }, planProjection: null, reviewPreview: null,
    economyEnabled: false, economy: null, recipe: RECIPE, ecology, wholeWoodland, plantingWork: null, ...over };
}

// Checks that never read the step baseline (the rest fail closed without one).
const BASELINE_FREE = ['rack1Habitat', 'rackHasHabitat', 'woodlandIsStarter', 'yearAtLeast', 'competitionShownForCropTree', 'pendingFellPresent', 'habitatTreeCountAtLeast',
  'workPlanEmpty', 'historyOpened', 'standInspectionOpened', 'broadleafPlantQueued', 'cropTreeCountAtLeast', 'approvedFellPlanPresent'];
const EMPTY = snapshotOf(passingState({ all: [] }).facts);
let actionSteps = 0;
for (const stage of STAGES) {
  for (const step of stage.steps.filter((s) => s.kind === 'action')) {
    actionSteps++;
    const spec = bind(step.check, stage);
    for (const branch of hasAny(spec) ? [0, 1] : [0]) {
      const { facts, baseline } = passingState(spec, branch);
      const label = stage.lessonId + '/' + step.id + (hasAny(spec) ? ' (branch ' + branch + ')' : '');
      const ids = leaves(spec, branch).map((leaf) => leaf.id);
      assert.equal(evaluateCheck(spec, snapshotOf(facts), baseline), true, label + ' passes on its engine state');
      // Sub-Job 2B (2026-12-25): the player's own finish button ends a half of Rack 1, so its check asks for nothing but the
      // starter woodland. The runner never completes such a step by itself (draft-first ladder below).
      if (step.confirmWhenReady) {
        assert.deepEqual(ids, ['woodlandIsStarter'], label + ' asks for no marks at all');
        assert.ok(step.confirmLabel && step.confirmReadyNote && step.confirmNoneNote, label + ' says who decides, also with none marked');
      } else assert.equal(evaluateCheck(spec, EMPTY, baseline), false, label + ' does not pass on an untouched woodland');
      assert.equal(evaluateCheck(spec, snapshotOf(facts), null), ids.every((id) => BASELINE_FREE.includes(id)),
        label + ' needs a baseline exactly when one of its checks reads one');
      if (ids.includes('woodlandIsStarter')) {
        assert.equal(evaluateCheck(spec, snapshotOf(facts, { recipe: { ...RECIPE, seed: 1 } }), baseline), false, label + ': another woodland');
        assert.equal(evaluateCheck(spec, snapshotOf(facts, { economyEnabled: true }), baseline), false, label + ': a Money-on woodland');
      }
      const year = leaves(spec, branch).find((leaf) => leaf.id === 'yearAtLeast');
      if (year) assert.equal(evaluateCheck(spec, snapshotOf({ ...facts, year: year.params.year - 1 }), baseline), false, label + ': one year early');
    }
  }
}
// The four-step ladder replaced four Stage 1 action cards; the playtest controls pass (2026-12-14) adds one more, the single
// Review, Approve & Execute step after the three drafting steps. Wave 4 (2026-12-15) removes two Stage 1 action steps: the
// Stand Inspection visit and the separate "Return to Overhead" first fast release (Rack 1 is finished in one step). The S1
// final behaviour fixes (2026-12-22) turn Stage 1's History card into a Continue card.
// Sub-Job 2B (2026-12-25) makes Rack 2's Habitat Tree its own action card.
assert.equal(actionSteps, 25);
ok('all 25 action steps pass on a matching engine state and, but for the two halves the player ends, fail on an untouched, other, Money-on or too-early woodland');

// Stage-specific check behaviour.
const stepOf = (lesson, id) => lesson.steps.find((s) => s.id === id);
const blank = () => passingState({ all: [] }).facts;
for (const step of STAGE_3.steps.filter((step) => step.kind === 'action')) {
  assert.ok(leaves(step.check, 0).some(({ id }) => id === 'woodlandIsStarter'), step.id + ' requires the starter');
}
const reviewSpec = bind(stepOf(STAGE_3, 'advance-regen').check, STAGE_3);
const { facts: reviewFacts, baseline: reviewBaseline } = passingState(reviewSpec);
assert.equal(evaluateCheck(reviewSpec, snapshotOf(reviewFacts), reviewBaseline), true);
assert.equal(evaluateCheck(reviewSpec, snapshotOf(reviewFacts, { recipe: { ...RECIPE, seed: 1 } }), reviewBaseline), false);
assert.equal(evaluateCheck(reviewSpec, snapshotOf(reviewFacts, { economyEnabled: true }), reviewBaseline), false);

// Sub-Job 2B (2026-12-25): Stage 1 has no History card or open-drawer check; the Snapshot card follows the first advance.
assert.equal(STAGE_1.steps.some(step => checkIdsOf(step.check).includes('historyOpened')), false);
assert.equal(stepOf(STAGE_1, 'historyOpen'), undefined);
assert.equal(STAGE_1.steps.indexOf(stepOf(STAGE_1, 'growthResponse')), STAGE_1.steps.indexOf(stepOf(STAGE_1, 'advance1')) + 1);
for (const [stage, id] of [[STAGE_1, 'growthResponse'], [STAGE_3, 'compare1'], [STAGE_5, 'compare-0-50']]) {
  const { prompt, note, how, why } = stepOf(stage, id);
  const copy = [prompt, note, how, why].join(' ');
  assert.doesNotMatch(copy, /(?:avg\.?|average) diameter/i, id + ' uses the History metric');
  assert.match(copy, /Mean DBH/, id + ' names the chart reading');
  assert.doesNotMatch(copy, /quadratic/i);
}
const plantSpec = bind(stepOf(STAGE_3, 'choose-planting').check, STAGE_3);
for (const speciesId of ['beech', 'sessile-oak']) {
  assert.equal(evaluateCheck(plantSpec, snapshotOf({ ...blank(), orders: [{ kind: 'Plant', speciesId }] }), null), true,
    'Stage 3 planting accepts ' + speciesId + ': oak is never locked out');
}
const oakSpec = bind(stepOf(STAGE_4, 'plant-oak').check, STAGE_4);
const oakState = passingState(oakSpec, 0);
assert.equal(evaluateCheck(oakSpec, snapshotOf({ ...oakState.facts, orders: [{ kind: 'Plant', speciesId: 'beech' }] }), oakState.baseline), false,
  'Stage 4 oak step: a queued beech is not oak');
const plantedOak = passingState(oakSpec, 1);
assert.equal(evaluateCheck(oakSpec, snapshotOf(plantedOak.facts), plantedOak.baseline), true, 'an oak already planted with the thinning counts');
assert.equal(evaluateCheck(oakSpec, snapshotOf({ ...plantedOak.facts, planted: [{ ...plantedOak.facts.planted[0], speciesId: 'beech' }] }),
  plantedOak.baseline), false, 'a newly planted beech does not count as oak');
assert.equal(evaluateCheck(oakSpec, snapshotOf(plantedOak.facts), { ...plantedOak.baseline, plantedIds: ['PJ0009'] }), false,
  'an oak that was already there at the baseline is not new planting');
const habitatSpec = bind(stepOf(STAGE_1, 'habitat').check, STAGE_1);
assert.equal(evaluateCheck(habitatSpec, snapshotOf({ ...blank(), habitat: 0 }), null), false, 'no Habitat Tree yet');
assert.equal(evaluateCheck(habitatSpec, snapshotOf({ ...blank(), habitatIds: ['MA-A-0122'] }), null), true, 'the designated R1-122');
assert.equal(evaluateCheck({ any: [] }, EMPTY, null), false, 'an empty any never passes');
assert.equal(isCheckable({ any: [{ id: 'nope' }] }), false, 'an unknown id inside any is uncheckable');
ok('Stage 3 accepts oak or beech; Stage 4 wants a new oak (queued, or planted with the thinning); Habitat count; any fails closed');

// The thinning steps carry the 20% guardrail for their caution and never a minimum; release targets are low "at least" gates.
// Playtest controls pass: Stage 1's guardrail sits on the single Review, Approve & Execute step (the drafting steps cut nothing).
for (const [lesson, id] of [[STAGE_1, 'thinning-execute'], [STAGE_2, 'execute'], [STAGE_4, 'wave3']]) {
  const step = stepOf(lesson, id);
  assert.equal(step.progress.params.guardrail, 20, lesson.lessonId + '/' + id + ' guardrail');
  assert.ok(!checkIdsOf(step.check).includes('thinningReductionReached'));
}
// Sub-Job 2B (2026-12-25): Stage 1 asks for no number in either half of Rack 1. Stage 2 still reviews the existing framework.
assert.deepEqual({ ...stepOf(STAGE_1, 'rack1-framework').progress.params }, { half: 'first' });
assert.deepEqual({ ...stepOf(STAGE_1, 'walk-mark').progress.params }, { half: 'second' });
assert.deepEqual({ ...stepOf(STAGE_2, 'wave2').progress.params }, { minCrop: 1, minFells: 2 });
const planFigures = progressFigures('planExecution', snapshotOf(blank()), { workRevision: 3, basalAreaM2PerHa: 50 }, { guardrail: 20 });
assert.equal(planFigures.guardrail, 20);
assert.equal('minimum' in planFigures, false, 'no minimum is reported to the step card');
ok('thinning steps carry only the 20% guardrail (no minimum); release gates stay low; progress reports no minimum');

// ---- (b) copy rules ------------------------------------------------------------------------------------------------------
const lessonStrings = (lesson) => [lesson.title, lesson.blurb, lesson.intro, lesson.outline || '',
  ...(lesson.completion ? [lesson.completion.title, lesson.completion.note, lesson.completion.nextLabel, lesson.completion.pauseLabel] : []),
  ...lesson.steps.flatMap((s) => [s.title || '', s.prompt, s.note, s.how, s.why, s.continueLabel || ''])];
// Every CHROME string, with each function called on sample values, so templated text is read too.
const chromeStrings = [];
(function walk(value) {
  if (typeof value === 'string') chromeStrings.push(value);
  else if (typeof value === 'function') chromeStrings.push(String(value(3, 5)), String(value('21.4%', true)), String(value('21.4%', false)));
  else if (value && typeof value === 'object') Object.values(value).forEach(walk);
})(CHROME);
const playerCopy = [...LESSONS.flatMap(lessonStrings), ...chromeStrings, ...OPENING_CHOICES.map((c) => c.label)];
assert.ok(playerCopy.length > 400, 'the scan reads the whole tutorial copy (' + playerCopy.length + ' strings)');

const FLOOR = [/at least 15\s*%/i, /\b15(\.0)?\s*%\s*(target|minimum|floor|goal)/i, /\b15[.,]0\s*%/, /\b15\s*[–-]\s*25\s*%/,
  /(minimum|floor|target)[^.]*\b15\s*%/i, /\b(under|below) the 15/i, /second harvest visit/i];
for (const pattern of FLOOR) {
  const hits = playerCopy.filter((text) => pattern.test(text));
  assert.deepEqual(hits, [], 'no 15% thinning floor matching ' + pattern);
}
// The guard catches the wording it replaced.
for (const old of ['Aim for at least 15% basal-area reduction across the woodland; 15–25% is a sound first thinning.',
  'This plan would take basal area down by 12.0%, which is under the 15.0% target.', 'Release Crop Trees until basal area falls by 15% minimum.']) {
  assert.ok(FLOOR.some((pattern) => pattern.test(old)), 'the floor guard catches: ' + old);
}
// Scenario 1 tutorial source, comments and code included, carries no 15% thinning figure (the engine's unrelated "beech
// growth below 15% of full" shade rule may be quoted; the parked Scenario 2 card keeps its own band).
for (const path of ['tutorial/curriculum.js', 'tutorial/runner.js', 'tutorial/checks.js', 'tutorial/persistence.js',
  'tutorial/lessons/01-reading-releasing.js', 'tutorial/lessons/02-next-generation.js', 'tutorial/lessons/04-whole-woodland.js', 'tutorial/lessons/controls.js']) {
  const text = src(path);
  assert.ok(!/\b15\s*%[^\n]*(thin|basal|reduction|target|minimum|goal)|(thin|basal|reduction|target|minimum|goal)[^\n]*\b15\s*%|minimum: 15|\b15\.0\b/i.test(text),
    path + ' carries no 15% thinning figure');
}
assert.ok(/15–20%/.test(stepOf(TIMBER, 'review-quote').note) && /not a rule the game enforces/.test(stepOf(TIMBER, 'review-quote').note),
  'the parked Scenario 2 card keeps its own labelled 15–20% band (reported, not a Scenario 1 floor)');
ok('no 15% minimum-thinning floor anywhere in player copy or in the Scenario 1 tutorial source (guard self-tested)');

const lanes = playerCopy.filter((text) => /\blanes?\b/i.test(text));
assert.deepEqual(lanes, [], 'player copy says racks, never lanes');
assert.ok(playerCopy.some((text) => /\bracks?\b/.test(text)), 'racks are named');
ok('zero player-facing "lane"/"lanes" in lesson data, CHROME and opening choices; "racks" used');

const permanent = playerCopy.filter((text) => /permanent/i.test(text));
assert.deepEqual(permanent, [], 'no "permanent" wording anywhere in the tutorial copy');
const habitat = stepOf(STAGE_1, 'habitat');
assert.ok(/will not fell it or prune it for timber/.test(habitat.why) && /remove the mark first/.test(habitat.why),
  'Habitat Tree protection matches the engine (Fell and timber Prune refused while marked; the mark can be removed)');
assert.ok(/still grows, competes, ages and can die naturally like any other tree/.test(habitat.why), 'natural life cycle stated');
assert.ok(/Remove Habitat Designation/.test(habitat.how), 'names the real removal button');
assert.ok(!/exempt/i.test(habitat.why + habitat.note), 'no "exempt" claim');
ok('Habitat Tree wording matches the engine: protected from felling and timber pruning only, still subject to natural life cycles');

// Controls named in copy exist; controls that do not exist at this base are never named.
const s1Copy = STAGES.flatMap(lessonStrings).join(' ');
const html = src('multi.html');
const main = src('main.js');
// The middle-click Fell quick mark was removed in the 2026-12-07 playtest. Wave 2 (2026-12-11) gives the middle click one new
// job, opening the Stand Inspection (adapter.js middleInspectAt -> main.js handleInspectTreeRequest), and only the Stage 1
// Stand Inspection step may name it. Wave 4 (2026-12-15) removes that step from Stage 1 (Stand Inspection stays in free play),
// so no scenario step names the middle click now.
const middleSteps = STAGES.flatMap((stage) => stage.steps.filter((step) => /middle[- ]click/i.test(lessonStrings({ steps: [step] }).join(' ')))
  .map((step) => stage.lessonId + '/' + step.id));
assert.deepEqual(middleSteps, [], 'no Stage step names the middle click');
assert.ok(src('map/view25d/adapter.js').includes('deps.onInspectTree(request)') && main.includes('onInspectTree: (request) =>'),
  'the middle click is wired to the Stand Inspection');
// Tab / Shift+Tab cycling is live (main.js onKeyDown -> candidate-cycling.js); the copy must teach it as it behaves.
assert.ok(main.includes("if (key === 'Tab')") && src('store.js').includes("['Tab / Shift + Tab', 'After clicking the map:"),
  'Tab cycling handler and its shortcut row exist');
{
  // Playtest UI pass 2026-12-12: Stage 2 no longer steps through new candidates. Tab over candidates is taught in Stage 1
  // (combined Crop step, also from the open Overlays box); Stage 2 uses Tab with both switches off to step
  // through the Crop Trees the player already marked.
  const cropStep = stepOf(STAGE_1, 'rack1-framework');
  assert.match(cropStep.how, /Overlays and turn on Show Crop Candidates/);
  assert.match(cropStep.how, /press Tab to step through them and Shift\+Tab to go back, even inside Overlays/);
  const review = stepOf(STAGE_2, 'review');
  assert.ok(/Show Crop Candidates and Show Habitat Candidates start switched off[\s\S]*Press Tab to step through your Crop Trees/.test(review.note),
    'Stage 2 teaches Tab / Shift+Tab over the marked Crop Trees with both candidate switches off');
  assert.ok(/With both candidate switches off in Overlays, click the map and press Tab to step through your Crop Trees\. Shift\+Tab goes back/.test(review.how),
    'Stage 2 Show me how: switches off, click the map, Tab');
  assert.ok(/read its numbered 1–5 competitors/.test(stepOf(STAGE_2, 'competitors').note), 'competitor wording stays view-agnostic');
  const rhythm = stepOf(STAGE_4, 'cycle-rhythm');
  assert.ok(/turn the candidate overlays off, click the map and press Tab \/ Shift\+Tab: each press selects the next \/ previous marked Crop Tree/.test(rhythm.note),
    'Stage 4 teaches Tab / Shift+Tab for marked Crop Trees with candidate overlays off');
  assert.ok(/Next crop →/.test(rhythm.how) && /click the map and press Tab/.test(rhythm.how), 'Stage 4 keeps Next crop → as the visible alternative');
}
// Multi-cycle skip is live (multi.html #skip-cycles-2/#skip-cycles-3, panels/time-history.js, MultiAreaTimePacing.cs).
{
  const pacing = readFileSync(new URL('../../src/Core/MultiArea/MultiAreaTimePacing.cs', import.meta.url), 'utf8');
  const timeHistory = src('panels/time-history.js');
  assert.ok(html.includes('id="skip-cycles-2"') && html.includes('id="skip-cycles-3"') &&
    html.includes('Skip 2 cycles · 8 years') && html.includes('Skip 3 cycles · 12 years') &&
    timeHistory.includes("'Skip ' + cycles + ' cycles to Year '") && timeHistory.includes('const CYCLE_CHOICES = [2, 3];') &&
    timeHistory.includes('export const MULTI_CYCLE_GUIDED_UNLOCK_YEAR = 20;') &&
    pacing.includes('internal const int SuggestedGapYears = 4;') && pacing.includes('MinCyclesPerSkip = 2;') &&
    pacing.includes('MaxCyclesPerSkip = 3;') && /if \(MultiAreaTimePacing\.HasOpenWork\(root\)\)/.test(pacing),
    'multi-cycle skip controls exist with 2 cycles = 8 years, 3 cycles = 12 years, refused while work is open, guided unlock at Year 20');
  const s5 = [STAGE_5.blurb, STAGE_5.intro, ...STAGE_5.steps.flatMap((s) => [s.note, s.how])].join(' ');
  assert.ok(/Skip 2 cycles \(8 years\) and Skip 3 cycles \(12 years\)/.test(STAGE_5.intro) && /More time choices/.test(STAGE_5.intro) &&
    /Advance Year/.test(STAGE_5.intro) && /Skip to Review/.test(STAGE_5.intro), 'Stage 5 intro names both multi-cycle options with the live labels alongside Advance Year and Skip to Review');
  assert.ok(/2 cycles = 8 years, 3 cycles = 12 years/.test(STAGE_5.blurb), 'Stage 5 blurb names the cycle lengths');
  const longView = stepOf(STAGE_5, 'long-view');
  assert.ok(/Skip 3 cycles from Year 24 lands exactly on Year 36/.test(longView.note) && 24 + 3 * 4 === 36 &&
    stepOf(STAGE_5, 'advance1').check.all.some((c) => c.params?.year === 36), 'Stage 5 arithmetic: 3 cycles from Year 24 meets the Year 36 check');
  assert.ok(/nothing is marked, approved or carried out for you/.test(longView.note) && /not a completed thinning/.test(longView.note) &&
    /4-year review interval/.test(longView.note), 'Stage 5 is honest that cycles do no work and are review intervals, not thinnings');
  assert.ok(/will not start at all while the Work Plan holds pending or approved work/.test(longView.how) && /ask you to confirm/.test(longView.how) &&
    /once this woodland reaches Year 20/.test(longView.how), 'Stage 5 states the open-work refusal, the confirmation and the Year 20 guided unlock');
  assert.ok(/Neither multi-cycle skip stops at Year 50 for you/.test(stepOf(STAGE_5, 'finalReview').note) &&
    /Skip 3 cycles reaches Year 48 and Skip 2 cycles Year 44/.test(stepOf(STAGE_5, 'finalReview').note), 'Stage 5 warns the skips have no Year 50 cap');
  assert.ok(/Skip 2 cycles/.test(s5) && /Skip 3 cycles/.test(s5), 'Stage 5 steps name both controls');
  assert.ok(!/no multi-cycle skip|there is no multi-cycle/i.test(s1Copy), 'no copy still claims the multi-cycle skip is missing');
  // Stages 1 to 3 never name the cycles; Stage 4 only points ahead to Stage 5, which introduces them.
  const earlier = [STAGE_1, STAGE_2, STAGE_3].flatMap(lessonStrings).join(' ');
  assert.ok(!/multi-cycle|2 cycles|3 cycles|Advance 4 Years|Advance 5 Years/i.test(earlier), 'Stages 1 to 3 do not introduce the cycles');
  assert.ok(/From Year 20 that menu also lists longer skips of 2 and 3 cycles; Stage 5 explains them/.test(stepOf(STAGE_4, 'finalReview').how),
    'Stage 4 acknowledges the cycle skips appear at Year 20 and defers to Stage 5');
}
// Stage 1 playtest polish 2026-12-11: the Overlays Next > / < Prev candidate stepper was removed, page and copy alike (the
// Woodland Navigator's own "Next crop →" stepper is a different control and stays).
assert.ok(!html.includes('id="cand-next"') && !html.includes('id="cand-prev"') && !html.includes('id="cand-stepper"') && !/&lt; Prev|Next &gt;/.test(html),
  'no Prev / Next candidate stepper in the page');
assert.ok(!/Next >|< Prev|Previous candidate|candidate stepper|stepper appears/i.test(s1Copy), 'no tutorial copy names the removed Prev / Next stepper');
assert.ok(!/cand-prev|cand-next|stepCandidate|stepperList|candidateCursor/.test(main + src('store.js')), 'no Prev / Next wiring is left in main.js or store.js');
assert.ok(html.includes('data-nav-cycle="crops"') && /Next crop →/.test(html) && /Next crop →/.test(stepOf(STAGE_4, 'cycle-rhythm').note), 'Navigator crop stepper');
// Locked key map 2026-12-10: keys are dispatched through store.js shortcutAction into main.js SHORTCUT_HANDLERS.
assert.ok(src('store.js').includes("if (key === ' ' || key === 'Spacebar') return Object.freeze({ action: 'queue' });") &&
  /queue\(shortcut, event\) \{/.test(main) && FAST_RHYTHM.rows[3].keys.includes('Spacebar') && stepOf(STAGE_1, 'rack1-framework').fastRhythm === FAST_RHYTHM,
'Spacebar queue exists and is taught in Stage 1 (Wave 4: the one fast-rhythm block on Finish Rack 1)');
assert.ok(/tick\(shortcut, event\) \{/.test(main) && FAST_RHYTHM.rows[2].keys.includes('1–5') &&
  /shortcut.action === 'lens'|lens\(shortcut, event\)/.test(main) && !/otherwise they switch lens/.test(JSON.stringify(STAGE_1)),
'1–5 ticks exist and are taught in Stage 1 (quick keys); Shift + the lens number is the lens switch');
assert.ok(html.includes('id="skip-review"') && html.includes('Stops early if the Work Plan is still open') && /Skip to Review/.test(STAGE_5.intro), 'Skip to Review');
assert.ok(html.includes('id="advance"') && /Advance Year/.test(STAGE_5.intro), 'Advance Year');
assert.ok(src('panels/time-history.js').includes("return 'No work'") && /“No work”/.test(stepOf(STAGE_4, 'quiet-review').note), 'History records No work');
assert.ok(!/No Work button|choose No Work|click No Work/i.test(s1Copy), 'no "No Work" button is claimed');
ok('copy names only controls that exist (no Prev / Next stepper; Navigator, Tab / Shift+Tab, 1–5, Spacebar, Advance Year, Skip to Review, Skip 2 / 3 cycles, History "No work")');

// Engine light figures quoted in Stage 3/4 match the engine tables (Phase2Models.cs) and promotion rule (Phase2Rules.cs).
const models = readFileSync(new URL('../../src/Core/MultiArea/Phase2Models.cs', import.meta.url), 'utf8');
assert.ok(models.includes('GrowthLight = new[] { 0f, 0.01f, 0.05f, 0.1f, 0.15f, 0.2f, 0.3f, 0.4f, 0.5f, 1f }') &&
  models.includes('GrowthFactor = new[] { 0f, 0f, 0.02f, 0.07f, 0.15f, 0.3f, 0.6f, 0.8f, 1f, 1f }'), 'oak growth table (0.2→30%, 0.3→60%, 0.5→full)');
assert.ok(models.includes('GrowthLight = new[] { 0f, 0.02f, 0.05f, 0.1f, 0.2f, 0.35f, 1f }') &&
  models.includes('GrowthFactor = new[] { 0f, 0f, 0.15f, 0.35f, 0.65f, 1f, 1f }'), 'beech growth table (0.1→35%, 0.2→65%, 0.35→full)');
assert.ok(models.includes('ShelterEffectiveYears = 8'), '8-year shelter');
assert.ok(/Oak 0\.2, Beech 0/.test(readFileSync(new URL('../../src/Core/MultiArea/Phase2Rules.cs', import.meta.url), 'utf8')), 'promotion light minimum');
const gap = stepOf(STAGE_3, 'inspect-gap').note;
assert.ok(/beech reaches its full growth rate from an index of about 0\.35/.test(gap) && /oak needs about 0\.5 for full growth/.test(gap) &&
  /about 30% at 0\.2/.test(gap) && /at least 0\.2/.test(gap), 'Stage 3 quotes the engine figures');
assert.ok(/about 0\.35, against oak’s 0\.5/.test(stepOf(STAGE_4, 'plant-oak').note), 'Stage 4 quotes the same thresholds');
ok('the oak and beech light thresholds in the copy are the engine\'s own figures');

// Honest Year 50 finale and thinning guidance.
const finale = stepOf(STAGE_5, 'compare-0-50').note;
assert.ok(/developing understorey/.test(finale) && /not yet great mature oaks/.test(finale), 'Year 50 broadleaves are a developing cohort');
// Locked first-thinning framework calibration (2026-12-13): two rivals per Crop Tree first (one is a valid lighter release).
assert.ok(/two for a stronger one/.test(stepOf(STAGE_1, 'mark').how) &&
  /one rival for a lighter release/.test(stepOf(STAGE_1, 'mark').how) &&
  /0 to 2/.test(STAGE_4.intro) && /0 to 2/.test(stepOf(STAGE_5, 'long-view').note),
  'two rivals early (one is a lighter release), easing to 0–2 later');
assert.ok(!/clear-?fell/i.test(s1Copy), 'clearfelling is never offered');
assert.ok(!/correct (spot|cut|tree)|right answer is/i.test(s1Copy), 'no single right cut is graded');
assert.ok(/storms are switched off in this scenario, but windthrow is a real risk, and later scenarios test it/.test(stepOf(STAGE_3, 'choose-planting').note),
  'wind risk stated honestly for a storms-off starter');
ok('Year 50 finale is honest; two (or one) then 0–2 rivals; no clearfell; no graded cut; wind risk stated for a storms-off woodland');

// ---- curriculum ladder ---------------------------------------------------------------------------------------------------
assert.deepEqual(SCENARIOS.map((s) => [s.scenarioId, s.status]), [['scenario-1', 'live'], ['scenario-2', 'live'], ['scenario-3', 'planned']]);
assert.equal(CHROME.scenarios['scenario-2'].title, 'Scenario 2: Working Mixed Forest');
assert.equal(CHROME.scenarios['scenario-3'].title, 'Scenario 3: New Farm Woodland');
assert.deepEqual(lessonsOfScenario(null), [CONTROLS], 'the controls fast path stands on its own');
assert.deepEqual(lessonsOfScenario('scenario-2'), [S2_HILLSIDE_GROUND, S2_MIXED_SPECIES, S2_TIMBER_QUOTES_EXTEND]);
assert.deepEqual(lessonsOfScenario('scenario-3'), [S3_OUTLINE]);
assert.equal(TIMBER.availability, 'parked');
assert.equal(isStartable(TIMBER), false);
assert.equal(isStartable({ ...TIMBER, availability: 'available' }), true, 'the parked card plugs in by its own availability');
assert.equal(isStartable(S3_OUTLINE), false);
assert.equal(LESSONS.filter(isStartable).length, 9, 'controls + five Scenario 1 stages + three Scenario 2 lessons are startable');
ok('menu ladder: Quick start, Scenario 1 (five stages), Scenario 2 (three hillside lessons), Scenario 3 outline slot');

// ---- (c) progress migration ----------------------------------------------------------------------------------------------
const DECOYS = { 'ccf.multi.theme': 'dark', 'ccf.encyclopedia.depth': '2', 'ccf.multi.woodland.save': '{"woodland":"do not touch"}' };
function fakeStorage(initial, { throwOn = null } = {}) {
  const memory = new Map(Object.entries(initial));
  const log = [];
  const storage = {
    getItem: (key) => { log.push(['get', key]); if (throwOn === 'get') throw new Error('blocked'); return memory.has(key) ? memory.get(key) : null; },
    setItem: (key, value) => { log.push(['set', key]); if (throwOn === 'set') throw new Error('full'); memory.set(key, String(value)); },
    removeItem: (key) => { log.push(['remove', key]); memory.delete(key); },
  };
  return { memory, log, storage };
}
const persistence = await import('../../src/Ui/multi/tutorial/persistence.js');
const oldShape = {
  schemaVersion: 1, opening: 'guided', activeLessonId: '01-reading-releasing', simplifyOverride: false, extraFromAnOldBuild: true,
  lessons: {
    // The pre-S1-50YR Chapter 1 with removed step ids (compare1, wave2, reviewPlan) and a stale active step.
    '01-reading-releasing': { completedStepIds: ['camera', 'observe', 'compare1', 'wave2', 7, 'observe'], completed: false,
      activeStepId: 'reviewPlan', baselines: { wave1: { sessionId: 's-old', workRevision: 2 } }, thenSnapshot: { areaId: 'MA-A', treeId: 'MA-A-0001', then: { year: 0 } } },
    // A lesson id this build no longer has, and an entry an older build wrote with wrong field types.
    'chapter-9-removed': { completedStepIds: ['x'], completed: true, activeStepId: null, baselines: {}, thenSnapshot: null },
    '02-bringing-on-next-generation': { completedStepIds: ['regen-lens'], completed: 'yes', activeStepId: 5 },
    'not-an-entry': 'garbage',
  },
};
{
  const { memory, log, storage } = fakeStorage({ ...DECOYS, [STORAGE_KEY]: JSON.stringify(oldShape) });
  globalThis.window = { localStorage: storage };
  let loaded;
  assert.doesNotThrow(() => { loaded = persistence.load(); });
  assert.equal(loaded.schemaVersion, 1);
  assert.equal(loaded.opening, 'guided', 'the opening choice survives');
  assert.equal(loaded.activeLessonId, '01-reading-releasing', 'the running lesson survives');
  const ch1 = loaded.lessons['01-reading-releasing'];
  assert.deepEqual(ch1.completedStepIds, ['camera', 'observe', 'compare1', 'wave2'], 'known and unknown string ids kept, append-only order, junk dropped');
  assert.equal(ch1.activeStepId, 'reviewPlan', 'the stale active step is kept for the runner to resolve');
  assert.deepEqual(ch1.baselines, oldShape.lessons['01-reading-releasing'].baselines, 'baselines kept');
  assert.deepEqual(ch1.thenSnapshot, oldShape.lessons['01-reading-releasing'].thenSnapshot, 'the Then picture kept');
  assert.deepEqual(loaded.lessons['chapter-9-removed'].completedStepIds, ['x'], 'a removed lesson\'s progress is kept, not cleared');
  assert.deepEqual(loaded.lessons['02-bringing-on-next-generation'], { completedStepIds: ['regen-lens'], completed: false, activeStepId: null,
    baselines: {}, thenSnapshot: null }, 'a malformed entry is repaired, keeping its completed steps');
  assert.equal('not-an-entry' in loaded.lessons, false, 'a value that is not an entry is dropped');
  assert.equal('extraFromAnOldBuild' in loaded, false, 'unknown top-level fields are dropped');
  assert.deepEqual(log, [['get', STORAGE_KEY]], 'load reads exactly one key and writes nothing');
  persistence.markStepComplete(loaded, '01-reading-releasing', 'trees');
  persistence.save(loaded);
  persistence.reset();
  assert.ok(log.every(([, key]) => key === STORAGE_KEY), 'load, save and reset touch only ' + STORAGE_KEY + ': ' + JSON.stringify(log));
  for (const [key, value] of Object.entries(DECOYS)) assert.equal(memory.get(key), value, key + ' untouched');
}
// A state with only good entries loads the same way (one bad entry no longer clears the good ones, as it did at the base).
{
  const { storage } = fakeStorage({ [STORAGE_KEY]: JSON.stringify({ ...oldShape, lessons: { '01-reading-releasing': oldShape.lessons['01-reading-releasing'] } }) });
  globalThis.window = { localStorage: storage };
  assert.deepEqual(persistence.load().lessons['01-reading-releasing'].completedStepIds, ['camera', 'observe', 'compare1', 'wave2']);
}
for (const [label, raw] of [['not JSON', '{oops'], ['an array', '[]'], ['another schema', JSON.stringify({ ...oldShape, schemaVersion: 2 })], ['null', 'null']]) {
  const { log, storage } = fakeStorage({ ...DECOYS, [STORAGE_KEY]: raw });
  globalThis.window = { localStorage: storage };
  let loaded;
  assert.doesNotThrow(() => { loaded = persistence.load(); }, label);
  assert.deepEqual(loaded, persistence.freshState(), label + ' falls back to a fresh state');
  assert.deepEqual(log, [['get', STORAGE_KEY]], label + ' reads only the tutorial key');
}
{
  const { storage } = fakeStorage({}, { throwOn: 'get' });
  globalThis.window = { localStorage: storage };
  assert.deepEqual(persistence.load(), persistence.freshState());
  assert.equal(persistence.isStorageAvailable(), false, 'blocked storage is reported, not thrown');
}
const persistenceSrc = src('tutorial/persistence.js');
assert.ok(!/^\s*import\b/m.test(persistenceSrc) && !/fetch\(|api\//.test(persistenceSrc), 'persistence imports nothing and never calls the server');
assert.equal((persistenceSrc.match(/localStorage\.(getItem|setItem|removeItem)\(STORAGE_KEY/g) || []).length, 3, 'three storage calls, all on STORAGE_KEY');
assert.equal((persistenceSrc.match(/localStorage\./g) || []).length, 3, 'and no other storage call');
ok('progress migration: old shape with removed ids and a stale active step loads, keeps what it can, never throws, touches only ccf.multi.tutorial.v1');

// ---- (d) the real runner in a DOM stand-in -------------------------------------------------------------------------------
class FakeNode {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase(); this.attrs = new Map(); this.children = []; this.listeners = new Map();
    this.hidden = false; this.open = false; this.textContent = '';
    const styles = new Map();
    this.style = { setProperty: (name, value) => styles.set(name, value), removeProperty: (name) => styles.delete(name),
      getPropertyValue: (name) => styles.get(name) };
    this.dataset = {}; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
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
}
const findAll = (root, test, out = []) => {
  if (!(root instanceof FakeNode)) return out;
  if (test(root)) out.push(root);
  for (const child of root.children) findAll(child, test, out);
  return out;
};
const textOf = (node) => (node instanceof FakeNode ? node.children.map(textOf).join('') + node.textContent : String(node));

async function startRunner(label, stored) {
  const nodes = new Map();
  const { memory, log, storage } = fakeStorage({ ...DECOYS, [STORAGE_KEY]: JSON.stringify(stored) });
  const rafQueue = [];
  globalThis.Node = FakeNode;
  globalThis.CSS = { escape: (value) => String(value) };
  globalThis.document = {
    body: new FakeNode('body'), documentElement: new FakeNode('html'),
    getElementById(id) { if (!nodes.has(id)) { const node = new FakeNode('div'); node.setAttribute('id', id); nodes.set(id, node); } return nodes.get(id); },
    createElement: (tag) => new FakeNode(tag), createElementNS: (ns, tag) => new FakeNode(tag), createTextNode: (text) => String(text),
    querySelector: () => null, querySelectorAll: () => [],
  };
  globalThis.window = { innerWidth: 1400, localStorage: storage, requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; }, setTimeout: () => 0 };
  globalThis.fetch = async () => { throw new Error('the runner must not fetch in this case'); };
  const runner = await import('../../src/Ui/multi/tutorial/runner.js?case=' + encodeURIComponent(label));
  const tree = { treeId: 'MA-A-0001', dbhCm: 24, heightM: 17, crownRadiusM: 2.1, isLiving: true };
  const view = (year) => ({
    sessionId: 's-now', planStateRevision: 0, experiment: { experimentId: 'starter', manifestContentHash: 'hash-1' },
    source: { ecologicalYear: year, annualRevision: year + 1, workRevision: 5, areaIds: RACKS.join(',') },
    areas: [{ areaId: 'MA-A', cropTreeIds: ['MA-A-0001'], trees: [tree] }, { areaId: 'MA-B', cropTreeIds: [], trees: [] }],
    woodlandSummary: { cropTreeCount: 4, habitatTreeCount: 1, basalAreaM2PerHa: 44, averageDbhCm: 23, livingCount: 260 },
    pending: [], approved: null, events: [],
  });
  Object.assign(state, { economyEnabled: false, economy: null, recipe: RECIPE, reviewPreview: null, competition: null, scenes: {},
    ecology: null, historyOpen: false, standInspection: null });
  const ctx = { runner, memory, log, nodes, viewOver: {} };
  ctx.render = (year = 4) => { state.view = { ...view(year), ...ctx.viewOver }; runner.tutorialAfterRender(state); };
  hooks.renderAll = () => ctx.render(state.view ? state.view.source.ecologicalYear : 4);
  ctx.flush = () => { for (let i = 0; i < 5 && rafQueue.length; i++) rafQueue.splice(0).forEach((cb) => cb()); };
  ctx.progress = () => JSON.parse(memory.get(STORAGE_KEY));
  ctx.stepOnCard = () => { const card = findAll(nodes.get('learn-step'), (node) => node.getAttribute('data-tutorial-step-id') !== null)[0]; return card ? card.getAttribute('data-tutorial-step-id') : null; };
  runner.initTutorial();
  return ctx;
}

{
  // Wave 4 (2026-12-15): Stage 1 has no Stand Inspection visit. A player stored at the removed step resumes at Finish Rack 1,
  // whose card shows the fast-rhythm rows once (Option 1) and no Stand Inspection ring legend.
  const lessonId = STAGE_1.lessonId;
  const completedStepIds = STAGE_1.steps.slice(0, STAGE_1.steps.findIndex((step) => step.id === 'rack1-framework')).map((step) => step.id);
  const stored = { ...oldShape, activeLessonId: lessonId, lessons: {
    [lessonId]: { completedStepIds, activeStepId: 'inspect', completed: false, baselines: {}, thenSnapshot: null },
  } };
  const ctx = await startRunner('no-inspection-visit', stored);
  ctx.render(0);
  assert.equal(ctx.stepOnCard(), 'rack1-framework');
  const card = ctx.nodes.get('learn-step');
  assert.equal(findAll(card, (node) => node.hasAttribute('data-tutorial-ring')).length, 0);
  const rows = findAll(card, (node) => node.getAttribute('data-rhythm-step') !== null);
  assert.deepEqual(rows.map((node) => node.getAttribute('data-rhythm-step')), ['1', '2', '3', '4']);
  assert.equal(findAll(card, (node) => node.hasAttribute('data-tutorial-rhythm')).length, 1);
  assert.equal(STAGE_1.steps.filter((step) => step.fastRhythm).length, 1, 'the rhythm appears on one Stage 1 step only');
  assert.ok(STAND_INSPECTION_RING_LEGEND.length > 0, 'the free-play Stand Inspection legend still exists');
  ok('Stage 1 skips the removed Stand Inspection visit and Finish Rack 1 draws the four fast-rhythm rows once');
}

{
  // Playtest controls pass (2026-12-14), through the real runner: Finish Rack 1 counts drafted (not executed) releases, Carry
  // Across completes on queued Rack 2 orders, and only Review, Approve & Execute needs the execution. Sub-Job 2B (2026-12-25):
  // no number of Crop Trees is asked for. The card only counts, and the player's own button ends each half.
  const lessonId = STAGE_1.lessonId;
  const before = STAGE_1.steps.slice(0, STAGE_1.steps.findIndex((step) => step.id === 'rack1-framework')).map((step) => step.id);
  const crop = { sessionId: 's-now', workRevision: 5, annualRevision: 1, year: 0, cropTreeCount: 1, basalAreaM2PerHa: 50,
    cropTreeIds: [{ areaId: 'MA-A', ids: [] }, { areaId: 'MA-B', ids: [] }], plantedIds: [], reviewTargetYear: null, seen: {},
    rack1ReleaseLinks: [['MA-A-0002', 'MA-A-0001']] };
  const stored = { ...oldShape, activeLessonId: lessonId, lessons: {
    [lessonId]: { completedStepIds: before, activeStepId: 'rack1-framework', completed: false, baselines: { crop }, thenSnapshot: null },
  } };
  const ctx = await startRunner('draft-first-ladder', stored);
  const crops = ['MA-A-0001', 'MA-A-0010', 'MA-A-0020', 'MA-A-0030'];
  const areasWith = (ids) => [{ areaId: 'MA-A', cropTreeIds: ids, habitatTreeIds: ['MA-A-0122'],
    trees: ids.map((treeId, i) => ({ treeId, isLiving: true, zm: i < 4 ? 25 : 5 })) }, { areaId: 'MA-B', cropTreeIds: [], habitatTreeIds: [], trees: [] }];
  const pend = (...ids) => ids.map((treeId) => ({ areaId: treeId.slice(0, 4), treeId, kind: 'Fell' }));
  ctx.viewOver = { areas: areasWith(crops), pending: pend('MA-A-0002') };
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'rack1-framework', 'drafted releases never end a half by themselves');
  const queue = (ref, ...rivals) => {
    state.batchResult = { kind: 'competitors', areaId: 'MA-A', ref, confirmed: rivals };
    ctx.viewOver = { ...ctx.viewOver, pending: [...ctx.viewOver.pending, ...pend(...rivals)] };
    ctx.render(0);
    ctx.flush();
  };
  const card = ctx.nodes.get('learn-step');
  const finish = () => findAll(card, (node) => node.getAttribute('id') === 'tutorial-half-done')[0];
  assert.match(textOf(card), /In this half: 4 Crop Trees, 1 with a rival to fell\. 3 Crop Trees have no rival to fell\. You can pick one or two for each\./);
  assert.notEqual(finish().disabled, true, 'the finish button is the player’s from the start');
  queue('MA-A-0010', 'MA-A-0011');
  assert.equal(ctx.stepOnCard(), 'rack1-framework', 'two drafted releases, nothing executed');
  assert.equal(ctx.viewOver.pending.length, 2);
  queue('MA-A-0020', 'MA-A-0021');
  assert.match(textOf(card), /In this half: 4 Crop Trees, 3 with a rival to fell\. One Crop Tree has no rival to fell\./);
  assert.doesNotMatch(textOf(card).replace(/Step \d+ of \d+/, ''), /\d of \d|at least|more to go|still needs?/i, 'no target is shown');
  queue('MA-A-0030', 'MA-A-0031');
  assert.equal(ctx.stepOnCard(), 'rack1-framework', 'four releases do not finish the map half by themselves');
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'rack1-framework', 'nor on a later render of the same woodland');
  finish().listeners.get('click')[0]();
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'walk-mark', 'the player’s confirmation finishes the map half');
  // This page has no desktop app, so the map-only card shows and the second half is open straight away.
  assert.match(textOf(card), /You have no Crop Trees in this half yet\./);
  assert.match(textOf(card), /You can finish with none\./, 'with none marked the card says what finishing means');
  assert.notEqual(finish().disabled, true);
  for (const i of [40, 50]) {
    const treeId = 'MA-A-00' + i;
    crops.push(treeId);
    ctx.viewOver.areas = areasWith(crops);
    queue(treeId, 'MA-A-00' + (i + 1));
  }
  assert.equal(ctx.stepOnCard(), 'walk-mark');
  assert.match(textOf(card), /In this half: 2 Crop Trees, 2 with a rival to fell\./, 'only the second half is counted');
  finish().listeners.get('click')[0]();
  ctx.flush();
  // Playtest R3: the Overhead scan of Rack 1 comes first, then the draft review.
  assert.equal(ctx.stepOnCard(), 'overhead-scan');
  const scanned = findAll(card, (node) => node.getAttribute('id') === 'tutorial-continue');
  assert.equal(scanned.length, 1);
  scanned[0].listeners.get('click')[0]();
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'draft-review');
  document.body.setAttribute('data-plan-overlay', 'open');
  ctx.render(0);
  const next = findAll(card, (node) => node.getAttribute('id') === 'tutorial-continue');
  assert.equal(next.length, 1);
  next[0].listeners.get('click')[0]();
  ctx.flush();
  // Sub-Job 2B: Rack 2's Habitat Tree is a card of its own, before Extend Treatment. Any tree in Rack 2 will do.
  assert.equal(ctx.stepOnCard(), 'rack2-habitat');
  ctx.viewOver.areas = areasWith(crops).map((area) => (area.areaId === 'MA-B' ? { ...area, habitatTreeIds: ['MA-B-0050'] } : area));
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'rack2-thinning');
  ctx.viewOver = { ...ctx.viewOver, pending: [...ctx.viewOver.pending, { areaId: 'MA-B', treeId: 'MA-B-0007', kind: 'Fell' }] };
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'thinning-execute', 'a queued Rack 2 order carries the thinning across');
  const executed = { workRevision: 6, areas: [
    { areaId: 'MA-A', fells: ctx.viewOver.pending.filter((o) => o.areaId === 'MA-A').map(({ treeId }) => ({ treeId })) },
    { areaId: 'MA-B', fells: [{ treeId: 'MA-B-0007' }] }] };
  ctx.viewOver = { ...ctx.viewOver, approved: { orders: ctx.viewOver.pending }, pending: [] };
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'thinning-execute', 'an approved but unexecuted plan does not finish the step');
  ctx.viewOver = { ...ctx.viewOver, approved: null, pending: [], events: [executed],
    source: { ecologicalYear: 0, annualRevision: 1, workRevision: 6, areaIds: RACKS.join(',') } };
  ctx.render(0);
  ctx.flush();
  // S1 reshuffle (2026-12-25): Rack 2 is walked after the cut. The card is Continue-only, with or without 3D.
  assert.equal(ctx.stepOnCard(), 'rack2-walk', 'one execution of both racks completes Review, Approve & Execute');
  findAll(card, (node) => node.getAttribute('id') === 'tutorial-continue')[0].listeners.get('click')[0]();
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'advance1');
  state.batchResult = null;
  ok('draft-first Stage 1 ladder: both Rack 1 halves ended by the player, receipt review, Rack 2 Habitat Tree, queued Rack 2, then one execution');
}

{
  // Guard the first Crop Tree and the first fast release in Rack 1.
  const lessonId = STAGE_1.lessonId;
  const guarded = STAGE_1.steps.filter((step) => step.cropRackOnly === 1).map((step) => step.id);
  assert.deepEqual(guarded, ['crop', 'mark', 'rack1-framework', 'walk-mark']);
  const completedStepIds = STAGE_1.steps.slice(0, STAGE_1.steps.findIndex((step) => step.id === 'mark')).map((step) => step.id);
  const stored = { ...oldShape, activeLessonId: lessonId, lessons: {
    [lessonId]: { completedStepIds, activeStepId: 'mark', completed: false, baselines: {}, thenSnapshot: null } } };
  const ctx = await startRunner('crop-rack-guard', stored);
  ctx.viewOver = {};
  ctx.render(0);
  const cardOf = () => findAll(ctx.nodes.get('learn-step'), (node) => node.getAttribute('data-tutorial-step-id') !== null)[0];
  assert.equal(ctx.stepOnCard(), 'mark');
  assert.equal(cardOf().getAttribute('data-tutorial-crop-rack'), '1', 'step 6 carries the Rack 1 guard to the page');
  ok('Scenario 1 first release and fast marking carry the Rack 1 Crop Tree guard on their step card');
}

{
  // Round 3 review notes R-01 and R-03: after "Check my marks", the card text and the pins follow marks that are undone or
  // changed later, the map is not moved again, and the text never promises pins when the stand view cannot be drawn.
  const lessonId = STAGE_1.lessonId;
  const stored = { ...oldShape, activeLessonId: lessonId, lessons: {
    [lessonId]: { completedStepIds: ['look-around', 'overhead-view', 'stand-metrics'], activeStepId: 'check-marks', completed: false, baselines: {}, thenSnapshot: null } } };
  const ctx = await startRunner('mark-check-follows-marks', stored);
  const tree = (treeId, zm) => ({ treeId, isLiving: true, xm: 1, zm });
  const rack1 = ({ crop = [], rivals = [] }) => ({
    areas: [{ areaId: 'MA-A', cropTreeIds: crop, habitatTreeIds: [], trees: [tree('MA-A-0099', 30), tree('MA-A-0093', 31)] },
      { areaId: 'MA-B', cropTreeIds: [], trees: [] }],
    pending: rivals.map((treeId) => ({ areaId: 'MA-A', treeId, kind: 'Fell' })),
  });
  const focused = [];
  const before = { lastWalkReturn: hooks.lastWalkReturn, focusMarkCheck: hooks.focusMarkCheck };
  hooks.lastWalkReturn = () => ({ sessionId: 's-now', rackIndex: 0, outcome: 'returned', changes: [
    { treeId: 'MA-A-0099', before: null, after: 'CropTree' }, { treeId: 'MA-A-0093', before: null, after: 'PendingFell' }] });
  hooks.focusMarkCheck = (marks) => focused.push(marks.map((mark) => mark.treeId));
  const card = () => ctx.nodes.get('learn-step');
  const checkText = () => findAll(card(), (node) => node.hasAttribute('data-tutorial-mark-check')).map(textOf).join('|');
  const pins = () => (state.markCheck ? state.markCheck.marks.map((mark) => mark.treeId + ':' + mark.mark) : null);
  const redraw = (marks) => { ctx.viewOver = rack1(marks); ctx.render(0); ctx.flush(); };
  state.markCheck = null;
  redraw({ crop: ['MA-A-0099'], rivals: ['MA-A-0093'] });
  assert.equal(ctx.stepOnCard(), 'check-marks');
  const button = findAll(card(), (node) => node.getAttribute('id') === 'tutorial-continue')[0];
  assert.ok(button.hasAttribute('data-tutorial-check-marks'));
  button.listeners.get('click').forEach((click) => click());
  ctx.render(0);
  ctx.flush();
  const both = CHROME.markCheckWalk(2, 'R1-99 (Crop Tree), R1-93 (rival to fell)');
  assert.match(both, /They are pinned on the map, and still only a draft\.$/);
  assert.equal(checkText(), both);
  assert.deepEqual(pins(), ['MA-A-0099:CropTree', 'MA-A-0093:PendingFell']);
  assert.deepEqual(focused, [['MA-A-0099', 'MA-A-0093']]);

  redraw({ crop: ['MA-A-0099'] });
  assert.equal(checkText(), CHROME.markCheckWalk(1, 'R1-99 (Crop Tree)') + ' ' + CHROME.markCheckUndone(1), 'R-01: the card follows an undone mark');
  assert.deepEqual(pins(), ['MA-A-0099:CropTree'], 'R-01: the pin of an undone mark goes');
  redraw({});
  assert.equal(checkText(), CHROME.markCheckAllUndone(2));
  assert.equal(pins(), null, 'R-01: no pin is left when every mark is gone');
  redraw({ crop: ['MA-A-0099'], rivals: ['MA-A-0093'] });
  assert.equal(checkText(), both);
  assert.deepEqual(pins(), ['MA-A-0099:CropTree', 'MA-A-0093:PendingFell']);
  assert.equal(focused.length, 1, 'R-01: following the marks never moves the map again');

  document.querySelector = (selector) => (selector === '#view25d-notice:not([hidden])' ? new FakeNode('div') : null);
  redraw({ crop: ['MA-A-0099'], rivals: ['MA-A-0093'] });
  assert.equal(checkText(), 'Checked the 2 marks that came back from your 3D walk: R1-99 (Crop Tree), R1-93 (rival to fell). ' +
    'They are still only a draft. The map can’t be shown here, so nothing is pinned.', 'R-03: no pins are promised without a map');
  assert.equal(CHROME.markCheckRack(1, 'R1-99 (Crop Tree)', false), 'No 3D walk came back in this woodland, so these are the draft marks ' +
    'in Rack 1 now: R1-99 (Crop Tree). The map can’t be shown here, so nothing is pinned.');
  Object.assign(hooks, before);
  state.markCheck = null;
  ok('Check my marks: the card and pins follow later changes (R-01) and promise no pins without a map (R-03)');
}

{
  // A player mid-way through the OLD Chapter 1 (removed step ids, stale active step) opens the new build.
  const ctx = await startRunner('stale', oldShape);
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'look-around', 'the runner opens the first unfinished Stage 1 step instead of the removed one');
  const kept = ctx.progress().lessons['01-reading-releasing'];
  for (const id of ['camera', 'observe', 'compare1', 'wave2']) assert.ok(kept.completedStepIds.includes(id), id + ' still recorded');
  assert.equal(kept.activeStepId, 'look-around');
  const touched = [...new Set(ctx.log.map(([, key]) => key))];
  assert.deepEqual(touched, [STORAGE_KEY], 'the runner touched only the tutorial key: ' + JSON.stringify(touched));
  for (const [key, value] of Object.entries(DECOYS)) assert.equal(ctx.memory.get(key), value, key + ' untouched');
  ok('runner resumes an old-shape state at the first unfinished step, keeps recorded ids and touches no other storage key');
}
{
  const lessonId = STAGE_1.lessonId;
  const legacy = { ...oldShape.lessons[lessonId], completed: true, activeStepId: 'reviewPlan',
    completedStepIds: [...STAGE_1.steps.filter((step) => step.id !== 'habitat').map((step) => step.id), 'wave2'] };
  const ctx = await startRunner('completed-legacy', { ...oldShape, lessons: { [lessonId]: legacy } });
  ctx.viewOver.woodlandSummary = { habitatTreeCount: 0 };
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'habitat');
  const kept = ctx.progress().lessons[lessonId];
  assert.equal(kept.completed, false);
  assert.equal(kept.activeStepId, 'habitat');
  assert.deepEqual(kept.completedStepIds, legacy.completedStepIds);
  assert.deepEqual(kept.baselines.wave1, legacy.baselines.wave1);
  assert.deepEqual(kept.thenSnapshot, legacy.thenSnapshot);
  ok('legacy completion resumes at Habitat Trees and preserves previous progress and the Then snapshot');
}
{
  // Stage 3 shows Stage 1's Then picture of the first Crop Tree (thenNowFrom); the menu is grouped by scenario.
  const stored = { schemaVersion: 1, opening: 'guided', activeLessonId: '02-bringing-on-next-generation', simplifyOverride: false, lessons: {
    '01-reading-releasing': { completedStepIds: STAGE_1.steps.map((s) => s.id), completed: true, activeStepId: null, baselines: {},
      thenSnapshot: { identity: { experimentId: 'starter', manifestContentHash: 'hash-1', sessionId: 's-now' }, areaId: 'MA-A', treeId: 'MA-A-0001',
        then: { year: 0, tree: { status: 'Living', dbhCm: 19, heightM: 15, crownRadiusM: 1.6 }, summary: { averageDbhCm: 18, basalAreaM2PerHa: 52, livingCount: 288, cropTreeCount: 1 } } } } } };
  const ctx = await startRunner('then-now', stored);
  ctx.render(8);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'compare1');
  const box = ctx.nodes.get('learn-then-now');
  assert.equal(box.hidden, false, 'Then vs. Now is shown in Stage 3');
  assert.equal(findAll(box, (node) => node.getAttribute('data-then-now') === 'graph').length, 1, 'with Stage 1\'s picture');
  assert.ok(/19\.0 cm/.test(textOf(box)) && /24\.0 cm/.test(textOf(box)), 'Then 19.0 cm beside Now 24.0 cm');
  assert.equal(ctx.progress().lessons['02-bringing-on-next-generation'].thenSnapshot, null, 'reading it creates no copy in Stage 3');
  const menu = ctx.nodes.get('learn-menu');
  const groups = findAll(menu, (node) => node.getAttribute('data-tutorial-scenario') !== null).map((node) => node.getAttribute('data-tutorial-scenario'));
  assert.deepEqual(groups, ['quick-start', 'scenario-1', 'scenario-2', 'scenario-3']);
  const rows = findAll(menu, (node) => node.getAttribute('data-tutorial-lesson') !== null);
  assert.deepEqual(rows.map((r) => r.getAttribute('data-tutorial-lesson')), LESSONS.map((l) => l.lessonId));
  const startButtons = findAll(menu, (node) => node.getAttribute('data-tutorial-start') !== null).map((b) => b.getAttribute('data-tutorial-start'));
  assert.deepEqual(startButtons, ['controls', '01-reading-releasing', 's1-02-second-thinning', 's1-04-expanding-light', 's1-05-fifty-year-woodland',
    's2-01-hillside-ground', 's2-02-mixed-species', 's2-03-timber-quotes-extend'],
    'every live lesson but the running one can be started; outline cards have no Start button');
  assert.ok(/Planned — not available yet/.test(textOf(rows.find((r) => r.getAttribute('data-tutorial-lesson') === 's3-new-farm-woodland'))));
  assert.equal(findAll(menu, (node) => node.getAttribute('id') === 'tutorial-menu-show-all').length, 1, 'Show all controls stays available');
  ok('Stage 3 shows Stage 1\'s Then picture; the menu groups Quick start and Scenarios 1–3, with no locked stage');
}
{
  // The 20% guardrail caution on the first-thinning card: shown only ABOVE 20%, never a minimum, never blocking.
  const waveBase = { sessionId: 's-now', workRevision: 5, annualRevision: 1, year: 0, cropTreeCount: 2, basalAreaM2PerHa: 50,
    cropTreeIds: [], plantedIds: [], reviewTargetYear: null, seen: {} };
  const stored = { schemaVersion: 1, opening: 'guided', activeLessonId: '01-reading-releasing', simplifyOverride: false, lessons: {
    '01-reading-releasing': { completedStepIds: ['camera', 'observe', 'trees', 'overlays', 'crop', 'competitors', 'mark', 'habitat', 'rack1-framework',
      'rack2-thinning', 'prune'], completed: false, activeStepId: 'thinning-execute', baselines: { crop: waveBase, 'thinning-execute': waveBase }, thenSnapshot: null } } };
  const ctx = await startRunner('guardrail', stored);
  // One tree in each rack: with none in Rack 2 the card asks for one there instead (tests/s1-tutorial-pacing-20261225).
  ctx.viewOver = { pending: [fell('MA-A-0101'), { ...fell('MA-B-0102'), areaId: 'MA-B' }] };
  const cardFor = (afterBasalArea) => {
    state.planProjectionKey = ['s-now', 0, 0, 1, 5].join('|');
    state.planProjection = { fellSet: 'Computed', before: { basalAreaM2PerHa: 50 }, after: { basalAreaM2PerHa: afterBasalArea } };
    ctx.render(0);
    ctx.flush();
    return ctx.nodes.get('learn-step');
  };
  const caution = (card) => findAll(card, (node) => node.getAttribute('data-tutorial-guardrail') !== null)[0] || null;
  let card = cardFor(39);
  assert.equal(ctx.stepOnCard(), 'thinning-execute');
  assert.ok(caution(card), 'a 22% plan shows the caution');
  assert.equal(caution(card).getAttribute('data-tutorial-guardrail'), 'plan');
  assert.equal(caution(card).getAttribute('data-tutorial-guardrail-percent'), '22.0');
  assert.ok(/more than the 20% guardrail/.test(textOf(caution(card))));
  assert.ok(/About 20% of basal area is a safe upper limit/.test(textOf(card)), 'the progress note frames 20% as an upper limit');
  for (const after of [40, 45, 50]) assert.equal(caution(cardFor(after)), null, 'no caution at ' + (100 - after * 2) + '% (no minimum is asked for)');
  card = cardFor(45);
  assert.match(textOf(card), /15–20% is a guide/, 'the band is guidance');
  assert.doesNotMatch(textOf(card), /minimum|target|under the/i, 'nothing on the card asks for more cutting');
  assert.equal(ctx.stepOnCard(), 'thinning-execute', 'the caution never changes the step');
  ok('the first-thinning card cautions only above the 20% guardrail and never asks for a minimum');
}
{
  // Scenario 1's last stage ends without a dead "next" button.
  const stored = { schemaVersion: 1, opening: 'guided', activeLessonId: 's1-05-fifty-year-woodland', simplifyOverride: false, lessons: {
    's1-05-fifty-year-woodland': { completedStepIds: STAGE_5.steps.map((s) => s.id), completed: true, activeStepId: null, baselines: {}, thenSnapshot: null } } };
  const ctx = await startRunner('finale', stored);
  ctx.render(50);
  ctx.flush();
  const complete = findAll(ctx.nodes.get('learn-step'), (node) => node.getAttribute('data-tutorial-state') === 'complete')[0];
  assert.ok(complete && /Scenario 1 complete/.test(textOf(complete)));
  const buttons = findAll(complete, (node) => node.tagName === 'BUTTON');
  assert.deepEqual(buttons.map(textOf), ['Keep managing this woodland'], 'only the keep-managing button');
  ok('Stage 5 completion shows "Scenario 1 complete" with only the keep-managing button');
}

{
  // Stage 1 playtest polish 2026-12-11: a blank line in lesson text starts a new paragraph. The real runner renders the
  // Snapshot note as separate <p class="tutorial-step-note"> and its Show me how as <p> elements inside #tutorial-how.
  const stored = { schemaVersion: 1, opening: 'guided', activeLessonId: STAGE_1.lessonId, simplifyOverride: false, lessons: {
    [STAGE_1.lessonId]: { completedStepIds: STAGE_1.steps.slice(0, -1).map(s => s.id), completed: false, activeStepId: 'growthResponse', baselines: {}, thenSnapshot: null } } };
  const ctx = await startRunner('paragraphs', stored);
  ctx.render(0);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'growthResponse');
  const box = ctx.nodes.get('learn-step');
  const notes = findAll(box, (node) => node.tagName === 'P' && node.getAttribute('class') === 'tutorial-step-note');
  assert.equal(notes.length, 3, 'three note paragraphs');
  assert.match(textOf(notes[0]), /Review Snapshot/);
  assert.doesNotMatch(textOf(box), /History|Then vs\. Now/, 'the first review is the Snapshot only');
  const why = findAll(box, node => node.tagName === 'DETAILS' && node.getAttribute('class') === 'tutorial-why')[0];
  assert.ok(why && why.children.filter(child => child.tagName === 'P').length >= 3);
  assert.ok(notes.every((node) => !textOf(node).includes('\n')), 'no raw line breaks reach the page');
  const how = findAll(box, (node) => node.getAttribute('id') === 'tutorial-how')[0];
  assert.ok(how && how.tagName === 'DIV' && how.children.length >= 1 && how.children.every((child) => child.tagName === 'P'), '#tutorial-how holds <p> paragraphs');
  assert.ok(!/Make sure the Woodland lens is active/.test(textOf(box)), 'no Woodland-lens reminder on the card');
  ok('lesson paragraphs render as separate <p> elements (History: two note paragraphs; Show me how in <p>s)');
}

console.log('PASS tutorial-s1-50yr: ' + n + ' assertion groups');
