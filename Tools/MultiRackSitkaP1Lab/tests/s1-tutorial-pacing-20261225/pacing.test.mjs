// Sub-Job 2B, Scenario 1 tutorial and pacing (owner playtest, 2026-12-25). Lesson data and the real runner in a small DOM
// stand-in. The browser driver beside this file (drive-pacing.mjs) checks the same flow on the real page.
//   1. Moving around and Overhead are taught first.
//   2. No number of Crop Trees is asked for: the player's own button ends each half of Rack 1.
//   3. Rack 2's Habitat Tree and Extend Treatment are two separate lessons.
//   4. The first review is the Review Snapshot only; History is first opened after the second review.
//   5. Progress saved before these changes opens on a sensible card.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LESSON as STAGE_1, STAGE_2, WALK_OBJECTIVE } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as STAGE_3, STAGE_4, STAGE_5 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
import { CHROME } from '../../src/Ui/multi/tutorial/curriculum.js';
import { checkIdsOf, evaluateCheck } from '../../src/Ui/multi/tutorial/checks.js';
import { SHORTCUTS, hooks, shortcutAction, state } from '../../src/Ui/multi/store.js';

const STORAGE_KEY = 'ccf.multi.tutorial.v1';
const ids = STAGE_1.steps.map((step) => step.id);
const at = (id) => ids.indexOf(id);
const stepOf = (lesson, id) => lesson.steps.find((step) => step.id === id);
// Every string in a piece of lesson data, except ids and the names of page controls.
const DATA_KEYS = new Set(['id', 'kind', 'spotlight', 'focusId', 'pane', 'whyTopic', 'howTopic', 'explainId', 'baselineFrom', 'iconKey',
  'lessonId', 'nextLessonId', 'scenarioId', 'migrateDoneIf', 'check', 'progress', 'starter', 'lenses', 'half']);
const words = (value) => (typeof value === 'string' ? value : Array.isArray(value) ? value.map(words).join('\n')
  : value && typeof value === 'object' ? Object.entries(value).filter(([key]) => !DATA_KEYS.has(key)).map(([, item]) => words(item)).join('\n') : '');

