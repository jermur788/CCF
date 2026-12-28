// Stage 4 targeted unit tests: open playtest access, Scenario 2 v2 identity & v1 compatibility,
// Scenario 2 guided lessons (copy, checks, runner pause/resume/reload/non-hillside), thin display readouts, and CSP hygiene.
// Plain Node, no packages. Run from repo root or Tools/MultiRackSitkaP1Lab:
//   node Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/stage4-scenario2-ui.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const multiRoot = new URL('../../src/Ui/multi/', import.meta.url);
const srcOf = (rel) => readFileSync(new URL(rel, multiRoot), 'utf8');

class FakeNode {
  constructor(tag) {
    this.tag = tag;
    this.dataset = {};
    this.children = [];
    this.attrs = {};
    this.style = {};
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.open = false;
    this.className = '';
    this.ownText = '';
    this.handlers = {};
    this.scrollTop = 0;
  }
  get textContent() {
    return this.ownText + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join('');
  }
  get childNodes() { return this.children; }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get innerText() { return this.textContent; }
  append(...items) { this.children.push(...items.filter((x) => x !== null && x !== undefined)); }
  replaceChildren(...items) { this.ownText = ''; this.children = items.filter((x) => x !== null && x !== undefined); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null; }
  hasAttribute(k) { return Object.hasOwn(this.attrs, k); }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  click() { for (const fn of this.handlers.click || []) fn({ target: this, currentTarget: this, preventDefault() {} }); }
  focus() {}
  closest() { return null; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  get classList() {
    return {
      add: () => {},
      remove: () => {},
      toggle: () => {},
      contains: () => false,
    };
  }
}

function findAll(node, pred, out = []) {
  if (!node || typeof node === 'string') return out;
  if (pred(node)) out.push(node);
  for (const child of node.children || []) findAll(child, pred, out);
  return out;
}

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
    map,
  };
}

const handles = new Map();
const handle = (id) => {
  if (!handles.has(id)) handles.set(id, new FakeNode('div'));
  return handles.get(id);
};

globalThis.Node = FakeNode;
const storage = makeStorage();
globalThis.window = {
  localStorage: storage,
  location: { search: '' },
  innerWidth: 1920,
  innerHeight: 1080,
  setTimeout: (fn) => { fn(); return 0; },
  clearTimeout: () => {},
  requestAnimationFrame: () => 0,
};
globalThis.localStorage = storage;
globalThis.document = {
  getElementById: (id) => handle(id),
  createElement: (tag) => new FakeNode(tag),
  createElementNS: (_ns, tag) => new FakeNode(tag),
  documentElement: new FakeNode('html'),
  body: new FakeNode('body'),
  activeElement: null,
  querySelector: () => null,
  querySelectorAll: () => [],
};

const store = await import(new URL('store.js', multiRoot).href);
const api = await import(new URL('api.js', multiRoot).href);
const curriculum = await import(new URL('tutorial/curriculum.js', multiRoot).href);
const checks = await import(new URL('tutorial/checks.js', multiRoot).href);
const persistence = await import(new URL('tutorial/persistence.js', multiRoot).href);
const lessons03 = await import(new URL('tutorial/lessons/03-timber-habitat.js', multiRoot).href);
const workPlan = await import(new URL('panels/work-plan.js', multiRoot).href);
const extractionRack = await import(new URL('panels/extraction-rack.js', multiRoot).href);
const inspector = await import(new URL('panels/inspector.js', multiRoot).href);
const interactive = await import(new URL('modes/interactive.js', multiRoot).href);
const runner = await import(new URL('tutorial/runner.js', multiRoot).href);

const {
  DEMO1_BUILDER_TESTING_UNLOCK, DEMO1_UNLOCK_STORAGE_KEY, SCENARIO_TWO_PRESET_ID, SCENARIO_TWO_PRESET_IDS,
  builderUnlockState, currentScenarioTwo, hooks, isScenarioTwoPresetId, isScenarioTwoWoodland, readBuilderUnlocked, recordBuilderUnlock,
  resetSessionUiState, scenarioTwoGroundCellAt, state,
} = store;

const S2_LESSONS = [lessons03.S2_HILLSIDE_GROUND, lessons03.S2_MIXED_SPECIES, lessons03.S2_TIMBER_QUOTES_EXTEND];

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log('PASS ' + name);
  } catch (err) {
    failed += 1;
    console.log('FAIL ' + name + ' — ' + String(err && err.stack ? err.stack : err).split('\n').slice(0, 5).join('\n  '));
  }
}

// ---- T1: Immediate open playtest access (fresh profile + earned unlock preserved) ------------------------------------------
await check('T1-01 fresh profile unlocks Woodland Builder and Scenario 2 with no Scenario 1 completion and no URL param', () => {
  assert.equal(DEMO1_BUILDER_TESTING_UNLOCK, true);
  const fresh = makeStorage();
  const stateFresh = builderUnlockState(fresh);
  assert.equal(stateFresh.unlocked, true, 'Woodland Builder unlocked on fresh profile');
  assert.equal(stateFresh.earned, false, 'not falsely marked earned');
  assert.equal(curriculum.SCENARIOS.find((s) => s.scenarioId === 'scenario-2').status, 'live', 'Scenario 2 live');
  assert.equal(curriculum.SCENARIOS.find((s) => s.scenarioId === 'scenario-1').status, 'live', 'Scenario 1 live');
  for (const l of S2_LESSONS) assert.equal(curriculum.isStartable(l), true, l.lessonId + ' startable');
});

await check('T1-02 players who earned the old Woodland Builder unlock keep earned=true and storage untouched', () => {
  const earned = makeStorage();
  assert.equal(recordBuilderUnlock(earned), true);
  assert.equal(readBuilderUnlocked(earned), true);
  assert.deepEqual({ ...builderUnlockState(earned) }, { unlocked: true, earned: true, testing: false });
  assert.equal(earned.getItem(DEMO1_UNLOCK_STORAGE_KEY), 'scenario-1-complete');
});

