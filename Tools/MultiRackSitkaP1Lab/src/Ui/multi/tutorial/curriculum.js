// Tutorial lesson registry, opening choices, Curriculum Menu and chrome strings (SPEC-multi-2d-tutorial-part1-v1 §5.1).
// Adding a lesson = one data module under lessons/, one import line and one LESSONS entry here (plus route/resource
// registration). Every tutorial string that is not lesson copy lives in CHROME, so a later language pack can replace it.
import { el } from '../dom.js';
import { LESSON as LESSON_CONTROLS } from './lessons/controls.js';
import { LESSON as LESSON_01 } from './lessons/01-reading-releasing.js';
import { LESSON as LESSON_02 } from './lessons/02-next-generation.js';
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
  openingTitle: 'How would you like to start?',
  openingNote: 'Every lesson is also in the Learn tab, whenever you want it.',
  // Three-page introduction (pager chrome; the page copy is INTRO_PAGES below).
  introPageOf: (n, total) => 'Page ' + n + ' of ' + total,
  introBack: 'Back',
  introNext: 'Next',
  introNote: 'You can read this introduction again at any time from the Learn tab.',
  introMenuText: 'New to continuous-cover forestry?',
  introMenuOpen: 'Read the introduction',
  // Live step progress (engine counts only). The engine does not link a felled tree to a particular Crop Tree, so the
  // second line counts every tree chosen to fell rather than "Crop Trees with competitors".
  progressCrops: (n, target) => 'Crop Trees marked: ' + n + ' of ' + target + (n >= target ? ' ✓' : ''),
  progressFells: (n, target) => 'Trees chosen to fell (in the Work Plan or already felled): ' + n + ' of ' + target + (n >= target ? ' ✓' : ''),
  progressReleaseNote: 'These counts update as you work. Aim for 1–2 trees to fell around each Crop Tree.',
  progressWaiting: (n) => 'Trees still waiting in the Work Plan: ' + n,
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

// The three equal opening choices (spec §5.2), shown on page 3 of the introduction. No Beginner/Expert labels. The keys are
// the values persistence.js stores in `opening`; they are unchanged so saved tutorial progress stays valid.
export const OPENING_CHOICES = Object.freeze([
  Object.freeze({ key: 'guided', label: 'Start Guided Tutorial', lessonId: '01-reading-releasing', createStarter: true }),
  Object.freeze({ key: 'controls', label: 'Just Show Me the Controls', lessonId: 'controls', createStarter: false }),
  Object.freeze({ key: 'none', label: 'Explore on My Own', lessonId: null, createStarter: false }),
]);

// The three-page opening introduction (MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201). Adapted for the 2D bird's-eye rack
// simulator from the approved Scenario One onboarding copy (origin/main Assets/ForestPrototype/UI/ScenarioOneOnboardingCopy.cs
// and specs/scenario-one-three-page-onboarding-v1), in plain everyday words. Player-facing text says "rack", never "lane".
export const INTRO_PAGES = Object.freeze([
  Object.freeze({
    title: 'What is continuous-cover forestry?',
    lead: 'Continuous-cover forestry keeps a woodland wooded the whole time it is managed. Instead of clear-felling every tree at once, you fell selected trees and let new trees grow up beneath and between the ones that stay.',
    listHeading: 'Its main ideas:',
    points: Object.freeze([
      'Keep the woodland covered with trees.',
      'Harvest selected trees, not the whole woodland.',
      'Let young trees grow naturally from seed.',
      'Build a mix of tree ages and sizes.',
    ]),
    footer: 'It is a long-term way of working: make a decision, watch how the woodland responds, and adjust.',
  }),
  Object.freeze({
    title: 'How it works over time',
    lead: 'Continuous-cover forestry is a repeating cycle. Each pass keeps the woodland covered while making a little more room for the next generation.',
    listHeading: 'Each cycle:',
    ordered: true,
    points: Object.freeze([
      'Observe — see how crowded the trees are and how big they have grown.',
      'Choose Crop Trees — pick strong, well-spaced trees to keep and favour.',
      'Make space — fell some of the neighbours crowding each Crop Tree.',
      'Encourage young trees — more light can let seedlings start beneath and between the trees you keep.',
      'Review and repeat — come back a few years later, see what changed, and decide again.',
    ]),
    footer: 'Change is gradual. One thinning does not transform a woodland; repeated, careful cycles do.',
  }),
  Object.freeze({
    title: 'What happens in this woodland',
    lead: 'The guided tutorial starts you in a small Sitka spruce plantation with two racks. Its trees were planted together and evenly spaced, so they are much the same age and size.',
    listHeading: 'You will:',
    points: Object.freeze([
      'Look down on the woodland from above. The map shows every tree in both racks.',
      'Mark Crop Trees and add the trees you want felled to the Work Plan. Nothing is cut until you approve and carry out the plan.',
      'Guide the plantation through several thinnings, a few years apart, and watch how it responds.',
    ]),
    footer: null, // page 3 ends with CHROME.openingTitle and the three choices
  }),
]);

function lessonStatus(lesson, progress) {
  if (!isStartable(lesson)) return CHROME.statusOutline;
  const entry = progress.lessons[lesson.lessonId];
  if (entry && entry.completed) return CHROME.statusComplete;
  if (progress.activeLessonId === lesson.lessonId || (entry && entry.completedStepIds.length > 0)) return CHROME.statusInProgress;
  return CHROME.statusAvailable;
}

// Pure DOM through dom.js el(). handlers: { onStart(lessonId), onOpenIntro(), onAskReset(), onConfirmReset(), onCancelReset() }.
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
