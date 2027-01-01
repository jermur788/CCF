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
import { LESSON as STAGE_3, STAGE_4 } from '../../src/Ui/multi/tutorial/lessons/02-next-generation.js';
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
  prepend(...nodes) { this.children.unshift(...nodes); }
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
  // Model the completed opening release separately from the fresh orders tested below.
  const released = lesson === STAGE_1 && completedStepIds.includes('mark');
  if (released) baselines.crop = { ...baselines.crop, sessionId: 's', workRevision: 0,
    rack1ReleaseLinks: [['MA-A-0205', 'MA-A-0100']] };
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
  Object.assign(state, { woodlandChosen: true, scenarioOneWoodland: true, areaId: 'MA-A', economyEnabled: false, economy: null, recipe: { presetId: null, ...STAGE_1.starter }, reviewPreview: null,
    extendTreatment: null, competition: null, scenes: {}, ecology: null, historyOpen: false, standInspection: null, batchResult: null, plantResult: null, cellDetail: null });
  const woodland = { year: lesson === STAGE_2 ? 4 : lesson === STAGE_3 ? 8 : lesson === STAGE_4 ? 12 : 0, crop: released ? ['MA-A-0100', 'MA-A-0101', 'MA-A-0102'] :
    completedStepIds.includes('crop') ? ['MA-A-0100'] : [], habitat, habitat2: [], fells: [], approved: false, felledIn: null };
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
      pending: woodland.approved ? [] : orders, approved: woodland.approved ? { orders } : null, events: released ?
        [{ workRevision: 1, areas: [{ areaId: 'MA-A', fells: [{ treeId: 'MA-A-0205' }] }] }] : [] };
    runner.tutorialAfterRender(state);
    for (let i = 0; i < 5 && frames.length; i++) frames.splice(0).forEach((run) => run());
  };
  hooks.renderAll = page.render;
  hooks.walkUnavailable = () => false;
  runner.initTutorial();
  page.render();
  return page;
}
const passed = (id) => ids.slice(0, at(id));

// ---- 1. navigation and Overhead first ------------------------------------------------------------------------------------
test('1: the opening offers a walk and an honest map equivalent', async () => {
  const page = await start([], null);
  assert.equal(page.step(), 'look-around');
  assert.ok(page.text().includes('These two racks are your stand. Start in Rack 1. Overhead (O) shows where crowns meet. Click a tree to see its details in the Tree panel.'));
  assert.doesNotMatch(page.text(), /Crop Trees \d+\/3|Habitat Trees \d+\/1/);
  page.button('tutorial-continue').click();
  page.render();
  assert.equal(page.step(), 'crop');
  const desktop = await start([], null, { desktop: true });
  assert.match(desktop.text(), /Walk This Rack in 3D.*Stand Map/);
  assert.doesNotMatch(desktop.text(), /WASD|Field Lens|tablet/i);
  assert.ok(desktop.button('tutorial-continue').hidden);
});

test('1: every key the two cards name does what the card says', () => {
  const actionOf = (key, code) => ({ ...shortcutAction({ key, code }) });
  assert.deepEqual(actionOf('t', 'KeyT'), { action: 'overhead' });
  assert.equal(actionOf('q', 'KeyQ').action, 'rack');
  assert.equal(actionOf('e', 'KeyE').action, 'rack');
  const guide = new Map(SHORTCUTS);
  assert.match(guide.get('Right-drag'), /orbit/);
  assert.deepEqual(actionOf('o', 'KeyO'), { action: 'overhead' });
  assert.match(guide.get('O'), /same spot/);
  assert.equal(guide.has('T'), false);
  assert.deepEqual(actionOf('r', 'KeyR'), { action: 'resetCamera' });
  assert.match(guide.get('R'), /angled whole-stand view/);
});

test('only the named control advances the reading, and a later action still needs evidence', async () => {
  const page = await start(passed('rack-overview'), 'rack-overview');
  hooks.tutorialControl('pane-plan');
  page.render();
  assert.equal(page.step(), 'rack-overview');
  hooks.tutorialControl('pane-rack');
  page.render();
  assert.equal(page.step(), 'rack2-habitat');
  hooks.tutorialControl('overlays');
  page.render();
  assert.equal(page.step(), 'rack2-habitat');
  assert.equal(page.entry().activeStepId, 'rack2-habitat');
});