await check('T1-03 untrue lock text removed from menu, builder dialog, curriculum and Stage 5 completion', () => {
  const html = srcOf('multi.html');
  const main = srcOf('main.js');
  const woodland = srcOf('dialogs/woodland.js');
  const stage5 = srcOf('tutorial/lessons/02-next-generation.js');
  assert.ok(!/Locked until Scenario 1 is complete/.test(html), 'no old lock sr-only text in multi.html');
  assert.ok(!/no tutorial/.test(html), 'Scenario 2 start button no longer says no tutorial');
  assert.ok(!/Finish Scenario 1 once to unlock for good/.test(main), 'no old lock prompt in main.js');
  assert.ok(!/Unlocked for owner testing/.test(woodland), 'no owner testing chip text');
  assert.ok(!/Scenarios 2 and 3 are planned/.test(stage5), 'Stage 5 no longer says Scenario 2 is planned');
  assert.ok(!/Planned—not available yet/.test(curriculum.CHROME.scenarios['scenario-2'].note), 'Scenario 2 menu note is live');
});

// ---- T2: Single Scenario 2 classifier and v2 launch with v1 compatibility --------------------------------------------------
await check('T2-01 SCENARIO_TWO_PRESET_ID is v2; single classifier accepts both v2 and v1 and rejects others', () => {
  assert.equal(SCENARIO_TWO_PRESET_ID, 'working-mixed-forest-v2');
  assert.deepEqual([...SCENARIO_TWO_PRESET_IDS], ['working-mixed-forest-v2', 'working-mixed-forest-v1']);
  assert.equal(isScenarioTwoPresetId('working-mixed-forest-v2'), true);
  assert.equal(isScenarioTwoPresetId('working-mixed-forest-v1'), true);
  for (const other of [null, undefined, '', 'fm-064-pure-sitka-v1', 'working-mixed-forest-v3']) {
    assert.equal(isScenarioTwoPresetId(other), false, 'rejects ' + String(other));
  }
  state.view = { sessionId: 's-1', source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0 }, planStateRevision: 0 };
  state.recipe = { presetId: 'working-mixed-forest-v2' };
  assert.equal(isScenarioTwoWoodland(), true, 'v2 open woodland is Scenario 2');
  state.recipe = { presetId: 'working-mixed-forest-v1' };
  assert.equal(isScenarioTwoWoodland(), true, 'v1 open woodland / save is still Scenario 2');
  state.recipe = { presetId: null };
  assert.equal(isScenarioTwoWoodland(), false, 'Scenario 1 starter is not Scenario 2');
  assert.equal(isScenarioTwoWoodland({ presetId: 'working-mixed-forest-v1' }), true, 'recipe overload accepts v1');
  assert.equal(isScenarioTwoWoodland({ presetId: 'working-mixed-forest-v2' }), true, 'recipe overload accepts v2');
});

await check('T2-02 Scenario 2 entry points launch working-mixed-forest-v2 and runner uses shared classifier', () => {
  const rackJs = srcOf('panels/extraction-rack.js');
  const woodlandJs = srcOf('dialogs/woodland.js');
  const runnerJs = srcOf('tutorial/runner.js');
  assert.match(rackJs, /choice:\s*'scenario-2',\s*presetId:\s*SCENARIO_TWO_PRESET_ID/, 'startScenarioTwo sends v2 presetId');
  assert.match(woodlandJs, /presetId:\s*SCENARIO_TWO_PRESET_ID/, 'woodland picker uses SCENARIO_TWO_PRESET_ID');
  assert.match(woodlandJs, /isScenarioTwoPresetId\(presetId\)/, 'woodland picker uses shared classifier');
  assert.match(runnerJs, /return isScenarioTwoWoodland\(st\.recipe\);/, 'runner uses shared classifier');
  assert.ok(!/working-mixed-forest-v1/.test(rackJs + woodlandJs + runnerJs), 'no hardcoded v1 string outside store.js');
});

