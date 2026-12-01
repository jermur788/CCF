// Tutorial runner (SPEC-multi-2d-tutorial-part1-v1 §5.1, §5.2, TUT-P1-R03, R06, R08–R14, R22).
// A lesson-agnostic state machine. It observes the engine state that main.js has just rendered, evaluates the active
// step's read-only check, records one-way progress and draws the tutorial chrome. It contains no lesson prose and no lesson
// ids, never sends a forestry command, never switches panes on its own (only "Show me how" or an explicit click does) and
// never does forestry arithmetic: it only formats engine numbers for display.
import { CHECKS, LATCHED_CHECK_IDS, captureBaseline, checkIdsOf, evaluateCheck, isCheckable, reviewTargetOf } from './checks.js';
import { CHROME, OPENING_CHOICES, isStartable, lessonById, renderCurriculumMenu } from './curriculum.js';
import { isStorageAvailable, lessonEntry, load, markStepComplete, reset, save } from './persistence.js';
import { el, explainTrigger, fixed } from '../dom.js';
import { createStarterWoodland } from '../dialogs/woodland.js';
import { setLens } from '../modes/interactive.js';
import { showPane } from '../panels/work-plan.js';
import { EXPLANATIONS, byId, hooks, state } from '../store.js';

let progress = null;
const ui = {
  openingShown: false,
  spotlightHiddenFor: null, // step key whose spotlight Escape (or Show all controls) hid
  howOpenFor: null, // step key whose "Show me how" text is open
  resetAsked: false,
  news: false,
  renderKey: null,
  promptKey: null,
};

// ---- small helpers -------------------------------------------------------------------------------------------------

function activeLesson() {
  if (!progress || !progress.activeLessonId) return null;
  const lesson = lessonById(progress.activeLessonId);
  return isStartable(lesson) ? lesson : null;
}

function stepKey(lesson, step) {
  return lesson && step ? lesson.lessonId + '/' + step.id : null;
}

function currentStep(lesson, entry) {
  if (!lesson || !entry || entry.completed) return null;
  return lesson.steps.find((step) => step.id === entry.activeStepId) || null;
}

function firstOpenStep(lesson, entry) {
  return lesson.steps.find((step) => !entry.completedStepIds.includes(step.id)) || null;
}

function snapshotOf(st) {
  return {
    view: st.view,
    competition: st.competition,
    reviewPreview: st.reviewPreview,
    economyEnabled: st.economyEnabled,
    economy: st.economy,
    recipe: st.recipe,
  };
}

// Inject the lesson's starter constants into the woodlandIsStarter check, so lesson data need not repeat them.
function bindCheck(spec, lesson) {
  if (!spec || typeof spec !== 'object') return spec;
  if (Array.isArray(spec.all)) return { all: spec.all.map((part) => bindCheck(part, lesson)) };
  if (spec.id === 'woodlandIsStarter') return { id: spec.id, params: { starter: lesson.starter || null } };
  return spec;
}

function persist() {
  if (progress) save(progress);
}

function queueRender() {
  window.requestAnimationFrame(() => { if (hooks.renderAll) hooks.renderAll(); });
}

// A present-or-absent attribute. setAttribute/removeAttribute rather than toggleAttribute, because the DOM stand-in in
// tests/ui-smoke-multiarea.sh implements only those; a throw here would abort renderAll for its callers.
function setFlagAttribute(node, name, on) {
  if (on) node.setAttribute(name, '');
  else node.removeAttribute(name);
}

// ---- lesson control ------------------------------------------------------------------------------------------------

function activateStep(lesson, entry, step, snapshot) {
  entry.activeStepId = step ? step.id : null;
  if (!step) {
    entry.completed = true;
    return;
  }
  if (snapshot && snapshot.view) entry.baselines[step.id] = captureBaseline(snapshot);
}

function startLesson(lessonId) {
  const lesson = lessonById(lessonId);
  if (!progress || !isStartable(lesson)) return;
  progress.activeLessonId = lesson.lessonId;
  const entry = lessonEntry(progress, lesson.lessonId);
  if (!entry.completed && !currentStep(lesson, entry)) {
    activateStep(lesson, entry, firstOpenStep(lesson, entry), state.view ? snapshotOf(state) : null);
  }
  ui.howOpenFor = null;
  ui.spotlightHiddenFor = null;
  ui.renderKey = null;
  persist();
  queueRender();
}

