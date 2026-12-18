// CCF Management/Launcher playtest fix pass (2026-12-17): browser-free checks. Pure functions are called directly; page
// wiring that needs a real browser is pinned by source checks here and exercised in drive-playtest-fixes.mjs.
//   node tests/playtest-fixes-20261217/playtest-fixes.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const multi = (path) => new URL('../../src/Ui/multi/' + path, import.meta.url);
const src = (path) => readFileSync(multi(path), 'utf8');
let passed = 0;
let failed = 0;
async function check(name, body) {
  try { await body(); passed += 1; console.log('ok   ' + name); }
  catch (error) { failed += 1; console.log('FAIL ' + name + '\n     ' + String(error && error.message || error).split('\n').join('\n     ')); }
}

const curriculum = await import(multi('tutorial/curriculum.js').href);
const store = await import(multi('store.js').href);
const cycling = await import(multi('candidate-cycling.js').href);
const lessons = await import(multi('tutorial/lessons/01-reading-releasing.js').href);
const runner = await import(multi('tutorial/runner.js').href);

const record = (done, completed = false) => ({ completedStepIds: done, completed, activeStepId: null, baselines: {}, thenSnapshot: null });
const progressWith = (lessonsById) => ({ schemaVersion: 1, opening: 'guided', activeLessonId: null, lessons: lessonsById, simplifyOverride: false });

await check('I1 the map title puts THE over the C of Continuous with the tighter stagger; the launcher title matches', () => {
  const css = src('intro/intro.css');
  assert.match(css, /\.pv \.title-screen\{--x:11cqw;--step:4\.2cqw\}/);
  assert.match(css, /\.t-cover\{margin-left:var\(--step\)\}/);
  const home = readFileSync(new URL('../../../CcfUnifiedLauncher/Desktop/Home.xaml', import.meta.url), 'utf8');
  assert.match(home, /Text="THE"/);
  assert.match(home, /Text="Continuous"[^>]*Margin="0,2,0,0"/);
  assert.match(home, /Text="Cover"[^>]*Margin="24,0,0,0"/);
});