// ---- T3: Guided lessons for Scenario 2 -------------------------------------------------------------------------------------
await check('T3-01 three Scenario 2 lessons cover uneven ground, conifers vs broadleaves, and quotes/comparable racks', () => {
  assert.deepEqual(curriculum.lessonsOfScenario('scenario-2'), S2_LESSONS);
  const fullText = (l) => [l.title, l.blurb, l.intro, l.completion?.note || '', ...l.steps.flatMap((s) => [s.title || '', s.prompt, s.note, s.how, s.why])].join(' ');
  const gText = fullText(lessons03.S2_HILLSIDE_GROUND);
  assert.ok(/drier.*ridge/i.test(gText) && /moister.*lower slope/i.test(gText), 'Lesson 1 teaches ridge vs lower slope');
  assert.ok(/contour/i.test(gText) && /hide or show|off.*on/i.test(gText), 'Lesson 1 teaches contours toggle');
  assert.ok(/extraction rack/i.test(gText) && /slope/i.test(gText), 'Lesson 1 teaches extraction racks on slope');
  assert.ok(/made-up.*not a surveyed Irish site/i.test(gText), 'Lesson 1 states made-up woodland honestly');

  const mText = fullText(lessons03.S2_MIXED_SPECIES);
  for (const sp of ['Sitka spruce', 'Scots pine', 'sessile oak', 'European beech']) {
    assert.ok(new RegExp(sp, 'i').test(mText), 'Lesson 2 names ' + sp);
  }
  assert.ok(/faster/i.test(mText) && /slower/i.test(mText), 'Lesson 2 compares growth pace');
  assert.ok(/on average/i.test(lessons03.S2_MIXED_SPECIES.intro), 'Lesson 2 intro qualifies age-30 height comparison as on average');

  const qText = fullText(lessons03.S2_TIMBER_QUOTES_EXTEND);
  assert.ok(/Sell & Extract/.test(qText) && /Keep for Own Use/.test(qText) && /Leave as Fallen Deadwood/.test(qText), 'Lesson 3 names destinations');
  assert.ok(/€2,500 minimum/.test(qText) && /quote/i.test(qText), 'Lesson 3 teaches contractor quote and floor');
  assert.ok(/comparable racks/i.test(qText) && /Extend Treatment/.test(qText), 'Lesson 3 teaches comparable racks');
  const s3Approve = lessons03.S2_TIMBER_QUOTES_EXTEND.steps.find((s) => s.id === 's2-review-quote-approve');
  assert.ok(s3Approve && s3Approve.whenPlanApproved && /Edit plan|Cancel approved plan/.test(s3Approve.whenPlanApproved.note + ' ' + s3Approve.whenPlanApproved.how),
    'Lesson 3 Step 3 explains how to change an already approved plan with no Fell order');
  assert.ok(/Fell this tree|Add to Fell plan/.test(s3Approve.note + ' ' + s3Approve.how),
    'Lesson 3 Step 3 tells direct starters how to queue a Fell order');
  const s2Stage = lessons03.S2_MIXED_SPECIES.steps.find((s) => s.id === 's2-stage-release');
  assert.ok(s2Stage && s2Stage.whenPlanApproved && /Edit plan|Cancel approved plan/.test(s2Stage.whenPlanApproved.note + ' ' + s2Stage.whenPlanApproved.how),
    'Lesson 2 Step 3 handles an already approved plan');

  const allCopy = S2_LESSONS.map(fullText).join(' ');
  assert.ok(!/clear-?fell/i.test(allCopy), 'never offers clearfelling');
  assert.ok(!/\blanes?\b/i.test(allCopy), 'always says rack / extraction rack, never lane');
  assert.ok(!/permanent/i.test(allCopy), 'no permanent wording');
  assert.ok(/no single right/i.test(allCopy), 'never grades against one right thinning cut');
  for (const l of S2_LESSONS) {
    for (const s of l.steps) {
      assert.ok(s.prompt.length > 0 && s.prompt.length <= 55, l.lessonId + '/' + s.id + ' prompt <= 55 chars');
    }
  }
});

