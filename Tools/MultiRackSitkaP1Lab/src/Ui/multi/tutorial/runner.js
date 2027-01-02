// Tutorial runner (SPEC-multi-2d-tutorial-part1-v1 §5.1, §5.2, TUT-P1-R03, R06, R08–R14, R22).
// A lesson-agnostic state machine. It observes the engine state that main.js has just rendered, evaluates the active
// step's read-only check, records one-way progress and draws the tutorial chrome from lesson data and engine readings.
import { CHECKS, oakProgress, plantedBeech, secondBeechExecutionYear, workPlanEmpty, wasThinned, LATCHED_CHECK_IDS, WHOLE_WOODLAND_CHECK_IDS, buildPlantingWorkLog, buildWholeWoodlandEvidence, captureBaseline, checkIdsOf, completedPlantedBaseline, evaluateCheck, evidenceMatchesView, extendBasis, firstHalfRecap, hasWholeWoodlandProvenance, isCheckable, newRackMarks, newlyMarkedCrop, plantingLogMatchesView, plantingLogWanted, progressFigures, rackHasFellingThisYear, rackIdsOf, rackThinningUnderWay, reductionPercent, reviewTargetOf, sameExtendBasis, stageFourYear, thinningTotalReduction, updateRack1ReleaseLinks } from './checks.js';
import { CHROME, RETIRED_LESSON, controlIcon, decorateControls, OPENING_CHOICES, isStartable, lessonById, renderCurriculumMenu, scenarioOneButton, scenarioOneComplete, scenarioOneLessonIds, scenarioOnePlan, scenarioOneReplayReady, scenarioOneRestartPlan, staleScenarioOneProgress } from './curriculum.js';
import { isStorageAvailable, lessonEntry, load, markStepComplete, reset, save } from './persistence.js';
import { announce, applyPayload, clearAlert, currentFence, expandCompactLanePayload, fenceOfView, readOnlyPost, refreshMultiStandFrame, showBudgetExceeded, showGuardRefusal, showRefusal } from '../api.js';
import { el, explainTrigger, fixed } from '../dom.js';
import { topicById, topicForTutorialStep } from '../encyclopedia/discovery.js';
import { jsonCall, noticeOf } from '../dialogs/saves.js';
import { createStarterWoodland } from '../dialogs/woodland.js';
import { currentPlanProjection, isPlanOverlayOpen } from '../panels/work-plan.js';
import { competitorTag } from '../panels/fell-draft.js';
import { fieldIcon, fieldTagData, iconDescription } from '../map/map-key.js';
import { STAND_INSPECTION_RING_LEGEND } from '../map/view25d/turntable.js';
import { EXPLANATIONS, PLANTING_LIGHT_GUIDE, byId, hooks, isHabitatTree, isMultiLaneStand, isScenarioOneReplica, isScenarioTwoWoodland, itemOf, livingIn, pendingClears, pendingPlantings, pendingPrunes, pendingSalvage, pruneStatusOf, recordBuilderUnlock, resetSessionUiState, rootKey, selectedId, state, treeLabel, whenIdle } from '../store.js';

let progress = null;
const ui = {
  openingShown: false,
  spotlightHiddenFor: null, // step key whose spotlight Escape (or Show all controls) hid
  resetAsked: false,
  news: false,
  renderKey: null,
  promptKey: null,
  seenSessionId: null, // the woodland session the last render saw (a Scenario 1 Replica arriving pauses Scenario 1)
  starterLoading: false, // a quiet starter-woodland create is waiting for the page or the server
  starterTransportLost: false, // the last quiet starter-woodland create got no answer from the page server
  firstGapCell: null,
  competitorVisit: null,
  mapWelcomeSession: null,
  openingWalk: null, // Scenario 1's opening walk, waiting for its starter woodland to be the open one
  startSent: false, // the New Woodland dialog has sent the create a Scenario 1 start is waiting for
  starterWaitExpired: false, // the last quiet starter-woodland create gave up waiting for the page's start-up read
  releaseBatchResult: null,
  inspectionVisit: null,
  exampleRead: null,
  shownHow: null, shownNote: null,
  extendNothing: null, // checks.js extendBasis when Extend Treatment last had nothing to fell to offer for Rack 2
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
  const card = lesson.steps.find((step) => step.id === entry.activeStepId) || null;
  if (!card || !lesson.tracksRackReleases || !state.scenarioOneWoodland) return card;
  return missingRackMark(lesson, entry, snapshotOf(state), card) || card;
}

function asksForRackRival(step) {
  return checkIdsOf(step.check).some(id => CHECKS[id] === CHECKS.rack1CropsQueued);
}

// Completion is append-only, but Undo and Load change what is actually marked.
// Show the earliest missing prerequisite without moving the saved bookmark.
// Once it is restored the original card (and its baseline) resumes.
export function missingRackMark(lesson, entry, snapshot, before = null) {
  const { view } = snapshot;
  if (entry.completed || !view || !lesson.tracksRackReleases ||
      !CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter })) return null;
  const cut = wasThinned(view, 1);
  // A later thinning may have replaced the opening trees in an older save.
  // Advancing time after a single cut gives no evidence of another thinning.
  if (cut && wasThinned(view, 2)) {
    const years = (view.events || []).filter(event => event.areas?.some(area => area.fells?.length))
      .map(event => event.ecologicalYear);
    if (years.some(year => year < 4) && years.some(year => year >= 4)) return null;
  }
  for (const card of lesson.steps) {
    if (card === before || card.confirmWhenReady) break;
    if (!card.cropRackOnly) continue;
    // Executed orders lack pre-cut rival rankings. Accept a Rack 1 cut in
    // place of the link only. The retained trees still have to be present.
    if (cut && asksForRackRival(card)) continue;
    if (!evaluateCheck(bindCheck(card.check, lesson), snapshot, checkInputOf(entry, card, view.sessionId))) return card;
  }
  return null;
}

function firstOpenStep(lesson, entry) {
  return lesson.steps.find((step) => !entry.completedStepIds.includes(step.id)) || null;
}

function snapshotOf(st) {
  return {
    view: st.view,
    competition: st.competition,
    stage4: st.stage4,
    historyOpen: st.historyOpen,
    standInspection: st.standInspection?.open ? { open: true,
      living: livingIn(st.standInspection.areaId, st.standInspection.treeId) } : null,
    planProjection: currentPlanProjection(),
    reviewPreview: st.reviewPreview,
    economyEnabled: st.economyEnabled,
    economy: st.economy,
    recipe: st.recipe,
    // The Woodland Builder's Scenario 1 Replica has the starter's recipe but is free play, so checks.js woodlandIsStarter
    // never counts it as the tutorial's starter woodland (a stage started there builds a fresh starter instead).
    scenarioOneReplica: isScenarioOneReplica(),
    // Phase 2 planting readouts (Chapter 2): the displayed racks' orders, saplings, shelters and spot patches. Read-only
    // engine data. On a stand of three or more racks this is only the racks on display, so the planted-sapling checks do
    // NOT read its planted list; they read wholeWoodland below.
    ecology: st.ecology,
    groundPin: st.groundPin,
    // Whole-woodland planted saplings (every rack), read through the fenced lane service for exactly this frame's woodland
    // state, or null while that read is missing, in flight or failed. Never inferred from the displayed racks.
    wholeWoodland: wholeEvidenceOf(st.view),
    // The engine's record of executed Plant work (years from the baseline to now), read only when the pre-work saplings are
    // unknown and planting work has finished; null while missing, in flight, failed or for another woodland state.
    plantingWork: plantingLogOf(st.view),
  };
}

// ---- whole-woodland planting evidence (Chapter 2) ---------------------------------------------------------------------------
// The displayed frame holds only the focused rack and its neighbours on a stand of three or more racks, and the server filters
// ecology.planted to them. So the runner reads EVERY rack with the page's own fenced lane read (GET api/multi/stand?lanes=ID),
// one rack per request so no single reply can hit the payload budget, and keeps the combined planted list for the woodland
// state it was read at (session, year, annual and work revision). The request carries those four fence members but NOT the
// plan-state revision: the server checks each member it is given on its own (MultiApi.Stand.cs WriteStandLanesAsync), and
// queuing, approving or cancelling Work Plan orders never changes which saplings stand, so a routine plan edit must neither
// refuse the read (409) nor throw away evidence already acquired. Any change of session, year or either work revision still
// refuses a late read, so a reply can never describe another woodland state. A rack that cannot be read, a reply from another
// state or an incomplete answer discards the whole attempt: the checks then see null, never an empty list. Failed attempts
// retry on a short back-off; a new attempt always reads the current frame's state. It only runs while a step of the active
// lesson still needs it.
const EVIDENCE_RETRY_MS = Object.freeze([400, 1000, 2500, 5000]);
const EVIDENCE_PAUSE_MS = 30000;
// One slot per kind of fenced read (rack evidence, executed-planting record): the finished record, the key being read, a token
// that lets a newer woodland state supersede an older in-flight attempt, and the failure/back-off bookkeeping.
function newReadSlot() {
  return { record: null, inFlightKey: null, token: 0, failedKey: null, failures: 0, retryAt: 0 };
}
const wholeEvidence = newReadSlot();
const plantingLog = newReadSlot();
const rackRead = newReadSlot();

// Read the engine rankings even in browser-only play. A pending-order edit changes the plan revision,
// so match the whole fence before adding any links. Existing batch links work while this read is pending.
function rackRivals(view, step) {
  const fence = JSON.stringify(fenceOfView(view));
  const key = step.id + '/' + fence;
  if (rackRead.record?.key === key) return rackRead.record.rivalsOf;
  const token = beginRead(rackRead, key);
  if (token !== null) {
    void jsonCall('api/unity-bridge/rack-snapshot?rack=0', 'GET').then(({ kind, payload }) => {
      if (token !== rackRead.token) return;
      if (kind !== 'ok' || JSON.stringify(payload.fence) !== fence || payload.rack?.areaId !== rackIdsOf(view)?.[0]) {
        noteReadFailure(rackRead, key);
        return;
      }
      noteReadSuccess(rackRead, { key, rivalsOf: payload.rivalsOf });
    });
  }
  return null;
}

function evidenceKeyOf(view) {
  const racks = rackIdsOf(view);
  const source = view && view.source;
  return racks && source ? JSON.stringify([view.sessionId, source.ecologicalYear, source.annualRevision, source.workRevision, racks]) : null;
}

function wholeEvidenceOf(view) {
  return wholeEvidence.record && evidenceMatchesView(wholeEvidence.record, view) ? wholeEvidence.record : null;
}

