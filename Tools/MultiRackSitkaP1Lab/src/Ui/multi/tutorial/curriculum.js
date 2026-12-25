// Tutorial lesson registry, opening choices, Curriculum Menu and chrome strings (SPEC-multi-2d-tutorial-part1-v1 §5.1).
// Adding a lesson = one data module under lessons/ (or one more named export in a registered module), one import line and one
// LESSONS entry here; a brand-new module file also needs route/resource registration (src/Ui/MultiRoutes.cs, the csproj).
// Every tutorial string that is not lesson copy lives in CHROME, so a later language pack can replace it.
//
// S1-50YR: Scenario 1 is one 5-stage, 50-year pure-forestry journey on the 0.16 ha, 2-rack Sitka starter (Money off). The
// menu is grouped by scenario: Scenario 1 live, Scenario 2 "Working Mixed Forest" and Scenario 3 "New Farm Woodland" as
// slots. A lesson joins a scenario through its own `scenarioId`; the parked Timber, Costs & Woodland Habitat card already sits
// in Scenario 2 and becomes playable by changing its own availability.
import { el, svg } from '../dom.js';
import { LESSON as LESSON_CONTROLS } from './lessons/controls.js';
import { LESSON as STAGE_1, STAGE_2 } from './lessons/01-reading-releasing.js';
import { LESSON as STAGE_3, STAGE_4, STAGE_5 } from './lessons/02-next-generation.js';
import { S2_HILLSIDE_GROUND, S2_MIXED_SPECIES, S2_TIMBER_QUOTES_EXTEND } from './lessons/03-timber-habitat.js';
import { LESSON as SCENARIO_3_OUTLINE } from './lessons/04-whole-woodland.js';

// The controls fast path, the five Scenario 1 stages in order, the three Scenario 2 hillside lessons, then Scenario 3.
export const LESSONS = Object.freeze([LESSON_CONTROLS, STAGE_1, STAGE_2, STAGE_3, STAGE_4, STAGE_5,
  S2_HILLSIDE_GROUND, S2_MIXED_SPECIES, S2_TIMBER_QUOTES_EXTEND, SCENARIO_3_OUTLINE]);

// The scenario ladder. Titles and notes are in CHROME.scenarios (keyed by scenarioId).
export const SCENARIOS = Object.freeze([
  Object.freeze({ scenarioId: 'scenario-1', status: 'live' }),
  Object.freeze({ scenarioId: 'scenario-2', status: 'live' }),
  Object.freeze({ scenarioId: 'scenario-3', status: 'planned' }),
]);

export function lessonById(lessonId) {
  return LESSONS.find((lesson) => lesson.lessonId === lessonId) || null;
}

export function isStartable(lesson) {
  return Boolean(lesson) && lesson.availability === 'available' && Array.isArray(lesson.steps) && lesson.steps.length > 0;
}

// The lessons of one scenario in LESSONS order; null gives the lessons that belong to no scenario (the controls fast path).
export function lessonsOfScenario(scenarioId) {
  return LESSONS.filter((lesson) => (typeof lesson.scenarioId === 'string' ? lesson.scenarioId : null) === scenarioId);
}

