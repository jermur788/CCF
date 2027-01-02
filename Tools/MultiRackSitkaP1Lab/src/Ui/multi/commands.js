// S0c provenance: commands.js [L4] — section(s) 16 from multi.js
import { addAvailability, announce, applyPayload, call, clearAlert, currentFence, expandCompactLanePayload, fenceOfReply, fenceOfView, lockCommands, mutationBudgetDetail, recoveryFor, refreshMultiStandFrame, refusedByLock, renderCommandGate, rereadButton, run, showAlert, showBudgetExceeded, showGuardRefusal, showLockAlert, showReadFailure, showRefusal } from './api.js';
import { confirmationOf } from './dialogs/execute-confirm.js';
import { approvePlanLabel, el, fixed, label, plural } from './dom.js';
import { addSequence, reasonToSend, refreshCompetition, resetReasonPicker } from './panels/fell-draft.js';
import { pruneAvailability } from './panels/inspector.js';
import { planWorkCount, showPane, stemDispositionInfo } from './panels/work-plan.js';
import { matchingShelterOrder, isHabitatTree, rootKey, treeLabel, pendingSalvage, approvedSalvage, salvageLabel, allAreas, approvedClears, approvedPlantings, approvedPrunes, areaName, areaView, blockedReason, byId, currentJuvenile, currentReport, draftOf, draftTotal, hooks, isEconomyEnabled, isMultiLaneStand, isRackOrderReason, itemOf, pendingClears, pendingPlantings, pendingPrunes, pruneStatusOf, readoutState, recordMarkUndo, referenceIn, resetSessionUiState, selectedId, state, unknownRackChoices } from './store.js';
  // ---- Work Plan commands (Fell, Prune, ClearUndergrowth, Plant, Shelter, SpotClear, Crop, Approve, Cancel, Execute, Year +1) ----

  // Reads the replacement frame after the server answered a command, and returns true only if it was published.
  // Lane reads (>=3-lane stands) succeed only when refreshMultiStandFrame answers 'ok'; a direct reply only when its frame
  // passes the schema check. On refusal the last good frame stays, the ordinary read-failure alert is shown (or the
  // payload-budget alert, which the lane read shows itself), and the caller must stop: no UI reset, no success message
  // and no follow-up read against the stale fence. options.beforePublish runs once the frame has passed its checks, just
  // before it replaces the old one; options.areaId and options.singleLaneMode override the lane read's focus.
  async function applyOrRefreshFrame(payload, useLaneReads, what, options) {
    const opts = options || {};
    if (useLaneReads) {
      const areaId = 'areaId' in opts ? opts.areaId : state.areaId;
      const singleLaneMode = 'singleLaneMode' in opts ? opts.singleLaneMode : state.singleLaneMode;
      const frame = await refreshMultiStandFrame(areaId, singleLaneMode, what, { beforePublish: opts.beforePublish });
      if (frame.kind === 'ok') return true;
      // A superseded read is answered by the newer one; a budget refusal has already shown its own alert.
      if (frame.kind !== 'superseded' && frame.kind !== 'budget') showReadFailure();
      return false;
    }
    try {
      expandCompactLanePayload(payload);
    } catch {
      showReadFailure();
      return false;
    }
    if (opts.beforePublish) opts.beforePublish();
    return applyPayload(payload, false);
  }

  // No frame published while an order queue runs reads competition (api.js publishPayload), so each queue calls this once
  // when it ends. It reads the selected tree again unless the reading on screen already belongs to the current woodland.
  function refreshCompetitionAfterQueue() {
    if (state.lock || !state.competitionTarget) return;
    if (!state.competition || state.competitionTag !== hooks.competitionTag()) refreshCompetition();
  }

  export function setSalvage(deadwoodId, choice) {
    if (!state.view || state.batch || state.queueRunning) return;
    run('api/multi/salvage/set', { fence: currentFence(), deadwoodId, choice },
      'Set windthrow salvage', () => announce('Updated the windthrow Work Plan.'), 'plan-heading');
  }

  export function onCellClearAdd() {
    const c = state.cellDetail;
    if (!c || c.missing || !state.view || state.batch || state.queueRunning) return;
    run('api/multi/clear/add', { fence: currentFence(), areaId: c.areaId, column: c.column, row: c.row },
      'Queue ClearUndergrowth for cell (' + c.column + ', ' + c.row + ')',
      () => announce('Done: cell (' + c.column + ', ' + c.row + ') queued as pending ClearUndergrowth (spares seedlings; nothing cleared yet).'),
      'cell-clear-remove');
  }

  export function removeClear(areaId, column, row) {
    if (!areaId || state.batch || state.queueRunning) return;
    run('api/multi/clear/remove', { fence: currentFence(), areaId, column: Number(column), row: Number(row) },
      'Remove pending ClearUndergrowth for cell (' + column + ', ' + row + ')',
      () => announce('Done: pending ClearUndergrowth for cell (' + column + ', ' + row + ') removed.'),
      state.mapMode === 'cell' ? 'cell-clear-add' : 'plan-heading');
  }

  export function removePlanting(orderId) {
    if (!orderId || state.batch || state.queueRunning) return;
    run('api/multi/planting/remove', { fence: currentFence(), orderId },
      'Remove pending order ' + orderId,
      () => announce('Done: pending order ' + orderId + ' removed from Work Plan.'),
      state.mapMode === 'plant' ? 'plant-heading' : state.mapMode === 'spot' ? 'spot-heading' :
        currentJuvenile() ? 'pj-heading' : 'plan-heading');
  }

  // Sequential fence-chained planting queue: (1) plant/add, (2) if ticked shelter/add, (3) if ticked spot-clear/add.
  // Stops immediately on step 2/3 409, surfaces exact Core refusal, and discloses earlier pending orders with one-click remove.
  export async function onPlantQueue() {
    if (!state.view || !state.plantDraft || state.busy || state.batch || state.queueRunning) return;
    if (refusedByLock('Queue planting order')) return;
    if (state.view.approved) {
      showAlert([el('p', { class: 'alert-title' }, 'The plan is approved'), el('p', null, recoveryFor('WorkPlanAlreadyApproved'))]);
      return;
    }
    const { areaId, xM, zM } = state.plantDraft;
    const speciesId = byId('plant-species').value;
    const wantShelter = Boolean(byId('plant-opt-shelter').checked);
    const wantSpot = Boolean(byId('plant-opt-spot').checked);
    const steps = [{ kind: 'Plant', path: 'api/multi/plant/add', body: (fence) => ({ fence, areaId, speciesId, xM, zM }) }];
    if (wantShelter) steps.push({ kind: 'Shelter', path: 'api/multi/shelter/add', body: (fence) => ({ fence, areaId, xM, zM }) });
    if (wantSpot) steps.push({ kind: 'SpotClear', path: 'api/multi/spot-clear/add', body: (fence) => ({ fence, areaId, xM, zM }) });

    const result = { areaId, speciesId, xM, zM, queued: [], refused: null, guard: null, unconfirmed: null, unattempted: [] };
    let readFailed = false;
    state.queueRunning = true;
    const release = takeBusy(true);
    state.plantResult = null;
    renderCommandGate();

    try {
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const beforeIds = new Set(pendingPlantings().map((o) => o.orderId));
        const outcome = await call(step.path, step.body(currentFence()));
        if (outcome.kind === 'ok') {
          clearAlert();
          if (!(await applyOrRefreshFrame(outcome.payload, isMultiLaneStand(), 'Queue ' + step.kind))) {
            // The answered frame was refused: stop here rather than report this order, or send the next step, from the
            // stale frame and fence.
            readFailed = true;
            break;
          }
          const added = pendingPlantings().find((o) => !beforeIds.has(o.orderId));
          result.queued.push(added || { orderId: '(queued)', kind: step.kind, areaId, speciesId: step.kind === 'Plant' ? speciesId : null, xm: xM, zm: zM });
          continue;
        }
        result.unattempted = steps.slice(i + 1).map((s) => s.kind);
        if (outcome.kind === 'refused') {
          result.refused = { kind: step.kind, code: outcome.payload.refusal.code, message: outcome.payload.refusal.message };
          if (!(await applyOrRefreshFrame(outcome.payload, isMultiLaneStand(), 'Queue ' + step.kind))) {
            readFailed = true;
            break;
          }
          showRefusal('Queue ' + step.kind, outcome.payload.refusal);
        } else if (outcome.kind === 'budget') {
          // The size limit is applied after the command. Only Re-read can tell us which orders committed.
          result.unconfirmed = { kind: step.kind, detail: mutationBudgetDetail('Queue ' + step.kind) };
          lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state', result.unconfirmed.detail);
        } else if (outcome.kind === 'guard') {
          result.guard = { kind: step.kind, status: outcome.status, code: outcome.error.code, message: outcome.error.message };
          showGuardRefusal('Queue ' + step.kind, outcome.status, outcome.error);
        } else if (outcome.kind === 'locked') {
          result.unattempted = steps.slice(i).map((s) => s.kind);
          showLockAlert('Not sent: Queue ' + step.kind + '.');
        } else {
          result.unconfirmed = { kind: step.kind, detail: outcome.kind === 'unconfirmed' ? outcome.error.message : outcome.detail };
          lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
            'Queue ' + step.kind + ': no confirmed result was received. Do not assume that it happened, or that it did not.');
        }
        break;
      }
    } finally {
      // Backstop: the queue flag and busy are always handed back, even if a step throws unexpectedly.
      state.queueRunning = false;
      release();
      // After a failed frame read the shown fence is known to be old; the Re-read that the alert offers reads competition.
      if (!readFailed) refreshCompetitionAfterQueue();
    }

    if (readFailed) {
      // The last good frame and the planting draft stay on screen with the ordinary read-failure alert. Nothing is
      // reported as queued and no preview is requested until a Re-read shows what the server now holds.
      hooks.renderAll();
      return;
    }
    if (!result.refused && !result.guard && !result.unconfirmed) {
      state.plantDraft = null;
    }
    state.plantResult = result;
    hooks.renderAll();
    // NB-2 polish: keep exact refusal code and Already queued Remove buttons immediately visible without scrolling.
    byId('pane-tree').scrollTop = 0;
    const plantResBox = byId('plant-result');
    if (!plantResBox.hidden && typeof plantResBox.scrollIntoView === 'function') {
      plantResBox.scrollIntoView({ block: 'nearest' });
    }
    if (!result.unconfirmed) {
      if (result.refused) {
        const queuedText = result.queued.length > 0
          ? ' Earlier pending orders queued: ' + result.queued.map((o) => o.orderId + ' (' + o.kind + ')').join(', ') + '.'
          : ' Nothing queued.';
        announce('The engine refused the ' + result.refused.kind + ' order.' + queuedText);
      } else if (!result.guard) {
        announce('Queued as pending (not executed): ' + result.queued.map((o) => o.orderId + ' (' + o.kind + ')').join(', ') + '.');
      }
      hooks.refreshReviewPreview();
    }
  }

  export async function onSpotQueue() {
    if (!state.view || !state.spotDraft || state.busy || state.batch || state.queueRunning) return;
    if (refusedByLock('Queue Spot Clear')) return;
    if (state.view.approved) {
      showAlert([el('p', { class: 'alert-title' }, 'The plan is approved'), el('p', null, recoveryFor('WorkPlanAlreadyApproved'))]);
      return;
    }
    const { areaId, xM, zM } = state.spotDraft;
    const beforeIds = new Set(pendingPlantings().map((o) => o.orderId));
    const release = takeBusy(true);
    state.spotResult = null;
    let outcome;
    try {
      outcome = await call('api/multi/spot-clear/add', { fence: currentFence(), areaId, xM, zM });
    } finally {
      release();
    }
    if (outcome.kind === 'ok') {
      clearAlert();
      // A refused replacement frame keeps the last good frame and the Spot Clear draft, with the read-failure alert.
      if (!(await applyOrRefreshFrame(outcome.payload, isMultiLaneStand(), 'Queue Spot Clear'))) return;
      state.spotDraft = null;
      const added = pendingPlantings().find((o) => !beforeIds.has(o.orderId));
      state.spotResult = { areaId, order: added || { orderId: '(queued)', kind: 'SpotClear', areaId, xm: xM, zm: zM }, refused: null };
      hooks.renderAll();
      byId('pane-tree').scrollTop = 0;
      announce('Queued pending SpotClear ' + (added ? added.orderId : '') + ' (not executed).');
      hooks.refreshReviewPreview();
    } else if (outcome.kind === 'refused') {
      if (!(await applyOrRefreshFrame(outcome.payload, isMultiLaneStand(), 'Queue Spot Clear'))) return;
      state.spotResult = { areaId, order: null, refused: outcome.payload.refusal };
      byId('pane-tree').scrollTop = 0;
      showRefusal('Queue Spot Clear', outcome.payload.refusal);
      announce('The engine refused the Spot Clear order. Nothing changed.');
      hooks.refreshReviewPreview();
    } else if (outcome.kind === 'budget') {
      showBudgetExceeded('Queue Spot Clear', outcome.budget);
    } else if (outcome.kind === 'guard') {
      showGuardRefusal('Queue Spot Clear', outcome.status, outcome.error);
    } else if (outcome.kind === 'locked') {
      showLockAlert('Not sent: Queue Spot Clear.');
    } else {
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        'Queue Spot Clear: no confirmed result was received. Do not assume that it happened, or that it did not.');
    }
  }

  export function togglePlannedShelter(orderId) {
    const orders = pendingPlantings();
    const plant = orders.find(o => o.kind === 'Plant' && o.orderId === orderId);
    if (!plant || state.view.approved || state.batch || state.queueRunning) return;
    const shelter = matchingShelterOrder(orders, plant);
    if (shelter) return removePlanting(shelter.orderId);
    run('api/multi/shelter/add', { fence: currentFence(), areaId: plant.areaId, xM: plant.xm, zM: plant.zm },
      'Queue 8-year shelter for ' + orderId, () => announce('Shelter queued for ' + orderId + '.'), 'plan-heading');
  }

  export function onPjShelterAdd() {
    const j = currentJuvenile();
    if (!j || !state.view || state.batch || state.queueRunning) return;
    run('api/multi/shelter/add', { fence: currentFence(), areaId: j.areaId, xM: j.xm, zM: j.zm },
      'Queue 8-year Shelter for ' + j.juvenileId,
      () => announce('Done: 8-year shelter queued as pending for ' + j.juvenileId + ' (not installed until Execute).'),
      'pj-shelter-remove');
  }

  export function onCrop() {
    const areaId = state.areaId;
    const treeId = selectedId();
    if (!treeId || !state.view || state.batch) return;
    const marked = areaView(areaId).cropTreeIds.includes(treeId);
    return sendCropMark(areaId, treeId, !marked, false);
  }

  // Sets (on) or removes the Crop Tree mark of one tree. A player's own change is recorded for Z (undo); the undo itself
  // (asUndo) is not recorded again and says "Undone" so the player hears which change was reversed.
  export function sendCropMark(areaId, treeId, on, asUndo) {
    if (!treeId || !state.view || state.batch) return Promise.resolve();
    return run(on ? 'api/multi/crop/mark' : 'api/multi/crop/unmark', { fence: currentFence(), areaId, treeId },
      label(on ? 'MultiMarkCrop' : 'MultiUnmarkCrop') + ' (' + treeLabel(treeId) + ')',
      () => {
        announce((asUndo ? 'Undone: ' : '') + (on ? 'Retained Crop Tree: ' : 'Removed Crop designation: ') + treeLabel(treeId) + ' in ' + areaName(areaId) + '.');
        if (!asUndo) recordMarkUndo({ kind: 'crop', areaId, treeId, on });
      });
  }

  // Designate / remove a Habitat Tree. The engine keeps it mutually exclusive with Crop and refuses a planned tree.
  export function onHabitat() {
    const areaId = state.areaId;
    const treeId = selectedId();
    if (!treeId || !state.view || state.batch) return;
    const marked = isHabitatTree(areaId, treeId);
    return sendHabitatMark(areaId, treeId, !marked, false);
  }

  export function sendHabitatMark(areaId, treeId, on, asUndo) {
    if (!treeId || !state.view || state.batch) return Promise.resolve();
    return run(on ? 'api/multi/habitat/mark' : 'api/multi/habitat/unmark', { fence: currentFence(), areaId, treeId },
      (on ? 'Designate as Habitat Tree' : 'Remove Habitat Designation') + ' (' + treeLabel(treeId) + ')',
      () => {
        announce((asUndo ? 'Undone: ' : '') + (on ? 'Retained as a Habitat Tree: ' : 'Removed Habitat Tree designation: ') + treeLabel(treeId) + ' in ' +
          areaName(areaId) + '.');
        if (!asUndo) recordMarkUndo({ kind: 'habitat', areaId, treeId, on });
      }, 'habitat-button');
  }

  // Fell this tree on a retained Habitat Tree: an explicit warning first. On confirmation the designation is removed and
  // then the single Fell order is added, as two ordinary engine commands (the engine never fells a Habitat Tree).
  // Repair round 3 (R3-1): a Habitat Tree taken out of the staged extraction rack before a save has no known felling
  // destination; this same question then asks for it (no second question), and its confirm button waits for a choice.
  function openHabitatFellDialog(areaId, treeId) {
    const rackChoice = unknownRackChoices([{ areaId, treeId }]);
    state.habitatFellPending = { areaId, treeId, key: rootKey(), rackChoice: rackChoice.length ? rackChoice : null };
    byId('habitat-fell-text').textContent = treeLabel(treeId) + ' in ' + areaName(areaId) + ' is a retained Habitat Tree. ' +
      'To add it to the Fell Plan, its Habitat designation is removed first. Nothing is cut until you approve and execute the Work Plan.';
    const slot = byId('habitat-fell-choice');
    const confirm = byId('habitat-fell-confirm');
    if (rackChoice.length) {
      slot.replaceChildren(el('p', { class: 'warning', 'data-rack-choice-text': '' }, rackChoiceWords(rackChoice)),
        ...rackChoiceFields('habitat', rackChoice, () => { confirm.disabled = !rackChoicesChosen(slot, rackChoice); }));
      slot.hidden = false;
      confirm.disabled = true;
    } else {
      slot.replaceChildren();
      slot.hidden = true;
      confirm.disabled = false;
    }
    openDialog(byId('habitat-fell-dialog'), byId('habitat-fell-cancel'));
  }

  // Which woodland a view belongs to: the session plus the source identity its fence carries. A new or loaded woodland gets a
  // new session ID; the domain, experiment, manifest hash and area IDs are compared as well so a recovery can never be sent
  // to a different woodland even if its tree IDs happen to be the same.
  function identityOfFence(fence) {
    if (!fence) return null;
    const s = fence.source || {};
    return JSON.stringify([fence.sessionId, s.domain ?? null, s.experimentId ?? null, s.manifestContentHash ?? null, s.areaIds ?? null]);
  }

  function woodlandIdentity() {
    return state.view ? identityOfFence(currentFence()) : null;
  }

  // The fence the Habitat Tree Fell is sent with, chosen immediately before it is sent (nothing awaits between this choice
  // and the request being built). null when the page now shows another woodland (or no fence of the confirmed woodland is
  // known): then nothing may be sent. A frame read after the unmark answered is the newest state of that woodland; if the
  // racks could not be read the shown frame is still the one from before the unmark, so the unmark's own reply is used.
  function habitatFellFence(identity, shownBeforeUnmark, unmarkReplyFence) {
    if (woodlandIdentity() !== identity) return null;
    const shown = currentFence();
    if (JSON.stringify(shown) !== shownBeforeUnmark) return shown;
    return identityOfFence(unmarkReplyFence) === identity ? unmarkReplyFence : null;
  }

  // Fell refusals that mean the Work Plan or woodland was changed after this page last read it (another window or player).
  // After one of these the page cannot vouch for anything else in the plan.
  const CHANGED_ELSEWHERE_CODES = new Set(['PlayerPlanStateStale', 'PlayerSourceStale', 'PlayerSessionMismatch', 'WorkPlanAlreadyApproved']);

  export function onHabitatFellConfirmed() {
    const pending = state.habitatFellPending;
    // The destination chosen in the question (R3-1), read before the dialog closes. Without one nothing is sent.
    const chosen = pending && pending.rackChoice ? rackChoicesChosen(byId('habitat-fell-choice'), pending.rackChoice) : null;
    if (pending && pending.rackChoice && !chosen) return;
    state.habitatFellPending = null;
    byId('habitat-fell-dialog').close();
    // The confirmation belongs to the root it was shown for; anything else re-asks rather than guessing.
    if (!pending || pending.key !== rootKey() || state.batch || !isHabitatTree(pending.areaId, pending.treeId)) return;
    const { areaId, treeId } = pending;
    const dispositions = chosen ? { [treeId]: chosen[rackChoiceKey(pending)] } : null;
    // Captured now, before anything is sent: both follow-up writes (the Fell and any restore) belong to this woodland only.
    const identity = woodlandIdentity();
    const shownBeforeUnmark = JSON.stringify(currentFence());
    state.habitatFellOutcome = null;
    // The Fell is added for the confirmed tree itself (not whatever is selected by now). The two commands cannot be one
    // engine transaction, so a Fell that is not queued puts the Habitat mark back (same woodland only, and only when one
    // authoritative view of it shows that nothing else has claimed the tree since, e.g. a Crop Tree designation) rather
    // than leaving the tree unmarked. A reply whose outcome is unknown is settled by a fresh read or locks the page. refreshFailed: the unmark committed but the frame after it could not be read; the Fell then
    // carries the fence of the unmark's own reply. If another woodland is shown by the time the Fell would be sent, nothing
    // is sent at all.
    const addFellAfterUnmark = async (unmarkPayload, refreshFailed) => {
      const fence = habitatFellFence(identity, shownBeforeUnmark, fenceOfReply(unmarkPayload));
      if (!fence) {
        reportHabitatFellNotSent(treeId, refreshFailed, woodlandIdentity() !== identity);
        return;
      }
      announce('Removed Habitat Tree designation: ' + treeLabel(treeId) + '. ' +
        (refreshFailed ? 'The racks could not be re-read; trying to add it to the Fell Plan.' : 'Adding it to the Fell Plan.'));
      // deferBudgetLock: a 503 payload-budget reply to the Fell is settled below by a fresh read, never guessed.
      await addSequence(areaId, referenceIn(areaId), [treeId], reasonToSend(true), 'reference', { fence, deferBudgetLock: true, dispositions });
      const result = state.batchResult;
      if (result && result.confirmed.includes(treeId)) {
        state.habitatFellOutcome = { treeId, fellQueued: true, restored: null, refreshFailed, frameCurrent: result.frameCurrent };
        // The engine added the Fell, but the page could not read the racks after it, so the map may still show the tree as
        // a Habitat Tree: say what happened and offer the re-read.
        if (!result.frameCurrent) {
          showAlert([el('p', { class: 'alert-title' }, 'Added to the Fell Plan: ' + treeLabel(treeId)),
            el('p', null, 'Its Habitat Tree designation was removed and the engine added the pending Fell, but the racks could not be re-read ' +
              'afterwards, so the map may still show the state from before. Nothing is cut until you approve and execute the Work Plan.'),
            rereadButton()]);
        }
        return;
      }
      if (result && result.unconfirmed && result.unconfirmed.budget) {
        await settleFellAfterBudgetReply(areaId, treeId, result, identity, refreshFailed, fence);
        return;
      }
      await restoreHabitatAfterFailedFell(areaId, treeId, result, identity, refreshFailed);
    };
    run('api/multi/habitat/unmark', { fence: currentFence(), areaId, treeId }, 'Remove Habitat Designation (' + treeLabel(treeId) + ')',
      (payload) => addFellAfterUnmark(payload, false), undefined,
      // A superseded read was answered by a newer one, so the frame is current; any other kind is a real refresh failure.
      { onRefreshFailed: (payload, kind) => addFellAfterUnmark(payload, kind !== 'superseded'),
        // No confirmed reply to the unmark (lost, or a 503 payload-budget reply after it may have committed): commands are
        // locked until a re-read and no Fell is sent.
        unconfirmedNote: 'No Fell order was sent. Re-read the current state, then check whether ' + treeLabel(treeId) + ' is still a Habitat Tree.',
        onUnconfirmed: (kind) => {
          state.habitatFellOutcome = { treeId, fellQueued: false, fellSent: false, restored: false, sessionChanged: false,
            unmarkCode: kind === 'budget' ? 'MultiViewPayloadBudgetExceeded' : 'Unconfirmed', fellCode: 'NotSent', markCode: 'NotSent', refreshFailed: false };
        } });
  }

  // The tree's state in ONE authoritative view of the confirmed woodland, for the Habitat Tree recovery: preferably a fresh
  // read-only GET api/multi/view (published only when it is a direct frame of at most two areas that passes the schema; a
  // multi-lane stand is published from its lane reads only), otherwise the given engine reply (the Fell refusal) with its
  // own view and fence, otherwise null: the state is unavailable and nothing may be compensated. A view is authoritative for
  // the tree only when it carries the tree's own row: a frame without it says nothing about the tree (R5-3), so it is
  // neither used nor published.
  async function authoritativeTreeState(areaId, treeId, identity, replyPayload) {
    const read = await call('api/multi/view');
    const fresh = read.kind === 'ok' ? treeStateOfPayload(read.payload, areaId, treeId, identity) : null;
    if (fresh) {
      let published = false;
      if (!isMultiLaneStand() && read.payload.view.areas.length < 3) published = applyPayload(read.payload, false);
      return { ...fresh, source: 'view', published };
    }
    const fromReply = treeStateOfPayload(replyPayload, areaId, treeId, identity);
    return fromReply ? { ...fromReply, source: 'reply', published: false } : null;
  }

  // The tree's state in one engine payload when that payload is a schema-checked view of the confirmed woodland that carries
  // the tree's row; otherwise null.
  function treeStateOfPayload(payload, areaId, treeId, identity) {
    if (!payload || !checkedFrame(payload) || identityOfFence(fenceOfView(payload.view)) !== identity) return null;
    const st = treeStateIn(payload, areaId, treeId);
    return st.exists ? st : null;
  }

  // Two fences are byte-identical: same session, same source token and same plan-state revision. Every engine command that
  // changes the plan or the woodland advances one of them.
  function sameFence(a, b) {
    return Boolean(a && b) && JSON.stringify([a.sessionId, a.source, a.planStateRevision]) === JSON.stringify([b.sessionId, b.source, b.planStateRevision]);
  }

  // What one authoritative tree state shows, in plain words, without saying who made it so.
  function describeTreeState(st, name) {
    if (st.approvedFell) return 'a Fell of ' + name + ' is in the approved Work Plan';
    if (st.pendingFell) return 'a Fell of ' + name + ' is pending in the Work Plan';
    if (st.crop) return name + ' is a Crop Tree';
    if (st.habitat) return name + ' is a Habitat Tree';
    if (st.prune) return 'a Prune of ' + name + ' is pending or approved in the Work Plan';
    if (!st.living) return name + ' is no longer a living tree';
    return name + ' has no designation and no order';
  }

  function checkedFrame(payload) {
    try {
      expandCompactLanePayload(payload);
      return Boolean(payload && payload.view && Array.isArray(payload.view.areas) && Array.isArray(payload.view.pending));
    } catch {
      return false;
    }
  }

  // Designations and orders of one tree in one engine view; fence is that same view's fence, so a mark sent with it is
  // refused if anything changed after this state was checked.
  function treeStateIn(payload, areaId, treeId) {
    const view = payload.view;
    const area = view.areas.find((a) => a.areaId === areaId) || null;
    const tree = area && Array.isArray(area.trees) ? area.trees.find((t) => t.treeId === treeId) || null : null;
    const ofTree = (order) => order && order.areaId === areaId && order.treeId === treeId;
    const s4 = payload.stage4 || null;
    return {
      fence: fenceOfView(view),
      exists: Boolean(tree),
      living: Boolean(tree && tree.isLiving),
      crop: Boolean(area && Array.isArray(area.cropTreeIds) && area.cropTreeIds.includes(treeId)),
      habitat: Boolean(area && Array.isArray(area.habitatTreeIds) && area.habitatTreeIds.includes(treeId)),
      pendingFell: view.pending.some(ofTree),
      approvedFell: Boolean(view.approved && Array.isArray(view.approved.orders) && view.approved.orders.some(ofTree)),
      prune: Boolean(s4 && ((s4.pendingPrunes || []).some(ofTree) || (s4.approvedPrunes || []).some(ofTree))),
    };
  }

  // Whether the Habitat mark may be put back, judged only from one authoritative tree state. Anything another window or
  // player did to the tree since the unmark wins: the page never overwrites it.
  function habitatRestoreDecision(st, treeId) {
    const name = treeLabel(treeId);
    if (st.crop) {
      return { send: false, conflict: 'Crop', text: 'Another change designated ' + name + ' as a Crop Tree after this page removed its Habitat ' +
        'designation. The Crop Tree designation was kept untouched, and its Habitat Tree designation was not restored (a tree cannot be both). ' +
        'Check the Work Plan.' };
    }
    if (st.pendingFell || st.approvedFell) {
      return { send: false, conflict: 'Fell', text: 'A Fell of ' + name + ' is ' + (st.approvedFell ? 'in the approved Work Plan' : 'pending in the Work Plan') +
        ' now (not added by this page), so its Habitat Tree designation was not restored. Check the Work Plan.' };
    }
    if (st.prune) {
      return { send: false, conflict: 'Prune', text: 'A Prune of ' + name + ' is pending or approved in the Work Plan now (from another window or player), ' +
        'so its Habitat Tree designation was not restored. Check the Work Plan.' };
    }
    if (st.habitat) {
      return { send: false, conflict: 'AlreadyHabitat', text: name + ' is already a Habitat Tree again (changed elsewhere), so no designation needed to be restored.' };
    }
    if (!st.exists) {
      // Never reached through authoritativeTreeState (a frame without the row is not authoritative); kept so a missing row
      // can never be mistaken for a dead tree.
      return { send: false, conflict: 'Unavailable', text: 'The current state of ' + name + ' could not be read, so its Habitat Tree designation was not restored.' };
    }
    if (!st.living) {
      return { send: false, conflict: 'NotLiving', text: name + ' is no longer a living tree in this woodland, so its Habitat Tree designation was not restored.' };
    }
    return { send: true };
  }

  // The unmark committed but no Fell was sent: the page now shows another woodland (started or loaded elsewhere before the
  // Fell could be sent), or no fence of the confirmed woodland is known. Nothing is sent to any woodland.
  function reportHabitatFellNotSent(treeId, refreshFailed, sessionChanged) {
    state.habitatFellOutcome = { treeId, fellQueued: false, fellSent: false, restored: false, sessionChanged, fellCode: 'NotSent', markCode: 'NotSent', refreshFailed };
    hooks.renderAll();
    const title = 'Fell order not sent: ' + treeLabel(treeId);
    showAlert([el('p', { class: 'alert-title' }, title), el('p', null, sessionChanged
      ? 'The woodland changed after the Habitat Tree designation was removed: another woodland was started or loaded before the Fell ' +
        'could be added. No Fell order was sent, nothing was changed or marked in the woodland now shown, and the designation removed ' +
        'in the previous woodland was not restored.'
      : 'Its Habitat Tree designation was removed, but the page could not confirm the woodland\'s current state, so no Fell order was ' +
        'sent. Re-read the current state, then designate it again or add the Fell.'), rereadButton()]);
    announce(title + (sessionChanged ? '. The woodland changed: nothing was sent to the woodland now shown.' : '. Nothing else was sent.'));
  }

  // Runs one recovery read with the page marked busy.
  async function busyRead(work) {
    state.busy = true;
    document.documentElement.classList.add('busy');
    try {
      return await work();
    } finally {
      state.busy = false;
      document.documentElement.classList.remove('busy');
    }
  }

  // The reply to the Fell was replaced by HTTP 503 MultiViewPayloadBudgetExceeded. The host runs a command before it applies
  // the response size limit, so the Fell may have been added: only a read of the same woodland that carries the tree's row
  // can say anything, and even then a later view cannot attribute an order to THIS request (R5-1):
  // - a Fell of the tree is pending or approved now: nothing is restored; the page reports that Fell as the Work Plan's
  //   current state and says it cannot confirm whether its own request added it;
  // - no Fell, and the read's fence is byte-identical to the fence the Fell carried: nothing changed in the woodland since
  //   the Fell was sent, so the Fell did not commit; the restore goes through the same checks as after a refusal, with that
  //   read's fence;
  // - no Fell, but the fence moved: the Fell may have committed and then been approved-and-cancelled or removed, or another
  //   client changed the plan; the outcome is unconfirmed, nothing is restored and commands lock;
  // - unreadable (failed read, other woodland, no row for the tree): commands lock and nothing is claimed or restored.
  async function settleFellAfterBudgetReply(areaId, treeId, result, identity, refreshFailed, fellFence) {
    const fellCode = 'MultiViewPayloadBudgetExceeded';
    const name = treeLabel(treeId);
    const budgetNote = 'Its Habitat Tree designation was removed. The reply to this page\'s request to add the Fell of ' + name + ' exceeded the ' +
      'active size limit (MultiViewPayloadBudgetExceeded, HTTP 503), so the page did not receive the engine\'s answer.';
    const st = woodlandIdentity() === identity ? await busyRead(() => authoritativeTreeState(areaId, treeId, identity, null)) : null;
    if (!st) {
      state.habitatFellOutcome = { treeId, fellQueued: null, restored: false, sessionChanged: false, fellCode, markCode: 'NotSent', refreshFailed, stateUnavailable: true };
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        budgetNote + ' The Fell may or may not have been added, and the page could not read the tree\'s current state in this woodland ' +
        'to find out. The designation was not restored. Re-read the current state and check the Work Plan.');
      return;
    }
    if (st.pendingFell || st.approvedFell) {
      // A multi-lane stand is published from its lane reads only: try them once so the map shows the current Fell.
      let frameCurrent = st.published;
      if (!frameCurrent && isMultiLaneStand()) {
        frameCurrent = (await busyRead(() => refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Add to Fell plan', { silentBudget: true }))).kind === 'ok';
      }
      const where = st.approvedFell ? 'approved' : 'pending';
      result.currentState = describeTreeState(st, name) + ' now; this page cannot confirm whether its own request added it';
      result.frameCurrent = frameCurrent;
      state.habitatFellOutcome = { treeId, fellQueued: null, fellPresent: st.approvedFell ? 'Approved' : 'Pending', attribution: 'Unconfirmed',
        restored: false, sessionChanged: false, fellCode, markCode: 'NotSent', stateSource: st.source, refreshFailed, frameCurrent };
      // A Fell of the tree is in the plan, so the reason that went with this request has served its purpose: the ordinary
      // completion cleanup, as after a confirmed Fell.
      resetReasonPicker();
      hooks.renderAll();
      const title = 'A Fell of ' + name + ' is ' + (st.approvedFell ? 'in the approved Work Plan' : 'pending in the Work Plan');
      showAlert([el('p', { class: 'alert-title' }, title),
        el('p', null, budgetNote + ' A fresh read of the woodland shows a ' + where + ' Fell of ' + name + ', but a later read cannot show who ' +
          'added it: this page cannot confirm whether its own request added that Fell. The Habitat Tree designation was not restored. ' +
          'Check the Work Plan. Nothing is cut until ' + (st.approvedFell ? 'the approved Work Plan is executed.' : 'you approve and execute the Work Plan.') +
          (frameCurrent ? '' : ' The racks could not be re-read yet, so the map may still show the state from before.')),
        frameCurrent ? null : rereadButton()]);
      announce(title + '. This page cannot confirm whether its own request added it.');
      return;
    }
    if (!sameFence(st.fence, fellFence)) {
      const moved = fellFence && st.fence && fellFence.sessionId === st.fence.sessionId && JSON.stringify(fellFence.source) === JSON.stringify(st.fence.source)
        ? 'plan-state revision ' + fellFence.planStateRevision + ' to ' + st.fence.planStateRevision : 'its source revision';
      state.habitatFellOutcome = { treeId, fellQueued: null, restored: false, sessionChanged: false, fellCode, markCode: 'NotSent', refreshFailed,
        outcomeUnconfirmed: true, stateSource: st.source, current: describeTreeState(st, name) };
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        budgetNote + ' A fresh read shows no Fell of ' + name + ' in the Work Plan now, but the woodland changed after the request was sent (' +
        moved + '): the Fell may have been added and then removed or cancelled, or another window or player changed the plan. The page cannot ' +
        'tell what happened to its own request. Currently ' + describeTreeState(st, name) + '. The Habitat Tree designation was not restored. ' +
        'Re-read the current state and check the Work Plan.');
      return;
    }
    // Same full fence and no Fell of the tree: the engine bumps the plan-state revision on every committed Fell add (and on
    // any later removal), so this request did not commit. The original Add result is resolved as a confirmed non-commit;
    // the Habitat restore below is a separate command with its own (possibly uncertain) outcome.
    if (result.unconfirmed) {
      result.notCommitted = { treeId: result.unconfirmed.treeId, detail: 'the Work Plan was unchanged since the request ' +
        '(same plan-state revision ' + st.fence.planStateRevision + ', no Fell of ' + name + '), so the Fell was not added' };
      result.unconfirmed = null;
    }
    await applyHabitatRestore(areaId, treeId, st, { fellCode, refreshFailed, budgetReply: true, frameCurrent: false, identity });
  }

  // The Fell after the unmark was not queued (refused, e.g. a stale fence after another change, or not sent). Never in another
  // woodland: if the session/source identity captured at confirmation no longer matches the current fence or the fence of
  // the engine's refusal reply, or the engine said the session changed, no mark is sent at all. Otherwise the tree's state is
  // taken from one authoritative view of that woodland (authoritativeTreeState) and the mark is sent only when that state
  // allows it, with that view's fence. When the outcome of the Fell is unknown (commands locked until a re-read) nothing is
  // guessed: the alert says what to check.
  async function restoreHabitatAfterFailedFell(areaId, treeId, result, identity, refreshFailed) {
    const fellCode = result && result.refused ? result.refused.code : result && result.guard ? result.guard.code : 'NotSent';
    const title = 'Fell order not queued: ' + treeLabel(treeId);
    const refreshNote = refreshFailed ? 'The racks could not be re-read after the designation was removed. ' : '';
    if (!result || result.unconfirmed || state.lock) {
      state.habitatFellOutcome = { treeId, fellQueued: null, restored: false, fellCode: result && result.unconfirmed ? 'Unconfirmed' : fellCode, refreshFailed };
      showAlert([el('p', { class: 'alert-title' }, 'Fell order not confirmed: ' + treeLabel(treeId)),
        el('p', null, refreshNote + 'Its Habitat Tree designation was removed. Re-read the current state, then designate it again or add the Fell.')]);
      return;
    }
    const replyFence = result.replyFence || null;
    if (woodlandIdentity() !== identity || fellCode === 'PlayerSessionMismatch' || (replyFence && identityOfFence(replyFence) !== identity)) {
      state.habitatFellOutcome = { treeId, fellQueued: false, restored: false, sessionChanged: true, fellCode, markCode: 'NotSent', refreshFailed };
      hooks.renderAll();
      showAlert([el('p', { class: 'alert-title' }, title), el('p', { 'data-refusal-code': fellCode }, refreshNote +
        'The woodland changed before the Fell was added: another woodland was started or loaded. The Fell was not added, ' +
        'the Habitat Tree designation removed in the previous woodland was not restored, and nothing was marked in the woodland now shown.')]);
      announce(title + '. The woodland changed: nothing was restored or marked in the new woodland.');
      return;
    }
    const st = await busyRead(() => authoritativeTreeState(areaId, treeId, identity, result.replyPayload));
    if (!st) {
      state.habitatFellOutcome = { treeId, fellQueued: false, restored: false, sessionChanged: false, fellCode, markCode: 'NotSent', refreshFailed, stateUnavailable: true };
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        refreshNote + 'The engine did not add the Fell of ' + treeLabel(treeId) + '. The page could not confirm the tree\'s current ' +
        'state, so its Habitat Tree designation was not restored: do not assume that it is marked. Re-read the current state and check the Work Plan.');
      return;
    }
    await applyHabitatRestore(areaId, treeId, st, { fellCode, refreshFailed, budgetReply: false, frameCurrent: Boolean(result.frameCurrent), identity });
  }

  // Puts the Habitat mark back only when the authoritative tree state st allows it, with st's own fence, and tells the
  // player exactly what this page knows.
  async function applyHabitatRestore(areaId, treeId, st, ctx) {
    const { fellCode, refreshFailed } = ctx;
    const title = 'Fell order not queued: ' + treeLabel(treeId);
    const refreshNote = refreshFailed ? 'The racks could not be re-read after the designation was removed. ' : '';
    const notAdded = ctx.budgetReply
      ? 'The engine\'s reply to the Fell was larger than the size limit (HTTP 503); a fresh read of the woodland shows no Fell of ' + treeLabel(treeId) +
        ' and the same plan-state revision the Fell was sent with, so nothing changed and the Fell was not added'
      : 'The engine did not add the Fell';
    // After a 503 the restore is reached only when the plan-state revision is unchanged since the Fell was sent: nothing else
    // changed, so the elsewhere note applies only to refusals and refresh failures.
    const elsewhereNote = (pendingNow) => CHANGED_ELSEWHERE_CODES.has(fellCode) || refreshFailed
      ? ' The Work Plan may have been changed elsewhere before the Fell arrived, so orders from another window or player' +
        (pendingNow ? ' — a Fell of ' + treeLabel(treeId) + ' is pending in it now —' : ', including a Fell of this tree,') +
        ' may still be pending or approved: check the Work Plan.'
      : '';
    const decision = habitatRestoreDecision(st, treeId);
    if (!decision.send) {
      const frameCurrent = ctx.frameCurrent || st.published;
      state.habitatFellOutcome = { treeId, fellQueued: false, restored: false, sessionChanged: false, fellCode, markCode: 'NotSent',
        conflict: decision.conflict, stateSource: st.source, refreshFailed, frameCurrent };
      hooks.renderAll();
      showAlert([el('p', { class: 'alert-title' }, title), el('p', null, refreshNote + notAdded + '. ' + decision.text +
        (decision.conflict === 'Fell' ? '' : elsewhereNote(false)) +
        (frameCurrent ? '' : ' The racks could not be re-read afterwards, so the map may show an older state.')), frameCurrent ? null : rereadButton()]);
      announce(title + '. ' + (decision.conflict === 'Crop' ? 'It is now a Crop Tree: the Habitat Tree designation was not restored.' :
        decision.conflict === 'AlreadyHabitat' ? 'It is already a Habitat Tree.' : 'The Habitat Tree designation was not restored.'));
      return;
    }
    state.busy = true;
    document.documentElement.classList.add('busy');
    let outcome;
    let markFrameCurrent = false;
    try {
      outcome = await call('api/multi/habitat/mark', { fence: st.fence, areaId, treeId });
      if (outcome.kind === 'ok' || outcome.kind === 'refused') {
        if (isMultiLaneStand()) markFrameCurrent = (await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Restore Habitat designation')).kind === 'ok';
        else markFrameCurrent = applyPayload(outcome.payload, false);
      }
    } finally {
      state.busy = false;
      document.documentElement.classList.remove('busy');
    }
    if (outcome.kind === 'transport' || outcome.kind === 'unconfirmed' || outcome.kind === 'budget') {
      // The restore was sent but no usable answer came back (lost, or a 503 payload-budget reply that may follow a committed
      // mark): it may or may not have landed. Nothing is guessed.
      state.habitatFellOutcome = { treeId, fellQueued: false, restored: null, sessionChanged: false, fellCode,
        markCode: outcome.kind === 'budget' ? 'MultiViewPayloadBudgetExceeded' : 'Unconfirmed', refreshFailed };
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        notAdded + ' for ' + treeLabel(treeId) + '. Restoring its Habitat Tree designation got no confirmed result' +
        (outcome.kind === 'budget' ? ' (the reply exceeded the size limit, HTTP 503, and the mark may already have been applied)' : '') +
        ': do not assume that it was restored, or that it was not.');
      return;
    }
    const restored = outcome.kind === 'ok';
    const markCode = restored ? null : outcome.kind === 'refused' ? outcome.payload.refusal.code : outcome.kind;
    if (!restored) {
      await reportRestoreRefused(areaId, treeId, outcome, markCode, markFrameCurrent, { ...ctx, notAdded, refreshNote, title, stateSource: st.source });
      return;
    }
    state.habitatFellOutcome = { treeId, fellQueued: false, restored, sessionChanged: false, fellCode, markCode, stateSource: st.source, refreshFailed, frameCurrent: markFrameCurrent };
    hooks.renderAll();
    // Only what this page knows: the Fell was not added by it, and the designation came back in this same woodland.
    // After a refusal that means someone else changed the plan, nothing else is vouched for.
    const item = itemOf(areaId, treeId);
    showAlert([el('p', { class: 'alert-title' }, title), el('p', null, refreshNote +
        notAdded + ', so the Habitat Tree designation was restored in this woodland. This page made no other change.' +
        elsewhereNote(Boolean(item && item.status === 'PendingFell')) +
      (markFrameCurrent ? '' : ' The racks could not be re-read afterwards, so the map may show an older state.')), markFrameCurrent ? null : rereadButton()]);
    announce(title + '. Habitat Tree designation restored.');
  }

  // The compensating Habitat mark was refused (R5-2), e.g. PlayerPlanStateStale because a Crop Tree designation landed between
  // the recovery read and the mark. No second mark is ever sent. The tree's resulting state is taken from the refusal reply's
  // own view when it is a checked view of the confirmed woodland with the tree's row, otherwise from a fresh authoritative
  // read; the player is told exactly what that state shows. Unreadable: commands lock and nothing about the tree is claimed.
  async function reportRestoreRefused(areaId, treeId, outcome, markCode, markFrameCurrent, ctx) {
    const { fellCode, refreshFailed, notAdded, refreshNote, title, identity } = ctx;
    const name = treeLabel(treeId);
    const fromReply = outcome.kind === 'refused' ? treeStateOfPayload(outcome.payload, areaId, treeId, identity) : null;
    const after = fromReply ? { ...fromReply, source: 'markReply', published: markFrameCurrent }
      : woodlandIdentity() === identity ? await busyRead(() => authoritativeTreeState(areaId, treeId, identity, null)) : null;
    const base = { treeId, fellQueued: false, restored: false, sessionChanged: false, fellCode, markCode, stateSource: ctx.stateSource, refreshFailed };
    const didNotApply = notAdded + '. Restoring its Habitat Tree designation was refused, so the restore did not apply.';
    if (!after) {
      state.habitatFellOutcome = { ...base, afterState: null, stateUnavailable: true };
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        refreshNote + didNotApply + ' The tree\'s current state could not be read, so the page does not know whether ' + name + ' now has a ' +
        'designation or an order: re-read the current state and check the Work Plan.');
      return;
    }
    const plain = !after.crop && !after.habitat && !after.pendingFell && !after.approvedFell && !after.prune && after.living;
    const current = describeTreeState(after, name);
    const frameCurrent = markFrameCurrent || Boolean(after.published);
    state.habitatFellOutcome = { ...base, afterState: { source: after.source, crop: after.crop, habitat: after.habitat, pendingFell: after.pendingFell,
      approvedFell: after.approvedFell, prune: after.prune, living: after.living }, frameCurrent };
    hooks.renderAll();
    const detail = after.crop
      ? ' The current state shows that ' + name + ' is now a Crop Tree: the Crop Tree designation was preserved, and its Habitat Tree designation ' +
        'was not restored (a tree cannot be both). Check the Work Plan.'
      : after.habitat
        ? ' The current state shows that ' + name + ' is a Habitat Tree, so no further change is needed.'
        : plain
          ? ' The current state shows ' + name + ' with no designation and no order: designate it again or add the Fell.'
          : ' The current state shows that ' + current + '. Check the Work Plan.';
    showAlert([el('p', { class: 'alert-title' }, title), el('p', { 'data-refusal-code': markCode }, refreshNote + didNotApply + detail +
      (frameCurrent ? '' : ' The racks could not be re-read afterwards, so the map may show an older state.')), frameCurrent ? null : rereadButton()]);
    announce(title + '. The Habitat Tree restore did not apply; ' + current + '.');
  }

  // options.keepFocus (the Spacebar path): keyboard focus stays where it is (the map) instead of moving to the Add button or
  // the result box, so Tab / Shift+Tab keep cycling trees without another click on the map. The result is still announced.
  export function onAdd(event, options) {
    event?.preventDefault();
    const areaId = state.areaId;
    const reference = referenceIn(areaId);
    const report = currentReport();
    if (!state.view || state.busy || state.batch || !reference || !report) return;
    if (refusedByLock('Add selected trees to the Work Plan')) return;
    if (!addAvailability().ok) return;
    const chosen = new Set(draftOf(areaId));
    const ids = report.topFive.map((n) => n.treeId).filter((id) => chosen.has(id) && !blockedReason(areaId, id));
    if (ids.length === 0) return;
    const keepFocus = Boolean(options && options.keepFocus);
    // A staged rack's tree whose earlier destination the save did not keep: the player chooses it first (R3-1).
    const unknown = unknownRackChoices(ids.map((treeId) => ({ areaId, treeId })));
    if (unknown.length === 0) {
      addSequence(areaId, reference, ids, reasonToSend(false), 'competitors', { keepFocus });
      return;
    }
    askRackChoice(unknown, 'Add to Fell Plan with this choice').then((chosen) => {
      if (!chosen || !state.view || state.busy || state.batch || refusedByLock('Add selected trees to the Work Plan')) return;
      addSequence(areaId, reference, ids, reasonToSend(false), 'competitors', { keepFocus, dispositions: byTreeId(unknown, chosen) });
    });
  }

  export function onAddReference() {
    const areaId = state.areaId;
    const treeId = selectedId();
    const item = treeId ? itemOf(areaId, treeId) : null;
    if (!state.view || state.busy || state.batch || !item || item.status !== 'Living' || item.isCrop) return;
    if (refusedByLock('Add ' + treeLabel(treeId) + ' to the Work Plan')) return;
    if (state.view.approved) {
      showAlert([el('p', { class: 'alert-title' }, 'The plan is approved'), el('p', null, recoveryFor('WorkPlanAlreadyApproved'))]);
      return;
    }
    if (isHabitatTree(areaId, treeId)) { openHabitatFellDialog(areaId, treeId); return; }
    // A tree taken out of the staged extraction rack goes back into the rack, not in as ordinary thinning.
    if (rackReturnable(areaId, treeId)) { returnRackTreesAsking([{ areaId, treeId }], 'Add to Fell Plan with this choice'); return; }
    addSequence(areaId, referenceIn(areaId), [treeId], reasonToSend(true), 'reference');
  }

  // ---- Scenario 2: extraction rack orders back into the plan they came from -----------------------------------------------
  // The server decides which trees may return (economy.extractionRacks.staged.returnableTrees); the page never works that out.
  // Every Fell add on Scenario 2 goes through the engine's rack-order choke point, so a returnable tree sent through the
  // ordinary pending/add also goes back into the rack. These calls use the return route directly for a clearer message. A
  // tree comes back with the felling destination it had when it was taken out while the server remembers it (this session;
  // the Put back note says beforehand when it does not); Z names the destination it recorded itself.
  const RACK_RETURN_ORDERS_PATH = 'api/multi/extraction-rack/return-orders';
  const RACK_RETURN_TO_DRAFT_PATH = 'api/multi/extraction-rack/return-to-draft';
  function stagedRack() {
    return state.economy && state.economy.extractionRacks ? state.economy.extractionRacks.staged || null : null;
  }
  export function rackReturnable(areaId, treeId) {
    const staged = stagedRack();
    return Boolean(staged && Array.isArray(staged.returnableTrees) && staged.returnableTrees.some((t) => t.areaId === areaId && t.treeId === treeId));
  }
  function rackStateWords(payload) {
    const staged = payload && payload.economy && payload.economy.extractionRacks ? payload.economy.extractionRacks.staged : null;
    if (!staged) return '';
    return staged.isComplete ? ' The extraction rack is complete again (' + staged.stagedCount + ' trees).'
      : ' The extraction rack has ' + staged.stagedCount + ' of its ' + staged.expectedCount + ' trees.';
  }
  // items: [{ areaId, treeId, disposition?, dispositionLabel?, uncrop? }]. asUndo: Z put it back. Resolves true once committed.
  export async function returnRackOrders(items, asUndo) {
    if (!state.view || state.batch || !Array.isArray(items) || items.length === 0) return false;
    const one = items.length === 1 ? items[0] : null;
    const what = (asUndo ? 'Undo: put ' : 'Put ') + (one ? treeLabel(one.treeId) : items.length + ' trees') + ' back in the extraction rack';
    let done = false;
    // No destination named: the server gives back the one the order had when it was taken out (or Sell & Extract, unknown).
    const orders = items.map((i) => Object.assign({ areaId: i.areaId, treeId: i.treeId, removeCropMark: Boolean(i.uncrop) },
      i.disposition ? { disposition: i.disposition } : {}));
    await run(RACK_RETURN_ORDERS_PATH, { fence: currentFence(), orders }, what, (payload) => {
      done = true;
      const subject = one ? treeLabel(one.treeId) + (one.uncrop ? ' is no longer a Crop Tree and' : '') + ' is' : items.length + ' trees are';
      announce((asUndo ? 'Undone: ' : 'Done: ') + subject + ' back in the extraction rack as pending' + returnedChoiceWords(items) + '.' +
        rackStateWords(payload) + ' Nothing has been cut.');
    }, 'plan-heading');
    return done;
  }
  // The felling destinations the server now holds for returned trees, in words.
  export function returnedChoiceWords(items) {
    const shown = items.map((i) => stemDispositionInfo(i.areaId, i.treeId));
    if (shown.length === 1) return ', felling choice ' + shown[0].label;
    const counts = new Map();
    for (const s of shown) counts.set(s.label, (counts.get(s.label) || 0) + 1);
    return ' (felling choices: ' + [...counts].map(([name, n]) => n + ' ' + name).join(', ') + ')';
  }
  // The partial-rack note's button: every tree the server says can go straight back.
  export function putBackRackTrees() {
    const staged = stagedRack();
    if (!staged || !Array.isArray(staged.returnableTrees) || staged.returnableTrees.length === 0) return Promise.resolve(false);
    if (state.busy || refusedByLock('Put trees back in the extraction rack')) return Promise.resolve(false);
    // Each tree gets the one it had when it was taken out; one the save did not keep is asked for first (R3-1).
    return returnRackTreesAsking(staged.returnableTrees.map((t) => ({ areaId: t.areaId, treeId: t.treeId })),
      staged.returnableTrees.length === 1 ? 'Put back with this choice' : 'Put back with these choices');
  }

  // ---- Repair round 3 (R3-1): a rack tree whose earlier felling destination the save did not keep -------------------------
  // Saves keep no felling destinations (Policy A), so after a Load the server cannot say what a tree taken out of the staged
  // rack before saving was. Every page control that puts such a tree back (Fell this tree, the Habitat question, competitor
  // ticks and Space, Put back, Extend Treatment accept) first says so and lets the player choose; nothing is sent until they
  // confirm, and Cancel changes nothing. A destination the server knows (this session) is used with no question, as before.
  const RACK_CHOICES = [['SellAndExtract', 'Sell & Extract'], ['KeepForUse', 'Keep for Own Use'], ['LeaveAsDeadwood', 'Leave as Fallen Deadwood']];
  function rackChoiceKey(item) { return item.areaId + '|' + item.treeId; }
  function rackChoiceNames(items) {
    const names = items.map((i) => treeLabel(i.treeId));
    return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }
  export function rackChoiceWords(items) {
    const one = items.length === 1;
    return rackChoiceNames(items) + (one ? ' goes' : ' go') + ' back into the extraction rack. ' +
      (one ? 'Its earlier felling choice was' : 'Their earlier felling choices were') + ' not kept by the save, so choose ' +
      (one ? 'it' : 'them') + ' now. Nothing is sent until you confirm.';
  }
  // One group of three radio buttons per tree, none chosen; onChange runs after every pick.
  function rackChoiceFields(scope, items, onChange) {
    return items.map((item) => {
      const name = 'rack-choice-' + scope + '-' + item.areaId + '-' + item.treeId;
      return el('fieldset', { class: 'rack-choice', 'data-rack-choice-tree': rackChoiceKey(item) },
        el('legend', null, 'Felling choice for ' + treeLabel(item.treeId)),
        ...RACK_CHOICES.map(([value, text]) => {
          const input = el('input', { type: 'radio', name, value, 'data-rack-choice-value': value });
          input.addEventListener('change', onChange);
          return el('label', { class: 'rack-choice-option' }, input, ' ' + text);
        }));
    });
  }
  // { 'areaId|treeId': destination } once every tree has a choice; otherwise null.
  function rackChoicesChosen(box, items) {
    const chosen = {};
    for (const item of items) {
      const group = [...box.querySelectorAll('fieldset[data-rack-choice-tree]')].find((f) => f.getAttribute('data-rack-choice-tree') === rackChoiceKey(item));
      const picked = group ? group.querySelector('input[type="radio"]:checked') : null;
      if (!picked) return null;
      chosen[rackChoiceKey(item)] = picked.value;
    }
    return chosen;
  }
  function byTreeId(items, chosen) {
    const out = {};
    for (const item of items) out[item.treeId] = chosen[rackChoiceKey(item)];
    return out;
  }
  // Opens the rack-choice question for items (each { areaId, treeId }); resolves { 'areaId|treeId': destination } when the
  // player confirms, or null when they cancel, close it, or the woodland or Work Plan changed while it was open.
  let rackChoiceAnswer = null;
  let rackChoiceWired = false;
  export function askRackChoice(items, confirmText) {
    const dialog = byId('rack-choice-dialog');
    if (!dialog || dialog.open || rackChoiceAnswer || !Array.isArray(items) || items.length === 0) return Promise.resolve(null);
    if (!rackChoiceWired) {
      rackChoiceWired = true;
      byId('rack-choice-confirm').addEventListener('click', () => settleRackChoice(true));
      byId('rack-choice-cancel').addEventListener('click', () => settleRackChoice(false));
      dialog.addEventListener('close', () => { settleRackChoice(false); returnFocus(); });
    }
    const box = byId('rack-choice-box');
    const confirm = byId('rack-choice-confirm');
    byId('rack-choice-title').textContent = items.length === 1 ? 'Choose the felling choice for ' + treeLabel(items[0].treeId)
      : 'Choose the felling choices for ' + items.length + ' trees';
    byId('rack-choice-text').textContent = rackChoiceWords(items);
    confirm.textContent = confirmText;
    confirm.disabled = true;
    box.replaceChildren(...rackChoiceFields('dialog', items, () => { confirm.disabled = !rackChoicesChosen(box, items); }));
    openDialog(dialog, byId('rack-choice-cancel'));
    return new Promise((resolve) => { rackChoiceAnswer = { resolve, items, key: rootKey() }; });
  }
  function settleRackChoice(confirmed) {
    const pending = rackChoiceAnswer;
    rackChoiceAnswer = null;
    let answer = pending && confirmed ? rackChoicesChosen(byId('rack-choice-box'), pending.items) : null;
    const dialog = byId('rack-choice-dialog');
    if (dialog.open) dialog.close();
    if (!pending) return;
    if (answer && pending.key !== rootKey()) {
      answer = null;
      announce('Not sent: the woodland or Work Plan changed while the question was open. Nothing was changed; try again.');
    } else if (!answer) {
      announce('Cancelled: nothing was sent and the extraction rack is unchanged.');
    }
    pending.resolve(answer);
  }
  // Puts rack trees back through the return route, asking first for any whose destination the save did not keep.
  async function returnRackTreesAsking(items, confirmText) {
    const unknown = unknownRackChoices(items);
    if (unknown.length === 0) return returnRackOrders(items, false);
    const chosen = await askRackChoice(unknown, confirmText);
    if (!chosen || !state.view || state.busy || state.batch || refusedByLock('Put trees back in the extraction rack')) return false;
    return returnRackOrders(items.map((i) => chosen[rackChoiceKey(i)] ? Object.assign({}, i, { disposition: chosen[rackChoiceKey(i)] }) : i), false);
  }

  function rackRemovalUndo({ areaId, treeId, reason }) {
    const shown = stemDispositionInfo(areaId, treeId);
    const disposition = shown.disposition !== 'SellAndExtract' ? shown.disposition : null;
    return { kind: 'rack-order-out', areaId, treeId, treeIds: [treeId], reason, disposition, dispositionLabel: disposition ? shown.label : null };
  }

  // asUndo (Z): the announcement says the add was undone. Only a PENDING order is ever removed this way (main.js checks).
  // Scenario 2: removing one order of the staged extraction rack is recorded for Z with its felling choice, so the order can
  // go back into the rack (commands above); the removal itself turns the rest into ordinary thinning, and the player hears so.
  // The last order of a staged rack is different: once it is out there is no rack in the plan to return it to (the engine
  // keeps its rack reason only for a staged rack), so no undo is offered and the player is told to choose the position again.
  export function removePending(areaId, treeId, asUndo) {
    if (!areaId || !treeId || state.batch) return Promise.resolve();
    const order = !asUndo && state.view ? (state.view.pending || []).find((o) => o.areaId === areaId && o.treeId === treeId) : null;
    const rack = order && isRackOrderReason(order.reason) ? order : null;
    const undo = rack && rackRemovalUndo(rack);
    const last = Boolean(rack) && (state.view.pending || []).filter((o) => o.reason === rack.reason).length === 1;
    return run('api/multi/pending/remove', { fence: currentFence(), areaId, treeId }, 'Remove ' + treeLabel(treeId) + ' from the Work Plan',
      () => {
        if (undo && !last) recordMarkUndo(undo);
        announce(asUndo ? 'Undone: ' + treeLabel(treeId) + ' taken back out of the Fell Plan (it was still pending).'
          : 'Done: ' + label('MultiRemoveFromPlan') + ' (' + treeLabel(treeId) + ').' + (last
            ? ' It was the last tree of the extraction rack, so no extraction rack is in your Work Plan now and this cannot be undone. ' +
              'To cut the rack, choose its position again under Cut New Extraction Rack.'
            : rack ? ' It was part of the extraction rack, so the rest now counts as ordinary thinning. Press Z to put it back.' : ''));
      }, 'plan-heading');
  }

  // Z (undo) of "Remove Fell Mark & Set as Crop Tree": puts the removed order back as a PENDING Fell order with the player's
  // own reason. main.js only calls it while the plan is not approved; the engine still checks eligibility. Not re-recorded.
  // keep: { disposition, dispositionLabel, executor } read off the order before it was removed (null = engine default). The
  // engine drops both with the order and a re-added order starts at Sell & Extract / Contractor, so a non-default value is
  // set again with its own ordinary command once the order is back. If one of those is refused or not confirmed, the player
  // is told exactly what was not put back (run() has already shown why); the undo is never reported as complete.
  export async function restorePendingFell(areaId, treeId, reason, keep) {
    if (!areaId || !treeId || !reason || state.batch) return;
    const name = treeLabel(treeId);
    let added = false;
    await run('api/multi/pending/add', { fence: currentFence(), areaId, treeId, reason }, 'Put ' + name + ' back in the Fell Plan',
      () => { added = true; });
    if (!added) return; // run() has already said why nothing changed
    const restored = [];
    const missing = [];
    const disposition = keep && keep.disposition && keep.disposition !== 'SellAndExtract' ? keep.disposition : null;
    if (disposition) {
      const word = 'its felling disposition (' + (keep.dispositionLabel || disposition) + ')';
      let set = false;
      if (!state.lock) {
        await run('api/multi/economy/disposition', { fence: currentFence(), areaId, treeId, disposition },
          'Restore the felling disposition of ' + name + ' to ' + disposition, () => { set = true; });
      }
      (set ? restored : missing).push(word);
    }
    const executor = keep && keep.executor && keep.executor !== 'Contractor' ? keep.executor : null;
    if (executor) {
      const word = 'its executor (' + executor + ')';
      let set = false;
      if (!state.lock) {
        await run('api/multi/economy/executor', { fence: currentFence(), kind: 'Fell', areaId, targetKey: treeId, executor },
          'Restore the executor of ' + name + ' to ' + executor, () => { set = true; });
      }
      (set ? restored : missing).push(word);
    }
    if (missing.length === 0) {
      announce('Undone: ' + name + ' is back in the Fell Plan as a pending order' + (restored.length ? ' with ' + restored.join(' and ') : '') +
        '. Nothing has been cut.');
    } else {
      announce('Partly undone: ' + name + ' is back in the Fell Plan as a pending order' + (restored.length ? ' with ' + restored.join(' and ') : '') +
        ', but the page could not put back ' + missing.join(' and ') + '. Check it in the Work Plan. Nothing has been cut.');
    }
  }

  export function onPruneAdd() {
    const areaId = state.areaId;
    const treeId = selectedId();
    const ps = pruneStatusOf(areaId, treeId);
    if (!state.view || state.busy || state.batch || !treeId || !ps) return;
    if (refusedByLock('Add ' + treeLabel(treeId) + ' to the Prune plan')) return;
    if (!pruneAvailability(areaId, itemOf(areaId, treeId), ps).ok) return;
    run('api/multi/prune/add', { fence: currentFence(), areaId, treeId }, 'Add ' + treeLabel(treeId) + ' to the Prune plan', (payload) => {
      const prunes = payload.stage4 ? payload.stage4.pendingPrunes : (payload.pendingPrunes || (state.stage4 ? state.stage4.pendingPrunes : null));
      const order = prunes ? prunes.find((o) => o.treeId === treeId) : null;
      announce('Done: ' + treeLabel(treeId) + ' added as a pending Prune' + (order ? ' (crown base to ' + fixed(order.targetCrownBaseHeightM, 1) + ' m)' : '') +
        '. No crown was cut; Approve and Execute are separate.');
    }, 'prune-remove');
  }

  // "Prune All Eligible Crop Trees": one engine command queues every eligible Crop Tree (habitat trees, Class C stems and
  // stems outside the DBH / height window are left out by the engine). Nothing is cut until Approve and Execute.
  export function onBatchPruneQueue() {
    const cached = state.batchPruneQuote;
    if (!state.view || state.busy || state.batch || state.queueRunning || !cached || !cached.quote || cached.key !== rootKey()) return;
    if (refusedByLock('Prune All Eligible Crop Trees')) return;
    const count = cached.quote.eligibleCount;
    run('api/multi/prune/batch/queue', { fence: currentFence() }, 'Prune All Eligible Crop Trees',
      () => announce('Done: ' + plural(count, 'eligible Crop Tree', 'eligible Crop Trees') + ' queued as pending Prune orders. ' +
        'No crown was cut; Approve and Execute are separate.'), 'plan-heading');
  }

  // Extend Treatment: Accept into Work Plan. One engine command stages the previewed Crop / Habitat marks and Pending Fell
  // orders (never approved or executed). The server re-checks the preview against the current woodland and refuses a stale
  // one with nothing changed; on success the preview and its highlights are cleared.
  export function onExtendAccept() {
    const et = state.extendTreatment;
    if (!state.view || state.busy || state.batch || state.queueRunning || !et || !et.open || !et.preview || et.key !== rootKey()) return;
    if (refusedByLock('Accept into Work Plan')) return;
    const p = et.preview;
    const what = 'Accept the Extend Treatment proposal into the Work Plan';
    run('api/multi/extend-treatment/accept', { fence: currentFence(), sourceRackId: et.sourceRackId, previewKey: p.previewKey }, what, () => {
      const text = 'Added to the Work Plan from the ' + p.source.rackLabel + ' sample: ' +
        plural(p.proposedCropTreeCount, 'Crop Tree', 'Crop Trees') + ', ' + plural(p.proposedHabitatTreeCount, 'Habitat Tree', 'Habitat Trees') +
        ' and ' + plural(p.proposedRemovalCount, 'Pending felling', 'Pending fellings') + '. Nothing is cut until you approve and execute.';
      state.extendTreatmentRequest += 1;
      state.extendTreatment = { open: false, sourceRackId: et.sourceRackId, pending: null, key: null, preview: null, refusal: null, done: text };
      announce('Done: ' + text);
      if (hooks.renderAll) hooks.renderAll();
    }, 'plan-heading');
  }

  export function removePrune(areaId, treeId) {
    if (!areaId || !treeId || state.batch) return;
    run('api/multi/prune/remove', { fence: currentFence(), areaId, treeId }, 'Remove the pending Prune of ' + treeLabel(treeId),
      () => announce('Done: pending Prune of ' + treeLabel(treeId) + ' removed. Nothing was cut.'), 'plan-heading');
  }

  export function onSetOrderExecutor(kind, areaId, targetKey, executor) {
    if (!kind || !areaId || !targetKey || !executor || !state.view || state.batch || state.queueRunning) return;
    run('api/multi/economy/executor', { fence: currentFence(), kind, areaId, targetKey, executor },
      'Assign ' + kind + ' (' + targetKey + ') to ' + executor,
      () => announce('Assigned ' + kind + ' ' + targetKey + ' to ' + executor + '. Quote updated.'),
      'plan-heading');
  }

  export function onSetFellingDisposition(areaId, treeId, disposition) {
    if (!areaId || !treeId || !disposition || !state.view || state.batch || state.queueRunning) return;
    run('api/multi/economy/disposition', { fence: currentFence(), areaId, treeId, disposition },
      'Set felling disposition for ' + treeLabel(treeId) + ' to ' + disposition,
      () => {
        // A choice set by the player ends the after-Load note and Approve question (dialogs/saves.js choicesResetByLoad).
        state.choicesResetByLoad = null;
        announce('Updated felling disposition for ' + treeLabel(treeId) + '. Fresh server quote loaded.');
      },
      'plan-heading');
  }

  export function openEconomyToggleDialog() {
    const view = state.view;
    if (!view || state.busy || state.batch || state.queueRunning || refusedByLock('Switch Money mode')) return;
    const currentlyOn = isEconomyEnabled();
    const targetEnabled = !currentlyOn;
    state.economyToggleTarget = targetEnabled;
    const pendingCount = view.pending.length + pendingPrunes().length + pendingClears().length + pendingPlantings().length + pendingSalvage().length;
    const hasApproved = view.approved !== null;
    const drafts = draftTotal();
    const dirtyParts = [];
    if (view.source.ecologicalYear > 0) dirtyParts.push('Year ' + view.source.ecologicalYear);
    if (pendingCount > 0) dirtyParts.push(plural(pendingCount, 'pending order', 'pending orders'));
    if (hasApproved) dirtyParts.push('an approved Work Plan');
    if (view.events.length > 0) dirtyParts.push(plural(view.events.length, 'executed work event', 'executed work events'));
    if (drafts > 0) dirtyParts.push(plural(drafts, 'unsent draft choice', 'unsent draft choices'));
    const dirty = dirtyParts.length > 0;
    byId('economy-toggle-title').textContent = targetEnabled ? 'Turn Money On (fresh Year-0 session)' : 'Turn Money Off (fresh Year-0 session)';
    byId('economy-toggle-text').textContent = targetEnabled
      ? 'Money is a launch-time opt-in. Starting with Money On opens a fresh Year-0 session of this stand with the engine\'s opening cash balance and annual landowner hour allowance.'
      : 'Turning Money Off opens a fresh Year-0 session of this stand with Economy disabled. This session will have no cash figures: cash, costs and timber income are not recorded. Saving is available.';
    const warn = byId('economy-toggle-warning');
    warn.hidden = !dirty;
    warn.textContent = dirty
      ? 'Unsaved progress will be discarded: ' + dirtyParts.join(', ') + '. Confirm to reset to a fresh Year-0 session.'
      : '';
    byId('economy-toggle-note').textContent = targetEnabled
      ? (state.recipe
        ? 'Note: Forest Maker woodlands save and load Economy state in Save v3 slots. Earlier session tokens will be invalidated.'
        : 'Note: Built-in stands (MA-1 / MA-1-MIXED) cannot save while Money is On; start a Forest Maker woodland to save with Money On (Save v3). Earlier session tokens will be invalidated.')
      : 'Earlier session tokens will be invalidated and local selections will reset to Year 0.';
    byId('economy-toggle-confirm').textContent = dirty
      ? (targetEnabled ? 'Discard progress and turn Money On' : 'Discard progress and turn Money Off')
      : (targetEnabled ? 'Start fresh Year-0 session (Money On)' : 'Start fresh Year-0 session (Money Off)');
    openDialog(byId('economy-toggle-dialog'), byId('economy-toggle-cancel'));
  }

  export async function onEconomyToggleConfirmed() {
    const targetEnabled = state.economyToggleTarget;
    state.economyToggleTarget = null;
    byId('economy-toggle-dialog').close();
    if (targetEnabled === null || targetEnabled === undefined || !state.view || state.busy) return;
    if (refusedByLock('Switch Money mode')) return;
    const release = takeBusy(true);
    let outcome;
    try {
      outcome = await call('api/multi/economy/session', {
        fence: currentFence(),
        enabled: Boolean(targetEnabled),
        confirmReset: true,
      });
    } finally {
      release();
    }
    if (outcome.kind === 'ok') {
      clearAlert();
      const useLaneReads = Boolean(outcome.payload.view && outcome.payload.view.areas && outcome.payload.view.areas.length >= 3);
      // Local session state is reset only once the fresh Year-0 frame has passed its checks, just before it is published.
      // If it is refused, the last good frame, drafts and selections stay with the ordinary read-failure alert, and
      // nothing is announced or re-read against the old fence (the server may already have switched; Re-read shows it).
      const published = await applyOrRefreshFrame(outcome.payload, useLaneReads, 'Switch Money mode',
        { areaId: null, singleLaneMode: false, beforePublish: resetSessionUiState });
      if (!published) return;
      announce(targetEnabled
        ? 'Started fresh Year-0 session with Money On (' + (state.economy ? state.economy.cashBalanceDisplay + ', ' + state.economy.landownerHoursDisplay : 'active') + ').'
        : 'Started fresh Year-0 session with Money Off.');
      hooks.refreshReviewPreview();
      if (state.historyOpen) hooks.loadHistoryIndex(null, false);
      if (byId('side').getAttribute('data-pane') === 'details') hooks.refreshStructure();
    } else if (outcome.kind === 'refused') {
      if (!(await applyOrRefreshFrame(outcome.payload, isMultiLaneStand(), 'Switch Money mode'))) return;
      showRefusal('Switch Money mode', outcome.payload.refusal);
      hooks.refreshReviewPreview();
    } else if (outcome.kind === 'budget') {
      showBudgetExceeded('Switch Money mode', outcome.budget);
    } else if (outcome.kind === 'guard') {
      showGuardRefusal('Switch Money mode', outcome.status, outcome.error);
    } else if (outcome.kind === 'locked') {
      showLockAlert('Not sent: Switch Money mode.');
    } else {
      lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
        'Switch Money mode: no confirmed result was received. Do not assume that it happened, or that it did not.');
    }
  }

  export function onApprove() {
    return run('api/multi/plan/approve', { fence: currentFence() }, approvePlanLabel(), (payload) => {
      state.planReturnedToDraft = null;
      state.choicesResetByLoad = null;
      const prunes = payload.stage4 ? payload.stage4.approvedPrunes.map((o) => treeLabel(o.treeId)) : [];
      const clears = payload.ecology ? (payload.ecology.approvedClear || []).map((c) => 'Cell(' + c.column + ',' + c.row + ')') : [];
      const plants = payload.ecology ? (payload.ecology.approvedPlanting || []).map((p) => p.orderId) : [];
      announce('Done: ' + approvePlanLabel() + '. Approved: ' +
        payload.view.approved.orders.map((o) => treeLabel(o.treeId)).concat(prunes, clears, plants).join(', ') +
        '. Zero ecology changed.');
    }, 'plan-heading');
  }

  // ---- Edit an approved plan without executing it or losing anything (playtest UI pass Repair 1 F-01, Repair 2 R1-01) -------
  // The engine has no "back to draft" command: api/multi/plan/cancel withdraws the approval and DISCARDS its orders and the
  // frozen quote (MultiAreaContinuation.Commands.Plan.cs CancelApproved), and an order added again starts at the engine
  // defaults (Sell & Extract, Contractor). So the page does it with existing calls only:
  //   1. before anything is sent, it copies every approved order AND every choice the approval froze with it: each Fell's
  //      disposition (the approved quote's harvestJob.stemDispositions, read by stemDispositionInfo) and each order's
  //      executor (the approved quote's nonHarvestLines, read by executorForOrder). If Money is on and a frozen choice cannot
  //      be read, it refuses here, before the cancel, so nothing can be lost;
  //   2. it cancels the approval;
  //   3. it queues each order again through the call that created it (Fell with its own recorded reason, Prune,
  //      ClearUndergrowth, Plant / Shelter / SpotClear in their listed order, Salvage with its choice), and right after each
  //      one re-sends every non-default choice through api/multi/economy/disposition and api/multi/economy/executor, exactly
  //      as restorePendingFell does (a planting gets a new engine order id, read back from the pending list).
  // Every value sent is copied from the engine's own lists; nothing is computed here. A refused cancel changes nothing. If an
  // order or one of its choices cannot be put back, the sequence stops and the alert names exactly what was not restored (an
  // unconfirmed reply locks commands until a re-read, like every other command). Returns true only when every order and every
  // choice is back.
  const DEFAULT_DISPOSITION = 'SellAndExtract';
  const DEFAULT_EXECUTOR = 'Contractor';
  const DISPOSITION_WORDS = Object.freeze({ SellAndExtract: 'Sell & Extract', KeepForUse: 'Keep for use', LeaveAsDeadwood: 'Leave as deadwood' });

  // The approved quote's frozen choices, or null when Money is on and they cannot be read (the caller refuses).
  function frozenChoices() {
    if (!isEconomyEnabled()) return { disposition: () => DEFAULT_DISPOSITION, executor: () => DEFAULT_EXECUTOR };
    const quote = state.economy && state.economy.activeQuote;
    if (!quote) return null;
    const stems = quote.harvestJob && Array.isArray(quote.harvestJob.stemDispositions) ? quote.harvestJob.stemDispositions : null;
    const lines = Array.isArray(quote.nonHarvestLines) ? quote.nonHarvestLines : [];
    return {
      // A Fell with no line in a readable quote is Sell & Extract (the engine's default); an unreadable quote is refused above.
      disposition: (areaId, treeId) => {
        if (!stems) return undefined;
        const line = stems.find((d) => d.areaId === areaId && d.treeId === treeId);
        return line ? line.disposition : DEFAULT_DISPOSITION;
      },
      // Fell is contractor-only in the engine, so it has no executor line; the others read their frozen line.
      executor: (kind, areaId, targetKey) => {
        if (kind === 'Fell') return DEFAULT_EXECUTOR;
        const line = lines.find((l) => l.kind === kind && l.areaId === areaId && l.targetKey === targetKey);
        return line ? line.executor : undefined;
      },
    };
  }

  // Each step: { what, path, body(fence), keyAfter() -> the order's engine key once it is back, choices: [{ word, path,
  // body(fence, key) }] }. Returns { steps } or { refusal } (nothing has been sent in either case).
  export function approvedOrderSteps() {
    const view = state.view;
    if (!view || !view.approved) return { steps: [] };
    const frozen = frozenChoices();
    if (!frozen) return { refusal: 'Money is on, and the approved quote that holds each order\'s disposition and executor could not be read.' };
    const steps = [];
    const unread = [];
    const executorChoice = (kind, areaId, frozenKey, name) => {
      const executor = frozen.executor(kind, areaId, frozenKey);
      if (executor === undefined && isEconomyEnabled()) { unread.push('the executor of ' + name); return []; }
      if (!executor || executor === DEFAULT_EXECUTOR) return [];
      return [{ word: 'executor of ' + name + ' (' + executor + ')', path: 'api/multi/economy/executor',
        body: (fence, key) => ({ fence, kind, areaId, targetKey: key, executor }) }];
    };
    for (const o of view.approved.orders) {
      const name = treeLabel(o.treeId);
      const choices = [];
      const disposition = frozen.disposition(o.areaId, o.treeId);
      if (disposition === undefined && isEconomyEnabled()) unread.push('the disposition of ' + name);
      else if (disposition && disposition !== DEFAULT_DISPOSITION) {
        choices.push({ word: 'disposition of ' + name + ' (' + (DISPOSITION_WORDS[disposition] || disposition) + ')', path: 'api/multi/economy/disposition',
          body: (fence) => ({ fence, areaId: o.areaId, treeId: o.treeId, disposition }) });
      }
      choices.push(...executorChoice('Fell', o.areaId, o.treeId, name));
      steps.push({ what: name + ' (Fell)', path: 'api/multi/pending/add', body: (fence) => ({ fence, areaId: o.areaId, treeId: o.treeId, reason: o.reason }),
        keyAfter: () => o.treeId, choices });
    }
    for (const o of approvedPrunes()) {
      const name = treeLabel(o.treeId) + ' (Prune)';
      steps.push({ what: name, path: 'api/multi/prune/add', body: (fence) => ({ fence, areaId: o.areaId, treeId: o.treeId }),
        keyAfter: () => o.treeId, choices: executorChoice('Prune', o.areaId, o.treeId, name) });
    }
    for (const c of approvedClears()) {
      const key = c.column + ',' + c.row;
      const name = 'Cell (' + c.column + ', ' + c.row + ') (ClearUndergrowth)';
      steps.push({ what: name, path: 'api/multi/clear/add', body: (fence) => ({ fence, areaId: c.areaId, column: c.column, row: c.row }),
        keyAfter: () => key, choices: executorChoice('ClearUndergrowth', c.areaId, key, name) });
    }
    const plantPaths = { Plant: 'api/multi/plant/add', Shelter: 'api/multi/shelter/add', SpotClear: 'api/multi/spot-clear/add' };
    for (const p of approvedPlantings()) {
      if (!plantPaths[p.kind]) return { refusal: 'It holds a ' + p.kind + ' order (' + p.orderId + ') that this page cannot put back in the plan by itself.' };
      const name = p.orderId + ' (' + p.kind + ')';
      // The re-added order gets a new engine id: the pending order of this kind and place that was not there before the add.
      let before = null;
      steps.push({ what: name, path: plantPaths[p.kind],
        body: (fence) => {
          before = new Set(pendingPlantings().map((o) => o.orderId));
          return p.kind === 'Plant' ? { fence, areaId: p.areaId, speciesId: p.speciesId, xM: p.xm, zM: p.zm } : { fence, areaId: p.areaId, xM: p.xm, zM: p.zm };
        },
        keyAfter: () => {
          const added = pendingPlantings().find((o) => !before.has(o.orderId) && o.kind === p.kind && o.areaId === p.areaId && o.xm === p.xm && o.zm === p.zm);
          return added ? added.orderId : null;
        },
        choices: executorChoice(p.kind, p.areaId, p.orderId, name) });
    }
    for (const o of approvedSalvage()) {
      steps.push({ what: o.deadwoodId + ' (Salvage, ' + salvageLabel(o.choice) + ')', path: 'api/multi/salvage/set',
        body: (fence) => ({ fence, deadwoodId: o.deadwoodId, choice: o.choice }), keyAfter: () => o.deadwoodId, choices: [] });
    }
    if (unread.length > 0) return { refusal: 'Money is on, and the approved quote does not show ' + unread.join(', ') + '.' };
    return { steps };
  }

  // The words a failure alert lists: the step's order (when it was not put back) and every choice not put back.
  export function notRestoredWords(steps, stoppedAt, orderBack, choicesBack) {
    const words = [];
    steps.forEach((step, i) => {
      if (i < stoppedAt) return;
      if (i === stoppedAt && orderBack) words.push(...step.choices.slice(choicesBack).map((c) => c.word));
      else words.push(step.what + (step.choices.length ? ' with its ' + step.choices.map((c) => c.word).join(' and ') : ''));
    });
    return words;
  }

  export async function returnApprovedPlanToDraft() {
    if (!state.view || !state.view.approved) return false;
    if (state.busy || state.batch || state.queueRunning) { announce('Please wait: the Work Plan is still being updated.'); return false; }
    if (refusedByLock('Return the plan to draft')) return false;
    if ((state.view.approved.orders || []).some((o) => isRackOrderReason(o.reason))) return returnRackPlanToDraft();
    const plan = approvedOrderSteps();
    if (plan.refusal || plan.steps.length === 0) {
      showAlert([el('p', { class: 'alert-title' }, 'The approved plan was not changed'),
        el('p', null, (plan.refusal || 'It holds no order to put back.') + ' Nothing was sent. Execute the plan, or cancel the approval in the Work Plan (its orders are discarded).')]);
      return false;
    }
    const steps = plan.steps;
    const multiLane = () => isMultiLaneStand();
    const what = 'Return the plan to draft';
    // Repair 2 R1-03: the map status line says what is happening (not "Queueing planting…").
    state.queueLabel = 'Returning the plan to draft…';
    state.queueRunning = true;
    const release = takeBusy(true);
    renderCommandGate();
    if (hooks.renderAll) hooks.renderAll();
    let stoppedAt = null;
    let orderBack = false;
    let choicesBack = 0;
    let detail = '';
    let choicesKept = 0;
    let readFailed = false;
    // One engine call; true when it was confirmed and its frame is on screen. Sets detail / locks commands otherwise.
    const send = async (path, body, name) => {
      const outcome = await call(path, body);
      if (outcome.kind === 'ok') {
        if (await applyOrRefreshFrame(outcome.payload, multiLane(), what)) return true;
        readFailed = true;
        detail = 'the woodland could not be re-read after ' + name;
        return false;
      }
      if (outcome.kind === 'refused') {
        detail = outcome.payload.refusal.message;
        readFailed = !(await applyOrRefreshFrame(outcome.payload, multiLane(), what));
      } else if (outcome.kind === 'guard') {
        detail = outcome.error.message;
      } else if (outcome.kind === 'locked') {
        detail = 'commands are locked';
      } else {
        detail = 'no confirmed reply for ' + name;
        lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
          what + ': ' + name + ' gave no confirmed result. Re-read and check the Work Plan.');
      }
      return false;
    };
    try {
      const cancel = await call('api/multi/plan/cancel', { fence: currentFence() });
      if (cancel.kind !== 'ok') {
        if (cancel.kind === 'refused') {
          readFailed = !(await applyOrRefreshFrame(cancel.payload, multiLane(), what));
          showRefusal(what, cancel.payload.refusal);
        } else if (cancel.kind === 'guard') {
          showGuardRefusal(what, cancel.status, cancel.error);
        } else if (cancel.kind !== 'locked') {
          lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
            what + ': no confirmed result was received for the cancel. Re-read before changing the plan.');
        }
        return false;
      }
      if (!(await applyOrRefreshFrame(cancel.payload, multiLane(), what))) { readFailed = true; stoppedAt = 0; detail = 'the woodland could not be re-read'; return false; }
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        orderBack = false;
        choicesBack = 0;
        if (!(await send(step.path, step.body(currentFence()), step.what))) { stoppedAt = i; return false; }
        orderBack = true;
        const key = step.keyAfter();
        for (const choice of step.choices) {
          if (key === null) { stoppedAt = i; detail = 'the re-added order could not be found to set its choices'; return false; }
          if (!(await send(choice.path, choice.body(currentFence(), key), 'the ' + choice.word))) { stoppedAt = i; return false; }
          choicesBack += 1;
          choicesKept += 1;
        }
      }
      state.planReturnedToDraft = { count: steps.length, choices: choicesKept };
      announce(PLAN_RETURNED_TEXT + ' ' + plural(steps.length, 'order is', 'orders are') + ' back in the plan' +
        (choicesKept ? ', with ' + plural(choicesKept, 'saved choice', 'saved choices') + ' (disposition or executor) set again' : '') + '.');
      return true;
    } finally {
      state.queueRunning = false;
      state.queueLabel = null;
      release();
      if (stoppedAt !== null) {
        const missing = notRestoredWords(steps, stoppedAt, orderBack, choicesBack);
        showAlert([el('p', { class: 'alert-title' }, 'The plan is back in draft, but not everything could be put back'),
          el('p', null, 'Not restored' + (detail ? ' (' + detail + ')' : '') + ': ' + missing.join('; ') + '. Check the Work Plan before you approve again.'),
          rereadButton()]);
      }
      if (hooks.renderAll) hooks.renderAll();
      if (!readFailed) refreshCompetitionAfterQueue();
    }
  }
  export const PLAN_RETURNED_TEXT = 'Plan returned to draft — approve again when ready.';

  // Edit plan when the approved plan holds extraction rack orders (Scenario 2): the step-by-step sequence above cannot put a
  // rack order back, so the server returns the whole approved plan to draft in one engine change, every order with the felling
  // choice and executor the approval froze. If it refuses, nothing changed and the plan stays approved.
  async function returnRackPlanToDraft() {
    const what = 'Return the plan to draft';
    const release = takeBusy(true);
    let published = false;
    try {
      const outcome = await call(RACK_RETURN_TO_DRAFT_PATH, { fence: currentFence() });
      if (outcome.kind === 'ok') {
        if (!(await applyOrRefreshFrame(outcome.payload, isMultiLaneStand(), what))) return false;
        published = true;
        const count = state.view.pending.length + pendingPrunes().length + pendingClears().length + pendingPlantings().length + pendingSalvage().length;
        const econ = state.economy;
        const choices = econ && Array.isArray(econ.pendingFellDispositions) ? econ.pendingFellDispositions.length : 0;
        state.planReturnedToDraft = { count, choices };
        announce(PLAN_RETURNED_TEXT + ' ' + plural(count, 'order is', 'orders are') + ' back in the plan' +
          (choices ? ', with ' + plural(choices, 'felling choice', 'felling choices') + ' kept' : '') + '.' + rackStateWords(outcome.payload));
        return true;
      }
      if (outcome.kind === 'refused') {
        await applyOrRefreshFrame(outcome.payload, isMultiLaneStand(), what);
        showRefusal(what, outcome.payload.refusal);
      } else if (outcome.kind === 'budget') {
        showBudgetExceeded(what, outcome.budget);
      } else if (outcome.kind === 'guard') {
        showGuardRefusal(what, outcome.status, outcome.error);
      } else if (outcome.kind === 'locked') {
        showLockAlert('Not sent: ' + what + '.');
      } else {
        lockCommands(label('MultiOutcomeUnconfirmed') || 'Outcome unconfirmed — re-read current state',
          what + ': no confirmed result was received. Re-read and check the Work Plan.');
      }
      return false;
    } finally {
      release();
      if (hooks.renderAll) hooks.renderAll();
      if (published) refreshCompetitionAfterQueue();
    }
  }

  // A separate discard before a time move. Advance Year already cancels work inside its own annual command.
  export async function discardForSkip() {
    const stopped = { done: false, removed: 0 };
    if (!state.view || state.busy || state.batch || state.queueRunning || state.inspection) return stopped;
    const fence = currentFence();
    const total = planWorkCount();
    // Individual removals record Z for every staged rack order except the last of its rack.
    const racks = state.view.pending.filter(o => isRackOrderReason(o.reason));
    const lastByReason = new Map(racks.map(o => [o.reason, o]));
    const undo = racks.filter(o => lastByReason.get(o.reason) !== o).map(rackRemovalUndo);
    const result = await run('api/multi/plan/discard', { fence }, 'Discard Work Plan');
    if (!result || !sameFence(fenceOfReply(result), currentFence()) ||
        state.view.sessionId !== fence.sessionId || state.view.approved || planWorkCount() ||
        JSON.stringify(state.view.source) !== JSON.stringify(fence.source)) return stopped;
    for (const entry of undo) recordMarkUndo(entry);
    return { done: true, removed: total };
  }

  export function onCancelApproved() {
    run('api/multi/plan/cancel', { fence: currentFence() }, label('MultiCancelApproved'),
      () => announce('Done: ' + label('MultiCancelApproved') + '. Its orders were discarded, not returned to pending.'), 'plan-heading');
  }

  export function openDialog(dialog, initialFocus) { state.opener = document.activeElement; dialog.showModal(); initialFocus.focus(); }
  export function returnFocus() {
    const opener = state.opener;
    state.opener = null;
    if (byId('alert').contains(document.activeElement)) return;
    if (opener && opener.isConnected && !opener.closest('[hidden]') && !opener.disabled) opener.focus();
  }

  // Wave 4: Execute carries out the approved plan at once. Approve is the player's confirmation, so the second "Confirm felling"
  // dialog is gone. The request is built from the plan on screen (the same frozen fence, plan ID and execution key the dialog
  // used to send), so a plan that changed meanwhile is refused by the server's fence rather than executed.
  export function executeApprovedPlan() {
    const view = state.view;
    if (!view || !view.approved || state.batch || state.queueRunning || refusedByLock(label('MultiExecute'))) return;
    if (state.busy) { announce('Still waiting for the local session process. Nothing was sent.'); return; }
    if (readoutState() === 'unavailable') {
      showAlert([el('p', { class: 'alert-title' }, 'Execute needs a re-read'),
        el('p', null, 'Some readings did not arrive — choose Re-read. The approved plan could not be confirmed, so nothing was sent.'),
        rereadButton()], null, { tier: 'blocking', id: 'readout-unavailable', dismissible: false });
      return;
    }
    const confirmation = confirmationOf(view);
    const request = {
      fence: { sessionId: confirmation.sessionId, source: confirmation.source, planStateRevision: confirmation.planStateRevision },
      planId: confirmation.planId,
      executionKey: confirmation.executionKey,
    };
    const beforePublish = (payload) => {
      state.planCompare = null;
      state.planReturnedToDraft = null;
      const execution = payload.execution;
      state.lastExecution = {
        executionKey: execution.executionKey,
        workRevisionBefore: request.fence.source.workRevision,
        workRevisionAfter: execution.workRevision,
        clears: confirmation.clears,
        plantings: confirmation.plantings,
      };
      state.plantResult = null;
      state.spotResult = null;
    };
    const result = run('api/multi/plan/execute', request, label('MultiExecute'), (payload) => {
      if (payload.execution.replayed) { announce(label('MultiAlreadyExecuted') + '.'); return; }
      announce('Done: ' + label('MultiExecute') + '. Completed · History Log updated.');
    }, 'receipt-heading', { beforePublish });
    showPane('plan');
    return result;
  }

  export function sendAdvance(consent) {
    if (!state.view || state.inspection || state.busy || state.batch || state.queueRunning || hooks.allowLessonTime?.() === false) return;
    run('api/multi/year/advance', { fence: currentFence(), consentToCancelWork: consent }, advanceYearLabel(), (payload) => {
      const drafts = draftTotal();
      state.drafts = {};
      state.draftNotice = null;
      state.batchResult = null;
      state.cellDetail = null;
      state.plantDraft = null;
      state.plantResult = null;
      state.spotDraft = null;
      state.spotResult = null;
      hooks.renderAll();
      const record = payload.view.annualHistory[payload.view.annualHistory.length - 1];
      announce('Done: year ' + record.yearBefore + ' → ' + record.yearAfter + '.' +
        (drafts ? ' ' + plural(drafts, 'unsent draft choice was', 'unsent draft choices were') + ' cleared.' : ''));
      showPane('history');
      // Time-advance safety: focus returns to the stand map, never to Advance Year, so a following Spacebar or Enter cannot
      // advance another year. run() then keeps that focus (keepFocusOr only moves a focus that is lost).
      if (hooks.focusMapAfterTimeStep) hooks.focusMapAfterTimeStep();
    }, 'year-heading');
  }

  export function onAdvance() {
    if (hooks.allowLessonTime?.() === false) return;
    const view = state.view;
    if (!view || state.inspection || state.busy || state.batch || state.queueRunning || refusedByLock(advanceYearLabel())) return;
    const work = planWorkCount();
    const drafts = draftTotal();
    if (work || drafts > 0) openConsentDialog(work, drafts);
    else sendAdvance(false);
  }

  // N8: the Advance Year wording names the woodland's real rack count. Two-rack woodlands (Scenario 1 included) keep the
  // shared labels exactly; a woodland with one rack or three or more says so ("the rack", "all 3 racks").
  export function rackScopeWords() {
    const n = allAreas().length;
    return n === 1 ? 'the rack' : n === 2 ? 'both racks' : 'all ' + n + ' racks';
  }

  export function advanceYearLabel() {
    return allAreas().length === 2 ? label('MultiAdvanceYear') : 'Advance one ecological year (' + rackScopeWords() + ')';
  }

  export function offerSkipWork(skip) {
    const work = planWorkCount();
    if (!work) return false;
    openConsentDialog(work, draftTotal(), skip);
    return true;
  }

  function openConsentDialog(work, drafts, skip = null) {
    state.consentSkip = skip;
    state.consentWork = work > 0;
    byId('consent-dialog').dataset.root = rootKey();
    byId('consent-title').textContent = skip ? skip.what : advanceYearLabel();
    byId('consent-text').textContent = work
      ? plural(work, 'order is', 'orders are') + ' waiting in the Work Plan.'
      : 'There are no orders in the Work Plan.';
    const note = byId('consent-note');
    note.hidden = !work;
    note.textContent = 'Carrying out the plan changes the woodland now' +
      (isEconomyEnabled() ? ' and settles the quoted costs and income' : '') +
      '. Discarding it removes the orders without doing the work.';
    if (skip) note.textContent += ' You’ll confirm the skip separately. Cancelling it won’t undo this choice.';
    const draftsBox = byId('consent-drafts');
    draftsBox.hidden = drafts === 0;
    draftsBox.textContent = drafts ? plural(drafts, 'unsent draft choice', 'unsent draft choices') +
      ' will be cleared when you advance. Only orders in the Work Plan can be carried out.' : '';
    byId('consent-execute').hidden = !work;
    byId('consent-advance').textContent = work ? 'Discard pending work and advance' : 'Discard draft choices and advance';
    byId('consent-keep').textContent = work ? 'Return to Work Plan' : 'Stay in year ' + state.view.source.ecologicalYear;
    openDialog(byId('consent-dialog'), byId('consent-keep'));
  }

  // Takes the busy flag for one command and returns a release function. Each command calls release() where it used to
  // clear busy by hand, and again in a finally block, so an unexpected exception can never leave the page stuck busy.
  // Release only acts once: after a command has handed busy back (and, say, a later command has taken it), the finally
  // block of the first command does not clear the later command's flag. Malformed frames are still refused before
  // publication (api.js); this is only a backstop.
  function takeBusy(withPageClass) {
    let held = true;
    state.busy = true;
    if (withPageClass) document.documentElement.classList.add('busy');
    return () => {
      if (!held) return;
      held = false;
      state.busy = false;
      document.documentElement.classList.remove('busy');
    };
  }

  export async function reread(announceIt) {
    if (state.busy) return;
    const lockCountAtStart = state.lockCount;
    const release = takeBusy(false);
    try {
      await rereadBody(announceIt, lockCountAtStart, release);
    } finally {
      release();
    }
  }

  // Publishing a frame already starts reads for changed keys. Retry only missing readings
  // from before the click, and supersede any late replies even if the panel is now closed.
  function readingRequests() {
    return ['batchPruneQuote', 'treeHistory', 'scotsPineTree', 'birchAlderTree', 'candidates',
      'planProjection', 'historyTimeline'].map(name => {
      const request = name === 'candidates' ? 'candidateRequest' : name + 'Request';
      return { name, request, before: state[request] };
    });
  }

  function afterGoodReread(announceIt, lockCountAtStart, requests) {
    let retry = false;
    for (const { name, request, before } of requests) {
      if (state[request] !== before) continue;
      if (name === 'planProjection' || name === 'historyTimeline') {
        if (state[name] || (!state[name + 'FailedKey'] && !state[name + 'Key'])) continue;
        state[name + 'Key'] = null;
        state[name + 'FailedKey'] = null;
        state[name + 'Error'] = null;
        if (name === 'historyTimeline') state.historyTimelineLoading = false;
      } else {
        if (!state[name]?.pending && !state[name]?.refusal) continue;
        state[name] = null;
      }
      state[request]++;
      retry = true;
    }
    if (state.lock && state.lockCount === lockCountAtStart) {
      state.lock = null;
      hooks.renderAll();
      if (state.competitionTarget && !state.competition) refreshCompetition();
    } else if (retry) hooks.renderAll();
    if (announceIt && !state.lock) {
      announce('Re-read: ecological year ' + state.view.source.ecologicalYear + ', work revision ' + state.view.source.workRevision +
        ', plan-state revision ' + state.view.planStateRevision + '.');
      hooks.refreshReviewPreview();
      if (state.historyOpen) hooks.loadHistoryIndex(null, false);
      if (byId('side').getAttribute('data-pane') === 'details') hooks.refreshStructure();
    }
  }

  async function rereadBody(announceIt, lockCountAtStart, release) {
    const requests = announceIt ? readingRequests() : [];
    // On bootstrap (state.view === null) and for >=3-area stands, attempt the C-FENCE overview + lane-filtered
    // GET api/multi/stand?lanes=... path first so >=3-area loads never fetch whole api/multi/view.
    // When the active stand has <=2 areas, refreshMultiStandFrame returns kind 'two-area' and we fall through to api/multi/view.
    if (!state.view || isMultiLaneStand()) {
      const frame = await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Re-read', { silentBudget: true });
      if (frame.kind === 'ok') {
        release();
        clearAlert();
        state.lastWasReplay = false;
        afterGoodReread(announceIt, lockCountAtStart, requests);
        return;
      }
      if (frame.kind === 'budget') {
        release();
        showBudgetExceeded('Re-read', frame.budget);
        return;
      }
      if (frame.kind === 'superseded') return;
      if (frame.kind !== 'two-area') {
        release();
        showReadFailure();
        return;
      }
    }

    const outcome = await call('api/multi/view');
    release();
    if (outcome.kind === 'ok') {
      clearAlert();
      state.lastWasReplay = false;
      if (outcome.payload.view && outcome.payload.view.areas && outcome.payload.view.areas.length >= 3) {
        const frame = await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Re-read');
        if (frame.kind !== 'ok') return;
      } else if (!applyPayload(outcome.payload, false)) {
        // The view could not be read: nothing was published and the read-failure alert is shown.
        return;
      }
      afterGoodReread(announceIt, lockCountAtStart, requests);
    } else if (outcome.kind === 'budget') {
      showBudgetExceeded('Re-read', outcome.budget);
    } else if (state.lock) {
      showLockAlert(outcome.kind === 'guard' ? 'The re-read was refused. Try again.' :
        'The re-read got no answer from the local session process. Try again.');
    } else if (outcome.kind === 'guard') {
      showGuardRefusal('Re-read', outcome.status, outcome.error);
    } else {
      showReadFailure();
    }
  }

