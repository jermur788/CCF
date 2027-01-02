// S0c provenance: panels/work-plan.js [L4] — section(s) 14 from multi.js
import { fieldIcon, fieldTag, fieldTagData, iconDescription } from '../map/map-key.js';
import { announce, currentFence, ensureScenarioTwo, readOnlyPost, run } from '../api.js';
import { load as loadTutorialProgress } from '../tutorial/persistence.js';
import { svg, actionIcon, approvePlanLabel, el, expandable, fixed, label, pair, plural, table, technicalPlan, useIcon } from '../dom.js';
import { currentReport, drawLateData, currentScenarioTwo, isScenarioTwoWoodland, orderReasonText, groupByOrigin, baseStatusText, isHabitatTree, ecoArea, overviewArea, s4Area, whenIdle, rootKey, isScenarioOneReplica, scopeShowsMoney, workPlanCopy, treeIn, treeLabel, rackIndex, rackName, rackText, READINGS_UNAVAILABLE, SIMULATED_LIGHT_NOTE, approvedSalvage, pendingSalvage, salvageLabel, PANES, PANE_NAMES, STATEMENTS, allAreas, approvedClears, approvedPlantings, approvedPrunes, areaName, areaShort, areaView, basalAreaReduction, byId, currentArea, currentJuvenile, hooks, isEconomyEnabled, isMultiLaneStand, itemOf, ordersIn, pendingClears, pendingPlantings, pendingPrunes, plantedIn, pruneStatusOf, readoutState, selectedId, matchingShelterOrder, shelterForJuvenile, shelterStatus, speciesLabel, speciesOf, state, statusText, unknownRackChoices, visibleLaneIds } from '../store.js';
  // ---- Work Plan, Receipt, Results, Trees, Details --------------------------------------------------------------------

  // Sheet v2 status pills: Pending = dashed amber + clock + "PENDING"; Approved = solid pale blue + check + "APPROVED";
  // Completed = dark slate + clipboard + "COMPLETED · HISTORY LOG". The action icon is the same symbol the map and legend use.
  export function statusChip(kind) {
    const word = kind === 'approved' ? 'APPROVED' : kind === 'completed' ? 'COMPLETED · HISTORY LOG' : 'PENDING';
    return el('span', { class: 'wp-status wp-status-' + kind, 'data-status-chip': kind }, useIcon('ccf-status-' + kind, 14), word);
  }
  function plantingLocation(point) {
    return fixed(point.xm, 2) + ' m east · ' + fixed(point.zm, 2) + ' m north';
  }
  function statePill(approved, actionIconId, actionWord) {
    return el('span', { class: 'wp-pill ' + (approved ? 'wp-approved' : 'wp-pending'), 'data-action-icon': actionIconId },
      useIcon(actionIconId, 18), statusChip(approved ? 'approved' : 'pending'), el('span', { class: 'wp-verb' }, actionWord));
  }

  // Exported for Z (main.js removeFellThenCrop): undo reads the same executor the Work Plan shows.
  export function executorForOrder(kind, areaId, targetKey) {
    const econ = state.economy;
    if (!econ) return 'Contractor';
    if (econ.activeQuote && Array.isArray(econ.activeQuote.nonHarvestLines)) {
      const line = econ.activeQuote.nonHarvestLines.find((l) =>
        l.kind === kind && l.areaId === areaId && l.targetKey === targetKey);
      if (line) return line.executor;
    }
    if (Array.isArray(econ.pendingOrderExecutors)) {
      const entry = econ.pendingOrderExecutors.find((e) =>
        e.kind === kind && e.areaId === areaId && e.targetKey === targetKey);
      if (entry) return entry.executor;
    }
    return 'Contractor';
  }

  function fellExecutorRow() {
    if (!isEconomyEnabled()) return null;
    const tip = (state.economy && state.economy.fellContractorTooltip)
      || 'Commercial production felling is contractor-only — not ordinary owner DIY.';
    return el('span', { class: 'exec-row' },
      el('span', { class: 'exec-pill exec-locked', title: tip }, 'Contractor only'));
  }

  const DISPOSITION_OPTIONS = [
    ['SellAndExtract', 'Sell & Extract'],
    ['KeepForUse', 'Keep for Own Use'],
    ['LeaveAsDeadwood', 'Leave as Deadwood'],
  ];
  // Scenario 2 names the third destination in full: the felled stem stays on the ground as fallen deadwood.
  const dispositionOptions = () => (isScenarioTwoWoodland()
    ? DISPOSITION_OPTIONS.map(([val, text]) => [val, val === 'LeaveAsDeadwood' ? 'Leave as Fallen Deadwood' : text])
    : DISPOSITION_OPTIONS);

  // Exported for Z (main.js removeFellThenCrop): undo reads the same disposition the Work Plan's buttons show.
  export function stemDispositionInfo(areaId, treeId) {
    const econ = state.economy;
    if (econ && econ.activeQuote && econ.activeQuote.harvestJob && Array.isArray(econ.activeQuote.harvestJob.stemDispositions)) {
      const line = econ.activeQuote.harvestJob.stemDispositions.find((d) =>
        d.areaId === areaId && d.treeId === treeId);
      if (line) return { disposition: line.disposition, label: line.dispositionLabel, line };
    }
    if (econ && Array.isArray(econ.pendingFellDispositions)) {
      const pending = econ.pendingFellDispositions.find((d) =>
        d.areaId === areaId && d.treeId === treeId);
      if (pending) return { disposition: pending.disposition, label: pending.dispositionLabel, line: null };
    }
    return { disposition: 'SellAndExtract', label: 'Sell & Extract', line: null };
  }

  function fellDispositionRow(order, approved) {
    if (!isEconomyEnabled()) return null;
    const info = stemDispositionInfo(order.areaId, order.treeId);
    const line = info.line;
    let metaText = '';
    if (info.disposition === 'KeepForUse') {
      metaText = 'Retained (engine-graded, non-cash): ' + (line ? line.retainedTimberDisplay : '–') + ' · ' + (line ? line.creditedTimberRevenueDisplay : '€0.00');
    } else if (info.disposition === 'LeaveAsDeadwood') {
      metaText = 'Left on site as fallen deadwood' + (line ? ' (' + line.stemVolumeDisplay + ')' : '') + ' · ' + (line ? line.creditedTimberRevenueDisplay : '€0.00');
    } else if (line) {
      metaText = 'Roadside sale: ' + line.creditedTimberRevenueDisplay + ' (' + line.stemVolumeDisplay + ')';
    }
    if (approved) {
      return el('span', { class: 'disp-row', 'data-disposition-row': order.treeId },
        el('span', { class: 'disp-pill' }, 'Disposition: ' + info.label),
        metaText ? el('span', { class: 'disp-meta' }, metaText) : null);
    }
    return el('span', { class: 'disp-row', 'data-disposition-row': order.treeId },
      el('span', { class: 'disp-group', role: 'group', 'aria-label': 'Felling disposition for ' + treeLabel(order.treeId) },
        ...dispositionOptions().map(([val, text]) => el('button', {
          type: 'button',
          class: 'disp-btn',
          'data-disposition-area': order.areaId,
          'data-disposition-tree': order.treeId,
          'data-disposition-value': val,
          'data-focus-key': 'disp:' + order.areaId + ':' + order.treeId + ':' + val,
          'aria-pressed': String(info.disposition === val),
        }, text))),
      metaText ? el('span', { class: 'disp-meta', 'data-disposition-readout': order.treeId }, metaText) : null);
  }

  // ---- CCF-2D-UI-REDESIGN R4: compact grouped Fell rows ------------------------------------------------------------------
  // One row per Fell order: label, species, DBH (engine reading, or "–" when the rack is not loaded), disposition, executor
  // and Remove. The disposition buttons and the Remove button carry the same data attributes as before, so the existing
  // delegated listener on #pending-areas sends the same server commands. Visible disposition words are short; each button's
  // accessible name and tooltip carry the full option name.
  const DISPOSITION_SHORT = { SellAndExtract: 'Sell', KeepForUse: 'Keep', LeaveAsDeadwood: 'Deadwood' };

  function dispositionCell(order, approved) {
    const info = stemDispositionInfo(order.areaId, order.treeId);
    if (approved) return el('span', { class: 'disp-pill', 'data-disposition-row': order.treeId }, info.label);
    return el('span', { class: 'disp-group disp-compact', role: 'group', 'data-disposition-row': order.treeId,
      'aria-label': 'Felling disposition for ' + treeLabel(order.treeId) },
    ...dispositionOptions().map(([val, text]) => el('button', {
      type: 'button',
      class: 'disp-btn',
      'data-disposition-area': order.areaId,
      'data-disposition-tree': order.treeId,
      'data-disposition-value': val,
      'data-focus-key': 'disp:' + order.areaId + ':' + order.treeId + ':' + val,
      'aria-pressed': String(info.disposition === val),
      'aria-label': text + ' — ' + treeLabel(order.treeId),
      title: text,
    }, DISPOSITION_SHORT[val])));
  }

  export function fellTable(areaId, orders, approved, removable) {
    const econ = isEconomyEnabled();
    // Repair 1 (F-001): short headers so both rack tables fit their cards at 1280×720. The Remove column header keeps its
    // name for assistive technology only; each Remove button carries its own full accessible label.
    const head = ['Tree', 'Species', 'DBH cm'];
    if (econ) head.push('Disposition', 'Executor');
    if (removable) head.push(el('span', { class: 'sr-only' }, 'Remove'));
    const tip = (state.economy && state.economy.fellContractorTooltip) ||
      'Commercial production felling is contractor-only — not ordinary owner DIY.';
    return el('table', { class: 'plan-table' + (econ ? ' has-money' : ''), 'data-plan-table': approved ? 'approved' : 'pending', 'data-area': areaId },
      el('caption', { class: 'sr-only' }, (approved ? 'Approved' : 'Pending') + ' Fell orders in ' + areaName(areaId)),
      el('thead', null, el('tr', null, ...head.map((name) => el('th', { scope: 'col' }, name)))),
      el('tbody', null, ...(groupByOrigin(orders, approved ? state.view.approved?.orders : state.view.pending) ?? [{ orders }]).flatMap(group => [
        group.origin ? el('tr', null, el('th', { scope: 'rowgroup', colspan: head.length }, originHeading('span', group))) : null,
        ...group.orders.map((order) => {
        const tree = treeIn(order.areaId, order.treeId);
        return el('tr', { 'data-plan-row': order.treeId, 'data-area': order.areaId },
          el('th', { scope: 'row', class: 'mono plan-tree', title: orderReasonText(order.reason) },
            el('span', { class: 'plan-fell-icon ' + (approved ? 'wp-approved' : 'wp-pending'), 'data-action-icon': 'ccf-action-fell' },
              useIcon('ccf-action-fell', 16)), treeLabel(order.treeId)),
          el('td', null, speciesLabel(speciesOf(order.treeId))),
          el('td', { class: 'num' }, tree && typeof tree.dbhCm === 'number' ? fixed(tree.dbhCm, 1) : '–'),
          econ ? el('td', null, dispositionCell(order, approved)) : null,
          econ ? el('td', null, el('span', { class: 'exec-pill exec-locked', title: tip, 'aria-label': 'Contractor only' }, 'Contractor')) : null,
          removable ? el('td', null, el('button', { type: 'button', class: 'small plan-remove', 'data-remove': order.treeId,
            'data-area': order.areaId, 'data-focus-key': 'remove:' + order.treeId,
            'aria-label': label('MultiRemoveFromPlan') + ': ' + treeLabel(order.treeId), title: label('MultiRemoveFromPlan') },
          el('span', { 'aria-hidden': 'true' }, '×'), el('span', { class: 'plan-remove-word' }, 'Remove'))) : null);
      })])));
  }

  // ---- CCF-2D-UI-REDESIGN R2/R3: compact summary and the server basal-area projection ------------------------------------
  function projectionKey() {
    const v = state.view;
    return v ? [v.sessionId, v.planStateRevision, v.source.ecologicalYear, v.source.annualRevision, v.source.workRevision].join('|') : null;
  }

  export function currentPlanProjection() {
    return state.planProjectionKey === projectionKey() ? state.planProjection : null;
  }

  function basalAreaChange(before, after, digits) {
    const values = fixed(before, digits) + ' → ' + fixed(after, digits);
    if (Number.isFinite(before) && before === after) return values + ' · no change';
    const reduction = basalAreaReduction(before, after);
    if (reduction === null) return values;
    return values + ' · ' + percentForThreshold(Math.abs(reduction)) + (reduction > 0 ? ' % reduction' : ' % increase');
  }

  // Chapter 1 asks for a basal-area reduction of at least 15 %, read from the same basalAreaReduction() value used above.
  const THINNING_THRESHOLD_PERCENT = 15;

  // Playtest R4: one decimal place, cut down rather than rounded, so a 14.96 % thinning reads 14.9 %. The tiny allowance
  // absorbs binary floating-point error (14.7 stored as 14.699999… still reads 14.7). It could lift a value just under the
  // threshold to "15.0", so a final guard keeps any exact value below 15 % at 14.9: the Work Plan never claims a threshold
  // that Chapter 1's check would refuse.
  function percentForThreshold(value) {
    const shown = Math.floor(value * 10 + 1e-6) / 10;
    if (value < THINNING_THRESHOLD_PERCENT && shown >= THINNING_THRESHOLD_PERCENT) return (THINNING_THRESHOLD_PERCENT - 0.1).toFixed(1);
    return shown.toFixed(1);
  }

  // During a switch to a large woodland the previous view can render once while the new racks load.
  // Its session has ended, so neither the open plan's quotes nor Quick-Mark can use its fence.
  function currentPlanSession() {
    return state.view && state.view.sessionId !== state.replacedSessionId;
  }

  // Read-only: asks the server for the whole-woodland basal area with and without the current plan's Fell set. A result is
  // shown only while it still belongs to the same session, source and plan-state revision.
  export async function refreshPlanProjection() {
    const key = projectionKey();
    // A read that failed for this exact key is not repeated on every render; reopening the plan clears the mark (F-005).
    if (!currentPlanSession() || !key || state.lock || state.inspection || state.planProjectionKey === key || state.planProjectionFailedKey === key) return;
    const req = ++state.planProjectionRequest;
    state.planProjectionKey = key;
    state.planProjection = null;
    state.planProjectionError = null;
    renderPlanMetrics();
    const outcome = await readOnlyPost('api/multi/plan/projection', { fence: currentFence() });
    if (req !== state.planProjectionRequest || projectionKey() !== key) return;
    const p = outcome.kind === 'ok' ? outcome.payload : null;
    if (p && p.before && p.after && p.sessionId === state.view.sessionId && p.planStateRevision === state.view.planStateRevision) {
      state.planProjection = p;
    } else {
      // Internal marker only; the Work Plan shows plain text whenever it is set.
      state.planProjectionError = outcome.kind === 'refused' || outcome.kind === 'guard' ? outcome.refusal.code : 'Transport';
      // Repair 1 (F-005): forget the key so closing and reopening the plan retries the same reading.
      state.planProjectionKey = null;
      state.planProjectionFailedKey = key;
    }
    if (hooks.renderAll) drawLateData('planFigures');
    else renderPlanMetrics();
  }

  // ---- "Prune All Eligible Crop Trees" (engine batch quote; read only while the Work Plan is open) -------------------------
  // Every figure is the engine's quote (POST api/multi/prune/batch/quote) with server-formatted money and time; the page
  // decides nothing about eligibility, cost or hours. Shown only for sessions with pruning (Stage 4). The DBH window and the
  // minimum height in the two window reasons come with the quote (display.dbhWindowDisplay / minHeightDisplay, from the
  // engine's BatchPruneRules), so no rule value is written in this file.
  const BATCH_EXCLUSION_WORDS = Object.freeze({
    HabitatTreePruneExcluded: () => 'Habitat Tree',
    PruneTreeNotLiving: () => 'not living',
    BatchPruneClassC: () => 'Class C stem',
    BatchPruneDbhOutOfRange: (d) => 'DBH outside ' + d.dbhWindowDisplay,
    BatchPruneTooShort: (d) => 'under ' + d.minHeightDisplay + ' tall',
    WorkDuplicateTreeId: () => 'already in the Work Plan',
    PruneMaxLiftsReached: () => 'all lifts done',
    BatchPruneAtScheduledLift: () => 'already at its scheduled lift',
    PruneIntervalTooShort: () => 'pruned too recently',
  });

  // An unknown (future) engine code must never reach the player as text; the raw codes stay in data-excluded-codes.
  function batchExclusionWords(code, d) {
    return Object.hasOwn(BATCH_EXCLUSION_WORDS, code) ? BATCH_EXCLUSION_WORDS[code](d) : 'another reason';
  }

  async function refreshBatchPruneQuote(key) {
    const req = ++state.batchPruneQuoteRequest;
    state.batchPruneQuote = { pending: key };
    const outcome = await readOnlyPost('api/multi/prune/batch/quote', { fence: currentFence() });
    if (req !== state.batchPruneQuoteRequest) return;
    state.batchPruneQuote = outcome.kind === 'ok' ? { key, quote: outcome.payload.quote, display: outcome.payload.display }
      : { key, refusal: outcome.refusal || { code: 'Transport', message: outcome.detail || 'no reply' } };
    drawLateData('pruneQuote');
  }

  export function renderBatchPrune() {
    const box = byId('batch-prune');
    if (!box) return;
    // Pruning exists only in Stage 4 sessions; elsewhere the section stays hidden and no quote is read.
    if (!state.stage4) { box.hidden = true; return; }
    const key = rootKey();
    const cached = state.batchPruneQuote;
    if (isPlanOverlayOpen() && currentPlanSession() && !state.lock && !state.inspection && (!cached || (cached.key !== key && cached.pending !== key))) {
      refreshBatchPruneQuote(key);
    }
    const current = cached && cached.key === key ? cached : null;
    const metrics = byId('batch-prune-metrics');
    const excluded = byId('batch-prune-excluded');
    const why = byId('batch-prune-why');
    const button = byId('batch-prune-queue');
    box.hidden = Boolean(current && current.refusal && current.refusal.code === 'Stage4ModelRequired');
    // Not state.busy: a render during a command is not repeated when it ends (onBatchPruneQueue ignores a busy page itself).
    const busy = state.lock !== null || state.batch !== null || state.queueRunning;
    const money = scopeShowsMoney();
    if (!current || !current.quote) {
      metrics.textContent = current && current.refusal ? (money ? 'Quote unavailable right now.' : 'The eligible trees could not be read right now.')
        : (money ? 'Reading the engine quote…' : 'Reading the eligible trees…');
      excluded.textContent = '';
      excluded.removeAttribute('data-excluded-codes');
      why.textContent = '';
      button.disabled = true;
      box.removeAttribute('data-eligible');
      return;
    }
    const q = current.quote;
    const d = current.display;
    box.setAttribute('data-eligible', String(q.eligibleCount));
    // Demo 1: the count of eligible Crop Trees only (no contractor cost, rate or landowner time).
    if (!money) metrics.replaceChildren(el('strong', { 'data-batch-count': String(q.eligibleCount) }, plural(q.eligibleCount, 'eligible Crop Tree', 'eligible Crop Trees')));
    else metrics.replaceChildren(
      el('strong', { 'data-batch-count': String(q.eligibleCount) }, plural(q.eligibleCount, 'eligible Crop Tree', 'eligible Crop Trees')),
      ' · contractor ', el('strong', { 'data-batch-cost': d.contractorCostDisplay }, d.contractorCostDisplay),
      ' (' + d.contractorCostPerTreeDisplay + ' per tree at ' + d.contractorRateDisplay + ')',
      ' · landowner ', el('strong', { 'data-batch-hours': d.landownerTimeDisplay }, d.landownerTimeDisplay),
      ' (' + plural(q.landownerEligibleCount, 'tree', 'trees') + ' within landowner reach)');
    excluded.textContent = d.excludedByReason.length === 0 ? 'No Crop Tree is left out.'
      : 'Left out: ' + d.excludedByReason.map((r) => r.count + ' ' + batchExclusionWords(r.reasonCode, d)).join(' · ') + '.';
    excluded.setAttribute('data-excluded-codes', d.excludedByReason.map((r) => r.reasonCode).join(' '));
    why.textContent = q.blockedCode === 'WorkPlanAlreadyApproved' ? 'The plan is approved, so editing is locked. Choose Edit plan to change it.'
      : q.blockedCode === 'BatchPruneNothingEligible' ? 'No retained Crop Tree is eligible for a pruning lift now.'
        : 'One click adds every eligible tree as a pending Prune order. Nothing is cut until you approve and execute.';
    button.disabled = busy || q.blockedCode !== null && q.blockedCode !== undefined;
  }

  // Quick-Mark keeps the exact request with its preview. A newer request, closing the panel or switching
  // woodlands replaces this object, so a late reply can never enable staging for a different scope.
  function quickMarkAvailable() {
    return Boolean(state.woodlandChosen && currentPlanSession() && (state.recipe?.demo1Rectangular || state.recipe?.speciesMix === 'CustomWoodland' || isScenarioOneReplica()) &&
      !guidedTutorialActive() && !(state.inspection && !state.inspection.entry.canAdvanceTime));
  }

  function quickMarkCurrent(mark) {
    return mark.key === rootKey() && (mark.body.scope === 'stand' || mark.body.rackIndex === rackIndex(state.areaId));
  }

  function hasQuickMarkWork(preview) {
    return preview.cropTreeIds.length > 0 || preview.fellTreeIds.length > 0;
  }

  export function toggleQuickMark() {
    if (!state.quickMark?.body) return previewQuickMark('rack');
    state.quickMark = null;
    renderQuickMark();
  }

  export async function previewQuickMark(scope) {
    if (!quickMarkAvailable() || state.busy || state.lock || state.batch || state.queueRunning) return;
    const body = { fence: currentFence(), scope };
    if (scope === 'rack') body.rackIndex = rackIndex(state.areaId);
    const mark = { body, key: rootKey() };
    state.quickMark = mark;
    byId('plan-sheet-body').scrollTop = 0;
    renderQuickMark();
    const result = await readOnlyPost('api/multi/quick-mark/preview', body);
    if (state.quickMark !== mark) return;
    if (result.kind === 'ok') mark.preview = result.payload;
    else if (/^Player/.test(result.refusal?.code)) {
      mark.message = 'The woodland changed. Choose a scope to preview again.';
      await hooks.reread();
    } else {
      mark.message = rackText(result.refusal?.message || 'Could not load the preview. Choose a scope to try again.');
    }
    renderQuickMark();
  }

  export async function stageQuickMark() {
    const mark = state.quickMark;
    const preview = mark?.preview;
    if (!quickMarkAvailable() || !preview || !hasQuickMarkWork(preview) || !quickMarkCurrent(mark) ||
        state.busy || state.lock || state.batch || state.queueRunning) return;
    mark.staging = true;
    renderQuickMark();
    // run publishes the command view (or refreshes the full overview and visible racks) before confirming.
    // It also displays refusals and refreshes stale views without locking the Work Plan.
    await run('api/multi/quick-mark/stage', { ...mark.body, previewKey: preview.previewKey }, 'Stage Quick-Mark', () => {
      if (state.quickMark !== mark) return;
      const done = 'Marked ' + plural(preview.cropTreeIds.length, 'Crop Tree', 'Crop Trees') + ' and added ' +
        plural(preview.fellTreeIds.length, 'Pending removal', 'Pending removals') + '. No trees were felled.';
      const confirmation = { done };
      state.quickMark = confirmation;
      renderQuickMark();
      byId('plan-sheet-body').scrollTop = 0;
      window.setTimeout(() => {
        if (state.quickMark === confirmation) {
          state.quickMark = null;
          renderQuickMark();
        }
      }, 6000);
    }, 'quick-mark-open');
    if (state.quickMark === mark) {
      mark.staging = false;
      mark.preview = null;
      mark.message = 'Review the Work Plan and choose a scope to preview again.';
    }
    renderQuickMark();
  }

  function quickMarkFigures(p) {
    const row = (name, value) => el('div', { class: 'quick-mark-row' }, name + ' ', el('strong', null, value));
    return [
      row('Proposed Crop Trees', p.cropTreeIds.length),
      row('Strong competitors to queue', p.fellTreeIds.length),
      row('Skipped (marked or protected)', p.skippedCount),
      row('Left out by the 40% limit', p.cappedCount),
      el('p', null, 'Projected basal area removal'),
      // Display formatting only: the engine's per-rack percentage at one decimal (38.123456 reads 38.1%).
      ...p.racks.map(r => row(rackName(r.areaId), fixed(r.projectedRemovalPercent, 1) + '%')),
      ...p.racks.filter(r => r.capNote).map(r => el('p', { class: 'small-note' }, r.capNote)),
      el('p', null, hasQuickMarkWork(p) ? 'Removals stay Pending until you approve the plan.' : 'Nothing new to stage in this scope'),
    ];
  }

  export function renderQuickMark() {
    const open = byId('quick-mark-open');
    if (!open) return;
    open.hidden = !quickMarkAvailable();
    if (open.hidden) state.quickMark = null;
    const mark = state.quickMark;
    const expanded = Boolean(mark?.body);
    open.setAttribute('aria-expanded', String(expanded));
    open.disabled = Boolean(mark?.staging || (!expanded && (state.lock || state.batch || state.queueRunning)));
    const done = byId('quick-mark-done');
    done.hidden = !mark?.done;
    if (done.textContent !== (mark?.done || '')) done.textContent = mark?.done || '';
    byId('quick-mark').hidden = !expanded;
    if (!expanded) {
      byId('quick-mark-stage').disabled = true;
      return;
    }
    const blocked = Boolean(mark.staging || state.lock || state.batch || state.queueRunning);
    const rack = byId('quick-mark-rack');
    const stand = byId('quick-mark-stand');
    rack.disabled = stand.disabled = blocked;
    rack.textContent = 'This Rack · ' + (rackIndex(state.areaId) + 1);
    rack.setAttribute('aria-pressed', String(mark.body.scope === 'rack'));
    stand.setAttribute('aria-pressed', String(mark.body.scope === 'stand'));
    if (!mark.staging && !quickMarkCurrent(mark)) {
      mark.preview = null;
      mark.message = 'The woodland or active rack changed. Choose a scope to preview again.';
    }
    const result = byId('quick-mark-result');
    if (mark.preview) result.replaceChildren(...quickMarkFigures(mark.preview));
    else result.textContent = mark.message || 'Preparing preview…';
    byId('quick-mark-stage').disabled = blocked || !mark.preview || !hasQuickMarkWork(mark.preview);
  }

  const missing = 'Not recorded';
  const reading = (value, places, unit = '') => Number.isFinite(value) ? fixed(value, places) + unit : missing;
  const tile = (name, value) => el('div', null, el('strong', null, value), el('span', null, name));
  const pairTiles = (...items) => el('div', { class: 'rack-tiles' }, ...items);

  export function crownOpening(cover) {
    return Number.isFinite(cover) ? (1 - cover) * 100 : null;
  }

  function crownSpace(area) {
    const cover = s4Area(area.areaId)?.canopy?.geometricCoverFraction ?? area.canopy?.geometricCoverFraction;
    const opening = crownOpening(cover);
    return el('div', { class: 'crown-space' },
      el('div', null, 'Crown space open now', el('strong', null, reading(opening, 1, '%'))),
      opening === null ? null : el('meter', { min: 0, max: 100, value: opening, 'aria-label': 'Open crown space (%)' }),
      el('small', null, 'Open share outside geometric canopy cover'));
  }

  function signedNumber(value, places) {
    if (!Number.isFinite(value)) return missing;
    const text = fixed(value, places);
    return value > 0 ? '+' + text : text;
  }

  function goingBreakdown(access) {
    if (!access) return '';
    const bits = [];
    if (access.goodM > 0) bits.push(fixed(access.goodM, 1).replace(/\.0$/, '') + ' m good');
    if (access.slowM > 0) bits.push(fixed(access.slowM, 1).replace(/\.0$/, '') + ' m slow');
    if (access.difficultM > 0) bits.push(fixed(access.difficultM, 1).replace(/\.0$/, '') + ' m difficult');
    if (access.specialistOnlyM > 0) bits.push(fixed(access.specialistOnlyM, 1).replace(/\.0$/, '') + ' m specialist');
    return bits.join(' · ');
  }

  function stormModelLabel(model) {
    if (model === 'StormFree' || model === 0) return 'Storm-free';
    if (model === 'StormsOn' || model === 'Windstorms' || model === 1) return 'Windstorms on';
    return String(model ?? missing);
  }

  // Thin display of GET api/multi/scenario-two and view.terrain on the Rack tab (Stage 4).
  // Every figure comes straight from the API replies for the current woodland revision; zero forestry, terrain or cost math runs in JavaScript.
  function scenarioTwoSiteBlock() {
    if (!isScenarioTwoWoodland() || state.inspection) return null;
    const key = rootKey();
    const s2 = currentScenarioTwo();
    const terrain = state.view ? state.view.terrain : null;
    const isHilly = Boolean((s2 && s2.ground) || (!s2 && terrain));
    const parts = [
      el('p', { class: 'small-note s2-disclosure', 'data-s2-disclosure': '' },
        'Made-up woodland, not a surveyed Irish site.'),
    ];
    if (!s2) {
      const failed = Boolean(key && state.scenarioTwoFailedKey === key);
      if (failed) {
        const retry = el('button', { type: 'button', id: 's2-retry', class: 'secondary small' }, 'Try again');
        retry.addEventListener('click', () => { ensureScenarioTwo(true); });
        parts.push(
          el('p', { class: 'small-note', role: 'status', 'data-s2-unavailable': '' },
            state.scenarioTwoError || 'Scenario 2 site readings are unavailable right now.'),
          el('p', { class: 'actions' }, retry));
      } else {
        parts.push(el('p', { class: 'small-note', role: 'status', 'data-s2-loading': '' },
          'Reading Scenario 2 site data…'));
      }
    } else {
      const ground = s2.ground;
      if (ground) {
        const elevRange = terrain && Number.isFinite(terrain.minM) && Number.isFinite(terrain.maxM)
          ? fixed(terrain.minM, 1) + '–' + fixed(terrain.maxM, 1) + ' m (' + fixed(ground.reliefM, 1) + ' m relief)'
          : fixed(ground.reliefM, 1) + ' m relief';
        const contourText = terrain && Number.isFinite(terrain.contourIntervalM)
          ? fixed(terrain.contourIntervalM, 1).replace(/\.0$/, '') + ' m minor' +
            (Number.isFinite(terrain.majorIntervalM) ? ' / ' + fixed(terrain.majorIntervalM, 1).replace(/\.0$/, '') + ' m major' : '') +
            ' · toggle with Contours on the map bar'
          : 'Toggle with Contours on the map bar';
        parts.push(el('dl', { class: 'pairs s2-ground-facts', 'data-s2-ground': '' },
          pair('Ground', ground.label, 'wide'),
          pair('Elevation', elevRange, 'wide'),
          pair('Contours', contourText, 'wide')));
      } else {
        parts.push(el('p', { class: 'small-note', 'data-s2-ground': 'flat' },
          'Flat ground (Scenario 2 version ' + s2.version + '). No hillside contours or slope ecology.'));
      }

      if (Array.isArray(s2.species) && s2.species.length > 0) {
        const hasSite = s2.species.some((sp) => Boolean(sp.site));
        parts.push(el('div', { class: 's2-subblock', 'data-s2-species': '' },
          el('h4', { class: 's2-subheading' }, hasSite || Boolean(ground) ? 'Species on the slope' : 'Species mix'),
          el('ul', { class: 's2-species-list' }, ...s2.species.map((sp) => {
            const site = sp.site;
            return el('li', { class: 's2-species-item' },
              el('div', { class: 's2-species-head' },
                el('strong', null, sp.label),
                el('span', null, sp.livingStems + ' (' + fixed(sp.livingPercent, 1) + '%)')),
              site ? el('div', { class: 'small-note s2-species-site' },
                'Elev ' + fixed(site.meanHeightM, 1) + ' m · Slope ' + fixed(site.meanSlopePercent, 1) + '% · Exp ' +
                signedNumber(site.meanExposure, 2) + ' · ' + fixed(site.dryPercent, 0) + '% dry / ' + fixed(site.wetPercent, 0) + '% wet') : null);
          })),
          hasSite ? el('p', { class: 'small-note' }, 'Exposure runs from −1 (sheltered) to +1 (exposed). Use Inspect Cell for any 2.5 m spot.') : null));
      }

      if (Array.isArray(s2.creationRacks) && s2.creationRacks.length > 0) {
        parts.push(el('div', { class: 's2-subblock', 'data-s2-creation-racks': String(s2.creationRacks.length) },
          el('h4', { class: 's2-subheading' }, 'Starting extraction racks'),
          el('ul', { class: 's2-rack-list' }, ...s2.creationRacks.map((r) => {
            const a = r.access;
            const going = goingBreakdown(a);
            return el('li', null,
              el('strong', null, fixed(r.centreXM, 1).replace(/\.0$/, '') + ' m from west edge'),
              ' (' + fixed(r.widthM, 1).replace(/\.0$/, '') + ' m wide) · ',
              a ? el('span', { 'data-s2-rack-access': a.class || '' }, a.label || a.class) : 'Access not recorded',
              a && Number.isFinite(a.steepestAlongPercent) && Number.isFinite(a.steepestAcrossPercent)
                ? el('span', { class: 'small-note s2-rack-meta' },
                  'Steepest ' + fixed(a.steepestAlongPercent, 1) + '% along / ' + fixed(a.steepestAcrossPercent, 1) + '% across' +
                  (going ? ' · ' + going : ''))
                : null,
              a && a.advice ? el('span', { class: 'small-note s2-rack-meta' }, a.advice) : null);
          }))));
      }

      if (s2.systems) {
        const sys = s2.systems;
        const onOff = (flag) => (flag ? 'On' : 'Off');
        parts.push(el('details', { class: 'more s2-systems-details', 'data-s2-systems': '' },
          el('summary', null, 'Scenario 2 active systems'),
          el('dl', { class: 'pairs s2-systems-facts' },
            pair('Money', onOff(sys.economyEnabled)),
            pair('Standing deadwood', onOff(sys.standingDeadwood)),
            pair('Old-age death', onOff(sys.oldAgeDeath)),
            pair('Jay acorn dispersal', onOff(sys.jayAcornDispersal)),
            pair('Browse pressure', fixed(sys.backgroundBrowsePressure, 2)),
            pair('Storms', stormModelLabel(sys.stormModel)),
            pair('Terrain ecology', onOff(sys.terrainEcology)))));
      }
    }

    const lessonsBtn = el('button', { type: 'button', id: 's2-open-lessons', class: 'secondary small' }, 'Open Scenario 2 lessons');
    lessonsBtn.addEventListener('click', () => {
      showPane('learn');
      byId('learn-heading')?.focus();
    });
    parts.push(el('p', { class: 's2-lessons-row' }, lessonsBtn));
    return el('section', { class: 'rack-block s2-site-block', 'data-scenario-two-site': 'true' },
      el('h3', null, isHilly ? 'Scenario 2 · Hillside & site' : 'Scenario 2 · Site'),
      ...parts);
  }

  function compareRacks(racks) {
    const row = (name, value) => el('tr', null, el('th', { scope: 'row' }, name),
      ...racks.map(rack => el('td', null, value(rack) ?? missing)));
    return el('table', { class: 'rack-comparison', 'aria-label': 'Compare both racks' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Stand readings'),
        ...racks.map(rack => el('th', { scope: 'col' }, rackName(rack.areaId))))),
      el('tbody', null,
        row('Living trees', rack => rack.stand.livingCount),
        row('Trees/ha', rack => reading(rack.stand.stemsPerHa, 0)),
        row('Mean DBH · cm', rack => reading(rack.stand.quadraticMeanDbhCm, 1)),
        row('Basal area · m²/ha', rack => reading(rack.stand.basalAreaM2PerHa, 1)),
        row('Crop Trees', rack => rack.cropTreeIds?.length),
        row('Habitat Trees', rack => rack.habitatTreeIds?.length)));
  }

  export function renderRack() {
    const area = overviewArea(state.activeRackId);
    if (!area) return;
    const stand = area.stand;
    byId('rack-heading').textContent = rackName(area.areaId);
    byId('rack-selector').replaceChildren(...allAreas().map((a, i) => el('button', {
      type: 'button', 'data-rack-focus': a.areaId, 'data-focus-key': 'rack-' + i,
      'aria-pressed': String(a.areaId === area.areaId), 'aria-label': rackName(a.areaId)
    }, i + 1)));
    const block = (name, ...children) => el('section', { class: 'rack-block' }, el('h3', null, name), ...children);
    const racks = allAreas();
    if (state.scenarioOneWoodland && racks.length === 2) {
      byId('rack-readings').replaceChildren(
        el('section', { class: 'rack-block' }, compareRacks(racks)),
        block('First thinning guide',
          el('p', null, 'DBH is trunk width at 1.3 m. Larger trees count more in this mean. Watch for growth in the trees you keep.'),
          el('p', null, 'Basal area adds up trunk cross-sections per hectare. A guide for the first cut is ', el('strong', null, '15–20%'),
            ' removal across both racks. Check the percentage in Work Plan.')),
        block(rackName(area.areaId), crownSpace(area), el('p', null, 'Mapped service area · ' + reading(area.areaHa, 3, ' ha'))));
      return;
    }
    const s2Block = scenarioTwoSiteBlock();
    byId('rack-readings').replaceChildren(
      block('Inventory', pairTiles(tile('Living trees', stand.livingCount ?? missing),
        tile('Trees/ha', reading(stand.stemsPerHa, 0))),
        el('p', null, 'Mapped service area · ' + reading(area.areaHa, 3, ' ha'))),
      block('Stand condition', pairTiles(tile('Basal area · m²/ha', reading(stand.basalAreaM2PerHa, 1)),
        tile('Mean DBH', reading(stand.quadraticMeanDbhCm, 1, ' cm'))), crownSpace(area)),
      block('Marked trees', pairTiles(tile('Crop', area.cropTreeIds?.length ?? missing),
        tile('Habitat', area.habitatTreeIds?.length ?? missing))),
      ...(s2Block ? [s2Block] : []));
  }

  // Extend is a separate inspector pane. A full preview supplies the cards, including excluded racks.
  // Only a preview for exactly the selected targets may supply the acceptance key.
  // True while the guided tutorial runs: its step card is on screen, or a lesson is in progress on its own starter woodland.
  // The Woodland Builder's Scenario 1 Replica is free play, so a stored lesson alone does not hide the panel there.
  export function guidedTutorialActive() {
    const dock = byId('tutorial-dock');
    if (dock && dock.getAttribute('data-tutorial-active') === 'true') return true;
    let lesson = null;
    try { lesson = loadTutorialProgress().activeLessonId || null; } catch { lesson = null; }
    return Boolean(lesson) && Boolean(state.scenarioOneWoodland) && !isScenarioOneReplica();
  }

  // Shown on every free-play stand with two or more racks (Woodland Builder stands, the replica, presets); never during a
  // read-only survey inspection. During the guided tutorial a lesson or step that allows it (its card carries
  // data-tutorial-extend, tutorial/runner.js) opens it, and the step card stays on screen beside it (Wave 4).
  export function tutorialStepAllowsExtend() {
    return document.querySelector('#learn-step [data-tutorial-extend="true"]') !== null;
  }
  export function extendTreatmentAvailable() {
    return Boolean(state.view && state.woodlandChosen && !state.inspection && allAreas().length >= 2 &&
      (!guidedTutorialActive() || tutorialStepAllowsExtend()));
  }
  // Wave 4: the source sample always starts as Rack 1 (the first rack), for two-rack and larger stands alike.
  function defaultSourceRackId() {
    return allAreas()[0]?.areaId ?? state.activeRackId;
  }

  export function selectedTargets(targets, ids) {
    return targets.filter(t => ids.includes(t.rackId) && t.projectedBasalAreaRemovalPercent != null);
  }

  export function proposalLists(targets) {
    const of = pick => targets.flatMap(t => pick(t).map(treeId => ({ areaId: t.rackId, treeId })));
    return {
      crop: of(t => t.cropTreeIds),
      habitat: of(t => t.habitatTreeIds),
      removal: of(t => t.removals.map(r => r.treeId)),
    };
  }

  export function extendTreatmentHighlights() {
    const et = state.extendTreatment;
    if (!et?.open || !et.catalogue || et.key !== rootKey() || !extendTreatmentAvailable()) return null;
    return proposalLists(et.preview?.targets ?? selectedTargets(et.catalogue.targets, et.ids));
  }

  // What the panel shows for one rack: the current preview, or the engine's first reading of it when the rack is not ticked or
  // is being read again.
  function shownTarget(et, rackId) {
    const of = proposal => proposal?.targets.find(t => t.rackId === rackId);
    return of(et.preview) ?? of(et.catalogue);
  }

  // The suggested Habitat Tree the player chose Inspect for, while the panel still suggests it, or null. The panel shows its
  // details and main.js puts a labelled ring round it on the map. It asks the same question as the Inspect button itself (is
  // the tree in the target shown?), so wherever that button is, choosing it shows the tree. A rack's tick only decides what
  // Apply takes, so ticking and unticking change nothing here. It is looked at, never selected: selecting it would leave this
  // tab and drop the proposal with it.
  export function extendInspection() {
    const et = state.extendTreatment;
    const at = et?.inspecting;
    if (!at || !et.open || et.key !== rootKey() || !extendTreatmentAvailable()) return null;
    const target = shownTarget(et, at.areaId);
    return target?.projectedBasalAreaRemovalPercent != null && target.habitatTreeIds.includes(at.treeId)
      ? { areaId: at.areaId, treeId: at.treeId } : null;
  }

  function resetExtend(sourceRackId) {
    state.extendTreatmentRequest++;
    state.extendTreatment = { open: true, sourceRackId, ids: [] };
  }

  // Leaving Extend for another tab closes its proposal. The source sample and ticked racks are the player's own choices, so
  // they come back when Extend opens again in the same woodland and year. Applying the marks ends that.
  function openExtendPane() {
    const kept = state.extendKept;
    const same = kept && kept.sessionId === state.view?.sessionId && kept.year === state.view.source.ecologicalYear &&
      allAreas().some(area => area.areaId === kept.sourceRackId);
    resetExtend(same ? kept.sourceRackId : defaultSourceRackId());
    if (same && kept.included) state.extendTreatment.included = kept.included;
    state.extendKept = null;
  }
  function keepExtendChoices() {
    const et = state.extendTreatment;
    state.extendKept = et && state.view ? { sessionId: state.view.sessionId, year: state.view.source.ecologicalYear,
      sourceRackId: et.sourceRackId, included: et.included } : null;
  }

  // Picking a tree on the map while Extend is open keeps the panel and its proposal, and shows the tree here.
  export function extendKeepsSelection() {
    return Boolean(state.extendTreatment?.open && !state.inspectorCollapsed && byId('side').dataset.pane === 'extend' &&
      extendTreatmentAvailable());
  }
  export function showExtendSelection() {
    const et = state.extendTreatment;
    et.picked = { areaId: state.areaId, treeId: state.selected[state.areaId] };
    renderExtendTreatment();
    byId('extend-picked')?.scrollIntoView({ block: 'nearest' });
  }
  function pickedCard(et) {
    const at = et.picked;
    const item = at && at.areaId === state.areaId && state.selected[at.areaId] === at.treeId ? itemOf(at.areaId, at.treeId) : null;
    if (!item) return null;
    const name = treeLabel(at.treeId);
    const open = el('button', { type: 'button', class: 'secondary small', 'data-focus-key': 'extend-picked-open' }, 'Open Tree panel');
    open.addEventListener('click', () => { showPane('tree'); byId('inspector-heading').focus(); });
    const close = el('button', { type: 'button', class: 'secondary small', 'data-focus-key': 'extend-picked-close' }, 'Close');
    close.addEventListener('click', () => { et.picked = null; renderExtendTreatment(); });
    return el('section', { id: 'extend-picked', class: 'extend-inspection', 'aria-label': 'Selected ' + name },
      el('div', { class: 'extend-inspection-head' }, el('strong', null, 'Selected ' + name), close),
      el('p', null, speciesLabel(speciesOf(at.treeId)) + ' · ' + (item.isCrop ? 'Crop Tree' : isHabitatTree(at.areaId, at.treeId) ? 'Habitat Tree' :
        item.status === 'Living' ? 'No mark' : item.status === 'PendingFell' ? 'Marked for Fell' : baseStatusText(item))),
      el('p', null, 'To change its mark, open the Tree panel. Your Extend choices are kept.'), open);
  }

  // Whether this rack has a tree to fell, or one felled this year: read from the orders and tree records already on the page.
  // True, false, or null when the page cannot tell because the rack's trees are not loaded. Only a certain false saves a
  // question the engine is bound to refuse; what may be copied, and how, stays the engine's decision.
  export function rackHasFelling(areaId) {
    const { pending, approved, events, source } = state.view;
    const year = source.ecologicalYear;
    if ([...(pending ?? []), ...(approved?.orders ?? [])].some(o => o.areaId === areaId)) return true;
    if (events?.some(e => e.ecologicalYear === year && e.areas.some(a => a.areaId === areaId && a.fells.length))) return true;
    const trees = areaView(areaId)?.trees;
    return trees ? trees.some(t => !t.isLiving && t.death?.ecologicalYear === year && t.death.cause === 'fell') : null;
  }

  // What to do when the chosen rack has nothing to copy.
  function noFellingAdvice(rackId) {
    const other = allAreas().find(a => a.areaId !== rackId && rackHasFelling(a.areaId));
    return other ? rackName(other.areaId) + ' has trees to fell that you can copy. Set Source sample to ' + rackName(other.areaId) + '.'
      : 'Extend Treatment copies the felling in one rack to the others. First choose a tree to fell in ' + rackName(rackId) +
        ', then come back here.';
  }

  // The tutorial completion action uses this entry point.
  export function openExtendTreatment() {
    if (!extendTreatmentAvailable()) return;
    showPane('extend');
    byId('extend-source').focus();
  }

  export function dismissExtendTreatment() {
    showPane('rack');
    byId('rack-selector').querySelector('[aria-pressed="true"]')?.focus();
  }

  export function onExtendSourceChange(event) {
    resetExtend(event.target.value);
    hooks.renderAll();
  }

  function blocked() {
    return state.lock !== null || state.batch !== null || state.queueRunning;
  }

  export function onExtendTargetChange(event) {
    const et = state.extendTreatment;
    const input = event.target;
    if (!input.matches('[data-include-rack]') || !et?.catalogue || et.key !== rootKey() || state.busy || blocked()) return;
    const ids = new Set(et.ids);
    if (input.checked) ids.add(input.value);
    else ids.delete(input.value);
    et.ids = selectedTargets(et.catalogue.targets, [...ids]).map(t => t.rackId);
    et.included = et.ids;
    readProposal(et, et.ids);
  }

  export async function requestExtendPreview() {
    const et = state.extendTreatment;
    if (!et?.open || !extendTreatmentAvailable() || state.busy || blocked()) return;
    if (et.catalogue && et.key === rootKey()) return readProposal(et, et.ids);
    resetExtend(et.sourceRackId);
    Object.assign(state.extendTreatment, { included: et.included, inspecting: et.inspecting, picked: et.picked });
    await readProposal(state.extendTreatment, null);
    // The panel was empty for a moment and lost its place: show the tree being inspected again.
    if (extendInspection()) showInspectionCard();
  }

  // The one engine call behind both the Extend panel and the Work Plan's comparison. Read-only.
  function readExtendPreview(sourceRackId, targetRackIds) {
    return readOnlyPost('api/multi/extend-treatment/preview', { fence: currentFence(), sourceRackId, ...(targetRackIds ? { targetRackIds } : {}) });
  }

  async function readProposal(et, ids) {
    const request = ++state.extendTreatmentRequest;
    et.key = rootKey();
    et.preview = null;
    et.refusal = null;
    // Nothing to copy, and the page can see that for itself: say so here, with no request for the engine to refuse.
    et.noFelling = !ids && rackHasFelling(et.sourceRackId) === false;
    if (et.noFelling) et.refusal = rackName(et.sourceRackId) + ' has no felling this year to copy.';
    et.pending = !et.noFelling && (!ids || ids.length > 0);
    if (!et.pending) endLostInspection(et);
    drawLateData('extend');
    if (!et.pending) return;
    const outcome = await readExtendPreview(et.sourceRackId, ids);
    if (request !== state.extendTreatmentRequest || state.extendTreatment !== et) return;
    et.pending = false;
    const p = outcome.payload;
    // F-04: the woodland changed while this read was in flight. Its answer is for the old state, so it is dropped and the
    // render below sees a stale key and reads once more for the current state (not a refusal the player must retry).
    if (et.key !== rootKey()) {
      drawLateData('extend');
      return;
    }
    if (outcome.kind !== 'ok' || !Array.isArray(p?.targets) || !p.previewKey) {
      et.refusal = rackText(outcome.refusal?.message) || 'Preview unavailable. Choose Try again.';
    } else if (!ids) {
      et.catalogue = p;
      // A new catalogue may remove ineligible racks, but must not undo the player's exclusions.
      et.ids = p.targets.filter(t => t.projectedBasalAreaRemovalPercent != null &&
        (!et.included || et.included.includes(t.rackId))).map(t => t.rackId);
      if (et.ids.length) return readProposal(et, et.ids);
    } else if (p.targets.length === ids.length && selectedTargets(p.targets, ids).length === ids.length) {
      et.preview = p;
    } else {
      et.refusal = 'The target racks changed. Choose Try again.';
    }
    endLostInspection(et);
    drawLateData('extend');
  }

  // An inspection stays open while the racks are read again. If that reading no longer suggests the tree, or fails, it is over:
  // it must not come back by itself when a later reading suggests the tree once more.
  function endLostInspection(et) {
    if (!extendInspection()) et.inspecting = null;
  }

  // Inspection is optional and leaves the proposal and ticked racks intact.
  async function inspectProposal(areaId, treeId) {
    const et = state.extendTreatment;
    if (!et) return;
    et.inspecting = { areaId, treeId, onMap: null };
    // The woodland changed under the button before the page was drawn again: the proposal may no longer include this tree.
    if (!extendInspection()) {
      et.inspecting = null;
      hooks.renderAll();
      return;
    }
    hooks.renderAll();
    showInspectionCard();
    const onMap = await hooks.focusProposal(areaId, treeId);
    const now = state.extendTreatment;
    if (now?.inspecting?.treeId !== treeId) return; // closed, or another tree chosen, while its rack was loading
    now.inspecting = { areaId, treeId, onMap: Boolean(onMap) };
    hooks.renderAll();
    showInspectionCard();
    announce('Inspecting ' + treeLabel(treeId) + ' in ' + rackName(areaId) + '. ' + inspectionPlace(onMap, treeId));
  }

  function showInspectionCard() {
    byId('extend-inspection')?.scrollIntoView({ block: 'nearest' });
  }

  function closeInspection() {
    const at = state.extendTreatment?.inspecting;
    if (!at) return;
    state.extendTreatment.inspecting = null;
    hooks.renderAll();
    document.querySelector('[data-inspect-proposal="' + CSS.escape(at.treeId) + '"]')?.focus({ preventScroll: true });
  }

  const inspectionPlace = (onMap, treeId) => onMap ? 'Look for the ring labelled ' + treeLabel(treeId) + ' on the map.' : 'The map can’t show it right now.';

  function inspectionCard(at, reason) {
    const tree = treeIn(at.areaId, at.treeId);
    const close = el('button', { type: 'button', class: 'secondary small', 'data-focus-key': 'extend-inspection-close' }, 'Close');
    close.addEventListener('click', closeInspection);
    return el('section', { id: 'extend-inspection', class: 'extend-inspection', 'aria-label': 'Inspecting ' + treeLabel(at.treeId) },
      el('div', { class: 'extend-inspection-head' }, el('strong', null, 'Inspecting ' + treeLabel(at.treeId)), close),
      tree ? el('p', null, speciesLabel(speciesOf(at.treeId)) + ' · ' + reason) : null,
      tree ? el('div', { class: 'extend-stats' },
        ...[['Diameter', tree.dbhCm, ' cm'], ['Height', tree.heightM, ' m'], ['Crown radius', tree.crownRadiusM, ' m']].map(([name, value, unit]) =>
          el('div', { class: 'extend-stat' }, el('strong', null, reading(value, 1, unit)), el('span', null, name)))) : null,
      el('p', null, at.onMap === null ? 'Moving the map to it…' : inspectionPlace(at.onMap, at.treeId)),
      el('p', null, state.extendTreatment.ids.includes(at.areaId) ? 'Suggested as a Habitat Tree. Nothing is marked until you choose Apply.'
        : 'Suggested as a Habitat Tree. ' + rackName(at.areaId) + ' is not ticked, so Apply leaves this tree out.'));
  }

  export function onExtendAccept() {
    const et = state.extendTreatment;
    const p = et?.preview;
    if (!et?.open || !p || hooks.followUpExtensionHint?.(p) || et.key !== rootKey() || state.busy || blocked() || !extendTreatmentAvailable() ||
        !et.ids.length || !(p.proposedCropTreeCount || p.proposedHabitatTreeCount || p.proposedRemovalCount) ||
        (state.view.approved && p.proposedRemovalCount)) return;
    const body = { fence: p.fence, sourceRackId: et.sourceRackId, targetRackIds: et.ids, previewKey: p.previewKey };
    const send = () => run('api/multi/extend-treatment/accept', body, 'Apply marks and stage removals', () => {
      // Open the result before advancing. The automatic pane change must not also
      // complete the next card, which asks the player to review the plan.
      if (state.extendTreatment === et) showPane('plan');
      state.extendKept = null;
      const [rack1, rack2] = allAreas();
      if (et.sourceRackId === rack1?.areaId && et.ids.includes(rack2?.areaId)) hooks.tutorialControl?.('extend-applied');
      announce('Applied ' + p.proposedCropTreeCount + ' Crop and ' + p.proposedHabitatTreeCount + ' Habitat marks. ' +
        p.proposedRemovalCount + ' removals pending. No trees cut.');
    }, 'plan-heading');
    // Repair round 3 (R3-1): a removal that puts a staged rack's tree back whose earlier felling destination the save did not
    // keep is asked for first (commands.js askRackChoice); the server applies the confirmed one inside the same accept.
    const unknown = unknownRackChoices(p.targets.flatMap((t) => t.removals.map((r) => ({ areaId: t.rackId, treeId: r.treeId }))));
    if (unknown.length === 0) return send();
    return hooks.askRackChoice(unknown, 'Apply with this choice').then((chosen) => {
      if (!chosen || state.extendTreatment !== et || et.key !== rootKey() || state.busy || blocked() || hooks.followUpExtensionHint?.(p)) return;
      body.rackDispositions = unknown.map((i) => ({ areaId: i.areaId, treeId: i.treeId, disposition: chosen[i.areaId + '|' + i.treeId] }));
      return send();
    });
  }

  function snapshot(id) {
    const area = areaView(id) ?? overviewArea(id);
    const mix = ecoArea(id)?.liveAdultsBySpecies;
    const species = Object.entries(mix || {}).filter(([, count]) => count > 0)
      .map(([key, count]) => count + ' ' + speciesLabel(key)).join(', ');
    const classes = new Set((area.moistureCells || []).map(cell => cell.moistureClass));
    const site = state.ecology?.scotsPine?.site ?? state.ecology?.birchAlder?.site;
    if (!classes.size && site?.mode === 'Whole' && site.wholeClass) classes.add(site.wholeClass);
    const moisture = [...classes].map(c => c === 'NeutralLegacy' ? 'Unclassified' : c.replace(/([a-z])([A-Z])/g, '$1 $2'));
    const fact = (name, value) => el('div', null, el('dt', null, name), el('dd', null, value));
    return el('dl', { class: 'rack-snapshot' },
      fact('Live mix', species || (mix ? 'No living adults' : missing)),
      fact('Trees/ha', reading(area.stand.stemsPerHa, 0)),
      fact('Mean DBH', reading(area.stand.quadraticMeanDbhCm, 1, ' cm')),
      fact('Soil moisture', moisture.join(', ') || missing));
  }

  // Wave 4: the graphical target card (Wave 2A Option 1 design). Three count tiles with the map's proposal swatches, then a
  // basal-area bar: every figure is the engine's (proposal counts, its removal percentage text and its pre-cut and residual
  // m²/ha); the bar only draws the engine's percentage as a width.
  export function habitatProposalLines(t) {
    const lines = t.habitatTreeIds.map(id => treeLabel(id) + ' · ' + (t.habitatReasons?.[id] || 'Habitat Tree'));
    if (t.habitatShortfall > 0) lines.push('Habitat shortfall of ' + t.habitatShortfall + '. ' +
      (lines.length ? 'No further trees qualify in this rack.' : 'No trees in this rack qualify for a structural Habitat mark.'));
    return lines;
  }

  function targetFigures(t) {
    const count = (kind, n, name) => el('div', { class: 'extend-stat', 'data-extend-stat': kind },
      el('i', { class: 'extend-swatch is-' + kind, 'aria-hidden': 'true' }), el('strong', null, String(n)), el('span', null, name));
    const stats = el('div', { class: 'extend-stats' }, count('crop', t.cropTreeIds.length, 'Crop'),
      count('habitat', t.habitatTreeIds.length, 'Habitat'), count('removal', t.removals.length, 'To fell'));
    const share = Math.max(0, Math.min(100, Number.parseFloat(t.projectedBasalAreaRemovalPercent) || 0));
    const bar = svg('svg', { class: 'extend-ba-bar', viewBox: '0 0 100 8', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    bar.append(svg('rect', { x: 0, y: 0, width: 100, height: 8, rx: 4, class: 'extend-ba-kept' }),
      svg('rect', { x: 100 - share, y: 0, width: share, height: 8, rx: 4, class: 'extend-ba-cut' }));
    return el('div', { class: 'extend-figures' },
      el('h4', null, 'Proposed Marks'), stats,
      ...habitatProposalLines(t).map((line, index) => {
        const id = t.habitatTreeIds[index];
        const row = el('p', { class: 'extend-habitat-reason' }, line);
        if (!id) return row;
        const inspect = el('button', { type: 'button', class: 'link-button', 'data-inspect-proposal': id, 'data-focus-key': 'inspect-' + id },
          'Inspect ' + treeLabel(id));
        inspect.addEventListener('click', () => inspectProposal(t.rackId, id));
        row.append(' ', inspect);
        const open = extendInspection()?.treeId === id;
        return open ? el('div', null, row, inspectionCard(state.extendTreatment.inspecting, t.habitatReasons?.[id] || 'Habitat Tree')) : row;
      }),
      !t.cropTreeIds.length && !t.habitatTreeIds.length && !t.removals.length ? el('p', null, t.summary) : null,
      el('h4', null, 'Basal Area Impact'),
      el('div', { class: 'extend-ba', 'data-extend-ba': t.projectedBasalAreaRemovalPercent },
        el('div', { class: 'extend-ba-head' }, el('span', null, 'Removed this year'), el('strong', null, t.projectedBasalAreaRemovalPercent)),
        bar,
        el('div', { class: 'extend-ba-foot' }, el('span', null, reading(t.preCutBasalAreaM2PerHa, 1) + ' m²/ha now'),
          el('span', null, reading(t.residualBasalAreaM2PerHa, 1) + ' m²/ha left'))));
  }

  function extendTargetNode(t, et) {
    const eligible = t.projectedBasalAreaRemovalPercent != null;
    const included = et.ids.includes(t.rackId);
    const notes = [...t.reasons, ...t.warnings];
    const label = el('label', { class: 'extend-target-head' },
      eligible ? el('input', { type: 'checkbox', 'data-include-rack': t.rackId, 'data-focus-key': 'include-' + t.rackId,
        value: t.rackId, 'aria-label': 'Include ' + t.rackLabel, checked: included, disabled: blocked() }) : null,
      el('strong', null, t.rackLabel),
      el('span', { class: 'extend-class', 'data-extend-class': t.classification }, t.classificationLabel));
    return el('li', { class: 'extend-target', 'data-extend-rack': t.rackId, 'data-included': String(included), 'data-target-card': 'graphic' },
      label, eligible ? targetFigures(t) : el('p', null, t.summary),
      el('h4', null, 'Stand Snapshot'), snapshot(t.rackId),
      notes.length ? el('ul', { class: 'extend-notes' }, ...notes.map(n => el('li', null, rackText(n)))) : null,
      t.safeguardTrimmed ? el('p', null, t.trimmedRemovalCount + ' removals omitted under the basal area safeguard.') : null);
  }

  // Read the latest source after rendering. Only a new woodland key can supersede a pending or refused preview.
  export function coalescedTask(schedule, task) {
    let queued = false;
    return function request() {
      if (queued) return false;
      queued = true;
      schedule(() => {
        queued = false;
        task();
      });
      return true;
    };
  }
  export function extendNeedsRead(et, key, idle) {
    if (!et?.open || !idle) return false;
    return et.key ? et.key !== key : !et.pending && !et.refusal;
  }
  const queueExtendAutoPreview = coalescedTask(async (run) => {
    // Publishing the new view can be the last render before the command releases busy.
    while (state.busy) await whenIdle();
    queueMicrotask(run);
  }, () => {
    if (byId('side').dataset.pane !== 'extend') return;
    if (extendNeedsRead(state.extendTreatment, rootKey(), !state.busy && !blocked())) void requestExtendPreview();
  });

  export function renderExtendTreatment() {
    const available = extendTreatmentAvailable();
    byId('extend-tab').disabled = !available;
    if (byId('side').dataset.pane !== 'extend') return;
    if (!available) { showPane('rack'); return; }
    if (!state.extendTreatment) resetExtend(defaultSourceRackId());
    const et = state.extendTreatment;
    // Wave 4 auto-preview: opening Extend or changing the source sample reads the engine's proposal at once, so the target
    // cards appear without a Preview click. A refusal stops here and offers Try again (#extend-preview), so a failing read
    // never loops; a woodland change while the tab is open reads again for the new state.
    // The read starts after this render (never re-entering renderAll from inside it).
    if (extendNeedsRead(et, rootKey(), !blocked())) queueExtendAutoPreview();
    const select = byId('extend-source');
    const areas = allAreas();
    const wanted = areas.map(a => a.areaId).join(',');
    if (select.dataset.racks !== wanted) {
      select.replaceChildren(...areas.map(a => el('option', { value: a.areaId }, rackName(a.areaId))));
      select.dataset.racks = wanted;
    }
    select.value = et.sourceRackId;
    select.disabled = blocked();
    const stale = et.key && et.key !== rootKey();
    const p = stale ? null : et.catalogue;
    const lists = extendTreatmentHighlights();
    const total = lists && lists.crop.length + lists.habitat.length + lists.removal.length;
    const approved = lists?.removal.length && state.view.approved;
    // Auto-preview replaces the Preview click; the button returns only as Try again after a refusal for the current state.
    byId('extend-preview').hidden = stale || !et.refusal || Boolean(et.noFelling);
    byId('extend-preview').disabled = blocked() || et.pending || Boolean(p && !et.ids.length);
    const gapHint = hooks.followUpExtensionHint?.(et.preview);
    byId('extend-accept').disabled = Boolean(gapHint) || blocked() || !et.preview || !total || Boolean(approved);

    const result = byId('extend-result');
    const source = p?.source;
    const hint = stale ? 'The woodland changed. Reading the racks again…' : et.refusal || gapHint ||
      (et.pending ? 'Reading the selected racks…' : !p ? 'Choose a rack with pending or completed felling this year.' :
        approved ? 'Cancel the approved Work Plan before staging more removals.' :
        !et.ids.length ? 'No target selected.' : !total ? 'No proposed changes.' : '');
    byId('extend-treatment').dataset.extendState = stale ? 'stale' : et.pending ? 'reading' : et.refusal ? 'refused' : p ? 'ready' : 'idle';
    const nodes = [];
    const picked = pickedCard(et);
    if (picked) nodes.push(picked);
    const sample = [snapshot(et.sourceRackId)];
    if (!stale && et.noFelling) nodes.push(el('div', { class: 'extend-advice', 'data-extend-advice': 'no-felling' },
      el('p', null, el('strong', null, 'Nothing to copy from ' + rackName(et.sourceRackId) + ' yet')), el('p', null, noFellingAdvice(et.sourceRackId))));
    if (source) {
      const count = (value, label) => el('div', { class: 'extend-stat' }, el('strong', null, value), el('span', null, label));
      sample.push(el('div', { class: 'extend-stats extend-source-summary' },
        count(source.cropTreeCount, 'Crop'), count(source.habitatTreeCount, 'Habitat'), count(source.removedTreeCount, 'Removals')),
        el('p', { class: 'extend-window' }, source.windowText),
        el('p', null, el('strong', null, 'Sample pattern · '), source.tendencyText));
      if (source.sampleAboveSafeguard) sample.push(el('p', null, 'Sample above the 40% basal area safeguard.'));
      nodes.push(el('ul', { class: 'extend-targets' }, ...p.targets.map(t =>
        extendTargetNode(shownTarget(et, t.rackId), et))));
    }
    byId('extend-sample').replaceChildren(...sample);
    result.replaceChildren(...nodes);
    const subtotal = (kind, name) => el('span', { 'data-subtotal': kind },
      el('i', { class: 'extend-swatch is-' + kind, 'aria-hidden': 'true' }), (lists?.[kind].length ?? 0) + ' ' + name);
    byId('extend-totals').replaceChildren(el('div', { class: 'extend-key' },
      subtotal('crop', 'Crop'), subtotal('habitat', 'Habitat'), subtotal('removal', 'Removals')),
      el('p', null, hint || 'Marks apply now and can be undone. Removals stay pending in Work Plan.'));
  }

  function metric(name, value, note, attrs) {
    return el('div', Object.assign({ class: 'plan-metric' }, attrs || {}),
      el('dt', null, name), el('dd', { class: 'plan-metric-value' }, value), note ? el('dd', { class: 'plan-metric-note' }, note) : null);
  }

  export function renderPlanMetrics() {
    const box = byId('plan-metrics');
    if (!box || !state.view) return;
    const view = state.view;
    const plan = view.approved;
    const fells = plan ? plan.orders.length : view.pending.length;
    const econOn = isEconomyEnabled();
    const econ = state.economy;
    const q = econOn && econ ? econ.activeQuote : null;
    const h = q ? q.harvestJob : null;
    const notQuoted = !econOn ? 'Not quoted' : !econ ? 'Re-read needed' : 'No quote yet';
    const offNote = !econOn ? 'Money Off' : '';
    const p = currentPlanProjection();
    const counts = (kind, count, text, attrs) => el('span', attrs,
      el('i', { class: 'extend-swatch is-' + kind, 'aria-hidden': 'true' }), el('strong', null, count), text);
    const areas = allAreas();
    const marks = key => areas.every(area => Array.isArray(area[key]))
      ? areas.reduce((total, area) => total + area[key].length, 0) : '–';
    const strip = el('div', { class: 'plan-counts' }, counts('crop', marks('cropTreeIds'), 'Crop'),
      counts('habitat', marks('habitatTreeIds'), 'Habitat'), counts('removal', fells, 'Fell', { 'data-metric': 'fells' }));
    const basal = el('section', { 'data-metric': 'basal', 'data-projection': p ? 'current' : 'unavailable' },
      el('div', { class: 'ref-top' }, el('h3', null, 'Basal area'), el('span', null, 'Whole woodland · m²/ha')));
    if (p) {
      const before = p.before.basalAreaM2PerHa;
      const after = p.after.basalAreaM2PerHa;
      const reduction = basalAreaReduction(before, after);
      basal.append(el('dl', { class: 'plan-metrics' },
        metric('Before', fixed(before, 1)), metric('After', fixed(after, 1)),
        metric(reduction < 0 ? 'Increase' : 'Reduction', reduction === null ? '–' : percentForThreshold(Math.abs(reduction)) + '%')));
    } else {
      basal.append(el('p', { class: 'small-note' }, state.planProjectionError
        ? 'Projection unavailable · Not current: the projection could not be read' : 'Reading the server projection…'));
    }
    const finances = byId('plan-finances');
    const figures = byId('plan-money');
    box.replaceChildren(strip, basal);
    if (!scopeShowsMoney()) {
      finances.hidden = true;
      figures.replaceChildren();
      return;
    }
    finances.hidden = false;
    const floorNote = h ? (h.minimumJobFloorApplied ? 'Minimum fee applied (' + econ.minimumHarvestFloorDisplay + ')' : 'Minimum fee not applied') : offNote;
    figures.replaceChildren(
      metric('Estimated timber volume', h ? h.totalStemVolumeDisplay : q ? 'No Fell quoted' : notQuoted, h ? 'engine-graded stem volume' : offNote, { 'data-metric': 'volume' }),
      metric('Contractor cost', q ? q.contractorHarvestCostDisplay : notQuoted, floorNote,
        { 'data-metric': 'contractor', title: h ? h.minimumJobFloorHighlight : null, 'data-floor-applied': h ? String(Boolean(h.minimumJobFloorApplied)) : null }),
      metric('Expected timber income', q ? q.timberSaleRevenueDisplay : notQuoted, offNote, { 'data-metric': 'income' }),
      metric('Net cash impact', q ? q.netCashDeltaDisplay : notQuoted, offNote,
        { 'data-metric': 'net', class: 'plan-metric' + (q ? (q.netCashIsLoss ? ' econ-loss' : ' econ-gain') : '') }));
  }

  // ---- "Compare with proposed": hidden until the player asks for it ----------------------------------------------------------
  // The player's own marks and orders beside what Extend Treatment would propose for the other racks. The proposal is the
  // engine's read-only Extend preview; opening this changes nothing, and the page works out no figure. It covers the table here
  // and the proposal rings on the map (main.js). It is hidden again when the Work Plan tab closes, a lesson starts or another
  // woodland opens. Quick-Mark is separate: it is a command the player chooses, and it shows what it is about to add.
  export function planCompareHighlights() {
    const c = state.planCompare;
    return c?.proposal && c.key === rootKey() ? proposalLists(c.proposal.targets.filter(t => t.projectedBasalAreaRemovalPercent != null)) : null;
  }

  export function togglePlanCompare() {
    state.planCompare = state.planCompare ? null : {};
    hooks.renderAll();
  }

  // The guided walk has a recap between the two marking halves. Leave ordinary plan edits alone.
  export function closeCompareAfterHalf(previous, current) {
    if (!state.planCompare || previous === current || (previous !== 'first' && previous !== 'second')) return false;
    state.planCompare = null;
    renderPlanCompare();
    return true;
  }

  async function readPlanCompare(compare) {
    const source = allAreas().find(a => rackHasFelling(a.areaId));
    Object.assign(compare, { key: rootKey(), proposal: null, message: null });
    if (!source) {
      compare.message = 'Nothing is proposed yet. A proposal copies the felling in one of your racks, so first choose a tree to fell.';
      return;
    }
    const key = compare.key;
    const outcome = await readExtendPreview(source.areaId);
    if (state.planCompare !== compare || compare.key !== key) return; // hidden, or the woodland changed and is being read again
    const p = outcome.payload;
    if (outcome.kind === 'ok' && Array.isArray(p?.targets)) Object.assign(compare, { proposal: p, sourceRackId: source.areaId });
    else compare.message = rackText(outcome.refusal?.message) || 'The proposal could not be read. Hide the comparison and open it again to retry.';
    drawLateData('compare');
    // Bring the whole comparison into view when it first opens. A later reading leaves the scroll where the player has it.
    if (!compare.shown) byId('plan-compare').scrollIntoView({ block: 'nearest' });
    compare.shown = true;
  }

  // The proposed counts carry the symbols of their rings on the map. The player's own marks have other symbols there.
  function compareCounts(crop, habitat, removal, proposed) {
    const part = (kind, n, name) => n ? el('span', { class: 'plan-compare-count' },
      proposed ? el('i', { class: 'extend-swatch is-' + kind, 'aria-hidden': 'true' }) : null, n + ' ' + name) : null;
    return crop + habitat + removal ? el('span', null, part('crop', crop, 'Crop'), part('habitat', habitat, 'Habitat'), part('removal', removal, 'to fell')) : 'None';
  }

  export function renderPlanCompare() {
    const box = byId('plan-compare');
    if (!box) return;
    const compare = state.planCompare;
    // One rack has nothing to be compared with, and a read-only survey has no plan.
    box.hidden = allAreas().length < 2 || Boolean(state.inspection);
    const toggle = byId('plan-compare-toggle');
    toggle.setAttribute('aria-expanded', String(Boolean(compare)));
    toggle.textContent = compare ? 'Hide comparison' : 'Compare with proposed';
    const body = byId('plan-compare-body');
    body.hidden = !compare;
    if (!compare) { body.replaceChildren(); return; }
    if (compare.key !== rootKey() && !box.hidden && currentPlanSession() && !blocked()) void readPlanCompare(compare);
    const p = compare.key === rootKey() ? compare.proposal : null;
    if (!p) {
      body.replaceChildren(el('p', { class: 'small-note', 'data-compare-message': '' }, compare.message || 'Reading the proposal…'));
      return;
    }
    const orders = [...state.view.pending, ...(state.view.approved?.orders ?? [])];
    const rows = allAreas().map(({ areaId }) => {
      const area = overviewArea(areaId);
      const t = p.targets.find(target => target.rackId === areaId);
      const proposed = !t ? 'Copied from here' : t.projectedBasalAreaRemovalPercent == null ? t.summary
        : compareCounts(t.cropTreeIds.length, t.habitatTreeIds.length, t.removals.length, true);
      return el('tr', { 'data-compare-rack': areaId }, el('th', { scope: 'row' }, rackName(areaId)),
        el('td', { 'data-compare': 'yours' }, compareCounts(area.cropTreeIds?.length ?? 0, area.habitatTreeIds?.length ?? 0, ordersIn(orders, areaId).length)),
        el('td', { 'data-compare': 'proposed' }, proposed));
    });
    body.replaceChildren(el('table', { class: 'plan-compare-table' },
      el('caption', { class: 'sr-only' }, 'Your marks beside the proposal, by rack'),
      el('thead', null, el('tr', null, ...['Rack', 'Your marks', 'Proposed'].map(name => el('th', { scope: 'col' }, name)))),
      el('tbody', null, ...rows)),
      el('p', { class: 'small-note' }, 'The proposal copies your thinning in ' + rackName(compare.sourceRackId) +
        ' to the other racks. It is one option, not the only right cut. It is not in your plan' +
        (!extendTreatmentAvailable() ? '.' : '. To use it, open the Extend tab' +
          (compare.sourceRackId === defaultSourceRackId() ? '.' : ' and set Source sample to ' + rackName(compare.sourceRackId) + '.'))));
  }

  function nonHarvestExecutorRow(kind, areaId, targetKey, approved) {
    if (!isEconomyEnabled()) return null;
    const current = executorForOrder(kind, areaId, targetKey);
    if (approved) {
      return el('span', { class: 'exec-row' }, el('span', { class: 'exec-pill' }, 'Executor: ' + current));
    }
    return el('span', { class: 'exec-row' },
      el('span', { class: 'small-note' }, 'Executor:'),
      el('span', { class: 'exec-group', role: 'group', 'aria-label': 'Executor for ' + kind + ' ' + (kind === 'Prune' ? treeLabel(targetKey) : targetKey) },
        el('button', {
          type: 'button', class: 'exec-btn',
          'data-executor-kind': kind, 'data-executor-area': areaId, 'data-executor-target': targetKey,
          'data-executor-value': 'Contractor',
          'data-focus-key': 'exec:' + kind + ':' + areaId + ':' + targetKey + ':Contractor',
          'aria-pressed': String(current === 'Contractor'),
        }, 'Contractor'),
        el('button', {
          type: 'button', class: 'exec-btn',
          'data-executor-kind': kind, 'data-executor-area': areaId, 'data-executor-target': targetKey,
          'data-executor-value': 'Landowner',
          'data-focus-key': 'exec:' + kind + ':' + areaId + ':' + targetKey + ':Landowner',
          'aria-pressed': String(current === 'Landowner'),
        }, 'Landowner')));
  }

  export function orderList(orders, approved, removable) {
    return el('ul', { class: 'list orders ' + (approved ? 'approved-orders' : 'pending-orders') }, ...orders.map((order) => el('li', null,
      el('span', { class: 'order-head' }, statePill(approved, 'ccf-action-fell', 'Fell'),
        el('span', { class: 'mono' }, treeLabel(order.treeId))),
      el('span', { class: 'order-reason' }, orderReasonText(order.reason)),
      fellExecutorRow(),
      fellDispositionRow(order, approved),
      removable ? el('button', { type: 'button', class: 'small', 'data-remove': order.treeId, 'data-area': order.areaId,
        'data-focus-key': 'remove:' + order.treeId, 'aria-label': label('MultiRemoveFromPlan') + ': ' + treeLabel(order.treeId) },
      actionIcon('ccf-action-fell'), label('MultiRemoveFromPlan')) : null)));
  }

  // The pending list shares one grid across both tree operations. Keep disposition, executor,
  // full reasons and engine measurements one disclosure away, including with Money on.
  function pendingTrees(areaId, fells, prunes) {
    if (!fells.length && !prunes.length) return null;
    const report = areaId === state.areaId ? currentReport() : null;
    const row = (order, kind) => {
      const fell = kind === 'Fell';
      const tree = treeIn(areaId, order.treeId);
      const name = treeLabel(order.treeId);
      const dbh = Number.isFinite(tree?.dbhCm) ? fixed(tree.dbhCm, 1) + ' cm' : '–';
      const rank = (report?.topFive?.findIndex(rival => rival.treeId === order.treeId) ?? -1) + 1;
      const focal = rank ? treeIn(areaId, report.targetTreeId) : null;
      const tag = fieldTagData(rank, tree, focal);
      const symbol = rank ? fieldTag(tag) : fieldIcon(tag.stem);
      const form = iconDescription(tag.stem).split(' · ')[0];
      const detail = fell ? orderReasonText(order.reason) : 'One lift · crown base to ' + fixed(order.targetCrownBaseHeightM, 1) + ' m';
      const details = el('details', { class: 'order-details' },
        el('summary', { 'aria-label': 'Details for ' + kind + ' ' + name }, 'Details'),
        el('div', null, el('p', null, speciesLabel(speciesOf(order.treeId)) + ' · ' + dbh + ' · ' + detail),
          !fell ? nonHarvestExecutorRow('Prune', areaId, order.treeId, false) : isEconomyEnabled()
            ? el('div', null, 'Contractor · ', dispositionCell(order, false)) : null));
      const remove = el('button', { type: 'button', class: 'small secondary', 'data-area': areaId,
        [fell ? 'data-remove' : 'data-prune-remove']: order.treeId,
        'data-focus-key': (fell ? 'remove:' : 'prune-remove:') + order.treeId,
        'aria-label': 'Remove ' + kind + ' order for ' + name }, 'Remove');
      return el('li', { class: 'tree-order', 'data-plan-row': order.treeId, 'data-area': areaId },
        el('div', { class: 'order-symbol' }, symbol),
        el('div', { class: 'order-tree' }, el('strong', null, name), ' ', form,
          el('div', { class: 'order-action' }, actionIcon(fell ? 'ccf-action-fell' : 'ccf-action-prune'),
            el('span', { class: 'order-kind' }, kind), ' · ' + dbh)), details, remove);
    };
    // With Extend orders in the plan, the player's own Fell orders come first under their own heading in every rack.
    const groups = groupByOrigin(fells, state.view.pending);
    return el('ul', { class: 'pending-trees', 'aria-label': 'Pending trees in ' + rackName(areaId) },
      ...(groups ? groups.flatMap(group => [originHeading('li', group), ...group.orders.map(order => row(order, 'Fell'))])
        : fells.map(order => row(order, 'Fell'))), ...prunes.map(order => row(order, 'Prune')));
  }

  function originHeading(tag, group) {
    return el(tag, { class: 'order-origin is-' + group.origin, 'data-order-origin': group.origin }, el('strong', null, group.text),
      ' · ' + group.orders.length + ' Fell');
  }

  // One line above the racks: how the plan's Fell orders split. The parts always add up to the Fell count.
  function originSummary(orders) {
    const groups = groupByOrigin(orders);
    if (!groups) return null;
    return el('p', { class: 'plan-origins', 'data-plan-origins': String(orders.length) }, el('strong', null, orders.length + ' Fell'), ' = ',
      groups.map(group => group.orders.length + ' ' + group.text[0].toLowerCase() + group.text.slice(1)).join(' + '));
  }

  export function pruneList(orders, approved, removable) {
    return el('ul', { class: 'list orders prune-orders' }, ...orders.map((order) => el('li', null,
      el('span', { class: 'order-head' }, statePill(approved, 'ccf-action-prune', 'Prune'),
        el('span', { class: 'mono' }, treeLabel(order.treeId))),
      el('span', { class: 'order-reason' }, 'one lift · crown base to ' + fixed(order.targetCrownBaseHeightM, 1) + ' m' +
        (approved ? ' · cut on Execute' : ' · not cut')),
      nonHarvestExecutorRow('Prune', order.areaId, order.treeId, approved),
      removable ? el('button', { type: 'button', class: 'small', 'data-prune-remove': order.treeId, 'data-area': order.areaId,
        'data-focus-key': 'prune-remove:' + order.treeId, 'aria-label': 'Remove the pending Prune of ' + treeLabel(order.treeId) },
      actionIcon('ccf-action-prune'), label('MultiRemoveFromPlan')) : null)));
  }

  function plannedShelter(plant, orders, approved, removable) {
    if (plant.kind !== 'Plant' || !state.scenarioOneWoodland) return null;
    const shelter = matchingShelterOrder(orders, plant);
    const status = !shelter ? 'None' : approved ? 'Approved' : 'Pending';
    return el('div', { class: 'planned-shelter' },
      el('strong', null, 'Browse shelter · ' + status),
      removable ? el('button', { type: 'button', class: 'small secondary',
        'data-plan-shelter': plant.orderId, 'data-focus-key': 'shelter:' + plant.orderId,
        'aria-label': (shelter ? 'Remove shelter from ' : 'Add 8-year shelter to ') + plant.orderId },
        actionIcon('ccf-action-shelter'), shelter ? 'Remove shelter' : 'Add 8-year shelter') : null);
  }

  // ClearUndergrowth / Plant / Shelter / SpotClear Work Plan rows, with targeted remove buttons before Approve.
  export function ecoOrderList(clears, plantings, approved, removable) {
    if (clears.length === 0 && plantings.length === 0) return null;
    const rows = [];
    for (const c of clears) {
      rows.push(el('li', null,
        el('span', { class: 'order-head' }, statePill(approved, 'ccf-action-clear', 'ClearUndergrowth'),
          el('span', { class: 'mono' }, 'Cell (' + c.column + ', ' + c.row + ')')),
        el('span', { class: 'order-reason' }, 'Whole 2.5 m cell · spares seedlings' + (approved ? ' · cleared on Execute' : ' · pending')),
        nonHarvestExecutorRow('ClearUndergrowth', c.areaId, c.column + ',' + c.row, approved),
        removable ? el('button', { type: 'button', class: 'small', 'data-clear-remove': c.column + ':' + c.row,
          'data-clear-col': String(c.column), 'data-clear-row': String(c.row), 'data-area': c.areaId,
          'data-focus-key': 'clear-remove:' + c.areaId + ':' + c.column + ':' + c.row,
          'aria-label': 'Remove pending ClearUndergrowth for cell (' + c.column + ', ' + c.row + ')' },
        actionIcon('ccf-action-clear'), label('MultiRemoveFromPlan')) : null));
    }
    for (const p of plantings) {
      const icon = p.kind === 'Plant' ? 'ccf-action-plant' : p.kind === 'Shelter' ? 'ccf-action-shelter' : 'ccf-action-spot';
      rows.push(el('li', null,
        el('span', { class: 'order-head' }, statePill(approved, icon, p.kind),
          el('span', { class: 'mono' }, p.orderId)),
        el('span', { class: 'order-reason' }, (p.speciesId ? speciesLabel(p.speciesId) + ' · ' : '') +
          plantingLocation(p) + (approved ? ' · commits on Execute' : ' · pending')),
        plannedShelter(p, plantings, approved, removable),
        nonHarvestExecutorRow(p.kind, p.areaId, p.orderId, approved),
        removable ? el('button', { type: 'button', class: 'small', 'data-planting-remove': p.orderId,
          'data-focus-key': 'planting-remove:' + p.orderId,
          'aria-label': 'Remove pending ' + p.kind + ' order ' + p.orderId },
        actionIcon(icon), label('MultiRemoveFromPlan')) : null));
    }
    return el('ul', { class: 'list orders eco-orders' }, ...rows);
  }

  export function workTotals(fells, prunes, clears, plantings) {
    const c = clears || 0;
    const pl = plantings || [];
    const nPlant = pl.filter((o) => o.kind === 'Plant').length;
    const nShelter = pl.filter((o) => o.kind === 'Shelter').length;
    const nSpot = pl.filter((o) => o.kind === 'SpotClear').length;
    return [
      fells > 0 ? fells + ' Fell' : '',
      prunes > 0 ? prunes + ' Prune' : '',
      c > 0 ? c + ' Clear' : '',
      nPlant > 0 ? nPlant + ' Plant' : '',
      nShelter > 0 ? nShelter + ' Shelter' : '',
      nSpot > 0 ? nSpot + ' SpotClear' : '',
    ].filter(Boolean).join(' · ');
  }
  function perAreaCounts(orders) {
    return allAreas().map((area) => rackName(area.areaId) + ': ' + ordersIn(orders, area.areaId).length).join(' · ');
  }

  function renderEconomyQuote() {
    const panel = byId('economy-quote-panel');
    if (!panel) return;
    const details = byId('plan-quote-details');
    if (details) details.hidden = !isEconomyEnabled();
    if (!isEconomyEnabled()) {
      panel.hidden = true;
      return;
    }
    const econ = state.economy;
    panel.hidden = false;
    const badge = byId('economy-quote-badge');
    const verdict = byId('economy-verdict');
    const body = byId('economy-quote-body');
    const disc = byId('economy-disclaimer');
    if (!econ) {
      badge.textContent = 'Re-read needed';
      verdict.hidden = true;
      verdict.textContent = '';
      disc.textContent = '';
      body.replaceChildren(el('p', { class: 'small-note' }, 'Economy snapshot unavailable for this view — choose Re-read.'));
      return;
    }
    disc.textContent = econ.disclaimer;
    const q = econ.activeQuote;
    if (!q) {
      badge.textContent = 'Money On';
      verdict.hidden = true;
      verdict.textContent = '';
      body.replaceChildren(
        el('p', { class: 'small-note' }, 'Queue pending orders to preview a server-calculated quote. Nothing settles until Execute.'),
        el('dl', { class: 'econ-summary' },
          pair('Available cash', econ.cashBalanceDisplay),
          pair('Landowner allowance', econ.landownerHoursDisplay),
          pair('Retained timber (cumulative)', econ.retainedTimber ? econ.retainedTimber.volumeDisplay : '0.000 m³'),
          pair('Next thinning stage', econ.nextHarvestStageLabel),
          pair('Harvest minimum floor', econ.minimumHarvestFloorDisplay)));
      return;
    }
    badge.textContent = econ.approvedQuoteFrozen ? 'Frozen at approval' : 'Live server quote';
    verdict.hidden = false;
    verdict.className = 'econ-verdict ' + (q.isEligible ? 'econ-verdict-ok' : 'econ-verdict-blocked');
    verdict.textContent = q.upfrontCashVerdict;

    const parts = [];
    if (!q.isEligible && Array.isArray(q.issues) && q.issues.length > 1) {
      parts.push(el('ul', { class: 'list' }, ...q.issues.slice(1).map((iss) => el('li', { class: 'small-note' }, iss.plainExplanation))));
    }
    parts.push(el('dl', { class: 'econ-summary' },
      pair('Contractor harvest fee', q.contractorHarvestCostDisplay),
      pair('Non-harvest contractor labour', q.contractorNonHarvestLabourDisplay),
      pair('Materials & saplings', q.materialCostDisplay),
      pair('Upfront cash required', q.upfrontCashRequiredDisplay),
      pair('Expected timber income', q.timberSaleRevenueDisplay),
      el('div', null, el('dt', null, 'Net cash impact'),
        el('dd', { class: q.netCashIsLoss ? 'econ-loss' : 'econ-gain' }, q.netCashDeltaDisplay)),
      q.harvestJob ? pair('Retained timber (this plan)', q.harvestJob.retainedTimber ? q.harvestJob.retainedTimber.volumeDisplay : '0.000 m³') : null,
      q.harvestJob ? pair('Fallen deadwood stems', String(q.harvestJob.deadwoodIntentCount || 0)) : null,
      pair('Landowner hours', q.totalOwnerHoursRequiredDisplay),
      pair('Contractor hours (non-harvest)', q.totalContractorHoursDisplay)));

    if (q.harvestJob) {
      const h = q.harvestJob;
      parts.push(el('p', { class: 'small-note' },
        'Grouped contractor harvest (' + h.stageLabel + ' · ' + plural(h.felledStemCount, 'stem', 'stems') +
        ' · ' + h.totalStemVolumeDisplay + ' total, ' + h.saleVolumeDisplay + ' sold, ' +
        h.retainedStemVolumeDisplay + ' kept, ' + h.deadwoodStemVolumeDisplay + ' deadwood, ' + h.harvestedTonnesDisplay + ').'));
      parts.push(el('p', {
        class: h.minimumJobFloorApplied ? 'econ-floor-highlight' : 'small-note',
        'data-floor-applied': String(Boolean(h.minimumJobFloorApplied)),
      }, h.minimumJobFloorHighlight));
      if (Array.isArray(h.stemDispositions) && h.stemDispositions.length > 0) {
        parts.push(el('div', { class: 'econ-table-wrap' }, table(
          'Felling dispositions (server-calculated)',
          ['Tree', 'Disposition', 'Retained', 'Income'],
          h.stemDispositions.map((d) => [
            treeLabel(d.treeId),
            d.dispositionLabel,
            d.disposition === 'KeepForUse' ? d.retainedTimberDisplay : (d.emitsDeadwoodIntent ? 'Deadwood' : '–'),
            d.creditedTimberRevenueDisplay]))));
      }
      if (Array.isArray(h.assortments) && h.assortments.length > 0) {
        parts.push(el('div', { class: 'econ-table-wrap' }, table(
          'Expected timber income by species & grade (Sell & Extract stems)',
          ['Species / Grade', 'Vol', 'Rate', 'Income'],
          h.assortments.map((a) => [
            a.speciesLabel + ' · ' + a.assortmentLabel + ' (' + a.pieceCount + ')',
            a.volumeDisplay, a.unitPriceDisplay, a.revenueDisplay]))));
      } else {
        parts.push(el('p', { class: 'small-note' }, 'No Sell & Extract merchantable assortments in this plan (' + h.timberSaleRevenueDisplay + ' expected timber income).'));
      }
    }

    if (Array.isArray(q.nonHarvestLines) && q.nonHarvestLines.length > 0) {
      parts.push(el('div', { class: 'econ-table-wrap' }, table(
        'Non-harvest labour & on-demand materials',
        ['Order', 'Exec', 'Time', 'External'],
        q.nonHarvestLines.map((l) => [
          l.kind + ' ' + (l.kind === 'Prune' ? treeLabel(l.targetKey) : l.targetKey) + (l.materialCostCents > 0 ? ' · ' + l.materialLabel : ''),
          l.executor, l.timeDisplay, l.totalExternalCostDisplay]))));
    }

    if (Array.isArray(q.evidenceLabels) && q.evidenceLabels.length > 0) {
      parts.push(el('details', { class: 'more' },
        el('summary', null, 'About these prices'),
        el('p', { class: 'small-note' }, 'Prices and contractor fees are estimates used by the simulator. The quote shows what this Work Plan would cost in the game.')));
    }
    body.replaceChildren(...parts);
  }

  // Keep the four stages and aria-current available alongside the shorter visual status.
  function renderPlanStages(plan, pendingCount, nonFellPending) {
    const view = state.view;
    const latest = view.events.at(-1);
    const justExecuted = !plan && pendingCount === 0 && latest && latest.ecologicalYear === view.source.ecologicalYear &&
      latest.workRevision === view.source.workRevision;
    const stages = plan ? ['done', 'done', 'done', 'now']
      : pendingCount > 0 ? ['done', 'done', 'now', 'todo']
        : justExecuted ? ['done', 'done', 'done', 'done'] : ['now', 'todo', 'todo', 'todo'];
    const copy = workPlanCopy();
    const heading = document.querySelector('#plan-sheet-body .plan-quote-heading');
    if (heading && heading.textContent !== copy.impactHeading) heading.textContent = copy.impactHeading;
    ['step-mark', 'step-quote', 'step-approve', 'step-execute'].forEach((id, index) => {
      const node = byId(id);
      const name = node.querySelector ? node.querySelector('.stage-name') : null;
      if (name && name.textContent !== copy.stages[index]) name.textContent = copy.stages[index];
      if (node.getAttribute('data-stage') !== stages[index]) node.setAttribute('data-stage', stages[index]);
      if (stages[index] === 'now') node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    });
    const approvedCount = plan ? plan.orders.length + approvedPrunes().length + approvedClears().length + approvedPlantings().length + approvedSalvage().length : 0;
    byId('plan-pill').textContent = plan ? 'Approved' : justExecuted ? 'Executed' : 'Draft';
    byId('plan-heading').textContent = plan ? plural(approvedCount, 'approved order', 'approved orders')
      : pendingCount > 0 ? (nonFellPending === 0 ? plural(view.pending.length, 'tree marked to fell', 'trees marked to fell') : plural(pendingCount, 'order in the plan', 'orders in the plan'))
        : justExecuted ? 'Work carried out · recorded in History' : 'Nothing marked yet';
  }

  // The lists open at once with Money on (the quote sits above them) and when Extend and hand-made orders are mixed.
  function approvedOrders(kind, orders, contents) {
    const key = orders[0].areaId + ':' + kind;
    const previous = byId('approved-areas').querySelector('details[data-approved-list="' + CSS.escape(key) + '"]');
    return el('details', { class: 'work-plan-orders-collapse', 'data-approved-list': key, open: previous ? previous.open : isEconomyEnabled() || Boolean(groupByOrigin(state.view.approved.orders)) },
      el('summary', null, 'Approved ' + kind + ' orders (' + plural(orders.length, 'tree', 'trees') + ')'),
      contents);
  }

  export function renderPlan() {
    const view = state.view;
    const plan = view.approved;
    const pendingP = pendingPrunes();
    const approvedP = approvedPrunes();
    const pendingC = pendingClears();
    const approvedC = approvedClears();
    const pendingPl = pendingPlantings();
    const approvedPl = approvedPlantings();
    const pendingS = pendingSalvage();
    const approvedS = approvedSalvage();
    const pendingCount = view.pending.length + pendingP.length + pendingC.length + pendingPl.length + pendingS.length;
    byId('pending-orders-summary').textContent = 'Pending Tree Orders (' + pendingCount + ')';
    const rack = overviewArea(state.areaId);
    const recovery = byId('plan-recovery');
    const card = rack ? recoveryCard(rack, true) : null;
    if (card?.tagName === 'DETAILS' && recovery.querySelector('details[open]')) card.open = true;
    recovery.replaceChildren(...(card ? [card] : []));
    const salvageHost = byId('salvage-work-orders');
    const salvageSection = byId(plan ? 'approved-box' : 'pending-box');
    if (salvageHost.parentElement !== salvageSection) salvageSection.append(salvageHost);
    salvageHost.hidden = pendingS.length + approvedS.length === 0;
    salvageHost.replaceChildren(...[...pendingS, ...approvedS].map((order) => el('p', { class: 'small-note' },
      order.deadwoodId + ' · ' + salvageLabel(order.choice) + (approvedS.length ? ' · approved' : ' · pending'),
      approvedS.length ? null : el('button', { type: 'button', class: 'secondary small', 'data-salvage-remove': order.deadwoodId }, 'Remove'))));
    renderPlanStages(plan, pendingCount, pendingP.length + pendingC.length + pendingPl.length + pendingS.length);
    byId('plan-scope').textContent = label('MultiLastLivingRefused') + '.';
    byId('readout-unavailable').hidden = readoutState() !== 'unavailable';
    byId('pane-plan').setAttribute('data-money-on', String(isEconomyEnabled()));
    renderEconomyQuote();
    byId('pending-total').textContent = pendingCount === 0 ? 'No pending orders' : pendingS.length > 0 ?
      plural(pendingCount, 'pending order', 'pending orders') :
      pendingP.length === 0 && pendingC.length === 0 && pendingPl.length === 0
        ? view.pending.length + ' pending Fell · not felled (' + perAreaCounts(view.pending) + ')'
        : workTotals(view.pending.length, pendingP.length, pendingC.length, pendingPl) + ' pending · nothing executed yet';
    // R4: racks with work get a compact section; racks without work are listed on one line instead of one block each.
    const pendingEmpty = [];
    const pendingSections = [originSummary(view.pending)].filter(Boolean);
    let singleRack = '';
    for (const area of allAreas()) {
      const orders = ordersIn(view.pending, area.areaId);
      const prunes = ordersIn(pendingP, area.areaId);
      const clears = ordersIn(pendingC, area.areaId);
      const plants = ordersIn(pendingPl, area.areaId);
      const n = orders.length + prunes.length + clears.length + plants.length;
      if (n === 0) { pendingEmpty.push(areaName(area.areaId)); continue; }
      if (n === pendingCount) singleRack = areaName(area.areaId);
      pendingSections.push(el('section', { class: 'plan-area', 'aria-label': 'Pending in ' + areaName(area.areaId) },
        singleRack ? null : el('h4', null, areaName(area.areaId) + ' · ' + plural(n, 'pending order', 'pending orders')),
        pendingTrees(area.areaId, orders, prunes),
        ecoOrderList(clears, plants, false, true)));
    }
    byId('pending-orders-summary').setAttribute('data-rack', singleRack);
    if (pendingEmpty.length > 0 && pendingCount > 0) {
      pendingSections.push(el('p', { class: 'small-note plan-empty-racks' }, 'No pending orders in ' + pendingEmpty.join(', ') + '.'));
    }
    // A background reading can arrive between pointer down and up. Replacing an unchanged button loses that click.
    // Order actions are delegated to the parent, so identical sections can keep their existing controls.
    const pending = byId('pending-areas');
    for (const section of pendingSections) {
      for (const row of section.querySelectorAll('.tree-order')) {
        const previous = pending.querySelector('[data-plan-row="' + CSS.escape(row.dataset.planRow) + '"] details');
        if (previous?.open) row.querySelector('details').open = true;
      }
    }
    if (pending.children.length !== pendingSections.length ||
        pendingSections.some((section, i) => !section.isEqualNode?.(pending.children[i]))) {
      pending.replaceChildren(...pendingSections);
    }
    const approve = byId('approve');
    approve.setAttribute('aria-label', approvePlanLabel() + ' · ' + plural(pendingCount, 'order', 'orders'));
    approve.hidden = pendingCount === 0 || plan !== null;
    byId('approved-empty').hidden = plan !== null || pendingCount > 0;
    if (plan && byId('approved-box').hidden) byId('plan-sheet-body').scrollTop = 0;
    byId('approved-box').hidden = plan === null;
    byId('pending-orders-summary').parentElement.hidden = Boolean(plan);
    const execute = byId('execute');
    execute.hidden = !plan && !pendingCount;
    if (!plan) {
      execute.disabled = true;
      execute.setAttribute('aria-label', 'Execute after approval');
    }
    byId('cancel-approved').hidden = plan === null;
    byId('edit-approved').hidden = plan === null;
    renderPlanMetrics();
    syncPlanOverlay();
    if (isPlanOverlayOpen()) refreshPlanProjection();
    renderBatchPrune();
    renderQuickMark();
    renderPlanCompare();
    const statusBox = byId('plan-commit-status');
    const q = isEconomyEnabled() && state.economy ? state.economy.activeQuote : null;
    const verdict = q && !q.isEligible && q.upfrontCashVerdict ? ' · ' + q.upfrontCashVerdict : '';
    byId('execute-note').textContent = (plan ? 'Execute carries out the plan now. The year stays the same.'
      : pendingCount ? 'Approval locks the plan. Execute carries it out.' : 'No pending orders.') + verdict;
    if (plan === null) {
      statusBox.textContent = (pendingCount === 0
        ? 'No pending orders'
        : 'Draft · ' + plural(pendingCount, 'pending order', 'pending orders') + ' · ready to review') + verdict;
      statusBox.setAttribute('data-plan-state', pendingCount === 0 ? 'empty' : 'draft');
      byId('approved-areas').replaceChildren();
      byId('approved-total').textContent = '';
      return;
    }
    const approvedCount = plan.orders.length + approvedP.length + approvedC.length + approvedPl.length + approvedS.length;
    byId('approved-total').textContent = approvedS.length > 0 ? plural(approvedCount, 'approved order', 'approved orders') :
      approvedP.length === 0 && approvedC.length === 0 && approvedPl.length === 0
      ? plan.orders.length + ' approved · still standing'
      : workTotals(plan.orders.length, approvedP.length, approvedC.length, approvedPl) + ' approved · nothing executed yet';
    byId('approved-sub').textContent = 'Execution has not happened. Year remains ' + view.source.ecologicalYear + ' · approved in year ' + plan.source.ecologicalYear + '.';
    // Repair 2: Demo 1 has no quote, so the approved line says nothing about one.
    statusBox.textContent = 'Approved · ' + plural(approvedCount, 'order', 'orders') + (scopeShowsMoney() ? ' · quote frozen' : '') + ' · approved in Year ' +
      plan.source.ecologicalYear + ' · Execute keeps the year at ' + view.source.ecologicalYear + verdict;
    statusBox.setAttribute('data-plan-state', 'approved');
    const approvedEmpty = [];
    const approvedSections = [originSummary(plan.orders)].filter(Boolean);
    for (const area of allAreas()) {
      const orders = ordersIn(plan.orders, area.areaId);
      const prunes = ordersIn(approvedP, area.areaId);
      const clears = ordersIn(approvedC, area.areaId);
      const plants = ordersIn(approvedPl, area.areaId);
      const n = orders.length + prunes.length + clears.length + plants.length;
      if (n === 0) { approvedEmpty.push(areaName(area.areaId)); continue; }
      approvedSections.push(el('section', { class: 'plan-area', 'aria-label': 'Approved in ' + areaName(area.areaId) },
        el('h4', null, areaName(area.areaId) + ' · ' + plural(n, 'order', 'orders')),
        orders.length === 0 ? null : approvedOrders('felling', orders, fellTable(area.areaId, orders, true, false)),
        prunes.length === 0 ? null : approvedOrders('pruning', prunes, pruneList(prunes, true, false)),
        ecoOrderList(clears, plants, true, false)));
    }
    if (approvedEmpty.length > 0) approvedSections.push(el('p', { class: 'small-note plan-empty-racks' }, 'No approved orders in ' + approvedEmpty.join(', ') + '.'));
    byId('approved-areas').replaceChildren(...approvedSections, technicalPlan(plan.planId, plan.executionKey));
    byId('cancel-approved').textContent = label('MultiCancelApproved');
    execute.setAttribute('aria-label', label('MultiExecute') + ' · ' + (readoutState() === 'unavailable'
      ? 're-read needed' : plural(approvedCount, 'order', 'orders')));
  }

  export function renderReceipt() {
    const view = state.view;
    const parts = [];
    if (view.events.length === 0) {
      parts.push(el('p', { class: 'small-note' }, 'No work has been executed in this session.'));
    } else {
      const event = view.events[view.events.length - 1];
      if (state.lastWasReplay) parts.push(el('p', { class: 'warning' }, label('MultiAlreadyExecuted')));
      const seen = state.lastExecution;
      const revision = seen && seen.executionKey === event.executionKey ? seen.workRevisionBefore + ' → ' + seen.workRevisionAfter : String(event.workRevision);
      parts.push(el('p', null, statusChip('completed'), ' Ecological year ' + event.ecologicalYear + ' · work revision ' + revision + ' · ' +
        plural(event.areas.reduce((sum, change) => sum + change.fells.length, 0), 'tree felled', 'trees felled')));
      parts.push(table('Rack changes (before → after)', ['Rack', 'Living trees', 'Basal area (m²/ha)', 'Felled and why'],
        event.areas.map((change) => [areaShort(change.areaId), change.before.livingCount + ' → ' + change.after.livingCount,
          basalAreaChange(change.before.basalAreaM2PerHa, change.after.basalAreaM2PerHa, 2),
          change.fells.length === 0 ? 'none' : change.fells.map((fell) => treeLabel(fell.treeId) + ' (' + fell.cause + '; ' + orderReasonText(fell.reason) + ')').join('; ')])));
      const pruned = state.stage4 ? state.stage4.pruneLog.filter((record) => record.executionKey === event.executionKey) : [];
      if (pruned.length > 0) {
        parts.push(table('Pruned in this Execute (engine record)', ['Tree', 'Species', 'Crown radius (m)', 'Crown base', 'Lifts'],
          pruned.map((record) => {
            const ps = pruneStatusOf(record.areaId, record.treeId);
            const maxLifts = ps ? ps.maxLifts : 3;
            return [treeLabel(record.treeId), speciesLabel(speciesOf(record.treeId)), fixed(record.crownRadiusBeforeM, 3) + ' → ' + fixed(record.crownRadiusAfterM, 3),
              fixed(record.targetCrownBaseHeightM, 1) + ' m', record.liftsAfter + ' / ' + maxLifts];
          })));
      }
      if (seen && seen.executionKey === event.executionKey && ((seen.clears && seen.clears.length > 0) || (seen.plantings && seen.plantings.length > 0))) {
        const ecoRows = [];
        for (const c of (seen.clears || [])) {
          ecoRows.push(['ClearUndergrowth', areaShort(c.areaId), 'Cell (' + c.column + ', ' + c.row + ')', 'Whole 2.5 m cell · spares seedlings']);
        }
        for (const p of (seen.plantings || [])) {
          ecoRows.push([p.kind, areaShort(p.areaId), p.orderId, (p.speciesId ? speciesLabel(p.speciesId) + ' · ' : '') + plantingLocation(p)]);
        }
        parts.push(table('Clearing and planting in this plan', ['Action', 'Rack', 'Order / Cell', 'Detail'], ecoRows));
      }
      if (state.ecology && ((state.ecology.planted && state.ecology.planted.length > 0) ||
          (state.ecology.shelters && state.ecology.shelters.length > 0) ||
          (state.ecology.patches && state.ecology.patches.length > 0))) {
        const activePj = state.ecology.planted.filter((j) => j.isActive).length;
        const activeSh = state.ecology.shelters.filter((s) => s.isEffective).length;
        parts.push(el('p', { class: 'small-note' }, 'In the woodland now · ' +
          plural(activePj, 'living sapling', 'living saplings') + ' · ' +
          plural(activeSh, 'active shelter', 'active shelters') + ' · ' +
          plural(state.ecology.patches.length, 'spot-clear patch', 'spot-clear patches') + '.'));
      }
      if (isEconomyEnabled() && state.economy && state.economy.latestSettlement && state.economy.latestSettlement.executionKey === event.executionKey) {
        const s = state.economy.latestSettlement;
        parts.push(table('Financial settlement (atomic with Execute)', ['Item', 'Amount / Time'], [
          ['Cash before → after', s.cashBeforeDisplay + ' → ' + s.cashAfterDisplay],
          ['External costs paid', s.totalExternalCostDisplay],
          ['Timber income credited', s.timberSaleRevenueDisplay],
          ['Net cash delta', s.netCashDeltaDisplay],
          ['Retained timber added', s.retainedTimberDelta ? s.retainedTimberDelta.volumeDisplay : '0.000 m³'],
          ['Fallen deadwood created', plural(s.deadwoodIntentCount || 0, 'stem', 'stems')],
          ['Landowner time', s.ownerHoursBeforeDisplay + ' → ' + s.ownerHoursAfterDisplay + ' (used ' + s.ownerHoursConsumedDisplay + ')'],
        ]));
        if (state.lastWasReplay) {
          parts.push(el('p', { class: 'small-note' }, 'Atomic settlement returned from stored receipt — zero double charge.'));
        }
      }
      parts.push(technicalPlan(event.planId, event.executionKey));
    }
    byId('receipt').replaceChildren(...parts);
  }

  // The latest recorded thinning on this rack sets both baselines. No stand reconstruction.
  export function recoveryTrace(area, events, years, now) {
    for (let i = events.length - 1; i >= 0; i--) {
      const event = events[i];
      const cut = event.areas.find(a => a.areaId === area.areaId && a.fells.length);
      if (!cut) continue;
      const points = [
        { label: 'Before', value: cut.before.basalAreaM2PerHa },
        { label: 'Post-cut', value: cut.after.basalAreaM2PerHa },
      ];
      for (const year of years) {
        if (year.yearAfter <= event.ecologicalYear || year.yearAfter >= now) continue;
        const annual = year.areas.find(a => a.areaId === area.areaId);
        if (annual) points.push({ label: 'Year ' + year.yearAfter, value: annual.after.basalAreaM2PerHa });
      }
      points.push({ label: 'Now', value: area.stand.basalAreaM2PerHa });
      const before = cut.before.quadraticMeanDbhCm;
      const current = area.stand.quadraticMeanDbhCm;
      return { year: event.ecologicalYear, points, removed: cut.fells.length,
        gain: Number.isFinite(before) && Number.isFinite(current) ? current - before : null };
    }
    return null;
  }

  function recoveryLine(points) {
    const values = points.map(p => p.value);
    if (!values.every(Number.isFinite)) return el('p', null, missing);
    const high = Math.max(...values);
    const span = high - Math.min(...values) || 1;
    const chart = svg('svg', { viewBox: '0 0 300 116', role: 'img', class: 'recovery-line',
      'aria-label': 'Basal area in m²/ha. ' + points.map(p => p.label + ' ' + fixed(p.value, 2)).join(', ') });
    const dots = points.map((point, i) => ({
      x: i === 0 ? 26 : 112 + 162 * (i - 1) / (points.length - 2),
      y: 29 + 44 * (high - point.value) / span,
    }));
    for (const y of [29, 51, 73]) chart.append(svg('line', { x1: 12, x2: 288, y1: y, y2: y, stroke: 'var(--edge)' }));
    chart.append(svg('polyline', { points: dots.map(d => d.x + ',' + d.y).join(' '), fill: 'none',
      stroke: 'var(--s2-butter)', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
    dots.forEach(({ x, y }, i) => {
      const p = points[i];
      const key = i < 2 || i === dots.length - 1;
      const dot = svg('circle', { cx: x, cy: y, r: key ? 5 : 2, fill: 'var(--s2-cream)', 'data-value': p.value });
      dot.append(svg('title', null, p.label + ' · ' + fixed(p.value, 2) + ' m²/ha'));
      chart.append(dot);
      if (key) chart.append(svg('text', { x, y: y - 11 }, fixed(p.value, 2)), svg('text', { x, y: 105 }, p.label));
    });
    return chart;
  }

  function recoveryCard(area, compact = false) {
    const view = state.view;
    const history = state.standOverview ?? view;
    const trace = recoveryTrace(area, history.events ?? view.events, history.annualHistory ?? view.annualHistory, view.source.ecologicalYear);
    if (compact && !trace) return el('p', { class: 'small-note' }, el('strong', null, rackName(area.areaId)),
      state.historyTruncated ? ' · No thinning cut in this history excerpt.' : ' · No thinning cut recorded yet.');
    const card = el('article', { class: 'rack-block', 'data-recovery': area.areaId },
      el('h3', null, rackName(area.areaId) + (trace ? ' · Last cut in Year ' + trace.year : '')));
    if (!trace) {
      card.append(el('p', null, state.historyTruncated ? 'No thinning cut in this history excerpt.' : 'No thinning cut recorded yet.'));
      return card;
    }
    const gain = (trace.gain > 0 ? '+' : '') + reading(trace.gain, 2, ' cm');
    card.append(el('p', null, 'Recovery line · Basal area (m²/ha)'),
      recoveryLine(trace.points), pairTiles(tile('Mean DBH gain', gain), tile('Stems removed', trace.removed)),
      crownSpace(area));
    return compact ? el('details', null, el('summary', null, rackName(area.areaId) + ' · Recovery since thinning'), card) : card;
  }

  export function renderHistory() {
    hooks.renderSkipSummary();
    const view = state.view;
    const years = view.annualHistory;
    const truncNote = byId('history-truncated-note');
    if (truncNote) {
      truncNote.hidden = !state.historyTruncated && !state.payloadBudgetExceeded;
      const parts = [];
      if (state.historyTruncated) {
        parts.push('Compact view shows the most recent tail only; open History in the header for all ' + state.totalRecordedYears + ' recorded years.');
      }
      if (state.payloadBudgetExceeded) {
        parts.push('Notice: this view payload exceeded the 512 KiB / 150 KiB transport size limit (see server log).');
      }
      truncNote.textContent = parts.join(' ');
    }
    byId('history').replaceChildren(...allAreas().map(area => recoveryCard(area)));
    const last = years[years.length - 1];
    byId('year-latest').textContent = last ? 'Latest year ' + last.yearBefore + ' → ' + last.yearAfter +
      (last.cancelledUnexecutedWork ? ' · Unexecuted work cancelled.' : '') : '';

  }

  export function renderTable() {
    const area = currentArea();
    if (!area) return;
    const query = byId('tree-search').value;
    // Screen polish R3: the filter matches the short label shown on screen ("R3-215", any letter case) or the exact ID.
    const labelQuery = query.trim().toUpperCase();
    const rows = [];
    for (const tree of area.trees) {
      const item = itemOf(area.areaId, tree.treeId);
      if (!item || (query !== '' && !treeLabel(tree.treeId).includes(labelQuery) && !tree.treeId.includes(query))) continue;
      const selected = tree.treeId === selectedId();
      rows.push(el('tr', { class: selected ? 'current' : null, 'aria-current': selected ? 'true' : null },
        el('td', null, el('button', { type: 'button', class: 'small', 'data-select': tree.treeId, 'data-focus-key': 'select:' + tree.treeId,
          'aria-label': (selected ? 'Selected ' : 'Select ') + treeLabel(tree.treeId) }, selected ? 'Selected' : 'Select')),
        el('th', { scope: 'row', class: 'mono' }, treeLabel(tree.treeId)),
        el('td', null, speciesLabel(speciesOf(tree.treeId))),
        el('td', null, statusText(item)),
        el('td', null, fixed(tree.dbhCm, 1)),
        el('td', null, fixed(tree.heightM, 1)),
        el('td', null, fixed(tree.crownRadiusM, 2)),
        el('td', null, fixed(tree.xm, 2)),
        el('td', null, fixed(tree.zm, 2))));
    }
    byId('tree-rows').replaceChildren(...rows);
    byId('tree-caption').textContent = 'Every tree of ' + areaName(area.areaId) + ', with its tree label and species';
    byId('rows-shown').textContent = rows.length + ' rows shown for ' + rackName(area.areaId) + (query !== '' ? ' (filtered)' : '');
    const pjs = plantedIn(area.areaId);
    const pjSec = byId('planted-section');
    pjSec.hidden = pjs.length === 0;
    if (pjs.length > 0) {
      const selPj = currentJuvenile();
      byId('planted-list').replaceChildren(...pjs.map((j) => {
        const sh = shelterForJuvenile(j);
        const active = selPj && selPj.juvenileId === j.juvenileId;
        const shNote = state.scenarioOneWoodland ? 'Browse shelter · ' + shelterStatus(sh)
          : sh && sh.isEffective ? 'active shelter ' + sh.shelterId : sh ? 'expired shelter' : 'unsheltered';
        return el('li', null,
          el('span', { class: 'order-head' }, el('span', { class: 'mono' }, j.juvenileId), ' · ' + speciesLabel(j.speciesId)),
          el('span', { class: 'order-reason' }, (j.isActive ? 'H ' + fixed(j.heightM, 2) + ' m · ' + shNote : j.promotedTreeId ? 'Promoted ' + treeLabel(j.promotedTreeId) : 'Dead')),
          el('button', { type: 'button', class: 'small', 'data-pj-select': j.juvenileId,
            'aria-label': (active ? 'Selected ' : 'Select ') + j.juvenileId }, active ? 'Selected' : 'Select'));
      }));
    }
  }

  export function renderDetails() {
    const view = state.view;
    const e = view.experiment;
    const s = view.source;
    const readout = readoutState();
    const statements = (readout === 'phase2' || readout === 'stage4')
      ? STATEMENTS.map((name) => (name === 'MultiEdgeExcluded' ? 'MultiConnectedWoodland' : name))
      : readout === 'legacy' ? STATEMENTS : STATEMENTS.filter((name) => name !== 'MultiEdgeExcluded');
    byId('statements').replaceChildren(
      el('li', null, hooks.experimentBadgeText()),
      ...(readout === 'unavailable' ? [el('li', null, READINGS_UNAVAILABLE)] : []),
      ...statements.concat(['MultiReviewStatus', 'MultiEmptyAreaRule'])
        .map((name) => name === 'MultiConnectedWoodland'
          ? 'Growth and crowns reflect crowding across the woodland. Work Plans and stand figures are tracked by rack or area.'
          : label(name))
        .filter((text) => text !== '').map((text) => el('li', null, text)));
    byId('stage4-statements').replaceChildren(...(state.stage4 ? [
      el('li', null, SIMULATED_LIGHT_NOTE),
      el('li', null, state.stage4.jayWindstorms?.exposure
        ? 'Windthrown tree symbols follow the storm direction.'
        : 'Fallen log symbols show where trees died. Their direction is illustrative.'),
    ] : []));
    byId('details-note').textContent = readout === 'unavailable' ? READINGS_UNAVAILABLE :
      readout === 'legacy' ? (scopeShowsMoney() ? 'Light, seed, regeneration, site and money are unavailable in this woodland.'
        : 'Light, seed, regeneration and site readings are unavailable in this woodland.') :
        'Saving keeps this woodland in a named slot on this computer.';
    byId('facts').replaceChildren(
      pair('Experiment', e.experimentId), pair('Badge', hooks.experimentBadgeText(), 'wide'),
      pair('Format', e.format + ' v' + e.schemaVersion), pair('Domain', e.domain),
      pair('Source class', e.sourceClass), pair('Manifest content hash', expandable(e.manifestContentHash)),
      pair('Generator', e.generatorId + ' v' + e.generatorVersion + ', seed ' + e.generatorSeed),
      pair('Review status', e.reviewStatus), pair('Woodland boundary', readout === 'stage4' || readout === 'phase2'
        ? 'Trees across rack and area boundaries compete for space. The outside edge borders open ground.'
        : 'Area boundaries limit which neighbours are considered.', 'wide'), pair('Site', e.siteNote, 'wide'),
      ...allAreas().map((area) => {
        const loaded = areaView(area.areaId);
        const seedPart = loaded && loaded.simulationSeed !== undefined ? ' · seed ' + loaded.simulationSeed : '';
        const countPart = loaded && loaded.trees ? loaded.trees.length + ' tree records' : area.stand.livingCount + ' living trees';
        return pair(rackName(area.areaId) + ' (' + area.areaId + ')', area.areaM2Exact + ' m² (' + fixed(area.areaHa, 4) + ' ha)' + seedPart + ' · ' + countPart);
      }),
      pair('Ecological year', s.ecologicalYear), pair('Annual revision', s.annualRevision),
      pair('Work revision', s.workRevision), pair('Plan-state revision', view.planStateRevision),
      pair('Session', expandable(view.sessionId)));
  }

  export function navigatorSnapshot() {
    const view = state.view;
    const areas = allAreas();
    const visibleSet = new Set(visibleLaneIds(areas, state.areaId, state.singleLaneMode, window.innerWidth));
    const pendingP = pendingPrunes();
    const approvedP = approvedPrunes();
    const pendingC = pendingClears();
    const approvedC = approvedClears();
    const pendingPl = pendingPlantings();
    const approvedPl = approvedPlantings();

    const lanes = areas.map((area) => {
      const workCount = (view ? ordersIn(view.pending, area.areaId).length +
        (view.approved ? ordersIn(view.approved.orders, area.areaId).length : 0) : 0) +
        ordersIn(pendingP, area.areaId).length + ordersIn(approvedP, area.areaId).length +
        ordersIn(pendingC, area.areaId).length + ordersIn(approvedC, area.areaId).length +
        ordersIn(pendingPl, area.areaId).length + ordersIn(approvedPl, area.areaId).length;
      return {
        areaId: area.areaId,
        label: rackName(area.areaId),
        livingCount: area.stand ? area.stand.livingCount : 0,
        isActive: area.areaId === state.areaId,
        isVisible: visibleSet.has(area.areaId),
        workCount,
      };
    });

    const loadedAreas = view && Array.isArray(view.areas) ? view.areas : [];
    const crops = [];
    for (const area of loadedAreas) {
      for (const treeId of (area.cropTreeIds || [])) {
        const tree = (area.trees || []).find((t) => t.treeId === treeId);
        crops.push({
          areaId: area.areaId,
          areaLabel: rackName(area.areaId),
          treeId,
          species: speciesLabel(speciesOf(treeId)),
          dbhCm: tree ? tree.dbhCm : null,
        });
      }
    }
    const allLanesLoaded = !isMultiLaneStand() || loadedAreas.length >= areas.length;
    const cropScope = {
      kind: allLanesLoaded ? 'whole' : 'visible',
      label: allLanesLoaded
        ? 'Whole woodland'
        : 'Racks shown (' + loadedAreas.length + ' of ' + areas.length + ')',
    };

    const work = [];
    const pushWork = (list, kind, approved, getTarget, getTreeId) => {
      for (const item of list) {
        work.push({
          kind,
          approved,
          areaId: item.areaId,
          areaLabel: areaShort(item.areaId),
          target: getTarget(item),
          treeId: getTreeId ? getTreeId(item) : null,
        });
      }
    };
    if (view) {
      pushWork(view.pending, 'Fell', false, (o) => o.treeId, (o) => o.treeId);
      if (view.approved) pushWork(view.approved.orders, 'Fell', true, (o) => o.treeId, (o) => o.treeId);
    }
    pushWork(pendingP, 'Prune', false, (o) => o.treeId, (o) => o.treeId);
    pushWork(approvedP, 'Prune', true, (o) => o.treeId, (o) => o.treeId);
    pushWork(pendingC, 'Clear', false, (c) => 'Cell (' + c.column + ',' + c.row + ')', null);
    pushWork(approvedC, 'Clear', true, (c) => 'Cell (' + c.column + ',' + c.row + ')', null);
    pushWork(pendingPl, 'Planting', false, (p) => p.kind + ' ' + p.orderId, null);
    pushWork(approvedPl, 'Planting', true, (p) => p.kind + ' ' + p.orderId, null);

    return { lanes, crops, cropScope, work, visibleCount: visibleSet.size, totalLanes: areas.length };
  }

  export function renderNavigator() {
    if (!state.view || !byId('pane-navigator')) return;
    const snap = navigatorSnapshot();
    const scopeEl = byId('nav-scope-summary');
    if (scopeEl) {
      scopeEl.textContent = isMultiLaneStand()
        ? 'Showing ' + snap.visibleCount + ' of ' + snap.totalLanes + ' racks on the map · Racks & Work Plan are whole-woodland; Marked Crops reflect the racks shown.'
        : 'Whole woodland (' + snap.totalLanes + (snap.totalLanes === 1 ? ' rack' : ' racks') + ') loaded in view.';
    }

    const lanesCount = byId('nav-lanes-count');
    if (lanesCount) lanesCount.textContent = String(snap.lanes.length);
    const lanesBody = byId('nav-lanes-body');
    if (lanesBody) {
      lanesBody.replaceChildren(el('ul', { class: 'list nav-list' }, ...snap.lanes.map((ln) => {
        const badgeText = ln.isActive ? '● Active' : ln.isVisible ? '◐ Visible' : '○ Off-screen';
        const badgeCls = ln.isActive ? 'nav-state active' : ln.isVisible ? 'nav-state visible' : 'nav-state';
        return el('li', null, el('button', {
          type: 'button',
          class: 'nav-item-btn' + (ln.isActive ? ' current' : ''),
          'data-nav-area': ln.areaId,
          'aria-pressed': String(ln.isActive),
        },
        el('span', { class: 'nav-item-main' },
          el('strong', null, ln.label),
          el('span', { class: badgeCls }, badgeText)),
        el('span', { class: 'nav-item-sub' },
          ln.livingCount + ' living' + (ln.workCount > 0 ? ' · ' + ln.workCount + ' in plan' : ''))));
      })));
    }

    const cropsCount = byId('nav-crops-count');
    if (cropsCount) cropsCount.textContent = String(snap.crops.length);
    const cropsScope = byId('nav-crops-scope');
    if (cropsScope) {
      cropsScope.textContent = snap.cropScope.label;
      cropsScope.setAttribute('data-scope-kind', snap.cropScope.kind);
    }
    const cropsBody = byId('nav-crops-body');
    if (cropsBody) {
      if (snap.crops.length === 0) {
        cropsBody.replaceChildren(el('p', { class: 'small-note' },
          snap.cropScope.kind === 'visible'
            ? 'No marked Crop Trees in the racks shown. Check another rack. To mark a tree, turn off any active tool, click a living tree and press C.'
            : 'No marked Crop Trees yet. Select any living tree to designate a retained Crop Tree (C).'));
      } else {
        cropsBody.replaceChildren(el('ul', { class: 'list nav-list' }, ...snap.crops.map((c) => {
          const isSel = c.areaId === state.areaId && c.treeId === selectedId();
          return el('li', null, el('button', {
            type: 'button',
            class: 'nav-item-btn' + (isSel ? ' current' : ''),
            'data-nav-area': c.areaId,
            'data-nav-tree': c.treeId,
            'aria-pressed': String(isSel),
          },
          el('span', { class: 'nav-item-main' },
            el('span', { class: 'mono' }, treeLabel(c.treeId)),
            el('span', { class: 'chip crop' }, 'C · ' + c.areaLabel)),
          el('span', { class: 'nav-item-sub' },
            c.species + (c.dbhCm !== null ? ' · DBH ' + fixed(c.dbhCm, 1) + ' cm' : ''))));
        })));
      }
    }
    for (const btn of document.querySelectorAll('[data-nav-cycle="crops"]')) {
      btn.disabled = snap.crops.length === 0;
    }

    const workCount = byId('nav-work-count');
    if (workCount) workCount.textContent = String(snap.work.length);
    const workBody = byId('nav-work-body');
    if (workBody) {
      if (snap.work.length === 0) {
        workBody.replaceChildren(el('p', { class: 'small-note' }, 'No unfinished Pending or Approved orders across the woodland.'));
      } else {
        workBody.replaceChildren(el('ul', { class: 'list nav-list' }, ...snap.work.map((w, idx) => el('li', null,
          el('button', {
            type: 'button',
            class: 'nav-item-btn',
            'data-nav-work-index': String(idx),
            'data-nav-work-area': w.areaId,
            'data-nav-work-tree': w.treeId || null,
          },
          el('span', { class: 'nav-item-main' },
            el('span', { class: 'wp-pill ' + (w.approved ? 'wp-approved' : 'wp-pending') },
              (w.approved ? 'APPROVED ' : 'PENDING ') + w.kind),
            el('span', { class: 'mono' }, w.treeId ? treeLabel(w.treeId) : w.target)),
          el('span', { class: 'nav-item-sub' }, w.areaLabel))))));
      }
    }
    for (const btn of document.querySelectorAll('[data-nav-cycle="work"]')) {
      btn.disabled = snap.work.length === 0;
    }
  }

  export function renderPaneButtons() {
    const view = state.view;
    const counts = {
      plan: planWorkCount(),
      history: view.annualHistory.length,
    };
    // Slice 2: the top bar's Work Plan button carries the same live count as a badge (hidden at zero).
    const badge = byId('workplan-badge');
    if (badge) {
      badge.hidden = counts.plan === 0;
      if (badge.textContent !== String(counts.plan)) badge.textContent = String(counts.plan);
      byId('workplan-open').setAttribute('aria-label', 'Work Plan' + (counts.plan > 0 ? ', ' + plural(counts.plan, 'order', 'orders') : ''));
    }
    for (const button of document.querySelectorAll('[data-pane-button]')) {
      const name = button.getAttribute('data-pane-button');
      const wanted = PANE_NAMES[name] + (name in counts ? '|' + counts[name] : '');
      if (button.getAttribute('data-text') === wanted) continue;
      button.setAttribute('data-text', wanted);
      button.replaceChildren(PANE_NAMES[name], ...(name in counts ? [' ', el('span', { class: 'count' }, String(counts[name]))] : []));
    }
  }

  // Floating tutorial: main.js registers one listener so the next-action highlight follows a pane switch (a pane switch
  // does not always re-render). Presentation only.
  let paneChangeListener = null;
  export function onPaneChange(listener) { paneChangeListener = typeof listener === 'function' ? listener : null; }

  // ---- UI Redesign Slice 2: the Work Plan is a tab of the floating right-hand panel -----------------------------------------
  // (CCF-2D-UI-REDESIGN R1/R6 showed it as a modal sheet over the dimmed map; that sheet, its backdrop, Close button and focus
  // trap are gone.) body[data-plan-overlay="open"] still marks that the Work Plan tab is on screen, because the quote projection
  // and the batch-prune quote are only requested then. Showing or hiding the tab changes presentation only.
  export function isPlanOverlayOpen() { return document.body.getAttribute('data-plan-overlay') === 'open'; }
  export function syncPlanOverlay() {
    const side = byId('side');
    const open = Boolean(side && side.getAttribute('data-pane') === 'plan' && !state.inspectorCollapsed && state.woodlandChosen);
    const wanted = open ? 'open' : 'closed';
    if (document.body.getAttribute('data-plan-overlay') !== wanted) document.body.setAttribute('data-plan-overlay', wanted);
  }

  // Every order in the Work Plan, pending or approved (the count shown on the Work Plan tab and the top-bar badge).
  export function planWorkCount() {
    const view = state.view;
    if (!view) return 0;
    return view.pending.length + (view.approved ? view.approved.orders.length : 0) + pendingPrunes().length +
      approvedPrunes().length + pendingClears().length + approvedClears().length +
      pendingPlantings().length + approvedPlantings().length + pendingSalvage().length + approvedSalvage().length;
  }

  // options.callerDraws: the caller runs renderAll straight afterwards, so leaving Extend or a comparison needs no draw of its own.
  export function showPane(name, options) {
    if (!PANES.includes(name)) return;
    // CCF-2D-FULLSCREEN R5: opening any inspector view (tree, Work Plan, Learn, …) expands a collapsed inspector.
    if (typeof hooks.expandInspector === 'function') hooks.expandInspector();
    const previous = byId('side').getAttribute('data-pane');
    if (name === 'extend' && !extendTreatmentAvailable()) return;
    if (name !== previous && name === 'extend') openExtendPane();
    if (name !== previous && previous === 'extend') {
      keepExtendChoices();
      state.extendTreatmentRequest++;
      state.extendTreatment = null;
    }
    const hidesCompare = name !== 'plan' && state.planCompare;
    if (hidesCompare) state.planCompare = null;
    if (name === 'plan' && previous !== 'plan') state.planProjectionFailedKey = null;
    if (name === 'rack' && previous !== 'rack') {
      state.scenarioTwoFailedKey = null;
      state.scenarioTwoError = null;
    }
    byId('side').setAttribute('data-pane', name);
    syncPlanOverlay();
    if (typeof hooks.flushDirtyPane === 'function') hooks.flushDirtyPane(name);
    if (name === 'rack' && previous !== 'rack' && isScenarioTwoWoodland() && !state.inspection && !currentScenarioTwo()) {
      ensureScenarioTwo();
    }
    if (name === 'plan' && isPlanOverlayOpen()) refreshPlanProjection();
    // Opening the Work Plan does not re-render the page, so the batch-prune quote is requested here too.
    if (name === 'plan' && isPlanOverlayOpen() && state.view) renderBatchPrune();
    for (const button of document.querySelectorAll('[data-pane-button]')) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-pane-button') === name));
    }
    if (name === 'details' && state.view && !state.structure && !state.structureLoading && !state.lock) {
      hooks.refreshStructure();
    }
    if (!options?.callerDraws && (hidesCompare || name !== previous && (name === 'extend' || previous === 'extend'))) hooks.renderAll();
    if (paneChangeListener) paneChangeListener(name);
  }

  export function renderMapControls(cameraState) {
    if (!cameraState) return;
    byId('zoom-in').disabled = !cameraState.canZoomIn;
    byId('zoom-out').disabled = !cameraState.canZoomOut;
    byId('pan-north').disabled = !cameraState.canPanNorth;
    byId('pan-south').disabled = !cameraState.canPanSouth;
    byId('pan-west').disabled = !cameraState.canPanWest;
    byId('pan-east').disabled = !cameraState.canPanEast;
  }

