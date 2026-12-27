import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureBaseline, evaluateCheck, newRackMarks, progressFigures, updateRack1ReleaseLinks } from '../../src/Ui/multi/tutorial/checks.js';
import { LESSON, POCKET_OBJECTIVE, WALK_OBJECTIVE } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { freshState, lessonEntry, load, STORAGE_KEY } from '../../src/Ui/multi/tutorial/persistence.js';
import { migrateLessonEntry, walkCard } from '../../src/Ui/multi/tutorial/runner.js';
import { returnToast, walkMessage, walkSettings } from '../../src/Ui/multi/walk.js';

const practice = LESSON.steps.find(s => s.id === 'walk-mark');
// Sub-Job 2B (2026-12-25): the 3D walk's own guide needs a Crop Tree target above 0 to coach the second half, so it gets 1, not 4.
const targets = { CropTree: 1, PendingFell: 1 };
const live = { contract: 2, liveMarking: true };
const fell = (treeId, areaId = 'a') => ({ areaId, treeId });
function frame() {
  return { view: { sessionId: 'session', source: { areaIds: 'a,b', workRevision: 0 }, woodlandSummary: {},
    areas: [{ areaId: 'a', cropTreeIds: ['old'], habitatTreeIds: ['kept'] },
      { areaId: 'b', cropTreeIds: [], habitatTreeIds: [] }],
    pending: [fell('earlier')], approved: null, events: [] } };
}

test('replication asks for no number of Crop Trees: the player ends the half, and the 3D objective carries the smallest target', t => {
  const prior = globalThis.window;
  t.after(() => { if (prior === undefined) delete globalThis.window; else globalThis.window = prior; });
  globalThis.window = { chrome: { webview: { postMessage() {} } } };
  const card = walkCard(practice);
  assert.equal(card.kind, 'action');
  assert.deepEqual(card.check.all.map(part => part.id), ['woodlandIsStarter']);
  assert.equal(card.confirmWhenReady, true);
  assert.match(card.prompt, /finished the first half/);
  assert.match(card.how, /second half in 3D.*Extend Treatment.*Rack 2/);
  assert.doesNotMatch(card.how, /Walk This Rack|WASD|Field Lens|left-click/);
  assert.deepEqual(WALK_OBJECTIVE.targets, targets);
  assert.equal(WALK_OBJECTIVE.completeAt, undefined);
  assert.doesNotMatch(WALK_OBJECTIVE.title, /four|at least/i);
  assert.ok(WALK_OBJECTIVE.title.length <= 120, 'the bridge refuses a longer title');
});

test('pocket and replication use live racks, with no tutorial objective leaked into other racks or free play', () => {
  assert.deepEqual(POCKET_OBJECTIVE.targets, { CropTree: 3, HabitatTree: 1, PendingFell: 1 });
  assert.deepEqual(POCKET_OBJECTIVE.completeAt, POCKET_OBJECTIVE.targets);
  for (const [stage, objective] of [['pocket', POCKET_OBJECTIVE], ['replicate', WALK_OBJECTIVE]]) {
    const settings = walkSettings(live, 'rack', null, 0, practice.id, stage);
    assert.deepEqual(settings, { walkKind: 'rack', mode: 'mark', objective });
    const reply = { ...settings, state: 'opening', rackIndex: 0 };
    const message = walkMessage('', 0, 'rack', settings, reply, stage);
    assert.equal(message.observeOnly, false);
    assert.equal(walkMessage('', 0, 'rack', { mode: 'mark' }, reply, stage), null);
    assert.equal(walkMessage('', 1, 'rack', settings, { ...reply, rackIndex: 1 }, stage), null);
    assert.equal(message.tutorialStage, stage);
    for (const bad of [{ objective: null }, { objective: { id: 's1-gap' } }, { mode: 'observe' }, { state: 'returned' }, { walkKind: 'intro' }, { rackIndex: 1 }]) {
      assert.equal(walkMessage('', 0, 'rack', settings, { ...reply, ...bad }, stage), null);
    }
    assert.equal(walkSettings(live, 'rack', null, 1, practice.id, stage).objective, null);
  }
  assert.equal(walkSettings(live, 'rack', null, 0, practice.id).objective, null);
  assert.equal(walkSettings(live, 'intro', null, 0, practice.id).mode, 'observe');
});

