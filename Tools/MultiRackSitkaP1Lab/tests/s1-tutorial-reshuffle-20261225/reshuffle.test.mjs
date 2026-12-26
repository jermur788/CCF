// Scenario 1 tutorial reshuffle (2026-12-25): lesson data, the real runner in a small DOM stand-in, and the real stand scene.
// drive-reshuffle.mjs beside this file checks the same flow on the real page. Run from the lab:
//   node tests/s1-tutorial-reshuffle-20261225/reshuffle.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LESSON, WALK_OBJECTIVE } from '../../src/Ui/multi/tutorial/lessons/01-reading-releasing.js';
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
  const nodes = new Map();
  const memory = new Map([[STORAGE_KEY, JSON.stringify({ schemaVersion: 1, opening: 'guided', activeLessonId: LESSON.lessonId, simplifyOverride: false,
    lessons: { [LESSON.lessonId]: { completedStepIds, completed, activeStepId, baselines: {}, thenSnapshot: null } } })]]);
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
  Object.assign(state, { economyEnabled: false, economy: null, recipe: { presetId: null, ...LESSON.starter }, reviewPreview: null,
    extendTreatment: null, competition: null, scenes: {}, ecology: null, historyOpen: false, standInspection: null, batchResult: null });
  // Trees 1xx stand in the first half of Rack 1 and 2xx in the second.
  const trees = [30, 10].flatMap((zm, side) => Array.from({ length: 6 }, (_, i) => ({ treeId: 'MA-A-0' + (side + 1) + '0' + i, isLiving: true, zm })))
    .concat({ treeId: 'MA-A-0122', isLiving: true, zm: 30 });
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
      pending: woodland.approved ? [] : orders, approved: woodland.approved ? { orders } : null, events: [] };
    runner.tutorialAfterRender(state);
    for (let i = 0; i < 5 && frames.length; i++) frames.splice(0).forEach((run) => run());
  };
  hooks.renderAll = page.render;
  runner.initTutorial();
  page.render();
  return page;
}

// ---- Act 2: the split of the old Step 4 and older saves -------------------------------------------------------------------
test('the stand figures and Check my marks are two steps, and the Rack 2 walk follows the cut', () => {
  assert.deepEqual(ids, ['look-around', 'overhead-view', 'stand-metrics', 'check-marks', 'crop', 'mark', 'habitat', 'rack1-framework', 'walk-mark',
    'overhead-scan', 'draft-review', 'rack2-habitat', 'rack2-thinning', 'thinning-execute', 'rack2-walk', 'advance1', 'growthResponse']);
  const figures = stepOf('stand-metrics');
  const check = stepOf('check-marks');
  assert.match(figures.note, /Average DBH.*Basal Area/s);
  assert.equal(figures.checkMarks, undefined);
  assert.equal(figures.continueLabel, undefined);
  assert.equal(check.checkMarks, true);
  assert.match(check.note, /only here for the tutorial/);
  assert.doesNotMatch(check.note, /Average DBH|Basal Area/);
});

for (const [name, completed, active, options, expected] of [
  ['a new game', [], null, {}, 'look-around'],
  ['a save on the old combined card', ['look-around', 'overhead-view'], 'stand-metrics', {}, 'stand-metrics'],
  ['a save that had passed the old combined card', ['look-around', 'overhead-view', 'stand-metrics'], 'crop', {}, 'crop'],
  ['a save in the first half of Rack 1', ['look-around', 'overhead-view', 'stand-metrics', 'crop', 'mark', 'habitat'], 'rack1-framework', {}, 'rack1-framework'],
  ['a save on the old advance card, after the cut', [...ids.slice(0, ids.indexOf('rack2-walk')).filter((id) => id !== 'check-marks')], 'advance1', {}, 'advance1'],
]) {
  test('saved progress: ' + name + ' opens on ' + expected, async () => {
    const page = await start(completed, active, options);
    assert.equal(page.step(), expected);
  });
}

test('saved progress: a finished Stage 1 stays finished', async () => {
  const page = await start(ids.filter((id) => !['check-marks', 'rack2-walk'].includes(id)), null, { completed: true });
  assert.equal(page.entry().completed, true);
  assert.ok(['check-marks', 'rack2-walk'].every((id) => page.entry().completedStepIds.includes(id)));
});

