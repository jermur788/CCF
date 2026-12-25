// Playtest R3 (2026-12-23) unit tests: quote rotation, the auto-Fell setting, the walk preferences payload, the return toast,
// "Check my marks" and the Stage 1 lesson copy and migration. Pure node, no server or browser.
// Run from Tools/MultiRackSitkaP1Lab:  NODE_OPTIONS=--no-warnings node --test tests/playtest-r3-20261223/unit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORESTRY_QUOTES } from '../../src/Ui/multi/forestry-quotes.js';
import { QUOTE_STORAGE_KEY, chooseQuote, readQuoteMemory, writeQuoteMemory } from '../../src/Ui/multi/intro/intro.js';
import { readAutoSwitchToFell, saveAutoSwitchToFell } from '../../src/Ui/multi/store.js';
import { WALK_RETURN_STORAGE_KEY, readWalkReturn, returnToast, walkMessage, walkPreferences, walkReturnRecord } from '../../src/Ui/multi/walk.js';
import { firstHalfRecap, marksToCheck } from '../../src/Ui/multi/tutorial/checks.js';
import { migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { LESSON } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';

function memoryStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), data };
}
const blockedStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };

const MOROZOV = 'It is the creative task of a silviculturist to figure out how to turn the laws of forest life into the principles of forest management.';

// ---- Deliverable 5: the quote bank -------------------------------------------------------------------------------------
test('the bank holds exactly the seeded Morozov quote', () => {
  assert.equal(FORESTRY_QUOTES.length, 1);
  assert.deepEqual({ ...FORESTRY_QUOTES[0] }, { text: MOROZOV, attribution: 'G. F. Morozov' });
});

test('first launch shows Morozov, even when it is not first in the bank', () => {
  const bank = [{ text: 'A', attribution: 'Someone' }, { text: MOROZOV, attribution: 'G. F. Morozov' }, { text: 'B', attribution: 'Other' }];
  assert.equal(chooseQuote(bank, readQuoteMemory(memoryStorage()), () => 0).text, MOROZOV);
  assert.equal(chooseQuote(bank, readQuoteMemory(blockedStorage), () => 0).text, MOROZOV, 'blocked storage counts as a first launch');
  assert.equal(chooseQuote(bank, readQuoteMemory(memoryStorage({ [QUOTE_STORAGE_KEY]: '{not json' })), () => 0).text, MOROZOV, 'corrupt storage');
  assert.equal(chooseQuote(bank, readQuoteMemory(memoryStorage({ [QUOTE_STORAGE_KEY]: '{"firstShown":"yes"}' })), () => 0).text, MOROZOV);
});

test('after the first launch: random, never the same quote twice in a row', () => {
  const bank = [{ text: 'A', attribution: 'x' }, { text: MOROZOV, attribution: 'G. F. Morozov' }, { text: 'B', attribution: 'y' }];
  const storage = memoryStorage();
  let memory = writeQuoteMemory(storage, chooseQuote(bank, readQuoteMemory(storage)));
  assert.deepEqual(JSON.parse(storage.data.get(QUOTE_STORAGE_KEY)), { firstShown: true, last: MOROZOV });
  let seed = 0.13;
  const random = () => { seed = (seed * 9301 + 0.49297) % 1; return seed; };
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const next = chooseQuote(bank, readQuoteMemory(storage), random);
    assert.notEqual(next.text, memory.last, 'back-to-back repeat at draw ' + i);
    seen.add(next.text);
    memory = writeQuoteMemory(storage, next);
  }
  assert.equal(seen.size, 3, 'every quote comes up');
  // Extreme random values stay in range.
  assert.ok(chooseQuote(bank, { firstShown: true, last: 'A' }, () => 0.9999999));
  assert.ok(chooseQuote(bank, { firstShown: true, last: 'A' }, () => 1));
  assert.ok(chooseQuote(bank, { firstShown: true, last: 'A' }, () => NaN));
});