await check('T3-02 Scenario 2 action checks require every individual engine fact (v2 & Money kept on) and fail closed', () => {
  const bind = (spec, lesson) => (Array.isArray(spec.all) ? { all: spec.all.map((p) => bind(p, lesson)) }
    : spec.id === 'woodlandIsStarter' ? { id: spec.id, params: { starter: lesson.starter } } : spec);

  const v2Snap = (over = {}) => {
    const { view: viewOver, stage4: stage4Over, ...rest } = over;
    const baseView = {
      sessionId: 's-hill',
      planStateRevision: 1,
      source: { ecologicalYear: 1, annualRevision: 1, workRevision: 2, areaIds: 'MA-A,MA-B,MA-C' },
      areas: [{ areaId: 'MA-A', cropTreeIds: ['MA-A-0001', 'MA-A-0003'], habitatTreeIds: [], trees: [] }],
      woodlandSummary: { cropTreeCount: 2, basalAreaM2PerHa: 42 },
      pending: [{ areaId: 'MA-A', treeId: 'MA-A-0002' }],
      approved: { orders: [{ areaId: 'MA-A', treeId: 'MA-A-0002' }] },
      events: [{ workRevision: 2, areas: [{ areaId: 'MA-A', fells: [{ treeId: 'MA-A-0002' }] }] }],
    };
    return {
      view: { ...baseView, ...viewOver, source: { ...baseView.source, ...(viewOver?.source || {}) } },
      competition: { areaId: 'MA-A', report: { targetTreeId: 'MA-A-0001' } },
      stage4: { pendingPrunes: [], approvedPrunes: [], ...stage4Over },
      economyEnabled: true,
      economy: { activeQuote: { isEligible: true }, approvedQuoteFrozen: true },
      recipe: { presetId: 'working-mixed-forest-v2' },
      historyOpen: true,
      ...rest,
    };
  };

  const base = { sessionId: 's-hill', year: 0, workRevision: 1, annualRevision: 0, seen: {} };
  const stepSpec = (lesson, stepId) => bind(lesson.steps.find((s) => s.id === stepId).check, lesson);

  // Every action step passes on full v2 + Money-on snapshot and fails on v1, Scenario 1, or Money off.
  for (const lesson of S2_LESSONS) {
    for (const step of lesson.steps.filter((s) => s.kind === 'action')) {
      const spec = bind(step.check, lesson);
      const passSnap = v2Snap();
      assert.equal(checks.evaluateCheck(spec, passSnap, base), true, lesson.lessonId + '/' + step.id + ' passes on hillside v2');
      assert.equal(checks.evaluateCheck(spec, { ...passSnap, recipe: { presetId: 'working-mixed-forest-v1' } }, base), false,
        lesson.lessonId + '/' + step.id + ' fails on v1 flat woodland');
      assert.equal(checks.evaluateCheck(spec, { ...passSnap, recipe: { presetId: null } }, base), false,
        lesson.lessonId + '/' + step.id + ' fails on Scenario 1');
      assert.equal(checks.evaluateCheck(spec, { ...passSnap, economyEnabled: false }, base), false,
        lesson.lessonId + '/' + step.id + ' fails with Money off');
    }
  }

  // B1 & B4: remove ONE required fact at a time with v2 and Money STILL ON for every single Scenario 2 action step.
  const s1Crop = stepSpec(lessons03.S2_HILLSIDE_GROUND, 's2-first-crop-mark');
  assert.equal(checks.evaluateCheck(s1Crop, v2Snap({ view: { woodlandSummary: { cropTreeCount: 0, basalAreaM2PerHa: 42 } } }), base), false,
    'L1/s2-first-crop-mark fails with 0 Crop Trees');

  const s2Comp = stepSpec(lessons03.S2_MIXED_SPECIES, 's2-inspect-competitors');
  assert.equal(checks.evaluateCheck(s2Comp, v2Snap({ competition: null }), base), false,
    'L2/s2-inspect-competitors fails with no competition report');
  assert.equal(checks.evaluateCheck(s2Comp, v2Snap({ competition: { areaId: 'MA-A', report: { targetTreeId: 'MA-A-9999' } } }), base), false,
    'L2/s2-inspect-competitors fails when report targets a non-Crop tree');

  const s2Stage = stepSpec(lessons03.S2_MIXED_SPECIES, 's2-stage-release');
  assert.equal(checks.evaluateCheck(s2Stage, v2Snap({ view: { woodlandSummary: { cropTreeCount: 1, basalAreaM2PerHa: 42 } } }), base), false,
    'L2/s2-stage-release fails with only 1 Crop Tree');
  assert.equal(checks.evaluateCheck(s2Stage, v2Snap({ view: { pending: [] } }), base), false,
    'L2/s2-stage-release fails with no pending Fell order');

  const s3Approve = stepSpec(lessons03.S2_TIMBER_QUOTES_EXTEND, 's2-review-quote-approve');
  assert.equal(checks.evaluateCheck(s3Approve, v2Snap({ view: { approved: null } }), base), false,
    'L3/s2-review-quote-approve fails when quote is shown but plan is unapproved');
  assert.equal(checks.evaluateCheck(s3Approve, v2Snap({
    view: { approved: { orders: [] } },
    stage4: { approvedPrunes: [{ areaId: 'MA-A', treeId: 'MA-A-0054' }] },
  }), base), false, 'L3/s2-review-quote-approve fails on a prune-only approved plan (B1)');
  assert.equal(checks.evaluateCheck(s3Approve, v2Snap({ economy: { activeQuote: null, approvedQuoteFrozen: false } }), base), false,
    'L3/s2-review-quote-approve fails when no quote is shown');

  const s3Exec = stepSpec(lessons03.S2_TIMBER_QUOTES_EXTEND, 's2-execute-and-settle');
  assert.equal(checks.evaluateCheck(s3Exec, v2Snap({
    view: { source: { workRevision: 2 }, events: [{ workRevision: 2, areas: [{ areaId: 'MA-A', fells: [] }] }] },
  }), base), false, 'L3/s2-execute-and-settle fails on prune-only execution with zero fells');
  assert.equal(checks.evaluateCheck(s3Exec, v2Snap({
    view: { source: { workRevision: 1 }, events: [] },
  }), base), false, 'L3/s2-execute-and-settle fails before any execution');

  const s3Adv = stepSpec(lessons03.S2_TIMBER_QUOTES_EXTEND, 's2-advance-and-history');
  assert.equal(checks.evaluateCheck(s3Adv, v2Snap({
    view: { source: { ecologicalYear: 0, annualRevision: 0 } },
    historyOpen: true,
  }), base), false, 'L3/s2-advance-and-history fails with no year advance even if History is open');
  assert.equal(checks.evaluateCheck(s3Adv, v2Snap({
    view: { source: { ecologicalYear: 1, annualRevision: 1 } },
    historyOpen: false,
  }), base), false, 'L3/s2-advance-and-history fails when year advanced but History is closed');
});

await check('T3-03 Scenario 2 lessons survive pause, resume, reload, and non-hillside woodlands without disturbing Scenario 1', () => {
  storage.clear();
  for (const k of Object.keys(hooks)) hooks[k] = () => null;
  resetSessionUiState();
  handle('side').setAttribute('data-pane', 'learn');
  runner.initTutorial({ renderAll: () => {}, showPane: () => {} });

  // Simulate Scenario 1 progress already recorded.
  const seeded = persistence.load();
  seeded.lessons['01-reading-releasing'] = { completedStepIds: ['look-around'], completed: false, activeStepId: 'overhead-view', baselines: {}, thenSnapshot: null };
  seeded.activeLessonId = 's2-01-hillside-ground';
  seeded.lessons['s2-01-hillside-ground'] = { completedStepIds: ['s2-hillside-overview', 's2-contours-and-slope', 's2-starting-racks'], completed: false, activeStepId: 's2-first-crop-mark', baselines: {}, thenSnapshot: null };
  persistence.save(seeded);

  // Reload into a NON-hillside woodland (e.g. Scenario 1 or v1 flat): step card must show hillside starter prompt, never complete.
  runner.initTutorial({ renderAll: () => {}, showPane: () => {} });
  state.view = {
    sessionId: 's-other', planStateRevision: 0,
    source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, areaIds: 'MA-A,MA-B' },
    areas: [{ areaId: 'MA-A', cropTreeIds: ['MA-A-0001'], habitatTreeIds: [], trees: [] }],
    woodlandSummary: { cropTreeCount: 5, basalAreaM2PerHa: 45 },
    pending: [], approved: null, events: [],
  };
  state.recipe = { presetId: 'working-mixed-forest-v1' };
  state.economyEnabled = true;
  state.woodlandChosen = true;
  runner.tutorialAfterRender(state);
  const stepBox = handle('learn-step');
  assert.ok(stepBox.textContent.includes(curriculum.CHROME.scenarioTwoStarterNeeded), 'non-hillside shows Scenario 2 hillside notice');
  assert.ok(stepBox.textContent.includes(curriculum.CHROME.openScenarioTwoStarter), 'offers Open Scenario 2 hillside button');

  // Pause -> progress kept; Scenario 1 progress untouched.
  const pauseBtn = findAll(stepBox, (n) => n.attrs.id === 'tutorial-pause')[0];
  assert.ok(pauseBtn, 'Pause button rendered');
  pauseBtn.click();
  const afterPause = persistence.load();
  assert.equal(afterPause.activeLessonId, null, 'paused cleanly');
  assert.deepEqual(afterPause.lessons['s2-01-hillside-ground'].completedStepIds, ['s2-hillside-overview', 's2-contours-and-slope', 's2-starting-racks'], 'Scenario 2 progress kept across pause');
  assert.deepEqual(afterPause.lessons['01-reading-releasing'].completedStepIds, ['look-around'], 'Scenario 1 progress undisturbed');

  // Resume on the real hillside v2 with 1 Crop Tree -> step completes cleanly.
  afterPause.activeLessonId = 's2-01-hillside-ground';
  persistence.save(afterPause);
  runner.initTutorial({ renderAll: () => {}, showPane: () => {} });
  state.view.sessionId = 's-hill-live';
  state.recipe = { presetId: 'working-mixed-forest-v2' };
  runner.tutorialAfterRender(state);
  const afterResume = persistence.load();
  assert.equal(afterResume.lessons['s2-01-hillside-ground'].completed, true, 'resumed on hillside v2 and completed Lesson 1');
});