// ---- Scenario 1 status for the Starting Menu (Demo 1 Woodland Builder packet) ------------------------------------------
// Scenario 1 is finished when its last stage (the 50-year woodland) is complete. Pure: reads tutorial progress only.
export function scenarioOneLessonIds() {
  return lessonsOfScenario('scenario-1').filter(isStartable).map((lesson) => lesson.lessonId);
}
export function scenarioOneComplete(progress) {
  const ids = scenarioOneLessonIds();
  const last = ids[ids.length - 1];
  const entry = progress && progress.lessons ? progress.lessons[last] : null;
  return Boolean(entry && entry.completed === true);
}
// The lesson the adaptive Scenario 1 button opens: the stage already running, else the first unfinished stage, else Stage 1
// again (Replay).
export function scenarioOneTarget(progress) {
  const ids = scenarioOneLessonIds();
  if (scenarioOneComplete(progress)) return ids[0];
  const lessons = progress && progress.lessons ? progress.lessons : {};
  if (progress && ids.includes(progress.activeLessonId) && !(lessons[progress.activeLessonId] || {}).completed) return progress.activeLessonId;
  return ids.find((id) => !(lessons[id] && lessons[id].completed)) || ids[0];
}
// What the adaptive Scenario 1 button does (Repair 1, finding 1). Decided BEFORE any record is cleared, so Replay can never
// fall back to the still-active final stage: Replay always means Stage 1 on a fresh starter woodland (freshStarter: the
// starter is created even if the open woodland has the starter's recipe, e.g. the 50-year woodland at a later year).
export function scenarioOnePlan(progress) {
  const ids = scenarioOneLessonIds();
  if (scenarioOneComplete(progress)) {
    return Object.freeze({ mode: 'replay', lessonId: ids[0], clearLessonIds: Object.freeze(ids.slice()), freshStarter: true });
  }
  return Object.freeze({ mode: 'continue-or-start', lessonId: scenarioOneTarget(progress), clearLessonIds: Object.freeze([]), freshStarter: false });
}
// Restart Scenario 1 (playtest 2026-12-17, Starting Menu): the Replay plan whatever the stored progress says, so Stage 1 starts
// again on a fresh Year-0 starter woodland and the five stage records are cleared only once that woodland exists.
export function scenarioOneRestartPlan() {
  const ids = scenarioOneLessonIds();
  return Object.freeze({ mode: 'replay', lessonId: ids[0], clearLessonIds: Object.freeze(ids.slice()), freshStarter: true });
}
// No phantom Continue (playtest 2026-12-17). Stage progress lives in browser storage (and the desktop app's preferences file),
// but the woodland it belongs to lives only in the page server's memory until the player saves it. When the page opens on a
// server that has no woodland of the player's yet (startedFresh) and Scenario 1 is part-way through, there is nothing to
// continue: with no saved game at all the stage records are dropped; with saved games the progress is kept and Continue opens
// the saved games instead. Pure. Returns 'keep', 'drop' or 'load'.
export function staleScenarioOneProgress(progress, { startedFresh, savedGameCount }) {
  if (!startedFresh || scenarioOneButton(progress).mode !== 'continue') return 'keep';
  if (!Number.isInteger(savedGameCount) || savedGameCount < 0) return 'keep';
  return savedGameCount === 0 ? 'drop' : 'load';
}
// Replay is pending until its fresh starter woodland exists (Repair 2, N3): the stage records are cleared only when the view
// shows a NEW session that is the Scenario 1 starter at Year 0. Cancelling the unsaved-work guard keeps the old session, so
// nothing is reset. Pure: the runner passes the pending record, the view and whether the view is the starter recipe.
export function scenarioOneReplayReady(pending, view, isStarter) {
  if (!pending || !view || view.sessionId === pending.fromSessionId) return false;
  return Boolean(isStarter) && Boolean(view.source) && view.source.ecologicalYear === 0;
}
// Start / Continue / Replay, with the stage number to resume.
export function scenarioOneButton(progress) {
  const ids = scenarioOneLessonIds();
  const lessons = progress && progress.lessons ? progress.lessons : {};
  if (scenarioOneComplete(progress)) {
    return Object.freeze({ mode: 'replay', title: 'Replay Scenario 1', sub: 'Completed ✓ · Transforming a Sitka Plantation, from Stage 1' });
  }
  const started = ids.some((id) => lessons[id] && (lessons[id].completed || (lessons[id].completedStepIds || []).length > 0));
  if (!started) return Object.freeze({ mode: 'start', title: 'Start Scenario 1 (Guided Tutorial)', sub: 'Scenario 1 · Transforming a Sitka Plantation' });
  const stage = ids.indexOf(scenarioOneTarget(progress)) + 1;
  return Object.freeze({ mode: 'continue', title: 'Continue Scenario 1', sub: 'Stage ' + stage + ' of ' + ids.length + ' · Transforming a Sitka Plantation' });
}