test('legacy, unknown, disabled, approved and downgraded walks fail closed', () => {
  const granted = { walkKind: 'rack', mode: 'mark' };
  for (const [status, plan] of [[null], [{}], [{ contract: 1, liveMarking: true }], [{ ...live, liveMarking: false }], [live, {}]]) {
    const settings = walkSettings(status, 'rack', plan, 0, practice.id);
    assert.ok(walkMessage('', 0, 'rack', settings, granted).observeOnly);
    assert.equal(walkMessage('', 0, 'rack', settings, { ...granted, state: 'opening', rackIndex: 0 }, 'pocket'), null);
    if (status?.contract === 2) assert.equal(settings.mode, 'observe');
    else assert.deepEqual(settings, {});
  }
  assert.ok(walkMessage('', 0, 'rack', granted, { ...granted, mode: 'observe' }).observeOnly);
  assert.ok(walkMessage('', 0, 'rack', granted, {}).observeOnly);
});

// Playtest R3 (2026-12-23): the manual-dismiss receipt became a toast that fades by itself (walk.js returnToast). It still
// counts net staged marks separately from removals and never promises execution; the tree-by-tree list stays in the Work Plan.
test('return toast reports net staged marks separately from removals and never promises execution', () => {
  const walk = { walkKind: 'rack', rackIndex: 0, mode: 'mark', state: 'returned',
    changes: ['CropTree', 'HabitatTree', 'PendingFell', 'PendingFell', null].map(after => ({ after })) };
  const text = returnToast(walk);
  assert.match(text, /^4 draft marks arrived from your 3D walk of Rack 1\. 1 mark was removed\./);
  assert.match(text, /Nothing was approved or felled/);
  assert.doesNotMatch(text, /awaiting|executed/);
  assert.equal(returnToast({ ...walk, changes: [] }), 'Back from your 3D walk of Rack 1. No draft marks came back.');
  assert.doesNotMatch(returnToast({ ...walk, mode: 'observe', changes: [] }), /arrived/);
});

test('Overhead fallback keeps the same check, with no walk requirement or 3D-only review instructions', () => {
  const { view } = frame();
  const fallback = walkCard(practice, view);
  assert.match(fallback.prompt, /Woodland Map/);
  assert.equal(fallback.check, practice.check);
  assert.match(fallback.how, /Show Crop Candidates/);
  assert.equal(fallback.kind, 'action');
  assert.doesNotMatch(fallback.how, /3D|WASD/);
});

test('engine-ranked pairs supplement batches through approval and execution, with duplicate and other-rack guards', () => {
  const { view } = frame();
  const base = { sessionId: view.sessionId, workRevision: 0 };
  view.areas[0].cropTreeIds.push('second', 'third');
  view.pending.push(fell('shared'), fell('outside', 'b'));
  const ranks = { old: [{ treeId: 'shared' }], second: [{ treeId: 'shared' }], third: [{ treeId: 'outside' }] };
  updateRack1ReleaseLinks(view, base, { kind: 'competitors', areaId: 'a', ref: 'old', confirmed: ['earlier'] }, ranks);
  assert.equal(updateRack1ReleaseLinks(view, base, null, ranks), false);
  assert.equal(base.rack1ReleaseLinks.length, 3);
  assert.equal(progressFigures('rack1Draft', { view }, base, { min: 4 }).marked, 2);
  view.approved = { orders: view.pending };
  view.pending = [];
  updateRack1ReleaseLinks(view, base);
  view.approved = null;
  view.source.workRevision++;
  view.events.push({ workRevision: 1, areas: [{ areaId: 'a', fells: [fell('shared')] }] });
  updateRack1ReleaseLinks(view, base);
  assert.equal(evaluateCheck({ id: 'rack1CropsReleased', params: { min: 2 } }, { view }, base), true);
});

const oldIds = ['camera', 'observe', 'trees', 'crop', 'competitors', 'mark', 'habitat', 'rack1-framework',
  'rack2-thinning', 'prune', 'thinning-execute', 'advance1', 'growthResponse'];
test('legacy progress resumes at an existing beat and preserves later steps', t => {
  const previous = globalThis.window;
  t.after(() => { if (previous === undefined) delete globalThis.window; else globalThis.window = previous; });
  for (const [index, id] of oldIds.entries()) {
    const progress = freshState();
    progress.activeLessonId = LESSON.lessonId;
    const entry = lessonEntry(progress, LESSON.lessonId);
    entry.activeStepId = id;
    entry.completedStepIds = oldIds.slice(0, index);
    globalThis.window = { localStorage: { getItem: key => key === STORAGE_KEY ? JSON.stringify(progress) : null } };
    const loaded = lessonEntry(load(), LESSON.lessonId);
    migrateLessonEntry(LESSON, loaded);
    assert.equal(loaded.activeStepId, index < 3 ? 'look-around' : id === 'competitors' ? 'mark' : id === 'prune' ? 'thinning-execute' : id === 'growthResponse' ? null : id);
    assert.equal(loaded.completedStepIds.includes(practice.id), index >= 8);
  }
});

