// Scenario 1 course invariants, live check fixtures, storage and runner regression coverage.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON as STAGE_1, STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as STAGE_3, STAGE_4 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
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
const STAGES = [STAGE_1, STAGE_2, STAGE_3, STAGE_4];
const STORAGE_KEY = 'ccf.multi.tutorial.v1';
const src = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');

// ---- (a) the four stages -------------------------------------------------------------------------------------------------

assert.deepEqual(STAGES.map((s) => s.lessonId), ['01-reading-releasing', 's1-02-second-thinning', '02-bringing-on-next-generation',
  's1-04-expanding-light']);
assert.deepEqual(STAGES.map((s) => s.stage), [1, 2, 3, 4]);
assert.deepEqual(STAGES.map((s) => s.chapterLabel), ['Stage 1', 'Stage 2', 'Stage 3', 'Stage 4']);
for (const stage of STAGES) {
  assert.equal(stage.scenarioId, 'scenario-1', stage.lessonId + ' belongs to Scenario 1');
  assert.equal(isStartable(stage), true, stage.lessonId + ' is startable (no locked stage)');
  assert.equal(lessonById(stage.lessonId), stage, stage.lessonId + ' is registered');
  assert.ok(stage.title.startsWith('Stage ' + stage.stage + ' · '), stage.lessonId + ' title names its stage');
}
assert.deepEqual(lessonsOfScenario('scenario-1'), STAGES, 'Scenario 1 is exactly the four stages, in order');
// Each stage hands on to the next; the last one has no next lesson.
for (let i = 0; i < 3; i++) assert.equal(STAGES[i].completion.nextLessonId, STAGES[i + 1].lessonId, 'stage ' + (i + 1) + ' leads to stage ' + (i + 2));
assert.equal(STAGE_4.completion.nextLessonId, undefined);
assert.equal(STAGE_4.steps.at(-1).id, 'finish');
assert.equal(STAGE_4.steps.at(-2).visit, 'closing');
ok('four linked stages end with a closing visit and explicit finish');

// Money off, pure Sitka, two racks, storms off: one starter recipe for every stage that declares one.
assert.equal(STAGE_1.starter.economyEnabled, false);
assert.equal(STAGE_1.starter.laneCount, 2);
assert.equal(STAGE_1.starter.speciesMix, 'PureSitka');
assert.equal(STAGE_1.starter.stormModel, 0);
for (const stage of [STAGE_2, STAGE_3, STAGE_4]) assert.deepEqual({ ...stage.starter }, { ...STAGE_1.starter }, stage.lessonId + ' starter');
assert.deepEqual(STAGE_1.lenses, ['woodland']);
assert.deepEqual(STAGE_2.lenses, ['woodland']);
for (const stage of [STAGE_3, STAGE_4]) assert.deepEqual(stage.lenses, ['woodland', 'regeneration']);
assert.equal(OPENING_CHOICES.find((c) => c.key === 'guided').lessonId, STAGE_1.lessonId, 'Start Guided Tutorial starts Stage 1');
assert.deepEqual(OPENING_CHOICES.map((c) => c.key), ['guided', 'controls', 'none'], 'stored opening keys unchanged');
ok('one Money-off, storms-off, 2-rack Sitka starter; lens limits per stage; the opening choices are unchanged');

// Lesson card shape (the shape every existing card and the copy editor already use). All player strings live in the data.
const STEP_FIELDS = ['prompt', 'how'];
for (const lesson of LESSONS) {
  assert.equal(lesson.schemaVersion, 1, lesson.lessonId);
  assert.ok(['available', 'parked', 'outline'].includes(lesson.availability), lesson.lessonId + ' availability');
  for (const field of ['lessonId', 'title', 'blurb']) assert.equal(typeof lesson[field], 'string', lesson.lessonId + ' ' + field);
  assert.ok(Array.isArray(lesson.steps));
  assert.equal(new Set(lesson.steps.map((s) => s.id)).size, lesson.steps.length, lesson.lessonId + ' step ids are unique');
  for (const step of lesson.steps) {
    if (step.why != null) assert.ok(typeof step.why === 'string' && step.why.trim(), step.id + ' has a non-empty reason');
    for (const field of STEP_FIELDS) assert.ok(typeof step[field] === 'string' && step[field].trim(), lesson.lessonId + '/' + step.id + ' ' + field);
    assert.ok(['read', 'action'].includes(step.kind), lesson.lessonId + '/' + step.id + ' kind');
    if (step.kind === 'action') assert.ok(step.check, lesson.lessonId + '/' + step.id + ' action has a check');
    if (step.howTopic) assert.ok(topicById(step.howTopic), step.id + ' howTopic resolves');
    if (step.explainId) assert.ok(EXPLANATIONS[step.explainId], step.id + ' explainId resolves');
    if (step.baselineFrom) assert.ok(lesson.steps.some((s) => s.id === step.baselineFrom), step.id + ' baselineFrom names a step');
  }
}

