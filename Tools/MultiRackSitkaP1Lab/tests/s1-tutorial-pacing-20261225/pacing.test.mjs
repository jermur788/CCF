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
import { checkIdsOf, evaluateCheck, rackHasFellingThisYear } from '../../src/Ui/multi/tutorial/checks.js';
import { SHORTCUTS, hooks, rootKey, shortcutAction, state } from '../../src/Ui/multi/store.js';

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
async function start(completedStepIds, activeStepId, { desktop = false, baselines = {}, completed = false, habitat = ['MA-A-0122'], lesson = STAGE_1 } = {}) {
  const nodes = new Map();
  const memory = new Map([[STORAGE_KEY, JSON.stringify({ schemaVersion: 1, opening: 'guided', activeLessonId: lesson.lessonId,
    simplifyOverride: false, lessons: { [lesson.lessonId]: { completedStepIds, completed, activeStepId, baselines, thenSnapshot: null } } })]]);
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
    extendTreatment: null, competition: null, scenes: {}, ecology: null, historyOpen: false, standInspection: null, batchResult: null });
  const woodland = { year: 0, crop: [], habitat, habitat2: [], fells: [], approved: false, felledIn: null };
  const all = (side) => Array.from({ length: 6 }, (_, i) => ({ treeId: 'MA-A-0' + side + '0' + i, isLiving: true, zm: side === 1 ? 30 : 10 }));
  const trees = [...all(1), ...all(2), { treeId: 'MA-A-0122', isLiving: true, zm: 30 }];
  const page = { runner, woodland, card: () => byId('learn-step'), text: () => textOf(byId('learn-step')),
    first: all(1).map((tree) => tree.treeId), second: all(2).map((tree) => tree.treeId),
    button: (id) => findAll(byId('learn-step'), (node) => node.getAttribute('id') === id)[0],
    step: () => findAll(byId('learn-step'), (node) => node.hasAttribute('data-tutorial-step-id'))[0]?.getAttribute('data-tutorial-step-id') ?? null,
    entry: () => JSON.parse(memory.get(STORAGE_KEY)).lessons[lesson.lessonId] };
  let revision = 0;
  page.render = () => {
    const orders = woodland.fells.map((treeId) => ({ areaId: treeId.slice(0, 4), treeId, kind: 'Fell' }));
    // felledIn: the year the plan felled MA-A-0200, as the engine records it on the tree.
    const rack1 = trees.map((tree) => (woodland.felledIn !== null && tree.treeId === 'MA-A-0200' ? { ...tree, isLiving: false,
      death: { treeId: tree.treeId, ecologicalYear: woodland.felledIn, cause: 'fell', mechanism: 'manual-work-plan' } } : tree));
    state.view = { sessionId: 's', planStateRevision: revision++, experiment: { experimentId: 'starter', manifestContentHash: 'h' },
      source: { ecologicalYear: woodland.year, annualRevision: 1, workRevision: 1, areaIds: 'MA-A,MA-B' },
      areas: [{ areaId: 'MA-A', cropTreeIds: [...woodland.crop], habitatTreeIds: [...woodland.habitat], trees: rack1 },
        { areaId: 'MA-B', cropTreeIds: [], habitatTreeIds: [...woodland.habitat2], trees: [{ treeId: 'MA-B-0013', isLiving: true, zm: 12 }] }],
      woodlandSummary: { cropTreeCount: woodland.crop.length, habitatTreeCount: woodland.habitat.length, basalAreaM2PerHa: 44, averageDbhCm: 21, livingCount: 288 },
      pending: woodland.approved ? [] : orders, approved: woodland.approved ? { orders } : null, events: [] };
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
  assert.deepEqual(ids.slice(0, 5), ['look-around', 'overhead-view', 'stand-metrics', 'check-marks', 'crop']);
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
  assert.deepEqual(actionOf('r', 'KeyR'), { action: 'resetCamera' });
  assert.match(guide.get('R'), /angled whole-stand view/);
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
  // The one number the page does need is said plainly: Rack 2 needs a tree to fell. It is about felling, not Crop Trees.
  const need = /at least one tree (chosen to fell|to fell in Rack 2)\./g;
  const extend = stepOf(STAGE_1, 'rack2-thinning');
  const byHand = [extend.whenNoSample, extend.whenExtend.nothing, stepOf(STAGE_1, 'thinning-execute').whenRack2Dropped];
  for (const card of byHand) assert.equal(card.prompt.match(need)?.length, 1);
  assert.equal(copy.match(need).length, byHand.flatMap((card) => words(card).match(need)).length, 'only the manual Rack 2 cards say it');
  assert.doesNotMatch(copy.replace(need, ''), /at least (\d|one|two|three|four)|\bof 4\b|more to go/i);
  assert.match(stepOf(STAGE_1, 'rack1-framework').note, /roughly 5 to 7 metres apart/);
  assert.match(stepOf(STAGE_1, 'rack1-framework').why, /there is no set number of Crop Trees to reach\./);
  for (const id of ['rack1-framework', 'walk-mark']) {
    const step = stepOf(STAGE_1, id);
    assert.deepEqual(checkIdsOf(step.check), ['woodlandIsStarter'], id + ' checks nothing about the marks');
    assert.equal(Object.values(step.progress.params).some((value) => typeof value === 'number'), false, id + ' has no number behind it');
  }
  assert.deepEqual({ ...WALK_OBJECTIVE.targets }, { CropTree: 1, PendingFell: 1 });
});