await check('I2 Quit: hidden without the desktop app, asks only with unsaved work, posts one plain message', () => {
  const main = src('main.js');
  const html = src('multi.html');
  assert.match(html, /<button type="button" id="start-quit"[^>]*hidden/);
  assert.match(html, /id="start-settings-quit"[^>]*hidden>Quit the game</);
  assert.match(main, /type: 'ccf-quit-app'/);
  assert.match(main, /if \(unsaved !== false\) \{/, 'asks unless the server says nothing is unsaved');
  const walk = readFileSync(new URL('../../../CcfUnifiedLauncher/Core/RackWalk.cs', import.meta.url), 'utf8');
  assert.match(walk, /public const string QuitType = "ccf-quit-app";/);
});

await check('I3 stale Scenario 1 progress: dropped with no save, Load offered with saves, kept otherwise', () => {
  const started = progressWith({ '01-reading-releasing': record(['camera'], true), 's1-02-second-thinning': record(['review']), controls: record(['pan']) });
  assert.equal(curriculum.scenarioOneButton(started).mode, 'continue');
  assert.equal(curriculum.staleScenarioOneProgress(started, { startedFresh: true, savedGameCount: 0 }), 'drop');
  assert.equal(curriculum.staleScenarioOneProgress(started, { startedFresh: true, savedGameCount: 2 }), 'load');
  assert.equal(curriculum.staleScenarioOneProgress(started, { startedFresh: false, savedGameCount: 0 }), 'keep', 'a live woodland keeps Continue');
  assert.equal(curriculum.staleScenarioOneProgress(started, { startedFresh: true, savedGameCount: NaN }), 'keep', 'an unread save list changes nothing');
  const fresh = progressWith({ controls: record(['pan']) });
  assert.equal(curriculum.staleScenarioOneProgress(fresh, { startedFresh: true, savedGameCount: 0 }), 'keep', 'nothing to drop');
});

await check('I4 Restart Scenario 1 replays from Stage 1 with a fresh starter and clears only Scenario 1 records', () => {
  const plan = curriculum.scenarioOneRestartPlan();
  assert.ok(Object.isFrozen(plan));
  assert.equal(plan.lessonId, curriculum.scenarioOneLessonIds()[0]);
  assert.deepEqual([...plan.clearLessonIds].sort(), [...curriculum.scenarioOneLessonIds()].sort());
  assert.equal(plan.freshStarter, true);
  const html = src('multi.html');
  assert.match(html, /id="start-restart"[^>]*hidden/);
  assert.match(html, /<dialog id="app-confirm-dialog"/);
});

await check('I5 Begin Scenario 1 raises the opening veil before the Starting Menu closes', () => {
  const main = src('main.js');
  const begin = main.slice(main.indexOf('function onBriefingBegin'), main.indexOf('function onBriefingBegin') + 900);
  assert.ok(begin.indexOf('showOpeningVeil()') > -1 && begin.indexOf('showOpeningVeil()') < begin.indexOf('closeStartMenu'), begin);
  assert.match(src('multi.html'), /<div id="opening-veil" class="pv opening-veil" hidden>/);
});

await check('I6 Scenario 1 copy: a uniform, even-aged plantation competing for space and light; no "dark" or "closed canopy"', () => {
  const html = src('multi.html');
  assert.match(html, /uniform, even-aged Sitka spruce plantation whose trees compete for space and light/);
  assert.match(lessons.LESSON.intro, /uniform, even-aged plantation whose trees compete for space and light/);
  for (const text of [html, src('tutorial/lessons/01-reading-releasing.js')]) assert.doesNotMatch(text, /closed canopy|dark (plantation|stand|forest)/i);
});

await check('I7 Stand Inspection is hidden behind one flag: no rows in the controls card', () => {
  assert.equal(store.STAND_INSPECTION_ENABLED, false);
  const rows = store.SHORTCUTS.filter(([keys, text]) => /Stand Inspection/.test(keys + ' ' + text) || keys === 'I' || keys === 'Middle-click');
  assert.deepEqual(rows, []);
  const main = src('main.js');
  assert.match(main, /if \(!STAND_INSPECTION_ENABLED\) return false; \/\/ hidden for this build/);
  assert.match(main, /if \(!STAND_INSPECTION_ENABLED\) return; \/\/ hidden for this build: a middle click does nothing/);
  assert.match(main, /if \(!STAND_INSPECTION_ENABLED\) return; \/\/ hidden for this build: I does nothing/);
  assert.match(main, /button\.hidden = !STAND_INSPECTION_ENABLED \|\|/);
});

await check('I8 Step 8 points at Show Crop Candidates, even with Show Habitat Candidates still on', () => {
  const main = src('main.js');
  const body = main.slice(main.indexOf('function draftingWaveControl'), main.indexOf('function draftingWaveControl') + 900);
  assert.match(body, /if \(!state\.candidateFilter\.crop\) \{\s*return action\(byId\(byId\('overlays-panel'\)\.hidden \? 'overlays-toggle' : 'cand-crop-toggle'\)\);/);
  assert.doesNotMatch(body, /cand-habitat-toggle/);
});

await check('I9 tutorial card: narrower, taller cap, smaller compact text; page zoom keys and Ctrl+wheel are blocked', () => {
  const css = src('multi.css');
  assert.match(css, /--s2-rail-w: 80px; --s2-card-w: 352px;/);
  assert.match(css, /--s2-rail-w: 66px; --s2-card-w: 276px;/);
  assert.doesNotMatch(css, /max-height: calc\(100vh - var\(--s2-rail-top\) - 112px\)/);
  assert.match(css, / {2}\.tutorial-dock \.tutorial-step-prompt \{ font-size: 1\.18rem; \}\n {2}\.tutorial-dock \.tutorial-step-note \{ font-size: \.85rem; line-height: 1\.45; \}/);
  const k = (key, mods = {}) => store.isPageZoomKey({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });
  for (const key of ['+', '=', '-', '_', '0']) assert.equal(k(key, { ctrlKey: true }), true, 'Ctrl+' + key);
  assert.equal(k('=', { metaKey: true }), true, 'Cmd+=');
  assert.equal(k('-'), false, 'plain - stays map zoom');
  assert.equal(k('=', { ctrlKey: true, altKey: true }), false);
  assert.equal(k('a', { ctrlKey: true }), false);
  assert.equal(store.isPageZoomWheel({ ctrlKey: true }), true);
  assert.equal(store.isPageZoomWheel({ ctrlKey: false }), false);
  assert.match(src('main.js'), /window\.addEventListener\('wheel', \(event\) => \{ if \(isPageZoomWheel\(event\)\) event\.preventDefault\(\); \}, \{ capture: true, passive: false \}\);/);
});

await check('I10 Skip to Review: one short line, no small print', () => {
  const history = src('panels/time-history.js');
  const review = history.slice(history.indexOf("openSkipDialog({ kind: 'review'"), history.indexOf("openSkipDialog({ kind: 'review'") + 700);
  assert.match(review, /note: '',/);
  assert.doesNotMatch(review, /Nothing is marked|REVIEW_INTERVAL_NOTE/);
  assert.match(history, /byId\('skip-note'\)\.hidden = !copy\.note;/);
});

await check('I11 the review steps say the review panel opens on the right by itself', () => {
  const steps = Object.fromEntries([...lessons.LESSON.steps, ...lessons.STAGE_2.steps].map((s) => [s.id, s]));
  assert.match(steps.advance1.note, /review panel opens automatically on the right/);
  assert.match(steps.growthResponse.note, /^The review panel has opened automatically on the right/);
  assert.match(steps.growthResponse.how, /^If you closed the panel, choose More, then Results/);
  assert.match(steps.advance2.note, /review panel opens automatically on the right/);
});

await check('I12 Tab: a tick box, radio or slider does not keep Tab; text fields, selects and editable text do', () => {
  const keeps = cycling.keepsTabForTyping;
  for (const type of ['checkbox', 'radio', 'range', 'button', 'submit', 'color', 'CHECKBOX']) assert.equal(keeps({ tag: 'input', type }), false, type);
  for (const type of [null, 'text', 'search', 'number', 'email']) assert.equal(keeps({ tag: 'input', type }), true, String(type));
  assert.equal(keeps({ tag: 'textarea' }), true);
  assert.equal(keeps({ tag: 'select' }), true);
  assert.equal(keeps({ tag: 'div', editable: true }), true);
  assert.equal(keeps({ tag: 'button' }), false);
  assert.equal(keeps(null), false);
  // With a tick box focused (typingContext now false), the Wave 4 lock gives Tab to the map again.
  assert.equal(cycling.mapWorkspaceOwnsTab({ key: 'Tab', mapReady: true, typingContext: false }), true);
  assert.equal(cycling.mapWorkspaceOwnsTab({ key: 'Tab', mapReady: true, typingContext: true }), false);
  const main = src('main.js');
  assert.match(main, /typingContext: isTextEntryContext\(event\.target\),/);
  assert.match(main, /\} else if \(isTypingContext\(event\.target\) && !\(event\.key === 'Tab' && !isTextEntryContext\(event\.target\)\)\) return;/);
  assert.match(main, /isTextEntryContext\(event\.target\)\),\n {6}focus: candidateTabFocus\(\),/);
});