test('the draft counter excludes earlier marks, Rack 2, undo and a replaced session', () => {
  const snapshot = frame();
  const base = captureBaseline(snapshot, practice.id);
  const check = () => evaluateCheck({ id: 'rackMarksSinceBaseline', params: { rack: 1, crop: 1, habitat: 1, rivals: 2 } }, snapshot, base);
  const { view } = snapshot;
  const [rack, other] = view.areas;
  other.habitatTreeIds.push('elsewhere');
  rack.cropTreeIds.push('new');
  view.pending.push(fell('one'), fell('two'), fell('foreign', 'b'));
  assert.equal(check(), false);
  rack.habitatTreeIds.push('habitat');
  assert.equal(check(), true, 'the 3D objective and Management use the same net pending count');
  assert.deepEqual(newRackMarks(view, base, 1).map(m => m.treeId), ['new', 'habitat', 'one', 'two']);
  view.pending.splice(1, 1);
  assert.equal(check(), false);
  view.pending.push(fell('one'));
  view.sessionId = 'new session';
  assert.equal(check(), false);
});

test('each FIRST_THINNING_DONE marker skips the walk', () => {
  for (const id of ['execute1', 'advance1', 'historyOpen', 'growthResponse']) {
    const entry = lessonEntry(freshState(), LESSON.lessonId);
    entry.completedStepIds.push(id);
    migrateLessonEntry(LESSON, entry);
    assert.ok(entry.completedStepIds.includes(practice.id));
  }
});

test('each half counts its own living Crop Trees and their chosen rivals, and sets no target', () => {
  const snapshot = frame();
  const { view } = snapshot;
  const [rack, other] = view.areas;
  rack.cropTreeIds = [];
  rack.habitatTreeIds = [];
  rack.trees = [];
  const base = captureBaseline(snapshot, practice.id);
  const half = id => progressFigures('rackHalf', snapshot, base, LESSON.steps.find(s => s.id === id).progress.params);
  const first = () => half('rack1-framework');
  const second = () => half('walk-mark');
  assert.deepEqual(first(), { crops: 0, withRival: 0, noRival: [], habitat: false }, 'none marked is a plain count, not a failure');
  other.habitatTreeIds.push('MA-A-0122');
  assert.equal(first().habitat, false, 'the Habitat Tree is the one in Rack 1');
  rack.habitatTreeIds.push('MA-A-0122');
  // Five in the first half and two in the second: neither number means anything to the lesson.
  for (let i = 0; i < 7; i++) {
    const treeId = 'c' + i;
    rack.cropTreeIds.push(treeId);
    rack.trees.push({ treeId, isLiving: true, zm: i < 5 ? 20 : 19 });
    view.pending.push(fell('r' + i));
    updateRack1ReleaseLinks(view, base, null, { [treeId]: [fell('r' + i)] });
  }
  assert.deepEqual(first(), { crops: 5, withRival: 5, noRival: [], habitat: true });
  assert.deepEqual(second(), { crops: 2, withRival: 2, noRival: [], habitat: true });
  // A Crop Tree on the wrong side of the middle, a dead one and one that lost its mark are not counted.
  rack.trees[6].zm = 30;
  assert.equal(second().crops, 1);
  assert.equal(first().crops, 6);
  rack.trees[6].zm = 19;
  rack.trees[6].isLiving = false;
  assert.equal(second().crops, 1);
  rack.trees[6].isLiving = true;
  rack.cropTreeIds.shift();
  assert.equal(first().crops, 4);
  rack.cropTreeIds.unshift('c0');
  // Taking a rival back out of the plan names the Crop Tree that has none, for the "Show it" button.
  const taken = view.pending.findIndex(order => order.treeId === 'r6');
  view.pending[taken] = fell('unrelated');
  assert.deepEqual(second(), { crops: 2, withRival: 1, noRival: ['c6'], habitat: true });
  view.pending[taken] = fell('r6', 'b');
  assert.equal(second().withRival, 1, 'the same tree id in the other rack does not count');
  view.sessionId = 'another';
  assert.equal(second(), null, 'another woodland session has no figures');
});

test('an active walk resumes with the same second-half evidence', () => {
  const entry = lessonEntry(freshState(), LESSON.lessonId);
  entry.completedStepIds = ['stand-metrics', 'crop', 'mark', 'habitat'];
  entry.activeStepId = 'walk-mark';
  entry.baselines['walk-mark'] = { sessionId: 'original', secondHalfOpen: true };
  migrateLessonEntry(LESSON, entry);
  assert.equal(entry.activeStepId, 'walk-mark');
  assert.equal(entry.baselines['walk-mark'].secondHalfOpen, true);
});