for (const count of [0, 1, 6]) {
  test('2: each half can be finished with ' + count + ' Crop Trees, only by the player’s button, and nothing moves on by itself', async () => {
    const page = await start(passed('rack1-framework'), 'rack1-framework');
    page.woodland.crop = page.first.slice(0, count);
    page.render();
    page.render();
    assert.equal(page.step(), 'rack1-framework', 'the marks never end the half');
    assert.equal(page.button('tutorial-half-done').disabled, false);
    assert.equal(/You can finish with none\. This half will then have no Crop Trees to release\./.test(page.text()), count === 0);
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
  // S1 reshuffle (2026-12-25): a walk that came back without a mark in that half opens it on the map; a cancelled one asks again.
  for (const open of [(page) => hooks.walkFinished({ rackIndex: 0, state: 'returned' }), (page) => page.button('tutorial-map-instead').click()]) {
    const page = await start(passed('walk-mark'), 'walk-mark', { desktop: true });
    assert.equal(page.button('tutorial-half-done'), undefined);
    assert.doesNotMatch(page.text(), /In this half|no Crop Trees in this half/);
    hooks.walkFinished({ rackIndex: 0, state: 'cancelled' });
    page.render();
    assert.equal(page.button('tutorial-half-done'), undefined);
    assert.match(page.text(), /Walk This Rack in 3D/);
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
  assert.equal(page.button('tutorial-find-example'), undefined, 'the player chooses their own tree');
  page.woodland.habitat2 = ['MA-B-0040'];
  page.render();
  assert.equal(page.step(), 'rack2-thinning');
  assert.equal(evaluateCheck({ id: 'rackHasHabitat', params: { rack: 2 } }, { view: null }, null), false, 'fails closed');
});

// Repair 1 (review finding B1): Extend copies felling from Rack 1, so with none there the card must not send the player to it.
const headlineOf = (page) => textOf(findAll(page.card(), (node) => node.getAttribute('id') === 'tutorial-step-prompt')[0]);
test('3: while Rack 1 has nothing to copy, the Extend card is the manual route, and it follows the woodland', async () => {
  const page = await start(passed('rack2-thinning'), 'rack2-thinning');
  const byHand = () => {
    assert.equal(page.step(), 'rack2-thinning');
    assert.equal(headlineOf(page), 'Thin Rack 2 by Hand');
    assert.match(page.text(), /Rack 2 needs at least one tree chosen to fell\..*Retain as Crop Tree.*Add to Fell plan.*Fell this tree\..*Extend Treatment can’t help yet/s);
    assert.doesNotMatch(page.text(), /Open Extend Treatment|Apply Marks/);
  };
  const extend = () => {
    assert.equal(page.step(), 'rack2-thinning');
    assert.equal(headlineOf(page), 'Carry Across to Rack 2');
    assert.match(page.text(), /Open Extend Treatment\..*Apply Marks & Stage Removals/s);
    assert.doesNotMatch(page.text(), /can’t help yet/);
  };
  byHand();
  page.woodland.crop = [page.first[0]];
  page.render();
  byHand(); // a Crop Tree alone is nothing to copy
  page.woodland.fells = ['MA-A-0200'];
  page.render();
  extend();
  page.woodland.approved = true;
  page.render();
  assert.equal(headlineOf(page), 'Add Rack 2 to Your Plan');
  assert.match(page.text(), /Nothing can be added while it is approved\..*choose Edit plan/s);
  assert.doesNotMatch(page.text(), /Open Extend Treatment|Apply Marks/);
  page.woodland.approved = false;
  page.render();
  extend();
  page.woodland.fells = [];
  page.render();
  byHand();
  page.woodland.felledIn = 0;
  page.render();
  extend(); // felled this year still counts
  page.woodland.year = 1;
  page.render();
  byHand(); // last year's felling does not
});

test('3: neither card without Extend highlights it or opens it with Show me how', () => {
  const step = stepOf(STAGE_1, 'rack2-thinning');
  assert.deepEqual([step.whenNoSample.spotlight, step.whenNoSample.showMe.pane], ['by-hand', 'tree']);
  assert.deepEqual([step.whenPlanApproved.spotlight, step.whenPlanApproved.showMe.pane], ['edit-plan', 'plan']);
});

// Repair 2 (review finding R2-1): the card follows what the Extend panel really offers. This is the panel's own state
// (panels/work-plan.js), with the engine's answer in it.
const target = (offer) => ({ rackId: 'MA-B', cropTreeIds: [], habitatTreeIds: [], removals: [], projectedBasalAreaRemovalPercent: '0.0%', ...offer });
const fell = [{ treeId: 'MA-B-0014' }];
function panel(page, { offer = {}, ids = ['MA-B'], source = 'MA-A', eligible = true, ...rest } = {}) {
  const answer = { targets: [target(eligible ? offer : { projectedBasalAreaRemovalPercent: null })] };
  state.extendTreatment = { open: true, sourceRackId: source, ids, key: rootKey(), pending: false, refusal: null, catalogue: answer,
    preview: eligible && ids.length ? answer : null, ...rest };
  page.runner.tutorialAfterRender(state);
}
const cardIs = (page, title, prompt) => {
  assert.equal(page.step(), 'rack2-thinning');
  assert.equal(headlineOf(page), title);
  assert.equal(document.getElementById('tutorial-prompt').textContent, prompt);
};
const isHand = (page) => {
  cardIs(page, 'Thin Rack 2 by Hand', 'Choose at least one tree to fell in Rack 2.');
  assert.match(page.text(), /Extend Treatment has no trees to fell to suggest for Rack 2 right now\./);
  assert.doesNotMatch(page.text(), /Open Extend Treatment|Apply Marks/);
};
const isExtend = (page) => cardIs(page, 'Carry Across to Rack 2', 'Extend your Rack 1 treatment into Rack 2.');
async function sampled() {
  const page = await start(passed('rack2-thinning'), 'rack2-thinning');
  page.woodland.fells = ['MA-A-0200'];
  page.render();
  isExtend(page);
  return page;
}

test('3: when the Extend panel has nothing to fell to offer, the card is the manual route', async () => {
  for (const [name, given] of Object.entries({
    'no change at all': {}, 'only a Crop Tree': { offer: { cropTreeIds: ['MA-B-0001'] } },
    'only a Habitat Tree': { offer: { habitatTreeIds: ['MA-B-0013'] } }, 'Rack 2 not eligible': { eligible: false, ids: [] },
    'a refusal': { refusal: 'Preview unavailable. Choose Try again.', catalogue: null, preview: null } })) {
    const page = await sampled();
    panel(page, { offer: { removals: fell } });
    isExtend(page);
    panel(page, given);
    assert.equal(headlineOf(page), 'Thin Rack 2 by Hand', name);
    isHand(page);
  }
});

test('3: "nothing to offer" outlives the closed panel, until the marks it came from change or Extend offers something', async () => {
  const page = await sampled();
  page.woodland.habitat2 = ['MA-B-0013'];
  page.render();
  panel(page);
  isHand(page);
  state.extendTreatment = null; // the panel closes
  page.render();
  isHand(page);
  panel(page, { pending: true, catalogue: null, preview: null }); // opened again, still reading
  isHand(page);
  state.extendTreatment = null;
  page.woodland.approved = true;
  page.render();
  assert.equal(headlineOf(page), 'Add Rack 2 to Your Plan');
  page.woodland.approved = false;
  page.render();
  isHand(page);
  Object.assign(page.woodland, { fells: [], felledIn: 0 }); // the same tree, felled this year
  page.render();
  isHand(page);
  page.woodland.habitat2 = [];
  page.render();
  isExtend(page); // a Rack 2 mark taken back
  panel(page);
  isHand(page);
  state.extendTreatment = null;
  page.woodland.fells = ['MA-A-0201'];
  page.render();
  isExtend(page); // more felling in Rack 1
  panel(page);
  isHand(page);
  panel(page, { offer: { removals: fell } });
  isExtend(page);
});

test('3: while Apply waits for the R2-13 inspection the card says to inspect first, and does not switch to by hand', async () => {
  const page = await sampled();
  const offer = { habitatTreeIds: ['MA-B-0013'], removals: fell };
  panel(page, { offer });
  cardIs(page, 'Carry Across to Rack 2', 'Inspect R2-13 in the Extend panel first.');
  assert.match(page.text(), /before you apply anything\..*choose Inspect R2-13\..*After that you can choose Apply Marks/s);
  state.extendTreatment.inspectedPreview = state.extendTreatment.preview;
  page.runner.tutorialAfterRender(state);
  isExtend(page);
});

test('3: another source rack, or Rack 2 left out, locks Apply, and the card says how to undo it', async () => {
  const page = await sampled();
  panel(page, { source: 'MA-B', ids: [], refusal: 'no felling', catalogue: null, preview: null });
  cardIs(page, 'Carry Across to Rack 2', 'Choose Rack 1 as the source sample.');
  panel(page, { offer: { removals: fell }, ids: [] });
  cardIs(page, 'Carry Across to Rack 2', 'Tick Rack 2 in the Extend panel.');
  assert.doesNotMatch(page.text(), /Apply Marks/);
  panel(page, { offer: { removals: fell } });
  isExtend(page);
});

// Repair 2 (review finding R2-2).
test('3: with no Rack 2 tree left to fell, the Work Plan card says how to put one back, and returns when there is one', async () => {
  const baselines = { crop: { sessionId: 's', workRevision: 0, annualRevision: 0, year: 0, basalAreaM2PerHa: 44 } };
  const page = await start(passed('thinning-execute'), 'thinning-execute', { baselines });
  const recovery = () => {
    assert.equal(page.step(), 'thinning-execute');
    assert.equal(headlineOf(page), 'Rack 2 Needs a Tree to Fell');
    assert.match(page.text(), /no trees to fell in Rack 2 now\. Choose one there, and this card will go back.*Press E.*Fell this tree\./s);
    assert.doesNotMatch(page.text(), /choose Approve/);
  };
  const normal = () => {
    assert.equal(headlineOf(page), 'Review, Approve & Execute');
    assert.match(page.text(), /choose Approve, then Execute/);
  };
  const set = (fells, approved = false) => { Object.assign(page.woodland, { fells, approved }); page.render(); };
  recovery(); // an empty plan
  set(['MA-B-0013']);
  normal();
  set(['MA-B-0013'], true);
  normal();
  set(['MA-A-0200']);
  recovery(); // only Rack 1 left
  set(['MA-A-0200'], true);
  assert.equal(headlineOf(page), 'Add Rack 2 to Your Plan');
  assert.match(page.text(), /choose Edit plan/);
  set(['MA-A-0200', 'MA-B-0013'], true);
  normal();
  const step = stepOf(STAGE_1, 'thinning-execute');
  assert.deepEqual([step.whenRack2Dropped.spotlight, step.whenRack2DroppedApproved.spotlight], ['by-hand', 'edit-plan']);
});

test('4: the first review names no year, so it is right after an extra year too', () => {
  const review = stepOf(STAGE_1, 'growthResponse');
  assert.doesNotMatch([review.prompt, review.note, review.how].join('\n'), /Year \d|four years/i);
});

test('3: a tree that died by itself, or felling in Rack 2, is nothing to copy', () => {
  const view = (death, pending = []) => ({ source: { ecologicalYear: 2, areaIds: 'MA-A,MA-B' }, pending, approved: null,
    areas: [{ areaId: 'MA-A', trees: [{ treeId: 'MA-A-0001', death }] }, { areaId: 'MA-B', trees: [] }] });
  const felled = { ecologicalYear: 2, cause: 'fell', mechanism: 'manual-work-plan' };
  assert.equal(rackHasFellingThisYear(view(felled), 1), true);
  assert.equal(rackHasFellingThisYear(view(undefined, [{ areaId: 'MA-A', treeId: 'MA-A-0001' }]), 1), true);
  for (const death of [undefined, { ...felled, ecologicalYear: 1 }, { ecologicalYear: 2, cause: 'natural', mechanism: 'hazard' }]) {
    assert.equal(rackHasFellingThisYear(view(death, [{ areaId: 'MA-B', treeId: 'MA-B-0001' }]), 1), false);
  }
  assert.equal(rackHasFellingThisYear(null, 1), false);
});

test('Stage 2 with no Crop Tree says on the card to choose one, until there is one', async () => {
  const page = await start([], 'review', { lesson: STAGE_2 });
  assert.match(page.text(), /You have no Crop Trees yet, so choose one now\./);
  assert.doesNotMatch(page.text(), /Press Tab to step/);
  page.woodland.crop = [page.first[0]];
  page.render();
  assert.equal(page.step(), 'review');
  assert.match(page.text(), /Press Tab to step through your Crop Trees/);
  assert.doesNotMatch(page.text(), /choose one now/);
});

test('2: with both first marks gone, the finish button still comes last on the card, after the buttons that find trees', async () => {
  const page = await start(passed('rack1-framework'), 'rack1-framework', { habitat: [] });
  const buttons = findAll(page.card(), (node) => node.tagName === 'BUTTON').map((node) => node.getAttribute('id'));
  assert.ok(buttons.includes('tutorial-find-habitat'));
  assert.ok(buttons.indexOf('tutorial-half-done') > buttons.indexOf('tutorial-find-habitat'), buttons.join());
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
    // The habitat card's own check is met by a Habitat Tree in Rack 1, so that save has none yet.
    const page = await start(done, saved, { habitat: saved === 'habitat' ? [] : ['MA-A-0122'] });
    const entry = page.entry();
    assert.ok(done.every((id) => entry.completedStepIds.includes(id)), saved + ': recorded steps are kept');
    assert.equal(page.step(), opens, 'saved on ' + saved);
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
