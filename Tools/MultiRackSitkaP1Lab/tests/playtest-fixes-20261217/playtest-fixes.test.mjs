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
const rules = await import(new URL('./predicates.mjs', import.meta.url).href);

const record = (done, completed = false) => ({ completedStepIds: done, completed, activeStepId: null, baselines: {}, thenSnapshot: null });
// A view exactly as a new session reports it (all engine revisions 0, no work, no history), optionally changed.
const untouched = (change = {}) => {
  const view = { sessionId: 's1', planStateRevision: 0, pending: [], approved: null, events: [], ...change.view,
    source: { ecologicalYear: 0, annualRevision: 0, workRevision: 0, ...change.source } };
  if ('planStateRevision' in change) view.planStateRevision = change.planStateRevision;
  return { view, hasUnsavedProgress: false };
};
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
  assert.match(main, /const decision = quitDecision\(facts\);\n {4}if \(decision === 'drop'\) return;\n {4}if \(decision === 'ask'\) \{/, 'asks unless the server says nothing is unsaved (repair round 2: quitDecision)');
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
  // 0fa08e261 retired Stage 5; a restart also clears the record an older save may still hold for it, and nothing else.
  assert.equal(curriculum.RETIRED_LESSON, 's1-05-fifty-year-woodland');
  assert.equal(curriculum.lessonById(curriculum.RETIRED_LESSON), null, 'the retired stage is not in the course');
  assert.deepEqual([...plan.clearLessonIds].sort(), [...curriculum.scenarioOneLessonIds(), 's1-05-fifty-year-woodland'].sort());
  assert.equal(plan.freshStarter, true);
  const html = src('multi.html');
  assert.match(html, /id="start-restart"[^>]*hidden/);
  assert.match(html, /<dialog id="app-confirm-dialog"/);
});