export const CHROME = Object.freeze({
  // Learn menu entry that reopens the Starting Menu (UI Redesign Slice 2; the painted introduction teaches what CCF is).
  introMenuText: 'Not sure where to begin?',
  introMenuOpen: 'Open the Starting Menu',
  // Tutorial starter woodland created without opening the New Woodland dialog (TUTORIAL-POLISH-20261202).
  starterLoading: 'Setting up the tutorial woodland…',
  starterWhat: 'Tutorial woodland',
  starterWaitExpired: 'The page was still loading, so the tutorial woodland was not created. Choose “Create the starter woodland” to try again; it is created as soon as the page is ready.',
  starterTransport: 'The page server did not answer, so the tutorial woodland may not have been set up. Check that the page server is still running, then choose “Create the starter woodland” to try again.',
  // Live step progress (engine counts only). The engine does not link a felled tree to a particular Crop Tree, so the
  // second line counts every tree chosen to fell rather than "Crop Trees with competitors".
  // A target of one (Stage 2: any existing Crop Tree) is shown as the count alone, so "12 of 1" never appears.
  progressCrops: (n, target) => 'Crop Trees marked: ' + n + (target > 1 ? ' of ' + target : '') + (n >= target ? ' ✓' : ''),
  progressFells: (n, target) => 'Trees chosen to fell (in the Work Plan or already felled): ' + n + ' of ' + target + (n >= target ? ' ✓' : ''),
  progressReleaseNote: 'Choose at least two rivals in total. You can spread them across different Crop Trees.',
  standRingKey: 'Stand Inspection ground rings',
  rack1CropsWithRivals: (count) => 'Rack 1 Crop Trees with rivals chosen or removed: ' + count,
  rack1CropsReleased: (count, target) => 'Rack 1 Crop Trees with rivals removed: ' + count + ' of ' + target,
  rack1CropsQueued: (count, target) => 'Rack 1 Crop Trees with rivals in the draft Work Plan: ' + count + ' of ' + target,
  rack1DraftNote: 'Nothing is cut yet: you will approve and execute both racks together at the end.',
  // The basal-area figures beside a thinning step (engine projection, one decimal) and the wind-stability guardrail. The
  // guardrail is a caution shown only when a plan would take MORE than about 20 % of basal area; it never blocks Approve or
  // Execute or changes a check. The basal-area band in Stage 1 is guidance.
  reductionSoFar: (text) => 'Basal area reduction so far: ' + text,
  reductionPlanned: (text) => 'Reduction in this Work Plan: ' + text,
  reductionTotal: (text) => 'Total after this plan: ' + text,
  reductionNone: 'no change',
  reductionIncrease: (figure) => figure + '% increase',
  guardrailNote: 'About 20% of basal area is a safe upper limit for one thinning; lighter is always fine.',
  guardrailLabel: 'Heavy for one thinning. ',
  guardrailOverPlan: (percent) => 'This plan would take basal area down by ' + percent + ', more than the 20% guardrail. ' +
    'Taking that much at once leaves tall, slender Sitka exposed to wind. Consider taking a few trees back out of the plan; ' +
    'you can always thin again at the next review.',
  guardrailOverExecuted: (percent) => 'Basal area is down ' + percent + ' since this step began, more than the 20% guardrail. ' +
    'Let the stand settle before the next thinning.',
  progressWaiting: (n) => 'Trees still waiting in the Work Plan: ' + n,
  progressPlantWaiting: (n) => 'Planting orders still in the Work Plan: ' + n,
  progressExecuted: (done) => 'Work Plan carried out in this wave: ' + (done ? 'yes ✓' : 'not yet'),
  learnTab: 'Learn',
  learnTabNews: 'Learn (new step)',
  learnHeading: 'Learn',
  noLesson: 'No lesson is running. Choose one from the list below.',
  aboutLesson: 'About this lesson',
  stepOf: (n, total) => 'Step ' + n + ' of ' + total,
  lessonComplete: 'Lesson complete. Well done.',
  showMeHow: 'Show me how',
  whyMatters: 'Why does this matter?',
  // Scenario 1 "Check my marks" (runner.js renderMarkCheck): what the check looked at, in plain words. names is a short list
  // such as "R1-99 (Crop Tree), R1-93 (rival to fell)". onMap is false when the 2.5D view cannot be drawn, so no pins exist.
  markCheckNoMap: 'The map can’t be shown here, so nothing is pinned.',
  markCheckName: { CropTree: 'Crop Tree', PendingFell: 'rival to fell', HabitatTree: 'Habitat Tree' },
  markCheckWalk: (count, names, onMap = true) => 'Checked the ' + (count === 1 ? 'mark' : count + ' marks') + ' that came back from your 3D walk: ' +
    names + '. ' + (count === 1 ? 'It is' : 'They are') + (onMap ? ' pinned on the map, and still only a draft.' : ' still only a draft. ' + CHROME.markCheckNoMap),
  markCheckRack: (count, names, onMap = true) => 'No 3D walk came back in this woodland, so these are the draft marks in Rack 1 now: ' + names +
    '. ' + (onMap ? (count === 1 ? 'It is' : 'They are') + ' pinned on the map.' : CHROME.markCheckNoMap),
  markCheckUndone: (count) => (count === 1 ? 'One mark from the walk has' : count + ' marks from the walk have') + ' been undone or changed since.',
  markCheckAllUndone: (count) => (count === 1 ? 'The mark' : 'All ' + count + ' marks') + ' from your 3D walk ' + (count === 1 ? 'has' : 'have') +
    ' been undone or changed since, so there is nothing to check. You can mark trees in the next steps.',
  markCheckNoneFromWalk: 'No draft marks came back from your 3D walk, so there is nothing to check. That’s fine: the next steps show you how to mark from the map.',
  markCheckNone: 'No 3D walk came back in this woodland and Rack 1 has no draft marks yet, so there is nothing to check. You’ll mark your first Crop Tree in the next step.',
  markCheckMore: (count) => 'and ' + count + ' more',
  // Scenario 1 walk step (runner.js, before the 3D walk): a short recap of the first half of Rack 1 from engine counts.
  firstHalfRecap: ({ crop, rivals, habitat }) => 'Your first half of Rack 1 · ' + crop + (crop === 1 ? ' Crop Tree' : ' Crop Trees') + ' · ' +
    rivals + (rivals === 1 ? ' rival' : ' rivals') + ' to fell · Habitat Tree ' + (habitat ? 'protected' : 'not protected'),
  // Scenario 1, the two halves of Rack 1: what is marked so far (engine counts). There is no target and nothing is graded.
  halfCounts: (crops, withRival) => (crops ? 'In this half: ' + crops + (crops === 1 ? ' Crop Tree' : ' Crop Trees') + ', ' +
    withRival + ' with a rival to fell.' : 'You have no Crop Trees in this half yet.'),
  halfNoRival: (count) => (count === 1 ? 'One Crop Tree has no rival to fell. You can pick one or two.'
    : count + ' Crop Trees have no rival to fell. You can pick one or two for each.'),
  halfHabitatGone: 'Your Habitat Tree is no longer protected. You can protect it again.',
  halfShowHabitat: 'Show my Habitat Tree',
  halfShowNoRival: (count) => (count === 1 ? 'Show it' : 'Show the first one'),
  explainMore: 'More about this',
  // UI Redesign Slice 4: the "Why does this matter?" deep link into the In-Game Encyclopedia (topic from encyclopedia/links.js).
  encyclopediaLink: (title) => 'Read “' + title + '” in the Encyclopedia',
  continue: 'Continue',
  // Playtest Round 2, Phase 2: the one-time "Welcome to the Woodland Map" card shown before Step 1 of Stage 1 (runner.js
  // renderMapWelcome). It is not a lesson step, so step numbers and counts are unchanged. The first line names only marks the
  // player really has: the 3D walk's marks when the woodland has marks and the desktop app is attached, otherwise a neutral
  // wording; the third line says a 3D walk needs the desktop app when the page runs without it.
  mapWelcomeTitle: 'Welcome to the Woodland Map',
  mapWelcomeWhat: (marks) => 'This is your whole woodland: both extraction racks, every tree crown and ' +
    (marks === '3d' ? 'the marks you made on your 3D walk.' : marks === 'some' ? 'the marks you have made.' : 'any marks you add.'),
  mapWelcomeDo: 'Here you can check tree measurements and stand figures, plan thinning across a whole rack quickly, extend a treatment to other racks and advance the years to watch the woodland grow.',
  mapWelcomePair: (desktop) => 'Use the map for the big picture and spacing. ' + (desktop
    ? 'Take a 3D walk whenever you want to judge trunks and crowns at eye level.'
    : 'In the desktop app, a 3D walk lets you judge trunks and crowns at eye level.'),
  mapWelcomeStart: 'Start Step 1',
  waiting: 'Waiting for this to happen in the woodland…',
  cannotCheck: 'This step cannot be checked right now.',
  starterNeeded: 'This lesson uses its own small starter woodland. Your current woodland is a different one.',
  createStarter: 'Create the starter woodland',
  scenarioTwoStarterNeeded: 'This lesson uses the Scenario 2 hillside woodland. Your current woodland is a different one.',
  openScenarioTwoStarter: 'Open Scenario 2 hillside',
  pauseLesson: 'Pause this lesson',
  showAll: 'Show all controls',
  simplifyAgain: 'Simplify again',
  simplifiedNote: 'Some controls are hidden to keep this lesson simple.',
  menuHeading: 'Lessons',
  // The Curriculum Menu's groups (S1-50YR).
  quickStartHeading: 'Quick start',
  scenarios: Object.freeze({
    'scenario-1': Object.freeze({ title: 'Scenario 1: Inherited Sitka Plantation',
      note: 'Five stages over 50 years on a small two-rack Sitka spruce plot. Pure forestry. Start any stage at any time.' }),
    'scenario-2': Object.freeze({ title: 'Scenario 2: Working Mixed Forest',
      note: 'Three lessons on a made-up 0.48 ha hillside mixed woodland (Sitka spruce, Scots pine, sessile oak, European beech) with contours, extraction racks and money. Start any lesson at any time.' }),
    'scenario-3': Object.freeze({ title: 'Scenario 3: New Farm Woodland', note: 'Planned—not available yet.' }),
  }),
  statusAvailable: 'Available',
  statusInProgress: 'In progress',
  statusComplete: 'Complete',
  statusOutline: 'Planned — not available yet',
  statusParked: 'Parked — returns with this scenario',
  start: 'Start',
  resume: 'Resume',
  review: 'Open',
  reset: 'Reset Tutorial Progress',
  resetConfirm: 'Reset all tutorial progress? This clears only the tutorial progress kept in this browser. Your woodland, Work Plan and saved games are not changed.',
  resetDo: 'Reset progress',
  resetCancel: 'Keep progress',
  storageNote: 'Progress cannot be kept in this browser right now, so it lasts until you close the page.',
  thenNowHeading: 'Then vs. Now',
  thenNowEmpty: 'Mark your first Crop Tree to record a "Then" picture of it.',
  thenNowFromEmpty: 'Then vs. Now uses the first Crop Tree you marked in Stage 1. Mark one there to record its "Then" picture.',
  thenNowOther: 'This comparison belongs to another woodland, so no numbers are shown.',
  thenNowCaution: 'This picture was taken in an earlier session. If you have loaded or restarted the woodland since, it may belong to another woodland.',
  thenNowMissing: 'This tree is not in the current view.',
  thenCol: 'Then',
  nowCol: 'Now',
  rowYear: 'Year',
  rowTree: 'Crop Tree',
  rowStatus: 'Status',
  rowDbh: 'Trunk diameter (DBH)',
  rowHeight: 'Height',
  rowCrown: 'Crown radius',
  rowAvgDbh: 'Woodland Average DBH',
  rowBasal: 'Woodland Basal Area',
  rowLiving: 'Living trees',
  rowCrops: 'Crop Trees',
  // Plain words keyed by the engine's tree status code (never shown raw).
  status: Object.freeze({
    Living: 'Living',
    PendingFell: 'Living · in the Work Plan to fell',
    ApprovedFell: 'Living · approved to fell',
    Felled: 'Felled',
    NaturalDead: 'Died naturally',
  }),
});

