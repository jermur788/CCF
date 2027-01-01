// Scenario 1 tutorial reshuffle (2026-12-25): lesson data, the real runner in a small DOM stand-in, and the real stand scene.
// drive-reshuffle.mjs beside this file checks the same flow on the real page. Run from the lab:
//   node tests/s1-tutorial-reshuffle-20261225/reshuffle.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LESSON, WALK_OBJECTIVE } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
import { LESSON as TIMBER, S2_MIXED_SPECIES } from '../../src/Ui/multi/tutorial/lessons/03-timber-habitat.js';
import { CHROME } from '../../src/Ui/multi/tutorial/curriculum.js';
import { captureBaseline, secondHalfMarksSince } from '../../src/Ui/multi/tutorial/checks.js';
import * as g from '../../src/Ui/multi/map/view25d/geometry.js';
import { hooks, state } from '../../src/Ui/multi/store.js';

const prim = g.createSharedPrimitives();
const src = (path) => readFileSync(new URL('../../src/Ui/multi/' + path, import.meta.url), 'utf8');
const STORAGE_KEY = 'ccf.multi.tutorial.v1';
const ids = LESSON.steps.map((step) => step.id);
const stepOf = (id) => LESSON.steps.find((step) => step.id === id);
const passed = (id) => ids.slice(0, ids.indexOf(id));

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
async function start(completedStepIds, activeStepId, { desktop = true, completed = false, crop = [], habitat = ['MA-A-0122'], fells = [] } = {}) {
  // Returning players have the opening designations and the linked rival in their plan.
  const marked = completedStepIds.includes('mark');
  const baselines = marked ? { crop: { sessionId: 's', workRevision: 0,
    rack1ReleaseLinks: [['MA-A-0205', 'MA-A-0101']] } } : {};
  if (marked) {
    if (!crop.length) crop = ['MA-A-0101', 'MA-A-0102', 'MA-A-0103'];
    if (!fells.length) fells = ['MA-A-0205'];
  }
  const nodes = new Map();
  const memory = new Map([[STORAGE_KEY, JSON.stringify({ schemaVersion: 1, opening: 'guided', activeLessonId: LESSON.lessonId, simplifyOverride: false,
    lessons: { [LESSON.lessonId]: { completedStepIds, completed, activeStepId, baselines, thenSnapshot: null } } })]]);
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
  const runner = await import('../../src/Ui/multi/tutorial/runner.js?reshuffle=' + runs++);
  Object.assign(state, { woodlandChosen: true, scenarioOneWoodland: true, areaId: 'MA-A', economyEnabled: false, economy: null, recipe: { presetId: null, ...LESSON.starter }, reviewPreview: null,
    extendTreatment: null, competition: null, scenes: {}, ecology: null, historyOpen: false, standInspection: null, batchResult: null });
  // Trees 1xx stand in the first half of Rack 1 and 2xx in the second.
  const trees = [30, 10].flatMap((zm, side) => Array.from({ length: 6 }, (_, i) => ({ treeId: 'MA-A-0' + (side + 1) + '0' + i, isLiving: true, zm })))
    .concat({ treeId: 'MA-A-0122', isLiving: true, zm: 30 });
  const executed = completedStepIds.includes('thinning-execute');
  if (executed) fells = [];
  const woodland = { crop: [...crop], habitat: [...habitat], fells: [...fells], approved: false };
  const page = { runner, woodland, text: () => textOf(byId('learn-step')),
    button: (id) => findAll(byId('learn-step'), (node) => node.getAttribute('id') === id)[0],
    step: () => findAll(byId('learn-step'), (node) => node.hasAttribute('data-tutorial-step-id'))[0]?.getAttribute('data-tutorial-step-id') ?? null,
    entry: () => JSON.parse(memory.get(STORAGE_KEY)).lessons[LESSON.lessonId] };
  let revision = 0;
  page.render = () => {
    const orders = woodland.fells.map((treeId) => ({ areaId: treeId.slice(0, 4), treeId, kind: 'Fell' }));
    state.view = { sessionId: 's', planStateRevision: revision++, experiment: { experimentId: 'starter', manifestContentHash: 'h' },
      source: { ecologicalYear: 0, annualRevision: 1, workRevision: 1, areaIds: 'MA-A,MA-B' },
      areas: [{ areaId: 'MA-A', cropTreeIds: [...woodland.crop], habitatTreeIds: [...woodland.habitat], trees },
        { areaId: 'MA-B', cropTreeIds: [], habitatTreeIds: [], trees: [{ treeId: 'MA-B-0013', isLiving: true, zm: 12 }] }],
      woodlandSummary: { cropTreeCount: woodland.crop.length, habitatTreeCount: woodland.habitat.length, basalAreaM2PerHa: 44, averageDbhCm: 21, livingCount: 288 },
      pending: woodland.approved ? [] : orders, approved: woodland.approved ? { orders } : null, events: executed ? [{ workRevision: 1,
        areas: ['MA-A', 'MA-B'].map(areaId => ({ areaId, fells: [{ treeId: areaId + '-0205' }] })) }] : [] };
    runner.tutorialAfterRender(state);
    for (let i = 0; i < 5 && frames.length; i++) frames.splice(0).forEach((run) => run());
  };
  hooks.renderAll = page.render;
  runner.initTutorial();
  page.render();
  return page;
}