function pauseLesson() {
  if (!progress) return;
  progress.activeLessonId = null;
  ui.renderKey = null;
  persist();
  queueRender();
}

function completeStep(lesson, entry, step, snapshot) {
  markStepComplete(progress, lesson.lessonId, step.id);
  const index = lesson.steps.indexOf(step);
  const next = lesson.steps.slice(index + 1).find((candidate) => !entry.completedStepIds.includes(candidate.id)) ||
    firstOpenStep(lesson, entry);
  activateStep(lesson, entry, next, snapshot);
  ui.howOpenFor = null;
  ui.spotlightHiddenFor = null;
  if (byId('side').getAttribute('data-pane') !== 'learn') ui.news = true;
}

function onContinue(lessonId, stepId) {
  const lesson = activeLesson();
  if (!lesson || lesson.lessonId !== lessonId || !state.view) return;
  const entry = lessonEntry(progress, lesson.lessonId);
  const step = currentStep(lesson, entry);
  if (!step || step.id !== stepId || step.kind !== 'read') return;
  completeStep(lesson, entry, step, snapshotOf(state));
  ui.renderKey = null;
  persist();
  queueRender();
}

// "Show me how": presentation only — reveal the how text, re-show the spotlight, switch lens or pane, scroll into view.
// It never selects a tree, marks, adds, approves, executes or advances.
function onShowMeHow(lesson, step) {
  const key = stepKey(lesson, step);
  ui.howOpenFor = key;
  ui.spotlightHiddenFor = null;
  ui.renderKey = null;
  const show = step.showMe || {};
  if (show.lens && show.lens !== state.lens) setLens(show.lens, false);
  if (show.pane) showPane(show.pane);
  if (show.focusId) {
    const target = byId(show.focusId);
    if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  queueRender();
}

function onSimplifyOverride(value) {
  if (!progress) return;
  progress.simplifyOverride = value;
  if (value) {
    const lesson = activeLesson();
    const entry = lesson ? lessonEntry(progress, lesson.lessonId) : null;
    ui.spotlightHiddenFor = stepKey(lesson, currentStep(lesson, entry));
  }
  ui.renderKey = null;
  persist();
  queueRender();
}

// ---- Then vs. Now ------------------------------------------------------------------------------------------------------

function findTree(view, areaId, treeId) {
  const area = view && Array.isArray(view.areas) ? view.areas.find((a) => a.areaId === areaId) : null;
  return area ? area.trees.find((tree) => tree.treeId === treeId) || null : null;
}

function treeStatusCode(st, areaId, tree) {
  const scene = st.scenes && st.scenes[areaId] ? st.scenes[areaId].find((item) => item.treeId === tree.treeId) : null;
  if (scene && typeof scene.status === 'string') return scene.status;
  if (tree.isLiving === true) return 'Living';
  if (tree.death) return tree.death.cause === 'fell' ? 'Felled' : 'NaturalDead';
  return null;
}

// Copies engine values verbatim for one tree and the whole woodland (no arithmetic).
function pictureOf(st, areaId, treeId) {
  const view = st.view;
  const tree = findTree(view, areaId, treeId);
  const summary = view.woodlandSummary || null;
  return {
    year: view.source.ecologicalYear,
    tree: tree ? { status: treeStatusCode(st, areaId, tree), dbhCm: tree.dbhCm, heightM: tree.heightM, crownRadiusM: tree.crownRadiusM } : null,
    summary: summary ? { averageDbhCm: summary.averageDbhCm, basalAreaM2PerHa: summary.basalAreaM2PerHa,
      livingCount: summary.livingCount, cropTreeCount: summary.cropTreeCount } : null,
  };
}

// The focal Crop Tree: the first tree the engine lists as a Crop Tree that the step's baseline did not list.
function newlyMarkedCrop(view, baseline) {
  for (const area of view.areas) {
    const before = (baseline.cropTreeIds || []).find((entry) => entry.areaId === area.areaId);
    const known = before ? before.ids : [];
    const fresh = area.cropTreeIds.find((id) => !known.includes(id));
    if (fresh) return { areaId: area.areaId, treeId: fresh };
  }
  return null;
}

function captureThenIfNeeded(st, lesson, entry, step, snapshot) {
  if (!step.capturesThen || entry.thenSnapshot) return false;
  if (lesson.starter && !CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter })) return false;
  const baseline = entry.baselines[step.id];
  if (!baseline) return false;
  const focal = newlyMarkedCrop(st.view, baseline);
  if (!focal) return false;
  const then = pictureOf(st, focal.areaId, focal.treeId);
  if (!then.tree || !then.summary) return false;
  entry.thenSnapshot = {
    identity: { experimentId: st.view.experiment.experimentId, manifestContentHash: st.view.experiment.manifestContentHash,
      sessionId: st.view.sessionId },
    areaId: focal.areaId,
    treeId: focal.treeId,
    then,
  };
  return true;
}