// The opening choices (spec §5.2). UI Redesign Slice 2: the Starting Menu offers the first two as its main button and its
// "Just Show Me the Controls" tile; "Explore on My Own" is now New Woodland / Load Saved Woodland there. The keys are the
// values persistence.js stores in `opening`; they are unchanged so saved tutorial progress stays valid. The guided choice
// starts Scenario 1 Stage 1 (lessonId unchanged) and creates its starter woodland.
export const OPENING_CHOICES = Object.freeze([
  Object.freeze({ key: 'guided', label: 'Start Guided Tutorial', lessonId: '01-reading-releasing', createStarter: true }),
  Object.freeze({ key: 'controls', label: 'Just Show Me the Controls', lessonId: 'controls', createStarter: false }),
  Object.freeze({ key: 'none', label: 'Explore on My Own', lessonId: null, createStarter: false }),
]);

function lessonStatus(lesson, progress) {
  if (!isStartable(lesson)) return lesson && lesson.availability === 'parked' ? CHROME.statusParked : CHROME.statusOutline;
  const entry = progress.lessons[lesson.lessonId];
  if (entry && entry.completed) return CHROME.statusComplete;
  if (progress.activeLessonId === lesson.lessonId || (entry && entry.completedStepIds.length > 0)) return CHROME.statusInProgress;
  return CHROME.statusAvailable;
}

