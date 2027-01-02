import assert from 'node:assert/strict';
import test from 'node:test';
import { captureReadings, earlierReading, linkSavedReadings, linkLoadedReadings, extensionGapHint, followUpCropAllowed, migrateCourse, migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { captureBaseline, CHECKS, workPlanEmpty } from '../../src/Ui/multi/tutorial/checks.js';
import { RETIRED_LESSON, lessonById, scenarioOneComplete, scenarioOneLessonIds, scenarioOnePlan, scenarioOneRestartPlan } from '../../src/Ui/multi/tutorial/curriculum.js';
import { freshState, lessonEntry, salvageState } from '../../src/Ui/multi/tutorial/persistence.js';
import { walkTarget, walkSettings, walkMessage, matchesVisit } from '../../src/Ui/multi/walk.js';

const [first, second, third, fourth] = scenarioOneLessonIds();
const migrate = source => {
  const saved = salvageState(JSON.parse(JSON.stringify(source)));
  migrateCourse(saved);
  for (const [id, entry] of Object.entries(saved.lessons)) {
    if (lessonById(id)) migrateLessonEntry(lessonById(id), entry);
  }
  return saved;
};

for (const [stage, old, target] of [
  [first, 'overhead-view', 'crop'], [first, 'check-marks', 'crop'], [first, 'draft-review', 'walk-mark'],
  [first, 'walk-mark', 'walk-mark'], [first, 'rack2-thinning', 'rack2-thinning'], [first, 'growthResponse', null],
  [second, 'compare1', 'review'], [second, 'competitors', 'review'], [second, 'wave2', 'wave2'],
  [third, 'choose-planting', 'choose-planting'], [third, 'advance-regen', 'advance-regen'],
  [fourth, 'quiet-review', 'final-history'], [fourth, 'plant-oak', 'cycle-rhythm'],
  [RETIRED_LESSON, 'advance1', 'final-history'], [RETIRED_LESSON, 'compare-0-50', 'closing'],
]) test('resume ' + stage + ' / ' + old + ' without throwing away evidence', () => {
  const saved = freshState();
  saved.activeLessonId = stage;
  const entry = lessonEntry(saved, stage);
  entry.activeStepId = old;
  entry.baselines[old] = { sessionId: 'original', secondHalfOpen: true };
  entry.thenSnapshot = { treeId: 'example' };
  const migrated = migrate(saved);
  assert.deepEqual(migrate(migrated), migrated);
  const resumed = migrated.lessons[migrated.activeLessonId];
  assert.equal(resumed.activeStepId, target);
  assert.equal(scenarioOneComplete(migrated), false);
  assert.deepEqual(migrated.lessons[stage].thenSnapshot, entry.thenSnapshot);
  assert.deepEqual(migrated.lessons[stage].baselines[old === 'compare1' ? 'review' : old], entry.baselines[old]);
});

test('old Stage 4 is unfinished, old course completion earns replay and unrelated records survive', () => {
  const saved = freshState();
  for (const id of [...scenarioOneLessonIds(), 'controls']) lessonEntry(saved, id).completed = true;
  const partial = migrate(saved);
  assert.equal(scenarioOnePlan(partial).lessonId, fourth);
  assert.equal(partial.lessons[fourth].activeStepId, 'final-history');
  assert.equal(scenarioOneComplete(partial), false);
  lessonEntry(saved, RETIRED_LESSON).completed = true;
  const complete = migrate(saved);
  assert.ok(scenarioOneComplete(complete));
  assert.equal(scenarioOnePlan(complete).mode, 'replay');
  assert.deepEqual(scenarioOnePlan(complete), scenarioOneRestartPlan());
  for (const id of scenarioOnePlan(complete).clearLessonIds) delete complete.lessons[id];
  assert.deepEqual(Object.keys(complete.lessons), ['controls']);
  assert.equal(scenarioOnePlan(complete).lessonId, first);
  assert.equal(scenarioOneComplete(complete), false);
});

const tree = (treeId, candidate = true) => ({ treeId, isLiving: true, isCropCandidate: candidate, dbhCm: 21, crownRadiusM: 2 });
const view = () => ({ sessionId: 'same', source: { ecologicalYear: 0, areaIds: ['A', 'B'], workRevision: 3 },
  areas: [{ areaId: 'A', cropTreeIds: ['a'], trees: [tree('a'), tree('b'), tree('c'), tree('d', false)] },
    { areaId: 'B', cropTreeIds: ['z'], trees: [tree('z'), tree('other')] }], pending: [], approved: null, events: [] });

test('same woodland, tree, rack and earlier year are required for both measurements', () => {
  const v = view();
  const entry = {};
  assert.equal(captureReadings(entry, v), true);
  v.areas[0].trees[0].dbhCm = 23;
  assert.equal(captureReadings(entry, v), false);
  assert.equal(earlierReading(entry, v, 'A', 'a'), null);
  v.source.ecologicalYear = 4;
  assert.deepEqual(earlierReading(entry, v, 'A', 'a'), { year: 0, dbhCm: 21, crownRadiusM: 2 });
  assert.equal(earlierReading(entry, v, 'B', 'a'), null);
  assert.equal(earlierReading(entry, v, 'A', 'b'), null);
  assert.equal(earlierReading(entry, { ...v, sessionId: 'other' }, 'A', 'a'), null);
  assert.equal(earlierReading({ thenSnapshot: { areaId: 'A', treeId: 'a', identity: { sessionId: 'same' },
    then: { year: 0, tree: { dbhCm: 21 } } } }, v, 'A', 'a'), null);
});

test('a renewed session needs the exact saved slot, bytes, year and experiment for readings and follow-up', () => {
  const saved = freshState();
  const entry = lessonEntry(saved, first);
  const v = view();
  v.experiment = { experimentId: 'recipe', manifestContentHash: 'manifest' };
  captureReadings(entry, v);
  v.source.ecologicalYear = 4;
  lessonEntry(saved, second).baselines['follow-up'] = captureBaseline({ view: v });
  const slot = { slot: 'first', checksum: 'version1', ecologicalYear: 4 };
  assert.ok(linkSavedReadings(saved, v, slot));
  v.areas[0].cropTreeIds.push('b');
  assert.ok(linkSavedReadings(saved, v, { ...slot, slot: 'later', checksum: 'version2' }));
  const loaded = { ...v, sessionId: 'new' };
  for (const [stand, name, result] of [
    [loaded, 'other', slot], [loaded, 'first', {}], [loaded, 'first', { checksum: 'version2' }],
    [{ ...loaded, source: { ecologicalYear: 0 } }, 'first', slot],
    [{ ...loaded, experiment: { ...v.experiment, manifestContentHash: 'different' } }, 'first', slot],
    [{ ...loaded, experiment: { ...v.experiment, experimentId: 'different' } }, 'first', slot],
  ]) {
    assert.equal(linkLoadedReadings(saved, stand, name, result), false);
    assert.equal(earlierReading(entry, loaded, 'A', 'a'), null);
  }
  const restart = migrate(saved);
  assert.ok(linkLoadedReadings(restart, loaded, 'later', { checksum: 'version2' }));
  const reloaded = migrate(restart);
  assert.deepEqual(earlierReading(reloaded.lessons[first], loaded, 'A', 'a'), { year: 0, dbhCm: 21, crownRadiusM: 2 });
  assert.equal(followUpCropAllowed(loaded, reloaded.lessons[second].baselines['follow-up'], 'A', 'c'), false);
  assert.ok(linkSavedReadings(reloaded, loaded, { ...slot, checksum: 'replacement' }));
  const next = { ...loaded, sessionId: 'another' };
  assert.equal(linkLoadedReadings(reloaded, next, 'first', slot), false, 'rolling a replaced slot back is unverified');
  assert.equal(earlierReading(reloaded.lessons[first], next, 'A', 'a'), null);
  assert.ok(linkLoadedReadings(reloaded, next, 'first', { checksum: 'replacement' }));
  assert.equal(earlierReading(reloaded.lessons[first], next, 'A', 'a').crownRadiusM, 2);
  assert.equal(earlierReading(reloaded.lessons[first], { ...next, sessionId: 'same-seed-replay' }, 'A', 'a'), null);
});

test('a Year 0 rollback cannot inherit a later mark from the same original session', () => {
  const saved = freshState();
  const entry = lessonEntry(saved, first);
  const v = view();
  v.experiment = { experimentId: 'recipe', manifestContentHash: 'manifest' };
  captureReadings(entry, v);
  const receipt = { slot: 'early', checksum: 'earlier', ecologicalYear: 0 };
  assert.ok(linkSavedReadings(saved, v, receipt));
  const rollback = { ...structuredClone(v), sessionId: 'restored' };
  v.areas[0].cropTreeIds.push('b');
  captureReadings(entry, v);
  assert.ok(linkLoadedReadings(saved, rollback, 'early', receipt));
  rollback.source.ecologicalYear = 4;
  assert.equal(earlierReading(entry, rollback, 'A', 'a').dbhCm, 21);
  assert.equal(earlierReading(entry, rollback, 'A', 'b'), null);
});

test('at most one additional suggested Crop Tree during follow-up, including across reload', () => {
  const v = view();
  const baseline = captureBaseline({ view: v });
  assert.equal(followUpCropAllowed(v, baseline, 'A', 'b'), true);
  assert.equal(followUpCropAllowed(v, baseline, 'A', 'd'), false);
  const preview = ids => ({ targets: [{ rackId: 'B', cropTreeIds: ids }] });
  assert.equal(extensionGapHint(v, baseline, preview(['other'])), '');
  assert.equal(extensionGapHint(v, baseline, preview([])), '');
  assert.match(extensionGapHint(v, baseline, preview(['other', 'more'])), /review Rack 2 by hand/);
  v.areas[0].cropTreeIds = ['b'];
  assert.match(extensionGapHint(v, baseline, preview(['other'])), /review Rack 2 by hand/);
  assert.equal(followUpCropAllowed(v, JSON.parse(JSON.stringify(baseline)), 'A', 'c'), false);
  assert.equal(followUpCropAllowed(v, baseline, 'A', 'a'), true);
  v.areas[0].cropTreeIds = ['a'];
  assert.equal(followUpCropAllowed(v, baseline, 'A', 'c'), true);
});

test('an empty plan is distinct from an executed cycle and includes work on both racks', () => {
  const v = view();
  const before = captureBaseline({ view: v });
  assert.equal(workPlanEmpty({ view: v }), true);
  assert.equal(CHECKS.cycleExecuted({ view: v }, {}, before), false);
  v.source.workRevision++;
  assert.equal(CHECKS.cycleExecuted({ view: v }, {}, before), true);
  for (const [owner, keys] of [['stage4', ['Prunes']], ['ecology', ['Planting', 'Clear']]]) {
    for (const key of keys) for (const prefix of ['pending', 'approved']) {
      const snapshot = { view: v, [owner]: { [prefix + key]: [{ areaId: 'B' }] } };
      assert.equal(workPlanEmpty(snapshot), false);
      assert.equal(CHECKS.cycleExecuted(snapshot, {}, before), false);
    }
  }
  assert.equal(workPlanEmpty({ view: { ...v, approved: { orders: [] } } }), false);
  assert.equal(workPlanEmpty({ view: { ...v, pending: [{}] } }), false);
  assert.equal(workPlanEmpty({ view: v, stage4: { jayWindstorms: { pendingSalvage: [{}] } } }), false);
});

test('Stage 3 counts beech once, regardless of shelter, and waits for execution', () => {
  const plant = { kind: 'Plant', speciesId: 'beech' };
  const ecology = { pendingPlanting: [{ ...plant, speciesId: 'sessile-oak' }, { ...plant, kind: 'Shelter' }] };
  const snapshot = { view: view(), ecology };
  assert.equal(CHECKS.beechQueued(snapshot, { min: 1 }), false);
  ecology.pendingPlanting.push(plant);
  assert.equal(CHECKS.beechQueued(snapshot, { min: 1 }), true);
  assert.equal(CHECKS.beechQueued(snapshot, { min: 2 }), false);
  ecology.planted = [{ speciesId: 'beech', juvenileId: 'one', isActive: true }];
  assert.equal(CHECKS.beechQueued(snapshot, { min: 2 }), true);
  assert.equal(CHECKS.beechExecuted(snapshot), false);
  ecology.planted.push({ speciesId: 'beech', juvenileId: 'two', isActive: true });
  assert.equal(CHECKS.beechExecuted(snapshot), false);
  ecology.pendingPlanting = [];
  assert.equal(CHECKS.beechExecuted(snapshot), true);
  for (const tree of ecology.planted) Object.assign(tree, { isActive: false, alive: false });
  assert.equal(CHECKS.beechExecuted(snapshot), true, 'death does not undo execution');
  ecology.planted[0].juvenileId = '';
  assert.equal(CHECKS.beechExecuted(snapshot), false, 'a planting still needs its engine ID');
});

test('Stage 3 never forwards a lesson or opens a look-only walk', () => {
  for (const stage of ['stage-three', 'plant-beech']) {
    const settings = walkSettings({ contract: 2, liveMarking: true }, 'rack', false, 1, 'gap', stage);
    assert.deepEqual(settings, { mode: 'mark', objective: null, walkKind: 'rack' });
    const registration = { ...settings, state: 'opening', rackIndex: 1 };
    const send = changes => walkMessage('bridge', 1, 'rack', settings, { ...registration, ...changes }, stage);
    assert.deepEqual(send({}), { type: 'ccf-walk-rack-3d', bridgeUrl: 'bridge', rackIndex: 1, observeOnly: false, walkKind: 'rack' });
    for (const changes of [{ mode: 'observe' }, { objective: { id: 's1-gap' } }, { rackIndex: 0 }]) assert.equal(send(changes), null);
  }
});

for (const id of ['gap', 'inspect-gap', 'choose-planting', 'review-plant-plan', 'advance-regen', 'inspect-young-trees']) {
  test('resume the previous four-stage course at ' + id, () => {
    const saved = freshState();
    saved.activeLessonId = third;
    const entry = lessonEntry(saved, third);
    entry.course = 4;
    entry.activeStepId = id;
    const old = lessonById(third).steps.map(s => s.id).filter(s => !['pin-beech', 'plant-beech'].includes(s));
    entry.completedStepIds = old.slice(0, old.indexOf(id));
    const updated = migrate(saved);
    assert.deepEqual(migrate(updated), updated);
    assert.equal(updated.lessons[third].activeStepId, id);
    for (const added of ['pin-beech', 'plant-beech']) {
      assert.equal(updated.lessons[third].completedStepIds.includes(added), old.indexOf(id) >= 3);
    }
  });
}

for (const [stage, rackIndex, mode] of [['pocket', 0, 'mark'], ['replicate', 0, 'mark'],
  ['follow-up', 0, 'mark'], ['closing', 0, 'observe']]) {
  test(stage + ' accepts only the registered return and never forwards an objective to the launcher', () => {
    const settings = walkSettings({ contract: 2, liveMarking: true }, 'rack', false, rackIndex, 'walk-mark', stage);
    assert.equal(settings.mode, mode);
    const record = { walkId: 'unique', sessionId: 'same', year: 0, rackIndex, stage, mode };
    const response = { ...settings, state: 'returned', rackIndex, walkId: 'unique', changes: [] };
    const message = walkMessage('bridge', rackIndex, 'rack', settings, { ...response, state: 'opening' }, stage);
    assert.equal(message.tutorialStage, ['pocket', 'replicate'].includes(stage) ? stage : undefined);
    assert.equal(message.observeOnly, mode === 'observe');
    assert.equal(message.objective, undefined);
    assert.equal(matchesVisit(record, response, view(), stage), true);
    for (const changes of [{ state: 'cancelled' }, { state: 'expired' }, { state: 'opening' }, { walkId: 'other' },
      { walkKind: 'stand' }, { rackIndex: 1 - rackIndex }, { objective: null }, { mode: mode === 'mark' ? 'observe' : 'mark' }]) {
      assert.equal(matchesVisit(record, { ...response, ...changes }, view(), stage), false);
    }
    for (const changes of [{ sessionId: 'other' }, { year: 4 }, { stage: null }]) {
      assert.equal(matchesVisit({ ...record, ...changes }, response, view(), stage), false);
    }
    assert.equal(matchesVisit(null, response, view(), stage), false);
    assert.equal(matchesVisit(record, response, view(), null), false);
  });
}

test('only the guided follow-up redirects a Rack 2 launch to Rack 1', () => {
  for (const stage of ['follow-up', 'pocket', 'replicate', null]) {
    const target = walkTarget(1, index => index === 0 ? stage : null);
    assert.deepEqual(target, stage === 'follow-up' ? { index: 0, stage } : { index: 1, stage: null });
  }
  assert.equal(walkSettings({ contract: 2, liveMarking: true }, 'rack', true, 0, 'follow-up', 'follow-up').objective, null);
});