await check('T3-04 only a matching hillside control completes an opening task, and comparisons stay open', () => {
  storage.clear();
  resetSessionUiState();
  state.woodlandChosen = true;
  state.economyEnabled = true;
  state.view = {
    sessionId: 's-hill', planStateRevision: 0,
    source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, areaIds: 'MA-A,MA-B' },
    areas: [{ areaId: 'MA-A', cropTreeIds: [], habitatTreeIds: [], trees: [] }],
    woodlandSummary: { cropTreeCount: 0, basalAreaM2PerHa: 45 },
    pending: [], approved: null, events: [],
  };
  const hill = lessons03.S2_HILLSIDE_GROUND;
  for (const [lesson, id, control, next] of [
    [hill, 's2-hillside-overview', 'pane-rack', 's2-contours-and-slope'],
    [hill, 's2-starting-racks', 'rack-positions', 's2-first-crop-mark'],
    [hill, 's2-contours-and-slope', 'cell'],
    [lessons03.S2_MIXED_SPECIES, 's2-habitat-trade', 'lens'],
    [lessons03.S2_TIMBER_QUOTES_EXTEND, 's2-extend-comparable', 'pane-extend'],
  ]) {
    const seeded = persistence.load();
    const done = lesson.steps.slice(0, lesson.steps.findIndex(step => step.id === id)).map(step => step.id);
    seeded.activeLessonId = lesson.lessonId;
    seeded.lessons[lesson.lessonId] = { completedStepIds: done, activeStepId: id, completed: false, baselines: {}, thenSnapshot: null };
    persistence.save(seeded);
    runner.initTutorial({ renderAll: () => {}, showPane: () => {} });
    const current = () => persistence.load().lessons[lesson.lessonId].activeStepId;
    state.recipe = { presetId: 'working-mixed-forest-v1' };
    hooks.tutorialControl(control);
    assert.equal(current(), id, 'wrong starter');
    state.recipe = { presetId: 'working-mixed-forest-v2' };
    state.lens = 'habitat';
    state.cellDetail = { areaId: 'MA-A', row: 1, column: 1 };
    hooks.tutorialControl(control);
    if (control === 'cell') {
      state.cellDetail = { ...state.cellDetail, column: 2 };
      hooks.tutorialControl(control);
    }
    assert.equal(current(), next || id, id);
  }
});

// ---- T4: Thin display readouts and CSP / HTML hygiene ---------------------------------------------------------------------
await check('T4-01 scenarioTwoGroundCellAt returns only the site readings from the server ground arrays', () => {
  const ground = {
    cellSizeM: 2.5, cols: 2, rows: 2,
    moisture: 'DFWF',
    slopePercent: [25, 10, 18, 6],
    exposurePercent: [44, -5, 30, -12],
    aspectDegrees: [90, 120, 85, null],
  };
  assert.deepEqual({ ...scenarioTwoGroundCellAt(ground, 1.0, 1.0) },
    { col: 0, row: 0, index: 0, moistureCode: 'D', moistureLabel: 'Dry free-draining', slopePercent: 25, exposurePercent: 44, aspectDegrees: 90 });
  assert.deepEqual({ ...scenarioTwoGroundCellAt(ground, 3.0, 3.0) },
    { col: 1, row: 1, index: 3, moistureCode: 'F', moistureLabel: 'Fresh and moist', slopePercent: 6, exposurePercent: -12, aspectDegrees: null });
  assert.equal(scenarioTwoGroundCellAt(ground, -1, 1), null, 'out of bounds returns null');
  assert.equal(scenarioTwoGroundCellAt(null, 1, 1), null, 'missing ground returns null');
});