function lessonRow(lesson, progress, handlers) {
  const startable = isStartable(lesson);
  const entry = progress.lessons[lesson.lessonId];
  const active = progress.activeLessonId === lesson.lessonId;
  const buttonText = entry && entry.completed ? CHROME.review : (active || (entry && entry.completedStepIds.length > 0)) ? CHROME.resume : CHROME.start;
  const button = startable && !active
    ? el('button', { type: 'button', class: 'secondary small', 'data-tutorial-start': lesson.lessonId,
      'data-focus-key': 'tutorial-start:' + lesson.lessonId }, buttonText)
    : null;
  const wait = handlers.waitReason?.(lesson);
  if (button && wait) { button.disabled = true; button.textContent = wait; }
  if (button) button.addEventListener('click', () => handlers.onStart(lesson.lessonId));
  return el('li', { class: 'tutorial-lesson' + (startable ? '' : ' outline'), 'data-tutorial-lesson': lesson.lessonId,
    'data-availability': lesson.availability },
    el('p', { class: 'tutorial-lesson-title' }, el('strong', null, lesson.title), ' ',
      el('span', { class: 'tag tutorial-lesson-status' }, lessonStatus(lesson, progress))),
    el('p', { class: 'small-note' }, startable ? lesson.blurb : lesson.outline),
    button);
}