await check('I13 Stage 2 keeps Extend Treatment available while marking and executing; the tab follows the card at once', () => {
  const byId = Object.fromEntries(lessons.STAGE_2.steps.map((s) => [s.id, s]));
  assert.equal(byId.wave2.extendTreatment, true);
  assert.equal(byId.execute.extendTreatment, true);
  assert.equal(byId.review.extendTreatment, undefined, 'reading steps keep the lesson focused');
  assert.match(byId.wave2.how, /open the Extend tab on the right/);
  assert.equal(lessons.LESSON.steps.find((s) => s.id === 'rack2-thinning').extendTreatment, true, 'Stage 1 unchanged');
  const main = src('main.js');
  assert.match(main, /tutorialAfterRender\(state\);\n {4}syncTutorialDock\(\);\n(?: {4}\/\/.*\n)+ {4}if \(byId\('extend-tab'\)\.disabled === extendTreatmentAvailable\(\)\) renderExtendTreatment\(\);/);
});

// ---- Repair round 1 (2026-12-18) --------------------------------------------------------------------------------------------
await check('B1 Skip to Review replies carry the unsaved-work flag; Quit asks the page server before it closes', () => {
  const history = readFileSync(new URL('../../src/Ui/MultiApi.History.cs', import.meta.url), 'utf8');
  const skip = history.slice(history.indexOf('private async Task SkipMultiYearsAsync'), history.indexOf('private Task ReadMultiHistoryIndexAsync'));
  assert.match(skip, /hasUnsavedProgress = active\.HasUnsavedProgress;/);
  assert.equal((skip.match(/frame\.PruneLogTruncated, hasUnsavedProgress\), ResponseJson\)/g) || []).length, 2, 'both the refusal and the normal reply');
  assert.match(history, /private sealed record MultiSkipPayload\([\s\S]*?bool PruneLogTruncated = false,\n {8}bool HasUnsavedProgress = false\);/);
  const main = src('main.js');
  const quit = main.slice(main.indexOf('async function unsavedProgressNow'), main.indexOf('// Restart Scenario 1 asks first'));
  assert.match(quit, /jsonCall\('api\/multi\/woodland\/options', 'GET'\)/);
  assert.match(quit, /if \(unsaved !== false\) \{/);
  assert.ok(quit.indexOf('await unsavedProgressNow()') < quit.indexOf("host.postMessage({ type: 'ccf-quit-app' })"));
});