test('the map cannot stand in for an available desktop walk', async () => {
  const page = await start([], null, { desktop: true });
  hooks.tutorialControl('overhead');
  page.render();
  assert.equal(page.step(), 'look-around');
  hooks.walkFinished({ rackIndex: 0, state: 'returned' }, 'pocket');
  page.render();
  assert.equal(page.step(), 'crop');
});

test('2: both halves are ended by the player without rival quotas', () => {
  for (const id of ['rack1-framework', 'walk-mark']) {
    const step = stepOf(STAGE_1, id);
    assert.deepEqual(checkIdsOf(step.check), ['woodlandIsStarter'], id + ' checks nothing about the marks');
    assert.equal(Object.values(step.progress.params).some((value) => typeof value === 'number'), false, id + ' has no number behind it');
  }
  assert.deepEqual({ ...WALK_OBJECTIVE.targets }, { CropTree: 1, PendingFell: 1 });
});

for (const count of [3, 6]) {
  test('2: each half can be finished with ' + count + ' Crop Trees, only by the player’s button, and nothing moves on by itself', async () => {
    const page = await start(passed('rack1-framework'), 'rack1-framework');
    page.woodland.crop = page.first.slice(0, count);
    page.render();
    page.render();
    assert.equal(page.step(), 'rack1-framework', 'the marks never end the half');
    assert.equal(page.button('tutorial-half-done').disabled, false);
    assert.doesNotMatch(page.text(), /Leave this group alone/);
    assert.doesNotMatch(page.text(), /In this half:|no Crop Trees in this half/);
    assert.ok(page.text().includes(CHROME.halfNoRival(count - 1)));
    assert.ok(page.button('tutorial-find-rival'));
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), 'walk-mark');
    page.woodland.crop.push(...page.second.slice(0, count - 1));
    page.render();
    assert.equal(page.step(), 'walk-mark');
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), 'rack-overview');
    page.render();
    assert.equal(page.step(), 'rack-overview');
    page.button('tutorial-continue').click();
    page.render();
    assert.equal(page.step(), 'rack2-habitat');
  });
}

test('2: with the desktop app, the second half offers its finish button only after the walk (or the map instead)', async () => {
  // S1 reshuffle (2026-12-25): a walk that came back without a mark in that half opens it on the map; a cancelled one asks again.
  for (const open of [(page) => hooks.walkFinished({ rackIndex: 0, state: 'returned' }, 'replicate'), (page) => page.button('tutorial-map-instead').click()]) {
    const page = await start(passed('walk-mark'), 'walk-mark', { desktop: true });
    assert.equal(page.button('tutorial-half-done'), undefined);
    assert.doesNotMatch(page.text(), /In this half|no Crop Trees in this half/);
    hooks.walkUnavailable = stage => stage === 'replicate';
    hooks.walkFinished({ rackIndex: 0, state: 'cancelled' }, 'replicate');
    page.render();
    assert.equal(page.button('tutorial-half-done'), undefined);
    assert.match(page.text(), /3D.*second half of Rack 1/);
    assert.doesNotMatch(page.text(), /WASD|Field Tablet|Walk This Rack in 3D/);
    open(page);
    page.render();
    assert.equal(page.step(), 'walk-mark');
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), 'rack-overview');
    page.render();
    assert.equal(page.step(), 'rack-overview');
    page.button('tutorial-continue').click();
    page.render();
    assert.equal(page.step(), 'rack2-habitat');
  }
});

test('2: the first thinning requires real work and a resolved plan', () => {
  assert.deepEqual(checkIdsOf(stepOf(STAGE_1, 'thinning-execute').check), ['woodlandIsStarter', 'firstThinningDone']);
});