test('the first thinning has two reviewed halves and goes straight from execution to the year choice', () => {
  assert.deepEqual(ids, ['look-around', 'crop', 'mark', 'habitat', 'solo-one', 'solo-two', 'marks-above', 'competitor-icons',
    'rack1-framework', 'walk-mark', 'rack-overview', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'advance1']);
  assert.deepEqual(LESSON.steps.filter(step => step.confirmWhenReady).map(step => step.id), ['rack1-framework', 'walk-mark']);
  assert.ok(!WALK_OBJECTIVE.completeAt);
});

test('review spacing and protected habitat before introducing Extend for Rack 2', () => {
  assert.doesNotMatch(JSON.stringify(LESSON.steps.slice(0, ids.indexOf('rack2-thinning'))), /Extend Treatment|Extend tab/);
  const walk = stepOf('walk-mark');
  assert.match(walk.how, /3D.*second half of Rack 1/);
  assert.equal(walk.how, "Return to the 3D woodland to finish marking the second half of Rack 1. After that, you'll use the Extend tool to carry your Rack 1 treatment straight over to Rack 2.");
  for (const copy of [walk.afterWalk.how, walk.overhead.note])
    assert.match(copy, /5–7 m.*Habitat Tree.*protected.*Work Plan.*Basal area.*both racks.*15–20%.*guide/);
  assert.match(stepOf('rack-overview').how, /side by side.*marks you made in Rack 1/);
  assert.match(stepOf('rack2-thinning').how, /Extend Treatment.*suggest.*larger stands.*saves.*Apply Marks/);
});

test('timber and habitat prompts use plain tree words', () => {
  const prompts = [...TIMBER.steps, ...S2_MIXED_SPECIES.steps].map(step => step.prompt).join(' ');
  assert.doesNotMatch(prompts, /\bstems?\b/i);
  assert.match(prompts, /felled trunk.*tree worth keeping.*trees that could shelter/);
});

for (const [name, completed, active, options, expected] of [
  ['a new game', [], null, {}, 'look-around'],
  ['a save on the old combined card', ['look-around', 'overhead-view'], 'stand-metrics', {}, 'crop'],
  ['a save that had passed the old combined card', ['look-around', 'overhead-view', 'stand-metrics'], 'crop', {}, 'crop'],
  ['a save in the first half of Rack 1', ['look-around', 'overhead-view', 'stand-metrics', 'crop', 'mark', 'habitat'], 'rack1-framework', {}, 'rack1-framework'],
  ['a save on the old advance card, after the cut', [...ids.slice(0, ids.indexOf('advance1')).filter((id) => id !== 'check-marks')], 'advance1', {}, 'advance1'],
]) {
  test('saved progress: ' + name + ' opens on ' + expected, async () => {
    const page = await start(completed, active, options);
    assert.equal(page.step(), expected);
  });
}

test('saved progress: a finished Stage 1 stays finished', async () => {
  const page = await start(ids.filter((id) => !['check-marks', 'rack2-walk'].includes(id)), null, { completed: true });
  assert.equal(page.entry().completed, true);
  assert.equal(page.step(), null);
  assert.equal(page.entry().completedStepIds.includes('check-marks'), false);
});