for (const stage of STAGES) for (const step of stage.steps) {
  if (step.kind === 'read') assert.equal(step.check, undefined);
  else assert.ok(isCheckable(step.check));
  if (step.visit) assert.ok(step.overhead?.prompt && step.overhead?.how);
}
ok('all prompts, controls, checks, baseline links and map alternatives resolve');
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
      case 'rackOneCrops': f.cropIds = Array.from({ length: p.min }, (_, i) => 'c' + i); break;
      case 'firstThinningDone': f.events = [{ areas: RACKS.map(areaId => ({ areaId, fells: [{}] })) }]; break;
      case 'cycleExecuted': f.workRevision++; break;
      case 'yearReachedReviewTarget': base.year = 12; base.reviewTargetYear = 16; f.year = 20; break;
      case 'beechQueued':
        f.orders = Array.from({ length: p.min }, (_, i) => ({ kind: 'Plant', speciesId: 'beech', areaId: 'MA-B', xm: 23, zm: 12 + i }));
        break;
      case 'beechSpotReady':
        f.orders = [{ kind: 'Plant', speciesId: 'beech', areaId: 'MA-B', xm: 23, zm: 12 }];
        f.groundPin = { rackId: 'MA-B', x: 23, z: 12.5 };
        break;
      case 'oakExecuted':
        f.orders = [];
        f.planted = ['one', 'two'].map(juvenileId => ({ juvenileId, areaId: 'MA-B', speciesId: 'sessile-oak' }));
        break;
      case 'beechExecuted':
        f.orders = [];
        f.planted = ['one', 'two'].map(juvenileId => ({ juvenileId, areaId: 'MA-B', speciesId: 'beech', isActive: true }));
        break;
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
  const ecology = f.orders === null ? null : { gridCellM: 2.5, pendingPlanting: f.orders, approvedPlanting: [], planted: f.planted || [], shelters: f.planted ? [{ juvenileId: 'p' }] : [] };
  const wholeWoodland = f.planted === null ? null : buildWholeWoodlandEvidence(rackIdsOf(view), RACKS.map((laneId) => ({ laneId,
    payload: { fence: { sessionId: 's1', source: view.source, planStateRevision: 0 }, ecology: { planted: f.planted.filter((r) => r.areaId === laneId) } } })));
  return { view, groundPin: f.groundPin, competition: f.competition, historyOpen: f.historyOpen, standInspection: { open: f.standInspectionOpen, living: true }, planProjection: null, reviewPreview: null,
    economyEnabled: false, economy: null, recipe: RECIPE, ecology, wholeWoodland, plantingWork: null, ...over };
}

