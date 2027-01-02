// S0c provenance: panels/time-history.js [L4] — section(s) 17a from multi.js
import { announce, applyPayload, call, clearAlert, currentFence, lockCommands, readOnlyPost, refreshMultiStandFrame, refusedByLock, showAlert, showBudgetExceeded, showGuardRefusal, showLockAlert, showRefusal } from '../api.js';
import { offerSkipWork, openDialog, reread } from '../commands.js';
import { jsonCall, noticeOf } from '../dialogs/saves.js';
import { el, fixed, label, lightIndexText, plural, table } from '../dom.js';
import { treeLabel, areaShort, byId, draftTotal, isEconomyEnabled, scopeShowsMoney, isMultiLaneStand, hooks, pct1, reviewStopText, rootKey, scotsPineEcology, speciesLabel, state } from '../store.js';
import { load as loadTutorialProgress } from '../tutorial/persistence.js';
import { showPane } from './work-plan.js';
  // ---- Phase 1 Step 2: Skip to Review, On-Demand History Drawer, and On-Demand Structure Panel -----------------------

  const PROV_META = {
    RECORDED: ['Recorded at the time', 'prov-recorded', 'Stored when work was carried out or a year ended'],
    CURRENT: ['Current reading', 'prov-current', 'Read from the woodland as it is now'],
    DERIVED: ['Calculated comparison', 'prov-derived', 'Calculated from recorded or current readings'],
    RECONSTRUCTED: ['Pieced together from records', 'prov-reconstructed', 'Cross-checked against related records'],
    'SESSION-ONLY': ['This session only', 'prov-session-only', 'Available now and not archived by year'],
    'NOT RECORDED': ['Not recorded', 'prov-not-recorded', 'No reading was stored'],
  };
  const PROV_CODES = {
    Recorded: 'RECORDED', Current: 'CURRENT', Derived: 'DERIVED', Reconstructed: 'RECONSTRUCTED',
    SessionOnly: 'SESSION-ONLY', NotRecorded: 'NOT RECORDED',
  };
  const HISTORY_DISCLOSURES = {
    PastOverheadCanopyCover: ['Past canopy cover', 'The current canopy reading is available on the map. History does not store it by year.'],
    PastTreeByTreeStructure: ['Past measurements of individual trees', 'History does not store diameter, height, crown and position for each tree.'],
    PerAreaPlantedAccountSplits: ['Planting counts by rack or area', 'History records planting totals for the whole woodland.'],
    FinancialLedger: ['Financial records', 'Financial records are unavailable with Money Off.'],
  };
  const REVIEW_INTERVAL_NOTE = 'The review interval is a game setting.';

  function provPill(value, glossary = false) {
    const code = PROV_CODES[value] || value;
    const [text, cls, title] = PROV_META[code] || ['Source unavailable', 'prov-derived', ''];
    return el('span', { class: 'prov-pill ' + cls, title }, glossary ? value : text);
  }

  export function renderSkipControl() {
    renderCycleSkipControls();
    const btn = byId('skip-review');
    const lbl = byId('skip-review-label');
    const sub = byId('skip-review-sub');
    if (!btn || !lbl || !sub) return;
    const p = state.reviewPreview;
    if (!p) {
      lbl.textContent = 'Skip to review';
      sub.textContent = 'Management review';
      btn.classList.remove('blocked');
      return;
    }
    // Slice 2: the Advance Year menu names the target in plain words ("Skip to Review · Year 5").
    const targetText = 'Skip to Review · Year ' + p.suggestedTargetYear + (p.isObservationPeriod ? ' (observation)' : '');
    lbl.textContent = targetText;
    if (!p.eligible && p.stopReason === 'WorkPlanOpen') {
      sub.textContent = (p.isObservationPeriod ? 'Quiet obs. · ' : '') + 'Work plan open';
    } else if (!p.eligible && p.stopReason === 'StandCannotAdvance') {
      sub.textContent = 'Stand cannot advance';
    } else if (p.isObservationPeriod) {
      sub.textContent = 'Quiet observation';
    } else if (p.anchorFellYear !== null && p.anchorFellYear !== undefined) {
      sub.textContent = p.isOverdue ? 'Review (overdue)' : 'Review (Fell Yr ' + p.anchorFellYear + ')';
    } else {
      sub.textContent = 'Management review';
    }
    if (p.eligible && state.scenarioOneWoodland && hooks.lessonTimeOptions?.()?.stage === 4 && p.reviewYears) {
      sub.textContent = plural(p.reviewYears, 'year', 'years') + ' · next review';
    }
    btn.classList.toggle('blocked', !p.eligible);
    btn.setAttribute('title', (p.eligible ? 'Advance to the suggested review year.' : reviewStopText(p.stopReason)) + ' ' + REVIEW_INTERVAL_NOTE);
  }

  export async function refreshReviewPreview() {
    if (!state.view || state.lock) return;
    const req = ++state.previewRequest;
    const key = rootKey();
    const outcome = await readOnlyPost('api/multi/year/preview-review', { fence: currentFence() });
    // A reply for an older plan is dropped: the command that changed the plan brought, or asked for, its own preview.
    if (req !== state.previewRequest || key !== rootKey() || state.lock) return;
    if (outcome.kind === 'ok' && outcome.payload && typeof outcome.payload.suggestedTargetYear === 'number') {
      state.reviewPreview = outcome.payload;
      renderSkipControl();
    }
  }

  export function renderSkipSummary() {
    const box = byId('skip-summary');
    if (!box) return;
    const s = state.lastSkip;
    box.hidden = !s;
    if (!s) { box.replaceChildren(); return; }
    const stepText = 'Year ' + s.startYear + ' → Year ' + s.destinationYear + ' (' + plural(s.completedYearsCount, 'year stepped', 'years stepped') + ')';
    if (s.cycles && state.scenarioOneWoodland) {
      box.replaceChildren(el('p', { class: 'alert-title' }, 'Skip summary: ' + stepText),
        el('p', null, s.reasonText), el('p', { class: 'small-note' }, 'Open History to see what happened each year.'));
      return;
    }
    if (s.cycles) {
      box.replaceChildren(
        el('p', { class: 'alert-title' }, 'Skip summary: ' + s.cycles + ' cycles · ' + stepText),
        el('p', null, s.reasonText),
        el('p', { class: 'small-note' }, CYCLE_HONESTY_NOTE),
        el('p', { class: 'small-note' }, REVIEW_INTERVAL_NOTE));
      return;
    }
    const periodNote = s.isObservationPeriod
      ? 'Quiet observation period (pre-first-Fell) — not a completed silvicultural thinning cycle.'
      : (s.anchorFellYear !== null && s.anchorFellYear !== undefined
        ? 'Anchored to last recorded Fell in Year ' + s.anchorFellYear + '.'
        : 'Management review interval.');
    box.replaceChildren(...[
      el('p', { class: 'alert-title' }, 'Skip summary: ' + stepText + ' · ' + reviewStopText(s.stopReason)),
      el('p', { class: 'small-note' }, periodNote),
      el('p', { class: 'small-note' }, REVIEW_INTERVAL_NOTE),
    ].filter(Boolean));
  }

  // Keep the earlier result alongside the exact refusal, recovery controls or read lock.
  export function skipStopped(message, previous) {
    const alert = state.manualAlert;
    // “Nothing changed” describes only the last request. It could contradict a
    // confirmed approval, removal or execution earlier in this same interaction.
    const detail = alert && alert !== previous
      ? alert.parts.filter(part => !part.textContent?.startsWith(label('MultiNothingChanged'))) : [];
    showAlert([el('p', { class: 'alert-title' }, message), ...detail], null,
      state.lock ? { id: 'lock', dismissible: false } : undefined);
  }

  export async function resumeSkip(skip, workResult) {
    const previous = state.manualAlert;
    if (skip.cycles) await onSkipCycles(skip.cycles, workResult);
    else await onSkipReview(workResult);
    if (!state.skipPending) skipStopped(workResult + ' No years were skipped.', previous);
  }

  export async function onSkipReview(workResult = '') {
    if (!state.view || state.inspection || state.busy || state.batch || state.queueRunning || refusedByLock('Skip to review')) return;
    if (hooks.allowLessonTime?.() === false) return;
    state.busy = true;
    document.documentElement.classList.add('busy');
    const previewOutcome = await jsonCall('api/multi/year/preview-review', 'POST', { fence: currentFence() });
    if (previewOutcome.kind !== 'ok' || !previewOutcome.payload) {
      state.busy = false;
      document.documentElement.classList.remove('busy');
      if (previewOutcome.kind === 'refused' && previewOutcome.payload && previewOutcome.payload.refusal) {
        showRefusal('Skip to review (preview)', previewOutcome.payload.refusal);
        reread(false);
      } else if (previewOutcome.kind === 'guard') {
        const notice = noticeOf(previewOutcome);
        showGuardRefusal('Skip to review (preview)', previewOutcome.status || 400, notice);
      } else {
        lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
          'Skip preview: no confirmed result was received.');
      }
      return;
    }

    const preview = previewOutcome.payload;
    state.reviewPreview = preview;
    renderSkipControl();

    if (!preview.eligible) {
      state.busy = false;
      document.documentElement.classList.remove('busy');
      const code = preview.stopReason || 'WorkPlanOpen';
      if (!workResult && code === 'WorkPlanOpen' && offerSkipWork({ what: 'Skip to Review' })) return;
      const viewPlanBtn = code === 'WorkPlanOpen' ? el('button', { type: 'button', class: 'secondary small' }, 'Open Work Plan') : null;
      if (viewPlanBtn) viewPlanBtn.addEventListener('click', () => { showPane('plan'); byId('plan-heading').focus(); });
      showAlert([
        el('p', { class: 'alert-title' }, 'Could not skip to review'),
        el('p', null, reviewStopText(code) + (code === 'WorkPlanOpen'
          ? ' Execute, cancel or remove pending or approved work before skipping ahead.'
          : '')),
        el('p', { class: 'small-note' }, REVIEW_INTERVAL_NOTE),
        el('p', null, label('MultiNothingChanged') + '. Current ecological year ' + state.view.source.ecologicalYear + '.'),
        viewPlanBtn,
      ]);
      announce('Could not skip to review. ' + reviewStopText(code) + ' Nothing changed.');
      return;
    }

    // Time-advance safety: one stray click never jumps years. The skip is only sent after the player confirms it in the skip
    // dialog, which opens on Cancel (Esc cancels too).
    state.busy = false;
    document.documentElement.classList.remove('busy');
    const startYear = state.view.source.ecologicalYear;
    const targetYear = preview.suggestedTargetYear;
    const years = preview.reviewYears;
    openSkipDialog({ kind: 'review', workResult, what: 'Skip to review', startYear, targetYear, years, sessionId: state.view.sessionId },
      'Skip to Review: Year ' + startYear + ' → Year ' + targetYear + ' (' + plural(years, 'year', 'years') + ')', {
        // Playtest 2026-12-17: one short line and no small print; Cancel or Skip.
        text: 'The woodland moves on ' + plural(years, 'year', 'years') + ', one normal year at a time. If something stops it early, you will be told why.',
        note: '',
        confirm: 'Skip ' + plural(years, 'year', 'years'),
      });
  }

  // ---- Skip confirmation (time-advance safety) ----------------------------------------------------------------------------
  // Skip to Review and Skip N cycles both move the woodland on several years, so each asks first in the native skip dialog.
  // It opens with focus on Cancel; Cancel and Esc (the dialog's cancel event) close it with nothing sent. Only the confirm
  // button sends the skip, and only while the woodland is still at the year the player was shown.
  function openSkipDialog(pending, title, copy) {
    if (hooks.allowLessonTime?.() === false) return;
    state.skipPending = { ...pending, planRevision: state.view.planStateRevision, workRevision: state.view.source.workRevision };
    byId('skip-title').textContent = title;
    byId('skip-text').textContent = (pending.workResult ? pending.workResult + ' ' : '') + copy.text;
    byId('skip-note').textContent = copy.note;
    byId('skip-note').hidden = !copy.note; // Skip to Review has no small print
    byId('skip-confirm').textContent = copy.confirm;
    openDialog(byId('skip-dialog'), byId('skip-cancel'));
    announce('Confirm: ' + title + '. Cancel is selected; press Esc to cancel.');
  }

  export function cancelPendingSkip() {
    const pending = state.skipPending;
    state.skipPending = null;
    const dialog = byId('skip-dialog');
    if (dialog && dialog.open) dialog.close();
    if (pending?.workResult) {
      showAlert([el('p', null, pending.workResult + ' Skip cancelled. No years were skipped.')], null, { tier: 'attention' });
      announce(pending.workResult + ' Skip cancelled. No years were skipped.');
    } else if (pending) announce(pending.what + ' cancelled. Nothing changed.');
  }

  export async function confirmPendingSkip() {
    const pending = state.skipPending;
    state.skipPending = null;
    const dialog = byId('skip-dialog');
    if (dialog && dialog.open) dialog.close();
    if (!pending) return;
    const previous = state.manualAlert;
    const stopped = () => {
      if (pending.workResult) skipStopped(pending.workResult + ' No years were skipped.', previous);
    };
    if (hooks.allowLessonTime?.() === false) return stopped();
    // The woodland must still be the one, and at the year, the player was shown; otherwise ask again with the new target.
    if (!state.view || state.view.sessionId !== pending.sessionId || state.view.source.ecologicalYear !== pending.startYear ||
        state.view.planStateRevision !== pending.planRevision || state.view.source.workRevision !== pending.workRevision) {
      if (pending.kind === 'cycles') { showCycleRefusal(pending.cycles, 'InvalidTargetYear'); return stopped(); }
      showAlert([el('p', { class: 'alert-title' }, 'Could not skip to review'),
        el('p', null, 'The woodland changed after the skip was offered. Open the time menu again to see the new review year.'),
        el('p', null, label('MultiNothingChanged') + '.')]);
      return stopped();
    }
    if (hooks.focusMapAfterTimeStep) hooks.focusMapAfterTimeStep();
    const completed = pending.kind === 'cycles'
      ? await runCycleSkip(pending.cycles, pending.targetYear)
      : await runReviewSkip(pending.targetYear);
    if (!completed && pending.workResult) {
      const outcome = state.lock ? ' Check the year before continuing.' : ' The skip was not confirmed. Check the year before continuing.';
      skipStopped(pending.workResult + outcome, previous);
    }
  }

  // Step 2 of Skip to Review (after confirmation): one request; the server steps year by year and reports the year reached.
  async function runReviewSkip(targetYear) {
    if (!state.view || state.inspection || state.busy || state.batch || state.queueRunning || refusedByLock('Skip to review')) return;
    state.busy = true;
    document.documentElement.classList.add('busy');
    const skipOutcome = await call('api/multi/year/skip', { fence: currentFence(), targetYear });
    state.busy = false;
    document.documentElement.classList.remove('busy');

    if (skipOutcome.kind === 'ok') {
      const p = skipOutcome.payload;
      const drafts = await applySkipSuccess(p, 'Skip to review', null);
      if (drafts === null) return;
      announce('Skipped Year ' + p.startYear + ' → Year ' + p.destinationYear + ' (' +
        plural((p.completedYears || []).length, 'year', 'years') + '). ' + reviewStopText(p.stopReason) +
        (drafts ? ' ' + plural(drafts, 'unsent draft choice was', 'unsent draft choices were') + ' cleared.' : ''));
      refreshReviewPreview();
      if (state.historyOpen) loadHistoryIndex(null, false);
      return true;
    } else if (skipOutcome.kind === 'refused') {
      if (isMultiLaneStand()) await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Skip to review');
      else applyPayload(skipOutcome.payload, false);
      if (state.lock) showLockAlert('Refused: Skip to review. Nothing changed.');
      else showRefusal('Skip to review', skipOutcome.payload.refusal);
      refreshReviewPreview();
    } else if (skipOutcome.kind === 'budget') {
      showBudgetExceeded('Skip to review', skipOutcome.budget);
    } else if (skipOutcome.kind === 'guard') {
      showGuardRefusal('Skip to review', skipOutcome.status, skipOutcome.error);
    } else if (skipOutcome.kind === 'locked') {
      showLockAlert('Not sent: Skip to review.');
    } else {
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        'Skip to review: no confirmed result was received. Do not assume that it happened, or that it did not.');
    }
  }

  // Shared by Skip to Review and the multi-cycle skip after the server confirms at least one committed year: clears the
  // page's unsent drafts (the year changed under them), records the summary and shows the History pane. Returns the number
  // of cleared drafts, or null when the follow-up re-read failed (that failure already shows its own alert).
  async function applySkipSuccess(p, what, cycleInfo) {
    clearAlert();
    const drafts = draftTotal();
    state.drafts = {};
    state.draftNotice = null;
    state.batchResult = null;
    state.cellDetail = null;
    state.plantDraft = null;
    state.plantResult = null;
    state.spotDraft = null;
    state.spotResult = null;
    state.lastSkip = {
      startYear: p.startYear,
      destinationYear: p.destinationYear,
      requestedTargetYear: p.requestedTargetYear,
      completedYearsCount: (p.completedYears || []).length,
      stopReason: p.stopReason,
      isObservationPeriod: Boolean(p.isObservationPeriod),
      anchorFellYear: p.anchorFellYear,
      ...(cycleInfo || {}),
    };
    if (isMultiLaneStand() || (p.view && p.view.areas && p.view.areas.length >= 3)) {
      const frame = await refreshMultiStandFrame(state.areaId, state.singleLaneMode, what);
      if (frame.kind !== 'ok') return null;
    } else {
      applyPayload(p, false);
    }
    showPane('history');
    // Time-advance safety: after a completed skip, keyboard focus goes to the stand map (never a time button).
    if (hooks.focusMapAfterTimeStep) hooks.focusMapAfterTimeStep();
    else byId('year-heading').focus();
    return drafts;
  }

  // ---- Multi-cycle skip (2 cycles = 8 years, 3 cycles = 12 years) ------------------------------------------------------
  // A "cycle" is the game's 4-year review interval, not a silvicultural thinning cycle. The server steps the woodland one
  // normal year at a time (the same year as Advance Year) and pauses after the last finished year if anything stops it.
  const CYCLE_CHOICES = [2, 3];
  // The 12-year choice keeps its original Year 20 unlock in guided play.
  export const MULTI_CYCLE_GUIDED_UNLOCK_YEAR = 20;
  const CYCLE_HONESTY_NOTE = 'A cycle here is the game\'s 4-year review interval, not a completed thinning cycle.';
  const CYCLE_READY_SUB = 'One year at a time · asks before it starts';
  // Plain-English reasons for every way the engine can stop a skip. There is no separate "major event" stop: storms,
  // mast years and deaths happen inside the normal years and are reported in History.
  const CYCLE_STOP_TEXT = Object.freeze({
    ReachedReviewYear: (year) => 'Reached Year ' + year + ' as planned.',
    WorkPlanOpen: () => 'The Work Plan still has work waiting to be approved or carried out. Carry it out, cancel it or remove it first.',
    InvalidTargetYear: () => 'That skip no longer matches the woodland\'s current year. Open the time menu again to see the new target year.',
    StandCannotAdvance: () => 'No living trees or young regrowth are left in any rack, so there is nothing left to grow.',
    CancelledBetweenYears: (year) => 'The skip was interrupted between years. Year ' + year + ' was the last year to finish.',
    AnnualStepRefused: (year) => 'The next year could not be run, so the skip paused safely after Year ' + year + '.',
  });

  function cycleStopText(code, year) {
    return Object.hasOwn(CYCLE_STOP_TEXT, code) ? CYCLE_STOP_TEXT[code](year) : 'The skip stopped after Year ' + year + '.';
  }

  export function multiCycleSkipAvailableFor({ scenarioOneWoodland, year, lessonActive }) {
    return !scenarioOneWoodland || !lessonActive || year >= MULTI_CYCLE_GUIDED_UNLOCK_YEAR;
  }

  export function multiCycleSkipAvailable(cycles = 2) {
    if (!state.view || !state.woodlandChosen) return false;
    const lesson = state.scenarioOneWoodland && hooks.lessonTimeOptions?.();
    if (lesson) {
      return lesson.stage === 4 && lesson.ready &&
        (cycles === 2 || state.view.source.ecologicalYear >= MULTI_CYCLE_GUIDED_UNLOCK_YEAR);
    }
    return multiCycleSkipAvailableFor({
      scenarioOneWoodland: state.scenarioOneWoodland,
      year: state.view.source.ecologicalYear,
      lessonActive: Boolean(loadTutorialProgress().activeLessonId),
    });
  }

  // The annual engine determines whether anything can grow. The preview only guards open work here.
  export function multiCyclePreviewBlocks(preview) {
    return preview?.stopReason === 'WorkPlanOpen';
  }

  function closeTimeMenu() {
    const menu = byId('advance-menu');
    const toggle = byId('advance-more');
    if (menu) menu.hidden = true;
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    // Time-advance safety: focus goes to the stand map, not back onto a time control.
    if (hooks.focusMapAfterTimeStep) hooks.focusMapAfterTimeStep();
    else if (toggle) toggle.focus();
  }

  let cycleControlsWired = false;
  // The time menu's own buttons are wired by the page; these two are wired here, once, the first time they render.
  function wireCycleSkipControls() {
    if (cycleControlsWired) return;
    const toggle = byId('advance-more');
    if (!toggle) return;
    cycleControlsWired = true;
    // Opening the menu re-checks availability, so the guided unlock always reflects the woodland on screen.
    toggle.addEventListener('click', renderCycleSkipControls);
    for (const cycles of CYCLE_CHOICES) {
      const btn = byId('skip-cycles-' + cycles);
      if (btn) btn.addEventListener('click', () => { closeTimeMenu(); onSkipCycles(cycles); });
    }
  }

  export function renderCycleSkipControls() {
    wireCycleSkipControls();
    const year = state.view ? state.view.source.ecologicalYear : null;
    const p = state.reviewPreview;
    const workPlanOpen = p?.currentYear === year && multiCyclePreviewBlocks(p);
    for (const cycles of CYCLE_CHOICES) {
      const btn = byId('skip-cycles-' + cycles);
      const lbl = byId('skip-cycles-' + cycles + '-label');
      const sub = byId('skip-cycles-' + cycles + '-sub');
      if (!btn || !lbl || !sub) continue;
      btn.hidden = !multiCycleSkipAvailable(cycles);
      if (btn.hidden) continue;
      const option = p?.currentYear === year && p.cycleSkips?.find(o => o.cycles === cycles);
      const years = option ? option.years : cycles === 2 ? 8 : 12;
      lbl.textContent = cycleLabel(cycles, years, option?.targetYear);
      sub.textContent = workPlanOpen ? 'Work plan open' : CYCLE_READY_SUB;
      btn.classList.toggle('blocked', workPlanOpen);
      btn.setAttribute('title', (workPlanOpen ? cycleStopText('WorkPlanOpen', year) : 'Moves the woodland on ' + years +
        ' years, one normal year at a time.') + ' ' + CYCLE_HONESTY_NOTE);
    }
  }

  function cycleLabel(cycles, years, targetYear) {
    if (state.scenarioOneWoodland) return 'Skip ' + years + ' years' + (targetYear == null ? '' : ' · to Year ' + targetYear);
    return 'Skip ' + cycles + ' cycles' + (targetYear == null ? ' · ' : ' to Year ' + targetYear + ' — ') + years + ' years';
  }

  function showCycleRefusal(cycles, code) {
    const viewPlanBtn = code === 'WorkPlanOpen' ? el('button', { type: 'button', class: 'secondary small' }, 'Open Work Plan') : null;
    if (viewPlanBtn) viewPlanBtn.addEventListener('click', () => { showPane('plan'); byId('plan-heading').focus(); });
    const year = state.view.source.ecologicalYear;
    showAlert([
      el('p', { class: 'alert-title' }, 'Could not skip ' + cycles + ' cycles'),
      el('p', null, cycleStopText(code, year)),
      el('p', null, label('MultiNothingChanged') + '. The woodland is still at Year ' + year + '.'),
      viewPlanBtn,
    ]);
    announce('Could not skip ' + cycles + ' cycles. ' + cycleStopText(code, year) + ' Nothing changed.');
  }

  // Step 1: re-read the review preview (read-only) so an open Work Plan is reported before anything is offered, then show
  // the target year and ask the player to confirm. Nothing is sent to the engine until they press the confirm button.
  export async function onSkipCycles(cycles, workResult = '') {
    const what = 'Skip ' + cycles + ' cycles';
    if (!CYCLE_CHOICES.includes(cycles) || !multiCycleSkipAvailable(cycles)) return;
    if (!state.view || state.inspection || state.busy || state.batch || state.queueRunning || refusedByLock(what)) return;
    if (hooks.allowLessonTime?.() === false) return;
    state.busy = true;
    document.documentElement.classList.add('busy');
    const previewOutcome = await jsonCall('api/multi/year/preview-review', 'POST', { fence: currentFence() });
    state.busy = false;
    document.documentElement.classList.remove('busy');
    if (previewOutcome.kind !== 'ok' || !previewOutcome.payload) {
      if (previewOutcome.kind === 'refused' && previewOutcome.payload && previewOutcome.payload.refusal) {
        showRefusal(what, previewOutcome.payload.refusal);
        reread(false);
      } else if (previewOutcome.kind === 'guard') {
        showGuardRefusal(what, previewOutcome.status || 400, noticeOf(previewOutcome));
      } else {
        lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
          what + ': no confirmed result was received.');
      }
      return;
    }
    const preview = previewOutcome.payload;
    state.reviewPreview = preview;
    renderSkipControl();
    if (multiCyclePreviewBlocks(preview)) {
      if (!workResult && offerSkipWork({ what, cycles })) return;
      showCycleRefusal(cycles, 'WorkPlanOpen');
      return;
    }

    const startYear = preview.currentYear;
    const option = preview.cycleSkips?.find(o => o.cycles === cycles);
    if (!option) { showCycleRefusal(cycles, 'InvalidTargetYear'); return; }
    const { years, targetYear } = option;
    // Time-advance safety: the confirmation is the shared skip dialog, which opens on Cancel and closes on Esc with nothing sent.
    openSkipDialog({ kind: 'cycles', workResult, what, cycles, startYear, targetYear, years, sessionId: state.view.sessionId },
      cycleLabel(cycles, years, targetYear), state.scenarioOneWoodland ? {
        text: 'The woodland grows one year at a time. Young trees may grow, struggle or die.',
        note: 'If a year cannot run, the skip stops after the last finished year and tells you why.',
        confirm: 'Skip ' + years + ' years',
      } : {
        text: 'The woodland moves on one normal year at a time, exactly as if you pressed Advance Year ' + years +
          ' times: trees grow, shade and undergrowth change, young trees appear or are browsed, and some trees may die.',
        note: 'Nothing is marked, approved, carried out or cancelled for you. If a year cannot run, the skip pauses after the last finished year and tells you why. ' +
          CYCLE_HONESTY_NOTE,
        confirm: 'Skip ' + years + ' years',
      });
  }

  // Step 2 (after confirmation): one request; the server steps year by year and reports the exact year reached.
  async function runCycleSkip(cycles, targetYear) {
    const what = 'Skip ' + cycles + ' cycles';
    if (!state.view || state.inspection || state.busy || state.batch || state.queueRunning || refusedByLock(what)) return;
    state.busy = true;
    document.documentElement.classList.add('busy');
    const skipOutcome = await call('api/multi/year/skip', { fence: currentFence(), targetYear, cycles });
    state.busy = false;
    document.documentElement.classList.remove('busy');

    if (skipOutcome.kind === 'ok') {
      const p = skipOutcome.payload;
      const stepped = (p.completedYears || []).length;
      const reasonText = cycleStopText(p.stopReason, p.destinationYear) + (p.reachedTarget ? '' : ' No work was cancelled.');
      const prefix = state.scenarioOneWoodland ? '' : cycles + ' cycles · ';
      const summaryText = prefix + plural(stepped, 'year', 'years') + ' stepped. ' + reasonText;
      const drafts = await applySkipSuccess(p, what, { cycles, reasonText, summaryText });
      if (drafts === null) return;
      const draftText = drafts ? ' ' + plural(drafts, 'unsent draft choice was', 'unsent draft choices were') + ' cleared.' : '';
      if (p.reachedTarget) {
        announce('Skipped ' + prefix + 'Year ' + p.startYear + ' → Year ' + p.destinationYear + ' (' +
          plural(stepped, 'year', 'years') + '). ' + reasonText + draftText);
      } else {
        // A clean pause: every year up to destinationYear finished normally and nothing after it was run.
        showAlert([
          el('p', { class: 'alert-title' }, 'Skip paused at Year ' + p.destinationYear),
          el('p', null, reasonText),
          el('p', null, 'Year ' + p.startYear + ' → Year ' + p.destinationYear + ': ' + plural(stepped, 'year', 'years') +
            ' finished normally. The planned target was Year ' + p.requestedTargetYear + '.'),
        ]);
        announce('Skip paused at Year ' + p.destinationYear + '. ' + reasonText + draftText);
      }
      refreshReviewPreview();
      if (state.historyOpen) loadHistoryIndex(null, false);
      return true;
    } else if (skipOutcome.kind === 'refused') {
      if (isMultiLaneStand()) await refreshMultiStandFrame(state.areaId, state.singleLaneMode, what);
      else applyPayload(skipOutcome.payload, false);
      const refusal = skipOutcome.payload && skipOutcome.payload.refusal;
      if (state.lock) showLockAlert('Refused: ' + what + '. Nothing changed.');
      else if (refusal && Object.hasOwn(CYCLE_STOP_TEXT, refusal.code)) showCycleRefusal(cycles, refusal.code);
      else if (refusal) showRefusal(what, refusal);
      refreshReviewPreview();
    } else if (skipOutcome.kind === 'budget') {
      showBudgetExceeded(what, skipOutcome.budget);
    } else if (skipOutcome.kind === 'guard') {
      showGuardRefusal(what, skipOutcome.status, skipOutcome.error);
    } else if (skipOutcome.kind === 'locked') {
      showLockAlert('Not sent: ' + what + '.');
    } else {
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        what + ': no confirmed result was received. Do not assume that it happened, or that it did not.');
    }
  }

  export function openHistoryDrawer() {
    if (!state.view) return;
    state.historyOpen = true;
    state.historyTimelineFailedKey = null;
    // CCF-2D-UI-REDESIGN R7: History always opens on the whole-scenario overview.
    state.historyMode = 'overview';
    byId('history-backdrop').hidden = false;
    byId('history-drawer').hidden = false;
    byId('history-open').setAttribute('aria-expanded', 'true');
    byId('history-drawer-title').focus();
    loadHistoryIndex(null, false);
    loadHistoryTimeline();
    if (typeof hooks.flushTutorialPanels === 'function') hooks.flushTutorialPanels();
    if (hooks.renderAll) hooks.renderAll();
  }

  // ---- CCF-2D-UI-REDESIGN R7–R10: graphical History ----------------------------------------------------------------------
  // The chart series comes from one read-only server response (POST api/multi/history/timeline) for the current session and
  // fence. Every number is a recorded value or a server-side aggregate of recorded values; this file only scales them into
  // pixels. A response is dropped if New, Load, Execute, Advance or any plan change happened while it was in flight.
  function timelineKey() {
    const v = state.view;
    return v ? [v.sessionId, v.planStateRevision, v.source.ecologicalYear, v.source.annualRevision, v.source.workRevision].join('|') : null;
  }

  export async function loadHistoryTimeline() {
    const key = timelineKey();
    // A read that failed for this exact key is not repeated on every render; reopening History clears the mark (F-005).
    if (!key || state.lock || state.historyTimelineKey === key || state.historyTimelineFailedKey === key) return;
    const req = ++state.historyTimelineRequest;
    state.historyTimelineKey = key;
    state.historyTimeline = null;
    state.historyTimelineError = null;
    state.historyTimelineLoading = true;
    renderHistoryDrawer();
    let first = null;
    let years = [];
    let startYear = 0;
    for (let page = 0; page < 50; page++) {
      const outcome = await readOnlyPost('api/multi/history/timeline', { fence: currentFence(), startYear, maxYears: 120 });
      if (req !== state.historyTimelineRequest || timelineKey() !== key) return;
      const p = outcome.kind === 'ok' ? outcome.payload : null;
      if (!p || !Array.isArray(p.years) || p.sessionId !== state.view.sessionId) {
        state.historyTimelineError = outcome.refusal ? 'Charts unavailable right now.' : 'Charts unavailable: the local session process did not answer.';
        // Repair 1 (F-005): forget the key so closing and reopening History retries the same reading.
        state.historyTimelineKey = null;
        state.historyTimelineFailedKey = key;
        break;
      }
      first = first || p;
      years = years.concat(p.years);
      if (p.complete || p.nextStartYear === null || p.nextStartYear === undefined) {
        state.historyTimeline = Object.assign({}, first, { years, endYear: p.endYear, complete: true });
        break;
      }
      startYear = p.nextStartYear;
    }
    state.historyTimelineLoading = false;
    renderHistoryDrawer();
  }

  export function showHistoryOverview() {
    state.historyMode = 'overview';
    renderHistoryDrawer();
    const pane = byId('history-detail-pane');
    if (pane) pane.focus();
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(name, attrs, ...children) {
    const node = document.createElementNS(SVG_NS, name);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) node.setAttribute(k, String(v));
    for (const child of children) if (child !== null && child !== undefined) node.append(child);
    return node;
  }
  const r1 = (n) => Math.round(n * 10) / 10;

  // "Nice" axis maximum and step for a value range starting at zero (presentation scaling only).
  function niceScale(max) {
    if (!(max > 0)) return { max: 1, step: 0.5 };
    const raw = max / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
    return { max: Math.ceil(max / step) * step, step };
  }

  // One small inline-SVG line chart over recorded years. series: [{ label, cls, points: [{ year, value }] }], where a point
  // list may hold two points for one year (start of year, then after work) and null values leave a gap.
  function lineChart(spec) {
    const W = 340, H = 150, L = 40, R = 8, T = 10, B = 24;
    const t = state.historyTimeline;
    const y0 = t.startYear, y1 = Math.max(t.endYear, y0 + 1);
    const values = spec.series.flatMap((s) => s.points.map((p) => p.value)).filter((v) => typeof v === 'number');
    const scale = niceScale(values.length ? Math.max(...values) : 0);
    const x = (year) => L + (W - L - R) * (year - y0) / (y1 - y0);
    const y = (value) => T + (H - T - B) * (1 - value / scale.max);
    const nodes = [];
    for (let v = 0; v <= scale.max + 1e-9; v += scale.step) {
      nodes.push(svgEl('line', { class: 'tl-grid', x1: L, x2: W - R, y1: r1(y(v)), y2: r1(y(v)) }),
        svgEl('text', { class: 'tl-tick', x: L - 4, y: r1(y(v)) + 3, 'text-anchor': 'end' }, fixed(v, scale.step < 1 ? 1 : 0)));
    }
    const span = y1 - y0;
    const tickStep = span <= 10 ? 1 : span <= 20 ? 2 : span <= 50 ? 5 : 10;
    for (let yr = y0; yr <= y1; yr += tickStep) {
      nodes.push(svgEl('text', { class: 'tl-tick', x: r1(x(yr)), y: H - 8, 'text-anchor': 'middle' }, String(yr)));
    }
    const colW = (W - L - R) / Math.max(1, span);
    for (const year of t.years) {
      if (year.executedThinning) {
        nodes.push(svgEl('rect', { class: 'tl-thin', x: r1(x(year.year) - Math.min(colW, 10) / 2), y: T, width: r1(Math.min(colW, 10)),
          height: H - T - B }, svgEl('title', null, 'Thinning executed in Year ' + year.year)));
      }
    }
    if (state.historySelectedYear !== null && state.historyMode === 'year') {
      nodes.push(svgEl('line', { class: 'tl-sel', x1: r1(x(state.historySelectedYear)), x2: r1(x(state.historySelectedYear)), y1: T, y2: H - B }));
    }
    nodes.push(svgEl('line', { class: 'tl-axis', x1: L, x2: W - R, y1: H - B, y2: H - B }));
    for (const s of spec.series) {
      let d = '';
      let pen = false;
      for (const p of s.points) {
        if (typeof p.value !== 'number') { pen = false; continue; }
        d += (pen ? ' L ' : ' M ') + r1(x(p.year)) + ' ' + r1(y(p.value));
        pen = true;
      }
      if (d) nodes.push(svgEl('path', { class: 'tl-line ' + s.cls, d: d.trim() }));
      for (const p of s.points) {
        if (typeof p.value === 'number' && p.dot) nodes.push(svgEl('circle', { class: 'tl-dot ' + s.cls, cx: r1(x(p.year)), cy: r1(y(p.value)), r: 2.6 }));
      }
    }
    for (const year of t.years) {
      nodes.push(svgEl('rect', { class: 'tl-hit', x: r1(x(year.year) - colW / 2), y: T, width: r1(colW), height: H - T - B,
        'data-history-year': String(year.year) }, svgEl('title', null, 'Year ' + year.year + ' — open the year breakdown')));
    }
    const svgNode = svgEl('svg', { class: 'tl-svg', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': spec.title + ' by recorded year' }, ...nodes);
    return el('figure', { class: 'tl-chart', 'data-chart': spec.key },
      el('figcaption', null, el('strong', null, spec.title), spec.unit ? el('span', { class: 'tl-unit' }, ' · ' + spec.unit) : null),
      svgNode,
      el('div', { class: 'tl-legend' }, ...spec.series.map((s) => el('span', { class: 'tl-key ' + s.cls }, s.label)),
        t.years.some((yr) => yr.executedThinning) ? el('span', { class: 'tl-key tl-key-thin' }, 'Thinning executed') : null),
      spec.note ? el('p', { class: 'small-note tl-note' }, spec.note) : null);
  }

  // Start-of-year value, then (in a year with executed Fell work) the recorded value right after that work.
  function sawtooth(field) {
    const points = [];
    for (const yr of state.historyTimeline.years) {
      points.push({ year: yr.year, value: yr.start ? yr.start[field] : null, dot: true });
      if (yr.afterWork) points.push({ year: yr.year, value: yr.afterWork[field], dot: true });
    }
    return points;
  }

  function renderOverviewNodes() {
    const t = state.historyTimeline;
    if (!t) {
      return [el('p', { class: 'small-note', 'data-history-overview': 'loading' }, state.historyTimelineError ||
        (state.historyTimelineLoading ? 'Reading the recorded years for the charts…' : 'Charts unavailable.'))];
    }
    const nodes = [el('div', { class: 'history-card-head' },
      el('h3', null, 'Whole woodland · Year ' + t.startYear + ' to Year ' + t.endYear),
      el('div', { class: 'history-pills' }, provPill('RECORDED'), provPill('DERIVED')))];
    if (t.years.length <= 1 && !t.years.some((yr) => yr.executedThinning)) {
      nodes.push(el('p', { class: 'small-note', 'data-history-empty': 'true' },
        'Only the starting year is recorded so far. Execute a Work Plan or advance a year to build the history.'));
    }
    const charts = [
      lineChart({ key: 'basal', title: 'Basal area', unit: 'm²/ha (whole woodland)', series: [{ label: 'Recorded basal area', cls: 's1', points: sawtooth('basalAreaM2PerHa') }] }),
      lineChart({ key: 'qmd', title: 'Mean DBH', unit: 'cm', series: [{ label: 'Recorded Mean DBH', cls: 's2', points: sawtooth('quadraticMeanDbhCm') }],
        note: t.diameterMetricNote?.replace(/quadratic mean DBH/gi, 'Mean DBH') }),
      lineChart({ key: 'living', title: 'Living stems', unit: 'trees', series: [{ label: 'Recorded living stems', cls: 's3', points: sawtooth('livingCount') }] }),
    ];
    if (t.years.some((yr) => typeof yr.regenerationAbundance === 'number')) {
      charts.push(lineChart({ key: 'regen', title: 'Natural regeneration', unit: 'abundance index', note: t.regenerationLabel,
        series: [{ label: 'Recorded abundance', cls: 's4', points: t.years.map((yr) => ({ year: yr.year, value: yr.regenerationAbundance, dot: true })) }] }));
    } else {
      charts.push(el('figure', { class: 'tl-chart tl-chart-empty', 'data-chart': 'regen' },
        el('figcaption', null, el('strong', null, 'Natural regeneration')), provPill('NOT RECORDED'),
        el('p', { class: 'small-note' }, 'This woodland records no natural regeneration accounts.')));
    }
    charts.push(lineChart({ key: 'removals', title: 'Felled stems and natural deaths', unit: 'cumulative count', series: [
      { label: 'Felled (recorded work)', cls: 's5', points: t.years.map((yr) => ({ year: yr.year, value: yr.cumulativeFelledStems })) },
      { label: 'Natural deaths (recorded)', cls: 's6', points: t.years.map((yr) => ({ year: yr.year, value: yr.cumulativeNaturalDeaths })) },
    ] }));
    if (t.economyActive) {
      const last = [...t.years].reverse().find((yr) => yr.economy);
      charts.push(lineChart({ key: 'timber', title: 'Timber from felling', unit: 'm³, cumulative (recorded settlements)', series: [
        { label: 'Sold', cls: 's1', points: t.years.map((yr) => ({ year: yr.year, value: yr.economy ? yr.economy.cumulativeSoldVolumeM3 : null })) },
        { label: 'Left as deadwood', cls: 's6', points: t.years.map((yr) => ({ year: yr.year, value: yr.economy ? yr.economy.cumulativeDeadwoodVolumeM3 : null })) },
      ], note: last ? 'Recorded timber income to date: ' + last.economy.cumulativeTimberRevenueDisplay +
        (last.economy.closingCashDisplay ? ' · cash at Year ' + last.year + ': ' + last.economy.closingCashDisplay : '') : null }));
    } else if (scopeShowsMoney()) {
      // Demo 1 (pure forestry) shows no money card at all; later scenarios keep the honest NOT RECORDED card.
      charts.push(el('figure', { class: 'tl-chart tl-chart-empty', 'data-chart': 'timber' },
        el('figcaption', null, el('strong', null, 'Timber and money')), provPill('NOT RECORDED'),
        el('p', { class: 'small-note' }, 'Money is Off: timber sales, income and cash are not recorded (never shown as €0).')));
    }
    nodes.push(el('div', { class: 'tl-overview' }, ...charts));
    const deadwood = t.currentDeadwood;
    nodes.push(el('p', { class: 'small-note tl-foot' },
      deadwood ? el('span', null, provPill(deadwood.provenance || 'CURRENT'), ' Deadwood now (Year ' + deadwood.asOfYear + '): ' +
        plural(deadwood.count, 'record', 'records') + (typeof deadwood.volumeM3 === 'number' ? ' · ' + fixed(deadwood.volumeM3, 2) + ' m³' : '') + '. ') : null,
      // Repair 2: the server's deadwood note talks about Money On; Demo 1 shows the whole-woodland note only.
      (scopeShowsMoney() ? t.deadwoodNote + ' ' : '') + t.wholeWoodlandNote?.replace(/quadratic mean DBH/gi, 'Mean DBH')));
    nodes.push(el('p', { class: 'small-note' }, 'Select a year in the list or click a chart to see that year. Thinning marks show executed Fell work only, not pending or approved plans.'));
    return nodes;
  }

  // R10: horizontal paired bars for one metric. bars: [{ label, value, cls }]; a null value is drawn as "Not recorded".
  // The page CSP (style-src 'self') refuses style attributes, so bar widths are set through the CSSOM.
  function barNode(cls, percent) {
    const node = el('span', { class: 'yr-bar ' + cls });
    node.style.width = percent + '%';
    return node;
  }
  function pairedBars(title, unit, bars, digits) {
    const max = Math.max(0, ...bars.map((b) => (typeof b.value === 'number' ? b.value : 0)));
    return el('div', { class: 'yr-bars' }, el('h4', null, title + (unit ? ' (' + unit + ')' : '')),
      ...bars.map((b) => el('div', { class: 'yr-bar-row' },
        el('span', { class: 'yr-bar-label' }, b.label),
        el('span', { class: 'yr-bar-track' }, typeof b.value === 'number' ? barNode(b.cls, max > 0 ? r1(100 * b.value / max) : 0) : null),
        el('span', { class: 'yr-bar-value' }, typeof b.value === 'number' ? fixed(b.value, digits) : 'Not recorded'))));
  }

  function renderYearBreakdown(d) {
    const t = state.historyTimeline;
    const Y = d.workYear;
    const yr = t ? t.years.find((row) => row.year === Y) : null;
    const next = t ? t.years.find((row) => row.year === Y + 1) : null;
    const parts = [el('div', { class: 'history-card-head' },
      el('h3', null, 'Year ' + Y + ' at a glance'),
      el('div', { class: 'history-pills' }, provPill('RECORDED'), provPill('DERIVED')))];
    if (!yr) {
      parts.push(el('p', { class: 'small-note' }, state.historyTimelineError || 'Chart values for this year are still loading.'));
      return el('section', { class: 'history-card history-year-graph', 'data-history-section': 'year-graph' }, ...parts);
    }
    const bar = (field) => [
      { label: 'Start of Year ' + Y, value: yr.start ? yr.start[field] : null, cls: 'b-start' },
      ...(yr.afterWork ? [{ label: 'After work, Year ' + Y, value: yr.afterWork[field], cls: 'b-work' }] : []),
      { label: 'Observed Year ' + (Y + 1), value: next && next.start ? next.start[field] : null, cls: 'b-obs' },
    ];
    parts.push(el('p', { class: 'small-note' }, 'Work Executed in Year ' + Y + ' is recorded when Execute runs; the ecological outcome is observed in Year ' +
      (Y + 1) + ', after the annual step.' + (yr.executedThinning ? '' : ' No Fell work was executed in Year ' + Y + '.')));
    if (!next) parts.push(el('p', { class: 'warning', 'data-observed-missing': 'true' }, 'Observed Year ' + (Y + 1) + ' has not happened yet — advance the year to record it.'));
    parts.push(el('div', { class: 'yr-grid' },
      pairedBars('Basal area', 'm²/ha', bar('basalAreaM2PerHa'), 2),
      pairedBars('Living stems', 'trees', bar('livingCount'), 0),
      pairedBars('Mean DBH', 'cm', bar('quadraticMeanDbhCm'), 1)));
    const counts = yr.executedActions || {};
    const facts = [
      ['Work executed in Year ' + Y, formatActionSummary(counts)],
      ['Natural deaths, Year ' + Y + ' → ' + (Y + 1), next && typeof next.naturalDeaths === 'number' ? String(next.naturalDeaths) : 'Not recorded yet'],
    ];
    if (t.economyActive) {
      const eh = state.historyEconomyDetail;
      facts.push(['Timber income credited, Year ' + Y, eh && eh.year === Y ? eh.totalTimberRevenueDisplay : 'Loading…']);
      facts.push(['Net cash, Year ' + Y, eh && eh.year === Y ? eh.netCashDeltaDisplay : 'Loading…']);
    } else if (scopeShowsMoney()) {
      // Repair 2: Demo 1 (pure forestry) has no money row at all.
      facts.push(['Timber and cash', 'Not recorded (Money Off)']);
    }
    parts.push(el('dl', { class: 'yr-facts' }, ...facts.map(([k, v]) => el('div', null, el('dt', null, k), el('dd', null, v)))));
    const out = d.annualOutcomeNextYear;
    if (out && Array.isArray(out.areas) && out.areas.length > 1) {
      parts.push(el('div', { class: 'yr-grid yr-racks' }, ...out.areas.map((a) => pairedBars(areaShort(a.areaId) + ' basal area', 'm²/ha', [
        { label: 'Before the annual step', value: a.before.basalAreaM2PerHa, cls: 'b-work' },
        { label: 'Observed Year ' + out.yearAfter, value: a.after.basalAreaM2PerHa, cls: 'b-obs' },
      ], 2))));
    }
    parts.push(el('p', { class: 'non-causal-box small-note' }, (d.laterObservedComparison && d.laterObservedComparison.nonCausalStatement) ||
      'Observed changes reflect natural growth, competition and mortality alongside recorded management — not a single cause.'));
    return el('section', { class: 'history-card history-year-graph', 'data-history-section': 'year-graph' }, ...parts);
  }

  export function closeHistoryDrawer(returnToOpener) {
    if (!state.historyOpen) return false;
    state.historyOpen = false;
    hooks.renderWalk?.();
    byId('history-backdrop').hidden = true;
    byId('history-drawer').hidden = true;
    byId('history-open').setAttribute('aria-expanded', 'false');
    if (returnToOpener) {
      const opener = byId('history-open');
      if (opener && opener.isConnected && !opener.disabled) opener.focus();
    }
    announce('Closed History drawer. Draft Fell ticks preserved.');
    return true;
  }

  export async function loadHistoryIndex(beforeYear, append) {
    if (!state.view) return;
    const req = ++state.historyRequest;
    state.historyLoading = true;
    state.historyError = null;
    if (!append) {
      state.historyDetailRequest++;
      state.historyDetailLoading = false;
      state.historyItems = [];
      state.historyNextCursor = null;
      state.historySelectedYear = null;
      state.historyDetail = null;
      state.historyEconomyDetail = null;
      state.historyEconomyError = null;
    }
    renderHistoryDrawer();
    const qs = beforeYear === null || beforeYear === undefined
      ? 'api/multi/history/index?pageSize=10'
      : 'api/multi/history/index?pageSize=10&beforeYear=' + encodeURIComponent(String(beforeYear));
    const outcome = await jsonCall(qs, 'GET');
    if (req !== state.historyRequest) return;
    state.historyLoading = false;
    if (outcome.kind === 'ok' && outcome.payload && Array.isArray(outcome.payload.items)) {
      const incoming = outcome.payload.items;
      if (append) {
        const seen = new Set(state.historyItems.map((item) => item.year));
        state.historyItems = state.historyItems.concat(incoming.filter((item) => !seen.has(item.year)));
      } else {
        state.historyItems = incoming;
      }
      state.historyNextCursor = outcome.payload.nextCursorBeforeYear === undefined ? null : outcome.payload.nextCursorBeforeYear;
      state.historyTotalRecorded = outcome.payload.totalRecordedYears || 0;
      state.historyError = null;
    } else {
      const notice = noticeOf(outcome);
      state.historyError = 'Could not load history index: ' + notice.message;
    }
    renderHistoryDrawer();
  }

  export async function loadHistoryYear(year) {
    if (!state.view || state.lock) return;
    state.historyMode = 'year';
    const req = ++state.historyDetailRequest;
    const reqSession = state.view.sessionId;
    state.historySelectedYear = year;
    state.historyDetailLoading = true;
    state.historyDetail = null;
    state.historyError = null;
    state.historyEconomyDetail = null;
    state.historyEconomyError = null;
    renderHistoryDrawer();
    const fence = currentFence();
    const econEnabled = isEconomyEnabled();
    const calls = [jsonCall('api/multi/history/year', 'POST', { fence, year: Number(year) })];
    if (econEnabled) calls.push(jsonCall('api/multi/economy/history/year', 'POST', { fence, year: Number(year) }));
    const [outcome, econOutcome] = await Promise.all(calls);
    if (req !== state.historyDetailRequest || !state.view || state.view.sessionId !== reqSession) return;
    state.historyDetailLoading = false;
    if (outcome.kind === 'ok' && outcome.payload && typeof outcome.payload.workYear === 'number') {
      state.historyDetail = outcome.payload;
      state.historyError = null;
      if (econEnabled && econOutcome) {
        if (econOutcome.kind === 'ok' && econOutcome.payload && typeof econOutcome.payload.year === 'number') {
          state.historyEconomyDetail = econOutcome.payload;
        } else {
          const eNotice = noticeOf(econOutcome);
          state.historyEconomyError = 'Financial ledger unavailable: ' + eNotice.message;
        }
      }
    } else {
      const notice = noticeOf(outcome);
      state.historyError = 'History year ' + year + ' refused: ' + notice.message;
      state.historyDetail = null;
    }
    renderHistoryDrawer();
  }

  function formatActionSummary(counts) {
    if (!counts) return 'No work';
    const parts = [];
    if (counts.fell > 0) parts.push(counts.fell + ' Fell');
    if (counts.prune > 0) parts.push(counts.prune + ' Prune');
    if (counts.clearUndergrowth > 0) parts.push(counts.clearUndergrowth + ' Clear');
    if (counts.plant > 0) parts.push(counts.plant + ' Plant');
    if (counts.shelter > 0) parts.push(counts.shelter + ' Shelter');
    if (counts.spotClear > 0) parts.push(counts.spotClear + ' Spot');
    if (counts.salvage > 0) parts.push(counts.salvage + ' Salvage');
    return parts.length > 0 ? parts.join(' · ') : 'No work';
  }

  export function renderHistoryDrawer() {
    if (!state.historyOpen) return;
    byId('history-drawer-count').textContent = plural(state.historyTotalRecorded, 'recorded year', 'recorded years');
    const status = byId('history-drawer-status');
    status.textContent = state.historyError || (state.historyLoading ? 'Loading recorded years…' :
      state.historyDetailLoading ? 'Reading Year ' + state.historySelectedYear + ' detail…' : '');

    const list = byId('history-year-list');
    if (state.historyItems.length === 0) {
      list.replaceChildren(el('li', { class: 'small-note' }, state.historyLoading
        ? 'Loading…'
        : 'No recorded work or completed annual years yet. Execute a Work Plan or advance a year to start history.'));
    } else {
      list.replaceChildren(...state.historyItems.map((entry) => {
        const selected = state.historySelectedYear === entry.year;
        const stemsNote = entry.hasAnnualOutcome && entry.liveStemsEndOfYear !== null && entry.liveStemsEndOfYear !== undefined
          ? 'End stems: ' + entry.liveStemsEndOfYear
          : 'No annual step ending in Yr ' + entry.year;
        const nextNote = entry.hasObservedOutcomeNextYear ? ' · Obs. Yr ' + (entry.year + 1) : '';
        return el('li', null, el('button', {
          type: 'button',
          class: 'history-year-btn',
          'data-history-year': String(entry.year),
          'aria-current': selected ? 'true' : null,
        },
          el('span', { class: 'history-year-row-top' },
            el('span', null, 'Year ' + entry.year),
            el('span', { class: 'tag' }, entry.hasExecutedWork ? 'Work' : 'Quiet')),
          el('span', { class: 'history-year-row-sub' }, formatActionSummary(entry.executedActionCounts)),
          el('span', { class: 'history-year-row-sub' }, stemsNote + nextNote)));
      }));
    }

    byId('history-index-foot').textContent = state.historyTotalRecorded > 0
      ? 'Showing ' + state.historyItems.length + ' of ' + state.historyTotalRecorded + ' recorded years (newest first).'
      : '';
    const loadOlder = byId('history-load-older');
    loadOlder.hidden = state.historyNextCursor === null || state.historyNextCursor === undefined;
    loadOlder.disabled = state.historyLoading;

    // R8: a view change while History is open (Execute, Advance, plan edits) re-reads the chart series for the new state.
    if (state.historyTimelineKey !== timelineKey()) loadHistoryTimeline();
    const overviewBtn = byId('history-overview-btn');
    if (overviewBtn) overviewBtn.setAttribute('aria-pressed', String(state.historyMode !== 'year'));
    const detailPane = byId('history-detail-pane');
    detailPane.setAttribute('data-history-mode', state.historyMode === 'year' ? 'year' : 'overview');
    if (state.historyMode !== 'year') {
      detailPane.replaceChildren(...renderOverviewNodes());
      return;
    }
    const back = el('p', { class: 'history-back-row' }, el('button', { type: 'button', class: 'secondary small history-back',
      'data-history-overview': 'true' }, '← Overview'));
    if (state.historyDetailLoading) {
      detailPane.replaceChildren(back, el('p', { class: 'small-note' }, 'Loading Decision → Outcome detail for Year ' + state.historySelectedYear + '…'));
      return;
    }
    if (!state.historyDetail) {
      detailPane.replaceChildren(back, el('p', { class: 'small-note' }, state.historyError
        ? state.historyError
        : 'Select a recorded year on the left to inspect Work Executed (Year Y) vs Observed Outcome (Year Y+1).'));
      return;
    }
    detailPane.replaceChildren(back, renderYearBreakdown(state.historyDetail),
      el('details', { class: 'more history-full-detail' },
        el('summary', null, 'Detailed records, action lists and provenance for Year ' + state.historyDetail.workYear),
        ...renderHistoryDetailNodes(state.historyDetail)));
  }

  function renderHistoryDetailNodes(d) {
    const cards = [];

    // 1. Work Executed (WorkYear = Y) — clearly separated from Observed Outcome (Year Y + 1).
    const workParts = [
      el('div', { class: 'history-card-head' },
        el('h3', null, 'Work Executed — Year ' + d.workYear),
        el('div', { class: 'history-pills' }, provPill(d.workProvenance || 'RECORDED'))),
      el('p', { class: 'small-note' }, '2D timing: Execute commits inside WorkYear ' + d.workYear + ' without advancing the calendar; ecological response appears in Observed Year ' + d.observedYear + '.'),
    ];
    const wc = d.totalWorkCounts || {};
    const totalActions = (wc.fell || 0) + (wc.prune || 0) + (wc.clearUndergrowth || 0) + (wc.plant || 0) + (wc.shelter || 0) + (wc.spotClear || 0) + (wc.salvage || 0);
    if (totalActions === 0) {
      workParts.push(el('p', { class: 'small-note' }, 'No work executed in Year ' + d.workYear + '.'));
    } else {
      workParts.push(el('p', null, 'Total executed in Year ' + d.workYear + ': ', el('strong', null, formatActionSummary(wc))));
      const workRows = [];
      for (const area of (d.workByArea || [])) {
        for (const grp of (area.actionGroups || [])) {
          const ids = (grp.treeIds && grp.treeIds.length ? grp.treeIds.map(treeLabel) : [])
            .concat((grp.cells || []).map((c) => '(' + c.column + ',' + c.row + ')'))
            .concat(grp.juvenileIds || [])
            .concat(grp.shelterIds || [])
            .concat(grp.patchIds || [])
            .concat(grp.orderIds || []);
          workRows.push([areaShort(area.areaId), grp.actionType, String(grp.count), ids.join(', ') || '–']);
        }
      }
      if (workRows.length > 0) {
        workParts.push(table('Work executed in Year ' + d.workYear, ['Rack', 'Action', 'Count', 'Recorded IDs / cells'], workRows));
      }
    }
    if (d.windthrowSalvage) {
      workParts.push(el('p', { class: 'small-note' }, 'Windthrow salvage · ' +
        d.windthrowSalvage.sold + ' sold · ' + d.windthrowSalvage.kept + ' kept for use.'));
    }
    if (d.plantedWorkFollowUp && d.plantedWorkFollowUp.length > 0) {
      workParts.push(el('div', { class: 'history-card-head' },
        el('h4', null, 'Planted juvenile follow-up (planted in Year ' + d.workYear + ')'),
        provPill('RECONSTRUCTED')));
      workParts.push(table('Reconstructed planted juvenile follow-up', ['Juvenile', 'Rack', 'Species', 'Current status'],
        d.plantedWorkFollowUp.map((f) => [
          f.juvenileId,
          areaShort(f.areaId),
          speciesLabel(f.speciesId),
          f.promotedTreeId ? 'Promoted → ' + f.promotedTreeId
            : f.currentlyActive ? 'Alive (active juvenile)'
              : 'Dead (Yr ' + f.deathYear + (f.deathCause ? ', ' + f.deathCause : '') + ')',
        ])));
    }
    cards.push(el('section', { class: 'history-card history-card-work', 'data-history-section': 'work-executed' }, ...workParts));

    // 2. Observed Outcome (ObservedYear = Y + 1) — clearly separated from Work Executed (Year Y).
    const outParts = [
      el('div', { class: 'history-card-head' },
        el('h3', null, 'Observed Outcome — Year ' + d.workYear + ' → Year ' + d.observedYear),
        el('div', { class: 'history-pills' }, provPill((d.annualOutcomeNextYear && d.annualOutcomeNextYear.provenance) || 'RECORDED'))),
    ];
    if (!d.annualOutcomeNextYear) {
      outParts.push(el('p', { class: 'small-note' }, 'Observed Year ' + d.observedYear + ' transition (' + d.workYear + ' → ' + d.observedYear + ') has not been completed yet.'));
    } else {
      const out = d.annualOutcomeNextYear;
      outParts.push(el('p', { class: 'small-note' }, 'Annual revision ' + out.annualRevisionAfter + ' · work revision ' + out.workRevision +
        (out.cancelledUnexecutedWork ? ' · unexecuted work cancelled by consent at zero Fell.' : '.')));
      outParts.push(table('Observed ecological outcome (Year ' + out.yearBefore + ' → Year ' + out.yearAfter + ')',
        ['Rack', 'Living stems', 'Basal area (m²/ha)', 'Natural deaths', 'Old-age deaths', 'Mean bramble / bracken / light'],
        (out.areas || []).map((a) => [
          areaShort(a.areaId),
          a.before.livingCount + ' → ' + a.after.livingCount,
          fixed(a.before.basalAreaM2PerHa, 2) + ' → ' + fixed(a.after.basalAreaM2PerHa, 2),
          a.noLivingStems ? 'no living stems' : String(a.naturalDeathCount),
          a.noLivingStems ? '–' : (a.oldAgeDeathCount || 0) + (a.oldAgeDeathTreeIds && a.oldAgeDeathTreeIds.length
            ? ' (' + a.oldAgeDeathTreeIds.join(', ') + ')' : ''),
          (a.meanBramble !== null && a.meanBramble !== undefined ? pct1(a.meanBramble) : '–') + ' / ' +
          (a.meanBracken !== null && a.meanBracken !== undefined ? pct1(a.meanBracken) : '–') + ' / ' +
          (a.meanRegenStepLightIndex !== null && a.meanRegenStepLightIndex !== undefined ? lightIndexText(a.meanRegenStepLightIndex) : '–'),
        ])));
      if ((out.areas || []).some((a) => (a.oldAgeDeathCount || 0) > 0)) {
        outParts.push(el('p', { class: 'small-note' }, 'Old-age deaths are natural biological deaths: the tree died of old age, ' +
          'was not felled, and yielded no timber. It enters the deadwood record at its stem position.'));
      }
      const regenRows = [];
      for (const a of (out.areas || [])) {
        for (const r of (a.naturalRegeneration || [])) {
          if (r.startingAbundance > 0 || r.endingAbundance > 0 || r.promotionsCount > 0) {
            regenRows.push([areaShort(a.areaId), speciesLabel(r.speciesId), fixed(r.startingAbundance, 3) + ' → ' + fixed(r.endingAbundance, 3), String(r.promotionsCount)]);
          }
        }
      }
      if (regenRows.length > 0) {
        outParts.push(table('Natural regeneration accounts (Observed Year ' + out.yearAfter + ')', ['Rack', 'Species', 'Occupancy', 'Promotions'], regenRows));
      }
      if (out.wholeWoodlandPlantedAccounts && out.wholeWoodlandPlantedAccounts.length > 0) {
        outParts.push(el('div', { class: 'history-card-head' },
          el('h4', null, 'Planted juvenile accounts (Whole-woodland scope)'),
          el('div', { class: 'history-pills' }, provPill('RECORDED'), provPill('NOT RECORDED'))));
        outParts.push(table('Planting totals for the whole woodland',
          ['Species', 'Scope', 'Start', 'Remaining', 'Promoted', 'Deaths (veg/light/browse)'],
          out.wholeWoodlandPlantedAccounts.map((p) => [
            speciesLabel(p.speciesId),
            p.scope,
            String(p.starting),
            String(p.remaining),
            String(p.promoted),
            p.vegetationDeaths + ' / ' + p.lightDeaths + ' / ' + p.browseDeaths,
          ])));
        outParts.push(el('p', { class: 'small-note' }, provPill('NOT RECORDED'), ' ', HISTORY_DISCLOSURES.PerAreaPlantedAccountSplits[1]));
      }
    }
    if (d.annualRecordEndingInYear) {
      const endRec = d.annualRecordEndingInYear;
      outParts.push(el('details', { class: 'more' },
        el('summary', null, 'Earlier annual transition closing at Year ' + endRec.yearAfter + ' (' + endRec.yearBefore + ' → ' + endRec.yearAfter + ')'),
        table('Annual transition ' + endRec.yearBefore + ' → ' + endRec.yearAfter, ['Rack', 'Living stems', 'Basal area (m²/ha)', 'Natural deaths', 'Old-age deaths'],
          (endRec.areas || []).map((a) => [areaShort(a.areaId), a.before.livingCount + ' → ' + a.after.livingCount,
            fixed(a.before.basalAreaM2PerHa, 2) + ' → ' + fixed(a.after.basalAreaM2PerHa, 2), String(a.naturalDeathCount),
            a.noLivingStems ? '–' : String(a.oldAgeDeathCount || 0)]))));
    }
    cards.push(el('section', { class: 'history-card history-card-outcome', 'data-history-section': 'observed-outcome' }, ...outParts));

    const recordedNatural = [d.annualRecordEndingInYear, d.annualOutcomeNextYear]
      .filter((outcome) => outcome?.naturalProcesses);
    if (recordedNatural.length) {
      const rows = [];
      for (const outcome of recordedNatural) {
        const { storm, oakMast } = outcome.naturalProcesses;
        if (storm) rows.push([String(outcome.yearAfter), 'Windstorm',
          ['Low', 'Medium', 'High'][storm.severityLevel] + ' severity · blew towards ' + (Math.round(storm.directionDegrees) % 360) +
          '° · ' + storm.fallenStems + ' fallen stems']);
        if (oakMast) rows.push([String(outcome.yearAfter), 'Oak mast',
          oakMast.onMapDiverted + ' local diverted · ' + oakMast.onMapDelivered + ' local delivered · ' +
          oakMast.nearbyDelivered + ' nearby delivered · ' + (oakMast.onMapDiverted - oakMast.onMapDelivered + oakMast.nearbyExported) + ' exported']);
      }
      cards.push(el('section', { class: 'history-card', 'data-history-section': 'natural-processes' },
        el('h3', null, 'Windstorms and oak mast'),
        table('Woodland events', ['Year', 'Event', 'Outcome'], rows)));
    }

    // 2b. Scots pine year (Part 2, Forest Maker woodlands with Scots pine state): the Core annual account.
    const pine = scotsPineEcology();
    const pineYear = pine ? pine.accounts.find((a) => a.yearAfter === d.observedYear) : null;
    if (pineYear) {
      cards.push(el('section', { class: 'history-card', 'data-history-section': 'scots-pine-year' },
        el('div', { class: 'history-card-head' },
          el('h3', null, 'Scots pine — Year ' + pineYear.yearBefore + ' → ' + pineYear.yearAfter),
          el('div', { class: 'history-pills' }, provPill('RECORDED'))),
        el('p', { class: 'small-note' }, 'Site: ' + pine.site.wholeStandLabel + ' · ' + (pineYear.goodSeedYear ? 'good' : 'poor') + ' seed year · ' +
          pineYear.matureSeedTrees + ' mature local seed trees'),
        table('Scots pine annual account', ['Recruited (eligible gaps)', 'Establishment deaths', 'Juvenile deaths', 'Promoted', 'Adults growing / outside domain'],
          [[pineYear.recruited + ' (' + pineYear.eligibleCells + ')', String(pineYear.establishmentDeaths), String(pineYear.juvenileDeaths),
            String(pineYear.promoted), pineYear.adultsGrowing + ' / ' + pineYear.adultsOutsideDomain]])));
    }

    // 3. Later Observed Comparison (CURRENT + DERIVED + non-causal note, no weather mention)
    if (d.laterObservedComparison) {
      const cmp = d.laterObservedComparison;
      const cmpParts = [
        el('div', { class: 'history-card-head' },
          el('h3', null, 'Later Observed Comparison (as of Year ' + cmp.asOfEcologicalYear + ')'),
          el('div', { class: 'history-pills' }, provPill(cmp.currentProvenance || 'CURRENT'), provPill(cmp.deltaProvenance || 'DERIVED'))),
        el('p', { class: 'non-causal-box', 'data-non-causal': 'true' }, cmp.nonCausalStatement),
        table('Current stand vs Observed Year ' + d.observedYear,
          ['Rack', 'Living trees now', 'Change in living trees', 'Current BA m²/ha', 'BA delta', 'Deadwood logs', 'Planted (act/prom/dead)'],
          (cmp.areas || []).map((a) => [
            areaShort(a.areaId),
            String(a.currentLiveStems),
            a.liveStemDeltaSinceObservedYear === null || a.liveStemDeltaSinceObservedYear === undefined ? '–'
              : (a.liveStemDeltaSinceObservedYear >= 0 ? '+' : '') + a.liveStemDeltaSinceObservedYear,
            a.currentBasalAreaM2PerHa === null || a.currentBasalAreaM2PerHa === undefined ? '–' : fixed(a.currentBasalAreaM2PerHa, 2),
            a.basalAreaM2PerHaDeltaSinceObservedYear === null || a.basalAreaM2PerHaDeltaSinceObservedYear === undefined ? '–'
              : (a.basalAreaM2PerHaDeltaSinceObservedYear >= 0 ? '+' : '') + fixed(a.basalAreaM2PerHaDeltaSinceObservedYear, 2),
            a.currentDeadwoodCount === null || a.currentDeadwoodCount === undefined ? '–' : String(a.currentDeadwoodCount),
            a.plantedJuvenilesAliveActive === null || a.plantedJuvenilesAliveActive === undefined ? '–'
              : a.plantedJuvenilesAliveActive + ' / ' + a.plantedJuvenilesPromoted + ' / ' + a.plantedJuvenilesDead,
          ])),
        el('p', { class: 'small-note' }, provPill('SESSION-ONLY'), ' Canopy cover and simulated light are available on the current map. History does not store them for past years.'),
      ];
      cards.push(el('section', { class: 'history-card history-card-current', 'data-history-section': 'later-comparison' }, ...cmpParts));
    }

    // 3b. Recorded Financial Ledger (folded into the SAME History drawer ONLY when Money is On; untouched when Off).
    if (isEconomyEnabled()) {
      const eh = state.historyEconomyDetail;
      if (eh && eh.year === d.workYear && eh.economyActive) {
        const spRetained = Array.isArray(eh.retainedTimberBySpecies) && eh.retainedTimberBySpecies.length > 0
          ? ' (' + eh.retainedTimberBySpecies.map((sp) => sp.speciesLabel + ': ' + sp.volumeDisplay).join(', ') + ')'
          : '';
        const finParts = [
          el('div', { class: 'history-card-head' },
            el('h3', null, 'Financial Ledger — Year ' + eh.year),
            el('div', { class: 'history-pills' }, provPill(eh.provenanceLabel || 'RECORDED'))),
          table('Year ' + eh.year + ' financial summary', ['Metric', 'Value'], [
            ['Opening cash', eh.openingCashDisplay],
            ['Closing cash', eh.closingCashDisplay],
            ['External costs paid', eh.totalExternalCostDisplay],
            ['Timber revenue credited', eh.totalTimberRevenueDisplay],
            ['Net cash delta', eh.netCashDeltaDisplay],
            ['Retained timber added', (eh.retainedTimberAddedDisplay || '0.000 m³') + spRetained],
            ['Landowner time used', eh.landownerMinutesUsedDisplay],
          ]),
        ];
        if (Array.isArray(eh.stemDispositions) && eh.stemDispositions.length > 0) {
          finParts.push(table('Felling dispositions — Year ' + eh.year,
            ['Tree', 'Species', 'Disposition', 'Retained', 'Income'],
            eh.stemDispositions.map((row) => [
              treeLabel(row.treeId),
              row.speciesLabel,
              row.dispositionLabel,
              row.disposition === 'KeepForUse' ? row.retainedTimberDisplay : (row.emitsDeadwoodIntent ? 'Deadwood' : '–'),
              row.creditedTimberRevenueDisplay])));
        }
        if (Array.isArray(eh.ledger) && eh.ledger.length > 0) {
          finParts.push(table('Recorded ledger entries — Year ' + eh.year,
            ['Category', 'Reference', 'Cash delta', 'Work rev'],
            eh.ledger.map((row) => [row.categoryLabel,
              // Prune references embed the engine tree ID ("Prune:<treeId>"); show the player label instead.
              String(row.referenceId).startsWith('Prune:') ? 'Prune ' + treeLabel(row.referenceId.slice(6)) : row.referenceId,
              row.cashDeltaDisplay, String(row.workRevision)])));
        } else {
          finParts.push(el('p', { class: 'small-note' }, 'No financial settlements recorded in Year ' + eh.year + '.'));
        }
        if (eh.disclosure) finParts.push(el('p', { class: 'small-note' }, 'Timber grades use stem size and recorded pruning. Prices are estimates in the simulator.'));
        cards.push(el('section', { class: 'history-card history-card-finance', 'data-history-section': 'financial-ledger' }, ...finParts));
      } else if (state.historyEconomyError) {
        cards.push(el('section', { class: 'history-card history-card-finance', 'data-history-section': 'financial-ledger' },
          el('div', { class: 'history-card-head' }, el('h3', null, 'Financial Ledger — Year ' + d.workYear)),
          el('p', { class: 'warning' }, state.historyEconomyError)));
      }
    }

    // 4. Honest NOT RECORDED disclosures + Provenance Glossary
    const discParts = [
      el('div', { class: 'history-card-head' },
        el('h3', null, 'What History does not record'),
        provPill('NOT RECORDED')),
      // Repair 2: Demo 1 never mentions financial records.
      el('ul', { class: 'disclosure-list' }, ...(d.notRecordedDisclosures || []).filter((item) => scopeShowsMoney() || item.fieldKey !== 'FinancialLedger').map((item) => {
        const [title, description] = HISTORY_DISCLOSURES[item.fieldKey] || ['Other readings', 'History does not store these readings.'];
        return el('li', null,
          el('div', null, provPill(item.provenanceLabel || 'NOT RECORDED'), ' ', el('strong', null, title)),
          el('span', null, description));
      })),
    ];
    if (d.provenanceGlossary && d.provenanceGlossary.length > 0) {
      discParts.push(el('details', { class: 'more' },
        el('summary', null, 'Provenance tier definitions (all 6 tiers)'),
        el('ul', { class: 'disclosure-list' }, ...d.provenanceGlossary.map((g) => el('li', null,
          el('div', null, provPill(g.label, true), ' ', el('strong', null, g.d073Tier)),
          el('span', { class: 'small-note' }, g.description))))));
    }
    cards.push(el('section', { class: 'history-card history-card-disclosures', 'data-history-section': 'not-recorded' }, ...discParts));

    return cards;
  }

  function formatStructureCell(value) {
    if (value === null || value === undefined || typeof value !== 'number' || !Number.isFinite(value)) {
      return el('span', { class: 'structure-metric-unavail' }, 'Unavailable');
    }
    return fixed(value, 2);
  }

  export async function refreshStructure() {
    if (!state.view) return;
    const req = ++state.structureRequest;
    const reqTag = state.view.sessionId + ':' + state.view.source.annualRevision + ':' + state.view.source.workRevision;
    state.structureLoading = true;
    state.structureError = null;
    renderStructure();
    const outcome = await jsonCall('api/multi/structure', 'GET');
    const nowTag = state.view ? (state.view.sessionId + ':' + state.view.source.annualRevision + ':' + state.view.source.workRevision) : null;
    if (req !== state.structureRequest || nowTag !== reqTag) return;
    state.structureLoading = false;
    if (outcome.kind === 'ok' && outcome.payload && typeof outcome.payload.maxNeighbourCountK === 'number') {
      state.structure = outcome.payload;
      state.structureRootTag = reqTag;
      state.structureError = null;
    } else {
      const notice = noticeOf(outcome);
      state.structureError = 'Could not read structure: ' + notice.message;
    }
    renderStructure();
  }

  export function renderStructure() {
    const box = byId('structure-content');
    const disc = byId('structure-disclaimer');
    if (!box || !disc) return;
    if (state.structureLoading) {
      box.replaceChildren(el('p', { class: 'small-note' }, 'Computing nearest-neighbour woodland structure…'));
      return;
    }
    if (state.structureError) {
      box.replaceChildren(el('p', { class: 'warning' }, state.structureError));
      return;
    }
    const s = state.structure;
    if (!s) {
      box.replaceChildren(el('p', { class: 'small-note' }, 'Loaded on demand when Details is opened. Press Refresh structure to compute M_i and T_i.'));
      return;
    }
    if (s.honestyLabel) disc.textContent = s.honestyLabel;
    const rows = (s.areas || []).map((a) => [
      areaShort(a.areaId),
      String(a.focalLivingTreeCount),
      a.effectiveNeighbourCount + ' / ' + a.maxNeighbourCountK,
      formatStructureCell(a.meanMingling),
      formatStructureCell(a.meanDiameterDifferentiation),
    ]);
    rows.push([
      'Whole woodland',
      String(s.focalLivingTreeCount),
      s.effectiveNeighbourCount + ' / ' + s.maxNeighbourCountK,
      formatStructureCell(s.meanMingling),
      formatStructureCell(s.meanDiameterDifferentiation),
    ]);
    box.replaceChildren(
      table('M_i (species mingling) & T_i (diameter diff.), k=eff/max',
        ['Scope', 'Live', 'k', 'M_i', 'T_i'],
        rows),
      el('p', { class: 'small-note' }, provPill(s.provenanceLabel || s.provenance || 'DERIVED'),
        ' Living adult trees across connected woodland (excludes stumps, deadwood, and unpromoted PJ saplings). Null values display as Unavailable, never 0.00.'));
  }