function fmt(value, digits, unit) {
  return typeof value === 'number' ? fixed(value, digits) + (unit ? ' ' + unit : '') : '–';
}

function renderThenNow(lesson, entry) {
  const box = byId('learn-then-now');
  if (!lesson || !lesson.steps.some((step) => step.capturesThen)) { box.replaceChildren(); box.hidden = true; return; }
  box.hidden = false;
  const heading = el('h3', { class: 'tutorial-subheading' }, CHROME.thenNowHeading);
  const snap = entry ? entry.thenSnapshot : null;
  if (!snap) { box.replaceChildren(heading, el('p', { class: 'small-note' }, CHROME.thenNowEmpty)); return; }
  const view = state.view;
  const sameWoodland = view?.experiment && typeof snap.identity?.manifestContentHash === 'string' &&
    snap.identity.experimentId === view.experiment.experimentId &&
    snap.identity.manifestContentHash === view.experiment.manifestContentHash && snap.then?.tree && snap.then.summary;
  if (!sameWoodland) { box.replaceChildren(heading, el('p', { class: 'small-note', 'data-then-now': 'other' }, CHROME.thenNowOther)); return; }
  const now = pictureOf(state, snap.areaId, snap.treeId);
  const then = snap.then;
  const statusWord = (picture) => (picture.tree ? CHROME.status[picture.tree.status] || 'Status unavailable' : CHROME.thenNowMissing);
  const rows = [
    [CHROME.rowYear, String(then.year), String(now.year)],
    [CHROME.rowStatus, statusWord(then), statusWord(now)],
    [CHROME.rowDbh, fmt(then.tree && then.tree.dbhCm, 1, 'cm'), fmt(now.tree && now.tree.dbhCm, 1, 'cm')],
    [CHROME.rowHeight, fmt(then.tree && then.tree.heightM, 1, 'm'), fmt(now.tree && now.tree.heightM, 1, 'm')],
    [CHROME.rowCrown, fmt(then.tree && then.tree.crownRadiusM, 1, 'm'), fmt(now.tree && now.tree.crownRadiusM, 1, 'm')],
    [CHROME.rowAvgDbh, fmt(then.summary && then.summary.averageDbhCm, 1, 'cm'), fmt(now.summary && now.summary.averageDbhCm, 1, 'cm')],
    [CHROME.rowBasal, fmt(then.summary && then.summary.basalAreaM2PerHa, 1, 'm²/ha'), fmt(now.summary && now.summary.basalAreaM2PerHa, 1, 'm²/ha')],
    [CHROME.rowLiving, then.summary ? String(then.summary.livingCount) : '–', now.summary ? String(now.summary.livingCount) : '–'],
    [CHROME.rowCrops, then.summary ? String(then.summary.cropTreeCount) : '–', now.summary ? String(now.summary.cropTreeCount) : '–'],
  ];
  const table = el('table', { class: 'tutorial-then-now', 'data-then-now': 'table' },
    el('caption', { class: 'sr-only' }, CHROME.thenNowHeading + ' · ' + CHROME.rowTree + ' ' + snap.treeId),
    el('thead', null, el('tr', null, el('th', { scope: 'col' }, CHROME.rowTree + ' ' + snap.treeId),
      el('th', { scope: 'col' }, CHROME.thenCol), el('th', { scope: 'col' }, CHROME.nowCol))),
    el('tbody', null, ...rows.map(([name, a, b]) => el('tr', null, el('th', { scope: 'row' }, name),
      el('td', { 'data-then': name }, a), el('td', { 'data-now': name }, b)))));
  const caution = view.sessionId !== snap.identity.sessionId ? el('p', { class: 'small-note' }, CHROME.thenNowCaution) : null;
  box.replaceChildren(heading, table, caution);
}