test('a single-quote bank repeats its only quote; a removed quote or bad entries rule nothing out', () => {
  const one = [{ text: MOROZOV, attribution: 'G. F. Morozov' }];
  assert.equal(chooseQuote(one, { firstShown: true, last: MOROZOV }).text, MOROZOV);
  const bank = [{ text: 'A', attribution: 'x' }, { text: 'B', attribution: 'y' }];
  assert.ok(['A', 'B'].includes(chooseQuote(bank, { firstShown: true, last: 'gone from the bank' }, () => 0.5).text));
  assert.equal(chooseQuote(bank, { firstShown: false, last: null }).text, 'A', 'no Morozov entry: the first quote');
  assert.equal(chooseQuote([], { firstShown: true, last: null }), null);
  assert.equal(chooseQuote([null, { text: '  ' }, { text: 'C', attribution: 7 }], { firstShown: true, last: null }), null);
  assert.equal(writeQuoteMemory(blockedStorage, one[0]).last, MOROZOV, 'blocked storage still gives this page a memory');
});

// ---- Deliverable 4: the setting and the bridge payload -----------------------------------------------------------------
test('auto-switch to Fell: default ON, persisted, tolerant of blocked or odd storage', () => {
  const storage = memoryStorage();
  assert.equal(readAutoSwitchToFell(storage), true);
  assert.equal(saveAutoSwitchToFell(false, storage), false);
  assert.equal(readAutoSwitchToFell(storage), false);
  assert.equal(saveAutoSwitchToFell(true, storage), true);
  assert.equal(readAutoSwitchToFell(storage), true);
  assert.equal(readAutoSwitchToFell(memoryStorage({ 'ccf-auto-fell-after-crop': 'garbage' })), true);
  assert.equal(readAutoSwitchToFell(blockedStorage), true);
  assert.equal(saveAutoSwitchToFell(false, blockedStorage), false, 'a blocked save does not throw');
});

test('walk preferences go in the HTTP registration only, and never in the desktop message', () => {
  assert.deepEqual(walkPreferences({ contract: 2, walkPreferences: true }, true), { preferences: { autoSwitchToFellAfterCropMark: true } });
  assert.deepEqual(walkPreferences({ contract: 2, walkPreferences: true }, false), { preferences: { autoSwitchToFellAfterCropMark: false } });
  assert.deepEqual(walkPreferences({ contract: 2 }, false), {}, 'an older server that does not read preferences gets none');
  assert.deepEqual(walkPreferences(null, true), {});
  const walk = { mode: 'mark', walkKind: 'rack', state: 'opening', rackIndex: 0 };
  const message = walkMessage('http://127.0.0.1:1/api/unity-bridge/', 0, 'rack', { mode: 'mark' }, walk, 'pocket');
  assert.deepEqual(Object.keys(message), ['type', 'bridgeUrl', 'rackIndex', 'observeOnly', 'walkKind', 'tutorialStage']);
  assert.deepEqual(Object.keys(walkMessage('u', 1, 'rack', { mode: 'observe' }, walk, null)), ['type', 'bridgeUrl', 'rackIndex', 'observeOnly', 'walkKind']);
});

// ---- Deliverable 2: the toast and "Check my marks" ---------------------------------------------------------------------
test('the return toast says how many draft marks arrived', () => {
  const add = (treeId, after) => ({ treeId, before: null, after });
  const walk = (changes, extra = {}) => ({ mode: 'mark', walkKind: 'rack', state: 'returned', rackIndex: 0, changes, ...extra });
  assert.equal(returnToast(walk([add('a', 'CropTree'), add('b', 'PendingFell'), add('c', 'HabitatTree')])),
    '3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.');
  assert.equal(returnToast(walk([add('a', 'CropTree'), { treeId: 'b', before: 'PendingFell', after: null }])),
    '1 draft mark arrived from your 3D walk of Rack 1. 1 mark was removed. Nothing was approved or felled.');
  assert.equal(returnToast(walk([])), 'Back from your 3D walk of Rack 1. No draft marks came back.');
  assert.match(returnToast(walk([add('a', 'CropTree')], { mapOnly: true })), /^1 draft mark added in 2\.5D to Rack 1\./);
  assert.doesNotMatch(returnToast(walk([add('a', 'CropTree')])), /Receipt/);
  // Cancelled and expired walks are not toasts: they keep the persistent summary wording.
  assert.match(returnToast({ ...walk([add('a', 'CropTree')]), state: 'cancelled' }), /^3D walk cancelled/);
  assert.match(returnToast({ ...walk([]), state: 'expired' }), /^The 3D view stopped responding/);
});

