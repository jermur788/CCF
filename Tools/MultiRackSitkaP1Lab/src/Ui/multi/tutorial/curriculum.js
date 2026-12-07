// Tutorial lesson registry, opening choices, Curriculum Menu and chrome strings (SPEC-multi-2d-tutorial-part1-v1 §5.1).
// Adding a lesson = one data module under lessons/, one import line and one LESSONS entry here (plus route/resource
// registration). Every tutorial string that is not lesson copy lives in CHROME, so a later language pack can replace it.
import { el } from '../dom.js';
import { LESSON as LESSON_CONTROLS } from './lessons/controls.js';
import { LESSON as LESSON_01 } from './lessons/01-reading-releasing.js';
// Chapter 2 is the written planting & regeneration chapter (feat/multi-2d-scen1-planting-chapter2-v1). It keeps the
// registered 02-next-generation.js module path because the UI server embeds tutorial modules by explicit path.
import { LESSON as LESSON_02 } from './lessons/02-next-generation.js';
// Chapter 3 is the written timber, costs & habitat chapter (feat/multi-2d-tutorial-ch3-timber-habitat-v1). It is startable
// because its module sets availability 'available' and has steps (isStartable below); there is no separate status field.
import { LESSON as LESSON_03 } from './lessons/03-timber-habitat.js';
import { LESSON as LESSON_04 } from './lessons/04-whole-woodland.js';

// Startable lessons first, then outlines. No lesson is locked behind another.
export const LESSONS = Object.freeze([LESSON_CONTROLS, LESSON_01, LESSON_02, LESSON_03, LESSON_04]);

export function lessonById(lessonId) {
  return LESSONS.find((lesson) => lesson.lessonId === lessonId) || null;
}