// ---- the Learn pane and chrome -------------------------------------------------------------------------------------

function stepStatus(lesson, step, snapshot) {
  if (step.kind === 'read') return null;
  const spec = bindCheck(step.check, lesson);
  const usesStarter = checkIdsOf(spec).includes('woodlandIsStarter');
  if (usesStarter && !CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter || null })) return 'starter';
  if (!isCheckable(spec) || !snapshot.view || !snapshot.view.woodlandSummary) return 'uncheckable';
  return 'waiting';
}

function renderStepCard(lesson, entry, step, snapshot) {
  const box = byId('learn-step');
  if (!lesson) {
    box.replaceChildren(el('p', { class: 'small-note', 'data-tutorial-state': 'idle' }, CHROME.noLesson));
    return;
  }
  const parts = [el('p', { class: 'eyebrow tutorial-lesson-name' }, lesson.title)];
  if (lesson.intro) {
    parts.push(el('details', { class: 'tutorial-intro' }, el('summary', null, CHROME.aboutLesson), el('p', null, lesson.intro)));
  }
  if (!step) {
    parts.push(el('p', { class: 'tutorial-complete', 'data-tutorial-state': 'complete' }, CHROME.lessonComplete));
  } else {
    const index = lesson.steps.indexOf(step);
    const key = stepKey(lesson, step);
    parts.push(el('p', { class: 'small-note tutorial-progress' }, CHROME.stepOf(index + 1, lesson.steps.length)));
    const card = el('section', { class: 'tutorial-step', 'data-tutorial-step': step.id, 'data-tutorial-kind': step.kind,
      'aria-labelledby': 'tutorial-step-prompt' },
      el('h3', { id: 'tutorial-step-prompt', class: 'tutorial-step-prompt' }, step.prompt),
      step.note ? el('p', { class: 'tutorial-step-note' }, step.note) : null);
    const howBtn = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-show-how', 'data-focus-key': 'tutorial-show-how',
      'aria-expanded': String(ui.howOpenFor === key), 'aria-controls': 'tutorial-how' }, CHROME.showMeHow);
    howBtn.addEventListener('click', () => onShowMeHow(lesson, step));
    card.append(el('p', { class: 'actions tutorial-step-actions' }, howBtn));
    const how = el('p', { id: 'tutorial-how', class: 'tutorial-how' }, step.how);
    how.hidden = ui.howOpenFor !== key;
    card.append(how);
    const why = el('details', { class: 'tutorial-why', 'data-focus-key': 'tutorial-why' }, el('summary', null, CHROME.whyMatters),
      el('p', null, step.why));
    if (step.explainId && EXPLANATIONS[step.explainId]) why.append(el('p', null, explainTrigger(step.explainId, CHROME.explainMore)));
    card.append(why);
    if (step.kind === 'read') {
      const cont = el('button', { type: 'button', class: 'primary small', id: 'tutorial-continue', 'data-focus-key': 'tutorial-continue' }, CHROME.continue);
      cont.addEventListener('click', () => onContinue(lesson.lessonId, step.id));
      card.append(el('p', { class: 'actions' }, cont));
    } else {
      const status = stepStatus(lesson, step, snapshot);
      const text = status === 'starter' ? CHROME.starterNeeded : status === 'uncheckable' ? CHROME.cannotCheck : CHROME.waiting;
      card.append(el('p', { class: 'small-note tutorial-check-status', 'data-tutorial-check': status, role: 'status' }, text));
      if (status === 'starter' && lesson.starter) {
        const create = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-create-starter',
          'data-focus-key': 'tutorial-create-starter' }, CHROME.createStarter);
        create.addEventListener('click', () => createStarterWoodland(lesson.starter));
        card.append(el('p', { class: 'actions' }, create));
      }
    }
    parts.push(card);
  }
  if (lesson.simplify && !entry.completed) {
    if (progress.simplifyOverride) {
      const again = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-simplify-again',
        'data-focus-key': 'tutorial-simplify-again' }, CHROME.simplifyAgain);
      again.addEventListener('click', () => onSimplifyOverride(false));
      parts.push(el('p', { class: 'tutorial-simplify-row' }, again));
    } else {
      const all = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-show-all',
        'data-focus-key': 'tutorial-show-all' }, CHROME.showAll);
      all.addEventListener('click', () => onSimplifyOverride(true));
      parts.push(el('p', { class: 'tutorial-simplify-row' }, el('span', { class: 'small-note' }, CHROME.simplifiedNote), ' ', all));
    }
  }
  const pause = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-pause', 'data-focus-key': 'tutorial-pause' }, CHROME.pauseLesson);
  pause.addEventListener('click', pauseLesson);
  parts.push(el('p', { class: 'tutorial-pause-row' }, pause));
  box.replaceChildren(...parts);
}

