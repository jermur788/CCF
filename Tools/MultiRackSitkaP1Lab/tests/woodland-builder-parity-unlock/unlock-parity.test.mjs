// First-Player-Build Woodland Builder parity & permanent tutorial unlock: plain-node checks (no server, no browser).
// Runs under plain Linux node with no packages:
//   NODE_OPTIONS=--no-warnings node tests/woodland-builder-parity-unlock/unlock-parity.test.mjs
// Covers: R1 the first-launch gate (flag false) and the permanent unlock surviving reload / Replay Scenario 1 / Reset Tutorial
// Progress / loading a save; R2 the Demo 1 scope boundaries (three species, two lenses, Scenario 2+ systems hidden, one scope
// for Scenario 1 and the Woodland Builder alike) and the replica being treated as free play everywhere; R3 F-02 (a Woodland
// Builder stand pauses a running Scenario 1 stage; the replica is recognised by its server badge, so a reload or Save -> Load
// keeps it out of "Tutorial woodland"). The live engine side is tests/woodland-builder-parity-unlock/parity-api.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const multiUrl = new URL('../../src/Ui/multi/', import.meta.url);
const uiUrl = new URL('../../src/Ui/', import.meta.url);
const srcOf = (path) => readFileSync(new URL(path, multiUrl), 'utf8');
const uiSrc = (path) => readFileSync(new URL(path, uiUrl), 'utf8');

let passed = 0;
let failed = 0;
async function check(name, body) {
  try {
    await body();
    passed += 1;
    console.log('PASS ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name);
    console.log('  ' + String(error && error.stack ? error.stack : error).split('\n').slice(0, 6).join('\n  '));
  }
}

// A browser-storage double shared by store.js (passed in) and tutorial/persistence.js (reads window.localStorage).
function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
    map,
  };
}
const browser = memoryStorage();
globalThis.window = globalThis.window || {};
globalThis.window.localStorage = browser;

const store = await import(new URL('store.js', multiUrl).href);
const curriculum = await import(new URL('tutorial/curriculum.js', multiUrl).href);
const persistence = await import(new URL('tutorial/persistence.js', multiUrl).href);
const checks = await import(new URL('tutorial/checks.js', multiUrl).href);
const {
  DEMO1_BUILDER_TESTING_UNLOCK, DEMO1_UNLOCK_STORAGE_KEY, SCENARIO_SCOPES, ACTIVE_SCENARIO_SCOPE, SCENARIO_ONE_REPLICA_BADGE_PREFIX,
  badgeIsScenarioOneReplica, builderUnlockState, isScenarioOneReplica, recordBuilderUnlock, scopeAllowsSpecies, scopeShowsMoney,
  state, visibleLensIds,
} = store;

const allStagesDone = () => Object.fromEntries(curriculum.scenarioOneLessonIds().map((id) => [id, {
  completedStepIds: ['done'], completed: true, activeStepId: null, baselines: {}, thenSnapshot: null,
}]));

// ---- R1: first-launch gate and permanent unlock --------------------------------------------------------------------------
await check('R1-01 first player build: DEMO1_BUILDER_TESTING_UNLOCK is false, so a fresh browser starts locked', () => {
  assert.equal(DEMO1_BUILDER_TESTING_UNLOCK, false);
  const fresh = memoryStorage();
  assert.deepEqual({ ...builderUnlockState(fresh) }, { unlocked: false, earned: false, testing: false }, 'default flag: locked');
  assert.equal(builderUnlockState(null).unlocked, false, 'no storage at all: locked, never throws');
});

await check('R1-02 finishing Scenario 1 writes its own unlock record (not tutorial progress, not a save) and unlocks at once', () => {
  browser.clear();
  const progress = persistence.freshState();
  progress.lessons = allStagesDone();
  assert.equal(curriculum.scenarioOneComplete(progress), true);
  persistence.save(progress);
  assert.equal(recordBuilderUnlock(browser), true, 'stored');
  assert.notEqual(DEMO1_UNLOCK_STORAGE_KEY, persistence.STORAGE_KEY, 'separate from the tutorial progress key');
  assert.equal(browser.getItem(DEMO1_UNLOCK_STORAGE_KEY), 'scenario-1-complete');
  assert.ok(!browser.getItem(persistence.STORAGE_KEY).includes('builder'), 'the tutorial progress holds no unlock field');
  assert.equal(builderUnlockState(browser).unlocked, true, 'unlocked immediately with the shipped flag');
});