await check('T4-02 Rack panel, extraction rack chooser and Inspect Cell render Scenario 2 API readouts and disclosure', () => {
  resetSessionUiState();
  state.view = {
    sessionId: 's-v2', planStateRevision: 0,
    source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, areaIds: 'MA-A,MA-B,MA-C' },
    areas: [{ areaId: 'MA-A', label: 'Area A', areaHa: 0.16, cropTreeIds: [], habitatTreeIds: [], stand: { livingCount: 190, stemsPerHa: 1188, basalAreaM2PerHa: 41.2, quadraticMeanDbhCm: 21.0 }, trees: [] }],
    terrain: { minM: 0.0, maxM: 11.3, reliefM: 11.3, contourIntervalM: 1, majorIntervalM: 5, originXM: 0, originZM: 0, cellSizeM: 2.5, cols: 2, rows: 2, elevationsMm: [11300, 8000, 9000, 6000] },
    pending: [], approved: null, events: [],
  };
  state.activeRackId = 'MA-A';
  state.recipe = { presetId: 'working-mixed-forest-v2' };
  state.economyEnabled = true;
  state.economy = {
    extractionRacks: {
      executed: [],
      staged: null,
      atCreation: [
        { centreXM: 20, widthM: 4, access: { class: 'Good', label: 'Good going', steepestAlongPercent: 7.5, steepestAcrossPercent: 7.2, goodM: 80, slowM: 0, difficultM: 0, specialistOnlyM: 0, estimatedExtraExtractionCostPercent: 0, advice: 'Forwarders can work this track.' } },
        { centreXM: 40, widthM: 4, access: { class: 'Slow', label: 'Slow going', steepestAlongPercent: 6.8, steepestAcrossPercent: 8.6, goodM: 72.5, slowM: 7.5, difficultM: 0, specialistOnlyM: 0, estimatedExtraExtractionCostPercent: 5, advice: 'A short side-slope slows machines.' } },
      ],
    },
  };
  state.scenarioTwo = {
    presetId: 'working-mixed-forest-v2', version: 2,
    systems: { economyEnabled: true, standingDeadwood: true, oldAgeDeath: true, jayAcornDispersal: true, backgroundBrowsePressure: 0.25, stormModel: 'StormFree', terrainEcology: true },
    species: [
      { speciesId: 'scots-pine', label: 'Scots pine', livingStems: 115, livingPercent: 19.7, site: { meanHeightM: 7.9, meanExposure: 0.44, meanSlopePercent: 24.7, dryPercent: 100, wetPercent: 0 } },
    ],
    creationRacks: state.economy.extractionRacks.atCreation,
    ground: { label: 'Hillside falling east from an upper ridge', reliefM: 11.3, cellSizeM: 2.5, cols: 2, rows: 2, moisture: 'DFWF', slopePercent: [25, 10, 18, 6], exposurePercent: [44, -5, 30, -12], aspectDegrees: [90, 120, 85, null] },
  };
  state.scenarioTwoDataKey = store.rootKey();
  assert.equal(currentScenarioTwo(), state.scenarioTwo, 'currentScenarioTwo matches current revision');
  workPlan.renderRack();
  const rackText = handle('rack-readings').textContent;
  assert.ok(rackText.includes('Made-up woodland, not a surveyed Irish site.'), 'Rack panel shows made-up woodland disclosure');
  assert.ok(rackText.includes('Hillside falling east from an upper ridge'), 'Rack panel shows server ground label');
  assert.ok(rackText.includes('11.3 m relief'), 'Rack panel shows relief');
  assert.ok(rackText.includes('Scots pine') && rackText.includes('+0.44') && rackText.includes('24.7%'), 'Rack panel shows species slope & exposure');
  assert.ok(rackText.includes('20 m from west edge') && rackText.includes('Good going') && rackText.includes('40 m from west edge'), 'Rack panel shows starting racks access');
  assert.ok(rackText.includes('Open Scenario 2 lessons'), 'Rack panel links to Scenario 2 lessons');

  extractionRack.renderExtractionRack();
  const cutSummary = handle('rack-cut-summary').textContent;
  assert.ok(cutSummary.includes('20 m from the west edge (Good going)') && cutSummary.includes('40 m from the west edge (Slow going)'),
    'Cut New Extraction Rack summary lists starting extraction racks and access');

  state.mapMode = 'cell';
  state.cellDetail = { areaId: 'MA-A', column: 0, row: 0, centreXM: 1.25, centreZM: 1.25, lightIndex: 0.42, geometricCoveredFraction: 0.6, bramble: 0.1, bracken: 0, browsePressure: 0.25, cohorts: [], contributingTreeIds: [], clippedAreaM2: 6.25, crossBorderTrees: 0, polygon: [] };
  interactive.renderCellInspector();
  const cellText = handle('cell-summary').textContent;
  assert.ok(cellText.includes('0.420 (0–1 modelled)'), 'simulated light remains visible');
  assert.ok(cellText.includes('Not available') && cellText.includes('Dry free-draining') && cellText.includes('25%') && cellText.includes('+44%') && cellText.includes('90°'),
    'Inspect Cell keeps moisture, slope, exposure and aspect when the server omits elevation');
});

await check('T4-03 multi.html has zero inline style attributes and exactly one module script tag', () => {
  const html = srcOf('multi.html');
  assert.ok(!/\sstyle\s*=/i.test(html), 'zero inline style="..." attributes in multi.html (CSP)');
  const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || [];
  assert.deepEqual(scripts, ['<script type="module" src="multi/main.js"></script>'], 'exactly one module script tag');
});