await check('B2 Extend stays available on advance2, after the Rack 1 plan is executed and before the year moves on', () => {
  const byId = Object.fromEntries(lessons.STAGE_2.steps.map((s) => [s.id, s]));
  assert.equal(byId.advance2.extendTreatment, true);
  assert.match(byId.advance2.how, /open the Extend tab on the right/);
  // Eligibility stays Core's: the page only opens the tab; the preview and accept routes are unchanged.
  assert.match(src('panels/work-plan.js'), /\(!guidedTutorialActive\(\) \|\| tutorialStepAllowsExtend\(\)\)\);/);
});

await check('B3 the 2.5D toolbar slides right of the tools rail and tutorial card when centring would cover the card', () => {
  const css = src('multi.css');
  assert.match(css, /\.ov-foot-pops \{ container-type: inline-size; \}/);
  assert.match(css, /\.ov-foot-pops > \.view25d-tools \{ translate: max\(0px, calc\(var\(--s2-rail-w\) \+ 2 \* var\(--s2-card-gap\) \+ var\(--s2-card-w\) - 50cqw \+ 50%\)\) 0; \}/);
});

await check('B4 a Scenario 1 starter that has moved on is not fresh: Restart is offered and Start builds a new one', () => {
  const fresh = runner.starterWoodlandFresh;
  assert.equal(fresh({ view: { source: { ecologicalYear: 0 } }, hasUnsavedProgress: false }), true);
  assert.equal(fresh({ view: { source: { ecologicalYear: 4 } }, hasUnsavedProgress: false }), false, 'a later year');
  assert.equal(fresh({ view: { source: { ecologicalYear: 0 } }, hasUnsavedProgress: true }), false, 'unsaved marks at Year 0');
  assert.equal(fresh({ view: null, hasUnsavedProgress: false }), false);
  const runnerSrc = src('tutorial/runner.js');
  assert.match(runnerSrc, /const reusable = !starting \|\| starterWoodlandFresh\(state\);/);
  assert.match(runnerSrc, /const starter = needsStarter \? \{ \.\.\.lesson\.starter, freshReplay: !reusable \} : null;/);
  assert.match(src('main.js'), /byId\('start-restart'\)\.hidden = !\(s1\.mode === 'continue' \|\| scenarioOneUnderWay\(\)\);/);
});

await check('N2 only loadable or recoverable saves count against a phantom Continue', () => {
  assert.match(src('main.js'), /slots\.filter\(\(slot\) => slot && \(slot\.canLoad === true \|\| slot\.recoverable === true\)\)\.length/);
});

await check('N3 Stage 2 says Spacebar adds from the map; a focused tick box keeps its own Spacebar', () => {
  const wave2 = lessons.STAGE_2.steps.find((s) => s.id === 'wave2');
  assert.match(wave2.note, /click Add to Fell plan/);
  assert.doesNotMatch(wave2.note, /press Spacebar/);
  assert.match(wave2.how, /From the map, press 1 to 5 to tick rivals, then Spacebar to add them\. \(When a tick box has focus, Spacebar ticks or unticks it\.\)/);
});

console.log('playtest-fixes-20261217: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed === 0 ? 0 : 1;