// One group of the menu: a heading, an optional note and its lessons. A scenario with no lessons yet still shows its slot.
function lessonGroup(key, title, note, lessons, progress, handlers) {
  return el('section', { class: 'tutorial-scenario', 'data-tutorial-scenario': key },
    el('h4', { class: 'tutorial-scenario-heading' }, title),
    note ? el('p', { class: 'small-note tutorial-scenario-note' }, note) : null,
    lessons.length > 0 ? el('ul', { class: 'tutorial-lessons' }, ...lessons.map((lesson) => lessonRow(lesson, progress, handlers))) : null);
}

// Pure DOM through dom.js el(). handlers: { onStart(lessonId), onOpenIntro(), onAskReset(), onConfirmReset(), onCancelReset(),
// running ({ canSimplify, simplifyOverride } for a running lesson, else null), onPause(), onShowAll(), onSimplifyAgain() }.
export function renderCurriculumMenu(container, progress, resetAsked, handlers) {
  const groups = [];
  const quick = lessonsOfScenario(null);
  if (quick.length > 0) groups.push(lessonGroup('quick-start', CHROME.quickStartHeading, '', quick, progress, handlers));
  for (const scenario of SCENARIOS) {
    const words = CHROME.scenarios[scenario.scenarioId] || { title: scenario.scenarioId, note: '' };
    groups.push(lessonGroup(scenario.scenarioId, words.title, words.note, lessonsOfScenario(scenario.scenarioId), progress, handlers));
  }
  const introButton = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-intro-open',
    'data-focus-key': 'tutorial-intro-open' }, CHROME.introMenuOpen);
  introButton.addEventListener('click', handlers.onOpenIntro);
  const parts = [el('h3', { class: 'tutorial-menu-heading' }, CHROME.menuHeading),
    el('p', { class: 'small-note', 'data-tutorial-intro-entry': '' }, CHROME.introMenuText, ' ', introButton),
    ...groups];
  // UI Redesign Slice 2: the running lesson's own controls, Pause this lesson and Show all controls / Simplify again.
  if (handlers.running) {
    const pause = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-menu-pause', 'data-focus-key': 'tutorial-menu-pause' }, CHROME.pauseLesson);
    pause.addEventListener('click', handlers.onPause);
    const row = [pause];
    if (handlers.running.canSimplify) {
      const override = handlers.running.simplifyOverride;
      const toggle = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-menu-show-all',
        'data-focus-key': 'tutorial-menu-show-all' }, override ? CHROME.simplifyAgain : CHROME.showAll);
      toggle.addEventListener('click', override ? handlers.onSimplifyAgain : handlers.onShowAll);
      row.push(' · ', toggle);
    }
    parts.splice(1, 0, el('p', { class: 'tutorial-menu-running' }, ...row));
  }
  if (resetAsked) {
    const doBtn = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-reset-do', 'data-focus-key': 'tutorial-reset-do' }, CHROME.resetDo);
    const cancelBtn = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-reset-cancel', 'data-focus-key': 'tutorial-reset-cancel' }, CHROME.resetCancel);
    doBtn.addEventListener('click', handlers.onConfirmReset);
    cancelBtn.addEventListener('click', handlers.onCancelReset);
    parts.push(el('div', { class: 'tutorial-reset-confirm', role: 'group', 'aria-label': CHROME.reset },
      el('p', { class: 'small-note' }, CHROME.resetConfirm), el('p', { class: 'actions' }, doBtn, cancelBtn)));
  } else {
    const resetBtn = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-reset', 'data-focus-key': 'tutorial-reset' }, CHROME.reset);
    resetBtn.addEventListener('click', handlers.onAskReset);
    parts.push(el('p', { class: 'tutorial-reset-row' }, resetBtn));
  }
  container.replaceChildren(...parts);
}