// ---- B2 and R1: Tree and cell elevations come only from their respective server replies ----
await check('T4-04 Tree panel and Inspect Cell show only finite server elevations, including zero, on terrain', () => {
  resetSessionUiState();
  const terrain = { originXM: 0, originZM: 0, cellSizeM: 2.5, cols: 2, rows: 2, elevationsMm: [11300, 8000, 9000, 6000] };
  const makeTree = (id, elevationM) => ({
    treeId: id, xm: 1.25, zm: 1.25, ageYears: 30, dbhCm: 25, heightM: 17, crownRadiusM: 2.2, isLiving: true,
    ...(elevationM !== 'omit' ? { elevationM } : {}),
  });
  const makeItem = (id) => ({ treeId: id, status: 'Living', isCrop: false });
  state.view = {
    sessionId: 's-b2', planStateRevision: 0,
    source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, areaIds: 'MA-A' },
    areas: [{ areaId: 'MA-A', label: 'Area A', areaHa: 0.16, cropTreeIds: [], habitatTreeIds: [],
      trees: [makeTree('MA-A-0054', 4.763), makeTree('MA-A-0055', 0), makeTree('MA-A-0056', 'omit')] }],
    terrain,
    pending: [], approved: null, events: [],
  };
  state.scenes = { 'MA-A': [makeItem('MA-A-0054'), makeItem('MA-A-0055'), makeItem('MA-A-0056')] };
  state.areaId = 'MA-A';
  state.recipe = { presetId: 'working-mixed-forest-v2' };

  // Tree between grid nodes: nearest node (1,1) is 6.0 m, but tree.elevationM is 4.763 -> must show 4.8 m.
  state.selected = { 'MA-A': 'MA-A-0054' };
  inspector.renderInspector();
  const facts54 = handle('insp-facts').textContent;
  assert.ok(facts54.includes('Ground elevation') && facts54.includes('4.8 m'), 'uses tree.elevationM (4.8 m), got: ' + facts54);
  assert.ok(!facts54.includes('6.0 m'), 'does not show nearest grid node height 6.0 m');

  // Elevation of 0 is a real value -> 0.0 m.
  state.selected = { 'MA-A': 'MA-A-0055' };
  inspector.renderInspector();
  const facts55 = handle('insp-facts').textContent;
  assert.ok(facts55.includes('0.0 m'), 'elevation 0 displays as 0.0 m');

  // Missing elevation on a terrain woodland -> Not available, never 0.0 m and never a grid node.
  state.selected = { 'MA-A': 'MA-A-0056' };
  inspector.renderInspector();
  const facts56 = handle('insp-facts').textContent;
  assert.ok(facts56.includes('Not available'), 'missing tree elevation reads Not available, got: ' + facts56);
  assert.ok(!facts56.includes('0.0 m') && !facts56.includes('6.0 m'), 'missing tree elevation never reads 0.0 m or node height');

  // The grid has four valid heights around this cell, but none is a cell reading.
  state.mapMode = 'cell';
  const cell = { areaId: 'MA-A', column: 0, row: 0, centreXM: 1.25, centreZM: 1.25, lightIndex: 0.4, geometricCoveredFraction: 0.5, bramble: 0, bracken: 0, browsePressure: 0.25, cohorts: [], contributingTreeIds: [], clippedAreaM2: 6.25, crossBorderTrees: 0, polygon: [] };
  function elevationRows(detail) {
    state.cellDetail = detail;
    interactive.renderCellInspector();
    return findAll(handle('cell-summary'), (node) => node.hasAttribute('data-cell-elevation'))
      .map((node) => [node.getAttribute('data-cell-elevation'), node.textContent]);
  }
  for (const detail of [cell, { ...cell, elevationM: null }, { ...cell, elevationM: '4.7' }, { ...cell, elevationM: Infinity }]) {
    const rows = elevationRows(detail);
    assert.deepEqual(rows, [['unavailable', 'Not available']], 'expected unavailable for missing or invalid elevation, got ' + JSON.stringify(rows));
  }
  assert.deepEqual(elevationRows({ ...cell, elevationM: 4.763 }), [['4.8', '4.8 m']]);
  assert.deepEqual(elevationRows({ ...cell, elevationM: 0 }), [['0.0', '0.0 m']]);

  state.view.terrain = null;
  assert.deepEqual(elevationRows(cell), []);
  assert.deepEqual(elevationRows({ ...cell, elevationM: 0 }), []);
  assert.ok(!handle('cell-summary').textContent.includes('Elevation'), 'flat woodland has no elevation row');
});