// ---- a DOM stand-in just big enough for tutorial/runner.js ---------------------------------------------------------------
class FakeNode {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase(); this.attrs = new Map(); this.children = []; this.listeners = new Map();
    this.hidden = false; this.open = false; this.disabled = false; this.textContent = ''; this.dataset = {};
    this.style = { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' };
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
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
  click() { for (const handler of this.listeners.get('click') || []) handler(); }
}
const findAll = (root, match, out = []) => {
  if (!(root instanceof FakeNode)) return out;
  if (match(root)) out.push(root);
  for (const child of root.children) findAll(child, match, out);
  return out;
};
const textOf = (node) => (node instanceof FakeNode ? node.children.map(textOf).join(' ') + node.textContent : String(node));

let runs = 0;
async function start(completedStepIds, activeStepId, { desktop = false, baselines = {}, completed = false } = {}) {
  const nodes = new Map();
  const memory = new Map([[STORAGE_KEY, JSON.stringify({ schemaVersion: 1, opening: 'guided', activeLessonId: STAGE_1.lessonId,
    simplifyOverride: false, lessons: { [STAGE_1.lessonId]: { completedStepIds, completed, activeStepId, baselines, thenSnapshot: null } } })]]);
  const frames = [];
  const byId = (id) => {
    if (!nodes.has(id)) { const node = new FakeNode(); node.setAttribute('id', id); nodes.set(id, node); }
    return nodes.get(id);
  };
  globalThis.Node = FakeNode;
  globalThis.CSS = { escape: String };
  globalThis.document = { body: new FakeNode('body'), documentElement: new FakeNode('html'), getElementById: byId,
    createElement: (tag) => new FakeNode(tag), createElementNS: (_, tag) => new FakeNode(tag), createTextNode: String,
    querySelector: () => null, querySelectorAll: () => [] };
  globalThis.window = { innerWidth: 1400, setTimeout: () => 0, requestAnimationFrame: (run) => frames.push(run),
    localStorage: { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: (key) => memory.delete(key) },
    ...(desktop ? { chrome: { webview: { postMessage() {} } } } : {}) };
  const runner = await import('../../src/Ui/multi/tutorial/runner.js?pacing=' + runs++);
  Object.assign(state, { economyEnabled: false, economy: null, recipe: { presetId: null, ...STAGE_1.starter }, reviewPreview: null,
    competition: null, scenes: {}, ecology: null, historyOpen: false, standInspection: null, batchResult: null });
  const woodland = { year: 0, crop: [], habitat: ['MA-A-0122'], habitat2: [], fells: [] };
  const all = (side) => Array.from({ length: 6 }, (_, i) => ({ treeId: 'MA-A-0' + side + '0' + i, isLiving: true, zm: side === 1 ? 30 : 10 }));
  const trees = [...all(1), ...all(2), { treeId: 'MA-A-0122', isLiving: true, zm: 30 }];
  const page = { runner, woodland, card: () => byId('learn-step'), text: () => textOf(byId('learn-step')),
    first: all(1).map((tree) => tree.treeId), second: all(2).map((tree) => tree.treeId),
    button: (id) => findAll(byId('learn-step'), (node) => node.getAttribute('id') === id)[0],
    step: () => findAll(byId('learn-step'), (node) => node.hasAttribute('data-tutorial-step-id'))[0]?.getAttribute('data-tutorial-step-id') ?? null,
    entry: () => JSON.parse(memory.get(STORAGE_KEY)).lessons[STAGE_1.lessonId] };
  page.render = () => {
    state.view = { sessionId: 's', planStateRevision: 0, experiment: { experimentId: 'starter', manifestContentHash: 'h' },
      source: { ecologicalYear: woodland.year, annualRevision: 1, workRevision: 1, areaIds: 'MA-A,MA-B' },
      areas: [{ areaId: 'MA-A', cropTreeIds: [...woodland.crop], habitatTreeIds: [...woodland.habitat], trees },
        { areaId: 'MA-B', cropTreeIds: [], habitatTreeIds: [...woodland.habitat2], trees: [{ treeId: 'MA-B-0013', isLiving: true, zm: 12 }] }],
      woodlandSummary: { cropTreeCount: woodland.crop.length, habitatTreeCount: woodland.habitat.length, basalAreaM2PerHa: 44, averageDbhCm: 21, livingCount: 288 },
      pending: woodland.fells.map((treeId) => ({ areaId: treeId.slice(0, 4), treeId, kind: 'Fell' })), approved: null, events: [] };
    runner.tutorialAfterRender(state);
    for (let i = 0; i < 5 && frames.length; i++) frames.splice(0).forEach((run) => run());
  };
  hooks.renderAll = page.render;
  runner.initTutorial();
  page.render();
  return page;
}
const passed = (id) => ids.slice(0, at(id));

// ---- 1. navigation and Overhead first ------------------------------------------------------------------------------------
test('1: the first two cards teach moving around and then Overhead, before any reading or marking', () => {
  assert.deepEqual(ids.slice(0, 4), ['look-around', 'overhead-view', 'stand-metrics', 'crop']);
  const look = stepOf(STAGE_1, 'look-around');
  assert.equal(look.kind, 'read', 'no check pretends to see a camera move');
  assert.match(look.note, /Drag with the left mouse button.*mouse wheel to zoom.*right button to orbit/s);
  assert.match(look.how, /W A S D.*Press Q or E.*press R/s);
  const overhead = stepOf(STAGE_1, 'overhead-view');
  assert.equal(overhead.kind, 'read');
  assert.match(overhead.note, /Overhead \(T\).*straight down.*most of your work.*angled view when you want an overview/s);
  assert.equal(overhead.spotlight, 'overhead');
  assert.equal(overhead.showMe.focusId, 'view25d-overhead');
});

test('1: every key the two cards name does what the card says', () => {
  const actionOf = (key, code) => ({ ...shortcutAction({ key, code }) });
  assert.deepEqual(actionOf('t', 'KeyT'), { action: 'overhead' });
  assert.equal(actionOf('q', 'KeyQ').action, 'rack');
  assert.equal(actionOf('e', 'KeyE').action, 'rack');
  const guide = new Map(SHORTCUTS);
  assert.match(guide.get('Right-drag'), /orbit/);
  assert.match(guide.get('T'), /whole stand/);
  assert.ok([...guide].some(([key, text]) => /\bR\b/.test(key) && /reset|angled|default/i.test(text)), 'R resets the view');
});

test('1: on the page, a new game opens on look-around and Continue leads through Overhead to the stand figures', async () => {
  const page = await start([], null);
  assert.equal(page.step(), 'look-around');
  for (const next of ['overhead-view', 'stand-metrics']) {
    page.button('tutorial-continue').click();
    page.render();
    assert.equal(page.step(), next);
  }
});

// ---- 2. no quota ---------------------------------------------------------------------------------------------------------
test('2: no Stage 1 text, 3D objective or card label asks for a number of Crop Trees', () => {
  const copy = [words(STAGE_1), WALK_OBJECTIVE.title, CHROME.halfCounts(3, 1), CHROME.halfNoRival(2), CHROME.halfNoRival(1)].join('\n');
  assert.doesNotMatch(copy, /\b(4|four)( more)? (Crop Trees|trees|rivals)/i);
  assert.doesNotMatch(copy, /at least (\d|one|two|three|four)|\bof 4\b|more to go/i);
  assert.match(stepOf(STAGE_1, 'rack1-framework').note, /roughly 5 to 7 metres apart/);
  assert.match(stepOf(STAGE_1, 'rack1-framework').note, /There is no set number to mark\./);
  for (const id of ['rack1-framework', 'walk-mark']) {
    const step = stepOf(STAGE_1, id);
    assert.deepEqual(checkIdsOf(step.check), ['woodlandIsStarter'], id + ' checks nothing about the marks');
    assert.equal(Object.values(step.progress.params).some((value) => typeof value === 'number'), false, id + ' has no number behind it');
  }
  assert.ok(Object.values(WALK_OBJECTIVE.targets).every((value) => value === 1));
});

for (const count of [0, 1, 6]) {
  test('2: each half can be finished with ' + count + ' Crop Trees, only by the player’s button, and nothing moves on by itself', async () => {
    const page = await start(passed('rack1-framework'), 'rack1-framework');
    page.woodland.crop = page.first.slice(0, count);
    page.render();
    page.render();
    assert.equal(page.step(), 'rack1-framework', 'the marks never end the half');
    assert.equal(page.button('tutorial-half-done').disabled, false);
    assert.equal(/You can finish with none\. This half will then have no Crop Trees to release/.test(page.text()), count === 0);
    if (count) assert.match(page.text(), new RegExp('In this half: ' + count + ' Crop Tree'));
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), 'walk-mark');
    page.woodland.crop.push(...page.second.slice(0, count));
    page.render();
    assert.equal(page.step(), 'walk-mark');
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), 'overhead-scan');
  });
}

