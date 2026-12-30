import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateLessonEntry } from '../../src/Ui/multi/tutorial/runner.js';
import { STAGE_2 } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { returnToast } from '../../src/Ui/multi/walk.js';
import { groupByOrigin, orderOrigin } from '../../src/Ui/multi/store.js';

const ORDER = ['review', 'follow-up', 'rack1-check', 'wave2', 'stand-scan', 'execute', 'advance2'];

test('Stage 2 compares first, then walks, then checks Rack 1, then extends', () => {
  assert.deepEqual(STAGE_2.steps.map(step => step.id), ORDER);
  assert.equal(STAGE_2.steps[0].visit, undefined, 'the first card does not send the player to 3D');
  assert.equal(STAGE_2.steps[1].visit, 'follow-up');
  assert.match(STAGE_2.steps[2].prompt, /Rack 1 on the Stand Map/);
});

// The next card a saved game opens, by the runner's own rule: the active card, then the first one not yet done.
function path(entry) {
  const done = new Set(entry.completedStepIds);
  const cards = [];
  let id = entry.activeStepId;
  while (id) {
    cards.push(id);
    done.add(id);
    const later = ORDER.slice(ORDER.indexOf(id) + 1).find(step => !done.has(step));
    id = later ?? ORDER.find(step => !done.has(step)) ?? null;
  }
  return cards;
}
const saved = (activeStepId, completedStepIds, extra = {}) => ({ course: 4, activeStepId, completedStepIds, baselines: {}, ...extra });

for (const [name, entry, want] of [
  ['waiting for the old first walk', saved('follow-up', []), ORDER],
  ['on Then vs. Now after the old walk', saved('review', ['follow-up']), ['review', ...ORDER.slice(2)]],
  ['already extending', saved('wave2', ['follow-up', 'review']), ORDER.slice(3)],
  ['at the decision', saved('execute', ['follow-up', 'review', 'wave2', 'stand-scan']), ORDER.slice(5)],
  ['waiting for Year 8', saved('advance2', ORDER.filter(id => !['rack1-check', 'advance2'].includes(id))), ['advance2']],
  ['new order, on the walk', saved('follow-up', ['review']), ORDER.slice(1)],
  ['new order, on the Rack 1 check', saved('rack1-check', ['review', 'follow-up']), ORDER.slice(2)],
]) test('a Stage 2 save ' + name + ' is not sent back', () => {
  const baselines = { 'follow-up': { sessionId: 's', year: 4 } };
  const copy = structuredClone({ ...entry, baselines });
  migrateLessonEntry(STAGE_2, copy);
  assert.deepEqual(path(copy), want);
  assert.deepEqual(copy.baselines, baselines, 'the starting point of the review is kept');
  assert.equal(migrateLessonEntry(STAGE_2, copy), false, 'a second load changes nothing');
});

test('a finished Stage 2 stays finished', () => {
  const entry = saved(null, ORDER.filter(id => id !== 'rack1-check'), { completed: true });
  migrateLessonEntry(STAGE_2, entry);
  assert.equal(entry.completed, true);
  assert.equal(entry.activeStepId, null);
  assert.deepEqual([...entry.completedStepIds].sort(), [...ORDER].sort());
});

test('the return message counts planting orders, and says nothing new without them', () => {
  const walk = (changes, planting) => ({ mode: 'mark', walkKind: 'rack', state: 'returned', rackIndex: 0, changes, ...(planting ? { planting } : {}) });
  const fell = { treeId: 'a', before: null, after: 'PendingFell' };
  assert.equal(returnToast(walk([])), 'Back from your 3D walk of Rack 1. No draft marks came back.');
  assert.equal(returnToast(walk([fell])), '1 draft mark arrived from your 3D walk of Rack 1. Nothing was approved or felled.');
  assert.equal(returnToast(walk([], [{}])), 'Back from your 3D walk of Rack 1. 1 planting order is in Work Plan. Nothing was approved or planted.');
  assert.equal(returnToast(walk([fell], [{}, {}])),
    '1 draft mark arrived from your 3D walk of Rack 1. 2 planting orders are in Work Plan. Nothing was approved or felled.');
});

// The exact reasons the server and the page write (MultiApi.ExtendTreatment.cs, MultiApi.UnityBridge.Live.cs, QuickMark.cs, fell-draft.js).
const REASONS = {
  extend: ['Extend Treatment from Rack 1: competitor removed to release a proposed Crop Tree',
    'Extend Treatment from Rack 1: remove a competitor to release an existing Crop Tree',
    'Extend Treatment from Rack 1: thinning matching the Rack 1 sample'],
  walk: ['Proposed in the 3D view.', 'Competitor of R1-99 (marked in 3D)'],
  quick: ['Quick-Mark release of a Crop Tree from a Strong competitor'],
  rack: ['Extraction rack v1 at X=34 m (61 stems)'],
  manual: ['Owner-selected felling', 'Release of R1-99', 'I want to extend this gap'],
  unknown: ['', '  ', null, undefined],
};
test('an order’s origin is read only from its stored reason', () => {
  for (const [origin, reasons] of Object.entries(REASONS)) for (const reason of reasons) assert.equal(orderOrigin(reason), origin, String(reason));
});

test('groups put the player’s own orders first, lose nothing, and appear only in a plan with Extend orders', () => {
  const orders = Object.values(REASONS).flat().map((reason, i) => ({ treeId: String(i), reason }));
  const groups = groupByOrigin(orders);
  assert.equal(groups[0].origin, 'manual');
  assert.deepEqual(groups.flatMap(group => group.orders.map(order => order.treeId)).sort(), orders.map(order => order.treeId).sort());
  const own = orders.filter(order => orderOrigin(order.reason) === 'manual');
  assert.equal(groupByOrigin(own), null);
  assert.deepEqual(groupByOrigin(own, orders).map(group => group.origin), ['manual'], 'a rack without Extend orders is labelled too');
});