test('the walk return record survives a reload and rejects junk', () => {
  const record = walkReturnRecord({ rackIndex: 0, state: 'returned', changes: [{ treeId: 'MA-A-0099', before: null, after: 'CropTree', extra: 1 }, null] }, 's1');
  assert.deepEqual(record, { sessionId: 's1', rackIndex: 0, outcome: 'returned', mapOnly: false, changes: [{ treeId: 'MA-A-0099', before: null, after: 'CropTree' }] });
  const storage = memoryStorage({ [WALK_RETURN_STORAGE_KEY]: JSON.stringify(record) });
  assert.deepEqual(readWalkReturn(storage), record);
  assert.equal(readWalkReturn(memoryStorage({ [WALK_RETURN_STORAGE_KEY]: '{' })), null);
  assert.equal(readWalkReturn(memoryStorage({ [WALK_RETURN_STORAGE_KEY]: '{"sessionId":1}' })), null);
  assert.equal(readWalkReturn(blockedStorage), null);
  assert.equal(walkReturnRecord(null, 's1'), null);
});

function rackView({ crop = [], habitat = [], rivals = [], sessionId = 's1' } = {}) {
  const tree = (treeId, zm) => ({ treeId, zm, xm: 1, isLiving: true });
  return {
    sessionId,
    source: { areaIds: ['A', 'B'] },
    areas: [
      { areaId: 'A', cropTreeIds: crop, habitatTreeIds: habitat, trees: [tree('MA-A-0099', 30), tree('MA-A-0093', 31), tree('MA-A-0122', 25), tree('MA-A-0010', 5), tree('MA-A-0011', 6)] },
      { areaId: 'B', cropTreeIds: [], habitatTreeIds: [], trees: [] },
    ],
    pending: rivals.map(treeId => ({ areaId: 'A', treeId })),
  };
}
const pocketReturn = { sessionId: 's1', rackIndex: 0, outcome: 'returned', changes: [
  { treeId: 'MA-A-0099', before: null, after: 'CropTree' },
  { treeId: 'MA-A-0093', before: null, after: 'PendingFell' },
  { treeId: 'MA-A-0122', before: null, after: 'HabitatTree' },
] };

test('Check my marks covers the returned 3D marks that are still there', () => {
  const view = rackView({ crop: ['MA-A-0099'], habitat: ['MA-A-0122'], rivals: ['MA-A-0093'] });
  const check = marksToCheck(view, pocketReturn);
  assert.equal(check.source, 'walk');
  assert.deepEqual(check.marks.map(m => m.treeId + ':' + m.mark), ['MA-A-0099:CropTree', 'MA-A-0093:PendingFell', 'MA-A-0122:HabitatTree']);
  assert.equal(check.undone, 0);
});

test('Check my marks edge cases: undone, none returned, no walk, another woodland', () => {
  const undone = marksToCheck(rackView({ crop: ['MA-A-0099'] }), pocketReturn);
  assert.deepEqual([undone.marks.length, undone.arrived, undone.undone], [1, 3, 2]);
  const none = marksToCheck(rackView(), { ...pocketReturn, changes: [] });
  assert.deepEqual([none.source, none.marks.length, none.arrived], ['walk', 0, 0]);
  const noWalk = marksToCheck(rackView({ crop: ['MA-A-0099'], rivals: ['MA-A-0093'] }), null);
  assert.deepEqual([noWalk.source, noWalk.marks.length], ['rack', 2]);
  const otherWoodland = marksToCheck(rackView({ crop: ['MA-A-0099'], sessionId: 's2' }), pocketReturn);
  assert.equal(otherWoodland.source, 'rack', 'a walk from another woodland session is ignored');
  assert.equal(marksToCheck(rackView({ crop: ['MA-A-0099'] }), { ...pocketReturn, rackIndex: 1 }).source, 'rack', 'a Rack 2 walk is ignored');
  assert.equal(marksToCheck(null, pocketReturn), null);
});

// ---- Deliverable 3: copy, the walk-step wrap-up and the Overhead beat ----------------------------------------------------
const stepOf = id => LESSON.steps.find(step => step.id === id);
const allText = step => [step.prompt, step.note, step.how, step.why, step.continueLabel,
  ...[step.overhead, step.afterWalk].filter(Boolean).flatMap(v => [v.prompt, v.note, v.how])].filter(Boolean).join('\n');

test('Check my marks really checks, and no copy points at the old receipt', () => {
  // S1 reshuffle (2026-12-25): the check has its own card, after the one about the stand figures.
  assert.equal(stepOf('stand-metrics').checkMarks, undefined);
  assert.equal(stepOf('check-marks').checkMarks, true);
  assert.equal(stepOf('check-marks').continueLabel, 'Check my marks');
  for (const step of LESSON.steps) assert.doesNotMatch(allText(step), /Return Receipt/, step.id);
  for (const step of LESSON.steps) assert.doesNotMatch(allText(step), /corridor/i, step.id);
});