function renderMenu() {
  renderCurriculumMenu(byId('learn-menu'), progress, ui.resetAsked, {
    onStart: startLesson,
    onAskReset: () => { ui.resetAsked = true; ui.renderKey = null; queueRender(); },
    onCancelReset: () => { ui.resetAsked = false; ui.renderKey = null; queueRender(); },
    onConfirmReset: () => {
      progress = reset();
      ui.resetAsked = false;
      ui.howOpenFor = null;
      ui.spotlightHiddenFor = null;
      ui.news = false;
      ui.renderKey = null;
      queueRender();
    },
  });
  byId('learn-storage-note').hidden = isStorageAvailable();
}

function renderPrompt(step) {
  const prompt = byId('tutorial-prompt');
  const notice = prompt.closest('.notice');
  const text = step ? step.prompt : '';
  if (ui.promptKey !== text) {
    ui.promptKey = text;
    prompt.textContent = text;
    prompt.title = text;
  }
  prompt.hidden = !step;
  if (notice) notice.classList.toggle('has-tutorial-prompt', Boolean(step));
}

function renderLearnTab() {
  const tab = document.querySelector('[data-pane-button="learn"]');
  if (!tab) return;
  if (byId('side').getAttribute('data-pane') === 'learn') ui.news = false;
  setFlagAttribute(tab, 'data-news', ui.news);
  tab.setAttribute('aria-label', ui.news ? CHROME.learnTabNews : CHROME.learnTab);
}

// Spotlight targets: a lens button, the Work Plan tab and summary link, or the focal Crop Tree halo on the map.
function applySpotlight(lesson, entry, step) {
  for (const node of document.querySelectorAll('.tutorial-spotlight')) node.classList.remove('tutorial-spotlight');
  let halo = null;
  const key = stepKey(lesson, step);
  if (step && step.spotlight && ui.spotlightHiddenFor !== key) {
    const spot = step.spotlight;
    if (spot.startsWith('lens:')) {
      const btn = document.querySelector('[data-lens-btn="' + CSS.escape(spot.slice(5)) + '"]');
      if (btn) btn.classList.add('tutorial-spotlight');
    } else if (spot === 'workplan') {
      for (const node of document.querySelectorAll('[data-pane-button="plan"], #view-plan')) node.classList.add('tutorial-spotlight');
    } else if (spot === 'focal-crop' && entry.thenSnapshot) {
      halo = { areaId: entry.thenSnapshot.areaId, treeId: entry.thenSnapshot.treeId };
    }
  }
  return halo;
}

function sameHalo(a, b) {
  return (a === null && b === null) || (a !== null && b !== null && a.areaId === b.areaId && a.treeId === b.treeId);
}

// ---- public entry points (main.js) ------------------------------------------------------------------------------------

export function initTutorial() {
  progress = load();
  byId('tutorial-opening-title').textContent = CHROME.openingTitle;
  byId('tutorial-opening-note').textContent = CHROME.openingNote;
  const actions = byId('tutorial-opening-actions');
  actions.replaceChildren(...OPENING_CHOICES.map((choice) => {
    const button = el('button', { type: 'button', class: 'secondary tutorial-opening-choice', 'data-tutorial-opening': choice.key }, choice.label);
    button.addEventListener('click', () => onOpeningChoice(choice));
    return button;
  }));
  byId('learn-storage-note').textContent = CHROME.storageNote;
}

function onOpeningChoice(choice) {
  const dialog = byId('tutorial-opening');
  if (dialog.open) dialog.close();
  progress.opening = choice.key;
  persist();
  if (choice.lessonId) startLesson(choice.lessonId);
  if (choice.createStarter) {
    const lesson = lessonById(choice.lessonId);
    if (lesson && lesson.starter) createStarterWoodland(lesson.starter);
  }
}