test('2: with the desktop app, the second half offers its finish button only after the walk (or the map instead)', async () => {
  for (const open of [(page) => hooks.walkFinished({ rackIndex: 0 }), (page) => page.button('tutorial-map-instead').click()]) {
    const page = await start(passed('walk-mark'), 'walk-mark', { desktop: true });
    assert.equal(page.button('tutorial-half-done'), undefined);
    assert.doesNotMatch(page.text(), /In this half|no Crop Trees in this half/);
    open(page);
    page.render();
    assert.equal(page.step(), 'walk-mark');
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), 'overhead-scan');
  }
});

test('2: carrying out the plan does not need a release in Rack 1, so leaving it alone is allowed', () => {
  assert.deepEqual(checkIdsOf(stepOf(STAGE_1, 'thinning-execute').check), ['woodlandIsStarter', 'rack2ThinningExecuted', 'workPlanEmpty']);
});

// ---- 3. two lessons for Rack 2 -------------------------------------------------------------------------------------------
test('3: Rack 2 has a Habitat Tree lesson and then an Extend Treatment lesson, and neither teaches the other', () => {
  assert.equal(at('rack2-thinning'), at('rack2-habitat') + 1);
  const habitat = stepOf(STAGE_1, 'rack2-habitat');
  const extend = stepOf(STAGE_1, 'rack2-thinning');
  assert.doesNotMatch(words(habitat), /Extend|Apply Marks|Work Plan/);
  assert.match(habitat.note, /Designate as Habitat Tree/);
  assert.equal(habitat.extendTreatment, undefined);
  assert.doesNotMatch([extend.title, extend.prompt, extend.note, extend.why].join('\n'), /Habitat|fork|R2-13/);
  assert.match(extend.note, /Open Extend Treatment\..*Apply Marks & Stage Removals/s);
  assert.equal(extend.extendTreatment, true);
});

test('3: any tree in Rack 2 completes the Habitat lesson; one in Rack 1 does not', async () => {
  const page = await start(passed('rack2-habitat'), 'rack2-habitat');
  assert.equal(page.step(), 'rack2-habitat', 'the Rack 1 Habitat Tree does not count');
  assert.ok(page.button('tutorial-find-example'), 'Show me R2-13 is on the card');
  page.woodland.habitat2 = ['MA-B-0040'];
  page.render();
  assert.equal(page.step(), 'rack2-thinning');
  assert.equal(evaluateCheck({ id: 'rackHasHabitat', params: { rack: 2 } }, { view: null }, null), false, 'fails closed');
});