// Wave 1 tutorial-3 artwork, drawn with the same SVG primitives as the stand controls.
// Rack and Extend Treatment use the same cut corners and inset as the four supplied buttons.
const controlButtons = new Map([
  ['Overlays', [86, 'M2 6 9 2l7 4-7 4ZM2 9l7 4 7-4M2 12l7 4 7-4']],
  ['Retain as Crop Tree', [145, 'M8 2 4 8h2l-4 5h10L9 8h3zM8 13v3m4-11 2 2 3-4']],
  ['Work Plan', [96, 'M6 4H3v12h12V4h-3M6 2h6v4H6zM6 9h6m-6 3h4']],
  ['Advance Year', [115, 'M3 3l6 6-6 6M10 3l6 6-6 6']],
  ['Rack', [62, 'M2 3h14v12H2zM7 3v12m4-12v12']],
  ['Extend Treatment', [138, 'M2 3h5v12H2zM9 9h8m-4-4 4 4-4 4']],
]);
const gold = '#f5d57a';
const line = (d, width, stroke = gold, fill = 'none') => svg('path', { d, stroke, 'stroke-width': width, fill,
  'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

function mouseSymbol(name) {
  const group = svg('g', { transform: 'translate(2 0)' });
  group.append(line('M5 5 9 1h7l3 4v10l-4 4H9l-4-4Z', 1.6, gold, '#10231f'));
  if (name.endsWith('click')) {
    const button = svg('g', { transform: name === 'right-click' ? 'translate(24 0) scale(-1 1)' : null });
    button.append(line('M6 5 9 2h2v7H6Z', 0, 'none', gold));
    group.append(button);
  }
  group.append(line('M5 9.5h14M12 1v8.5', 1.5));
  if (name === 'wheel') group.append(svg('rect', { x: 10.2, y: 3, width: 3.6, height: 6, rx: 1.7, fill: gold, stroke: 'none', 'stroke-width': 1 }),
    line('M2 5v10M.9 7 2 5l1.5 2M.9 13 2 15l1.5-2', 1.5));
  if (name === 'drag-orbit') group.append(line('M4 6C-4 11 4 15 13 15c7 0 11-2 12-5m-4 0 4-1 1 4', 1.7));
  return group;
}

// Wave 4: keys drawn with a symbol rather than their name. The icon keeps the plain name (data-tutorial-icon) for tests.
const keyGlyphs = new Map([['plus', '+'], ['minus', '−'], ['arrow-up', '↑'], ['arrow-left', '←'], ['arrow-down', '↓'], ['arrow-right', '→']]);

function controlSymbol(name) {
  const button = controlButtons.get(name);
  const mouse = ['left-click', 'right-click', 'wheel', 'drag-orbit'].includes(name);
  // The grouped 1–5 pill (Wave 4 fast rhythm) takes the Tab key's shape.
  const width = mouse ? 28 : button ? button[0] : name === 'Tab' || name === '1–5' ? 39 : name === 'Spacebar' ? 78 : 22;
  const icon = svg('svg', { width, height: 20, viewBox: '0 0 ' + width + ' 20', 'aria-hidden': 'true', focusable: 'false',
    'data-tutorial-icon': name.toLowerCase().replaceAll(' ', '-') });
  if (mouse) {
    icon.append(mouseSymbol(name));
    return icon;
  }
  const primary = name === 'Advance Year';
  const ink = primary ? '#12302b' : '#EEF3E6';
  const edge = button ? 'L' + (width - 6) + ' 19' : 'l-5 5';
  icon.append(line('M1 6 6 1H' + (width - 1) + 'V14' + edge + 'H1Z', button ? 1.5 : 1.6, gold, primary ? gold : '#16362e'));
  if (button) {
    const group = svg('g', { transform: 'translate(5 1)' });
    group.append(line(button[1], 1.55, ink));
    icon.append(group);
  } else icon.append(line('M2 6 6 2', 2));
  icon.append(svg('text', { x: button ? 27 : width / 2, y: button ? 14 : 14.3, fill: ink,
    'font-family': 'Figtree, sans-serif', 'font-size': button ? 11.7 : width === 22 ? 12.5 : 12,
    'font-weight': button ? 750 : 800, 'text-anchor': button ? 'start' : 'middle' }, keyGlyphs.get(name) || name));
  return icon;
}

// One control badge with its text label, exactly as decorateControls draws it (the fast-rhythm rows reuse it).
export function controlIcon(name) {
  const mouse = /click|wheel|orbit/.test(name);
  const label = name === 'right-click' ? 'Right-click' : name === 'left-click' ? 'Left-click' : name;
  return el('span', { class: 'tutorial-control', 'data-control': name }, controlSymbol(name), el('span', { class: mouse ? null : 'sr-only' }, label));
}

// Match only controls, never a Class C stem, a rack number, a year or the article “A”. Wave 4: a free-standing + or − / -
// (spaces around it, never Shift + n or a hyphenated word) is the zoom key, and “arrow keys” is drawn as the four arrows.
const references = /(?<=^|[\s(])(?<!Shift )[+−-](?=[\s),]|$)|\b(?:arrow keys|W A S D|Tab|Space(?:bar)?|[GHTQE]|(?<!Class )C|1(?:–|-| to )5|(?<=Shift \+ |Shift and press )[1-5]|[Ll]eft-click|[Rr]ight-click|(?:scroll )?wheel|left mouse button|right button to orbit|Overlays|Rack(?= tab)|Retain as Crop Tree|Extend Treatment|Work Plan|Advance Year)\b/g;
function controlNames(reference) {
  if (reference === '+') return ['plus'];
  if (reference === '−' || reference === '-') return ['minus'];
  if (reference === 'arrow keys') return ['arrow-up', 'arrow-left', 'arrow-down', 'arrow-right'];
  if (reference === 'Space') return ['Spacebar'];
  if (reference === 'W A S D') return reference.split(' ');
  if (/^1.+5$/.test(reference)) return ['1', '2', '3', '4', '5'];
  if (reference === 'right button to orbit') return ['drag-orbit'];
  if (reference === 'left mouse button') return ['left-click'];
  if (reference.endsWith('wheel')) return ['wheel'];
  if (reference.endsWith('click')) return [reference.toLowerCase()];
  return [reference];
}

// One pass over newly rendered dock copy includes disclosures, progress, completion and
// later lessons. Keep the original text for assistive technology and the folded title.
export function decorateControls(box) {
  if (!document.createTreeWalker) return;
  const heading = box.querySelector('.tutorial-step-prompt');
  if (heading) heading.setAttribute('data-plain-title', heading.textContent);
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (node.parentElement.closest('svg, .tutorial-control, [data-no-controls]')) continue;
    const text = node.data;
    const parts = [];
    let start = 0;
    for (const match of text.matchAll(references)) {
      const names = controlNames(match[0]);
      const mouse = /click|wheel|button|arrow/.test(match[0]);
      const label = el('span', { class: mouse ? null : 'sr-only' }, match[0]);
      parts.push(text.slice(start, match.index), el('span', { class: 'tutorial-control' }, ...names.map(controlSymbol), label));
      start = match.index + match[0].length;
    }
    if (parts.length) node.replaceWith(...parts, text.slice(start));
  }
}