for (const id of ['look-around', 'crop', 'marks-above', 'competitor-icons', 'rack1-framework', 'walk-mark', 'rack-overview', 'advance1']) {
  test(id + ' has plain inline instructions with only Why folded', async () => {
    const page = await start(passed(id), id);
    assert.equal(page.button('tutorial-show-how'), undefined);
    const card = document.getElementById('learn-step');
    const details = findAll(card, node => node.tagName === 'DETAILS');
    const hasWhy = ['look-around', 'crop', 'rack1-framework'].includes(id);
    assert.equal(details.length, hasWhy ? 1 : 0);
    if (hasWhy) {
      assert.equal(details[0].open, false);
      assert.match(textOf(details[0]), /Why does this matter/);
    }
    assert.doesNotMatch(page.text(), /Show me how|Hide instructions/);
    assert.ok(textOf(page.button('tutorial-how')).trim());
    if (id === 'marks-above') {
      assert.doesNotMatch(page.text(), /R1-\d+/);
      assert.match(page.text(), /Double gold rings.*double green rings.*Dashed amber rings.*Click any marked tree/);
    }
  });
}

for (const [outcome, rackIndex, stage, ready] of [
  ['returned', 0, 'replicate', true], ['cancelled', 0, 'replicate', false], ['expired', 0, 'replicate', false],
  ['returned', 1, 'replicate', false], ['returned', 0, null, false], ['returned', 0, 'pocket', false],
]) {
  test('second half ' + outcome + ' in rack ' + (rackIndex + 1) + ' for ' + stage, async () => {
    const page = await start(passed('walk-mark'), 'walk-mark');
    assert.equal(page.runner.tutorialRack1Half(), 'none');
    hooks.walkFinished({ rackIndex, state: outcome }, stage);
    page.render();
    assert.equal(page.step(), 'walk-mark');
    assert.equal(page.runner.tutorialRack1Half(), ready ? 'second' : 'none');
    assert.equal(!!page.button('tutorial-half-done'), ready);
    if (ready) {
      page.button('tutorial-half-done').click();
      page.render();
      assert.equal(page.step(), 'rack-overview');
      assert.equal(page.runner.tutorialRack1Half(), null);
      page.button('tutorial-continue').click();
      page.render();
      assert.equal(page.step(), 'rack2-habitat');
    }
  });
}

for (const id of ['rack1-framework', 'walk-mark']) {
  test(id + ' in a browser accepts a deliberate finish without new rival orders', async () => {
    const page = await start(passed(id), id, { desktop: false, crop: ['MA-A-0101', 'MA-A-0102', 'MA-A-0202'] });
    assert.match(page.text(), /Show Crop Candidates/);
    assert.doesNotMatch(page.text(), /Walk This Rack in 3D/);
    assert.equal(page.step(), id);
    assert.equal(page.runner.tutorialRack1Half(), id === 'walk-mark' ? 'second' : 'first');
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), ids[ids.indexOf(id) + 1]);
  });
}

test('secondHalfMarksSince counts only new marks in the second half, and nothing without a baseline', async () => {
  const trees = [{ treeId: 'a1', zm: 30 }, { treeId: 'a2', zm: 10 }, { treeId: 'a3', zm: 5 }, { treeId: 'a4', zm: 12 }];
  const view = (crop, fells) => ({ sessionId: 's', source: { areaIds: 'A,B' }, areas: [{ areaId: 'A', cropTreeIds: crop, habitatTreeIds: [], trees }, { areaId: 'B', cropTreeIds: [], habitatTreeIds: [], trees: [] }],
    pending: fells.map((treeId) => ({ areaId: 'A', treeId, kind: 'Fell' })), approved: null, events: [] });
  const before = captureBaseline({ view: view(['a4'], []) }, 'walk-mark');
  assert.equal(secondHalfMarksSince(view(['a4'], []), before), 0);
  assert.equal(secondHalfMarksSince(view(['a4', 'a1'], []), before), 0);
  assert.equal(secondHalfMarksSince(view(['a4', 'a1', 'a2'], ['a3']), before), 2);
  assert.equal(secondHalfMarksSince(view(['a2'], []), null), 0);
});

for (const desktop of [true, false]) {
  test('a retired Rack 2 visit resumes at the year choice, desktop=' + desktop, async () => {
    const page = await start(passed('advance1'), 'rack2-walk', { desktop });
    assert.equal(page.step(), 'advance1');
    assert.equal(page.runner.scenarioWalkStage(1), null);
  });
}

