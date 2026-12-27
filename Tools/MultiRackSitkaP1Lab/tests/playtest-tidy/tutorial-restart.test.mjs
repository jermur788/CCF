import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { state } from '../../src/Ui/multi/store.js';
import { onWoodlandCancelDiscard } from '../../src/Ui/multi/dialogs/woodland.js';
import { lessonById, scenarioOneLessonIds } from '../../src/Ui/multi/tutorial/curriculum.js';
import { freshState, lessonEntry } from '../../src/Ui/multi/tutorial/persistence.js';

// Exercise the real runner and Cancel handler. Stop at the starter request, then supply the next session as a render would.
const url = new URL('../../src/Ui/multi/tutorial/runner.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL === url && specifier === '../dialogs/woodland.js') {
      return { shortCircuit: true, url: 'data:text/javascript,export function createStarterWoodland() {}' };
    }
    return next(specifier, context);
  },
  load(id, context, next) {
    const result = next(id, context);
    if (id !== url) return result;
    return { ...result, source: result.source + '\nexport { startLesson, completePendingReplay, progress };' };
  },
});
const runner = await import(url).finally(() => loader.deregister());
const ids = scenarioOneLessonIds();
const first = ids[0];
const starter = lessonById(first).starter;
const off = { crop: false, habitat: false };
const session = (sessionId) => ({ sessionId, source: { ecologicalYear: 0 }, areas: [] });

function setup(t, completed) {
  const saved = { ...state };
  const progress = freshState();
  if (completed) for (const id of ids) {
    const entry = lessonEntry(progress, id);
    entry.completed = true;
    entry.completedStepIds = lessonById(id).steps.map((step) => step.id);
  }
  const elements = { 'learn-storage-note': {}, 'woodland-confirm-box': { hidden: false }, 'woodland-create': { focus() {} } };
  globalThis.document = { getElementById: (id) => elements[id] };
  globalThis.window = { requestAnimationFrame() {}, localStorage: { getItem: () => JSON.stringify(progress), setItem() {} } };
  t.after(() => {
    Object.assign(state, saved);
    delete globalThis.window;
    delete globalThis.document;
  });
  Object.assign(state, {
    view: session('builder'), recipe: null, hasUnsavedProgress: true, tutorialViewReset: false,
    candidateFilter: { crop: false, habitat: true },
  });
  runner.initTutorial();
  return elements;
}

function loadStarter() {
  state.view = session('saved-year-zero');
  state.recipe = { ...starter, presetId: null };
  state.economyEnabled = starter.economyEnabled;
  return runner.completePendingReplay(state);
}

// 0fa08e261 (2026-12-27): only a first start of Stage 1 moves the camera. Resuming it, or going on to a later stage of the same
// woodland, keeps the player's view. Restart and Replay arrive as a new starter woodland and reset it (the next test).
test('starting and resuming a lesson resets both candidate switches; only a first start of Stage 1 resets the camera', (t) => {
  setup(t, false);
  for (const [lessonId, viewReset] of [[first, true], [first, false], [ids[1], false], [first, false]]) {
    state.view.source.ecologicalYear = lessonId === first ? 0 : 4; // Stage 2 opens at Year 4
    for (const kind of ['crop', 'habitat']) {
      state.candidateFilter = { ...off, [kind]: true };
      state.tutorialViewReset = !viewReset;
      if (viewReset) delete runner.progress.lessons[lessonId]; // each kind meets a real first start
      runner.startLesson(lessonId);
      assert.equal(runner.progress.activeLessonId, lessonId);
      assert.deepEqual(state.candidateFilter, off);
      assert.equal(state.tutorialViewReset, viewReset, lessonId);
    }
  }
});

test('Scenario 1 Replay resets the view only after the new starter arrives', (t) => {
  setup(t, true);
  assert.equal(runner.scenarioOneMenuState().mode, 'replay');
  runner.chooseScenarioOne();
  assert.equal(state.candidateFilter.habitat, true);
  assert.equal(state.tutorialViewReset, false);
  assert.equal(loadStarter(), true);
  assert.equal(runner.progress.activeLessonId, first);
  assert.deepEqual(state.candidateFilter, off);
  assert.equal(state.tutorialViewReset, true);
});

for (const completed of [true, false]) {
  test('Cancel prevents a later Year 0 load from applying ' + (completed ? 'Replay' : 'Start'), (t) => {
    const elements = setup(t, completed);
    const before = structuredClone(runner.progress);
    runner.chooseScenarioOne();
    onWoodlandCancelDiscard();
    assert.equal(elements['woodland-confirm-box'].hidden, true);
    assert.equal(loadStarter(), false);
    assert.deepEqual(runner.progress, before);
    assert.equal(state.tutorialViewReset, false);
    assert.equal(state.candidateFilter.habitat, true);
  });
}