// ---- Act 2: the first half card -------------------------------------------------------------------------------------------
test('the first half card: three sentences, the stem icons, and the finish button last', async () => {
  const step = stepOf('rack1-framework');
  assert.ok(step.note.match(/[.!?](\s|$)/g).length <= 3, step.note);
  assert.match(step.note, /one or two competitors/);
  const page = await start(passed('rack1-framework'), 'rack1-framework');
  const icons = findAll(document.getElementById('learn-step'), (node) => node.hasAttribute('data-tag-item')).map((node) => node.getAttribute('data-tag-item'));
  assert.deepEqual(icons, ['straight', 'sweep', 'coarse', 'forked', 'cavity']);
  assert.match(page.text(), /wolf tree/);
  const buttons = findAll(document.getElementById('learn-step'), (node) => node.tagName === 'BUTTON' && node.getAttribute('id')).map((node) => node.getAttribute('id'));
  assert.ok(buttons.indexOf('tutorial-half-done') > buttons.indexOf('tutorial-show-how'), buttons.join());
});

test('the stem icons on the card are ones the Tree tab really draws', () => {
  const key = src('map/map-key.js');
  for (const { key: name } of stepOf('rack1-framework').stemIcons.icons) assert.match(key, new RegExp("(^|[\\s{,'])" + name + "['\\s]*[:,]", 'm'), name);
});

// ---- one or two competitors for each Crop Tree -----------------------------------------------------------------------------
// Every string the player can read on the first-thinning steps, one by one and with its place in the lesson: note, how, why,
// the map and no-3D wordings, the "are you sure" notes, the shortcuts, the stem icons and the by-hand Rack 2 cards.
const DATA = /^(id|kind|spotlight|focusId|pane|whyTopic|howTopic|explainId|check|progress|starter|icons|iconKey)$/;
const strings = (value, place) => (typeof value === 'string' ? [[place, value]]
  : value && typeof value === 'object' ? Object.entries(value).filter(([key]) => !DATA.test(key)).flatMap(([key, item]) => strings(item, place + '.' + key)) : []);
const FIRST_THINNING = LESSON.steps.slice(0, ids.indexOf('rack2-walk') + 1);
// Guidance that says a Crop Tree needs no competitor chosen, or that only some Crop Trees do.
const NONE = /(already )?(has|have) (enough )?room|leave (its|their|the|those) (neighbours|competitors|rivals)|\bcrowded Crop Trees?\b|\b(fine|OK|okay|all right) (if|when|where)\b|\bno need\b|(needs?|choose|pick|mark|fell) (no|none|zero)\b|without (a |any )?(rival|competitor)/i;
const MANY = /\b(three|four|five|several|all|every|[3-9]) (of )?(its |their |the )?(direct |more )?(competitors|rivals)\b/i;
// A sentence that asks for competitors: a choosing word, then competitors or rivals. It has to say one or two.
const ASKS = /\b(pick|tick|choose|mark|select|fell|each( crowded)? Crop Tree has)\b[^.:]*\b(competitors?|rivals?)\b/i;
const ONE_OR_TWO = /\b(one|1) or (two|2)\b|^Choose one rival for a lighter release or two for a stronger one\.$/i;
// These name competitors without giving a number to choose.
const NOT_A_NUMBER = [
  'Tick #1 in Competitors and choose Add 1 to Fell plan.', // the guided first release, one tick at a time
  'If you chose a different Crop Tree, compare its own unshielded rivals.',
  'Look for gaps where no Crop Tree has been chosen, and for Crop Trees with no competitor marked.', // followed by "fix it now"
];
function numberFaults(place, text) {
  const faults = [];
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (NONE.test(sentence)) faults.push(place + ' suggests none: ' + sentence);
    if (MANY.test(sentence)) faults.push(place + ' suggests more than two: ' + sentence);
    if (ASKS.test(sentence) && !ONE_OR_TWO.test(sentence) && !NOT_A_NUMBER.includes(sentence)) faults.push(place + ' does not say one or two: ' + sentence);
  }
  return faults;
}