await check('I5 Begin Scenario 1 swaps the Starting Menu for the opening veil in one go, before any woodland work', () => {
  const main = src('main.js');
  // 852f60af6: Begin on the briefing hands its plan to startGuidedScenario. 4b2fdf2f2: the menu closes first, because closing
  // it lifts the inert flags the veil then sets again. Nothing may run between the two, or the 2D map could flash up.
  assert.match(main, /function onBriefingBegin\(\) \{\n {4}const plan = briefingPlan;\n {4}briefingPlan = null;\n {4}if \(plan\) startGuidedScenario\(plan\);\n {2}\}/);
  assert.match(main, /\n {2}function startGuidedScenario\(\{ restart, discardConfirmed \}\) \{\n {4}closeStartMenu\(false\);\n {4}showOpeningVeil\(\);\n {4}if \(restart\) restartScenarioOne\(startOpeningWalk\);/);
  // Track B 2026-12-23: the same element is now the page's one loading screen and is visible from the first paint.
  assert.match(src('multi.html'), /<div id="opening-veil" class="pv opening-veil" data-loading-reason="first-paint" aria-busy="true">/);
});

await check('I6 Scenario 1 copy: a uniform, even-aged plantation competing for space and light; no "dark" or "closed canopy"', () => {
  const html = src('multi.html');
  // 7ae5b06a1 gave the briefing's opening paragraph to the Rack 1 task; its "Initial state" panel describes the plantation.
  assert.match(html, /<div><b>INITIAL STATE<\/b><span class="sub">Even-aged Sitka plantation<\/span><\/div>/);
  assert.match(html, /<h4>Initial state<\/h4><ul><li>Largely one species<\/li><li>Similar ages and sizes<\/li><li>Regular plantation spacing<\/li><\/ul>/);
  // The four-stage course has no lesson introduction: the opening card gives the setting and the mark card the competition.
  const steps = Object.fromEntries(lessons.LESSON.steps.map((s) => [s.id, s]));
  assert.equal(steps['look-around'].overhead.prompt, 'Welcome to the Stand Map.');
  assert.equal(steps.mark.prompt, 'Which crowns crowd your Crop Tree?');
  assert.match(steps.mark.why, /^Removing a competing neighbour to give the crown room is called releasing it\./);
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
  assert.match(css, /--s2-card-top: 76px; --s2-card-w: 352px;/);
  assert.match(css, /--s2-card-top: 62px; --s2-card-w: 276px;/);
  assert.doesNotMatch(css, /--s2-rail-/);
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

await check('I11 the results open on the right by themselves after a year or a review skip; the cards no longer send the player there', () => {
  // The four-stage course (0fa08e261) ends each stage on its advance step and compares trees at the start of the next, so the
  // cards stopped describing the panel. It still opens by itself, which is what the player relied on.
  const advance = src('commands.js').match(/export function sendAdvance\(consent\) \{[\s\S]*?\n {2}\}/)[0];
  assert.match(advance, /' → ' \+ record\.yearAfter[\s\S]*showPane\('history'\);/, 'Advance Year');
  assert.match(src('panels/time-history.js'), /applyPayload\(p, false\);\n {4}\}\n {4}showPane\('history'\);/, 'Skip to Review');
  assert.doesNotMatch(JSON.stringify(curriculum.LESSONS), /Review Snapshot|opens automatically/, 'no card names a panel title that is gone');
  assert.equal(lessons.LESSON.steps.at(-1).id, 'advance1');
  assert.equal(lessons.STAGE_2.steps.at(-1).id, 'advance2');
  assert.match(lessons.STAGE_2.steps.find((s) => s.id === 'review').prompt, /Then vs\. Now/);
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
  // 0fa08e261 moved the flag from single cards to the lesson, so no Stage 2 card can lose the tab.
  assert.equal(lessons.STAGE_2.extendTreatment, true);
  assert.match(src('tutorial/runner.js'), /'data-tutorial-extend': lesson\.extendTreatment \|\| step\.extendTreatment \? 'true' : null,/, 'the card carries the lesson flag');
  assert.match(byId.wave2.how, /^Open the Extend tab\. Use Rack 1 as the source and tick Rack 2 as the target\./);
  assert.equal(lessons.LESSON.extendTreatment, undefined, 'Stage 1 still opens Extend only on its own cards');
  assert.deepEqual(lessons.LESSON.steps.filter((s) => s.extendTreatment).map((s) => s.id), ['rack2-thinning', 'thinning-execute']);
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
  assert.match(quit, /fetch\('api\/multi\/woodland\/options', \{ method: 'GET'/);
  assert.ok(quit.indexOf('await unsavedProgressNow()') < quit.indexOf("host.postMessage({ type: 'ccf-quit-app' })"));
});

await check('B2 Extend stays available on advance2, after the Rack 1 plan is executed and before the year moves on', () => {
  const byId = Object.fromEntries(lessons.STAGE_2.steps.map((s) => [s.id, s]));
  assert.ok(byId.advance2, 'the year step is part of Stage 2');
  assert.equal(lessons.STAGE_2.extendTreatment || byId.advance2.extendTreatment, true, 'the lesson flag covers it');
  assert.equal(lessons.STAGE_2.steps.find((s) => s.extendTreatment === false), undefined, 'and no card switches it off');
  // Eligibility stays Core's: the page only opens the tab; the preview and accept routes are unchanged.
  assert.match(src('panels/work-plan.js'), /\(!guidedTutorialActive\(\) \|\| tutorialStepAllowsExtend\(\)\)\);/);
});

await check('B3 the tools sit below the tutorial and slide left to clear the minimap', () => {
  const css = src('multi.css');
  assert.match(css, /\.ov-foot-pops \{ [^}]*container-type: inline-size; \}/);
  assert.match(css, /--foot-space: calc\(var\(--s2-foot-h\) \+ max\(48px, var\(--map-tools-h, 0px\) \+ 8px\)/);
  assert.match(src('main.js'), /setProperty\('--map-tools-h', row\.contentRect\.height \+ 'px'\)/);
  assert.match(css, /\.map-tool-row \{ translate: min\(0px, calc\(50cqw - 50% - var\(--s2-minimap-w\)\)\) 0; \}/);
});

await check('B4 a Scenario 1 starter that has moved on is not fresh: Restart is offered and Start builds a new one', () => {
  const fresh = runner.starterWoodlandFresh;
  assert.equal(fresh(untouched()), true);
  assert.equal(fresh(untouched({ source: { ecologicalYear: 4, annualRevision: 4 } })), false, 'a later year');
  assert.equal(fresh({ ...untouched(), hasUnsavedProgress: true }), false, 'unsaved marks at Year 0');
  assert.equal(fresh({ view: null, hasUnsavedProgress: false }), false);
  const runnerSrc = src('tutorial/runner.js');
  assert.match(runnerSrc, /const reusable = !starting \|\| starterWoodlandFresh\(state\);/);
  assert.match(runnerSrc, /const starter = needsStarter \? \{ \.\.\.lesson\.starter, freshReplay: !reusable, discardConfirmed \} : null;/);
  assert.match(src('main.js'), /byId\('start-restart'\)\.hidden = !\(s1\.mode === 'continue' \|\| scenarioOneUnderWay\(\)\);/);
});

await check('N2 only loadable or recoverable saves count against a phantom Continue', () => {
  assert.match(src('main.js'), /slots\.filter\(\(slot\) => slot && \(slot\.canLoad === true \|\| slot\.recoverable === true\)\)\.length/);
});

await check('N3 Spacebar adds ticks from the map and the lesson says so once; a focused tick box keeps its own Spacebar', () => {
  // Stage 1 teaches the keys on the two halves of Rack 1. Stage 2 chooses rivals in the Tree panel and does not repeat them.
  assert.match(lessons.LESSON.steps.find((s) => s.id === 'rack1-framework').how, /Use 1–5 to tick rivals and Spacebar to add just those ticks\.$/);
  assert.doesNotMatch(JSON.stringify(lessons.STAGE_2), /Spacebar/);
  assert.match(lessons.STAGE_2.steps.find((s) => s.id === 'follow-up').overhead.how, /Check rivals in the Tree panel\./);
  assert.match(new Map(store.SHORTCUTS).get('Spacebar'), /^Add the ticked competitors to the Fell Plan .* Keyboard focus stays on the map/);
  // The page leaves every key but Tab to a focused input, tick boxes included, so Space ticks or unticks it.
  const main = src('main.js');
  const typing = new Function('document', 'return ' + main.match(/function isTypingContext\(target\) \{[\s\S]*?\n {2}\}/)[0])({});
  assert.equal(typing({ localName: 'input', type: 'checkbox' }), true, 'a tick box');
  assert.equal(typing({ localName: 'button', closest: () => null }), false, 'not a button');
  assert.match(main, /\} else if \(isTypingContext\(event\.target\) && !\(event\.key === 'Tab' && !isTextEntryContext\(event\.target\)\)\) return;/);
});

// ---- Repair round 2 (2026-12-18) --------------------------------------------------------------------------------------------
await check('F1 Quit: a timed-out, superseded or out-of-date check never closes the app; only a current "nothing unsaved" does', () => {
  const d = store.quitDecision;
  const base = { superseded: false, woodlandChanged: false, busy: false, menuOpen: true, serverUnsaved: false, pageUnsaved: false };
  assert.equal(d(base), 'quit', 'current answer, nothing unsaved anywhere');
  assert.equal(d({ ...base, serverUnsaved: null }), 'ask', 'timeout or failure: ask');
  assert.equal(d({ ...base, serverUnsaved: true }), 'ask');
  assert.equal(d({ ...base, pageUnsaved: true }), 'ask', 'the page knows of unsaved work the old answer missed');
  assert.equal(d({ ...base, busy: true }), 'ask');
  assert.equal(d({ ...base, superseded: true }), 'drop', 'a newer Quit took over');
  assert.equal(d({ ...base, woodlandChanged: true }), 'ask', 'answer about an older woodland, menu still open');
  assert.equal(d({ ...base, woodlandChanged: true, menuOpen: false }), 'drop', 'answer about an older woodland, player gone');
  for (const facts of [{ ...base, superseded: true }, { ...base, woodlandChanged: true }, { ...base, woodlandChanged: true, menuOpen: false },
    { ...base, serverUnsaved: null }, { ...base, busy: true }]) assert.notEqual(d(facts), 'quit', JSON.stringify(facts));
  const main = src('main.js');
  const quit = main.slice(main.indexOf('async function unsavedProgressNow'), main.indexOf('// Restart Scenario 1 asks first'));
  assert.match(main, /const QUIT_CHECK_MS = 5000;/);
  assert.match(quit, /if \(quitCheck\) quitCheck\.controller\.abort\(\);/, 'a newer Quit cancels the older check');
  assert.match(quit, /const timer = window\.setTimeout\(\(\) => check\.controller\.abort\(\), QUIT_CHECK_MS\);[\s\S]*signal: check\.controller\.signal[\s\S]*await response\.json\(\)[\s\S]*finally \{ window\.clearTimeout\(timer\); \}/,
    'one timer covers the headers and the body');
  assert.doesNotMatch(quit, /state\.hasUnsavedProgress\s*=(?!=)/, 'the check never writes the page flag');
  assert.ok(rules.quitStayedSafe({ quitPosts: 0, page: true, server: true }));
  assert.equal(rules.quitStayedSafe({ quitPosts: 1, page: false, server: true }), false, 'the reviewed failure: flag cleared and quit posted');
});

await check('F2 a Year-0 starter is fresh only when untouched: an edited (even saved) woodland is not; Begin asks in Scenario 1 words', () => {
  const fresh = runner.starterWoodlandFresh;
  assert.equal(fresh(untouched()), true, 'a new session');
  assert.equal(fresh(untouched({ planStateRevision: 1 })), false, 'a Crop Tree marked and saved: plan revision 1, nothing unsaved');
  assert.equal(fresh(untouched({ source: { workRevision: 1 } })), false, 'an executed plan');
  assert.equal(fresh(untouched({ source: { annualRevision: 1 } })), false, 'a year stepped');
  assert.equal(fresh(untouched({ view: { pending: [{ treeId: 'x' }] } })), false, 'pending work');
  assert.equal(fresh(untouched({ view: { approved: { orders: [] } } })), false, 'an approved plan');
  assert.equal(fresh(untouched({ view: { events: [{}] } })), false, 'history');
  const main = src('main.js');
  assert.match(main, /return \{ title: 'Restart Scenario 1\?', text: 'Your unsaved progress \(Year ' \+ year \+ '\) will be lost\.', confirm: 'Restart Scenario 1' \};/);
  // 852f60af6: the question comes on Start, before the briefing; the answer travels with the briefing's plan to Begin.
  assert.match(main, /const discard = scenarioOneBeginDiscard\(\);\n {4}if \(discard && !\(await askToConfirm\(scenarioOneDiscardQuestion\(discard\.year\)\)\)\) return;\n {4}openBriefing\(\{ restart: false, discardConfirmed: Boolean\(discard\) \}\);/,
    'asked before the briefing and the veil; Cancel changes nothing');
  assert.match(main, /beginScenarioOne\(startOpeningWalk, \{ discardConfirmed: Boolean\(discardConfirmed\) \}\)/);
  assert.match(main, /askToConfirm\(unsaved \? scenarioOneDiscardQuestion\(state\.view\.source\.ecologicalYear\) :/, 'Restart uses the same words');
});

await check('F3 the mixed Extend rule fails when the preview ignores the new pending removal', () => {
  const executed = { state: 'ready', year: 4, pending: 0, removals: 2, source: { removed: 2, window: 'read from the trees already felled this year' } };
  const good = { state: 'ready', year: 4, pending: 1, removals: 3, source: { removed: 3, window: 'read from the trees marked to fell and the trees already felled this year' } };
  assert.equal(rules.extendMixedOk(executed, good, 1), true, 'the real run');
  const ignored = { ...good, removals: 2, source: { removed: 2, window: 'read from the trees already felled this year' } };
  assert.equal(rules.extendMixedOk(executed, ignored, 1), false, 'pending ignored');
  // The round-1 rule accepted exactly this input:
  const oldRule = (e, m) => m.state === 'ready' && m.pending > 0 && m.source && m.source.removed >= e.source.removed && m.removals > 0;
  assert.equal(oldRule(executed, ignored), true, 'the old rule was lenient');
  assert.equal(rules.extendMixedOk(executed, { ...good, source: { ...good.source, window: 'read from the trees marked to fell' } }, 1), false, 'executed removals dropped');
  assert.equal(rules.extendMixedOk(executed, { ...good, source: { ...good.source, removed: 4 } }, 1), false, 'counted twice');
  assert.equal(rules.extendMixedOk(executed, { ...good, removals: 0 }, 1), false, 'no Rack 2 proposal');
});

await check('F4 the Begin-over-unsaved rule fails on a silent discard and on a Cancel that loses the woodland', () => {
  assert.equal(rules.beginOverUnsavedAsked('discard'), true);
  for (const next of ['walk', 'generic', null]) assert.equal(rules.beginOverUnsavedAsked(next), false, String(next));
  const before = { sessionId: 'y4', year: 4, walks: 1 };
  // The round-1 rule passed a silent discard (walk at once, new session at Year 0):
  const oldRule = (second) => second.sessionId !== before.sessionId && second.year === 0;
  assert.equal(oldRule({ sessionId: 'new', year: 0 }), true, 'the old rule was lenient');
  assert.equal(rules.cancelKeptWoodland(before, { sessionId: 'y4', year: 4, unsaved: true, walks: 1, walkOpen: false }), true);
  assert.equal(rules.cancelKeptWoodland(before, { sessionId: 'new', year: 0, unsaved: false, walks: 1, walkOpen: false }), false, 'Cancel replaced the woodland');
  assert.equal(rules.cancelKeptWoodland(before, { sessionId: 'y4', year: 4, unsaved: true, walks: 2, walkOpen: true }), false, 'Cancel still opened a walk');
  assert.equal(rules.freshStarterWalk(before, { sessionId: 'new', year: 0, plan: 0 }), true);
  assert.equal(rules.freshStarterWalk(before, { sessionId: 'y4', year: 0, plan: 1 }), false, 'the same, edited woodland reused');
  const driver = readFileSync(new URL('./drive-playtest-fixes.mjs', import.meta.url), 'utf8');
  assert.match(driver, /check\('B4', beginOverUnsavedAsked\(next\)/);
  assert.match(driver, /check\('B2', extendMixedOk\(executed, mixed, 1\)/);
  assert.doesNotMatch(driver, /mixed\.source\.removed >= executed\.source\.removed/);
});

// ---- Repair round 3 (2026-12-18) --------------------------------------------------------------------------------------------
await check('G1 Quit: leaving the Starting Menu cancels the check; a reply after that never closes the app, even after the menu reopens', () => {
  const d = store.quitDecision;
  const clean = { superseded: false, woodlandChanged: false, busy: false, menuOpen: true, serverUnsaved: false, pageUnsaved: false };
  assert.equal(d(clean), 'quit');
  assert.equal(d({ ...clean, menuOpen: false }), 'drop', 'a clean reply arriving after the player left the menu');
  assert.equal(d({ ...clean, superseded: true }), 'drop', 'menu closed and opened again: the check was cancelled on close');
  assert.equal(d({ ...clean, menuOpen: false, serverUnsaved: true }), 'drop', 'no question pops up over the woodland either');
  const main = src('main.js');
  const close = main.slice(main.indexOf('function closeStartMenu('), main.indexOf('// A lesson choice from the menu'));
  assert.match(close, /if \(menu\.hidden\) return false;\n {4}cancelQuitCheck\(\);/, 'closing the menu cancels a pending Quit check');
  const cancel = main.slice(main.indexOf('function cancelQuitCheck('), main.indexOf('function closeStartMenu('));
  assert.match(cancel, /if \(quitCheck\) quitCheck\.controller\.abort\(\);\n {4}quitCheck = null;/, 'abort it and forget it, so its reply is superseded');
  assert.ok(main.indexOf('let quitCheck = null;') < main.indexOf('function closeStartMenu('), 'declared before the menu code uses it');
  assert.match(main, /byId\('start-replay-intro'\)\.addEventListener\('click', \(\) => \{\n {6}cancelQuitCheck\(\);\n {6}byId\('start-menu'\)\.hidden = true;/,
    'Replay Intro hides the menu directly, so it cancels too');
  assert.match(main, /const superseded = quitCheck !== check;/);
});

await check('G2 the B4 path fails when the second Begin (after Cancel) discards silently', () => {
  assert.equal(rules.beginCancelBeginAsked('discard', 'discard'), true);
  assert.equal(rules.beginCancelBeginAsked('discard', 'walk'), false, 'discard, Cancel, then a silent discard');
  assert.equal(rules.beginCancelBeginAsked('discard', 'generic'), false);
  assert.equal(rules.beginCancelBeginAsked('walk', 'discard'), false);
  const driver = readFileSync(new URL('./drive-playtest-fixes.mjs', import.meta.url), 'utf8');
  const b4 = driver.slice(driver.indexOf("const again = await beginFromMenu(p, 'Begin again, accepting');"));
  const asked = b4.indexOf("check('B4', beginCancelBeginAsked(next, again)");
  const accept = b4.indexOf("if (again === 'discard') await p.click('#app-confirm-do'");
  assert.ok(asked > 0 && asked < accept, 'the second question is checked before it is accepted');
  assert.ok(rules.quitAbandoned({ quitPosts: 0, dialog: false }));
  assert.equal(rules.quitAbandoned({ quitPosts: 1, dialog: false }), false, 'the reviewed failure: an obsolete check closed the app');
  assert.equal(rules.quitAbandoned({ quitPosts: 0, dialog: true }), false);
  assert.equal(rules.quitNotStacked({ quitPosts: 2, dialog: false }), false, 'stacked closes');
});

console.log('playtest-fixes-20261217: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed === 0 ? 0 : 1;