test('advance1 distinguishes approved work from pending orders, including non-felling orders', async () => {
  const page = await start(passed('advance1'), 'advance1');
  const warns = () => /Unapproved draft marks won’t be cut.*approve and execute.*clear/.test(page.text());
  assert.equal(warns(), false);
  page.woodland.fells.push('MA-A-0101');
  page.render();
  assert.ok(warns());
  page.woodland.approved = true;
  page.render();
  assert.equal(warns(), false);
  assert.match(page.text(), /Work is approved.*Execute or Cancel approved plan/);
  page.woodland.approved = false;
  page.woodland.fells = [];
  state.ecology = { pendingPlanting: [{}] };
  page.render();
  assert.ok(warns());
  state.ecology = null;
  page.render();
  assert.equal(warns(), false);
});

// ---- Habitat rings ----------------------------------------------------------------------------------------------------------
test('on the stand, a designated Habitat Tree has an unbroken double ring and an H; a suggested one a single dashed ring', () => {
  delete globalThis.document; // the stand-in above has no canvas; without a document the scene builds without textures
  const tree = (id, x, z, extra = {}) => ({ treeId: id, label: 'R1-' + id.slice(-2), speciesLabel: 'Sitka spruce', u: x, v: 40 - z, xM: x, zM: z, radiusM: 2,
    heightM: 16, dbhCm: 28, crownBaseM: 6, status: 'Living', isCrop: false, isHabitat: false, speciesId: 'sitka-spruce', prunePlanState: null, ...extra });
  const area = { areaId: 'A', extent: { minXM: 0, minZM: 0, sideM: 40 }, polygon: [{ xm: 0, zm: 0 }, { xm: 40, zm: 0 }, { xm: 40, zm: 40 }, { xm: 0, zm: 40 }],
    groundElevations: [], items: [tree('A-01', 20, 20, { isHabitat: true }), tree('A-02', 12, 20)] };
  const built = g.buildStandScene({ areaId: 'A', visibleAreas: [area], selection: { kind: null, areaId: 'A', id: null }, mapMode: 'tree', draftIds: [], competition: null,
    overlay: 'off', spotPreviewRadiusM: .5, candidateHalos: { crop: [], habitat: [{ areaId: 'A', treeId: 'A-02' }] } }, prim);
  const layer = (name) => built.rootGroup.children.find((node) => node.name === name);
  const designated = layer('mg-habitat-ring');
  const suggested = layer('mg-candidate-habitat-halo');
  assert.equal(designated.geometry, prim.geometries.unitCropRing, 'the double ring the Crop Tree mark uses');
  assert.equal(suggested.geometry, prim.geometries.unitDashedRing);
  assert.equal(designated.count, 1);
  assert.equal(suggested.count, 1);
  assert.deepEqual(built.management.habitat.map((entry) => entry.treeId), ['A-01']);
});

test('the map key and the Overlays switch describe the same two rings', () => {
  const key = src('map/map-key.js');
  assert.match(key, /name: 'Retained Habitat Tree · H'[^\n]*description: 'Double green ring \+ white H on a dark disc · you designated it'/);
  assert.match(key, /name: 'Habitat candidate'[^\n]*description: 'Dashed green ring, no letter/);
  assert.match(stepOf('habitat').how, /dashed green ring.*unbroken double ring/s);
  assert.match(src('multi.css'), /\.legend-candidate-ring\.is-habitat \{[^}]*stroke-dasharray/);
  assert.match(src('multi.css'), /\.ov-pop \.cand-habitat \.pop-switch-text::before \{[^}]*dashed/);
});

test('the suggested rings stay up while the lists are read again after a mark, but never outlive a refusal or the woodland', () => {
  const main = src('main.js');
  const cut = (name) => { const a = main.indexOf('\n  function ' + name + '('); return main.slice(a, main.indexOf('\n  }\n', a) + 4); };
  const make = new Function('state', 'rootKey', 'lastCandidateLists', cut('currentCandidates') + cut('candidatesToDraw') + '\nreturn candidatesToDraw;');
  const last = { sessionId: 's', crop: ['c'], habitat: ['h'] };
  const draw = (candidates, sessionId = 's') => make({ candidates, view: { sessionId } }, () => 'now', last)();
  const ready = { key: 'now', crop: [], habitat: ['new'] };
  assert.equal(draw(ready), ready);
  assert.equal(draw({ key: 'now', pending: true }), last, 'while the read is on its way');
  assert.equal(draw({ key: 'before', crop: [], habitat: [] }), last, 'before it has been asked for');
  assert.equal(draw({ key: 'now', refusal: 'no' }), null);
  assert.equal(draw({ key: 'now', pending: true }, 'another'), null);
  assert.match(cut('candidateHaloLists'), /: candidatesToDraw\(\);/);
});