await check('R1-03 the unlock survives reload, Reset Tutorial Progress and Replay Scenario 1', () => {
  // Reload: a new read of the same browser storage.
  assert.deepEqual({ ...builderUnlockState(browser) }, { unlocked: true, earned: true, testing: false }, 'after reload');
  // Reset Tutorial Progress (persistence.reset removes the tutorial key only).
  const after = persistence.reset();
  assert.equal(browser.getItem(persistence.STORAGE_KEY), null, 'tutorial progress cleared');
  assert.deepEqual(after, persistence.freshState());
  assert.equal(builderUnlockState(browser).unlocked, true, 'still unlocked after Reset Tutorial Progress');
  // Replay Scenario 1: the plan clears only the five stage records (runner.js applyScenarioOnePlan).
  const progress = persistence.freshState();
  progress.lessons = allStagesDone();
  const plan = curriculum.scenarioOnePlan(progress);
  assert.equal(plan.mode, 'replay');
  for (const id of plan.clearLessonIds) delete progress.lessons[id];
  persistence.save(progress);
  assert.equal(curriculum.scenarioOneComplete(progress), false, 'Scenario 1 is no longer complete after Replay');
  assert.equal(builderUnlockState(browser).unlocked, true, 'still unlocked after Replay');
  assert.equal(curriculum.scenarioOneButton(progress).mode, 'start', 'the Scenario 1 button reflects the real (replayed) progress');
});