export function isStartable(lesson) {
  return Boolean(lesson) && lesson.availability === 'available' && Array.isArray(lesson.steps) && lesson.steps.length > 0;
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
  progressCrops: (n, target) => 'Crop Trees marked: ' + n + ' of ' + target + (n >= target ? ' ✓' : ''),
  progressFells: (n, target) => 'Trees chosen to fell (in the Work Plan or already felled): ' + n + ' of ' + target + (n >= target ? ' ✓' : ''),
  progressReleaseNote: 'These counts update as you work. Aim for 1–2 trees to fell around each Crop Tree, and keep releasing until the Work Plan reaches a 15–25% basal-area reduction.',
  // Playtest fixes 20261207: the single first-thinning goal, and the warning shown before Execute while the plan is still
  // under it. The figure is the engine's own basal-area reduction rounded to one decimal, so it always agrees with the
  // Work Plan's 1-decimal reading, and the comparison is against 15.0 (never 15 exactly on a raw, unrounded value).
  thinningGoalNote: 'Aim for at least 15% basal-area reduction across the woodland; 15–25% is a sound first thinning.',
  thinningWarningLabelPlan: 'Before you execute. ',
  thinningWarningLabelExecuted: 'Not far enough yet. ',
  thinningUnderTargetPlan: (percent, withFee) => 'This plan would take basal area down by ' + percent +
    ', which is under the 15.0% target. ' + (withFee
      ? 'Executing now and thinning again later means a second harvest visit, and every visit carries the contractor’s minimum fee. '
      : 'Executing now and thinning again later means a second harvest visit. ') +
    'Add the next Crop Tree releases to this plan first.',
  thinningUnderTargetExecuted: (percent, withFee) => 'Basal area is down ' + percent + ' so far, which is under the 15.0% target. ' +
    (withFee
      ? 'One plan that reaches 15–25% costs less than coming back for a second harvest visit, which carries the contractor’s minimum fee again. '
      : 'One plan that reaches 15–25% avoids a second harvest visit. ') +
    'Pick the next Crop Tree and add its closest rivals.',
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
  explainMore: 'More about this',
  // UI Redesign Slice 4: the "Why does this matter?" deep link into the In-Game Encyclopedia (topic from encyclopedia/links.js).
  encyclopediaLink: (title) => 'Read “' + title + '” in the Encyclopedia',
  continue: 'Continue',
  waiting: 'Waiting for this to happen in the woodland…',
  cannotCheck: 'This step cannot be checked right now.',
  starterNeeded: 'This lesson uses its own small starter woodland. Your current woodland is a different one.',
  createStarter: 'Create the starter woodland',
  pauseLesson: 'Pause this lesson',
  showAll: 'Show all controls',
  simplifyAgain: 'Simplify again',
  simplifiedNote: 'Some controls are hidden to keep this lesson simple.',
  menuHeading: 'Lessons',
  statusAvailable: 'Available',
  statusInProgress: 'In progress',
  statusComplete: 'Complete',
  statusOutline: 'Planned — not available yet',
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
// values persistence.js stores in `opening`; they are unchanged so saved tutorial progress stays valid.
export const OPENING_CHOICES = Object.freeze([
  Object.freeze({ key: 'guided', label: 'Start Guided Tutorial', lessonId: '01-reading-releasing', createStarter: true }),
  Object.freeze({ key: 'controls', label: 'Just Show Me the Controls', lessonId: 'controls', createStarter: false }),
  Object.freeze({ key: 'none', label: 'Explore on My Own', lessonId: null, createStarter: false }),
]);

function lessonStatus(lesson, progress) {
  if (!isStartable(lesson)) return CHROME.statusOutline;
  const entry = progress.lessons[lesson.lessonId];
  if (entry && entry.completed) return CHROME.statusComplete;
  if (progress.activeLessonId === lesson.lessonId || (entry && entry.completedStepIds.length > 0)) return CHROME.statusInProgress;
  return CHROME.statusAvailable;
}

// Pure DOM through dom.js el(). handlers: { onStart(lessonId), onOpenIntro(), onAskReset(), onConfirmReset(), onCancelReset(),
// running ({ canSimplify, simplifyOverride } for a running lesson, else null), onPause(), onShowAll(), onSimplifyAgain() }.
export function renderCurriculumMenu(container, progress, resetAsked, handlers) {
  const rows = LESSONS.map((lesson) => {
    const startable = isStartable(lesson);
    const entry = progress.lessons[lesson.lessonId];
    const active = progress.activeLessonId === lesson.lessonId;
    const buttonText = entry && entry.completed ? CHROME.review : (active || (entry && entry.completedStepIds.length > 0)) ? CHROME.resume : CHROME.start;
    const button = startable && !active
      ? el('button', { type: 'button', class: 'secondary small', 'data-tutorial-start': lesson.lessonId,
        'data-focus-key': 'tutorial-start:' + lesson.lessonId }, buttonText)
      : null;
    if (button) button.addEventListener('click', () => handlers.onStart(lesson.lessonId));
    return el('li', { class: 'tutorial-lesson' + (startable ? '' : ' outline'), 'data-tutorial-lesson': lesson.lessonId,
      'data-availability': lesson.availability },
      el('p', { class: 'tutorial-lesson-title' }, el('strong', null, lesson.title), ' ',
        el('span', { class: 'tag tutorial-lesson-status' }, lessonStatus(lesson, progress))),
      el('p', { class: 'small-note' }, startable ? lesson.blurb : lesson.outline),
      button);
  });
  const introButton = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-intro-open',
    'data-focus-key': 'tutorial-intro-open' }, CHROME.introMenuOpen);
  introButton.addEventListener('click', handlers.onOpenIntro);
  const parts = [el('h3', { class: 'tutorial-menu-heading' }, CHROME.menuHeading),
    el('p', { class: 'small-note', 'data-tutorial-intro-entry': '' }, CHROME.introMenuText, ' ', introButton),
    el('ul', { class: 'tutorial-lessons' }, ...rows)];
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
