// Chapter 2 (Bringing On the Next Generation) targeted test suite.
// Plain Node, no packages. Run from Tools/MultiRackSitkaP1Lab:
//   node tests/tutorial-planting/chapter2.test.mjs
//
// This checks the lesson data, its registration and the read-only checks it depends on. It does NOT run a browser, the C#
// UI server or the simulation; a rendered, engine-backed playthrough remains a separate qualification gate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LESSON } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { LESSONS, isStartable, lessonById } from '../../src/Ui/multi/tutorial/curriculum.js';
import { CHECKS, captureBaseline, evaluateCheck, isCheckable, progressFigures } from '../../src/Ui/multi/tutorial/checks.js';

let n = 0;
const ok = (name) => { n++; console.log('ok - ' + name); };

const EXPECTED_STEPS = ['regen-lens', 'inspect-gap', 'choose-planting', 'review-plant-plan', 'advance-regen',
  'inspect-young-trees', 'chapter2-complete'];
const MAX_PROMPT = 55;

// ---- 1. lesson data and copy rules -------------------------------------------------------------------------------------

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

// ---- 2. registration and check wiring ----------------------------------------------------------------------------------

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

// ---- 3. check behaviour on synthetic engine snapshots ------------------------------------------------------------------

const viewOf = (over = {}) => ({
  sessionId: 'session-a',
  source: { ecologicalYear: 40, annualRevision: 1, workRevision: 3 },
  areas: [],
  woodlandSummary: { cropTreeCount: 0 },
  pending: [],
  approved: null,
  events: [],
  ...over,
});
const snapshotOf = (ecology, over = {}) => ({
  view: viewOf(over),
  ecology,
  economyEnabled: true,
  economy: null,
  recipe: null,
  reviewPreview: null,
});
const juvenile = (over = {}) => ({ juvenileId: 'PJ0001', speciesId: 'sessile-oak', isActive: true, ...over });

// broadleafPlantQueued: only a pending or approved Plant order for oak or beech counts.
assert.equal(CHECKS.broadleafPlantQueued(snapshotOf(null), null, null), false);
assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [], approvedPlanting: [] }), null, null), false);
assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [{ kind: 'Plant', speciesId: 'sessile-oak' }] }), null, null), true);
assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ approvedPlanting: [{ kind: 'Plant', speciesId: 'beech' }] }), null, null), true);
assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [{ kind: 'Plant', speciesId: 'scots-pine' }] }), null, null), false);
assert.equal(CHECKS.broadleafPlantQueued(snapshotOf({ pendingPlanting: [{ kind: 'Shelter' }, { kind: 'SpotClear' }] }), null, null), false);
ok('broadleafPlantQueued accepts queued oak/beech and rejects other species and non-plant orders');

// plantingCompletedSinceBaseline: execution evidence only.
const stepBaseline = { sessionId: 'session-a', workRevision: 3, year: 40, plantedIds: [] };
const executed = (over = {}) => snapshotOf({
  pendingPlanting: [], approvedPlanting: [], planted: [juvenile()],
}, { source: { ecologicalYear: 40, annualRevision: 1, workRevision: 4 }, ...over });

assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, stepBaseline), true);
assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, null), false);
assert.equal(CHECKS.plantingCompletedSinceBaseline(executed({ source: { ecologicalYear: 40, annualRevision: 1, workRevision: 3 } }), null, stepBaseline), false);
assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ pendingPlanting: [{ kind: 'Plant', speciesId: 'sessile-oak' }], approvedPlanting: [], planted: [juvenile()] },
  { source: { ecologicalYear: 40, annualRevision: 1, workRevision: 4 } }), null, stepBaseline), false);
assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ pendingPlanting: [], approvedPlanting: [{ kind: 'Plant', speciesId: 'beech' }], planted: [juvenile()] },
  { source: { ecologicalYear: 40, annualRevision: 1, workRevision: 4 } }), null, stepBaseline), false);
assert.equal(CHECKS.plantingCompletedSinceBaseline(executed(), null, { ...stepBaseline, plantedIds: ['PJ0001'] }), false);
assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ pendingPlanting: [], approvedPlanting: [], planted: [juvenile({ isActive: false })] },
  { source: { ecologicalYear: 40, annualRevision: 1, workRevision: 4 } }), null, stepBaseline), false);
assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf({ pendingPlanting: [], approvedPlanting: [], planted: [juvenile({ speciesId: 'scots-pine' })] },
  { source: { ecologicalYear: 40, annualRevision: 1, workRevision: 4 } }), null, stepBaseline), false);
assert.equal(CHECKS.plantingCompletedSinceBaseline(snapshotOf(null, { source: { ecologicalYear: 40, annualRevision: 1, workRevision: 4 } }), null, stepBaseline), false);
ok('plantingCompletedSinceBaseline accepts a real new sapling and rejects stale, pending, removed or non-broadleaf cases');

// captureBaseline records the engine facts Chapter 2 needs.
const captured = captureBaseline(snapshotOf({ planted: [juvenile()] }));
assert.deepEqual(captured.plantedIds, ['PJ0001']);
assert.equal(captured.workRevision, 3);
assert.equal(captured.year, 40);
assert.deepEqual(captureBaseline(snapshotOf(null)).plantedIds, []);
ok('captureBaseline records planted sapling IDs, work revision and year');

// Live progress for the execution step.
const waiting = progressFigures('plantExecution',
  snapshotOf({ pendingPlanting: [{ kind: 'Plant' }, { kind: 'SpotClear' }], approvedPlanting: [], planted: [] }), stepBaseline, null);
assert.deepEqual(waiting, { waiting: 2, executed: false });
const done = progressFigures('plantExecution', executed(), stepBaseline, null);
assert.deepEqual(done, { waiting: 0, executed: true });
assert.equal(progressFigures('plantExecution', snapshotOf(null), stepBaseline, null), null);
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

// ---- 4. tutorial plumbing (structural) ---------------------------------------------------------------------------------
// The checks read snapshot.ecology, so the runner must pass it through; the progress line has its own chrome string.
const runner = readFileSync(new URL('../../src/Ui/multi/tutorial/runner.js', import.meta.url), 'utf8');
assert.ok(runner.includes('ecology: st.ecology'), 'runner snapshot includes ecology');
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

console.log('\n' + n + ' tutorial-planting assertions PASS');