// ---- B3: Scenario 2 site read tied to revision; no retry loop; no stale counts; recovers & drops late replies ----
await check('T4-05 GET scenario-two ties data to current revision, bounds failures, recovers and ignores late replies', async () => {
  resetSessionUiState();
  const origFetch = globalThis.fetch;
  const calls = [];
  let responder = null;
  globalThis.fetch = async (url, init) => {
    calls.push(String(url));
    return responder(String(url), init);
  };
  try {
    const makeView = (year, annualRev) => ({
      sessionId: 's-b3', planStateRevision: 0,
      source: { ecologicalYear: year, annualRevision: annualRev, workRevision: 0, areaIds: 'MA-A,MA-B,MA-C' },
      areas: [{ areaId: 'MA-A', label: 'Area A', areaHa: 0.16, cropTreeIds: [], habitatTreeIds: [], stand: { livingCount: 190, stemsPerHa: 1188, basalAreaM2PerHa: 41, quadraticMeanDbhCm: 21 }, trees: [] }],
      terrain: { minM: 0, maxM: 11.3, reliefM: 11.3, contourIntervalM: 1, majorIntervalM: 5, originXM: 0, originZM: 0, cellSizeM: 2.5, cols: 2, rows: 2, elevationsMm: [11300, 8000, 9000, 6000] },
      pending: [], approved: null, events: [],
    });
    const payloadFor = (v, stems) => ({
      fence: { sessionId: v.sessionId, source: v.source, planStateRevision: v.planStateRevision },
      presetId: 'working-mixed-forest-v2', version: 2,
      species: [{ speciesId: 'sitka-spruce', label: 'Sitka spruce', livingStems: stems, livingPercent: 50, site: { meanHeightM: 3.9, meanExposure: -0.01, meanSlopePercent: 13.9, dryPercent: 19, wetPercent: 6 } }],
      creationRacks: [],
      ground: { label: 'Hillside falling east from an upper ridge', reliefM: 11.3, cellSizeM: 2.5, cols: 2, rows: 2, moisture: 'DFWF', slopePercent: [25, 10, 18, 6], exposurePercent: [44, -5, 30, -12], aspectDegrees: [90, 120, 85, null] },
    });

    state.recipe = { presetId: 'working-mixed-forest-v2' };
    state.activeRackId = 'MA-A';
    state.view = makeView(0, 0);
    let renderCalls = 0;
    hooks.renderAll = () => {
      renderCalls += 1;
      if (renderCalls < 10) api.ensureScenarioTwo();
      workPlan.renderRack();
    };
    hooks.renderLateData = () => hooks.renderAll(); // the page draws late site readings through this

    // 1. Year 0 succeeds with 565 stems.
    responder = async () => ({ status: 200, json: async () => payloadFor(state.view, 565) });
    await api.ensureScenarioTwo();
    workPlan.renderRack();
    assert.equal(calls.length, 1, '1 initial GET for Year 0');
    assert.ok(handle('rack-readings').textContent.includes('565'), 'Year 0 shows 565 stems');

    // 2. Advance to Year 1 while endpoint fails (503): must NOT retry in a loop and must NOT display Year 0's 565 stems.
    calls.length = 0;
    renderCalls = 0;
    state.view = makeView(1, 1);
    responder = async () => ({ status: 503, json: async () => null });
    await api.ensureScenarioTwo();
    await api.ensureScenarioTwo();
    await api.ensureScenarioTwo();
    workPlan.renderRack();
    assert.equal(calls.length, 1, 'exactly 1 GET after failure on same revision (no retry loop), got ' + calls.length);
    const failedText = handle('rack-readings').textContent;
    assert.ok(!failedText.includes('565'), 'stale Year 0 count 565 is NOT shown on Year 1 failure');
    assert.ok(/unavailable/i.test(failedText), 'plain unavailable message shown on failure');
    const retryBtn = findAll(handle('rack-readings'), (n) => n.attrs.id === 's2-retry')[0];
    assert.ok(retryBtn, 'Try again button rendered on failure');

    // 3. Recovery: fault clears -> clicking Try again fetches Year 1 (548 stems) and displays it.
    calls.length = 0;
    responder = async () => ({ status: 200, json: async () => payloadFor(state.view, 548) });
    retryBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(calls.length, 1, 'Try again triggers one recovery read');
    assert.ok(handle('rack-readings').textContent.includes('548'), 'recovered Rack panel shows fresh 548 stems');

    // 3b. Recovery by reopening Rack panel after another failure on Year 2.
    calls.length = 0;
    state.view = makeView(2, 2);
    handle('side').setAttribute('data-pane', 'rack');
    responder = async () => ({ status: 503, json: async () => null });
    await api.ensureScenarioTwo();
    assert.equal(calls.length, 1, '1 failed GET on Year 2');
    responder = async () => ({ status: 200, json: async () => payloadFor(state.view, 540) });
    workPlan.showPane('tree');
    workPlan.showPane('rack');
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(calls.length, 2, 'reopening Rack panel retries once and recovers');
    assert.ok(handle('rack-readings').textContent.includes('540'), 'reopening Rack panel restores fresh 540 stems');

    // 4. Late reply for older revision (Year 3 resolves AFTER woodland moved to Year 4): must be ignored.
    calls.length = 0;
    const viewY3 = makeView(3, 3);
    const viewY4 = makeView(4, 4);
    let resolveLate = null;
    state.view = viewY3;
    responder = () => new Promise((resolve) => {
      if (!resolveLate) {
        resolveLate = () => resolve({ status: 200, json: async () => payloadFor(viewY3, 530) });
      } else {
        resolve({ status: 200, json: async () => payloadFor(viewY4, 512) });
      }
    });
    const pLate = api.ensureScenarioTwo();
    state.view = viewY4;
    await api.ensureScenarioTwo();
    resolveLate();
    await pLate;
    workPlan.renderRack();
    const afterLate = handle('rack-readings').textContent;
    assert.ok(afterLate.includes('512') && !afterLate.includes('530'), 'late Year 3 reply ignored; Year 4 shows 512 stems');
  } finally {
    globalThis.fetch = origFetch;
  }
});

// ---- Note 1: Neutral headings for a flat v1 Scenario 2 woodland ----
await check('T4-06 flat v1 Scenario 2 woodland uses neutral Rack panel headings', () => {
  resetSessionUiState();
  state.view = {
    sessionId: 's-v1', planStateRevision: 0,
    source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, areaIds: 'MA-A,MA-B,MA-C' },
    areas: [{ areaId: 'MA-A', label: 'Area A', areaHa: 0.16, cropTreeIds: [], habitatTreeIds: [], stand: { livingCount: 240, stemsPerHa: 1500, basalAreaM2PerHa: 45, quadraticMeanDbhCm: 20 }, trees: [] }],
    terrain: null,
    pending: [], approved: null, events: [],
  };
  state.activeRackId = 'MA-A';
  state.recipe = { presetId: 'working-mixed-forest-v1' };
  state.scenarioTwo = {
    presetId: 'working-mixed-forest-v1', version: 1,
    species: [{ speciesId: 'sitka-spruce', label: 'Sitka spruce', livingStems: 360, livingPercent: 50, site: null }],
    creationRacks: [], ground: null,
  };
  state.scenarioTwoDataKey = store.rootKey();
  workPlan.renderRack();
  const text = handle('rack-readings').textContent;
  assert.ok(!text.includes('Hillside & site') && !text.includes('Species on the slope'), 'no hillside/slope headings on flat v1: ' + text);
  assert.ok(text.includes('Scenario 2 · Site') && text.includes('Species mix'), 'neutral headings shown on flat v1');
});

console.log('STAGE4-UNIT-SUMMARY passed=' + passed + ' failed=' + failed);
process.exit(failed === 0 ? 0 : 1);