test('walk-mark: a short wrap-up before 3D, the 3D-only steps moved after the walk, the no-3D route kept', () => {
  const walk = stepOf('walk-mark');
  assert.match(walk.note, /^Choose Walk This Rack in 3D\. You will see your map marks painted on the real trunks/);
  assert.doesNotMatch(walk.note + walk.how, /press Esc|amber rings/);
  assert.ok(walk.note.length < 260, 'concise');
  assert.equal(walk.firstHalfRecap, true);
  assert.match(walk.afterWalk.note, /second half of Rack 1 is open/);
  assert.match(walk.how, /Mark it on the Woodland Map instead/);
  assert.equal(walk.mapInsteadLabel, 'Mark it on the Woodland Map instead');
  assert.match(walk.overhead.note, /second half of Rack 1 is open/);
});

test('the crop and rival "why" copy names the forester signs and frames the choice as judgement', () => {
  const crop = stepOf('crop').why;
  for (const words of [/straight stem/, /dominant height/, /balanced crown/, /judgement/]) assert.match(crop, words);
  const mark = stepOf('mark').why;
  for (const words of [/main canopy/, /crowding distance/, /crown overlaps/, /shades/, /judgement, not one right answer/]) assert.match(mark, words);
});

test('the Overhead beat sits after the second walk and before Rack 2 (Habitat Tree, then Extend Treatment)', () => {
  const ids = LESSON.steps.map(step => step.id);
  assert.deepEqual(ids.slice(ids.indexOf('walk-mark'), ids.indexOf('rack2-thinning') + 1), ['walk-mark', 'overhead-scan', 'draft-review', 'rack2-habitat', 'rack2-thinning']);
  const scan = stepOf('overhead-scan');
  assert.equal(scan.kind, 'read');
  assert.match(scan.note, /Overhead \(T\)/);
  assert.match(scan.note, /press T/);
  assert.match(scan.note, /gaps/);
  assert.match(scan.note, /competitor/);
});

test('first-half recap counts only first-half marks', () => {
  const recap = firstHalfRecap(rackView({ crop: ['MA-A-0099', 'MA-A-0010'], habitat: ['MA-A-0122'], rivals: ['MA-A-0093', 'MA-A-0011'] }));
  assert.deepEqual(recap, { crop: 1, rivals: 1, habitat: true });
  assert.equal(firstHalfRecap(null), null);
});

test('older stored progress migrates without jumping back or sticking', () => {
  const entry = (activeStepId, completedStepIds) => ({ completedStepIds: [...completedStepIds], completed: false, activeStepId, baselines: {}, thenSnapshot: null });
  const before = (id) => LESSON.steps.slice(0, LESSON.steps.findIndex(step => step.id === id)).map(step => step.id).filter(s => s !== 'overhead-scan');
  // A player on draft-review in an older version: overhead-scan is marked passed; they stay on draft-review.
  const onReview = entry('draft-review', before('draft-review'));
  migrateLessonEntry(LESSON, onReview);
  assert.equal(onReview.activeStepId, 'draft-review');
  assert.ok(onReview.completedStepIds.includes('overhead-scan'));
  // On Extend Treatment already.
  const onExtend = entry('rack2-thinning', before('rack2-thinning'));
  migrateLessonEntry(LESSON, onExtend);
  assert.equal(onExtend.activeStepId, 'rack2-thinning');
  // Past the first thinning: completed steps from FIRST_THINNING_DONE pass it too.
  const later = entry('growthResponse', before('growthResponse'));
  migrateLessonEntry(LESSON, later);
  assert.equal(later.activeStepId, 'growthResponse');
  // A finished Stage 1 stays finished.
  const done = { completedStepIds: LESSON.steps.map(s => s.id).filter(s => s !== 'overhead-scan'), completed: true, activeStepId: null, baselines: {}, thenSnapshot: null };
  migrateLessonEntry(LESSON, done);
  assert.equal(done.completed, true);
  // Still on the walk step: the new step waits ahead, nothing is skipped.
  const onWalk = entry('walk-mark', before('walk-mark'));
  migrateLessonEntry(LESSON, onWalk);
  assert.equal(onWalk.activeStepId, 'walk-mark');
  assert.ok(!onWalk.completedStepIds.includes('overhead-scan'));
});