test('one or two competitors for each Crop Tree: no first-thinning text suggests none, only some, or more than two', () => {
  const all = [...FIRST_THINNING.flatMap((step) => strings(step, step.id)), ['WALK_OBJECTIVE.title', WALK_OBJECTIVE.title]];
  const places = all.map(([place]) => place);
  for (const place of ['rack1-framework.note', 'rack1-framework.how', 'rack1-framework.why', 'rack1-framework.confirmNoneNote', 'rack1-framework.stemIcons.text',
    'walk-mark.note', 'walk-mark.afterWalk.note', 'walk-mark.afterWalk.how', 'walk-mark.overhead.note', 'walk-mark.overhead.how', 'walk-mark.confirmNoneNote',
    'draft-review.note', 'rack2-thinning.whenNoSample.note', 'rack2-thinning.whenExtend.nothing.note', 'thinning-execute.whenRack2Dropped.note']) {
    assert.ok(places.includes(place), 'the test reads ' + place);
  }
  assert.deepEqual(all.flatMap(([place, text]) => numberFaults(place, text)), []);
  const said = Object.fromEntries(all);
  for (const place of ['rack1-framework.note', 'rack1-framework.how', 'rack1-framework.why', 'walk-mark.note', 'walk-mark.afterWalk.note', 'walk-mark.afterWalk.how',
    'walk-mark.overhead.note', 'walk-mark.overhead.how', 'draft-review.note', 'rack2-thinning.whenNoSample.note', 'WALK_OBJECTIVE.title']) {
    assert.match(said[place], /\bone or two (competitors|rivals)\b/, place);
  }
});

for (const count of [1, 2]) {
  test('one or two competitors for each Crop Tree: the card’s own line about ' + count + ' without a rival agrees, and nothing is enforced', () => {
    const line = CHROME.halfNoRival(count);
    assert.deepEqual(numberFaults('halfNoRival', line), []);
    assert.match(line, /You can pick one or two/);
    assert.doesNotMatch(line, /\b(must|need|should|wrong|missing)\b/i);
  });
}

for (const [name, id, options] of [['the first half', 'rack1-framework', { crop: ['MA-A-0100', 'MA-A-0101'] }],
  ['the second half, on the map', 'walk-mark', { desktop: false, crop: ['MA-A-0200', 'MA-A-0201'] }]]) {
  test('one or two competitors for each Crop Tree: the whole card of ' + name + ' agrees with its open hint, and can be finished as it is', async () => {
    const page = await start(passed(id), id, options);
    page.button('tutorial-show-how').click();
    page.render();
    const how = findAll(document.getElementById('learn-step'), (node) => node.getAttribute('id') === 'tutorial-how')[0];
    assert.equal(how.hidden, false);
    assert.match(textOf(how), /one or two (competitors|rivals)/);
    assert.match(page.text(), /2 Crop Trees have no rival to fell/);
    const paragraphs = findAll(document.getElementById('learn-step'), (node) => ['P', 'LI', 'TD'].includes(node.tagName)).map(textOf);
    assert.deepEqual(paragraphs.flatMap((text) => numberFaults(id, text.trim())), []);
    assert.notEqual(page.button('tutorial-half-done').disabled, true);
    page.button('tutorial-half-done').click();
    page.render();
    assert.notEqual(page.step(), id, 'two Crop Trees with no rival finish the half without a question');
  });
}

for (const id of ['look-around', 'stand-metrics', 'rack1-framework', 'walk-mark', 'overhead-scan', 'rack2-walk']) {
  test('Show me how on ' + id + ': the second press folds it, with aria-expanded to match', async () => {
    const page = await start(passed(id), id);
    assert.equal(page.step(), id);
    const now = () => [page.button('tutorial-show-how').getAttribute('aria-expanded'), page.button('tutorial-how')?.hidden ?? findAll(document.getElementById('learn-step'), (node) => node.getAttribute('id') === 'tutorial-how')[0].hidden];
    assert.deepEqual(now(), ['true', false]);
    for (const wanted of [['true', false], ['false', true], ['true', false]]) {
      page.button('tutorial-show-how').click();
      page.render();
      assert.deepEqual(now(), wanted);
      page.render();
      assert.deepEqual(now(), wanted, 'another plan revision preserves this choice');
    }
  });
}