// ---- 3. two lessons for Rack 2 -------------------------------------------------------------------------------------------
test('3: Rack 2 has a Habitat Tree lesson and then an Extend Treatment lesson, and neither teaches the other', () => {
  assert.equal(at('rack2-thinning'), at('rack2-habitat') + 1);
  const habitat = stepOf(STAGE_1, 'rack2-habitat');
  const extend = stepOf(STAGE_1, 'rack2-thinning');
  assert.doesNotMatch(words(habitat), /Extend|Apply Marks|Work Plan/);
  assert.match(habitat.how, /Show Habitat Candidates.*use H/);
  assert.equal(habitat.extendTreatment, undefined);
  assert.doesNotMatch([extend.title, extend.prompt, extend.note, extend.why].join('\n'), /Habitat|fork|R2-13/);
  assert.match(extend.how, /Open the Extend tab\..*Apply Marks & Stage Removals/s);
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
    assert.match(page.text(), /no Rack 1 sample.*add a rival/);
    assert.doesNotMatch(page.text(), /Open the Extend tab|Apply Marks/);
  };
  const extend = () => {
    assert.equal(page.step(), 'rack2-thinning');
    assert.match(page.text(), /Rack 1 as the source/);
    assert.match(page.text(), /Open the Extend tab\..*Apply Marks & Stage Removals/s);
    assert.doesNotMatch(page.text(), /can’t help yet/);
  };
  byHand();
  page.woodland.crop.push(page.first[3]);
  page.render();
  byHand(); // a Crop Tree alone is nothing to copy
  page.woodland.fells = ['MA-A-0200'];
  page.render();
  extend();
  page.woodland.approved = true;
  page.render();
  assert.match(page.text(), /Edit plan/);
  assert.doesNotMatch(page.text(), /Open the Extend tab|Apply Marks/);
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
const isHand = page => {
  assert.equal(page.step(), 'rack2-thinning');
  assert.match(page.text(), /Extend suggests no removals for Rack 2.*Check the crowns yourself/);
  assert.doesNotMatch(page.text(), /Open the Extend tab|Apply Marks/);
};
const isExtend = page => assert.match(page.text(), /Open the Extend tab.*Apply Marks & Stage Removals/);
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
    assert.equal(page.step(), 'rack2-thinning', name);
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
  assert.match(page.text(), /Edit plan/);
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

test('3: a proposed R2-13 keeps the ordinary Apply guidance', async () => {
  const page = await sampled();
  const offer = { habitatTreeIds: ['MA-B-0013'], removals: fell };
  panel(page, { offer });
  assert.doesNotMatch(page.text(), /R2-13|Inspect the suggested/);
  isExtend(page);
});

test('3: another source rack, or Rack 2 left out, locks Apply, and the card says how to undo it', async () => {
  const page = await sampled();
  panel(page, { source: 'MA-B', ids: [], refusal: 'no felling', catalogue: null, preview: null });
  assert.match(page.text(), /Select Rack 1 as the source/);
  panel(page, { offer: { removals: fell }, ids: [] });
  assert.match(page.text(), /Include Rack 2 in the preview/);
  assert.doesNotMatch(page.text(), /Apply Marks/);
  panel(page, { offer: { removals: fell } });
  isExtend(page);
});

// Repair 2 (review finding R2-2).
test('3: with no Rack 2 tree left to fell, the Work Plan card says how to put one back, and returns when there is one', async () => {
  const baselines = { crop: { sessionId: 's', workRevision: 0, annualRevision: 0, year: 0, basalAreaM2PerHa: 44 } };
  const page = await start(passed('thinning-execute'), 'thinning-execute', { baselines });
  const set = (fells, approved = false) => { Object.assign(page.woodland, { fells, approved }); page.render(); };
  assert.match(page.text(), /Rack 2 has no removals/);
  set(['MA-B-0013']);
  assert.match(page.text(), /Choose Approve.*then Execute/); // Rack 1 already has an executed release
  set(['MA-A-0200', 'MA-B-0013']);
  assert.match(page.text(), /Choose Approve.*then Execute/);
  set(['MA-A-0200']);
  assert.match(page.text(), /Rack 2 has no removals/);
  set(['MA-A-0200'], true);
  assert.match(page.text(), /Choose Edit plan/);
  set(['MA-A-0200', 'MA-B-0013'], true);
  assert.match(page.text(), /Choose Execute/);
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

test('Stage 2 with no Crop Tree can review existing crowns without a forced mark', async () => {
  const page = await start([], 'review', { lesson: STAGE_2 });
  assert.match(page.text(), /There are no marked Crop Trees/);
  assert.doesNotMatch(page.text(), /Press Tab to step/);
  page.woodland.crop = [page.first[0]];
  page.render();
  assert.equal(page.step(), 'review');
  assert.match(page.text(), /Tab visits the next marked tree/);
  assert.doesNotMatch(page.text(), /choose one now/);
});

test('2: a missing Habitat mark or too few Crop Trees closes the finish button until restored', async () => {
  const page = await start(passed('rack1-framework'), 'rack1-framework', { habitat: [] });
  assert.equal(page.step(), 'habitat');
  assert.equal(page.button('tutorial-half-done'), undefined);
  page.woodland.habitat = ['MA-A-0122'];
  for (const [count, id] of [[0, 'crop'], [1, 'solo-one'], [2, 'solo-two']]) {
    page.woodland.crop = page.first.slice(0, count);
    page.render();
    assert.equal(page.step(), id);
    assert.equal(page.button('tutorial-half-done'), undefined);
  }
  page.woodland.crop = page.first.slice(0, 3);
  page.render();
  assert.equal(page.step(), 'rack1-framework');
  assert.ok(page.button('tutorial-half-done'));
});

test('Stage 4 keeps the structure and closing comparisons open until the player finishes reading', async () => {
  for (const [id, control] of [['structure', 'pane-details'], ['closing', 'overhead']]) {
    const ids = STAGE_4.steps.map(item => item.id);
    const page = await start(ids.slice(0, ids.indexOf(id)), id, { lesson: STAGE_4 });
    assert.equal(page.step(), id);
    hooks.tutorialControl(control);
    page.render();
    assert.equal(page.step(), id);
    page.button('tutorial-continue').click();
    page.render();
    assert.equal(page.step(), ids[ids.indexOf(id) + 1]);
  }
});

test('4: History and structure belong to the independent review', () => {
  for (const lesson of [STAGE_1, STAGE_2, STAGE_3]) assert.doesNotMatch(words(lesson), /Open History/);
  assert.match(stepOf(STAGE_4, 'cycle-rhythm').how, /Open History/);
  assert.match(stepOf(STAGE_4, 'structure').how, /Details and Woodland structure/);
  assert.equal(stepOf(STAGE_4, 'closing').visit, 'closing');
});

const OLD = ['stand-metrics', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark', 'overhead-scan', 'draft-review',
  'rack2-thinning', 'thinning-execute', 'advance1', 'historyOpen', 'growthResponse'];
// [the card an older save was on, the card it opens on now]
const RESUME = [['stand-metrics', 'look-around'], ['crop', 'crop'], ['mark', 'mark'], ['habitat', 'habitat'],
  ['rack1-framework', 'rack1-framework'], ['walk-mark', 'walk-mark'], ['overhead-scan', 'rack-overview'], ['draft-review', 'rack-overview'],
  ['rack2-thinning', 'rack2-thinning'], ['thinning-execute', 'thinning-execute'], ['advance1', 'advance1'],
  ['historyOpen', null], ['growthResponse', null]];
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

test('A refused site can be revisited only with an empty plan and a fresh inspection after growth', async () => {
  const page = await start(['gap', 'inspect-gap'], 'choose-planting', { lesson: STAGE_3 });
  assert.equal(page.step(), 'choose-planting');
  assert.equal(page.button('tutorial-revisit'), undefined);
  state.plantResult = { refused: { kind: 'Plant', code: 'PlantTooCloseToAdult' } };
  page.render();
  const previous = page.button('tutorial-revisit');
  assert.ok(previous);
  page.woodland.fells = ['MA-A-0200'];
  page.render();
  assert.equal(page.button('tutorial-revisit'), undefined);
  previous.click();
  assert.equal(page.step(), 'choose-planting');
  page.woodland.fells = [];
  page.render();
  page.button('tutorial-revisit').click();
  page.render();
  assert.equal(page.step(), 'advance-regen');
  page.woodland.year = 12;
  page.render();
  assert.equal(page.step(), 'inspect-young-trees');
  assert.ok(page.button('tutorial-continue').disabled);
  state.lens = 'regeneration';
  state.cellDetail = { cohorts: [] };
  page.render();
  assert.equal(page.button('tutorial-continue').disabled, false);
});