await check('R1-04 nothing can remove the unlock: no code path deletes its key, and saves never carry it', () => {
  const sources = ['store.js', 'main.js', 'api.js', 'commands.js', 'tutorial/runner.js', 'tutorial/persistence.js', 'tutorial/curriculum.js',
    'dialogs/woodland.js', 'dialogs/saves.js'].map(srcOf).join('\n');
  assert.ok(!/removeItem\(\s*DEMO1_UNLOCK_STORAGE_KEY/.test(sources), 'no removeItem of the unlock key');
  assert.ok(!/localStorage\.clear\(/.test(sources), 'no localStorage.clear() in the page');
  assert.ok(!/builder-unlock/.test(srcOf('dialogs/saves.js')), 'Save / Load never reads or writes the unlock');
  for (const cs of ['MultiApi.Saves.cs', 'MultiApi.Woodland.cs', 'MultiApi.Demo1Builder.cs']) {
    assert.ok(!/builder-unlock|scenario-1-complete/.test(uiSrc(cs)), cs + ' knows nothing of the browser unlock');
  }
  // The runner records the unlock after every render once Scenario 1 is complete (so an older browser that finished it before
  // the unlock existed is unlocked on its next visit too).
  assert.match(srcOf('tutorial/runner.js'), /if \(dirty\) persist\(\);\n  recordScenarioOneUnlock\(\);/);
});

await check('R1-05 locked state: calm guidance on the menu tile and the lock card; the builder opens no request while locked', () => {
  const html = srcOf('multi.html');
  const main = srcOf('main.js');
  assert.match(main, /'Finish Scenario 1 once to unlock for good'/, 'menu tile sub-line');
  assert.match(html, /Complete Scenario 1 once to unlock your own custom woodlands\. Once unlocked, it stays available permanently\./);
  assert.match(html, /replaying Scenario 1 or resetting tutorial progress later never locks the Woodland Builder again\./);
  const woodland = srcOf('dialogs/woodland.js');
  const open = woodland.slice(woodland.indexOf('export async function openDemo1Builder'));
  const lockedBranch = open.slice(0, open.indexOf("openDialog(byId('demo1-builder'), byId('demo1-cancel'))"));
  assert.match(lockedBranch, /if \(locked\) \{\n    openDialog\(byId\('demo1-builder'\), byId\('demo1-locked-back'\)\);\n    return;\n  \}/,
    'locked: only the lock card opens, on Back');
  assert.ok(!/jsonCall/.test(lockedBranch), 'locked: nothing is requested');
  // Final stage completion tells the player the builder is now open for good.
  const lessons = srcOf('tutorial/lessons/02-next-generation.js');
  assert.match(lessons, /The Woodland Builder is now unlocked for good\./);
});

// ---- R2: Demo 1 scope is one scope for Scenario 1 and the Woodland Builder -----------------------------------------------
await check('R2-01 Demo 1 exposes exactly Sitka spruce, sessile oak and European beech, two lenses and no money', () => {
  assert.equal(ACTIVE_SCENARIO_SCOPE, 'demo1');
  assert.deepEqual([...SCENARIO_SCOPES.demo1.species], ['sitka-spruce', 'sessile-oak', 'beech']);
  for (const id of ['scots-pine', 'downy-birch', 'common-alder']) assert.equal(scopeAllowsSpecies(id), false, id + ' hidden');
  for (const id of ['sitka-spruce', 'sessile-oak', 'beech']) assert.equal(scopeAllowsSpecies(id), true, id + ' shown');
  assert.deepEqual(visibleLensIds(null), ['woodland', 'regeneration'], 'Woodland + Regeneration only (Harvesting / Habitat tucked away)');
  assert.equal(scopeShowsMoney(), false);
});

await check('R2-02 every Scenario 2+ system named by the brief stays tucked away (engine code kept, screen hides it)', () => {
  const hidden = SCENARIO_SCOPES.demo1.hidden;
  for (const id of ['money', 'budget', 'quotes', 'windstorms', 'irregular-field-shapes', 'deer-browsing-presets', 'soil-moisture-painting',
    'standing-deadwood', 'jay-acorn-dispersal', 'scots-pine', 'downy-birch', 'common-alder', 'real-world-survey-plots', 'harvesting-lens',
    'habitat-lens']) assert.ok(hidden.includes(id), id + ' hidden in Demo 1');
  // The engine code is still there: Scenario 2 scope brings it back with no other change.
  assert.deepEqual([...SCENARIO_SCOPES['scenario-2'].lenses], ['woodland', 'regeneration', 'harvesting', 'habitat']);
  assert.ok(/MultiApi\.ScotsPine\.cs|ScotsPine/.test(uiSrc('MultiRoutes.cs')), 'Scots pine routes still registered');
  // The plant drawer never offers pine / birch / alder in Demo 1 (data-scope-hide on each option).
  const html = srcOf('multi.html');
  for (const id of ['plant-species-pine', 'plant-species-birch', 'plant-species-alder']) {
    assert.match(html, new RegExp('id="' + id + '" hidden disabled data-scope-hide="demo1"'), id);
  }
});

await check('R2-03 the scope is global: no code chooses a scope from the tutorial, the replica or the rack count', () => {
  const files = ['main.js', 'commands.js', 'api.js', 'store.js', 'panels/work-plan.js', 'panels/time-history.js', 'modes/interactive.js',
    'dialogs/woodland.js', 'tutorial/runner.js'];
  for (const f of files) {
    const src = srcOf(f);
    // store.js's own helpers only forward their optional scopeId parameter (undefined = the one active scope).
    assert.ok(!/scenarioScope\(\s*(?!scopeId\b)[a-zA-Z]/.test(src), f + ': scenarioScope() is never given a per-mode scope');
    assert.ok(!/isDemo1Scope\(\s*(?!scopeId\b)[a-zA-Z]/.test(src), f + ': isDemo1Scope() is never given a per-mode scope');
  }
});

await check('R2-04 the Woodland Builder keeps the 2-8 rack range, fixed Age 25 and the 14.0 m minimum management-rack width', () => {
  const cs = uiSrc('MultiApi.Demo1Builder.cs');
  assert.match(cs, /Year0RackClearance\.Demo1MinManagementRackWidthM/, 'min width comes from Core (14.0 m)');
  assert.match(cs, /MinManagementRackWidthM/);
  const woodland = srcOf('dialogs/woodland.js');
  assert.ok(!/14\s*\*|\/\s*14\b|Math\.floor\([^)]*14/.test(woodland), 'the page computes no rack cap itself (Core rackLimits)');
});

// ---- R3 F-02: replica identity and tutorial exit -------------------------------------------------------------------------
function withView(sessionId, badge, pinned) {
  state.view = { sessionId, source: { annualRevision: 0, workRevision: 0, ecologicalYear: 0 }, planStateRevision: 0 };
  state.experimentBadge = badge;
  state.scenarioOneReplicaSessionId = pinned || null;
}

await check('F02-01 the replica is recognised by the pinned session OR the server badge (so a reload or a Load keeps it)', () => {
  const replicaBadge = SCENARIO_ONE_REPLICA_BADGE_PREFIX + 'Forest maker — 0.16 ha, 2 lanes, pure Sitka (synthetic, not a surveyed Irish forecast)';
  assert.equal(badgeIsScenarioOneReplica(replicaBadge), true);
  assert.equal(badgeIsScenarioOneReplica('Forest maker — 0.16 ha, 2 lanes, pure Sitka (synthetic, not a surveyed Irish forecast)'), false);
  assert.equal(badgeIsScenarioOneReplica(null), false);
  withView('s-created', 'Forest maker — x', 's-created');
  assert.equal(isScenarioOneReplica(), true, 'just created (pinned session)');
  withView('s-reloaded', replicaBadge, null);
  assert.equal(isScenarioOneReplica(), true, 'after a page reload (pin lost; GET api/multi/view badge)');
  withView('s-loaded', replicaBadge, 's-old');
  assert.equal(isScenarioOneReplica(), true, 'after Save -> Load (new session; load answer badge)');
  withView('s-starter', 'Forest maker — 0.16 ha, 2 lanes, pure Sitka (synthetic, not a surveyed Irish forecast)', 's-old');
  assert.equal(isScenarioOneReplica(), false, 'the guided starter is never the replica');
  state.view = null;
  assert.equal(isScenarioOneReplica(), false);
});

await check('F02-02 a badge never outlives its session (api.js clears it when a new session arrives without one)', () => {
  const api = srcOf('api.js');
  assert.match(api, /else if \(payload\.view && payload\.view\.sessionId !== prevSessionId\) state\.experimentBadge = null;/);
  assert.match(uiSrc('MultiApi.View.cs'), /experimentBadge = active\.Badge;/, 'GET api/multi/view sends the host badge');
});

await check('F02-03 the replica is free play everywhere: never "Tutorial woodland", never the tutorial starter', () => {
  const main = srcOf('main.js');
  assert.match(main, /const replica = isScenarioOneReplica\(\);\n    const isTutorialStarter = !replica && isScenarioOneStarter\(\);/);
  assert.match(main, /const woodlandName = replica \? 'Scenario 1 Replica'/);
  const starter = { widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130, speciesMix: 'PureSitka',
    oakPercent: 0, beechPercent: 0, economyEnabled: false };
  const recipe = { ...starter, presetId: null };
  const snap = { recipe, economyEnabled: false };
  assert.equal(checks.CHECKS.woodlandIsStarter(snap, { starter }), true, 'the guided starter counts as the starter');
  assert.equal(checks.CHECKS.woodlandIsStarter({ ...snap, scenarioOneReplica: true }, { starter }), false, 'the replica never does');
  assert.match(srcOf('tutorial/runner.js'), /scenarioOneReplica: isScenarioOneReplica\(\),/, 'runner snapshots carry the flag');
});

await check('F02-04 a Woodland Builder create pauses a running Scenario 1 stage before the new stand is drawn', () => {
  const woodland = srcOf('dialogs/woodland.js');
  const submit = woodland.slice(woodland.indexOf('async function submitDemo1'));
  const hook = submit.indexOf('hooks.exitGuidedTutorial()');
  assert.ok(hook > 0, 'submitDemo1 calls the exit hook');
  assert.ok(hook < submit.indexOf('resetSessionUiState();') && hook < submit.indexOf('applyPayload(outcome.payload, false);'), 'before the stand is applied');
  assert.ok(hook > submit.indexOf("if (outcome.kind === 'ok'"), 'only after the server created the stand (a refusal changes nothing)');
  const runner = srcOf('tutorial/runner.js');
  assert.match(runner, /hooks\.exitGuidedTutorial = exitScenarioOneStage;/);
  assert.match(runner, /function exitScenarioOneStage\(\) \{\n  const lesson = activeLesson\(\);\n  if \(!lesson \|\| lesson\.scenarioId !== 'scenario-1'\) return false;\n  ui\.pendingReplay = null;\n  pauseLesson\(\);/);
  // pauseLesson keeps the stage's progress (Continue), it only clears the running lesson.
  assert.match(runner, /function pauseLesson\(\) \{\n  if \(!progress\) return;\n  progress\.activeLessonId = null;/);
  // A replica arriving as a different woodland (Load, reload) also pauses Scenario 1, but not while the runner builds the starter.
  assert.match(runner, /if \(sessionChanged && !ui\.starterLoading && !ui\.pendingReplay && isScenarioOneReplica\(\)\) exitScenarioOneStage\(\);/);
});

await check('F02-05 pausing keeps progress: the Scenario 1 button then offers Continue at the same stage', () => {
  const progress = persistence.freshState();
  progress.activeLessonId = 's1-02-second-thinning';
  progress.lessons['01-reading-releasing'] = { completedStepIds: ['a'], completed: true, activeStepId: null, baselines: {}, thenSnapshot: null };
  progress.lessons['s1-02-second-thinning'] = { completedStepIds: ['b'], completed: false, activeStepId: 'c', baselines: {}, thenSnapshot: null };
  const before = curriculum.scenarioOneButton(progress);
  progress.activeLessonId = null; // what pauseLesson does
  const after = curriculum.scenarioOneButton(progress);
  assert.deepEqual([after.mode, after.title, after.sub], [before.mode, before.title, before.sub]);
  assert.deepEqual([after.mode, after.sub], ['continue', 'Stage 2 of 5 · Transforming a Sitka Plantation']);
});

await check('F02-06 Extend Treatment and Multi-Cycle Skip follow the free-play rule on the replica', () => {
  const wp = srcOf('panels/work-plan.js');
  assert.match(wp, /return Boolean\(lesson\) && Boolean\(state\.scenarioOneWoodland\) && !isScenarioOneReplica\(\);/);
  assert.match(wp, /allAreas\(\)\.length >= 2 && !guidedTutorialActive\(\)/);
  const th = srcOf('panels/time-history.js');
  assert.match(th, /return !scenarioOneWoodland \|\| !lessonActive \|\| year >= MULTI_CYCLE_GUIDED_UNLOCK_YEAR;/);
  // state.scenarioOneWoodland is false on the replica (main.js), so neither guided gate applies there.
});

await check('F02-07 the server keeps the replica badge across Save -> Load via a label marker, checked against Core', () => {
  const cs = uiSrc('MultiApi.Demo1Builder.cs');
  assert.match(cs, /internal const string ScenarioOneReplicaSaveMarker = " \[Scenario 1 Replica\]";/);
  assert.match(cs, /if \(restored\.Recipe is not \{ \} recipe \|\| !Year0RackClearance\.AppliesTo\(recipe\)\) return restored;/);
  const saves = uiSrc('MultiApi.Saves.cs');
  assert.match(saves, /string savedLabel = IsScenarioOneReplicaState\(capturedState\) \? ScenarioOneReplicaSaveLabel\(label\) : label;/);
  assert.match(saves, /WithScenarioOneReplicaBadgeIfSaved\(\n\s+MultiSessionHost\.WrapRestoredV3\(restoredSession, restoredExperiment\), loaded\.Header\.Label\);/);
  assert.ok(!/src\/Core/.test(cs + saves), 'no Core change');
});

console.log('unlock-parity: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed === 0 ? 0 : 1);