// ---- 4. History waits for the second review ------------------------------------------------------------------------------
test('4: nothing before Year 8 names, spotlights or focuses History, and the first prompt comes after two reviews', () => {
  const HISTORY = /History|Then vs\. Now/;
  for (const lesson of [STAGE_1, STAGE_2]) {
    assert.doesNotMatch(words(lesson), HISTORY, lesson.lessonId);
    for (const step of lesson.steps) {
      assert.notEqual(step.spotlight, 'history', step.id);
      assert.notEqual(step.showMe?.focusId, 'history-open', step.id);
      assert.equal(step.historyTip, undefined, step.id);
    }
  }
  // Walk Scenario 1 in order and count the reviews passed before the first History prompt.
  let reviews = 0;
  let first = null;
  for (const lesson of [STAGE_1, STAGE_2, STAGE_3, STAGE_4, STAGE_5]) {
    for (const step of lesson.steps) {
      if (!first && (step.spotlight === 'history' || HISTORY.test(words(step)))) first = { lesson: lesson.lessonId, id: step.id, reviews };
      if (/^advance/.test(step.id)) reviews++;
    }
  }
  assert.deepEqual(first, { lesson: STAGE_3.lessonId, id: 'compare1', reviews: 2 });
  assert.match(stepOf(STAGE_3, 'compare1').prompt, /^Open History/);
});

test('4: the first review reads the Review Snapshot and points at it', async () => {
  const step = stepOf(STAGE_1, 'growthResponse');
  assert.equal(at('growthResponse'), at('advance1') + 1);
  assert.match(step.prompt, /first Review Snapshot/);
  assert.equal(step.spotlight, 'snapshot');
  assert.deepEqual({ ...step.showMe }, { pane: 'history', focusId: 'year-heading' }, 'the Results pane that holds the Snapshot');
  assert.match(stepOf(STAGE_1, 'advance1').note, /Review Snapshot opens automatically/);
  const page = await start(passed('growthResponse'), 'growthResponse');
  assert.equal(page.step(), 'growthResponse');
  assert.doesNotMatch(page.text(), /History|Then vs\. Now/);
});

// ---- 5. progress saved before this change --------------------------------------------------------------------------------
const OLD = ['stand-metrics', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark', 'overhead-scan', 'draft-review',
  'rack2-thinning', 'thinning-execute', 'advance1', 'historyOpen', 'growthResponse'];
// [the card an older save was on, the card it opens on now]
const RESUME = [['stand-metrics', 'look-around'], ['crop', 'crop'], ['mark', 'mark'], ['habitat', 'habitat'],
  ['rack1-framework', 'rack1-framework'], ['walk-mark', 'walk-mark'], ['overhead-scan', 'overhead-scan'], ['draft-review', 'draft-review'],
  ['rack2-thinning', 'rack2-thinning'], ['thinning-execute', 'thinning-execute'], ['advance1', 'advance1'],
  ['historyOpen', 'growthResponse'], ['growthResponse', 'growthResponse']];
test('5: an older save opens on the same card, or on the one that replaced it, and keeps what it recorded', async () => {
  assert.deepEqual(RESUME.map(([id]) => id), OLD);
  for (const [saved, opens] of RESUME) {
    const done = OLD.slice(0, OLD.indexOf(saved));
    const page = await start(done, saved);
    // The habitat card's own check is already met by this stand-in woodland, so it is read with no Habitat Tree yet.
    const entry = page.entry();
    assert.ok(done.every((id) => entry.completedStepIds.includes(id)), saved + ': recorded steps are kept');
    if (saved === 'habitat') assert.ok(['habitat', 'rack1-framework'].includes(page.step()));
    else assert.equal(page.step(), opens, 'saved on ' + saved);
    // No card before the open one is waiting to pull the player back.
    const open = ids.indexOf(entry.activeStepId);
    assert.ok(ids.slice(0, open).every((id) => entry.completedStepIds.includes(id)), saved + ': nothing earlier is left open');
  }
});

test('5: a save that had only opened the old first card keeps the marks recorded when it began', async () => {
  const baseline = { sessionId: 's', year: 0, cropTreeCount: 0, workRevision: 1, cropTreeIds: [{ areaId: 'MA-A', ids: [] }] };
  const page = await start([], 'stand-metrics', { baselines: { 'stand-metrics': baseline } });
  assert.equal(page.step(), 'look-around');
  assert.deepEqual(page.entry().baselines['look-around'].cropTreeIds, baseline.cropTreeIds);
});

test('5: a player who had finished Stage 1 stays finished', async () => {
  const page = await start(OLD, null, { completed: true });
  assert.equal(page.entry().completed, true);
  assert.equal(page.entry().activeStepId, null);
});