function maybeOpenOpening() {
  if (ui.openingShown || !progress || progress.opening !== null || state.inspection) return;
  if (document.querySelector('dialog[open]')) return;
  ui.openingShown = true;
  const dialog = byId('tutorial-opening');
  window.setTimeout(() => {
    if (!dialog.open && !document.querySelector('dialog[open]')) dialog.showModal();
    const first = dialog.querySelector('[data-tutorial-opening]');
    if (first) first.focus();
  }, 0);
}

export function tutorialAfterRender(st) {
  if (!progress || !st.view) return;
  maybeOpenOpening();
  const lesson = activeLesson();
  const entry = lesson ? lessonEntry(progress, lesson.lessonId) : null;
  let step = currentStep(lesson, entry);
  const snapshot = snapshotOf(st);
  let dirty = false;
  if (lesson && entry && !entry.completed && !step) {
    activateStep(lesson, entry, firstOpenStep(lesson, entry), snapshot);
    step = currentStep(lesson, entry);
    dirty = true;
  }
  if (step) {
    let baseline = entry.baselines[step.id];
    if (!baseline || baseline.sessionId !== st.view.sessionId) {
      // A different session (new woodland, Load): re-capture the baseline; nothing is completed by the switch itself.
      baseline = captureBaseline(snapshot);
      entry.baselines[step.id] = baseline;
      dirty = true;
    } else if (baseline.reviewTargetYear === null) {
      const target = reviewTargetOf(snapshot.reviewPreview, baseline.year);
      if (target !== null) { baseline.reviewTargetYear = target; dirty = true; }
    }
    const spec = bindCheck(step.check, lesson);
    for (const id of checkIdsOf(spec)) {
      if (!LATCHED_CHECK_IDS.includes(id)) continue;
      if (!baseline.seen || typeof baseline.seen !== 'object') baseline.seen = {};
      if (baseline.seen[id] !== true && evaluateCheck({ id }, snapshot, null)) { baseline.seen[id] = true; dirty = true; }
    }
    if (captureThenIfNeeded(st, lesson, entry, step, snapshot)) dirty = true;
    if (step.kind === 'action' && evaluateCheck(spec, snapshot, baseline)) {
      completeStep(lesson, entry, step, snapshot);
      step = currentStep(lesson, entry);
      dirty = true;
    }
  }
  if (dirty) persist();

  // Chrome. The pane is never switched here.
  renderPrompt(step);
  renderLearnTab();
  const simplify = Boolean(lesson && lesson.simplify && entry && !entry.completed && !progress.simplifyOverride);
  setFlagAttribute(document.body, 'data-tutorial-simplify', simplify);
  const halo = applySpotlight(lesson, entry, step);
  const ring = Boolean(step && step.ringWhileSelecting);
  const mapChanged = state.tutorialRingWhileSelecting !== ring || !sameHalo(state.tutorialHalo, halo);
  state.tutorialRingWhileSelecting = ring;
  state.tutorialHalo = halo;
  const key = JSON.stringify([progress, ui.howOpenFor, ui.resetAsked, st.view.sessionId, st.view.source, st.view.planStateRevision,
    st.view.woodlandSummary, st.recipe, st.economyEnabled, Boolean(st.economy && st.economy.activeQuote), st.competition && st.competition.report ? st.competition.report.targetTreeId : null]);
  if (key !== ui.renderKey) {
    ui.renderKey = key;
    renderStepCard(lesson, entry, step, snapshot);
    renderThenNow(lesson, entry);
    renderMenu();
  }
  if (mapChanged) queueRender();
}

// Escape layer 3 (TUT-P1-R14): hide a visible spotlight. Progress, the step and the pane do not change.
export function tutorialEscape() {
  if (!progress) return false;
  const lesson = activeLesson();
  const entry = lesson ? lessonEntry(progress, lesson.lessonId) : null;
  const step = currentStep(lesson, entry);
  const shown = document.querySelector('.tutorial-spotlight') !== null || state.tutorialHalo !== null;
  if (!step || !shown) return false;
  ui.spotlightHiddenFor = stepKey(lesson, step);
  for (const node of document.querySelectorAll('.tutorial-spotlight')) node.classList.remove('tutorial-spotlight');
  if (state.tutorialHalo !== null) { state.tutorialHalo = null; queueRender(); }
  return true;
}
