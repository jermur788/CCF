import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { evaluateCheck, progressFigures, updateRack1ReleaseLinks } from '../../src/Ui/multi/tutorial/checks.js';
import { migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { freshState, lessonEntry, markStepComplete, salvageState } from '../../src/Ui/multi/tutorial/persistence.js';

const check = (id, params) => ({ id, params });
const inspect = check('standInspectionOpened');
const first = check('rack1CropsReleased', { min: 1 });
const framework = check('rack1CropsReleased', { min: 4 });
const carry = check('rack2ThinningExecuted');
const A = 'starter-a';
const B = 'starter-b';
const order = (treeId, areaId = A) => ({ areaId, treeId });
const execution = (revision, areaId, ids, reason = 'Operator selection') => ({ workRevision: revision, areas: [{
  areaId, fells: ids.map((treeId) => ({ treeId, reason })),
}] });
const batch = (ref, confirmed, areaId = A) => ({ kind: 'competitors', areaId, ref, confirmed });
const baseline = () => ({ sessionId: 'session', workRevision: 7, basalAreaM2PerHa: 50 });
function view({ cropTreeIds = ['crop1', 'crop2', 'crop3', 'crop4'], events = [], ...overrides } = {}) {
  return { sessionId: 'session', source: { areaIds: [A, B], workRevision: 9 },
    areas: [{ areaId: A, cropTreeIds }, { areaId: B, cropTreeIds: ['crop1'] }],
    woodlandSummary: { basalAreaM2PerHa: 45 }, pending: [], approved: null, events, ...overrides };
}
const passes = (spec, frame, base) => evaluateCheck(spec, { view: frame }, base);

// Wave 4 (2026-12-15): Stage 1 no longer visits the Stand Inspection. The engine check stays available to other lessons.
test('A: no Stage 1 step visits the Stand Inspection; the check still reads a living inspected tree', () => {
  const progress = freshState();
  assert.equal(LESSON.steps.some((s) => s.id === 'inspect' || s.holdInspection), false);
  assert.equal(evaluateCheck(inspect, { standInspection: { open: true, living: false } }, null), false);
  assert.equal(evaluateCheck(inspect, { standInspection: { open: true, living: true } }, null), true);
  markStepComplete(progress, LESSON.lessonId, 'habitat');
  const restored = salvageState(JSON.parse(JSON.stringify(progress)));
  assert.deepEqual(lessonEntry(restored, LESSON.lessonId).completedStepIds, ['habitat']);
});

test('B requires execution of a linked rival, regardless of the camera view', () => {
  const base = baseline();
  const pending = view({ pending: [order('rival1')] });
  assert.equal(updateRack1ReleaseLinks(pending, base, batch('crop1', ['rival1'])), true);
  assert.equal(passes(first, pending, base), false);
  assert.equal(passes(first, view({ approved: { orders: [order('rival1')] } }), base), false);
  const after = view({ events: [execution(8, A, ['rival1'])] });
  for (const open of [false, true]) assert.equal(evaluateCheck(first, { view: after, standInspection: { open } }, base), true);
  assert.equal(passes(first, view({ events: [execution(8, A, ['other'])] }), base), false);
});

test('removing a pending rival clears the pairing before a later unlinked fell', () => {
  const base = baseline();
  updateRack1ReleaseLinks(view({ pending: [order('rival1')] }), base, batch('crop1', ['rival1']));
  assert.equal(updateRack1ReleaseLinks(view(), base, null), true);
  assert.equal(passes(first, view({ events: [execution(8, A, ['rival1'])] }), base), false);
});

test('manual reference fells and choices in Rack 2 do not link Rack 1 Crop Trees', () => {
  const base = baseline();
  assert.equal(updateRack1ReleaseLinks(view({ pending: [order('rival1')] }), base, { ...batch('crop1', ['rival1']), kind: 'reference' }), false);
  assert.equal(updateRack1ReleaseLinks(view({ pending: [order('rival1', B)] }), base, batch('crop1', ['rival1'], B)), false);
  assert.equal(passes(first, view({ events: [execution(8, A, ['rival1']), execution(9, B, ['rival1'])] }), base), false);
});

test('C counts distinct retained Crop Trees across executions and displays separate pending and completed progress', () => {
  const base = baseline();
  base.rack1ReleaseLinks = [['rival1', 'crop1'], ['rival2', 'crop1'], ['rival3', 'crop2'], ['rival4', 'crop3'], ['rival5', 'crop4']];
  const events = [execution(8, A, ['rival1', 'rival2']), execution(9, A, ['rival3', 'rival4'])];
  const partial = view({ events, pending: [order('rival5')] });
  assert.equal(passes(framework, partial, base), false);
  assert.deepEqual(progressFigures('rack1Release', { view: partial }, base, { min: 4 }),
    { marked: 4, released: 3, target: 4, actual: 10 });
  const complete = view({ events: [...events.slice(0, 1), execution(9, A, ['rival3', 'rival4', 'rival5'])] });
  assert.equal(passes(framework, complete, base), true);
  assert.equal(passes(framework, { ...complete, areas: [{ areaId: A, cropTreeIds: ['crop1', 'crop2', 'crop3'] }] }, base), false);
});

test('D accepts manual and Extend Treatment Rack 2 execution and rejects preview, queued, or Rack 1 work', () => {
  const base = baseline();
  assert.equal(evaluateCheck(carry, { view: view(), extendPreview: { proposedRemovalCount: 1 } }, base), false);
  assert.equal(passes(carry, view({ pending: [order('rival1', B)] }), base), false);
  assert.equal(passes(carry, view({ approved: { orders: [order('rival1', B)] } }), base), false);
  assert.equal(passes(carry, view({ events: [execution(8, A, ['rival1'])] }), base), false);
  for (const reason of ['Operator selection', 'Extend Treatment from Rack 1: thinning matching the Rack 1 sample']) {
    assert.equal(passes(carry, view({ events: [execution(8, B, ['rival1'], reason)] }), base), true);
  }
});

test('stale, future or different-session receipts cannot advance B–D', () => {
  const base = { ...baseline(), rack1ReleaseLinks: [['rival1', 'crop1']] };
  for (const revision of [7, 10]) {
    const frame = view({ events: [execution(revision, A, ['rival1']), execution(revision, B, ['rival1'])] });
    assert.equal(passes(first, frame, base), false);
    assert.equal(passes(framework, frame, base), false);
    assert.equal(passes(carry, frame, base), false);
  }
  assert.equal(passes(carry, view({ sessionId: 'elsewhere', events: [execution(8, B, ['rival1'])] }), base), false);
});

// The four-stage course (2026-12-27) resumes an unexecuted legacy draft on the shared Work Plan step. That step reads felling
// in both racks from the engine, so nothing the old draft recorded can finish the first thinning.
test('legacy executed progress reaches Year 4 while a legacy draft still needs felling in both racks', () => {
  const before = LESSON.steps.slice(0, LESSON.steps.findIndex((step) => step.id === 'walk-mark')).map((step) => step.id);
  const draft = { completed: false, activeStepId: 'execute1', completedStepIds: [...before, 'inspect', 'wave1', 'thin20'] };
  const executed = { ...draft, activeStepId: 'advance1', completedStepIds: [...draft.completedStepIds, 'execute1'] };
  assert.equal(migrateLessonEntry(LESSON, draft), true);
  assert.equal(draft.activeStepId, 'thinning-execute');
  assert.equal(draft.completed, false);
  for (const id of ['thinning-execute', 'rack2-walk', 'advance1']) assert.equal(draft.completedStepIds.includes(id), false, id + ' is still open');
  const { check: { all } } = LESSON.steps.find((step) => step.id === 'thinning-execute');
  assert.deepEqual(all.map((part) => part.id), ['woodlandIsStarter', 'firstThinningDone']);
  const thinned = (events, over = {}) => passes(all[1], view({ events, ...over }), baseline());
  const both = [execution(8, A, ['rival1']), execution(8, B, ['rival2'])];
  assert.equal(thinned([], { pending: [order('rival1'), order('rival2', B)] }), false, 'a draft is not felling');
  assert.equal(thinned([], { approved: { orders: [order('rival1'), order('rival2', B)] } }), false, 'an approved plan is not felling');
  assert.equal(thinned([both[0]]), false, 'Rack 1 alone');
  assert.equal(thinned([both[1]]), false, 'Rack 2 alone still needs Rack 1');
  assert.equal(thinned(both, { pending: [order('rival3')] }), false, 'work is still waiting in the plan');
  assert.equal(thinned(both), true);
  assert.equal(migrateLessonEntry(LESSON, executed), true);
  assert.equal(executed.activeStepId, 'advance1');
  assert.ok(['walk-mark', 'rack2-thinning'].every((id) => executed.completedStepIds.includes(id)));
});
