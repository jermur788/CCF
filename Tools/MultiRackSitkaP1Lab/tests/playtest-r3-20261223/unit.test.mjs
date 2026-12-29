// Playtest R3 (2026-12-23) unit tests: quote rotation, the auto-Fell setting, the walk preferences payload, the return toast,
// the Stage 1 lesson copy and migration. Pure node, no server or browser.
// Run from Tools/MultiRackSitkaP1Lab:  NODE_OPTIONS=--no-warnings node --test tests/playtest-r3-20261223/unit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORESTRY_QUOTES } from '../../src/Ui/multi/forestry-quotes.js';
import { QUOTE_STORAGE_KEY, chooseQuote, readQuoteMemory, writeQuoteMemory } from '../../src/Ui/multi/intro/intro.js';
import { readAutoSwitchToFell, saveAutoSwitchToFell } from '../../src/Ui/multi/store.js';
import { returnToast, walkMessage, walkPreferences } from '../../src/Ui/multi/walk.js';
import { firstHalfRecap } from '../../src/Ui/multi/tutorial/checks.js';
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
  const walk = { mode: 'mark', walkKind: 'rack', state: 'opening', rackIndex: 0, objective: { id: 's1-pocket' } };
  const message = walkMessage('http://127.0.0.1:1/api/unity-bridge/', 0, 'rack', { mode: 'mark', objective: walk.objective }, walk, 'pocket');
  assert.deepEqual(Object.keys(message), ['type', 'bridgeUrl', 'rackIndex', 'observeOnly', 'walkKind', 'tutorialStage']);
  assert.deepEqual(Object.keys(walkMessage('u', 1, 'rack', { mode: 'observe' }, walk, null)), ['type', 'bridgeUrl', 'rackIndex', 'observeOnly', 'walkKind']);
});

// ---- Deliverable 2: the walk return toast ---------------------------------------------------------------------
test('the return toast says how many draft marks arrived', () => {
  const add = (treeId, after) => ({ treeId, before: null, after });
  const walk = (changes, extra = {}) => ({ mode: 'mark', walkKind: 'rack', state: 'returned', rackIndex: 0, changes, ...extra });
  assert.equal(returnToast(walk([add('a', 'CropTree'), add('b', 'PendingFell'), add('c', 'HabitatTree')])),
    '3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled.');
  assert.equal(returnToast(walk([add('a', 'CropTree'), { treeId: 'b', before: 'PendingFell', after: null }])),
    '1 draft mark arrived from your 3D walk of Rack 1. 1 mark was removed. Nothing was approved or felled.');
  assert.equal(returnToast(walk([])), 'Back from your 3D walk of Rack 1. No draft marks came back.');
  assert.match(returnToast(walk([add('a', 'CropTree')], { mapOnly: true })), /^1 draft mark added on the Stand Map to Rack 1\./);
  assert.doesNotMatch(returnToast(walk([add('a', 'CropTree')])), /Receipt/);
  // Cancelled and expired walks are not toasts: they keep the persistent summary wording.
  assert.match(returnToast({ ...walk([add('a', 'CropTree')]), state: 'cancelled' }), /^3D walk cancelled/);
  assert.match(returnToast({ ...walk([]), state: 'expired' }), /^The 3D view stopped responding/);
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
test('the overview of current marks replaces the separate check and review prompts', () => {
  const ids = LESSON.steps.map(step => step.id);
  assert.deepEqual(ids.slice(ids.indexOf('marks-above'), ids.indexOf('rack2-thinning') + 1),
    ['marks-above', 'competitor-icons', 'rack1-framework', 'walk-mark', 'rack-overview', 'rack2-habitat', 'rack2-thinning']);
  assert.doesNotMatch(JSON.stringify(LESSON), /check-marks|\bpins\b|draft-review|receipt/i);
  const walk = LESSON.steps.find(step => step.id === 'walk-mark');
  assert.match(walk.how, /3D.*second half of Rack 1/);
  assert.doesNotMatch(walk.how, /Field Tablet|Field Lens|WASD/);
  assert.match(walk.overhead.how, /Show Crop Candidates/);
  assert.match(walk.afterWalk.prompt, /second half/);
  assert.match(LESSON.steps.find(step => step.id === 'mark').why, /You decide/);
});

test('first-half recap counts only first-half marks', () => {
  const recap = firstHalfRecap(rackView({ crop: ['MA-A-0099', 'MA-A-0010'], habitat: ['MA-A-0122'], rivals: ['MA-A-0093', 'MA-A-0011'] }));
  assert.deepEqual(recap, { crop: 1, rivals: 1, habitat: true });
  assert.equal(firstHalfRecap(null), null);
});

test('older stored progress migrates without jumping back or sticking', () => {
  const entry = (activeStepId, completedStepIds) => ({ completedStepIds: [...completedStepIds], completed: false, activeStepId, baselines: {}, thenSnapshot: null });
  const before = (id) => LESSON.steps.slice(0, LESSON.steps.findIndex(step => step.id === id)).map(step => step.id).filter(s => s !== 'overhead-scan');
  const onReview = entry('draft-review', [...before('walk-mark'), 'walk-mark']);
  migrateLessonEntry(LESSON, onReview);
  assert.equal(onReview.activeStepId, 'rack-overview');
  // On Extend Treatment already.
  const onExtend = entry('rack2-thinning', before('rack2-thinning'));
  migrateLessonEntry(LESSON, onExtend);
  assert.equal(onExtend.activeStepId, 'rack2-thinning');
  // Past the first thinning: completed steps from FIRST_THINNING_DONE pass it too.
  const later = entry('growthResponse', before('growthResponse'));
  migrateLessonEntry(LESSON, later);
  assert.equal(later.activeStepId, null);
  assert.ok(later.completed);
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
