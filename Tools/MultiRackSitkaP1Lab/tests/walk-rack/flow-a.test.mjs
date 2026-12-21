import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCheck, progressFigures, updateRack1ReleaseLinks } from '../../src/Ui/multi/tutorial/checks.js';
import { LESSON, WALK_OBJECTIVE } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { freshState, lessonEntry, load, STORAGE_KEY } from '../../src/Ui/multi/tutorial/persistence.js';
import { migrateLessonEntry, walkCard } from '../../src/Ui/multi/tutorial/runner.js';
import { returnReceipt, walkMessage, walkSettings } from '../../src/Ui/multi/walk.js';

const practice = LESSON.steps.find(s => s.id === 'walk-mark');
const targets = { CropTree: 1, HabitatTree: 0, PendingFell: 2 };
const live = { contract: 2, liveMarking: true };
const fell = (treeId, areaId = 'a') => ({ areaId, treeId });
function frame() {
  return { view: { sessionId: 'session', source: { areaIds: 'a,b', workRevision: 0 }, woodlandSummary: {},
    areas: [{ areaId: 'a', cropTreeIds: ['old'], habitatTreeIds: ['kept'] },
      { areaId: 'b', cropTreeIds: [], habitatTreeIds: [] }],
    pending: [fell('earlier')], approved: null, events: [] } };
}

test('live walk offers optional Rack 1 practice without another Habitat mark', t => {
  const prior = globalThis.window;
  t.after(() => { if (prior === undefined) delete globalThis.window; else globalThis.window = prior; });
  globalThis.window = { chrome: { webview: { postMessage() {} } } };
  const card = walkCard(practice, frame().view);
  assert.equal(card.kind, 'read');
  assert.equal(card.check, undefined);
  assert.match(card.prompt, /Walk Rack 1 in 3D/);
  assert.deepEqual(WALK_OBJECTIVE.targets, targets);
  assert.deepEqual(WALK_OBJECTIVE.completeAt, targets);
});

test('intro is always observe, and only the active Rack 1 exercise supplies an objective', () => {
  const intro = walkSettings(live, 'intro', null, 0, practice.id);
  assert.deepEqual(intro, { walkKind: 'intro', mode: 'observe', objective: null });
  assert.ok(walkMessage('', 0, 'intro', intro, intro).observeOnly);
  const rack = walkSettings(live, 'rack', null, 0, practice.id);
  assert.deepEqual(rack, { walkKind: 'rack', mode: 'mark', objective: WALK_OBJECTIVE });
  assert.equal(walkMessage('', 0, 'rack', rack, rack).observeOnly, false);
  assert.equal(walkSettings(live, 'rack', null, 1, practice.id).objective, null);
  assert.equal(walkSettings(live, 'rack', null, 0, 'camera').objective, null);
});

test('legacy, unknown, disabled, approved and downgraded walks fail closed', () => {
  const granted = { walkKind: 'rack', mode: 'mark' };
  for (const [status, plan] of [[null], [{}], [{ contract: 1, liveMarking: true }], [{ ...live, liveMarking: false }], [live, {}]]) {
    const settings = walkSettings(status, 'rack', plan, 0, practice.id);
    assert.ok(walkMessage('', 0, 'rack', settings, granted).observeOnly);
    if (status?.contract === 2) assert.equal(settings.mode, 'observe');
    else assert.deepEqual(settings, {});
  }
  assert.ok(walkMessage('', 0, 'rack', granted, { ...granted, mode: 'observe' }).observeOnly);
  assert.ok(walkMessage('', 0, 'rack', granted, {}).observeOnly);
});

test('receipt reports net staged marks separately from removals and never promises execution', () => {
  const walk = { walkKind: 'rack', rackIndex: 0, mode: 'mark', state: 'returned',
    changes: ['CropTree', 'HabitatTree', 'PendingFell', 'PendingFell', null].map(after => ({ after })) };
  const text = returnReceipt(walk);
  assert.match(text, /Rack 1 — 4 marks staged/);
  assert.match(text, /Crop Trees: 1 · Habitat Trees: 1 · Pending Fell proposals: 2 · Removed: 1/);
  assert.match(text, /draft Work Plan is awaiting your approval.*Nothing was automatically approved or felled/);
  assert.doesNotMatch(returnReceipt({ ...walk, changes: [] }), /awaiting/);
  assert.doesNotMatch(returnReceipt({ ...walk, mode: 'observe', changes: [] }), /staged/);
});

test('Overhead fallback keeps the same check, with no walk requirement or 3D-only review instructions', () => {
  const { view } = frame();
  const fallback = walkCard(practice, view);
  assert.match(fallback.note, /Overhead/);
  assert.equal(fallback.check, practice.check);
  assert.equal(fallback.showMe.pane, 'tree');
  assert.equal(fallback.kind, 'read');
  assert.equal(fallback.check, undefined);
  assert.match(fallback.note, /existing Habitat mark is enough/);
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
    assert.equal(loaded.activeStepId, index < 3 ? 'crop' : id === 'competitors' ? 'mark' : id);
    assert.equal(loaded.completedStepIds.includes(practice.id), index >= 8);
  }
});

test('each FIRST_THINNING_DONE marker skips the walk', () => {
  for (const id of ['execute1', 'advance1', 'historyOpen', 'growthResponse']) {
    const entry = lessonEntry(freshState(), LESSON.lessonId);
    entry.completedStepIds.push(id);
    migrateLessonEntry(LESSON, entry);
    assert.ok(entry.completedStepIds.includes(practice.id));
  }
});