// Checks that never read the step baseline (the rest fail closed without one).
const BASELINE_FREE = ['firstThinningDone', 'rackOneCrops', 'beechQueued', 'beechSpotReady', 'beechExecuted', 'oakExecuted', 'rack1Habitat', 'rackHasHabitat', 'woodlandIsStarter', 'yearAtLeast', 'competitionShownForCropTree', 'pendingFellPresent', 'habitatTreeCountAtLeast',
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

assert.equal(actionSteps, 22);
ok('every action passes on a matching engine state and rejects another woodland or recipe');
const stepOf = (lesson, id) => lesson.steps.find((s) => s.id === id);
// ---- (b) copy rules ------------------------------------------------------------------------------------------------------
const lessonStrings = (lesson) => [lesson.title, lesson.blurb, lesson.intro, lesson.outline || '',
  ...(lesson.completion ? [lesson.completion.title, lesson.completion.note, lesson.completion.nextLabel, lesson.completion.pauseLabel] : []),
  ...lesson.steps.flatMap((s) => [s.title || '', s.prompt, s.note, s.how, s.why, s.continueLabel || ''])];
// Every CHROME string, with each function called on sample values, so templated text is read too.
assert.equal('openingObjectives' in CHROME, false);
assert.equal('halfCounts' in CHROME, false);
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

const s1Copy = STAGES.flatMap(lessonStrings).join(' ');
assert.doesNotMatch(s1Copy, /Year 50|Stage 5|clearfell|Check my marks|inspect the trunk|Go to Rack 2/i);
assert.doesNotMatch([STAGE_1, STAGE_2, STAGE_4].flatMap(lessonStrings).join(' '), /\bpins?\b/i);
assert.match(stepOf(STAGE_3, 'pin-beech').how, /Pin spot for 3D walk/);
assert.match(s1Copy, /Tab.*Shift\+Tab.*1–5.*Spacebar/);
assert.match(s1Copy, /5–7 m.*10–12 m/);
assert.match(s1Copy, /European beech and Sessile oak/);
assert.match(s1Copy, /No work needed this time/);
assert.match(stepOf(STAGE_2, 'follow-up').how, /one or two rivals/);
assert.deepEqual(STAGES.flatMap(stage => stage.steps.map(s => s.visit).filter(Boolean)),
  ['pocket', 'replicate', 'follow-up', 'closing']);
ok('live copy and objectives follow the four-stage journey');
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
assert.equal(LESSONS.filter(isStartable).length, 8, 'controls + four Scenario 1 stages + three Scenario 2 lessons are startable');
ok('menu ladder: Quick start, Scenario 1 (four stages), Scenario 2 (three hillside lessons), Scenario 3 outline slot');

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
  prepend(...nodes) { this.children.unshift(...nodes); }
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
  Object.assign(state, { woodlandChosen: true, scenarioOneWoodland: true, areaId: 'MA-A', economyEnabled: false, economy: null, recipe: RECIPE, reviewPreview: null, competition: null, scenes: {},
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
  // Stage 3 shows Stage 1's Then picture of the first Crop Tree (thenNowFrom); the menu is grouped by scenario.
  const stored = { schemaVersion: 1, opening: 'guided', activeLessonId: '02-bringing-on-next-generation', simplifyOverride: false, lessons: {
    '01-reading-releasing': { completedStepIds: STAGE_1.steps.map((s) => s.id), completed: true, activeStepId: null, baselines: {},
      thenSnapshot: { identity: { experimentId: 'starter', manifestContentHash: 'hash-1', sessionId: 's-now' }, areaId: 'MA-A', treeId: 'MA-A-0001',
        then: { year: 0, tree: { status: 'Living', dbhCm: 19, heightM: 15, crownRadiusM: 1.6 }, summary: { averageDbhCm: 18, basalAreaM2PerHa: 52, livingCount: 288, cropTreeCount: 1 } } } } } };
  const ctx = await startRunner('then-now', stored);
  ctx.render(8);
  ctx.flush();
  assert.equal(ctx.stepOnCard(), 'gap');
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
  assert.deepEqual(startButtons, ['controls', '01-reading-releasing', 's1-02-second-thinning', 's1-04-expanding-light',
    's2-01-hillside-ground', 's2-02-mixed-species', 's2-03-timber-quotes-extend'],
    'every live lesson but the running one can be started; outline cards have no Start button');
  assert.ok(/Planned — not available yet/.test(textOf(rows.find((r) => r.getAttribute('data-tutorial-lesson') === 's3-new-farm-woodland'))));
  assert.equal(findAll(menu, (node) => node.getAttribute('id') === 'tutorial-menu-show-all').length, 1, 'Show all controls stays available');
  ok('Stage 3 shows Stage 1\'s Then picture; the menu groups Quick start and Scenarios 1–3, with no locked stage');
}
{
  // The 20% guardrail caution on the first-thinning card: shown only ABOVE 20%, never a minimum, never blocking.
  const waveBase = { sessionId: 's-now', rack1ReleaseLinks: [['MA-A-0101', 'MA-A-0001']], workRevision: 5, annualRevision: 1, year: 0, cropTreeCount: 2, basalAreaM2PerHa: 50,
    cropTreeIds: [], plantedIds: [], reviewTargetYear: null, seen: {} };
  const stored = { schemaVersion: 1, opening: 'guided', activeLessonId: '01-reading-releasing', simplifyOverride: false, lessons: {
    '01-reading-releasing': { completedStepIds: ['camera', 'observe', 'trees', 'overlays', 'crop', 'competitors', 'mark', 'habitat', 'rack1-framework',
      'rack2-thinning', 'prune'], completed: false, activeStepId: 'thinning-execute', baselines: { crop: waveBase, 'thinning-execute': waveBase }, thenSnapshot: null } } };
  const ctx = await startRunner('guardrail', stored);
  // One tree in each rack: with none in Rack 2 the card asks for one there instead (tests/s1-tutorial-pacing-20261225).
  ctx.viewOver = { areas: [
    { areaId: 'MA-A', cropTreeIds: ['MA-A-0001', 'MA-A-0002', 'MA-A-0003'], habitatTreeIds: ['MA-A-0122'], trees: [] },
    { areaId: 'MA-B', cropTreeIds: [], habitatTreeIds: [], trees: [] },
  ], pending: [fell('MA-A-0101'), { ...fell('MA-B-0102'), areaId: 'MA-B' }] };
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
  assert.doesNotMatch(textOf(card), /minimum|target|under the/i, 'nothing on the card asks for more cutting');
  assert.equal(ctx.stepOnCard(), 'thinning-execute', 'the caution never changes the step');
  ok('the first-thinning card cautions only above the 20% guardrail and never asks for a minimum');
}

console.log(n + ' course checks passed');