// ---- Act 3: the walk step --------------------------------------------------------------------------------------------------
test('the 2D-only wording is for a page without the desktop app, and for nothing else', async () => {
  const offered = { walkUnavailable: hooks.walkUnavailable };
  try {
    hooks.walkUnavailable = () => true; // what walk.js reports for the rest of the session after one cancelled walk
    const withApp = await start(passed('walk-mark'), 'walk-mark');
    assert.match(withApp.text(), /Walk Rack 1 in 3D and finish the second half/);
    assert.doesNotMatch(withApp.text(), /Without a 3D walk/);
    assert.equal(withApp.button('tutorial-half-done'), undefined);
    assert.ok(withApp.button('tutorial-map-instead'));
    const browser = await start(passed('walk-mark'), 'walk-mark', { desktop: false });
    assert.match(browser.text(), /Without a 3D walk/);
    assert.ok(browser.button('tutorial-half-done'), 'the second half is open at once');
  } finally { Object.assign(hooks, offered); }
});

const WALKS = [
  ['returned with marks in the second half', 'returned', ['MA-A-0200'], 'overhead-scan'],
  ['returned with marks in the first half only', 'returned', ['MA-A-0104'], 'open'],
  ['returned with no marks', 'returned', [], 'open'],
  ['stopped responding after marking there', 'expired', ['MA-A-0200'], 'open'],
  ['cancelled with nothing marked', 'cancelled', [], 'asks again'],
  ['stopped responding with nothing marked', 'expired', [], 'asks again'],
];
for (const [name, outcome, marks, expected] of WALKS) {
  test('the second-half walk ' + name + ': ' + expected, async () => {
    const page = await start(passed('walk-mark'), 'walk-mark', { crop: ['MA-A-0100'] });
    page.woodland.crop.push(...marks);
    page.render();
    assert.equal(page.step(), 'walk-mark', 'marks alone never end the half');
    hooks.walkFinished({ rackIndex: 0, state: outcome });
    page.render();
    if (expected === 'overhead-scan') { assert.equal(page.step(), 'overhead-scan'); return; }
    assert.equal(page.step(), 'walk-mark');
    assert.equal(Boolean(page.button('tutorial-half-done')), expected === 'open');
    if (expected !== 'open') {
      assert.match(page.text(), /Choose Walk This Rack in 3D/);
      page.button('tutorial-map-instead').click();
      page.render();
    }
    page.button('tutorial-half-done').click();
    page.render();
    assert.equal(page.step(), 'overhead-scan', 'and the map route goes on from there');
  });
}

test('a walk of the other rack, or on another card, moves nothing', async () => {
  const half = await start(passed('walk-mark'), 'walk-mark');
  hooks.walkFinished({ rackIndex: 1, state: 'returned' });
  half.render();
  assert.equal(half.step(), 'walk-mark');
  assert.equal(half.button('tutorial-half-done'), undefined);
  const review = await start(passed('draft-review'), 'draft-review');
  hooks.walkFinished({ rackIndex: 0, state: 'returned' });
  review.render();
  assert.equal(review.step(), 'draft-review');
});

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

// ---- Act 4: the Rack 2 walk ------------------------------------------------------------------------------------------------
test('the Rack 2 walk: a finished walk goes on, a cancelled one stays, and Continue always works', async () => {
  for (const [outcome, desktop, expected] of [['returned', true, 'advance1'], ['cancelled', true, 'rack2-walk'], [null, false, 'rack2-walk']]) {
    const page = await start(passed('rack2-walk'), 'rack2-walk', { desktop });
    assert.match(page.text(), desktop ? /then choose Walk This Rack in 3D/ : /needs the desktop app/);
    if (outcome) hooks.walkFinished({ rackIndex: 1, state: outcome });
    page.render();
    assert.equal(page.step(), expected);
    if (expected === 'rack2-walk') {
      page.button('tutorial-continue').click();
      page.render();
      assert.equal(page.step(), 'advance1');
    }
  }
});

test('advance1 warns for pending work only, including non-felling orders', async () => {
  const page = await start(passed('advance1'), 'advance1');
  const warns = () => /Unapproved draft marks won’t be cut.*approve and execute.*clear/.test(page.text());
  assert.equal(warns(), false);
  page.woodland.fells.push('MA-A-0101');
  page.render();
  assert.ok(warns());
  page.woodland.approved = true;
  page.render();
  assert.equal(warns(), false);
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
  assert.match(stepOf('habitat').note, /dashed green ring.*unbroken double ring/s);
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