async function readRackEvidence(laneId, view) {
  const source = view.source;
  const query = 'lanes=' + encodeURIComponent(laneId) +
    '&sessionId=' + encodeURIComponent(view.sessionId) +
    '&ecologicalYear=' + encodeURIComponent(String(source.ecologicalYear)) +
    '&annualRevision=' + encodeURIComponent(String(source.annualRevision)) +
    '&workRevision=' + encodeURIComponent(String(source.workRevision));
  let response;
  try {
    response = await fetch('api/multi/stand?' + query, { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error' });
  } catch {
    return null;
  }
  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (response.status !== 200 || !payload || !payload.fence || !payload.view) return null;
  // A custom woodland's reply may arrive as column tables; decode it with the page's own decoder (which also checks it).
  if (payload.tablesCompacted === true) {
    try { expandCompactLanePayload(payload); } catch { return null; }
  }
  return payload;
}

function noteReadFailure(slot, key) {
  slot.inFlightKey = null;
  slot.failedKey = key;
  slot.failures += 1;
  // Every branch schedules a render for the moment a new attempt may start. (A pause that only set retryAt would wait for an
  // unrelated render, which may never come: the player has nothing else to do while the step card says "waiting".)
  let delay = EVIDENCE_PAUSE_MS;
  if (slot.failures <= EVIDENCE_RETRY_MS.length) delay = EVIDENCE_RETRY_MS[slot.failures - 1];
  slot.retryAt = Date.now() + delay;
  window.setTimeout(queueRender, delay);
}

function noteReadSuccess(slot, record) {
  slot.record = record;
  slot.inFlightKey = null;
  slot.failedKey = null;
  slot.failures = 0;
  queueRender();
}

// Decides whether a read for `key` may start now and, if so, claims the slot and returns its token (else null). A read for the
// same key is not started twice, and one that failed waits out its back-off; a different key (a newer woodland state) starts
// at once and supersedes any older in-flight attempt, which then drops its own answer (token check).
function beginRead(slot, key) {
  if (key === null || slot.inFlightKey === key) return null;
  if (slot.failedKey === key) {
    if (Date.now() < slot.retryAt) return null;
    if (slot.failures > EVIDENCE_RETRY_MS.length) slot.failures = 0; // the pause is over: a fresh round of quick retries
  } else {
    slot.failedKey = null;
    slot.failures = 0;
  }
  slot.inFlightKey = key;
  return ++slot.token;
}

async function loadWholeEvidence(view, key, token) {
  const racks = rackIdsOf(view);
  const reads = [];
  for (const laneId of racks) {
    const payload = await readRackEvidence(laneId, view);
    if (token !== wholeEvidence.token) return; // a newer woodland state superseded this attempt
    if (!payload) { noteReadFailure(wholeEvidence, key); return; }
    reads.push({ laneId, payload });
  }
  const record = buildWholeWoodlandEvidence(racks, reads);
  if (!record || !evidenceMatchesView(record, view)) { noteReadFailure(wholeEvidence, key); return; }
  noteReadSuccess(wholeEvidence, record);
}

function ensureWholeEvidence(view) {
  if (wholeEvidenceOf(view)) return;
  const key = evidenceKeyOf(view);
  const token = beginRead(wholeEvidence, key);
  if (token !== null) void loadWholeEvidence(view, key, token);
}

// ---- the engine's record of executed planting (Chapter 2) ----------------------------------------------------------------
// Only read when the pre-work saplings could not be captured (baseline.plantedIds is null) and planting work has finished
// since (plantingLogWanted). POST api/multi/history/year is read-only, never locks the page and takes the page's normal full
// fence, so a stale one (a Work Plan edit, another execution) is refused 409 and the next attempt simply uses the current
// frame. One request per ecological year from the baseline year to now (usually exactly one). Any refusal, budget error,
// transport failure or malformed year discards the attempt; the check then stays false.
function plantingLogKeyOf(view, baseline) {
  const source = view && view.source;
  return source ? JSON.stringify([view.sessionId, baseline.year, source.ecologicalYear, source.workRevision]) : null;
}

function plantingLogOf(view) {
  return plantingLog.record && plantingLogMatchesView(plantingLog.record, view) ? plantingLog.record : null;
}

async function loadPlantingLog(view, baseline, key, token) {
  const fence = fenceOfView(view);
  const payloads = [];
  for (let year = baseline.year; year <= view.source.ecologicalYear; year++) {
    const outcome = await readOnlyPost('api/multi/history/year', { fence, year });
    if (token !== plantingLog.token) return; // a newer woodland state superseded this attempt
    if (outcome.kind !== 'ok') { noteReadFailure(plantingLog, key); return; }
    payloads.push(outcome.payload);
  }
  const record = buildPlantingWorkLog(view.sessionId, baseline.year, view.source.ecologicalYear, view.source.workRevision, payloads);
  if (!record) { noteReadFailure(plantingLog, key); return; }
  noteReadSuccess(plantingLog, record);
}

function ensurePlantingLog(view, baseline) {
  if (plantingLogOf(view) && plantingLog.record.fromYear === baseline.year) return;
  const key = plantingLogKeyOf(view, baseline);
  const token = beginRead(plantingLog, key);
  if (token !== null) void loadPlantingLog(view, baseline, key, token);
}

// Read from the active step on, so the evidence is usually already there when the planting step's baseline is captured.
function lessonNeedsWholeEvidence(lesson, entry, step) {
  return lesson.steps.slice(lesson.steps.indexOf(step)).some((later) => !entry.completedStepIds.includes(later.id) &&
    checkIdsOf(later.check).some((id) => WHOLE_WOODLAND_CHECK_IDS.includes(id)));
}

// Inject the lesson's starter constants into the woodlandIsStarter check, so lesson data need not repeat them.
function bindCheck(spec, lesson) {
  if (!spec || typeof spec !== 'object') return spec;
  if (Array.isArray(spec.all)) return { all: spec.all.map((part) => bindCheck(part, lesson)) };
  if (Array.isArray(spec.any)) return { any: spec.any.map((part) => bindCheck(part, lesson)) };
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

// The baseline a step's check reads. A step with baselineFrom reads the earlier step's baseline, so work the
// player already approved and executed during that earlier step counts. It falls back to the step's own baseline when the
// earlier one is missing or belongs to another session (new woodland, Load).
function checkBaselineOf(entry, step, sessionId) {
  const earlier = step.baselineFrom ? entry.baselines[step.baselineFrom] : null;
  if (earlier && typeof earlier === 'object' && earlier.sessionId === sessionId) return earlier;
  return entry.baselines[step.id];
}

// True when a step's check asks for Rack 1 work queued since the step began (checks.js rack1CropsQueued newSinceStepStart).
function wantsFreshRack1Work(spec) {
  if (!spec || typeof spec !== 'object') return false;
  if (Array.isArray(spec.all)) return spec.all.some(wantsFreshRack1Work);
  if (Array.isArray(spec.any)) return spec.any.some(wantsFreshRack1Work);
  return spec.id === 'rack1CropsQueued' && Boolean(spec.params && spec.params.newSinceStepStart);
}

// The baseline a step's check reads: checkBaselineOf, plus (for a step that wants fresh Rack 1 work) the rivals that were
// already paired with a Crop Tree when this step began, recorded on the step's own baseline. A copy: never written back.
function checkInputOf(entry, step, sessionId) {
  const base = checkBaselineOf(entry, step, sessionId);
  const own = entry.baselines[step.id];
  if (!base || !wantsFreshRack1Work(step.check) || !Array.isArray(own?.rack1RivalsAtStart)) return base;
  return { ...base, rack1RivalsAtStart: own.rack1RivalsAtStart };
}

// Records latched checks (LATCHED_CHECK_IDS) that are true now. Returns true when something new was recorded.
function latchSeen(baseline, ids, snapshot) {
  let changed = false;
  for (const id of ids) {
    if (!LATCHED_CHECK_IDS.includes(id)) continue;
    if (!baseline.seen || typeof baseline.seen !== 'object') baseline.seen = {};
    if (baseline.seen[id] !== true && evaluateCheck({ id }, snapshot, null)) { baseline.seen[id] = true; changed = true; }
  }
  return changed;
}

// ---- lesson control ------------------------------------------------------------------------------------------------

function activateStep(lesson, entry, step, snapshot) {
  if (lesson.scenarioId === 'scenario-1') entry.course = 4;
  entry.activeStepId = step ? step.id : null;
  if (!step) {
    entry.completed = true;
    return;
  }
  // Stage 2 counts new marks and work from its first card, before the follow-up walk opens. Keep that starting point.
  if (step.id === 'follow-up' && snapshot?.view && entry.baselines['follow-up']?.sessionId === snapshot.view.sessionId) return;
  // The opening walk can already have marked the first Crop Tree before the cards ahead of the crop step close. Progress saved
  // before the navigation cards existed has only the metrics card's baseline.
  const opening = entry.baselines['look-around'] || entry.baselines['stand-metrics'];
  if (snapshot?.view) entry.baselines[step.id] = step.id === 'crop' && opening?.sessionId === snapshot.view.sessionId
    ? { ...opening } : captureBaseline(snapshot, step.id);
}

// ---- stored planting baselines of an older shape (Chapter 2) -------------------------------------------------------------
// A baseline saved by the first Chapter 2 build recorded planted IDs from the racks on display only (no annualRevision), so it
// cannot say which saplings already stood on the other racks and an older sapling there would later look "new". It cannot be
// repaired: the pre-work state it should describe is gone. It is rejected explicitly. The earliest step whose baseline the
// current step reads is restarted with a fresh capture taken now; steps completed before it keep their completion, and the
// step cards for the restarted steps simply appear again. A baseline of another session is not touched here (the ordinary
// re-capture below handles it). Baselines that carry the whole-woodland provenance are never touched.
function usesWholeEvidence(step) {
  return checkIdsOf(step.check).some((id) => WHOLE_WOODLAND_CHECK_IDS.includes(id));
}

function untrustedBaselineStep(lesson, entry, step, sessionId) {
  const watched = new Set(lesson.steps.flatMap((s) => (usesWholeEvidence(s) ? [s.id].concat(s.baselineFrom ? [s.baselineFrom] : []) : [])));
  const readIds = [];
  if (watched.has(step.id)) readIds.push(step.id);
  if (usesWholeEvidence(step) && step.baselineFrom) readIds.push(step.baselineFrom);
  const untrusted = lesson.steps.filter((owner) => readIds.includes(owner.id) && lesson.steps.indexOf(owner) <= lesson.steps.indexOf(step) &&
    entry.baselines[owner.id] && entry.baselines[owner.id].sessionId === sessionId && !hasWholeWoodlandProvenance(entry.baselines[owner.id]));
  return untrusted.length > 0 ? untrusted[0] : null;
}

function restartFromStep(lesson, entry, owner, snapshot) {
  const index = lesson.steps.indexOf(owner);
  entry.completedStepIds = entry.completedStepIds.filter((id) => lesson.steps.findIndex((s) => s.id === id) < index);
  // Later steps' stored baselines need no clearing: every route into a step (activateStep) captures a fresh one.
  activateStep(lesson, entry, owner, snapshot);
  ui.spotlightHiddenFor = null;
  ui.renderKey = null;
}

// The lesson list, completion card and stored progress must respect the same review.
function stageFourWait(lesson) {
  if (lesson?.scenarioId !== 'scenario-1') return '';
  const required = { 2: 4, 3: 8 }[lesson.stage];
  if (required && state.view?.source?.ecologicalYear < required) return 'Advance to Year ' + required + ' to start Stage ' + lesson.stage + '.';
  if (lesson.stage > 1 && state.woodlandChosen && state.scenarioOneWoodland) {
    const first = lessonById(scenarioOneLessonIds()[0]);
    const entry = progress.lessons[first.lessonId];
    if (entry && !entry.completed && missingRackMark(first, entry, snapshotOf(state))) return first.title;
  }
  if (lesson.stage !== 4) return '';
  const baseline = progress.lessons['02-bringing-on-next-generation']?.baselines?.['advance-regen'];
  const year = stageFourYear(baseline?.sessionId === state.view?.sessionId ? baseline : null);
  return state.view?.source?.ecologicalYear >= year ? '' : 'Advance to Year ' + year + ' to start Stage 4.';
}

// Older launches paused Stage 4 on the blank startup woodland. Only restore a step already begun.
export function resumePausedStageFour() {
  if (progress?.activeLessonId !== null) return;
  const lesson = lessonById(scenarioOnePlan(progress).lessonId);
  if (lesson?.stage === 4 && progress.lessons[lesson.lessonId]?.activeStepId && !stageFourWait(lesson)) {
    startLesson(lesson.lessonId);
  }
}

function startLesson(lessonId) {
  const lesson = lessonById(lessonId);
  if (!progress || !isStartable(lesson)) return;
  const wait = stageFourWait(lesson);
  if (wait) { announce(wait); return; }
  // Starting a later stage directly after doing the first thinning while
  // paused earns the same completion as resuming at Year 4. Later management
  // can then change the retained trees without reopening the first exercise.
  if (lesson.stage > 1 && state.woodlandChosen && state.scenarioOneWoodland && scenarioOneLessonIds().includes(lessonId)) {
    const first = lessonById(scenarioOneLessonIds()[0]);
    const opening = progress.lessons[first.lessonId];
    const snapshot = snapshotOf(state);
    if (opening && !opening.completed && CHECKS.firstThinningDone(snapshot) &&
        CHECKS.woodlandIsStarter(snapshot, { starter: first.starter })) {
      for (const card of first.steps) markStepComplete(progress, first.lessonId, card.id);
      activateStep(first, opening, null, snapshot);
    }
  }
  const entry = lessonEntry(progress, lesson.lessonId);
  const starting = !entry.completed && !currentStep(lesson, entry);
  state.candidateFilter = { crop: false, habitat: false };
  state.tutorialViewReset = lesson.stage === 1 && starting;
  progress.activeLessonId = lesson.lessonId;
  if (starting) {
    activateStep(lesson, entry, firstOpenStep(lesson, entry), state.view ? snapshotOf(state) : null);
  }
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

// F-02: a free-play woodland (a Woodland Builder stand, including the Scenario 1 Replica) replaces a running Scenario 1
// stage. The stage is paused exactly as "Pause lesson" does: its progress stays, the dock closes, and the Starting Menu's
// Scenario 1 button picks it up again from that kept progress (Start or Continue). Other lessons (the controls tour) work on any woodland and are left alone.
function exitScenarioOneStage() {
  const lesson = activeLesson();
  if (!lesson || lesson.scenarioId !== 'scenario-1') return false;
  ui.pendingReplay = null;
  pauseLesson();
  return true;
}

function completeStep(lesson, entry, step, snapshot) {
  if (step.id === 'inspect-gap') ui.firstGapCell = null;
  markStepComplete(progress, lesson.lessonId, step.id);
  const index = lesson.steps.indexOf(step);
  const next = lesson.steps.slice(index + 1).find((candidate) => !entry.completedStepIds.includes(candidate.id)) ||
    firstOpenStep(lesson, entry);
  activateStep(lesson, entry, next, snapshot);
  ui.spotlightHiddenFor = null;
  if (byId('side').getAttribute('data-pane') !== 'learn') ui.news = true;
}

function siteUnavailable() {
  const refusal = state.plantResult?.refused;
  return refusal?.kind === 'Plant' && ['PlantSpacingTooClose', 'PlantTooCloseToAdult'].includes(refusal.code);
}

function readReady(step) {
  if (!step) return false;
  if (step.visit) {
    if (desktopHost() && !hooks.walkUnavailable?.(step?.visit)) return false;
    if (step.walkRack && rackIdsOf(state.view)?.[step.walkRack - 1] !== state.areaId) return false;
    if (step.visit === 'follow-up') {
      const area = state.view.areas.find(area => area.areaId === state.areaId);
      return !area?.cropTreeIds.length || area.cropTreeIds.includes(selectedId());
    }
  }
  if (step.id === 'inspect-gap') return state.overlay === 'light' && state.mapMode === 'cell' &&
    state.cellDetail?.areaId === state.areaId && !state.cellLoading && Boolean(state.cellDetail?.cohorts);
  if (step.id === 'inspect-young-trees') {
    const entry = progress?.lessons['02-bringing-on-next-generation'];
    if (plantingChoice(entry, state.view?.sessionId) === 'revisit') return state.lens === 'regeneration' && Boolean(state.cellDetail?.cohorts);
  }
  if (step.id === 'review') {
    const crops = state.view?.areas.flatMap(area => area.cropTreeIds);
    return !crops?.length || (crops.includes(selectedId()) && ['tree', 'history'].includes(byId('side').dataset.pane) && !state.inspectorCollapsed);
  }
  return true;
}

// The action handlers report successful operations, including the keyboard paths. Only a
// reading card can finish here. Marks, execution, time and walks keep their own checks.
function tutorialControl(control) {
  const lesson = activeLesson();
  if (!lesson || !state.view || state.lock) return;
  const entry = lessonEntry(progress, lesson.lessonId);
  const step = currentStep(lesson, entry);
  if (!step || step.kind !== 'read') return;
  if (lesson.scenarioId === 'scenario-2' && !CHECKS.woodlandIsStarter(snapshotOf(state), { starter: lesson.starter })) return;
  // The first successful read leaves the instructions alongside the reading. Continue
  // is still available if the player cannot find a brighter square.
  if (step.id === 'inspect-gap' && control === 'cell' && readReady(step)) {
    const { areaId, column, row } = state.cellDetail;
    const first = ui.firstGapCell;
    if (!first || first.entry !== entry || first.session !== state.view.sessionId) {
      ui.firstGapCell = { entry, session: state.view.sessionId, areaId, column, row };
      return;
    }
    if (first.areaId !== areaId || first.column !== column || first.row !== row) onContinue(lesson.lessonId, step.id);
    return;
  }
  // An inspection or comparison still needs time to read after its panel opens.
  // Only list controls that complete the task in their own right.
  const target = {
    'lenses-tools': 'lens',
    'look-around': 'overhead',
    'marks-above': 'overhead',
    'rack-overview': 'pane-rack',
    wave2: 'extend-applied',
    'stand-scan': 'pane-plan',
    gap: 'overlays',
    'stand-economics': 'pane-plan',
    's2-hillside-overview': 'pane-rack',
    's2-starting-racks': 'rack-positions',
  };
  if (target[step.id] === control) onContinue(lesson.lessonId, step.id);
}

function onContinue(lessonId, stepId) {
  const lesson = activeLesson();
  if (!lesson || lesson.lessonId !== lessonId || !state.view) return;
  const entry = lessonEntry(progress, lesson.lessonId);
  const step = currentStep(lesson, entry);
  if (!step || step.id !== stepId || step.kind !== 'read' || !readReady(step) || state.busy || state.batch || state.queueRunning) return;
  if (lesson.scenarioId === 'scenario-1' && !CHECKS.woodlandIsStarter(snapshotOf(state), { starter: lesson.starter })) return;
  completeStep(lesson, entry, step, snapshotOf(state));
  ui.renderKey = null;
  persist();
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

// A load renews the command session. Only the exact saved slot and checksum can
// associate the new session with earlier observations. Never re-use a command fence.
function historySession(entry, view) {
  const link = entry?.readingSource;
  return link && link.sessionId === view?.sessionId ? link.origin : view?.sessionId;
}

// Freeze which observations existed at Save. A later choice in the same Year 0
// session must not travel back into an earlier slot.
function readingOrigin(entry, view, areaId, treeId) {
  const link = entry?.readingSource;
  const source = link?.sessionId === view.sessionId && link?.trees?.[JSON.stringify([areaId, treeId])];
  return source || view.sessionId;
}

export function linkSavedReadings(course, view, saved) {
  const first = course.lessons['01-reading-releasing'];
  if (!first || !view?.sessionId || !view.experiment?.manifestContentHash || !saved?.slot || !saved.checksum ||
      saved.ecologicalYear !== view.source.ecologicalYear) return false;
  const origin = historySession(first, view);
  const followUp = course.lessons['s1-02-second-thinning']?.baselines?.['follow-up'];
  const trees = {};
  for (const rack of view.areas) {
    for (const id of rack.cropTreeIds) {
      const source = readingOrigin(first, view, rack.areaId, id);
      if (first.readings?.[JSON.stringify([source, rack.areaId, id])]) trees[JSON.stringify([rack.areaId, id])] = source;
    }
  }
  if (!Object.keys(trees).length && first.thenSnapshot?.identity?.sessionId !== origin &&
      followUp?.sessionId !== view.sessionId) return false;
  first.savedReadings ??= {};
  first.savedReadings[saved.slot] = {
    checksum: saved.checksum, origin, trees, year: saved.ecologicalYear,
    experimentId: view.experiment.experimentId, manifest: view.experiment.manifestContentHash,
    ...(followUp?.sessionId === view.sessionId ? { followUp: structuredClone(followUp) } : {}),
  };
  return true;
}

export function linkLoadedReadings(course, view, slot, restored) {
  const first = course.lessons['01-reading-releasing'];
  const saved = first?.savedReadings?.[slot];
  if (!saved?.origin || !restored?.checksum || saved.checksum !== restored.checksum || !view?.sessionId ||
      saved.year !== view.source.ecologicalYear || !saved.manifest || saved.manifest !== view.experiment?.manifestContentHash ||
      saved.experimentId !== view.experiment.experimentId) return false;
  first.readingSource = { sessionId: view.sessionId, origin: saved.origin, trees: saved.trees };
  const second = course.lessons['s1-02-second-thinning'];
  if (second && Array.isArray(saved.followUp?.cropTreeIds)) {
    second.baselines['follow-up'] = { ...structuredClone(saved.followUp), sessionId: view.sessionId };
  }
  return true;
}

// Store the actual pre-work crown and stem for each retained tree. A new session cannot
// borrow the readings of an unrelated woodland, even when both use the same starter seed.
export function captureReadings(entry, view) {
  if (view.source.ecologicalYear !== 0) return false;
  let changed = false;
  for (const rack of view.areas) {
    for (const tree of rack.trees) {
      if (!rack.cropTreeIds.includes(tree.treeId) || !Number.isFinite(tree.dbhCm) || !Number.isFinite(tree.crownRadiusM)) continue;
      const key = JSON.stringify([readingOrigin(entry, view, rack.areaId, tree.treeId), rack.areaId, tree.treeId]);
      entry.readings ??= {};
      if (!entry.readings[key]) {
        entry.readings[key] = { year: 0, dbhCm: tree.dbhCm, crownRadiusM: tree.crownRadiusM };
        changed = true;
      }
    }
  }
  return changed;
}

export function earlierReading(entry, view, areaId, treeId) {
  const snapshot = entry?.thenSnapshot;
  const origin = historySession(entry, view);
  const legacy = snapshot?.identity?.sessionId === origin && snapshot.areaId === areaId && snapshot.treeId === treeId
    ? { year: snapshot.then?.year, ...snapshot.then?.tree } : null;
  const key = JSON.stringify([readingOrigin(entry, view, areaId, treeId), areaId, treeId]);
  const reading = entry?.readings?.[key] ?? legacy;
  return reading && Number.isInteger(reading.year) && reading.year < view.source.ecologicalYear &&
    Number.isFinite(reading.dbhCm) && Number.isFinite(reading.crownRadiusM) ? reading : null;
}

function captureThenIfNeeded(st, lesson, entry, step, snapshot) {
  if (!step.capturesThen || entry.thenSnapshot) return false;
  if (lesson.starter && !CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter })) return false;
  const baseline = entry.baselines[step.id];
  if (!baseline) return false;
  const rackId = step.captureThenRack ? rackIdsOf(st.view)?.[step.captureThenRack - 1] : null;
  if (step.captureThenRack && !rackId) return false;
  const focal = newlyMarkedCrop(st.view, baseline, rackId);
  if (!focal) return false;
  const then = pictureOf(st, focal.areaId, focal.treeId);
  if (!then.tree || !then.summary) return false;
  // CCF-2D-UI-REDESIGN R12: the committed stand this picture belongs to, and (only when genuinely available for the same
  // tree right now) its current competition reading. Both are optional additions to the existing plain-object snapshot.
  then.stand = standIdentity(st.view);
  const competition = genuineCompetition(st, focal.areaId, focal.treeId);
  if (competition) then.competition = competition;
  entry.thenSnapshot = {
    identity: { experimentId: st.view.experiment.experimentId, manifestContentHash: st.view.experiment.manifestContentHash,
      sessionId: historySession(entry, st.view) },
    areaId: focal.areaId,
    treeId: focal.treeId,
    then,
  };
  return true;
}

function fmt(value, digits, unit) {
  return typeof value === 'number' ? fixed(value, digits) + (unit ? ' ' + unit : '') : '–';
}

// ---- CCF-2D-UI-REDESIGN R11/R12: graphical Then vs. Now ----------------------------------------------------------------
function standIdentity(view) {
  return { sessionId: view.sessionId, ecologicalYear: view.source.ecologicalYear, annualRevision: view.source.annualRevision,
    workRevision: view.source.workRevision };
}
function sameStand(a, b) {
  return Boolean(a && b) && a.sessionId === b.sessionId && a.ecologicalYear === b.ecologicalYear &&
    a.annualRevision === b.annualRevision && a.workRevision === b.workRevision;
}
// The engine's CURRENT competition total for exactly this rack and tree, read for the current fence; never the hypothetical
// "if planned neighbours were felled" total. Null whenever that reading is not on screen for this tree right now.
function genuineCompetition(st, areaId, treeId) {
  const comp = st.competition;
  const report = comp && comp.report;
  if (!report || comp.areaId !== areaId || report.targetTreeId !== treeId || typeof report.currentTotal !== 'number') return null;
  if (!st.view || st.competitionTag !== JSON.stringify([currentFence(), st.competitionTarget])) return null;
  return { currentTotal: report.currentTotal, year: st.view.source.ecologicalYear };
}
// A Then picture taken before the competition reading arrived may take it later only while the committed stand is still
// exactly the one the picture was taken from (same session, year and revisions). Returns true when it recorded one.
function fillThenCompetition(st, entry) {
  const snap = entry ? entry.thenSnapshot : null;
  if (!snap || !snap.then || snap.then.competition || !snap.then.stand || !st.view) return false;
  if (!sameStand(snap.then.stand, standIdentity(st.view))) return false;
  const competition = genuineCompetition(st, snap.areaId, snap.treeId);
  if (!competition) return false;
  snap.then.competition = competition;
  return true;
}

function tnBar(cls, value, max) {
  const node = el('span', { class: 'tn-bar ' + cls });
  node.style.width = (max > 0 && typeof value === 'number' ? Math.round(1000 * value / max) / 10 : 0) + '%';
  return node;
}
function tnCard(key, title, unit, digits, thenValue, nowValue, thenLabel, nowLabel, note) {
  const max = Math.max(typeof thenValue === 'number' ? thenValue : 0, typeof nowValue === 'number' ? nowValue : 0);
  const row = (label, value, cls) => el('div', { class: 'tn-row' },
    el('span', { class: 'tn-label' }, label),
    el('span', { class: 'tn-track' }, typeof value === 'number' ? tnBar(cls, value, max) : null),
    el('span', { class: 'tn-value', 'data-tn-value': cls }, typeof value === 'number' ? fixed(value, digits) + (unit ? ' ' + unit : '') : '–'));
  return el('div', { class: 'tn-card', 'data-tn-metric': key },
    el('p', { class: 'tn-title' }, title),
    row(thenLabel, thenValue, 'tn-then'), row(nowLabel, nowValue, 'tn-now'),
    note ? el('p', { class: 'small-note tn-note' }, note) : null);
}

// S1-50YR: a later stage can show the Then picture an earlier stage took (lesson.thenNowFrom names that lesson). The stored
// entry is read without creating one, so looking never changes tutorial progress.
function thenSnapshotOf(lesson, entry) {
  if (!lesson) return null;
  if (typeof lesson.thenNowFrom === 'string') {
    const source = progress && progress.lessons ? progress.lessons[lesson.thenNowFrom] : null;
    return source && source.thenSnapshot && typeof source.thenSnapshot === 'object' ? source.thenSnapshot : null;
  }
  return entry ? entry.thenSnapshot : null;
}

function showsThenNow(lesson) {
  return Boolean(lesson) && (typeof lesson.thenNowFrom === 'string' || lesson.steps.some((step) => step.capturesThen));
}

// Then vs. Now is drawn in two places: History (the drawer the History button opens, #history-then-now beside the recorded
// years, where Stage 3 points the player) and Results (Growth & Response, #learn-then-now, its
// earlier home). Both copies are built from the same stored picture and the same current readings.
const THEN_NOW_BOX_IDS = Object.freeze(['learn-then-now', 'history-then-now']);

// The Crop Tree the player has selected, when a later stage compares it with its own earlier reading. Null keeps the tree
// the first stage recorded.
function pickedThenNow(lesson) {
  if (typeof lesson?.thenNowFrom !== 'string' || !state.view) return null;
  const areaId = state.areaId;
  const treeId = selectedId();
  if (!treeId || !state.view.areas.find(area => area.areaId === areaId)?.cropTreeIds.includes(treeId)) return null;
  const reading = earlierReading(progress?.lessons[lesson.thenNowFrom], state.view, areaId, treeId);
  return reading || comparingCrops() ? { areaId, treeId, reading } : null;
}

// Stage 2's Then vs. Now card, on its own starter woodland.
function comparingCrops() {
  const lesson = activeLesson();
  return Boolean(lesson?.stage === 2 && lesson.scenarioId === 'scenario-1' && state.view && state.scenarioOneWoodland &&
    currentStep(lesson, lessonEntry(progress, lesson.lessonId))?.id === 'review');
}

// True when picking this tree should change the open comparison instead of opening the Tree tab.
function keepsThenNow(areaId, treeId) {
  return comparingCrops() && !state.inspectorCollapsed && byId('side').dataset.pane === 'history' &&
    Boolean(state.view.areas.find(area => area.areaId === areaId)?.cropTreeIds.includes(treeId));
}

// Draw the comparison for the tree just picked, and bring it into view.
function showThenNow() {
  const lesson = activeLesson();
  if (!lesson) return;
  ui.thenNowPick = thenNowPickKey(lesson);
  renderThenNow(lesson, lessonEntry(progress, lesson.lessonId));
  byId('learn-then-now').scrollIntoView({ block: 'nearest' });
}

function thenNowPickKey(lesson) {
  const picked = pickedThenNow(lesson);
  return picked ? picked.areaId + '|' + picked.treeId : null;
}

function renderThenNow(lesson, entry) {
  for (const id of THEN_NOW_BOX_IDS) {
    const box = document.getElementById(id);
    if (box) renderThenNowInto(box, lesson, entry);
  }
}

function renderThenNowInto(box, lesson, entry) {
  if (!showsThenNow(lesson)) { box.replaceChildren(); box.hidden = true; return; }
  box.hidden = false;
  const heading = el('h3', { class: 'tutorial-subheading' }, CHROME.thenNowHeading);
  const recorded = thenSnapshotOf(lesson, entry);
  const picked = pickedThenNow(lesson);
  const pickedOther = picked && !(recorded?.areaId === picked.areaId && recorded?.treeId === picked.treeId);
  if (pickedOther && !picked.reading) {
    box.replaceChildren(heading, el('p', { class: 'small-note', 'data-then-now': 'none' }, el('strong', null, CHROME.rowTree + ' ' + treeLabel(picked.treeId)),
      ' · No earlier reading for this tree. Select a Crop Tree you marked in Stage 1.'));
    return;
  }
  // Another Crop Tree has its own earlier diameter and crown. The stand's earlier totals belong to the same woodland, so they
  // are shown only when the two were read in the same year.
  const snap = pickedOther && recorded?.then ? { ...recorded, areaId: picked.areaId, treeId: picked.treeId, then: { year: picked.reading.year,
    tree: { status: 'Living', dbhCm: picked.reading.dbhCm, crownRadiusM: picked.reading.crownRadiusM },
    summary: picked.reading.year === recorded.then.year ? recorded.then.summary : null } } : recorded;
  if (!snap) {
    const empty = typeof lesson.thenNowFrom === 'string' ? CHROME.thenNowFromEmpty : CHROME.thenNowEmpty;
    box.replaceChildren(heading, el('p', { class: 'small-note' }, empty));
    return;
  }
  const view = state.view;
  const source = lesson.thenNowFrom ? progress.lessons[lesson.thenNowFrom] : entry;
  const sameWoodland = snap.identity?.sessionId === historySession(source, view) && view?.experiment && typeof snap.identity?.manifestContentHash === 'string' &&
    snap.identity.experimentId === view.experiment.experimentId &&
    snap.identity.manifestContentHash === view.experiment.manifestContentHash && snap.then?.tree && snap.then.summary;
  if (!sameWoodland) { box.replaceChildren(heading, el('p', { class: 'small-note', 'data-then-now': 'other' }, CHROME.thenNowOther)); return; }
  const now = pictureOf(state, snap.areaId, snap.treeId);
  const then = snap.then;
  const statusWord = (picture) => (picture.tree ? CHROME.status[picture.tree.status] || 'Status unavailable' : CHROME.thenNowMissing);
  const rows = [
    [CHROME.rowYear, String(then.year), String(now.year)],
    [CHROME.rowStatus, statusWord(then), statusWord(now)],
    [CHROME.rowDbh, fmt(then.tree && then.tree.dbhCm, 2, 'cm'), fmt(now.tree && now.tree.dbhCm, 2, 'cm')],
    [CHROME.rowHeight, fmt(then.tree && then.tree.heightM, 1, 'm'), fmt(now.tree && now.tree.heightM, 1, 'm')],
    [CHROME.rowCrown, fmt(then.tree && then.tree.crownRadiusM, 3, 'm'), fmt(now.tree && now.tree.crownRadiusM, 3, 'm')],
    [CHROME.rowAvgDbh, fmt(then.summary && then.summary.averageDbhCm, 1, 'cm'), fmt(now.summary && now.summary.averageDbhCm, 1, 'cm')],
    [CHROME.rowBasal, fmt(then.summary && then.summary.basalAreaM2PerHa, 1, 'm²/ha'), fmt(now.summary && now.summary.basalAreaM2PerHa, 1, 'm²/ha')],
    [CHROME.rowLiving, then.summary ? String(then.summary.livingCount) : '–', now.summary ? String(now.summary.livingCount) : '–'],
    [CHROME.rowCrops, then.summary ? String(then.summary.cropTreeCount) : '–', now.summary ? String(now.summary.cropTreeCount) : '–'],
  ];
  const table = el('table', { class: 'tutorial-then-now', 'data-then-now': 'table' },
    el('caption', { class: 'sr-only' }, CHROME.thenNowHeading + ' · ' + CHROME.rowTree + ' ' + treeLabel(snap.treeId)),
    el('thead', null, el('tr', null, el('th', { scope: 'col' }, CHROME.rowTree + ' ' + treeLabel(snap.treeId)),
      el('th', { scope: 'col' }, CHROME.thenCol), el('th', { scope: 'col' }, CHROME.nowCol))),
    el('tbody', null, ...rows.map(([name, a, b]) => el('tr', null, el('th', { scope: 'row' }, name),
      el('td', { 'data-then': name }, a), el('td', { 'data-now': name }, b)))));
  // R11: side-by-side bars first (actual engine values and the actual captured years); every reading stays in the table.
  const thenLabel = CHROME.thenCol + ' · Yr ' + then.year;
  const nowLabel = CHROME.nowCol + ' · Yr ' + now.year;
  const nowCompetition = genuineCompetition(state, snap.areaId, snap.treeId);
  const thenCompetition = then.competition && typeof then.competition.currentTotal === 'number' ? then.competition : null;
  const unavailable = !thenCompetition ? 'Earlier competition not recorded.'
    : now.tree?.status !== 'Living' ? 'No current competition reading for this tree.'
    : 'Select ' + treeLabel(snap.treeId) + ' on the map to read its competition now (earlier: ' + fixed(thenCompetition.currentTotal, 3) + ').';
  const competitionCard = thenCompetition && nowCompetition
    ? tnCard('competition', 'Competition (crowding index)', '', 3, thenCompetition.currentTotal, nowCompetition.currentTotal,
      thenLabel, nowLabel, 'Lower means less crowding by neighbours. Both are current readings taken at the time.')
    : el('div', { class: 'tn-card tn-card-missing', 'data-tn-metric': 'competition' },
      el('p', { class: 'tn-title' }, 'Competition (crowding index)'),
      el('p', { class: 'small-note', 'data-tn-missing': thenCompetition ? 'now' : 'then' }, unavailable));
  const graphs = el('div', { class: 'tn-grid', 'data-then-now': 'graph' },
    el('p', { class: 'tn-head' }, el('strong', null, CHROME.rowTree + ' ' + treeLabel(snap.treeId)),
      ' · ' + statusWord(then) + ' → ' + statusWord(now)),
    tnCard('dbh', CHROME.rowDbh, 'cm', 1, then.tree && then.tree.dbhCm, now.tree && now.tree.dbhCm, thenLabel, nowLabel),
    tnCard('crown', CHROME.rowCrown, 'm', 2, then.tree && then.tree.crownRadiusM, now.tree && now.tree.crownRadiusM, thenLabel, nowLabel),
    competitionCard,
    tnCard('basal', CHROME.rowBasal, 'm²/ha', 1, then.summary && then.summary.basalAreaM2PerHa, now.summary && now.summary.basalAreaM2PerHa,
      thenLabel, nowLabel, 'Two recorded readings, not a trend line.'));
  const details = el('details', { class: 'more tn-details' }, el('summary', null, 'All readings (height, crown, living trees, Crop Trees)'), table);
  box.replaceChildren(heading, graphs, details);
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

// The Rack 1 Habitat Tree the lesson teaches (the habitat step's example label, R1-122), as an engine tree ID, or null.
function habitatExampleId(view) {
  const label = activeLesson()?.steps.find((step) => step.habitatExample)?.habitatExample;
  const rack = view?.areas?.find((area) => area.areaId === rackIdsOf(view)?.[0]);
  return label && rack ? rack.trees?.find((tree) => treeLabel(tree.treeId) === label)?.treeId || null : null;
}

// Return to a tree the player kept, even if the original example has since been felled.
function exampleTreeOf(step, view) {
  const areaId = rackIdsOf(view)?.[step.exampleTree.rack - 1];
  const rack = view?.areas?.find((area) => area.areaId === areaId);
  if (step.exampleTree.label) {
    const tree = rack?.trees?.find(t => t.isLiving && treeLabel(t.treeId) === step.exampleTree.label);
    return tree && !rack.cropTreeIds.includes(tree.treeId) && !rack.habitatTreeIds.includes(tree.treeId) &&
      !view.pending.some(order => order.treeId === tree.treeId) ? { areaId, treeId: tree.treeId } : null;
  }
  const tree = rack?.trees?.find((item) => item.isLiving && rack.habitatTreeIds.includes(item.treeId)) ||
    rack?.trees?.find((item) => item.isLiving);
  return tree ? { areaId, treeId: tree.treeId } : null;
}

// A small button that selects and centres one tree, so a progress line can point at a tree without printing its ID.
function findTreeButton(id, text, areaId, treeId) {
  if (!areaId || !treeId) return null;
  const button = el('button', { type: 'button', class: 'secondary small', id, 'data-focus-key': id }, text);
  button.addEventListener('click', () => {
    if (!state.busy && !state.batch && typeof hooks.focusTutorialExample === 'function') hooks.focusTutorialExample({ areaId, treeId });
  });
  return button;
}

// Find the trees mentioned in this half’s warnings.
function halfFinders(figures, view) {
  const rackId = rackIdsOf(view)?.[0];
  const shown = [
    figures?.habitat === false ? findTreeButton('tutorial-find-habitat', CHROME.halfShowHabitat, rackId, habitatExampleId(view)) : null,
    figures?.noRival.length ? findTreeButton('tutorial-find-rival', CHROME.halfShowNoRival(figures.noRival.length), rackId, figures.noRival[0]) : null,
  ].filter(Boolean);
  return shown.length ? el('p', { class: 'actions' }, ...shown) : null;
}

// Live, non-blocking progress lines inside the step card. Every figure comes from progressFigures() (engine data only).
function renderProgress(step, snapshot, baseline) {
  const figures = progressFigures(step.progress.kind, snapshot, baseline, step.progress.params || null);
  if (!figures) return null;
  const line = (key, text, value, target) => el('li', { 'data-progress-key': key, 'data-value': String(value),
    'data-target': target === undefined ? '' : String(target) }, text);
  let items;
  let note = null;
  if (step.progress.kind === 'rackHalf') {
    const status = [];
    if (figures.noRival.length) status.push(CHROME.halfNoRival(figures.noRival.length));
    if (!figures.habitat) status.push(CHROME.halfHabitatGone);
    if (!status.length) return null;
    return el('p', { role: 'status', 'data-progress-key': 'rack-half' }, status.join(' '));
  } else if (step.progress.kind === 'rackMarks') {
    const target = step.progress.params;
    const text = 'Crop Trees marked: ' + figures.crop + '/' + target.crop + ' · Habitat Trees: ' + figures.habitat +
      '/' + target.habitat + ' · Competitors marked: ' + figures.rivals + '/' + target.rivals;
    return el('p', { role: 'status', 'data-progress-key': 'rack-marks' }, text);
  } else if (step.progress.kind === 'rack1Draft') {
    items = [line('crops-queued', CHROME.rack1CropsQueued(figures.marked, figures.target), figures.marked, figures.target)];
    note = CHROME.rack1DraftNote;
  } else if (step.progress.kind === 'rack1Release') {
    items = [line('crops-with-rivals', CHROME.rack1CropsWithRivals(figures.marked), figures.marked),
      line('crops-released', CHROME.rack1CropsReleased(figures.released, figures.target), figures.released, figures.target)];
    if (figures.actual !== null) {
      items.push(line('reduction', CHROME.reductionSoFar(fixed(figures.actual, 1) + '%'), figures.actual));
    }
  } else if (step.progress.kind === 'cropRelease') {
    items = [line('crops', CHROME.progressCrops(figures.crops, figures.cropTarget), figures.crops, figures.cropTarget),
      line('fells', CHROME.progressFells(figures.fells, figures.fellTarget), figures.fells, figures.fellTarget)];
    note = CHROME.progressReleaseNote;
  } else if (step.progress.kind === 'plantExecution') {
    items = [line('waiting', CHROME.progressPlantWaiting(figures.waiting), figures.waiting),
      line('executed', CHROME.progressExecuted(figures.executed), figures.executed ? 1 : 0)];
  } else {
    items = [line('waiting', CHROME.progressWaiting(figures.waiting), figures.waiting),
      line('executed', CHROME.progressExecuted(figures.executed), figures.executed ? 1 : 0)];
    // Engine basal-area figures at one decimal. There is no target: the only reference is the upper guardrail, if any.
    const { actual, planned, total, guardrail } = figures;
    const target = guardrail === null ? undefined : guardrail;
    const percent = (value) => {
      if (value === 0) return CHROME.reductionNone;
      if (value < 0) return CHROME.reductionIncrease(fixed(-value, 1));
      return fixed(value, 1) + '%';
    };
    if (actual !== null) items.push(line('reduction', CHROME.reductionSoFar(percent(actual)), actual, target));
    if (planned !== null) items.push(line('planned-reduction', CHROME.reductionPlanned(percent(planned)), planned, target));
    if (total !== null) items.push(line('total-reduction', CHROME.reductionTotal(percent(total)), total, target));
    if (guardrail !== null) note = CHROME.guardrailNote;
  }
  return el('div', { class: 'small-note', 'data-tutorial-progress': step.progress.kind, 'aria-live': 'polite' },
    el('ul', null, ...items), note ? el('p', { class: 'small-note' }, note) : null);
}

// S1-50YR: the wind-stability caution beside a thinning step. It appears only when the draft or approved plan (or what has
// already come down since the step began) would take MORE than the step's guardrail (about 20 % of basal area). Nothing is
// ever asked for below it: there is no minimum thinning. It is guidance only — it never blocks Approve or Execute and never
// changes what the step's check accepts. The figure is the engine's basal-area reduction (checks.js) rounded to one decimal,
// so "20.0%" here means exactly what the Work Plan shows, and 20.0 or less shows no caution.
function renderGuardrailCaution(step, snapshot, baseline) {
  if (!step.progress || step.progress.kind !== 'planExecution') return null;
  const guardrail = step.progress.params && typeof step.progress.params.guardrail === 'number' ? step.progress.params.guardrail : null;
  const view = snapshot && snapshot.view;
  if (guardrail === null || !view) return null;
  const percent = reductionPercent(thinningTotalReduction(snapshot, baseline));
  if (percent === null || percent <= guardrail) return null;
  const approved = view.approved && Array.isArray(view.approved.orders) ? view.approved.orders.length : 0;
  const waiting = (Array.isArray(view.pending) ? view.pending.length : 0) + approved;
  const figure = fixed(percent, 1) + '%';
  const planned = waiting > 0;
  const text = planned ? CHROME.guardrailOverPlan(figure) : CHROME.guardrailOverExecuted(figure);
  return el('p', { class: 'small-note', role: 'status', 'data-tutorial-guardrail': planned ? 'plan' : 'executed',
    'data-tutorial-guardrail-percent': fixed(percent, 1), 'data-tutorial-guardrail-limit': String(guardrail) },
    el('strong', null, CHROME.guardrailLabel), text);
}

function starterButton(lesson) {
  const label = lesson && lesson.scenarioId === 'scenario-2' ? CHROME.openScenarioTwoStarter : CHROME.createStarter;
  const create = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-create-starter',
    'data-focus-key': 'tutorial-create-starter' }, label);
  create.addEventListener('click', () => createStarterQuietly(lesson.starter));
  return create;
}

// The class is 'small-note' inside a step card, or 'tutorial-step-prompt' as the headline of the dock's waiting card (main.js
// shows that headline in the dock bar when the player has minimised the dock).
function starterLoadingNote(className = 'small-note') {
  return el('p', { class: className, role: 'status', 'data-tutorial-starter-loading': '' }, CHROME.starterLoading);
}

function starterWaitNote(className = 'small-note') {
  return el('p', { class: className, role: 'alert', 'data-tutorial-starter-error': 'wait' }, CHROME.starterWaitExpired);
}

// Lesson text may hold several paragraphs, separated by a blank line ("\n\n" in the lesson data). Each one becomes its own
// <p>, built with DOM calls (no HTML strings, no inline styles), so a long note reads as short blocks.
export function paragraphsOf(text) {
  return String(text || '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
}
function paragraphs(text, attrs) {
  return paragraphsOf(text).map((part) => el('p', attrs ? { ...attrs } : null, part));
}

// Use the very same field-tag classifications and rank order as the map and Tree tab.
// Never recommend a shielded or suppressed rival. The starter can have no coarse rival at all.
export function releaseExample(area, reports, pending) {
  const queued = new Set(pending.filter(o => o.areaId === area.areaId).map(o => o.treeId));
  const options = [];
  for (const { targetTreeId, topFive, neighbours } of reports) {
    const tree = area.trees.find(t => t.treeId === targetTreeId);
    if (!tree?.isLiving || queued.has(targetTreeId) || area.habitatTreeIds.includes(targetTreeId) ||
        !(tree.isCropCandidate || area.cropTreeIds.includes(targetTreeId))) continue;
    // Gameplay calibration for the first demonstration: at least 5% thicker than every
    // living stem in the competition report (8 m), including rivals outside the top five.
    if (!neighbours?.length || !neighbours.every(n => tree.dbhCm >= 1.05 * n.dbhCm)) continue;
    for (const [index, rival] of topFive.entries()) {
      const other = area.trees.find(t => t.treeId === rival.treeId);
      if (queued.has(rival.treeId) || !other?.isLiving || other.crownVigor === 'Suppressed') continue;
      const tag = competitorTag(area, targetTreeId, rival.treeId, index + 1);
      if (tag.shields.length || !tag.crown) continue;
      if (tag.crown === 'below' && !['Dominant', 'CoDominant'].includes(other.crownVigor)) continue;
      options.push({ areaId: area.areaId, treeId: targetTreeId, ...tag });
    }
  }
  const order = ['coarse', 'forked', 'defect', 'cavity', 'sweep', 'straight', 'unrecorded'];
  options.sort((a, b) => order.indexOf(a.stem) - order.indexOf(b.stem) ||
    a.rank - b.rank || a.treeId.localeCompare(b.treeId));
  return options[0] || null;
}

// A bounded, read-only search on the two-rack starter. Keep it separate from the player's
// selection and discard results on any change of woodland, plan or tutorial step group.
function updateReleaseExample(step, snapshot) {
  if (!step?.releaseExample || !CHECKS.woodlandIsStarter(snapshot, { starter: activeLesson().starter })) {
    ui.exampleRead = null;
    return;
  }
  const key = rootKey();
  if (ui.exampleRead?.key === key || state.busy || state.batch) return;
  const area = snapshot.view.areas.find(a => a.areaId === rackIdsOf(snapshot.view)?.[0]);
  if (!area) return;
  // A Crop designation changes the command fence but does not change who crowds
  // whom. Reuse those ranks until a new year or execution, rechecking live shields.
  const source = JSON.stringify([snapshot.view.sessionId, snapshot.view.source]);
  const reports = ui.exampleRead?.source === source ? ui.exampleRead.reports : new Map();
  const read = { key, source, reports, example: null };
  ui.exampleRead = read;
  const fence = currentFence();
  const candidates = area.trees.filter(t => t.isLiving && (t.isCropCandidate || area.cropTreeIds.includes(t.treeId)));
  async function search() {
    for (const tree of candidates) {
      if (ui.exampleRead !== read || rootKey() !== key) return;
      if (reports.has(tree.treeId)) continue;
      const result = await readOnlyPost('api/multi/competition', { fence, areaId: area.areaId, treeId: tree.treeId, replyMode: 'delta' });
      if (result.kind !== 'ok' || !Array.isArray(result.payload.competition?.topFive)) break;
      reports.set(tree.treeId, result.payload.competition);
    }
    if (ui.exampleRead !== read || rootKey() !== key) return;
    read.example = releaseExample(area, reports.values(), snapshot.view.pending);
    if (read.example) queueRender();
  }
  void search();
}

function exampleGuide(example, showRival) {
  // Track B 20261223: the example is the highlighted tree, so the button names no tree label. The rival line below keeps its
  // label because the player matches it against the same label in the Competitors list.
  const focus = el('button', { type: 'button', class: 'link-button', id: 'tutorial-example' }, 'Show the good first example');
  focus.addEventListener('click', () => {
    if (ui.exampleRead?.key === rootKey() && !state.busy && !state.batch) hooks.focusTutorialExample(example);
  });
  if (!showRival) return el('div', { class: 'tutorial-example' }, focus);
  const rival = ui.exampleRead.reports.get(example.treeId).topFive[example.rank - 1];
  const stem = { coarse: 'coarse branching', forked: 'forked stem', sweep: 'minor sweep', straight: 'straight stem',
    defect: 'stem defect', cavity: 'trunk cavity', unrecorded: 'form unknown' }[example.stem];
  return el('div', { class: 'tutorial-example' }, focus,
    el('p', null, treeLabel(rival.treeId) + ' · #' + example.rank + ' · ' + stem + (example.crown === 'below' ? ' ▼ below' : example.crown === 'upper' ? ' ▲ above' : ' ● level')));
}

// Wave 4 (owner-approved Option 1, numbered action rows): the fast marking rhythm, drawn from lesson data by this one
// template. Each row: a number, the plain-English action on the left and its key badges grouped on the right (the same
// cut-corner renderer as every other dock icon). All styling is in multi.css; the block carries no inline styles.
// data-no-controls keeps decorateControls from turning "Shift+Tab" in the hint into a second Tab badge.
export function renderFastRhythm(rhythm) {
  const keys = (names) => el('span', { class: 'tutorial-rhythm-keys' }, ...names.map((name) =>
    (name === 'or' ? el('span', { class: 'tutorial-rhythm-or' }, 'or') : controlIcon(name))));
  return el('section', { class: 'tutorial-rhythm', 'data-tutorial-rhythm': '', 'data-no-controls': '', 'aria-label': 'Fast marking rhythm' },
    el('p', { class: 'tutorial-rhythm-hint' }, el('strong', null, rhythm.title),
      el('span', { class: 'tutorial-rhythm-back' }, rhythm.back.text + ' ', el('b', null, rhythm.back.keys))),
    el('ol', { class: 'tutorial-rhythm-steps' }, ...rhythm.rows.map((row, index) => el('li', { class: 'tutorial-rhythm-step',
      'data-rhythm-step': String(index + 1) },
      el('span', { class: 'tutorial-rhythm-num', 'aria-hidden': 'true' }, String(index + 1)),
      el('span', { class: 'tutorial-rhythm-action' }, row.action), keys(row.keys)))));
}

// Explain only the icons on the selected stem and the visible rows at this step.
export function lessonIcons(kind, area, selected, report) {
  const tree = area?.trees.find(t => t.treeId === selected);
  if (!tree?.isLiving) return [];
  const tag = fieldTagData(null, tree, null, area.cropTreeIds.includes(selected), area.habitatTreeIds.includes(selected));
  if (kind === 'habitat') return tag.shields.some(role => role.startsWith('Habitat')) ? [tag.stem, 'Habitat'] : [];
  const keys = new Set([tag.stem]);
  if (report?.targetTreeId === selected) {
    for (const [i, rival] of report.topFive.entries()) {
      const row = competitorTag(area, selected, rival.treeId, i + 1);
      keys.add(row.stem);
      if (row.crown) keys.add(row.crown);
    }
  }
  return [...keys];
}

function appendIconKey(card, step, snapshot) {
  const area = snapshot.view.areas.find(a => a.areaId === state.areaId);
  const keys = lessonIcons(step.iconKey, area, selectedId(), snapshot.competition?.report);
  if (keys.length) card.append(el('div', { class: 'tutorial-tag-key', 'data-no-controls': '' },
    ...keys.map(key => el('div', { 'data-tag-item': key }, fieldIcon(key), iconDescription(key)))));
  if (step.iconKey === 'habitat') card.append(el('button', { type: 'button', class: 'link-button',
    'data-encyclopedia-topic': 'stem-form-icons', 'aria-controls': 'encyclopedia' }, topicById('stem-form-icons').title));
}

// The short callout that introduces the stem icons (the same drawings as the Tree tab and the competitor rows).
function renderStemIcons({ title, text, icons, more }) {
  return el('section', { class: 'tutorial-stem-icons', 'data-tutorial-stem-icons': '', 'data-no-controls': '', 'aria-label': title },
    el('p', null, el('strong', null, title + '. '), text),
    el('ul', { class: 'tutorial-stem-icon-list' }, ...icons.map(({ key, text: name }) => el('li', { 'data-tag-item': key }, fieldIcon(key), el('span', null, name)))),
    el('button', { type: 'button', class: 'link-button small-link', 'data-encyclopedia-topic': more, 'aria-controls': 'encyclopedia',
      'data-focus-key': 'tutorial-stem-icons-more' }, CHROME.encyclopediaLink(topicById(more).title)));
}

function renderRingLegend() {
  return el('ul', { class: 'tutorial-ring-legend', 'aria-label': CHROME.standRingKey },
    ...STAND_INSPECTION_RING_LEGEND.map(({ key, label, colour, dashed }) => {
      const swatch = el('span', { class: 'tutorial-ring-swatch', 'aria-hidden': 'true' });
      swatch.style.setProperty('--tutorial-ring-colour', colour);
      if (dashed) swatch.setAttribute('data-dashed', '');
      return el('li', { 'data-tutorial-ring': key }, swatch, label);
    }));
}

function hasDraftWork(view) {
  return Boolean(view.pending?.length || pendingPrunes()?.length || pendingClears().length ||
    pendingPlantings().length || pendingSalvage().length);
}

function renderStepCard(lesson, entry, step, snapshot) {
  const box = byId('learn-step');
  const historyTip = byId('history-tutorial-tip');
  if (historyTip) {
    historyTip.hidden = !step?.historyTip;
    historyTip.textContent = step?.historyTip || '';
  }
  if (!lesson) {
    box.replaceChildren(el('p', { class: 'small-note', 'data-tutorial-state': 'idle' }, CHROME.noLesson));
    return;
  }
  // Slice 2: the card's bar shows "<chapter> · Step n of N" and a progress strip; main.js reads both from these attributes.
  const parts = [el('p', { class: 'eyebrow tutorial-lesson-name', 'data-chapter-label': lesson.chapterLabel || '' }, lesson.title)];
  if (lesson.intro) {
    parts.push(el('details', { class: 'tutorial-intro' }, el('summary', null, CHROME.aboutLesson), ...paragraphs(lesson.intro)));
  }
  const completion = !step ? lesson.completion : null;
  if (completion) {
    // The last stage of a scenario has no next lesson: its card offers only the "keep managing" button.
    const nextLesson = typeof completion.nextLessonId === 'string' ? lessonById(completion.nextLessonId) : null;
    const actions = [];
    if (isStartable(nextLesson)) {
      const next = el('button', { type: 'button', class: 'primary small' }, completion.nextLabel);
      const wait = stageFourWait(nextLesson);
      if (wait) { next.disabled = true; next.textContent = wait; }
      next.addEventListener('click', () => startLesson(nextLesson.lessonId));
      actions.push(next, ' ');
    }
    const explore = el('button', { type: 'button', class: 'secondary small' }, completion.pauseLabel);
    explore.addEventListener('click', pauseLesson);
    actions.push(explore);
    box.replaceChildren(...parts, el('section', { class: 'tutorial-step', 'data-tutorial-state': 'complete',
      'data-tutorial-extend': lesson.scenarioId === 'scenario-1' || lesson.extendTreatment ? 'true' : null },
      el('h3', { class: 'tutorial-step-prompt tutorial-complete' }, completion.title),
      ...paragraphs(completion.note, { class: 'tutorial-step-note' }),
      el('p', { class: 'actions' }, ...actions)));
    return;
  }
  if (!step) {
    parts.push(el('p', { class: 'tutorial-complete', 'data-tutorial-state': 'complete' }, CHROME.lessonComplete));
  } else {
    const index = lesson.steps.indexOf(step);
    step = stepCard(entry, step, snapshot.view);
    parts.push(el('p', { class: 'small-note tutorial-progress', 'data-step-index': String(index + 1),
      'data-step-total': String(lesson.steps.length) }, CHROME.stepOf(index + 1, lesson.steps.length)));
    // cropRackOnly: the page (main.js tutorialCropRackOnly) refuses a new Crop Tree outside that rack while this step shows.
    // extendTreatment: this step lets the Extend tab open while the lesson keeps running (panels/work-plan.js reads the flag).
    // main.js maps the presentation id to its own gold cue. Use an unmapped id when this runner supplies a
    // different cue, so there is only one outline. Progress, discovery and data-tutorial-step-id keep the real id.
    const pruningHidden = step.spotlight === 'prune' && ui.spotlightHiddenFor === stepKey(lesson, step);
    const presentation = !pruningHidden && PAGE_CUE_OVERRIDES.includes(step.spotlight) ? 'guided-' + step.id : step.id;
    const card = el('section', { class: 'tutorial-step', 'data-tutorial-step': presentation,
      'data-tutorial-extend': lesson.extendTreatment || step.extendTreatment ? 'true' : null,
      'data-tutorial-stage': lesson.scenarioId === 'scenario-1' && lesson.stage ? String(lesson.stage) : null,
      'data-tutorial-step-id': step.id, 'data-tutorial-kind': step.kind,
      'data-habitat-example': step.habitatExample || null,
      'data-tutorial-crop-rack': Number.isInteger(step.cropRackOnly) ? step.cropRackOnly : null,
      'aria-labelledby': 'tutorial-step-prompt' },
      el('h3', { id: 'tutorial-step-prompt', class: 'tutorial-step-prompt' }, stepHeadline(step)),
      ...paragraphs(step.note, { class: 'tutorial-step-note' }));
    if (step.visit === 'pocket' && step.prompt === step.overhead.prompt) rememberMapGreeting(snapshot.view.sessionId);
    if (step.time && (snapshot.view.approved || hasDraftWork(snapshot.view))) {
      const approved = Boolean(snapshot.view.approved);
      card.append(el('p', { class: approved ? 'tutorial-approved-warning' : 'tutorial-draft-warning', role: 'alert' },
        approved ? approvedAdvice : draftAdvice));
    }
    if (step.firstHalfRecap && !rack1SecondHalfOpen(entry, step, snapshot.view)) {
      const recap = firstHalfRecap(snapshot.view);
      if (recap) card.append(el('p', { class: 'tutorial-rank-key', 'data-tutorial-recap': 'first-half' }, CHROME.firstHalfRecap(recap)));
    }
    // The half the player is marking now: its warnings here, its finish button last on the card (below). The walk step shows
    // neither until its half is open.
    const marking = step.confirmWhenReady && stepStatus(lesson, step, snapshot) === 'waiting' &&
      (!step.secondHalfAfterWalk || rack1SecondHalfOpen(entry, step, snapshot.view));
    let figures = null;
    if (marking) {
      const base = checkBaselineOf(entry, step, snapshot.view.sessionId);
      const warning = renderProgress(step, snapshot, base);
      if (warning) card.append(warning);
      figures = progressFigures(step.progress.kind, snapshot, base, step.progress.params);
      const finders = halfFinders(figures, snapshot.view);
      if (finders) card.append(finders);
    }
    if (step.exampleTree) {
      const example = exampleTreeOf(step, snapshot.view);
      const show = example && findTreeButton('tutorial-find-example', step.exampleTree.button, example.areaId, example.treeId);
      if (show) card.append(el('p', { class: 'actions' }, show));
    }
    if (step.fastRhythm) card.append(renderFastRhythm(step.fastRhythm));
    if (step.releaseExample && ui.exampleRead?.key === rootKey() && ui.exampleRead?.example) card.append(exampleGuide(ui.exampleRead.example, step.id === 'mark'));
    if (step.stemIcons) card.append(renderStemIcons(step.stemIcons));
    if (step.iconKey) appendIconKey(card, step, snapshot);
    if (step.ringLegend) {
      card.append(el('p', { class: 'tutorial-rank-key' }, 'Rivals · Red → Orange → Yellow · strongest to weakest'), renderRingLegend());
    }
    if (step.holdInspection && ui.inspectionVisit === snapshot.view.sessionId) {
      const next = el('button', { type: 'button', id: 'tutorial-next', class: 'primary small' }, 'Next');
      next.addEventListener('click', () => byId('crop-inspect-close').click());
      card.append(el('p', { class: 'actions' }, next));
    }
    const howParts = paragraphs(step.how);
    const how = el('div', { id: 'tutorial-how', class: 'tutorial-how' }, ...howParts);
    // The full reading key stays the same even with no tree or competition report selected.
    if (step.iconRows) how.prepend(el('ul', { class: 'tutorial-tag-key competitor-key', 'data-no-controls': '' },
      ...step.iconRows.map(({ keys, text }) => el('li', null,
        el('span', null, ...keys.map(key => el('span', { 'data-tag-item': key }, fieldIcon(key)))),
        el('span', null, text)))));
    card.append(how);
    const howTopic = step.howTopic ? topicById(step.howTopic) : null;
    if (howTopic) {
      (howParts[howParts.length - 1] || how).append(' ', el('button', { type: 'button', class: 'link-button small-link tutorial-how-ency-link',
        'data-encyclopedia-topic': howTopic.id, 'data-encyclopedia-step': lesson.lessonId + '/' + step.id,
        'aria-controls': 'encyclopedia', 'data-focus-key': 'tutorial-how-ency-link' }, CHROME.encyclopediaLink(howTopic.title)));
    }
    if (step.why) {
      const why = el('details', { class: 'tutorial-why', 'data-focus-key': 'tutorial-why' }, el('summary', null, CHROME.whyMatters),
        ...paragraphs(step.why));
      if (step.explainId && EXPLANATIONS[step.explainId]) why.append(el('p', null, explainTrigger(step.explainId, CHROME.explainMore)));
      // UI Redesign Slice 4: a deep link to the step's encyclopedia page; main.js opens it with this step's reason quoted on top.
      const topicId = topicForTutorialStep(lesson.lessonId, step.id) || step.whyTopic;
      const topic = topicId ? topicById(topicId) : null;
      if (topic) {
        why.append(el('p', { class: 'tutorial-why-more' }, el('button', { type: 'button', class: 'link-button small-link tutorial-ency-link',
          'data-encyclopedia-topic': topic.id, 'data-encyclopedia-step': lesson.lessonId + '/' + step.id, 'aria-controls': 'encyclopedia',
          'data-focus-key': 'tutorial-ency-link' }, CHROME.encyclopediaLink(topic.title))));
      }
      card.append(why);
    }
    // TUTORIAL-POLISH-20261202 (Repair 1): the starter woodland is now created quietly as Step 1 (a read step) opens, so a
    // failed create must leave a retry right here; read steps used to offer only Continue.
    const needsStarter = Boolean(lesson.starter) && !ui.starterLoading && !CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter });
    // Placed just above the retry button, so it is in view when the dock scrolls to that button.
    // INTRO-LAUNCH-FIX-20261204: a starter create that gave up waiting for the start-up read says so here too.
    let transportNote = !needsStarter ? null
      : ui.starterTransportLost ? el('p', { class: 'small-note', role: 'alert', 'data-tutorial-starter-error': 'transport' }, CHROME.starterTransport)
        : ui.starterWaitExpired ? starterWaitNote() : null;
    if (step.kind === 'read') {
      const label = step.visit ? 'I’ve reviewed this on the Stand Map' : step.continueLabel || CHROME.continue;
      const cont = el('button', { type: 'button', class: 'primary small', id: 'tutorial-continue', 'data-focus-key': 'tutorial-continue' }, label);
      cont.disabled = !readReady(step);
      cont.hidden = step.visit && desktopHost() && !hooks.walkUnavailable?.(step?.visit);
      cont.addEventListener('click', () => onContinue(lesson.lessonId, step.id));
      const starterText = lesson.scenarioId === 'scenario-2' ? CHROME.scenarioTwoStarterNeeded : CHROME.starterNeeded;
      if (needsStarter) {
        card.append(el('p', { class: 'small-note tutorial-check-status', 'data-tutorial-check': 'starter', role: 'status' }, starterText));
        if (transportNote) card.append(transportNote);
        transportNote = null;
        card.append(el('p', { class: 'actions' }, starterButton(lesson), ' ', cont));
      } else {
        card.append(el('p', { class: 'actions' }, cont));
      }
    } else {
      const status = stepStatus(lesson, step, snapshot);
      const starterText = lesson.scenarioId === 'scenario-2' ? CHROME.scenarioTwoStarterNeeded : CHROME.starterNeeded;
      const text = status === 'starter' ? starterText : status === 'uncheckable' ? CHROME.cannotCheck : CHROME.waiting;
      // Nothing is being waited for while the player marks a half: the finish button below ends it.
      if (!marking && (!step.holdInspection || !ui.inspectionVisit)) card.append(el('p', { class: 'small-note tutorial-check-status', 'data-tutorial-check': status, role: 'status' }, text));
      if (step.secondHalfAfterWalk && hooks.walkUnavailable?.(step?.visit) && status === 'waiting' && !rack1SecondHalfOpen(entry, step, snapshot.view)) {
        const instead = el('button', { type: 'button', class: 'link-button small-link', id: 'tutorial-map-instead',
          'data-focus-key': 'tutorial-map-instead' }, step.mapInsteadLabel);
        instead.addEventListener('click', () => openRack1SecondHalf(lesson.lessonId, step.id));
        card.append(el('p', { class: 'tutorial-map-instead-row' }, instead));
      }
      if (status === 'waiting' && step.id === 'choose-planting' && siteUnavailable() && workPlanEmpty(snapshot)) {
        const fence = JSON.stringify(currentFence());
        const later = el('button', { type: 'button', class: 'secondary small', id: 'tutorial-revisit' }, 'Revisit this patch at the next review');
        later.addEventListener('click', () => {
          if (state.busy || state.lock || state.batch || state.queueRunning || activeLesson() !== lesson ||
              entry.activeStepId !== step.id || fence !== JSON.stringify(currentFence()) ||
              !siteUnavailable() || !workPlanEmpty(snapshotOf(state))) return;
          entry.baselines[step.id].revisit = true;
          for (const id of ['pin-beech', 'plant-beech', 'review-plant-plan']) markStepComplete(progress, lesson.lessonId, id);
          completeStep(lesson, entry, lesson.steps[index], snapshotOf(state));
          persist();
          queueRender();
        });
        card.append(el('p', { class: 'actions' }, later));
      }
      if (status === 'waiting' && step.decision && workPlanEmpty(snapshot)) {
        const fence = JSON.stringify(currentFence());
        const none = el('button', { id: 'tutorial-no-work', class: 'primary small', type: 'button' }, 'No work needed this time');
        none.addEventListener('click', () => {
          if (state.busy || state.lock || state.batch || state.queueRunning || activeLesson() !== lesson ||
              entry.activeStepId !== step.id || fence !== JSON.stringify(currentFence()) || !workPlanEmpty(snapshotOf(state))) return;
          entry.baselines[step.id].noWork = { sessionId: state.view.sessionId, year: state.view.source.ecologicalYear,
            revision: state.view.planStateRevision };
          completeStep(lesson, entry, lesson.steps[index], snapshotOf(state));
          persist();
          queueRender();
        });
        card.append(el('p', { class: 'actions' }, none));
      }
      if (status === 'waiting' && step.progress && step.progress.kind !== 'rackHalf') {
        const progressBox = renderProgress(step, snapshot, checkBaselineOf(entry, step, snapshot.view.sessionId));
        if (progressBox) card.append(progressBox);
        const caution = renderGuardrailCaution(step, snapshot, checkBaselineOf(entry, step, snapshot.view.sessionId));
        if (caution) card.append(caution);
      }
      if (status === 'starter' && needsStarter) {
        if (transportNote) card.append(transportNote);
        transportNote = null;
        card.append(el('p', { class: 'actions' }, starterButton(lesson)));
      }
    }
    if (transportNote) card.append(transportNote);
    if (ui.starterLoading) card.append(starterLoadingNote());
    // Last on the card, under the shortcuts and hints; multi.css keeps it in view while a long card scrolls behind it.
    if (marking) card.append(confirmRow(lesson, step, figures));
    parts.push(card);
  }
  if (limitsControls(lesson, entry)) {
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

function desktopHost() {
  return typeof globalThis.window?.chrome?.webview?.postMessage === 'function';
}

function renderMenu() {
  const lesson = activeLesson();
  const entry = lesson ? lessonEntry(progress, lesson.lessonId) : null;
  // Slice 2: the lessons list also carries Pause this lesson and Show all controls (or Simplify again) for the running lesson,
  // and for a completed chapter that is still active, because its lens limit stays in force until the player leaves it.
  const running = lesson && entry && (!entry.completed || Array.isArray(lesson.lenses)) ? {
    canSimplify: limitsControls(lesson, entry),
    simplifyOverride: Boolean(progress.simplifyOverride),
  } : null;
  renderCurriculumMenu(byId('learn-menu'), progress, ui.resetAsked, {
    running,
    onPause: pauseLesson,
    onShowAll: () => onSimplifyOverride(true),
    onSimplifyAgain: () => onSimplifyOverride(false),
    onStart: startLesson,
    waitReason: stageFourWait,
    onOpenIntro: openOpening,
    onAskReset: () => { ui.resetAsked = true; ui.renderKey = null; queueRender(); },
    onCancelReset: () => { ui.resetAsked = false; ui.renderKey = null; queueRender(); },
    onConfirmReset: () => {
      progress = reset();
      ui.resetAsked = false;
      ui.spotlightHiddenFor = null;
      ui.news = false;
      ui.renderKey = null;
      queueRender();
    },
  });
  byId('learn-storage-note').hidden = isStorageAvailable();
}

// The finish button for a half of Rack 1 (confirmWhenReady). It is always enabled: how many Crop Trees to keep is the player's
// decision, so nothing here counts towards it. With none marked, the note says plainly what finishing now means.
function confirmRow(lesson, step, figures) {
  const none = figures?.crops === 0;
  const done = el('button', { type: 'button', class: 'primary small', id: 'tutorial-half-done', 'data-focus-key': 'tutorial-half-done' }, step.confirmLabel);
  done.addEventListener('click', () => onConfirmStep(lesson.lessonId, step.id));
  return el('div', { class: 'tutorial-half-finish' },
    el('p', { class: 'small-note', 'data-tutorial-confirm': none ? 'none' : 'ready' }, none ? step.confirmNoneNote : step.confirmReadyNote),
    el('p', { class: 'actions' }, done));
}

function onConfirmStep(lessonId, stepId) {
  const lesson = activeLesson();
  if (!lesson || lesson.lessonId !== lessonId || !state.view) return;
  const entry = lessonEntry(progress, lesson.lessonId);
  const step = currentStep(lesson, entry);
  if (!step || step.id !== stepId || !step.confirmWhenReady) return;
  if (step.secondHalfAfterWalk && !rack1SecondHalfOpen(entry, step, state.view)) return;
  const snapshot = snapshotOf(state);
  // The starter woodland only: another woodland opened since the last render keeps the step.
  if (!evaluateCheck(bindCheck(step.check, lesson), snapshot, checkInputOf(entry, step, state.view.sessionId))) return;
  if (step.id === 'walk-mark') hooks.mapReceipt?.(newRackMarks(state.view, entry.baselines[step.id], 1));
  completeStep(lesson, entry, step, snapshot);
  ui.renderKey = null;
  persist();
  queueRender();
}

// The walk step (secondHalfAfterWalk) keeps guided cycling closed until the player has come back from a 3D
// walk of Rack 1 (afterRackWalk below). Nobody is held there: the browser-only card (no desktop app) opens the half at once, and
// the card offers "Mark it on the Woodland Map instead", also after a walk that was cancelled or never opened. The opened state is one flag on the step's own stored baseline,
// for this woodland session only, so a reload keeps it and a new woodland or a Load starts closed again.
function rack1SecondHalfOpen(entry, step, view) {
  if (!step?.secondHalfAfterWalk || !view) return false;
  if (typeof globalThis.window?.chrome?.webview?.postMessage !== 'function') return true;
  const own = entry?.baselines?.[step.id];
  return Boolean(own && own.sessionId === view.sessionId && own.secondHalfOpen === true);
}

function openRack1SecondHalf(lessonId, stepId) {
  const lesson = activeLesson();
  if (!lesson || (lessonId && lesson.lessonId !== lessonId) || !state.view) return;
  const entry = lessonEntry(progress, lesson.lessonId);
  const step = currentStep(lesson, entry);
  if (!step?.secondHalfAfterWalk || (stepId && step.id !== stepId)) return;
  const own = entry.baselines[step.id];
  if (!own || own.sessionId !== state.view.sessionId || own.secondHalfOpen === true) return;
  own.secondHalfOpen = true;
  ui.renderKey = null;
  persist();
  queueRender();
}

// A cancelled or unavailable walk shows the greeting on look-around without completing that step.
// Remember that presentation across a reload of this tab. Restart creates a new woodland session.
const MAP_GREETING_KEY = 'ccf.multi.stand-map-greeting.v1';
function rememberMapGreeting(sessionId) {
  if (ui.mapWelcomeSession === sessionId) return;
  ui.mapWelcomeSession = sessionId;
  try { window.sessionStorage.setItem(MAP_GREETING_KEY, sessionId); } catch { /* Keep it in memory. */ }
}

function greetedOnMap(sessionId) {
  if (ui.mapWelcomeSession === sessionId) return true;
  try { return window.sessionStorage.getItem(MAP_GREETING_KEY) === sessionId; } catch { return false; }
}

// The visit is already complete and saved. Show the greeting only on this return, never when restoring progress.
function welcomeToStandMap(heading) {
  const next = el('button', { type: 'button', class: 'primary', autofocus: true }, CHROME.continue);
  const dialog = el('dialog', { id: 'tutorial-map-welcome', class: 'shortcuts-dialog',
    'aria-labelledby': 'map-welcome-title', 'aria-describedby': 'map-welcome-text' },
    el('h2', { id: 'map-welcome-title' }, heading),
    el('p', { id: 'map-welcome-text' }, 'Here you can get an overview of the whole property as well as manage the individual racks.'),
    el('div', { class: 'actions' }, next));
  if (!dialog.showModal) return;
  const dock = byId('tutorial-dock');
  // Keep focus here until release so auto-repeat cannot activate a control on the next card.
  const activation = event => event.key === 'Enter' || event.key === ' ';
  next.addEventListener('keydown', event => {
    if (activation(event)) event.preventDefault();
  });
  next.addEventListener('keyup', event => {
    if (!activation(event)) return;
    event.preventDefault();
    next.click();
  });
  next.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    dock.hidden = false;
    // Returned marks can advance several cards on successive frames. The lesson header survives those changes.
    const find = dock.querySelector('[data-tutorial-step-id="crop"] #tutorial-find-example');
    (dock.dataset.collapsed === 'true' ? byId('tutorial-dock-toggle') : find || byId('tutorial-dock-lessons')).focus();
  });
  function show() {
    dock.hidden = true;
    document.body.append(dialog);
    dialog.showModal();
  }
  // The loading screen still covers the stand and keeps its controls inert until the map is ready.
  const veil = byId('opening-veil');
  if (veil.hidden) show();
  else {
    const ready = new MutationObserver(() => {
      if (!veil.hidden) return;
      ready.disconnect();
      show();
    });
    ready.observe(veil, { attributeFilter: ['hidden'] });
  }
  return dialog;
}

// walk.js has checked the original registration, including the walk ID, mode, session and year.
function afterRackWalk(result, stage, automatic) {
  const lesson = activeLesson();
  if (lesson?.scenarioId !== 'scenario-1' || !state.view || result?.state !== 'returned') return;
  // A planting return can already have moved the card on during the woodland refresh.
  if (!automatic && !progress.walkCueUsed) {
    progress.walkCueUsed = true;
    persist();
  }
  if (stage === 'plant-beech' || scenarioWalkStage(result.rackIndex) !== stage) return;
  const entry = lessonEntry(progress, lesson.lessonId);
  const step = currentStep(lesson, entry);
  if (!step?.visit || step.visit !== stage) return;
  if (step.secondHalfAfterWalk) { openRack1SecondHalf(lesson.lessonId, step.id); return; }
  completeStep(lesson, entry, step, snapshotOf(state));
  ui.renderKey = null;
  persist();
  queueRender();
  if (stage === 'pocket' && !greetedOnMap(state.view.sessionId)) return welcomeToStandMap(step.overhead.prompt);
}

// Which half of Rack 1 the guided candidate rings, the Tab cycle and the tint follow right now (main.js): 'first' on Step 5,
// 'second' on the walk step once that half is open, 'none' while it is still closed, and null (no restriction) everywhere
// else: other steps, other lessons, a paused lesson, free play and any woodland other than Scenario 1's starter.
export function tutorialRack1Half() {
  if (!state.scenarioOneWoodland || !state.view) return null;
  const lesson = activeLesson();
  const entry = lesson?.tracksRackReleases ? lessonEntry(progress, lesson.lessonId) : null;
  const step = currentStep(lesson, entry);
  if (!step) return null;
  if (step.secondHalfAfterWalk) return rack1SecondHalfOpen(entry, step, state.view) ? 'second' : 'none';
  if (step.confirmWhenReady && step.progress?.kind === 'rackHalf') return 'first';
  return null;
}

// The card actually shown for a step: walkCard's browser-only variant first; otherwise, on the walk step once the second
// half of Rack 1 is open (after a 3D walk or "Mark it on the Woodland Map instead"), its `afterWalk` copy. Before that the
// walk step shows its short wrap-up of the first half, so no 3D-only instructions appear before the walk starts.
// Some steps also have a card for a woodland their usual text does not fit: the Extend step while Extend cannot help, the Work
// Plan step when Rack 2 has nothing left to fell, and Stage 2's first cards while there is no Crop Tree at all.
function stepCard(entry, step, view) {
  if (!step) return step;
  if (step.exampleTree && !exampleTreeOf(step, view)) return { ...step, prompt: 'The example tree is unavailable.',
    how: step.id === 'crop' ? 'Choose another promising tree in Rack 1 and press C.' : 'Protect another suitable tree in Rack 1 with H.' };
  if (step.id === 'thinning-execute') {
    const prune = state.batchPruneQuote;
    const available = prune?.key === rootKey() && prune.quote?.eligibleCount > 0 && !prune.quote.blockedCode && !view.approved;
    const missing = [2, 1].find(rack => !rackThinningUnderWay(view, rack, entry.baselines.crop) && !wasThinned(view, rack));
    if (missing) return { ...step,
      how: 'Rack ' + missing + ' has no removals. ' + (view.approved ? 'Choose Edit plan in Work Plan. ' : '') +
        'Check the crowns there and choose a rival by hand before your first thinning.' };
    if (available) return { ...step, spotlight: 'prune', note: 'Pruning removes the lower branches of a growing tree. The trunk can then grow clear wood with fewer knots, which can increase its timber value. Choose Prune All Eligible Crop Trees to add optional orders for review.' };
    if (view.approved) return { ...step, how: 'Choose Execute to carry out the approved plan or Edit plan to change it.' };
  }
  if (step.id === 'review' && !view.areas.some(area => area.cropTreeIds.length)) return { ...step,
    how: 'There are no marked Crop Trees. Read a living tree in the Tree panel and compare the crowns you can see.' };
  if (step.id === 'independent') {
    const { planted, ready } = oakProgress(state);
    if (planted >= 2) return { ...step, prompt: 'You’ve planted the oak.',
      how: 'Finish or clear the remaining work in Work Plan before advancing time.' };
    if (ready) return { ...step, prompt: 'Check the Sessile oak in Work Plan.',
      how: view.approved ? 'Choose Execute to plant the oak.' : 'Choose Approve, then Execute. Earlier plantings count too.' };
    if (view.approved) return { ...step, how: 'Open Work Plan and choose Edit plan to add more oak, or Execute to carry out the approved work first.' };
    if (planted === 1) return { ...step, prompt: 'One Sessile oak planted. Find a second spot.' };
  }
  if (step.id === 'inspect-gap') {
    if (state.overlay === 'light') return { ...step,
      prompt: 'Look for dappled shade in Low or Moderate light.',
      how: (state.mapMode === 'cell' ? '' : 'Choose Inspect Cell. ') +
        'Click a square and read the light level first. Check for seedlings, bramble and bracken. Compare another square or choose Continue.' };
    if (!byId('overlays-panel').hidden) return { ...step, how: 'Choose Light Guide. Look for Low or Moderate light.' };
  }
  if (step.id === 'pin-beech' && state.groundPin && !CHECKS.beechSpotReady(state)) return { ...step,
    how: 'That square already has a tree planned or planted. Pick a second, empty square in dappled shade. ' +
      (view.approved ? 'Open Work Plan and choose Edit plan before planting.' : 'Use Inspect Cell to move the pin.') };
  if (['choose-planting', 'pin-beech', 'plant-beech'].includes(step.id) && view.approved) return { ...step,
    how: 'Your Work Plan is approved. Open Work Plan and choose Edit plan before planting.' };
  if (step.id === 'choose-planting' && siteUnavailable()) return { ...step,
    how: 'There’s no room in that square. Try another patch or come back after a growing period.\n\n' + PLANTING_LIGHT_GUIDE };
  if (step.id === 'pin-beech' || step.id === 'plant-beech') {
    if (!desktopHost() || hooks.walkUnavailable?.('plant-beech')) {
      const retry = desktopHost() && step.id === 'plant-beech';
      return { ...step, spotlight: retry ? 'walk' : null,
        prompt: 'If 3D is unavailable, use the Stand Map.',
        how: (retry ? 'Try Walk This Rack in 3D again, or plant on the Stand Map. ' : '') +
          'In Regeneration, choose Plant and European beech. Click a second square in dappled shade and choose Queue to Work Plan.' };
    }
    if (step.id === 'plant-beech' && hooks.plantingWalkEnded?.()) return { ...step, spotlight: 'walk',
      how: 'You still need a second European beech. Move the pin if needed. Press Walk This Rack in 3D to try again. If it won’t open, plant on the Stand Map.' };
    if (step.id === 'plant-beech') return { ...step, spotlight: 'walk' };
  }
  if (step.id === 'inspect-young-trees' && plantingChoice(entry, view.sessionId) === 'revisit') return { ...step,
    prompt: 'Has the patch changed?', how: 'Return to Regeneration. Use Inspect Cell to check light and young growth again.' };
  if (step.id === 'inspect-young-trees' && state.mapMode !== 'tree') return { ...step,
    spotlight: 'return-to-trees' };
  if (step.visit && hooks.walkUnavailable?.(step?.visit) && desktopHost() && !step.secondHalfAfterWalk)
    return { ...step, ...step.overhead, spotlight: step.visit === 'pocket' ? null : 'walk',
      note: 'Try the walk again, or use the Stand Map.' };
  if (step.id === 'wave2' && state.extendTreatment?.open && state.extendTreatment.key === rootKey()) {
    const hint = hooks.followUpExtensionHint?.(state.extendTreatment.preview);
    if (hint) return { ...step, how: hint };
  }
  if (step.whenExtend && view.approved) return { ...step,
    how: 'The plan is approved. Choose Edit plan in Work Plan before changing or extending the draft.' };
  if (step?.whenNoSample && !rackHasFellingThisYear(view, 1)) return { ...step, ...step.whenNoSample };
  const offer = step?.whenExtend ? extendOffer(view) : null;
  if (offer && step.whenExtend[offer]) return { ...step, ...step.whenExtend[offer] };
  const card = walkCard(step);
  if (card === step && step?.afterWalk && rack1SecondHalfOpen(entry, step, view)) return { ...step, ...step.afterWalk };
  return card;
}

// Why Apply in the Extend panel cannot finish the Rack 2 step, as a whenExtend key, or null when it can or is not known yet. It
// only reads what the panel already shows (state.extendTreatment, panels/work-plan.js). The panel forgets its proposal when it
// closes, so "nothing to offer" is remembered here until the marks it came from change or Extend is read again.
function extendOffer(view) {
  const et = state.extendTreatment;
  const [rack1, rack2] = rackIdsOf(view) || [];
  if (et?.open && et.sourceRackId !== rack1) return 'otherSource';
  if (et?.open && et.key === rootKey() && !et.pending && (et.catalogue || et.refusal)) {
    const inRack2 = (proposal) => proposal?.targets.find((target) => target.rackId === rack2);
    const eligible = !et.refusal && inRack2(et.catalogue) && inRack2(et.catalogue).projectedBasalAreaRemovalPercent != null;
    if (eligible && !et.ids.includes(rack2)) return 'rack2Left';
    const offer = eligible ? inRack2(et.preview) : null;
    ui.extendNothing = offer?.removals.length ? null : extendBasis(view);
  }
  return ui.extendNothing && sameExtendBasis(ui.extendNothing, extendBasis(view)) ? 'nothing' : null;
}

// Desktop launch failures keep the walk available for retry.
export function walkCard(step) {
  if (step?.overhead && !desktopHost()) return { ...step, ...step.overhead };
  return step;
}

// Playtest polish 20261207: a step may carry an optional `title`, shown as the Learn-card headline; the floating top-bar
// prompt (renderPrompt) always shows `step.prompt`. Steps without a title render exactly as before.
export function stepHeadline(step) {
  return typeof step.title === 'string' && step.title !== '' ? step.title : step.prompt;
}

// CCF-2D-FULLSCREEN: the prompt now floats over the map and wraps in full, so it needs no native tooltip.
function renderPrompt(step) {
  const prompt = byId('tutorial-prompt');
  const text = step ? step.prompt : '';
  if (ui.promptKey !== text) {
    ui.promptKey = text;
    prompt.textContent = text;
  }
  prompt.hidden = !step;
}

function renderLearnTab() {
  const tab = document.querySelector('[data-pane-button="learn"]');
  if (!tab) return;
  if (byId('side').getAttribute('data-pane') === 'learn') ui.news = false;
  setFlagAttribute(tab, 'data-news', ui.news);
  tab.setAttribute('aria-label', ui.news ? CHROME.learnTabNews : CHROME.learnTab);
  // Slice 2: Learn is opened from the top bar, so its button carries the same "new step" marker.
  const top = document.getElementById('learn-open');
  if (top) setFlagAttribute(top, 'data-news', ui.news);
}

function clearSpotlights() {
  for (const node of document.querySelectorAll('.tutorial-spotlight')) {
    node.classList.remove('tutorial-spotlight');
    if (!node.hasAttribute('data-next-action')) describeCue(node, false);
    if (node.id === 'walk-rack') node.classList.remove('first-walk');
  }
}

// Keep the page's screen-reader cue and any existing description (such as the Execute note).
function describeCue(node, show) {
  const ids = new Set((node.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
  if (show) ids.add('next-action-cue');
  else if (!ids.delete('next-action-cue')) return;
  if (ids.size) node.setAttribute('aria-describedby', [...ids].join(' '));
  else node.removeAttribute('aria-describedby');
}

function visible(node) {
  return node && !node.hidden && !node.closest('[hidden]') && (!node.checkVisibility || node.checkVisibility());
}

// The optional pruning offer takes precedence over the page's usual Approve cue.
const PAGE_CUE_OVERRIDES = ['prune', 'overlays', 'advance-more', 'release', 'follow-up', 'history', 'by-hand', 'edit-plan'];
const OWN_CUES = ['return-to-trees', 'overhead', 'walk'];
function hasGuidedControl(step) {
  return Boolean(step?.guide && !step.spotlight) || PAGE_CUE_OVERRIDES.includes(step?.spotlight) || OWN_CUES.includes(step?.spotlight);
}

function guidedControl(step) {
  const spot = step.spotlight;
  // Point to the next control without switching the player's lens or panel.
  if (!spot && step.guide) {
    const { lens, pane, focusId } = step.guide;
    if (lens && lens !== state.lens) return document.querySelector('[data-lens-btn="' + lens + '"]');
    if (pane && state.inspectorCollapsed) return byId('inspector-toggle');
    if (pane && (byId('side').dataset.pane !== pane || !focusId)) return document.querySelector('[data-pane-button="' + pane + '"]');
    return focusId ? byId(focusId) : null;
  }
  if (spot === 'advance-more') return byId(spot);
  if (spot === 'return-to-trees') {
    const toggle = state.mapMode === 'tree' ? null : byId('mode-' + state.mapMode);
    return visible(toggle) ? toggle : null;
  }
  if (spot === 'history') return byId(byId('history-drawer').hidden ? 'history-open' : 'history-then-now');
  if (spot === 'overhead') {
    const overhead = byId('view25d-overhead');
    return visible(overhead) && overhead.getAttribute('aria-pressed') !== 'true' ? overhead : byId('tutorial-continue');
  }
  if (spot === 'walk') {
    if (step.visit !== 'follow-up' && step.walkRack && state.areaId !== rackIdsOf(state.view)?.[step.walkRack - 1])
      return byId('woodland-minimap');
    return byId('walk-dialog').open ? null : byId('walk-rack');
  }
  const rack2Habitat = step.id === 'rack2-habitat';
  if (rack2Habitat && state.areaId !== rackIdsOf(state.view)?.[1]) return byId('woodland-minimap');
  const filter = rack2Habitat ? 'habitat' : step.id;
  if (step.habitatExample && selectedId() && treeLabel(selectedId()) === step.habitatExample) return byId('habitat-button');
  if (spot === 'overlays' && !state.candidateFilter?.[filter]) {
    return byId(byId('overlays-panel').hidden ? 'overlays-toggle' : 'cand-' + filter + '-toggle');
  }
  if (state.inspectorCollapsed) return byId('inspector-toggle');
  const pane = byId('side').getAttribute('data-pane');
  const tab = (name) => document.querySelector('[data-pane-button="' + name + '"]');
  if (spot === 'edit-plan') return pane === 'plan' ? byId('edit-approved') : tab('plan');
  if (spot === 'prune') {
    if (pane !== 'plan') return tab('plan');
    const prune = byId('batch-prune-queue');
    if (prune.disabled) return null;
    const details = byId('batch-prune').querySelector('details');
    return details.open ? prune : details.querySelector('summary');
  }

  // Even after the minimum release count, a tick in the Tree tab still needs adding before opening the plan.
  const list = byId('competition-content');
  const ticked = list.querySelector('input[data-draft]:checked');
  if (spot === 'follow-up' && !ticked) {
    if (pane === 'plan') return byId(state.view.approved ? 'execute' : 'approve');
    const link = byId('add-foot-view-plan');
    return visible(link) ? link : tab('plan');
  }
  if (pane !== 'tree') return tab('tree');
  const id = selectedId();
  if (!id) return byId('inspector-empty');
  const item = itemOf(state.areaId, id);
  // By hand in Rack 2: with a tree in Rack 1, a Habitat Tree or a dead tree selected, the next thing is another tree on the map,
  // which is never highlighted.
  if (spot === 'by-hand' && (state.areaId !== rackIdsOf(state.view)?.[1] || item?.status !== 'Living' || isHabitatTree(state.areaId, id))) return null;
  if (spot === 'overlays') {
    // Don't direct a player to replace their first Crop Tree with a Habitat Tree while the first pick is loading.
    if (!item || item.isCrop || item.status !== 'Living' || isHabitatTree(state.areaId, id) ||
      (filter === 'habitat' && pruneStatusOf(state.areaId, id)?.planState) ||
      (step.id === 'crop' && state.areaId !== rackIdsOf(state.view)?.[0])) return tab('tree');
    return byId(filter + '-button');
  }
  if (!item?.isCrop) return byId('crop-button');
  if (ticked) return byId('add-button');
  return list;
}

// Pane changes, dismissing an Add result, and opening or closing a popup need not run renderAll. Watch only
// those state attributes, never our own classes. This callback changes no lesson state and requests no renders.
function refreshGuidedControl() {
  if (!state.view) return;
  const lesson = activeLesson();
  const entry = lesson && progress.lessons[lesson.lessonId];
  const step = stepCard(entry, currentStep(lesson, entry), state.view);
  if (hasGuidedControl(step) && ui.spotlightHiddenFor !== stepKey(lesson, step)) paintGuidedControl(step);
}

function paintGuidedControl(step) {
  const target = guidedControl(step);
  if (target && target.classList.contains('tutorial-spotlight') && visible(target)) return;
  clearSpotlights();
  if (!visible(target)) return;
  target.classList.add('tutorial-spotlight');
  describeCue(target, true);
  if (target.id === 'walk-rack' && !progress.walkCueUsed) target.classList.add('first-walk');
  if (target.closest('#side') || target.id === 'tutorial-continue') target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// Preview and pruning results can arrive after the card was rendered.
function refreshExtendCard() {
  const lesson = activeLesson();
  const entry = lesson && progress.lessons[lesson.lessonId];
  const step = currentStep(lesson, entry);
  if (!state.view || !(step?.whenExtend || step?.id === 'thinning-execute')) return;
  const card = stepCard(entry, step, state.view);
  if (ui.shownHow !== card.how || ui.shownNote !== card.note) queueRender();
}

function watchGuidedControls() {
  if (typeof MutationObserver !== 'function') return;
  new MutationObserver(refreshExtendCard).observe(byId('extend-accept'), { attributeFilter: ['disabled'] });
  new MutationObserver(refreshExtendCard).observe(byId('batch-prune-queue'), { attributeFilter: ['disabled'] });
  const observer = new MutationObserver(refreshGuidedControl);
  for (const id of ['side', 'workspace', 'overlays-panel', 'batch-result', 'batch-prune-queue', 'history-drawer']) {
    observer.observe(byId(id), { attributeFilter: ['data-pane', 'data-inspector', 'hidden', 'disabled'] });
  }
  observer.observe(byId('walk-dialog'), { attributeFilter: ['open'] });
  observer.observe(byId('batch-prune').querySelector('details'), { attributeFilter: ['open'] });
  observer.observe(byId('view25d-overhead'), { attributeFilter: ['aria-pressed'] });
}

function applySpotlight(lesson, entry, step) {
  let halo = null;
  const key = stepKey(lesson, step);
  const show = (step?.spotlight || step?.guide) && ui.spotlightHiddenFor !== key;
  if (show && hasGuidedControl(step)) paintGuidedControl(step);
  else clearSpotlights();
  if (show && !hasGuidedControl(step)) {
    const spot = step.spotlight;
    if (spot.startsWith('lens:')) {
      const btn = document.querySelector('[data-lens-btn="' + CSS.escape(spot.slice(5)) + '"]');
      if (btn) btn.classList.add('tutorial-spotlight');
    } else if (spot === 'walk-rack') {
      byId(spot).classList.add('tutorial-spotlight');
    } else if (spot === 'workplan') {
      for (const node of document.querySelectorAll('[data-pane-button="plan"], #view-plan, #workplan-open')) node.classList.add('tutorial-spotlight');
    } else if (spot === 'tree-tab') {
      // Unified Woodland View: the Stage 1 "inspect a tree" step points at the Tree tab, where a clicked tree's details appear.
      for (const node of document.querySelectorAll('[data-pane-button="tree"]')) node.classList.add('tutorial-spotlight');
    }
  }
  if (step?.releaseExample && ui.spotlightHiddenFor !== key && ui.exampleRead?.key === rootKey()) halo = ui.exampleRead.example;
  return halo;
}

function sameHalo(a, b) {
  return (a === null && b === null) || (a !== null && b !== null && a.areaId === b.areaId && a.treeId === b.treeId);
}

// ---- the lesson's starter woodland, without the New Woodland dialog ------------------------------------------------------
// TUTORIAL-POLISH-20261202: dialogs/woodland.js createStarterWoodland() opens the visible New Woodland dialog, fills in the
// recipe, waits for the options and preview round trips and only then submits, so the Woodland Builder flashed on screen
// after "Start Guided Tutorial". This posts the very same api/multi/woodland/new body that submitNewWoodland() builds for a
// starter recipe (choice 'custom', the lesson's recipe, the command fence, Money and the natural-process switches) and mirrors
// its success branch, without showing the dialog. The recipe values are lesson constants; Core validates them (D-020) and
// this function does no forestry arithmetic. Unsaved progress still goes through the dialog, because only the dialog has the
// explicit discard confirmation. Every other failure keeps the current woodland and leaves "Create the starter woodland" in
// the step card (on read steps too, so Step 1 offers it straight away): a Core or page-server refusal or a payload-budget
// error is shown in the page's usual alert; an answer that never arrived is reported in the step card and is NOT retried
// automatically. If that lost request did reach Core, a retry carries the old command fence, Core refuses it as stale and
// the refusal re-reads the current woodland, so a retry can never create the woodland twice.
//
// INTRO-LAUNCH-FIX-20261204: "Start Guided Tutorial" can be chosen while the page is still busy with its own start-up read
// (the painted introduction and the Learn dialog both open before that read has answered). The create used to be dropped
// silently then: the dialog closed, nothing was sent and the map stayed blank. It now waits, for at most STARTER_WAIT_MS,
// until the page has a woodland read and no other command is running; only then does it post.
// Review repair: the normal step card cannot be drawn until that read has arrived (main.js renderAll and tutorialAfterRender
// both need state.view), so while there is no read yet renderStarterWait() draws a small card of its own into the tutorial
// dock: "Setting up the tutorial woodland…" while waiting, or, if the wait runs out, an honest "the page was still loading"
// note with the "Create the starter woodland" button. That button simply starts this same wait again, so it posts exactly
// once, as soon as the page is idle. Once the read has arrived the normal step card shows the same notes and button.
// A read that arrives after the wait gave up does NOT create the woodland by itself: the player is told and chooses.
const STARTER_WAIT_MS = 30000;

function pageIsIdle() {
  return Boolean(state.view) && !state.busy && !state.batch && !state.queueRunning;
}

// Resolves true as soon as the page is idle, or false after STARTER_WAIT_MS (the step card then offers the retry button).
async function waitForIdlePage() {
  const deadline = Date.now() + STARTER_WAIT_MS;
  while (!pageIsIdle()) {
    if (Date.now() > deadline) return false;
    await new Promise((resolve) => window.setTimeout(resolve, 100));
  }
  return true;
}

// The tutorial dock's content while the page has no woodland read yet (the normal step card needs one). Drawn straight
// into #learn-step; main.js syncTutorialDock then shows the dock over the blank canvas. Does nothing once a read exists.
function renderStarterWait() {
  if (state.view) return;
  const lesson = activeLesson();
  if (!lesson || !lesson.starter || (!ui.starterLoading && !ui.starterWaitExpired)) return;
  const card = el('section', { class: 'tutorial-step', 'data-tutorial-starter-wait': ui.starterLoading ? 'pending' : 'expired' });
  if (ui.starterLoading) {
    card.append(starterLoadingNote('tutorial-step-prompt'));
  } else {
    card.append(starterWaitNote('tutorial-step-prompt'), el('p', { class: 'actions' }, starterButton(lesson)));
  }
  byId('learn-step').replaceChildren(el('p', { class: 'eyebrow tutorial-lesson-name' }, lesson.title), card);
  if (hooks.syncTutorialDock) hooks.syncTutorialDock();
}

// Shows the waiting state at once: the normal render path when a read exists, the dock card above when it does not.
function showStarterState() {
  ui.renderKey = null;
  renderStarterWait();
  queueRender();
}

// starter.freshReplay (Replay only): always build a new starter, even when the open woodland already has the starter's recipe
// at a later year. starter.discardConfirmed (Restart Scenario 1 only): the player has just agreed, in the Starting Menu's own
// question, to lose the open woodland's unsaved work, so the create is sent with that consent instead of asking again in the
// New Woodland dialog. Only the listed recipe fields are ever sent, so neither flag reaches the server as a recipe field.
// Repair round (B-1): whatever way a create ends without a new woodland on screen (refused, server error, view too large, lost
// connection, an expired wait, or handed to the New Woodland question, which covers the card by itself while open), a pending
// Replay or Restart is kept as before, so a later new session can still complete it.
async function createStarterQuietly(starter) {
  if (!starter || ui.starterLoading) return;
  const fromSessionId = state.view ? state.view.sessionId : null;
  try {
    await sendStarterCreate(starter);
  } finally {
    if (ui.pendingReplay && (state.view ? state.view.sessionId : null) === fromSessionId) {
      queueRender();
    }
  }
}

async function sendStarterCreate(starter) {
  ui.starterWaitExpired = false;
  if (!pageIsIdle()) {
    ui.starterLoading = true;
    ui.starterTransportLost = false;
    showStarterState();
    let ready = false;
    try {
      ready = await waitForIdlePage();
    } finally {
      ui.starterLoading = false;
      ui.starterWaitExpired = !ready;
      showStarterState();
    }
    if (!ready) return;
  }
  // The start-up read may have brought back this lesson's starter woodland already (a page reload): keep it.
  if (!starter.freshReplay && CHECKS.woodlandIsStarter(snapshotOf(state), { starter })) return;
  if (state.hasUnsavedProgress === true && !starter.discardConfirmed) {
    await createStarterWoodland(starter);
    return;
  }
  const body = starter.choice === 'scenario-2' && typeof starter.presetId === 'string'
    ? {
      fence: currentFence(),
      choice: 'scenario-2',
      presetId: starter.presetId,
      economyEnabled: false,
      confirmDiscardUnsaved: starter.discardConfirmed === true,
    }
    : {
      fence: currentFence(),
      choice: 'custom',
      presetId: null,
      recipe: {
        widthM: starter.widthM, lengthM: starter.lengthM, laneCount: starter.laneCount, startAgeYears: starter.startAgeYears,
        stemsPerHa: starter.stemsPerHa, seed: starter.seed, speciesMix: starter.speciesMix,
        oakPercent: starter.oakPercent, beechPercent: starter.beechPercent,
      },
      builder: null,
      economyEnabled: Boolean(starter.economyEnabled),
      confirmDiscardUnsaved: starter.discardConfirmed === true,
      jayAcornDispersal: Boolean(starter.jayAcornDispersal),
      nearbyOakWoodland: false,
      stormModel: starter.stormModel === 1 ? 1 : 0,
      standingDeadwood: Boolean(starter.standingDeadwood),
    };
  if (starter.choice !== 'scenario-2' && starter.siteMoisture) body.siteMoisture = starter.siteMoisture;

  ui.starterLoading = true;
  ui.starterTransportLost = false;
  ui.renderKey = null;
  state.busy = true;
  document.documentElement.classList.add('busy');
  queueRender();
  const outcome = await jsonCall('api/multi/woodland/new', 'POST', body);
  state.busy = false;
  document.documentElement.classList.remove('busy');
  ui.starterLoading = false;
  ui.renderKey = null;

  if (outcome.kind === 'ok' && outcome.payload && outcome.payload.view) {
    const useLaneReads = outcome.payload.view.areas && outcome.payload.view.areas.length >= 3;
    resetSessionUiState();
    clearAlert();
    if (useLaneReads) {
      const frame = await refreshMultiStandFrame(null, false, 'New woodland');
      if (frame.kind !== 'ok') { queueRender(); return; }
    } else {
      applyPayload(outcome.payload, false);
    }
    announce('Started new woodland: ' + (hooks.experimentBadgeText() || state.view.experiment.experimentId) + '.');
    hooks.refreshReviewPreview();
    if (state.historyOpen) hooks.loadHistoryIndex(null, false);
    if (byId('side').getAttribute('data-pane') === 'details') hooks.refreshStructure();
    return;
  }
  if (outcome.kind === 'budget') {
    showBudgetExceeded('New woodland', outcome.budget);
    queueRender();
    return;
  }
  if (outcome.kind === 'transport') {
    ui.starterTransportLost = true;
    queueRender();
    return;
  }
  const notice = noticeOf(outcome);
  if (notice.code === 'WoodlandUnsavedProgress') {
    await createStarterWoodland(starter);
    queueRender();
    return;
  }
  if (outcome.kind === 'refused' && outcome.payload && outcome.payload.view) {
    if (isMultiLaneStand()) await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'New woodland');
    else applyPayload(outcome.payload, false);
    showRefusal(CHROME.starterWhat, notice);
  } else {
    showGuardRefusal(CHROME.starterWhat, outcome.status, notice);
  }
  queueRender();
}

// ---- public entry points (main.js) ------------------------------------------------------------------------------------

// Keep completed ids and the Then picture. Inserted optional reads must not reopen finished stages or send someone
// back to an earlier card at the end of a stage. Required actions still resume at the earliest unfinished one.
export function migrateLessonEntry(lesson, entry) {
  let changed = false;
  // Stage 2 used to count releases from compare1, including any orders placed before review began. Move that
  // baseline once, before the runner can capture a later one. Stage 3 has its own independent compare1 entry.
  if (lesson.lessonId === 's1-02-second-thinning') {
    if (entry.baselines?.compare1) {
      const { compare1, review } = entry.baselines;
      if (!review || review.sessionId === compare1.sessionId) entry.baselines.review = compare1;
      delete entry.baselines.compare1;
      changed = true;
    }
    if (entry.activeStepId === 'compare1') {
      entry.activeStepId = 'review';
      changed = true;
    }
    // The walk used to come before Then vs. Now. A save still waiting for that walk compares first. A save already past
    // Then vs. Now or the Rack 1 check is never sent back to them.
    const done = entry.completedStepIds;
    if (entry.activeStepId === 'follow-up' && !done.includes('review')) {
      entry.activeStepId = 'review';
      changed = true;
    }
    const past = id => entry.activeStepId === id || done.includes(id);
    if ((entry.completed || ['wave2', 'stand-scan', 'execute', 'advance2'].some(past)) && entry.course === 4) {
      for (const id of ['review', 'follow-up', 'rack1-check']) {
        if (done.includes(id)) continue;
        done.push(id);
        changed = true;
      }
    }
  }
  if (lesson.scenarioId === 'scenario-1') {
    // The retired observation followed execution. Keep its saved history and resume at the year choice.
    if (lesson.stage === 1 && entry.activeStepId === 'rack2-walk') {
      entry.activeStepId = entry.completed ? null : 'advance1';
      changed = true;
    }
    // Keep an old growing period or later review intact, including a deferred patch.
    // Earlier planting steps are checked against the loaded plan on render.
    if (lesson.stage === 3 && lesson.steps.some(step => step.id === 'pin-beech') &&
        (entry.completed || ['review-plant-plan', 'advance-regen', 'inspect-young-trees'].includes(entry.activeStepId))) {
      // A previous migration may already have filled in the two new IDs.
      // Only a player who actually played those cards has their baselines.
      const advance = entry.baselines['advance-regen'];
      if (advance && entry.completedStepIds.includes('review-plant-plan') &&
          (!entry.completedStepIds.includes('pin-beech') || entry.baselines['review-plant-plan']) &&
          !entry.baselines['pin-beech'] && !entry.baselines['plant-beech'] &&
          !entry.baselines['choose-planting']?.revisit && advance.legacyPlanting === undefined) {
        advance.legacyPlanting = true;
        changed = true;
      }
      for (const id of ['pin-beech', 'plant-beech']) {
        if (entry.completedStepIds.includes(id)) continue;
        entry.completedStepIds.push(id);
        changed = true;
      }
    }
    if (entry.course === 4) {
      // Optional reads added to this course must not pull a saved lesson back after its last step.
      if (lesson.stage === 1) {
        for (const id of ['competitor-icons', 'rack-overview']) {
          if (entry.completedStepIds.includes(id)) continue;
          const later = lesson.steps.slice(lesson.steps.findIndex(step => step.id === id) + 1);
          if (entry.completed || later.some(step => step.id === entry.activeStepId || entry.completedStepIds.includes(step.id))) {
            entry.completedStepIds.push(id);
            changed = true;
          }
        }
      }
      return changed;
    }
    entry.course = 4;
    // Keep completed journeys intact. Old Stage 4 alone ended before the closing review.
    if (entry.completed && lesson.stage !== 4) return true;
    const old = entry.activeStepId;
    const destinations = {
      1: { 'stand-metrics': 'look-around', 'overhead-view': 'crop', 'check-marks': 'crop',
        competitors: 'mark', prune: 'thinning-execute', execute1: 'thinning-execute',
        'overhead-scan': 'walk-mark', 'draft-review': 'walk-mark', historyOpen: null, growthResponse: null },
      2: { competitors: 'review', wave2: 'wave2', execute: 'execute' },
      3: { compare1: 'gap', 'regen-lens': 'inspect-gap', 'chapter2-complete': 'inspect-young-trees' },
      4: { wave3: 'cycle-rhythm', 'plant-oak': 'cycle-rhythm', 'execute-oak': 'cycle-rhythm',
        advance1: 'cycle-rhythm', advance2: 'final-history', 'quiet-review': 'final-history', finalReview: 'final-history' },
    }[lesson.stage];
    if (lesson.stage === 1 && old === 'stand-metrics' && entry.baselines[old]) entry.baselines['look-around'] ??= entry.baselines[old];
    const afterCut = lesson.stage === 1 && ['execute1', 'advance1', 'historyOpen', 'growthResponse'].some(id => entry.completedStepIds.includes(id));
    const target = afterCut ? 'advance1' : entry.completed ? 'final-history' : Object.hasOwn(destinations, old) ? destinations[old] : old;
    const index = target === null && (old === 'growthResponse' || old === 'historyOpen') ? lesson.steps.length : lesson.steps.findIndex(step => step.id === target);
    if (index >= 0) {
      for (const step of lesson.steps.slice(0, index)) {
        if (!entry.completedStepIds.includes(step.id)) entry.completedStepIds.push(step.id);
      }
    }
    const open = firstOpenStep(lesson, entry);
    entry.activeStepId = open?.id ?? null;
    entry.completed = !open;
    return true;
  }
  for (const [index, step] of lesson.steps.entries()) {
    if (entry.completedStepIds.includes(step.id)) continue;
    // An unfinished walk from the previous lesson still needs the map half.
    const needsMap = step.id === 'rack1-framework' && entry.activeStepId === 'walk-mark';
    const past = !needsMap && step.skipIfAlreadyPast && (entry.completed || lesson.steps.slice(index + 1).some(
      (later) => later.id === entry.activeStepId || entry.completedStepIds.includes(later.id)));
    if (past || step.migrateDoneIf?.some((id) => entry.completedStepIds.includes(id))) {
      entry.completedStepIds.push(step.id);
      changed = true;
    }
  }
  const open = firstOpenStep(lesson, entry);
  if (entry.completed && open) {
    // A revised lesson can add required steps after the player finished an earlier version.
    entry.completed = false;
    entry.activeStepId = open.id;
    return true;
  }
  if (lesson.tracksRackReleases && !entry.completed && open && entry.activeStepId && !lesson.steps.some(step => step.id === entry.activeStepId)) {
    entry.activeStepId = open.id;
    changed = true;
  }
  const active = lesson.steps.findIndex((step) => step.id === entry.activeStepId);
  if (!entry.completed && active > 0) {
    const skipped = lesson.steps.slice(0, active).find((step) => step.kind === 'action' && !entry.completedStepIds.includes(step.id));
    if (skipped) {
      entry.activeStepId = skipped.id;
      changed = true;
    }
  }
  if (!entry.completed && !open) {
    entry.completed = true;
    entry.activeStepId = null;
    changed = true;
  }
  return changed;
}

export function migrateCourse(saved) {
  const retired = saved.lessons[RETIRED_LESSON];
  const finalId = 's1-04-expanding-light';
  const legacy = retired && (retired.completed || retired.activeStepId || retired.completedStepIds.length);
  let changed = Boolean(saved.mapWelcomePending);
  delete saved.mapWelcomePending;
  if ((legacy || saved.activeLessonId === RETIRED_LESSON) && saved.lessons[finalId]?.course !== 4) {
    const entry = lessonEntry(saved, finalId);
    entry.completed = Boolean(retired?.completed);
    const step = entry.completed ? null : retired?.activeStepId === 'compare-0-50' ||
      retired?.completedStepIds.includes('historyOpen') ? 'closing' : 'final-history';
    entry.activeStepId = step;
    const lesson = lessonById(finalId);
    for (const card of lesson.steps) {
      if (card.id === step) break;
      markStepComplete(saved, finalId, card.id);
    }
    entry.course = 4;
    if (saved.activeLessonId === RETIRED_LESSON) saved.activeLessonId = finalId;
    changed = true;
  }
  return changed;
}

// The engine supplies the spacing advice. Count additions against the original marks even after undo or reload.
export function followUpCropAllowed(view, baseline, areaId, id) {
  const prior = area => baseline?.cropTreeIds?.find(rack => rack.areaId === area)?.ids;
  if (!Array.isArray(view?.areas) || !view.areas.every(area => Array.isArray(prior(area.areaId)))) return false;
  if (prior(areaId)?.includes(id)) return true;
  const tree = view.areas.find(area => area.areaId === areaId)?.trees.find(tree => tree.treeId === id);
  return tree?.isLiving === true && tree.isCropCandidate === true &&
    view.areas.every(area => area.cropTreeIds.every(crop => prior(area.areaId).includes(crop)));
}

// Extend is atomic. Never accept a larger set of marks and silently undo some of them.
export function extensionGapHint(view, baseline, preview) {
  const crops = preview.targets.flatMap(rack => rack.cropTreeIds.map(id => [rack.rackId, id]));
  if (!crops.length || (crops.length === 1 && followUpCropAllowed(view, baseline, ...crops[0]))) return '';
  return 'Keep at most one new Crop Tree in a suggested gap. This proposal goes beyond that. Dismiss it and review Rack 2 by hand.';
}

const approvedAdvice = 'Work is approved. Open Work Plan and choose Execute or Cancel approved plan.';
const draftAdvice = 'Unapproved draft marks won’t be cut. In Work Plan, approve and execute the work or clear the orders before advancing.';

// Keep the reason in view until the next interaction, even when the guide is minimised.
function refuseLessonAction(message) {
  const notice = byId('lesson-refusal');
  notice.textContent = message;
  notice.hidden = false;
  announce(message);
  return false;
}

// A checkpoint owns no tutorial readings. Rebuild only Scenario 1 from the live course, then let
// tutorialAfterRender capture the opening baseline from the newly published woodland.
export function stageThreeProgress(course, sessionId) {
  const ids = scenarioOneLessonIds();
  for (const id of [...ids, RETIRED_LESSON]) delete course.lessons[id];
  delete course.mapWelcomePending;
  delete course.walkCueUsed;
  course.opening = 'guided';
  for (const id of ids) {
    const lesson = lessonById(id);
    const entry = lessonEntry(course, id);
    entry.course = 4;
    if (lesson.stage === 3) {
      course.activeLessonId = id;
      entry.checkpointSessionId = sessionId;
      entry.activeStepId = lesson.steps[0].id;
      break;
    }
    entry.completed = true;
    entry.completedStepIds = lesson.steps.map(step => step.id);
  }
}

function checkpointLoaded(sessionId) {
  stageThreeProgress(progress, sessionId);
  ui.openingWalk = ui.pendingReplay = ui.firstGapCell = ui.welcomeRoot = null;
  ui.spotlightHiddenFor = ui.renderKey = ui.promptKey = ui.extendNothing = null;
  ui.starterLoading = ui.starterTransportLost = ui.starterWaitExpired = ui.resetAsked = false;
  persist();
}

export function initTutorial() {
  const clearReason = () => { byId('lesson-refusal').hidden = true; };
  document.addEventListener?.('click', clearReason, true);
  document.addEventListener?.('keydown', clearReason, true);
  progress = load();
  watchGuidedControls();
  hooks.cancelPendingReplay = () => {
    if (ui.startSent) return; // too late to cancel: sendFromWoodlandDialog settles it
    ui.pendingReplay = null; ui.openingWalk = null;
    queueRender();
  };
  hooks.exitGuidedTutorial = exitScenarioOneStage;
  hooks.walkFinished = afterRackWalk;
  hooks.tutorialControl = tutorialControl;
  hooks.lessonSaved = (view, saved) => {
    const linked = linkSavedReadings(progress, view, saved);
    const fourth = activeLesson()?.stage === 4 && progress.lessons[progress.activeLessonId];
    if (fourth?.activeStepId && saved.checksum) {
      fourth.savedReadings ??= {};
      fourth.savedReadings[saved.slot] = { checksum: saved.checksum, step: fourth.activeStepId,
        reviewTargetYear: fourth.baselines['cycle-review']?.reviewTargetYear };
    }
    if (savePlantingChoice(view, saved) || linked || fourth) persist();
  };
  hooks.checkpointLoaded = checkpointLoaded;
  hooks.lessonLoaded = (view, slot, restored) => {
    const linked = linkLoadedReadings(progress, view, slot, restored);
    if (restoreStageFour(view, slot, restored) || restorePlantingChoice(view, slot, restored) || linked) persist();
  };
  hooks.keepsThenNow = keepsThenNow;
  hooks.showThenNow = showThenNow;
  hooks.treeReading = (areaId, id) => earlierReading(progress.lessons['01-reading-releasing'], state.view, areaId, id);
  hooks.followUpExtensionHint = preview => {
    const lesson = activeLesson();
    if (lesson?.lessonId !== 's1-02-second-thinning' || !preview?.proposedCropTreeCount) return '';
    const entry = progress.lessons[lesson.lessonId];
    if (!currentStep(lesson, entry)) return '';
    return extensionGapHint(state.view, entry.baselines['follow-up'], preview);
  };
  hooks.allowFollowUpCrop = (areaId, id) => {
    const lesson = activeLesson();
    if (lesson?.lessonId !== 's1-02-second-thinning') return true;
    const entry = progress.lessons[lesson.lessonId];
    if (!currentStep(lesson, entry)) return true;
    const allowed = followUpCropAllowed(state.view, entry.baselines['follow-up'], areaId, id);
    return allowed || refuseLessonAction('You can keep at most one new Crop Tree at follow-up. Use Show Crop Candidates to find a gap. To change your choice, unmark the new tree first.');
  };
  // Read live progress, including when browser storage is unavailable.
  hooks.lessonTimeOptions = () => {
    const lesson = activeLesson();
    if (lesson?.scenarioId !== 'scenario-1') return null;
    const entry = progress.lessons[lesson.lessonId];
    return { stage: lesson.stage, ready: entry.completed || Boolean(currentStep(lesson, entry)?.time) };
  };
  hooks.allowLessonTime = () => {
    const lesson = activeLesson();
    if (lesson?.scenarioId !== 'scenario-1') return true;
    const step = currentStep(lesson, progress.lessons[lesson.lessonId]);
    if (!step) return true;
    if (state.view?.approved) return refuseLessonAction(approvedAdvice);
    if (!workPlanEmpty(snapshotOf(state))) return refuseLessonAction(draftAdvice);
    return Boolean(step.time) || refuseLessonAction('Finish the current step before advancing time, or open Learn and choose Pause this lesson.');
  };
  let changed = migrateCourse(progress);
  for (const [lessonId, entry] of Object.entries(progress.lessons)) {
    const lesson = lessonById(lessonId);
    if (!isStartable(lesson)) continue;
    if (migrateLessonEntry(lesson, lessonEntry(progress, lessonId))) changed = true;
  }
  if (changed) persist();
  // Replay can clear the only proof of completion before the first woodland is chosen.
  recordScenarioOneUnlock();
  byId('learn-storage-note').textContent = CHROME.storageNote;
}

// UI Redesign Slice 4: a read-only copy of the running lesson's progress for the encyclopedia's progressive discovery, or null
// when no lesson is running. It reads the stored entry without creating one, so it never changes tutorial progress.
export function tutorialDiscoveryState() {
  const lesson = activeLesson();
  const entry = lesson && progress && progress.lessons ? progress.lessons[lesson.lessonId] : null;
  if (!lesson) return null;
  return {
    lessonId: lesson.lessonId,
    activeStepId: entry && typeof entry.activeStepId === 'string' ? entry.activeStepId : null,
    completedStepIds: entry && Array.isArray(entry.completedStepIds) ? entry.completedStepIds.slice() : [],
    completed: Boolean(entry && entry.completed),
  };
}

// ---- The start choice (UI Redesign Slice 2: the Starting Menu) ----------------------------------------------------------
// The painted introduction (intro/intro.js) explains continuous-cover forestry; its Begin opens the Starting Menu
// (main.js), which replaced the older "How would you like to start?" pop-up. The menu's lesson buttons call chooseOpening()
// with the same keys persistence.js has always stored in `opening`, so saved tutorial progress stays valid.

// Opens the Starting Menu (Learn's "Choose how to start"). main.js installs hooks.openStartMenu.
function openOpening() {
  if (state.inspection || typeof hooks.openStartMenu !== 'function') return;
  hooks.openStartMenu();
}

// Records the start choice and starts its lesson (and, for the guided tutorial, its starter woodland). Returns the lesson id
// so main.js can show the open woodland for a lesson without a starter of its own (the controls lesson).
export function chooseOpening(key) {
  const choice = OPENING_CHOICES.find((c) => c.key === key);
  if (!choice || !progress) return null;
  progress.opening = choice.key;
  persist();
  if (choice.lessonId) startLesson(choice.lessonId);
  if (choice.createStarter) {
    const lesson = lessonById(choice.lessonId);
    // Reopened from the menu while already in the starter woodland: keep it rather than replacing the player's work.
    const alreadyStarter = state.view && lesson && CHECKS.woodlandIsStarter(snapshotOf(state), { starter: lesson.starter || null });
    if (lesson && lesson.starter && !alreadyStarter) createStarterQuietly(lesson.starter);
  }
  return choice.lessonId;
}

// ---- Demo 1: the adaptive Scenario 1 button and the Woodland Builder unlock -------------------------------------------------
// Start / Continue / Replay for the Starting Menu's Scenario 1 button (read-only; progress stays untouched).
export function scenarioOneMenuState() {
  return scenarioOneButton(progress);
}
// Starts the stage the Scenario 1 button names. Replay clears only the Scenario 1 stage records (the Woodland Builder
// unlock is kept in its own storage key, so it stays) and starts Stage 1 again on a fresh starter woodland.
// options.discardConfirmed: the player has already agreed, in the Scenario 1 question main.js asks at Begin (repair round 2,
// owner decision Q4), to lose the open Scenario 1 woodland's unsaved progress, so the New Woodland question is not asked again.
export function chooseScenarioOne(options = {}) {
  if (!progress) return null;
  const discardConfirmed = options.discardConfirmed === true;
  // The plan is resolved first (Replay -> Stage 1 explicitly).
  const plan = scenarioOnePlan(progress);
  const lesson = lessonById(plan.lessonId);
  if (plan.freshStarter && lesson && lesson.starter) {
    // Replay: a fresh Year-0 starter through the normal create path, whose unsaved-work guard applies. Nothing in tutorial
    // progress changes until that new starter session exists (completePendingReplay); Cancel leaves everything as it was.
    ui.pendingReplay = Object.freeze({ plan, fromSessionId: state.view ? state.view.sessionId : null });
    createStarterQuietly({ ...lesson.starter, freshReplay: true, discardConfirmed });
    return plan.lessonId;
  }
  // Start (no stage step done yet) means Stage 1 on a fresh Year-0 woodland: an open starter that has moved on (Repair round
  // 1, B4: Skip to Review on Step 1) is not reused as if it were fresh. Continue keeps the running woodland as before.
  const starting = scenarioOneButton(progress).mode === 'start';
  const reusable = !starting || starterWoodlandFresh(state);
  const alreadyStarter = state.view && lesson && reusable && CHECKS.woodlandIsStarter(snapshotOf(state), { starter: lesson.starter || null });
  const needsStarter = Boolean(lesson && lesson.starter && !alreadyStarter);
  const starter = needsStarter ? { ...lesson.starter, freshReplay: !reusable, discardConfirmed } : null;
  if (needsStarter && state.hasUnsavedProgress === true) {
    // Start / Continue over unsaved work (for example an open Scenario 1 Replica): the create asks before discarding it, so
    // the stage is only started once the new starter session exists, exactly like Replay above. Cancel keeps the open
    // woodland in free play with nothing persisted (Repair 1, REV-03).
    ui.pendingReplay = Object.freeze({ plan, fromSessionId: state.view ? state.view.sessionId : null });
    createStarterQuietly(starter);
    return plan.lessonId;
  }
  applyScenarioOnePlan(plan);
  if (needsStarter) createStarterQuietly(starter);
  return plan.lessonId;
}
// The open woodland is untouched since it was made (repair round 2, F2): Year 0, every engine revision still at its starting
// value of 0 (a year step raises annualRevision, an executed plan workRevision, and any mark or plan change
// planStateRevision), no pending or approved work, no history events, and nothing unsaved. A woodland edited and then saved
// is not fresh, so Start never reuses it as if it were.
export function starterWoodlandFresh(st) {
  const view = st && st.view;
  const source = view && view.source;
  if (!source || source.ecologicalYear !== 0 || st.hasUnsavedProgress === true) return false;
  return source.annualRevision === 0 && source.workRevision === 0 && view.planStateRevision === 0 &&
    Array.isArray(view.pending) && view.pending.length === 0 && !view.approved &&
    (!Array.isArray(view.events) || view.events.length === 0);
}
// Begin over unsaved Scenario 1 progress (repair round 2, owner decision Q4): the year the player would lose when Begin
// replaces the open Scenario 1 starter woodland with a fresh one; null when Begin keeps it, nothing is unsaved, or the open
// woodland is not Scenario 1's own (then the New Woodland question still guards it).
export function scenarioOneBeginDiscard() {
  if (!progress || !state.view || state.hasUnsavedProgress !== true) return null;
  const plan = scenarioOnePlan(progress);
  const lesson = lessonById(plan.lessonId);
  if (!lesson || !lesson.starter || !CHECKS.woodlandIsStarter(snapshotOf(state), { starter: lesson.starter })) return null;
  const replaces = plan.freshStarter || scenarioOneButton(progress).mode === 'start';
  return replaces ? Object.freeze({ year: state.view.source.ecologicalYear }) : null;
}
// Scenario 1 is under way in the open woodland: a Scenario 1 stage is running on its starter woodland and that woodland has
// moved on, even if no stage step has been completed yet (Repair round 1, B4). main.js then offers Restart Scenario 1.
export function scenarioOneUnderWay() {
  if (!progress || !scenarioOneLessonIds().includes(progress.activeLessonId)) return false;
  return scenarioOneWoodlandOpen(state) && !starterWoodlandFresh(state);
}
// The Starting Menu starts or replays Scenario 1, then calls startWalk (walk.js) for its opening marking exercise
// in 3D. That happens once, and only when Scenario 1's own woodland is the open one. A cancelled discard, a failed create or
// any other woodland opening instead drops the walk, so it can never turn up later.
export function beginScenarioOne(startWalk, options = {}) {
  if (!progress || ui.startSent) return; // sent already: one start is enough
  ui.openingWalk = { startWalk, fromSessionId: state.view ? state.view.sessionId : null };
  chooseScenarioOne(options);
  if (creatingStarter()) return;
  ui.openingWalk = null; // nothing to create: the untouched starter woodland was already open
  if (scenarioOneWoodlandOpen(state)) {
    window.setTimeout(startWalk, 0);
  }
}
// Restart Scenario 1 (Starting Menu, after confirmation): the Replay plan from Stage 1 on a fresh
// starter woodland whatever the stored progress says, then the opening walk, exactly as a first Begin. Nothing in tutorial
// progress changes until the fresh starter session exists (completePendingReplay); a failed create keeps everything.
export function restartScenarioOne(startWalk) {
  if (!progress || ui.startSent) return;
  const plan = scenarioOneRestartPlan();
  const lesson = lessonById(plan.lessonId);
  if (!lesson || !lesson.starter) return;
  const fromSessionId = state.view ? state.view.sessionId : null;
  ui.pendingReplay = Object.freeze({ plan, fromSessionId });
  ui.openingWalk = { startWalk, fromSessionId };
  createStarterQuietly({ ...lesson.starter, freshReplay: true, discardConfirmed: true });
}
// No phantom Continue (curriculum.js staleScenarioOneProgress): on 'drop' clears the Scenario 1 stage records, and the running
// lesson if it is a Scenario 1 stage, because the woodland they belonged to was never saved. Other lessons and the Woodland
// Builder unlock (its own storage key) are kept. Returns the verdict: 'keep', 'drop' or 'load'.
export function settleStaleScenarioOne(context) {
  if (!progress) return 'keep';
  const verdict = staleScenarioOneProgress(progress, context);
  if (verdict !== 'drop') return verdict;
  const ids = [...scenarioOneLessonIds(), RETIRED_LESSON];
  for (const id of ids) delete progress.lessons[id];
  if (ids.includes(progress.activeLessonId)) progress.activeLessonId = null;
  delete progress.mapWelcomePending;
  persist();
  ui.renderKey = null;
  return verdict;
}
// True while Scenario 1's opening walk is still waiting for its starter woodland (main.js keeps the opening veil up).
export function openingWalkPending() {
  return Boolean(ui.openingWalk) || creatingStarter() || ui.starterLoading;
}
// True while the tutorial's starter woodland is waiting on the player: the wait for the page's start-up read ran out, or the
// create lost its connection. The step card then offers "Create the starter woodland", so main.js lowers the opening veil
// (which would otherwise stay up for as long as that read is still in flight) instead of covering the button.
export function starterNeedsPlayer() {
  return Boolean(ui.starterWaitExpired || ui.starterTransportLost) && !ui.starterLoading;
}
// The New Woodland dialog's two send buttons. Closing the dialog does not stop a create it has sent, so a waiting Scenario 1
// start is kept until the answer is in. A new woodland has then already been rendered, which uses the start up. Otherwise an
// open dialog can try again, and a closed one ends the start here, before anything else can open.
export async function sendFromWoodlandDialog(send) {
  const { pendingReplay, openingWalk } = ui;
  if (state.busy) return;
  send();
  if (!state.busy || !(pendingReplay || openingWalk)) return; // only asked its question, or no start is waiting
  ui.startSent = true;
  await whenIdle();
  ui.startSent = false;
  queueRender();
  if (byId('woodland-dialog').open) return;
  if (ui.pendingReplay === pendingReplay) ui.pendingReplay = null;
  if (ui.openingWalk === openingWalk) ui.openingWalk = null;
}
// A create under way, or its discard question still unanswered.
function creatingStarter() {
  return ui.starterLoading || ui.startSent || byId('woodland-dialog').open;
}
function scenarioOneWoodlandOpen(st) {
  const lesson = activeLesson();
  return Boolean(lesson && lesson.starter && CHECKS.woodlandIsStarter(snapshotOf(st), { starter: lesson.starter }));
}
// A free walk can have a lesson even when its current step has no scripted visit.
function scenarioWalkContext() {
  const lesson = activeLesson();
  if (!state.scenarioOneWoodland || lesson?.scenarioId !== 'scenario-1' ||
      !CHECKS.woodlandIsStarter(snapshotOf(state), { starter: lesson.starter })) return null;
  const step = currentStep(lesson, lessonEntry(progress, lesson.lessonId));
  return step ? { lesson, step } : null;
}

export function scenarioWalkLesson() {
  return scenarioWalkContext()?.lesson ?? null;
}

export function scenarioWalkStage(index) {
  const context = scenarioWalkContext();
  if (!context || index < 0) return null;
  const { lesson, step } = context;
  if (lesson.stage === 3) return step.id === 'plant-beech' ? 'plant-beech' : 'stage-three';
  const rack = rackIdsOf(state.view)?.[index];
  if (!step?.visit || !rack || !state.view.areas.some(area => area.areaId === rack) ||
      (step.walkRack && step.walkRack !== index + 1)) return null;
  return step.visit;
}

// Runs on every tutorial render, after completePendingReplay.
function settleOpeningWalk(st) {
  const walk = ui.openingWalk;
  if (!walk) return;
  const sameSession = st.view.sessionId === walk.fromSessionId;
  if (sameSession && creatingStarter()) return;
  const ready = !sameSession && scenarioOneWoodlandOpen(st);
  // Chosen before the page's first read: that read only shows which woodland was already open.
  if (!ready && walk.fromSessionId === null) { walk.fromSessionId = st.view.sessionId; return; }
  ui.openingWalk = null;
  if (ready) {
    window.setTimeout(walk.startWalk, 0);
  }
}
// Clears the records the plan names (Replay only) and starts its lesson.
function applyScenarioOnePlan(plan) {
  if (plan.freshStarter || scenarioOneButton(progress).mode === 'start') delete progress.walkCueUsed;
  for (const id of plan.clearLessonIds) delete progress.lessons[id];
  progress.opening = 'guided';
  persist();
  startLesson(plan.lessonId);
}
// Runs on every tutorial render: a pending Replay (or a Start / Continue waiting on the unsaved-work guard) is applied once
// the fresh starter session is on screen.
function completePendingReplay(st) {
  const pending = ui.pendingReplay;
  if (!pending || !st.view || st.view.sessionId === pending.fromSessionId) return false;
  // Chosen before the page's first read: that read only shows which woodland was already open.
  if (pending.fromSessionId === null) {
    ui.pendingReplay = Object.freeze({ ...pending, fromSessionId: st.view.sessionId });
    return false;
  }
  ui.pendingReplay = null; // any other new session (a Load, another woodland) also ends the pending Replay
  const lesson = lessonById(pending.plan.lessonId);
  const isStarter = Boolean(lesson && lesson.starter && CHECKS.woodlandIsStarter(snapshotOf(st), { starter: lesson.starter }));
  if (!scenarioOneReplayReady(pending, st.view, isStarter)) return false;
  applyScenarioOnePlan(pending.plan);
  return true;
}
function browserStorage() {
  try { return window.localStorage; } catch { return null; }
}
// Called after every tutorial render: once Scenario 1's last stage is complete, the builder unlock is stored for good.
function recordScenarioOneUnlock() {
  if (ui.builderUnlockStored || !scenarioOneComplete(progress)) return;
  ui.builderUnlockStored = recordBuilderUnlock(browserStorage());
  if (typeof hooks.onBuilderUnlockChanged === 'function') hooks.onBuilderUnlockChanged();
}

function maybeOpenOpening() {
  // The painted introduction is the startup presentation and its Begin opens the Starting Menu, so nothing opens on top of
  // it here, nor after it was dismissed before the first render (introShown is durable; introActive is the settled path).
  const intro = document.getElementById('intro-screen');
  if (intro && (intro.dataset.introShown === 'true' || intro.dataset.introActive === 'true')) {
    ui.openingShown = true;
    return;
  }
  if (ui.openingShown || !progress || progress.opening !== null || state.inspection) return;
  ui.openingShown = true;
  window.setTimeout(openOpening, 0);
}

// ---- Slice 2 locked lens rule ---------------------------------------------------------------------------------------------
// The active lesson that declares `lenses` (Scenario 1: Stages 1-2 Woodland only, Stages 3-5 add Regeneration) limits the
// lens bar to those lenses while it stays the active lesson, including on its completion screen (review R1: completing a
// chapter must not reveal lenses the chapter never taught). The limit ends only when the player switches chapter, leaves the
// guided lesson (Pause), or chooses Show all controls. main.js hides the other lens buttons and ignores their number keys.
// Presentation only.
function lensLimitOf(lesson, entry) {
  return lesson && Array.isArray(lesson.lenses) && entry && !progress.simplifyOverride ? lesson.lenses.slice() : null;
}
// Whether the active lesson hides anything that Show all controls would reveal: the tool simplification while the lesson is
// unfinished, and the lens limit for as long as the lesson is active.
function limitsControls(lesson, entry) {
  return Boolean(lesson && entry && ((lesson.simplify && !entry.completed) || Array.isArray(lesson.lenses)));
}
function applyLensLimit(limit) {
  const before = Array.isArray(state.lensLimit) ? state.lensLimit.join(' ') : null;
  const after = limit ? limit.join(' ') : null;
  if (before === after) return false;
  state.lensLimit = limit;
  return true;
}

// Free play covers the replica and both builder forms. The guided starter carries none of those markers.
function isFreePlayBuilderStand(st) {
  return isScenarioOneReplica() || st.recipe?.speciesMix === 'CustomWoodland' || Boolean(st.recipe && st.recipe.demo1Rectangular === true);
}
// Scenario 2 — Working Mixed Forest (v1 or v2, started from the Starting Menu or loaded from a save) is its own scenario
// with no Scenario 1 steps, so it pauses a running Scenario 1 stage in the same way as a free-play stand.
function isScenarioTwoStand(st) {
  return isScenarioTwoWoodland(st.recipe);
}

// A deferred patch and a growing period earned in the one-tree course are
// tutorial decisions. Unlike plantings, neither can be reconstructed from a stand.
function plantingChoice(entry, sessionId) {
  const advance = entry?.baselines['advance-regen'];
  if (advance?.sessionId !== sessionId || !Number.isInteger(advance?.year)) return null;
  const choose = entry.baselines['choose-planting'];
  if (choose?.sessionId === sessionId && choose.revisit) return 'revisit';
  return advance.legacyPlanting ? 'legacyPlanting' : null;
}

function savePlantingChoice(view, saved) {
  const entry = progress.lessons['02-bringing-on-next-generation'];
  const choice = plantingChoice(entry, view.sessionId);
  if (!choice || !saved.checksum || !entry.completedStepIds.includes('review-plant-plan')) return false;
  entry.savedReadings ??= {};
  entry.savedReadings[saved.slot] = { checksum: saved.checksum, choice, year: entry.baselines['advance-regen'].year };
  return true;
}

// Pausing on the completion card must not let Continue skip to Stage 4
// after loading an earlier woodland. Leave a started Stage 4 alone.
function pausedPlantingLesson() {
  const third = lessonById('02-bringing-on-next-generation');
  const entry = progress.lessons[third.lessonId];
  const fourth = progress.lessons[third.completion.nextLessonId];
  return entry && !fourth?.activeStepId && !fourth?.completed ? third : null;
}

// The bookmark is local to this browser. Never borrow a step from a replaced
// slot or reopen a finished course. The next render checks the actual oak.
function restoreStageFour(view, slot, restored) {
  const lesson = activeLesson();
  if (lesson?.stage !== 4 || !restored?.checksum) return false;
  const entry = progress.lessons[lesson.lessonId];
  const saved = entry.savedReadings?.[slot];
  if (entry.completed || saved?.checksum !== restored.checksum) return false;
  const index = lesson.steps.findIndex(card => card.id === saved.step);
  if (index < 0) return false;
  entry.completedStepIds = lesson.steps.slice(0, index).map(card => card.id);
  entry.activeStepId = saved.step;
  if (saved.step === 'cycle-review' && Number.isInteger(saved.reviewTargetYear)) {
    entry.baselines[saved.step] = { sessionId: view.sessionId, year: view.source.ecologicalYear,
      reviewTargetYear: saved.reviewTargetYear };
  }
  return true;
}

function restorePlantingChoice(view, slot, restored) {
  const lesson = activeLesson() || pausedPlantingLesson();
  if (lesson?.scenarioId !== 'scenario-1' || lesson.stage !== 3) return false;
  const entry = progress.lessons[lesson.lessonId];
  const saved = entry.savedReadings?.[slot];
  const choose = entry.baselines['choose-planting'];
  const advance = entry.baselines['advance-regen'];
  // Never carry the previous woodland’s choice into an unrelated slot.
  const hadChoice = Boolean(choose?.revisit || advance?.legacyPlanting);
  if (choose) delete choose.revisit;
  if (advance) delete advance.legacyPlanting;
  if (!restored?.checksum || saved?.checksum !== restored.checksum || !Number.isInteger(saved.year) ||
      !['legacyPlanting', 'revisit'].includes(saved.choice) || saved.year > view.source.ecologicalYear) return hadChoice;
  const sessionId = view.sessionId;
  entry.baselines['choose-planting'] = { sessionId, revisit: saved.choice === 'revisit' };
  entry.baselines['advance-regen'] = { sessionId, year: saved.year, legacyPlanting: saved.choice === 'legacyPlanting' };
  if (!entry.completedStepIds.includes('review-plant-plan')) {
    entry.activeStepId = 'advance-regen';
    entry.completedStepIds = lesson.steps.slice(0, lesson.steps.findIndex(s => s.id === entry.activeStepId)).map(s => s.id);
  }
  return true;
}

// Reconcile even the completion card. A named slot can change both the plan
// and the date of the second planting without changing the course bookmark.
function reconcilePlanting(lesson, entry, step, snapshot) {
  const { sessionId } = snapshot.view;
  const advance = lesson.steps.find(card => card.id === 'advance-regen');
  const growing = entry.completed || step === advance || step?.id === 'inspect-young-trees';
  const trees = plantedBeech(snapshot);
  const choice = growing && plantingChoice(entry, sessionId);
  const exempt = choice === 'revisit' || (choice === 'legacyPlanting' && snapshot.ecology?.planted?.length > 0);
  if (!exempt && trees.length < 2) {
    const needed = !CHECKS.beechQueued(snapshot, { min: 1 }) ? 'choose-planting' :
      !CHECKS.beechSpotReady(snapshot) ? 'pin-beech' :
      !CHECKS.beechQueued(snapshot, { min: 2 }) ? 'plant-beech' : 'review-plant-plan';
    const target = lesson.steps.find(card => card.id === needed);
    if (!entry.completed && lesson.steps.indexOf(target) >= lesson.steps.indexOf(step)) return false;
    entry.completed = false;
    restartFromStep(lesson, entry, target, snapshot);
    return true;
  }
  if (!growing) return false;
  const prior = entry.baselines[advance.id];
  const year = (exempt ? null : secondBeechExecutionYear(trees)) ??
    (prior?.sessionId === sessionId ? prior.year : null) ?? snapshot.view.source.ecologicalYear;
  if (step !== advance && !CHECKS.stageThreeReviewComplete(snapshot, {}, { year })) {
    entry.completed = false;
    restartFromStep(lesson, entry, advance, snapshot);
  } else if (prior?.sessionId === sessionId && prior.year === year) return false;
  entry.baselines[advance.id] = { ...captureBaseline(snapshot, advance.id), year, legacyPlanting: choice === 'legacyPlanting' };
  return true;
}

export function tutorialAfterRender(st) {
  if (!progress || !st.view) return;
  completePendingReplay(st);
  settleOpeningWalk(st);
  maybeOpenOpening();
  // A free-play Woodland Builder stand that arrives as a different woodland (a Load of a replica or builder save, or a page
  // reload onto one) pauses a running Scenario 1 stage instead of running its step card there, as a builder Create does
  // (Repair 1, REV-02). Not while this runner is itself building the starter (a stage chosen while the replica is open
  // replaces it with a fresh starter).
  const sessionChanged = ui.seenSessionId !== st.view.sessionId;
  ui.seenSessionId = st.view.sessionId;
  if (sessionChanged && !ui.starterLoading && !ui.pendingReplay && isFreePlayBuilderStand(st)) exitScenarioOneStage();
  else if (sessionChanged && !ui.starterLoading && !ui.pendingReplay && isScenarioTwoStand(st)) exitScenarioOneStage();
  // The unchosen Year 0 view supplies the menu's commands, not a year or baseline for Stage 4.
  if (!st.woodlandChosen && activeLesson()?.scenarioId === 'scenario-1') return;
  const wait = stageFourWait(activeLesson());
  if (wait) {
    pauseLesson();
    // Load announces its own success after publishing the woodland. Keep the year instruction audible.
    if (st.inspection) announce(wait); // let the survey's own introduction follow
    else queueMicrotask(() => announce(wait));
  }
  const snapshot = snapshotOf(st);
  let dirty = false;
  const lesson = activeLesson();
  const entry = lesson ? lessonEntry(progress, lesson.lessonId) : null;
  let step = currentStep(lesson, entry);
  const paused = !lesson && st.woodlandChosen && pausedPlantingLesson();
  if (paused && CHECKS.woodlandIsStarter(snapshot, { starter: paused.starter })) {
    const saved = progress.lessons[paused.lessonId];
    if (saved.completed && reconcilePlanting(paused, saved, null, snapshot)) dirty = true;
  }
  const starter = lesson?.scenarioId === 'scenario-1' && st.woodlandChosen && CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter });
  if (starter && lesson.stage === 3 && lesson.steps.some(card => card.id === 'pin-beech') &&
      reconcilePlanting(lesson, entry, step, snapshot)) {
    step = currentStep(lesson, entry);
    dirty = true;
  }
  if (step && starter) {
    const year = st.view.source.ecologicalYear;
    if (lesson.stage === 2 && entry.baselines['follow-up']?.sessionId !== st.view.sessionId) {
      entry.baselines['follow-up'] = entry.baselines.review?.sessionId === st.view.sessionId
        ? entry.baselines.review : captureBaseline(snapshot, 'follow-up');
      dirty = true;
    }
    // Older independent decisions and earlier slots may have no oak. Only
    // revisit this goal in unfinished lessons, and leave later work alone.
    if (lesson.stage === 4 && ['cycle-review', 'final-history', 'closing', 'finish'].includes(step.id) &&
        oakProgress(snapshot).planted < 2) {
      restartFromStep(lesson, entry, lesson.steps.find(card => card.id === 'independent'), snapshot);
      step = currentStep(lesson, entry);
      dirty = true;
    }
    const noWork = entry.baselines[step.decisionId]?.noWork;
    if (step.decisionId && (!workPlanEmpty(snapshot) || (noWork && year <= noWork.year &&
        (noWork.sessionId !== st.view.sessionId || noWork.revision !== st.view.planStateRevision)))) {
      restartFromStep(lesson, entry, lesson.steps.find(card => card.id === step.decisionId), snapshot);
      step = currentStep(lesson, entry);
      dirty = true;
    }
    // A continuation can already contain the cut. Don't ask for the same orders again.
    if (lesson.stage === 1 && !step.time && CHECKS.firstThinningDone(snapshot) &&
        !missingRackMark(lesson, entry, snapshot)) {
      // The cut has already been checked. Follow the stored sequence while
      // advancing past it, even as activateStep captures this session's baselines.
      while (step && !step.time) {
        completeStep(lesson, entry, step, snapshot);
        step = lesson.steps.find(card => card.id === entry.activeStepId) || null;
      }
      dirty = true;
    }
    if (lesson.stage === 1 && year === 0 && captureReadings(entry, st.view)) dirty = true;
  }
  const finishedBatch = st.batchResult !== ui.releaseBatchResult ? st.batchResult : null;
  ui.releaseBatchResult = st.batchResult;
  if (lesson && entry && !entry.completed && !step) {
    activateStep(lesson, entry, firstOpenStep(lesson, entry), snapshot);
    step = currentStep(lesson, entry);
    dirty = true;
  }
  if (step) {
    if (lessonNeedsWholeEvidence(lesson, entry, step)) ensureWholeEvidence(st.view);
    const untrusted = untrustedBaselineStep(lesson, entry, step, st.view.sessionId);
    if (untrusted) {
      restartFromStep(lesson, entry, untrusted, snapshot);
      step = currentStep(lesson, entry);
      dirty = true;
    }
    let baseline = entry.baselines[step.id];
    const cropRack = step.captureThenRack ? rackIdsOf(st.view)?.[step.captureThenRack - 1] : null;
    const hasCropBaseline = Array.isArray(baseline?.cropTreeIds) &&
      baseline.cropTreeIds.some((rack) => rack?.areaId === cropRack && Array.isArray(rack.ids));
    const cropBaselineMissing = cropRack && !hasCropBaseline;
    if (!baseline || baseline.sessionId !== st.view.sessionId || cropBaselineMissing || (step.id === 'walk-mark' && !baseline.rackMarks)) {
      // A different session (new woodland, Load): re-capture the baseline; nothing is completed by the switch itself.
      const prior = baseline;
      baseline = captureBaseline(snapshot, step.id);
      if (lesson.scenarioId === 'scenario-1' && step.id === 'cycle-review' &&
          Number.isInteger(prior?.reviewTargetYear) && prior.year <= baseline.year) {
        baseline.year = prior.year;
        baseline.reviewTargetYear = prior.reviewTargetYear;
      }
      entry.baselines[step.id] = baseline;
      dirty = true;
    } else if (baseline.reviewTargetYear === null) {
      const target = reviewTargetOf(snapshot.reviewPreview, baseline.year);
      if (target !== null) { baseline.reviewTargetYear = target; dirty = true; }
    }
    const spec = bindCheck(step.check, lesson);
    if (lesson.tracksRackReleases && step.baselineFrom === 'crop' && entry.baselines.crop?.sessionId !== st.view.sessionId) {
      entry.baselines.crop = baseline;
      dirty = true;
    }
    const checkBase = checkBaselineOf(entry, step, st.view.sessionId);
    // Before this render's links are updated: the rivals already paired when a fresh-work step began.
    if (lesson.tracksRackReleases && wantsFreshRack1Work(step.check) && !Array.isArray(baseline.rack1RivalsAtStart)) {
      baseline.rack1RivalsAtStart = (entry.baselines.crop?.rack1ReleaseLinks || []).filter(Array.isArray).map((link) => link[0]);
      dirty = true;
    }
    if (lesson.tracksRackReleases) {
      const readRivals = ['mark', 'rack1-framework', 'walk-mark', 'overhead-scan', 'draft-review', 'rack2-thinning', 'thinning-execute'].includes(step.id);
      const rivals = readRivals ? rackRivals(st.view, step) : null;
      if (updateRack1ReleaseLinks(st.view, entry.baselines.crop, st.batch || finishedBatch, rivals)) dirty = true;
      // A loaded plan can have orders before the fenced ranking arrives.
      // Keep the card stable while checking them. The live gate still blocks
      // confirmation until the link is verified, including during retries.
      if (step.id !== entry.activeStepId && asksForRackRival(step)) {
        const orders = [...st.view.pending, ...(st.view.approved?.orders || [])];
        if (!rivals && orders.some(order => order.areaId === rackIdsOf(st.view)?.[0])) {
          if (dirty) persist();
          return;
        }
      }
    }
    // A baseline taken before the whole-woodland read arrived is completed from evidence for that same woodland state only.
    for (const pending of new Set([baseline, checkBase])) {
      const planted = completedPlantedBaseline(pending, snapshot);
      if (planted !== null) { pending.plantedIds = planted; dirty = true; }
    }
    // Pre-work saplings unknown and planting work finished since: ask the engine which saplings that work planted.
    if (usesWholeEvidence(step) && plantingLogWanted(snapshot, checkBase)) ensurePlantingLog(st.view, checkBase);
    if (latchSeen(checkBase, checkIdsOf(spec), snapshot)) dirty = true;
    // Latch now, for a later step that carries this step's baseline (wave1 → execute1), what it will need to have seen.
    const inherited = lesson.steps.filter((later) => later.baselineFrom === step.id).flatMap((later) => checkIdsOf(later.check));
    if (latchSeen(baseline, inherited, snapshot)) dirty = true;
    if (captureThenIfNeeded(st, lesson, entry, step, snapshot)) dirty = true;
    if (fillThenCompetition(st, entry)) dirty = true;
    // confirmWhenReady: only the player's finish button completes the step (onConfirmStep), never the woodland by itself.
    let ready = step.kind === 'action' && !step.confirmWhenReady &&
      (evaluateCheck(spec, snapshot, checkInputOf(entry, step, st.view.sessionId)) ||
        (lesson.tracksRackReleases && asksForRackRival(step) && wasThinned(st.view, 1) &&
          CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter })));
    // Opening a living tree only arms Next. Both Next and Close go through the normal
    // inspection close path. A visit never carries into another session or a reload.
    if (step.holdInspection) {
      if (ready) ui.inspectionVisit = st.view.sessionId;
      ready = !snapshot.standInspection && ui.inspectionVisit === st.view.sessionId &&
        CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter });
    }
    if (step.time && !workPlanEmpty(snapshot)) ready = false;
    if (ready && step.id !== entry.activeStepId) {
      // A restored prerequisite must not replace the original bookmark.
      step = currentStep(lesson, entry);
      queueRender();
    } else if (ready) {
      completeStep(lesson, entry, step, snapshot);
      step = currentStep(lesson, entry);
      dirty = true;
      // Evaluate the new step against this same engine state on the next frame (its work may already be done).
      queueRender();
    }
  }
  if (dirty) persist();
  recordScenarioOneUnlock();

  const card = stepCard(entry, step, st.view);
  ui.shownHow = card?.how;
  ui.shownNote = card?.note;
  renderPrompt(card);
  renderLearnTab();
  const simplify = Boolean(lesson && lesson.simplify && entry && !entry.completed && !progress.simplifyOverride);
  setFlagAttribute(document.body, 'data-tutorial-simplify', simplify);
  const lensLimitChanged = applyLensLimit(lensLimitOf(lesson, entry));
  if (!step?.holdInspection || (sessionChanged && !snapshot.standInspection)) ui.inspectionVisit = null;
  updateReleaseExample(step, snapshot);

  const key = JSON.stringify([progress, card?.prompt, card?.note, step?.time && hasDraftWork(st.view), readReady(step), card?.how, state.areaId, hooks.walkUnavailable?.(step?.visit), step?.iconKey ? selectedId() : null, ui.inspectionVisit, ui.exampleRead?.example, ui.resetAsked, ui.starterLoading, ui.starterTransportLost, ui.starterWaitExpired, st.view.sessionId, st.view.source, st.view.planStateRevision, snapshot.wholeWoodland !== null, snapshot.plantingWork !== null,
    step?.progress?.kind === 'planExecution' ? snapshot.planProjection : null, st.view.woodlandSummary, st.recipe, st.economyEnabled, Boolean(st.economy && st.economy.activeQuote), st.competition && st.competition.report ? st.competition.report.targetTreeId : null]);
  if (key !== ui.renderKey) {
    ui.renderKey = key;
    renderStepCard(lesson, entry, step, snapshot);
    hooks.renderWalk?.();
    decorateControls(byId('learn-step'));
    const sidePane = byId('side')?.getAttribute('data-pane') || null;
    const openPane = !sidePane ? null : (state.inspectorCollapsed ? null : sidePane);
    if (!sidePane || openPane === 'history' || state.historyOpen) {
      ui.thenNowDirty = false;
      ui.thenNowArgs = null;
      renderThenNow(lesson, entry);
    } else {
      ui.thenNowDirty = true;
      ui.thenNowArgs = [lesson, entry];
    }
    if (!sidePane || openPane === 'learn') {
      ui.menuDirty = false;
      renderMenu();
    } else {
      ui.menuDirty = true;
    }
  }
  // Selecting another Crop Tree changes the comparison only, not the step card.
  const pick = thenNowPickKey(lesson);
  if (pick !== ui.thenNowPick) {
    ui.thenNowPick = pick;
    ui.thenNowDirty = true;
    ui.thenNowArgs = [lesson, entry];
    flushTutorialPanels();
  }
  // A walk or a resumed lesson can leave the Tree panel closed. Open it once, then let the player explore.
  if (step?.id !== 'competitor-icons' || sessionChanged) ui.competitorVisit = null;
  if (step?.id === 'competitor-icons' && ui.competitorVisit !== entry && !st.busy && !st.batch && !st.lock) {
    const rack = st.view.areas.find(area => area.areaId === rackIdsOf(st.view)?.[0]);
    const treeId = rack?.cropTreeIds.includes(selectedId()) ? selectedId() : rack?.cropTreeIds[0];
    if (treeId) {
      ui.competitorVisit = entry;
      if (treeId !== selectedId() || st.inspectorCollapsed || byId('side').dataset.pane !== 'tree')
        hooks.focusTutorialExample?.({ areaId: rack.areaId, treeId });
    }
  }
  const halo = applySpotlight(lesson, entry, card);
  const ring = Boolean(step && step.ringWhileSelecting);
  const half = tutorialRack1Half();
  const mapChanged = ui.mapHalf !== half || state.tutorialRingWhileSelecting !== ring || !sameHalo(state.tutorialHalo, halo);
  ui.mapHalf = half;
  state.tutorialRingWhileSelecting = ring;
  state.tutorialHalo = halo;
  if (mapChanged || lensLimitChanged) queueRender();
}

// Flushes deferred Learn menu / Then & Now renders the moment the Learn pane, History pane, or History drawer opens.
export function flushTutorialPanels() {
  if (!progress) return;
  const sidePane = byId('side')?.getAttribute('data-pane') || null;
  const openPane = !sidePane ? null : (state.inspectorCollapsed ? null : sidePane);
  if ((!sidePane || openPane === 'learn') && ui.menuDirty) {
    ui.menuDirty = false;
    renderMenu();
  }
  if ((!sidePane || openPane === 'history' || state.historyOpen) && ui.thenNowDirty && ui.thenNowArgs) {
    const args = ui.thenNowArgs;
    ui.thenNowDirty = false;
    ui.thenNowArgs = null;
    renderThenNow(args[0], args[1]);
  }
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
  clearSpotlights();
  if (step.id === 'thinning-execute') {
    // Restore the usual plan cue when the player dismisses optional pruning.
    ui.renderKey = null;
    queueRender();
  }
  if (state.tutorialHalo !== null) { state.tutorialHalo = null; queueRender(); }
  return true;
}
