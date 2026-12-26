// S0c provenance: panels/fell-draft.js [L4] — section(s) 13 from multi.js
import { fieldTag, fieldTagData } from '../map/map-key.js';
import { COMPETITOR_COLOURS } from '../map/contract.js';
import { addAvailability, announce, applyCommandDelta, applyPayload, call, currentFence, fenceOfReply, lockCommands, matchesCurrentFence, mutationBudgetDetail, refreshMultiStandFrame, renderCommandGate, requireCompetitionDelta, showBudgetExceeded } from '../api.js';
import { el, fixed, label, listIds, plural, setIconLabel } from '../dom.js';
import { stemDispositionInfo } from './work-plan.js';
import { drawLateData, isRackOrderReason, treeLabel, DEFAULT_REASON, SPECIES_SHORT, areaName, areaView, blockedReason, byId, currentReport, draftOf, hooks, isMultiLaneStand, isStage4, livingIn, recordMarkUndo, referenceIn, rootKey, selectedId, shortBlockedReason, speciesOf, state } from '../store.js';
  // ---- Competition and Fell draft -------------------------------------------------------------------------------------

  export function competitionTag() { return JSON.stringify([state.view ? currentFence() : null, state.competitionTarget]); }
  export function clearCompetition() {
    state.competitionTarget = null;
    state.competition = null;
    state.competitionTag = null;
    state.competitionRequest += 1;
  }

  export async function refreshCompetition(options) {
    const opts = options || {};
    const target = state.competitionTarget;
    if (!state.view || !target || state.lock) return;
    const tag = competitionTag();
    const request = ++state.competitionRequest;
    state.competition = null;
    if (!opts.alreadyCleared && !opts.coalesced) drawLateData('competition');
    const outcome = await call('api/multi/competition', { fence: currentFence(), areaId: target.areaId, treeId: target.treeId, replyMode: 'delta' });
    if (request !== state.competitionRequest || tag !== competitionTag() || state.lock || state.busy) return;
    if (outcome.kind === 'ok') {
      if (outcome.payload.replyMode === 'delta') {
        let valid = false;
        try {
          requireCompetitionDelta(outcome.payload);
          valid = matchesCurrentFence(outcome.payload.fence);
        } catch {
          valid = false;
        }
        if (!valid) {
          const undrawn = Boolean(hooks.cancelChooseTreeCoalesce?.());
          clearCompetition();
          const key = rootKey();
          let drawn;
          if (isMultiLaneStand()) drawn = (await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Competition')).kind === 'ok';
          else {
            const full = await call('api/multi/view');
            // A command or another tree has redrawn the page since: this view may be older than what is on it.
            if (request + 1 !== state.competitionRequest || key !== rootKey() || state.busy || state.lock) {
              if (undrawn) hooks.renderAll();
              return;
            }
            drawn = full.kind === 'ok' && applyPayload(full.payload, false);
          }
          if (!drawn && undrawn) hooks.renderAll();
          else if (!drawn) drawLateData('competition');
          return;
        }
      }
      const undrawn = Boolean(hooks.cancelChooseTreeCoalesce?.());
      state.competition = { areaId: outcome.payload.areaId, report: outcome.payload.competition };
      state.competitionTag = tag;
      const dropped = reconcileDrafts();
      if (undrawn) hooks.renderAll();
      else drawLateData('competition');
      if (undrawn && !opts.keepScroll) {
        const pane = byId('pane-tree');
        if (pane) pane.scrollTop = 0;
      }
      if (dropped) announce(dropped);
    } else {
      const undrawn = Boolean(hooks.cancelChooseTreeCoalesce?.());
      clearCompetition();
      let drawn = false;
      if (outcome.kind === 'budget') {
        showBudgetExceeded('Competition', outcome.budget);
      } else if (outcome.kind === 'refused') {
        if (isMultiLaneStand()) drawn = (await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Competition')).kind === 'ok';
        else drawn = applyPayload(outcome.payload, false);
      }
      if (!drawn && undrawn) hooks.renderAll();
      else if (!drawn) drawLateData('competition');
      byId('competition-content').append(el('p', { class: 'note' }, 'Competition unavailable or the view changed. Select the tree again.'));
    }
  }

  // ---- Crop Tree gate for competitor felling ----------------------------------------------------------------------------
  // Competitors are chosen to release a retained Crop Tree, so their ticks and the competitor Add button stay locked until
  // the inspected living tree is marked as a Crop Tree. The moment it is marked, the next render unlocks them. A single tree
  // can still be proposed on its own with the separate "Fell this tree" button (#add-reference).
  function planHasWork() { return Boolean(state.view) && (state.view.pending.length > 0 || state.view.approved !== null); }
  export const CROP_GATE_TEXT = 'Mark this tree as a Crop Tree first to select and fell its competitors.';

  // True while the competition reading for the inspected tree is shown and that tree is not (yet) a Crop Tree.
  export function competitorCropGateActive() {
    const report = currentReport();
    if (!report) return false;
    const area = areaView(state.areaId);
    return !(area && area.cropTreeIds.includes(report.targetTreeId));
  }

  function inspectedCrop() {
    const comp = state.competition;
    if (!comp || state.lock) return null;
    const area = areaView(comp.areaId);
    return area && area.cropTreeIds.includes(comp.report.targetTreeId) && !comp.report.targetPlannedForFell ? comp : null;
  }

  function releaseReason() {
    const comp = inspectedCrop();
    return comp && comp.areaId === state.areaId && comp.report.targetTreeId === referenceIn(state.areaId)
      ? 'Competition release for retained Crop Tree ' + treeLabel(comp.report.targetTreeId) + ' (operator intent)' : '';
  }

  // Both surfaces take the same snapshot with the engine's top-five order, independent of overlay switches.
  export function competitorTag(area, targetId, treeId, rank) {
    const tree = area.trees.find(t => t.treeId === treeId);
    const focal = area.trees.find(t => t.treeId === targetId);
    return fieldTagData(rank, tree, focal, area.cropTreeIds?.includes(treeId), area.habitatTreeIds?.includes(treeId));
  }

  // Strength is the engine's word. Colour follows rank.
  function strengthClass(strength) {
    return ['Strong', 'Moderate', 'Low'].includes(strength) ? ' strength-' + strength.toLowerCase() : '';
  }

  export function renderCompetition() {
    const box = byId('competition-content');
    const areaId = state.areaId;
    const id = selectedId();
    const report = currentReport();
    const parts = [];
    const more = [];
    let sub = '';
    if (report) {
      const cropGate = competitorCropGateActive();
      // Ticks made before the Crop designation was removed must not be added while the list is locked, so they are dropped
      // (draft choices are page-only; nothing has been sent).
      if (cropGate && draftOf(areaId).length > 0) state.drafts[areaId] = { ref: referenceIn(areaId), ids: [] };
      const chosen = new Set(draftOf(areaId));
      const planLocked = state.view.approved !== null;
      // Repair 2 (R1-04): a running order sequence (returning the plan to draft, the planting queue) freezes the list too.
      const frozenNow = state.lock !== null || state.batch !== null || state.queueRunning;
      sub = '· ' + (report.topFive.length < 5 ? report.topFive.length + ' of 5 · ' : '') +
        report.neighbours.length + ' within ' + report.cutoffM + ' m';
      if (report.topFive.length === 0) {
        parts.push(el('p', { class: 'comp-empty' }, 'No living competitor inside the ' + report.cutoffM + ' m cutoff.'));
      } else {
        if (cropGate) {
          const note = !report.targetPlannedForFell ? CROP_GATE_TEXT : planLocked
            ? 'Choose Edit plan in Work Plan, then mark as Crop to choose rivals.' : 'Mark as Crop to choose rivals.';
          parts.push(el('p', { id: 'competitor-crop-gate', class: 'note comp-gate-note', 'data-crop-gate': 'locked' }, note));
        } else if (planLocked) {
          const canTick = report.topFive.some(n => !blockedReason(areaId, n.treeId));
          parts.push(el('p', { id: 'competitor-plan-locked', class: 'note comp-gate-note', 'data-plan-locked': 'approved' },
            canTick ? 'Plan approved. Tick a rival or ' : 'Approved. ',
            el('button', { type: 'button', class: 'link-button small-link', 'data-edit-plan': '', disabled: frozenNow,
              'aria-label': 'Edit plan: return the approved Work Plan to draft, keeping every order and its saved choices' }, 'Edit plan'),
            canTick ? ' to return to draft. All orders stay.' : ' to return to draft.'));
        } else if (state.planReturnedToDraft && planHasWork()) parts.push(el('p', { id: 'competitor-plan-draft', class: 'note comp-gate-note', 'data-plan-locked': 'draft-again', role: 'status' },
          'Back in draft. Approve again in ', el('button', { type: 'button', class: 'link-button small-link', 'data-open-plan': '' }, 'Work Plan'), '.'));
        parts.push(el('p', { class: 'comp-head', 'aria-hidden': 'true' }, el('span', null, ''), el('span', null, 'Tree · DBH · CI share'),
          el('span', null, 'Distance'), el('span', null, 'Crowding')));
        // Slice 2: each row shows its share of the crowding as a short bar, scaled to the largest share in the top five (a
        // display scale only; the shares are the engine's sharePercent). The width is set through the CSSOM custom property
        // --share, never an inline style attribute, so the page policy (style-src 'self') stays clean.
        const maxShare = Math.max(...report.topFive.map((n) => (Number.isFinite(n.sharePercent) ? n.sharePercent : 0)), 0);
        parts.push(el('ol', { class: 'comp-rows' + (cropGate ? ' crop-gated' : ''), 'aria-label': 'Five strongest competitors of ' + treeLabel(report.targetTreeId),
          'aria-describedby': cropGate ? 'competitor-crop-gate' : planLocked ? 'competitor-plan-locked' : null },
          ...report.topFive.map((n, index) => {
            const why = blockedReason(areaId, n.treeId);
            const ticked = chosen.has(n.treeId) && !why;
            // An approved plan does not disable the ticks (Repair 1, F-01): the first tick returns the plan to draft.
            const disabled = Boolean(why) || frozenNow || cropGate;
            const input = el('input', { type: 'checkbox', 'data-draft': n.treeId, 'data-focus-key': 'draft:' + n.treeId,
              checked: ticked, disabled });
            const spTag = SPECIES_SHORT[speciesOf(n.treeId)] || 'S';
            const meta = spTag + ' · ' + fixed(n.dbhCm, 1) + ' cm · ' + fixed(n.sharePercent, 1) + '%';
            const fill = el('span', { class: 'comp-bar-fill' });
            fill.style.setProperty('--share', (maxShare > 0 && Number.isFinite(n.sharePercent) ? Math.round(1000 * n.sharePercent / maxShare) / 10 : 0) + '%');
            const row = el('li', { 'data-rank': index + 1, tabindex: why ? 0 : null, class: 'comp-row' + (ticked ? ' chosen' : '') + (why ? ' blocked' : '') },
              el('label', why ? { title: 'Competitor ' + (index + 1) + ' · ' + treeLabel(n.treeId) + ' · ' + why + ' · ' + meta } : null, input,
                fieldTag(competitorTag(areaView(areaId), report.targetTreeId, n.treeId, index + 1)),
                el('span', { class: 'comp-id mono' }, treeLabel(n.treeId)),
                el('span', { class: 'comp-num comp-dist' }, fixed(n.distanceM, 2) + ' m'),
                el('span', { class: 'comp-num comp-ci' }, fixed(n.contribution, 4), el('span', { class: 'comp-strength' + strengthClass(n.strength) }, n.strength)),
                el('span', { class: 'comp-line' },
                  why ? el('span', { class: 'comp-why', 'aria-hidden': 'true' }, shortBlockedReason(why)) : null,
                  why ? el('span', { class: 'sr-only' }, 'Cannot be chosen: ' + why + '. ') : null,
                  el('span', { class: 'comp-meta' }, meta)),
                el('span', { class: 'comp-bar', 'aria-hidden': 'true' }, fill)));
            row.style.setProperty('--rank-colour', COMPETITOR_COLOURS[index]);
            return row;
          })));
      }
      more.push(el('p', { class: 'competition-totals' }, 'Current total crowding ' + fixed(report.currentTotal, 4) +
        (report.targetPlannedForFell ? ' · This tree is planned for Fell: no release estimate.' :
          ' → ' + fixed(report.hypotheticalTotal, 4) + ' if its pending or approved neighbours were felled.')));
      more.push(el('p', { class: 'small-note' }, 'The planned figure counts only queued or approved orders, never unsent draft choices.'));
      if (isStage4()) more.push(el('p', { class: 'small-note' }, label('MultiCompetitionAreaOnly') + '.'));
      more.push(el('p', { class: 'small-note' }, 'Other neighbours: ' + report.remainingCount + ' · combined ' +
        fixed(report.remainingSharePercent, 1) + '% share.'));
    } else if (id && livingIn(areaId, id) && state.competitionTarget && !state.lock) {
      parts.push(el('p', { class: 'comp-empty' }, 'Reading competition…'));
    } else if (id && !livingIn(areaId, id)) {
      parts.push(el('p', { class: 'comp-empty' }, 'Competition is shown for living trees only.'));
    } else if (state.lock) {
      parts.push(el('p', { class: 'comp-empty' }, 'Re-read the current state to see competition again.'));
    }
    byId('competition-sub').textContent = sub;
    byId('competition-sub').hidden = sub === '';
    box.replaceChildren(...parts);
    byId('competition-more').replaceChildren(...more);
    byId('competition-details').hidden = more.length === 0;
    renderAddForm(report);
  }

  // Show the plan count and next action in the Tree tab's foot while nothing new is ticked.
  // The count is the server's pending Fell orders; nothing is calculated here.
  function renderPlannedFoot(count) {
    const foot = byId('add-foot-planned');
    if (!foot) return;
    const fells = state.view ? state.view.pending.length + (state.view.approved ? state.view.approved.orders.length : 0) : 0;
    foot.hidden = count > 0 || fells === 0 || state.batch !== null;
    byId('add-foot-planned-text').textContent = plural(fells, 'tree', 'trees') + (state.view?.approved ? ' approved. Execute to cut.' : ' planned. Approve then execute to cut.');
  }

  function renderAddForm(report) {
    const areaId = state.areaId;
    const form = byId('add-form');
    form.hidden = !report || report.topFive.length === 0;
    renderPlannedFoot(form.hidden ? 0 : draftOf(areaId).filter((id) => !blockedReason(areaId, id)).length);
    if (form.hidden) return;
    const count = draftOf(areaId).filter((id) => !blockedReason(areaId, id)).length;
    const availability = addAvailability();
    const cropGate = competitorCropGateActive();
    form.setAttribute('data-crop-gate', cropGate ? 'locked' : 'open');
    byId('draft-count').textContent = state.batch ? 'Adding — please wait' : plural(count, 'chosen', 'chosen') + ' · draft only.';
    const notice = state.draftNotice && state.draftNotice.areaId === areaId ? state.draftNotice.text : '';
    setIconLabel(byId('add-button'), 'ccf-action-fell', state.batch
      ? 'Adding ' + Math.min(state.batch.confirmed.length + 1, state.batch.ids.length) + ' of ' + state.batch.ids.length + '…'
      : count > 0 ? 'Add ' + count + ' to Fell plan' : 'Add to Fell plan');
    // While the Crop Tree gate is shut the draft is empty, so renderCommandGate (api.js) keeps #add-button disabled.
    byId('add-caption').textContent = cropGate ? 'Locked until this tree is a Crop Tree.' :
      notice || (availability.ok || count === 0 && !state.view.approved && !state.lock
        ? 'Adding them proposes work. Approve and Execute are separate steps.' : availability.why);
    renderReasonPicker();
  }

  export function reasonToSend(forReferenceItself) {
    const note = byId('reason').value.trim();
    return note || (!forReferenceItself && byId('reason-release').checked ? releaseReason() : '') || DEFAULT_REASON;
  }

  export function renderReasonPicker() {
    const release = releaseReason();
    const checkbox = byId('reason-release');
    checkbox.disabled = release === '' || state.batch !== null;
    if (release === '') checkbox.checked = false;
    byId('release-wrap').hidden = release === '';
    byId('release-label').textContent = release === '' ? '' :
      'Record this as competition release for retained Crop Tree ' + treeLabel(state.competition.report.targetTreeId);
    byId('reason').disabled = state.batch !== null;
    const reason = reasonToSend(false);
    const summary = reason.length > 42 ? reason.slice(0, 40) + '…' : reason;
    if (byId('reason-summary').textContent !== summary) byId('reason-summary').textContent = summary;
    const preview = 'Recorded reason for each tree added here: ' + reason;
    if (byId('reason-preview').textContent !== preview) byId('reason-preview').textContent = preview;
    showReasonError(null);
  }

  function showReasonError(message) {
    const box = byId('reason-error');
    box.hidden = message === null;
    box.textContent = message || '';
    byId('reason').setAttribute('aria-invalid', String(message !== null));
  }

  export function resetReasonPicker() {
    byId('reason').value = '';
    byId('reason-release').checked = false;
    byId('reason-details').open = false;
    showReasonError(null);
  }

  export function reconcileDrafts() {
    const notes = [];
    for (const areaId of Object.keys(state.drafts)) {
      const draft = state.drafts[areaId];
      if (!draft) continue;
      if (!areaView(areaId)) continue;
      if (!livingIn(areaId, draft.ref)) {
        if (draft.ids.length > 0) notes.push('Cleared draft for ' + draft.ref + ' (no longer living).');
        delete state.drafts[areaId];
        continue;
      }
      const keep = draft.ids.filter((id) => !blockedReason(areaId, id));
      if (keep.length !== draft.ids.length) {
        const dropped = draft.ids.filter((id) => !keep.includes(id));
        notes.push('Dropped from draft (' + areaName(areaId) + '): ' + dropped.join(', ') + '.');
        draft.ids = keep;
      }
    }
    state.draftNotice = notes.length ? { areaId: state.areaId, text: notes.join(' ') } : null;
    return notes.join(' ');
  }

  // asUndo (Z): the tick is reversed without being recorded again, and the announcement says it was undone.
  export function toggleDraft(treeId, on, asUndo) {
    const areaId = state.areaId;
    const ref = referenceIn(areaId);
    if (!ref || state.batch || state.lock || state.view.approved) return;
    if (on && blockedReason(areaId, treeId)) return;
    // The numbered map buttons reach here too: no competitor can be ticked until the inspected tree is a Crop Tree.
    if (on && competitorCropGateActive()) { announce(CROP_GATE_TEXT); return; }
    if (state.batchResult) dismissBatchResult(false);
    const draft = state.drafts[areaId] && state.drafts[areaId].ref === ref ? state.drafts[areaId] : { ref, ids: [] };
    const had = draft.ids.includes(treeId);
    if (on && !had) draft.ids = draft.ids.concat(treeId);
    else if (!on && had) draft.ids = draft.ids.filter((id) => id !== treeId);
    state.drafts[areaId] = draft;
    state.draftNotice = null;
    if (!asUndo && on !== had) recordMarkUndo({ kind: 'tick', areaId, ref, treeId, on });
    hooks.renderAll();
    announce((asUndo ? 'Undone: ' : '') + (on ? 'Added ' : 'Removed ') + treeLabel(treeId) + (on ? ' to' : ' from') + ' the Fell draft (' + draft.ids.length + ' selected; not yet queued).');
  }

  export function clearDraft() {
    const areaId = state.areaId;
    const ref = referenceIn(areaId);
    if (!ref || state.batch) return;
    const count = draftOf(areaId).length;
    if (count === 0) return;
    state.drafts[areaId] = { ref, ids: [] };
    state.draftNotice = null;
    hooks.renderAll();
    announce('Cleared ' + plural(count, 'draft choice', 'draft choices') + ' for ' + ref + '.');
  }

  // options.dispositions: { treeId: destination } confirmed in the rack-choice question (Scenario 2 only).
  // options.fence: the fence the FIRST request carries instead of the shown frame's (the Habitat Tree Fell binds its Fell to
  // the woodland the player confirmed). The result also records replyFence (the fence of the last engine reply's view, ok
  // or refused), replyPayload (that reply itself, for a caller that must inspect the state the engine answered with) and
  // frameCurrent (true only when the frame after that reply was read and published).
  // A 503 MultiViewPayloadBudgetExceeded reply is an UNKNOWN outcome (result.unconfirmed with budget: true): the host runs
  // the command before it applies the response size limit, so the order may have been added. Commands are locked until a
  // re-read, unless options.deferBudgetLock is set: then the caller must settle the outcome (re-read or lock) itself.
  export async function addSequence(areaId, ref, ids, reason, kind, options) {
    const opts = options || {};
    const result = { areaId, ref, kind, ids: ids.slice(), reason, confirmed: [], refused: null, guard: null, unconfirmed: null, unattempted: [],
      replyFence: null, replyPayload: null, frameCurrent: false };
    state.batch = result;
    state.batchResult = null;
    state.batchResultOpen = false;
    state.busy = true;
    document.documentElement.classList.add('busy');
    if (ids.length > 1) drawLateData('competition'); // "Adding 1 of 3…" on the Tree tab
    else renderCommandGate();
    let deltaUpdatedReview = false;
    // Publishes the frame after an engine reply; true only when it was read and published.
    const publishAfterReply = async (payload, isOk) => {
      result.replyFence = fenceOfReply(payload);
      result.replyPayload = payload;
      if (isOk && payload.replyMode === 'delta') {
        if (applyCommandDelta(payload, { skipRender: true, skipCompetitionRefresh: true })) {
          result.frameCurrent = true;
          deltaUpdatedReview = Boolean(payload.reviewPreview);
          return;
        }
        if (isMultiLaneStand()) {
          result.frameCurrent = (await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Add to Fell plan')).kind === 'ok';
        } else {
          const full = await call('api/multi/view');
          result.frameCurrent = full.kind === 'ok' && applyPayload(full.payload, false);
        }
        return;
      }
      if (isMultiLaneStand()) result.frameCurrent = (await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Add to Fell plan')).kind === 'ok';
      else result.frameCurrent = applyPayload(payload, false);
    };
    let firstNotSent = ids.length;
    for (let index = 0; index < ids.length; index++) {
      const treeId = ids[index];
      const fence = index === 0 && opts.fence ? opts.fence : currentFence();
      result.frameCurrent = false;
      // options.dispositions[treeId]: the destination the player confirmed for a staged rack's tree whose earlier one the
      // save did not keep (commands.js askRackChoice); the server accepts it for such a tree only.
      const body = { fence, areaId, treeId, reason, replyMode: 'delta' };
      if (opts.dispositions && opts.dispositions[treeId]) body.disposition = opts.dispositions[treeId];
      if (index === ids.length - 1 && state.competitionTarget) {
        body.competitionTarget = { areaId: state.competitionTarget.areaId, treeId: state.competitionTarget.treeId };
      }
      const outcome = await call('api/multi/pending/add', body);
      if (outcome.kind === 'ok') {
        result.confirmed.push(treeId);
        if (state.drafts[areaId] && state.drafts[areaId].ref === ref) {
          state.drafts[areaId].ids = state.drafts[areaId].ids.filter((id) => id !== treeId);
        }
        await publishAfterReply(outcome.payload, true);
        continue;
      }
      firstNotSent = index + 1;
      if (outcome.kind === 'refused') {
        result.refused = { treeId, code: outcome.payload.refusal.code, message: outcome.payload.refusal.message };
        await publishAfterReply(outcome.payload, false);
      } else if (outcome.kind === 'budget') {
        result.unconfirmed = { treeId, budget: true, detail: 'the reply exceeded the active size limit (HTTP 503) ' +
          'after the request reached the engine; the order may have been added' };
      } else if (outcome.kind === 'guard') {
        result.guard = { treeId, status: outcome.status, code: outcome.error.code, message: outcome.error.message };
      } else if (outcome.kind === 'locked') {
        firstNotSent = index;
      } else {
        result.unconfirmed = { treeId, detail: outcome.kind === 'unconfirmed' ? outcome.error.message : outcome.detail };
      }
      break;
    }
    result.unattempted = result.ids.slice(firstNotSent);
    state.batch = null;
    state.busy = false;
    document.documentElement.classList.remove('busy');
    state.batchResult = result;
    // Z (undo) can take these trees back out of the Fell Plan while their orders are still pending.
    if (result.confirmed.length > 0) recordMarkUndo({ kind: 'fell', areaId, treeIds: result.confirmed.slice() });
    if (result.confirmed.length === result.ids.length) resetReasonPicker();
    const deferLock = Boolean(result.unconfirmed && result.unconfirmed.budget && opts.deferBudgetLock);
    if (result.unconfirmed && !deferLock) {
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state', result.unconfirmed.budget
        ? mutationBudgetDetail('Adding ' + treeLabel(result.unconfirmed.treeId) + ' to the Work Plan') + ' Check the Work Plan after the re-read.'
        : 'Adding ' + treeLabel(result.unconfirmed.treeId) + ' to the Work Plan: no confirmed result was received.');
    } else {
      hooks.renderAll();
    }
    // Fell this tree sits below the rivals. Bring the updated status back into view after the order succeeds.
    if (kind === 'reference' && areaId === state.areaId && result.confirmed.includes(selectedId())) {
      byId('pane-tree').scrollTop = 0;
    }
    announce(batchSummary(result));
    // options.keepFocus (Spacebar): focus stays on the map so Tab / Shift+Tab keep cycling; the summary is still announced.
    if (!result.unconfirmed && !opts.keepFocus) {
      const add = byId('add-button');
      const rendered = typeof add.getClientRects !== 'function' || add.getClientRects().length > 0;
      if (add.disabled || add.closest('[hidden]') || !rendered) byId('batch-result').focus();
      else add.focus();
    }
    if (!state.lock && state.competitionTarget && state.competitionTag !== competitionTag()) refreshCompetition();
    if (!state.lock && !result.unconfirmed && !deltaUpdatedReview) hooks.refreshReviewPreview();
  }

  function batchSummary(result) {
    const n = result.ids.length;
    if (result.confirmed.length === n) {
      return 'Added ' + plural(n, 'tree', 'trees') + ' to the Fell plan as pending orders (not felled): ' + listIds(result.confirmed.map(treeLabel)) +
        '. Total pending ' + state.view.pending.length + '.' + rackReturnWords(result);
    }
    const stopped = result.refused ? 'refused ' + treeLabel(result.refused.treeId) : result.guard ? 'refused ' + treeLabel(result.guard.treeId) :
      result.unconfirmed ? 'no confirmed result for ' + treeLabel(result.unconfirmed.treeId) :
      result.notCommitted ? 'not added ' + treeLabel(result.notCommitted.treeId) + ' (Work Plan unchanged)' : 'not sent';
    return 'Stopped after ' + result.confirmed.length + ' of ' + n + ': ' + stopped + '.';
  }

  // Scenario 2: the server puts a tree taken out of the staged extraction rack back into it (engine rack-order choke point),
  // so the result says so, with the felling choice the server now holds and the rack's state.
  function rackReturnWords(result) {
    const pending = state.view ? state.view.pending || [] : [];
    const back = result.confirmed.filter((id) => pending.some((o) => o.areaId === result.areaId && o.treeId === id && isRackOrderReason(o.reason)));
    if (back.length === 0) return '';
    const staged = state.economy && state.economy.extractionRacks ? state.economy.extractionRacks.staged : null;
    const choices = back.map((id) => treeLabel(id) + ' (' + stemDispositionInfo(result.areaId, id).label + ')');
    return ' Back in the extraction rack it was taken out of: ' + choices.join(', ') + '.' + (staged
      ? (staged.isComplete ? ' The extraction rack is complete again (' + staged.stagedCount + ' trees).'
        : ' The extraction rack has ' + staged.stagedCount + ' of its ' + staged.expectedCount + ' trees.') : '');
  }

  export function renderBatchResult() {
    const box = byId('batch-result');
    const result = state.batchResult;
    const show = result && result.areaId === state.areaId && result.ref === referenceIn(state.areaId);
    box.hidden = !show;
    byId('add-dock').classList.toggle('showing-result', Boolean(show));
    if (!show) { box.replaceChildren(); return; }
    const n = result.ids.length;
    const complete = result.confirmed.length === n;
    box.setAttribute('class', 'batch-result' + (complete ? '' : result.confirmed.length > 0 ? ' partial' : ' failed') +
      (state.batchResultOpen ? ' open' : ''));
    const stopped = result.refused ? ' · refused ' + treeLabel(result.refused.treeId) : result.guard ? ' · refused ' + treeLabel(result.guard.treeId) :
      result.unconfirmed ? ' · unconfirmed ' + treeLabel(result.unconfirmed.treeId) :
      result.notCommitted ? ' · not added ' + treeLabel(result.notCommitted.treeId) + ' (Work Plan unchanged)' : '';
    const title = complete ? 'Added ' + plural(n, 'tree', 'trees') + ' to the Fell plan' : 'Stopped after ' + result.confirmed.length + ' of ' + n + stopped;
    const head = el('div', { class: 'batch-head' }, el('p', { class: 'alert-title', title }, title),
      el('button', { type: 'button', class: 'link-button batch-more', 'data-batch': 'more', 'aria-expanded': String(Boolean(state.batchResultOpen)),
        'aria-controls': 'batch-body' }, state.batchResultOpen ? 'Hide details' : 'Details'),
      el('button', { type: 'button', class: 'link-button', 'data-batch': 'dismiss', 'aria-label': 'Dismiss the Add result' }, '× Dismiss'));
    const parts = [el('p', null, 'Added as pending (not felled): ', el('span', { class: 'mono' }, listIds(result.confirmed.map(treeLabel))))];
    if (result.refused) {
      parts.push(el('p', { 'data-refusal-code': result.refused.code }, 'Refused: ', el('span', { class: 'mono' }, treeLabel(result.refused.treeId)),
        ' — ' + result.refused.message));
    }
    if (result.guard) {
      parts.push(el('p', { 'data-refusal-code': result.guard.code }, 'Refused by server: ', el('span', { class: 'mono' }, treeLabel(result.guard.treeId)),
        ' — ' + result.guard.message + ' (HTTP ' + result.guard.status + ')'));
    }
    if (result.unconfirmed) {
      parts.push(el('p', null, 'Unconfirmed: ', el('span', { class: 'mono' }, treeLabel(result.unconfirmed.treeId))));
    }
    if (result.notCommitted) {
      // Set by the Habitat Tree recovery after a 503 reply when a fresh read carries the same full fence and no Fell.
      parts.push(el('p', null, 'Not added: ', el('span', { class: 'mono' }, treeLabel(result.notCommitted.treeId)), ' — ' + result.notCommitted.detail + '.'));
    }
    if (result.currentState) {
      // Set by the Habitat Tree recovery after a 503 reply: what a fresh read shows now, never attributed to this request.
      parts.push(el('p', null, 'Current Work Plan: ' + result.currentState + '.'));
    }
    if (result.unattempted.length > 0) {
      parts.push(el('p', null, 'Not attempted: ', el('span', { class: 'mono' }, listIds(result.unattempted.map(treeLabel)))));
    }
    box.replaceChildren(head, el('div', { id: 'batch-body', class: 'batch-body' }, ...parts));
  }

  function dismissBatchResult(focusAdd) {
    if (!state.batchResult) return;
    state.batchResult = null;
    state.batchResultOpen = false;
    renderBatchResult();
    if (focusAdd) {
      const add = byId('add-button');
      if (!add.disabled && !add.closest('[hidden]')) add.focus();
      else byId('inspector-heading').focus();
    }
  }

  export function onBatchResultClick(event) {
    const button = event.target.closest('[data-batch]');
    if (!button) return;
    if (button.getAttribute('data-batch') === 'dismiss') {
      const added = state.batchResult ? state.batchResult.confirmed.length : 0;
      dismissBatchResult(true);
      announce('Dismissed the Add result.' + (added > 0 ? ' Orders already added stay pending in the Work Plan.' : ''));
      return;
    }
    state.batchResultOpen = !state.batchResultOpen;
    renderBatchResult();
    const again = byId('batch-result').querySelector('[data-batch="more"]');
    if (again) again.focus();
  }

