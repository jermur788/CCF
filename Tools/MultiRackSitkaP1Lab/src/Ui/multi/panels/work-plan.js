// S0c provenance: panels/work-plan.js [L4] — section(s) 14 from multi.js
import { currentFence, readOnlyPost, run } from '../api.js';
import { load as loadTutorialProgress } from '../tutorial/persistence.js';
import { actionIcon, el, expandable, fixed, label, pair, plural, table, technicalPlan, useIcon } from '../dom.js';
import { rootKey, isScenarioOneReplica, scopeShowsMoney, workPlanCopy, treeIn, treeLabel, rackIndex, rackName, rackText, READINGS_UNAVAILABLE, SIMULATED_LIGHT_NOTE, approvedSalvage, pendingSalvage, salvageLabel, PANES, PANE_NAMES, STATEMENTS, allAreas, approvedClears, approvedPlantings, approvedPrunes, areaName, areaShort, areaView, basalAreaReduction, byId, currentArea, currentJuvenile, hooks, isEconomyEnabled, isMultiLaneStand, itemOf, ordersIn, pendingClears, pendingPlantings, pendingPrunes, plantedIn, pruneStatusOf, readoutState, selectedId, shelterForJuvenile, speciesLabel, speciesOf, state, statusText, visibleLaneIds } from '../store.js';
  // ---- Work Plan, Receipt, Results, Trees, Details --------------------------------------------------------------------

  // Sheet v2 status pills: Pending = dashed amber + clock + "PENDING"; Approved = solid pale blue + check + "APPROVED";
  // Completed = dark slate + clipboard + "COMPLETED · HISTORY LOG". The action icon is the same symbol the map and legend use.
  export function statusChip(kind) {
    const word = kind === 'approved' ? 'APPROVED' : kind === 'completed' ? 'COMPLETED · HISTORY LOG' : 'PENDING';
    return el('span', { class: 'wp-status wp-status-' + kind, 'data-status-chip': kind }, useIcon('ccf-status-' + kind, 14), word);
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
        ...DISPOSITION_OPTIONS.map(([val, text]) => el('button', {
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
    ...DISPOSITION_OPTIONS.map(([val, text]) => el('button', {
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
    return el('table', { class: 'plan-table', 'data-plan-table': approved ? 'approved' : 'pending', 'data-area': areaId },
      el('caption', { class: 'sr-only' }, (approved ? 'Approved' : 'Pending') + ' Fell orders in ' + areaName(areaId)),
      el('thead', null, el('tr', null, ...head.map((name) => el('th', { scope: 'col' }, name)))),
      el('tbody', null, ...orders.map((order) => {
        const tree = treeIn(order.areaId, order.treeId);
        return el('tr', { 'data-plan-row': order.treeId, 'data-area': order.areaId },
          el('th', { scope: 'row', class: 'mono plan-tree', title: order.reason },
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
      })));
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
    if (hooks.renderAll) hooks.renderAll();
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
    if (hooks.renderAll) hooks.renderAll();
  }

  function renderBatchPrune() {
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
    why.textContent = q.blockedCode === 'WorkPlanAlreadyApproved' ? 'The plan is approved, so editing is locked. Cancel the approved plan to change it.'
      : q.blockedCode === 'BatchPruneNothingEligible' ? 'No retained Crop Tree is eligible for a pruning lift now.'
        : 'One click adds every eligible tree as a pending Prune order. Nothing is cut until you approve and execute.';
    button.disabled = busy || q.blockedCode !== null && q.blockedCode !== undefined;
  }

  // Quick-Mark keeps the exact request with its preview. A newer request, closing the panel or switching
  // woodlands replaces this object, so a late reply can never enable staging for a different scope.
  function quickMarkAvailable() {
    return Boolean(state.woodlandChosen && currentPlanSession() && (state.recipe?.demo1Rectangular || isScenarioOneReplica()) &&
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

  // ---- Extend Treatment (extrapolation Part 2): optional, in the Work Plan tab ---------------------------------------------
  // The player treats one rack by hand, then asks for the same pattern on the other racks. Every decision (which racks are
  // comparable, which trees to mark or fell, the 40% basal-area safeguard) and every figure is the engine's, from POST
  // api/multi/extend-treatment/preview; this panel only shows it, highlights it on the 2.5D map (main.js buildMapFrame) and
  // sends Accept (commands.js onExtendAccept). A preview belongs to the root it was read from (rootKey); any change to the
  // woodland makes it stale, so its highlights and Accept disappear until the player previews again.

  // True while the guided tutorial runs: its step card is on screen, or a lesson is in progress on its own starter woodland.
  // The Woodland Builder's Scenario 1 Replica is free play, so a stored lesson alone does not hide the panel there.
  export function guidedTutorialActive() {
    const dock = byId('tutorial-dock');
    if (dock && dock.getAttribute('data-tutorial-active') === 'true') return true;
    let lesson = null;
    try { lesson = loadTutorialProgress().activeLessonId || null; } catch { lesson = null; }
    return Boolean(lesson) && Boolean(state.scenarioOneWoodland) && !isScenarioOneReplica();
  }

  // Shown on every free-play stand with two or more racks (Woodland Builder stands, the replica, presets); never during the
  // guided tutorial or a read-only survey inspection.
  export function extendTreatmentAvailable() {
    return Boolean(state.view && state.woodlandChosen && !state.inspection && allAreas().length >= 2 && !guidedTutorialActive());
  }

  // The current preview (null when none, stale or hidden).
  function currentExtendPreview() {
    const et = state.extendTreatment;
    return et && et.open && et.preview && et.key === rootKey() && extendTreatmentAvailable() ? et.preview : null;
  }

  // The 2.5D highlight lists for main.js buildMapFrame: { crop, habitat, removal } of { areaId, treeId }, or null.
  export function extendTreatmentHighlights() {
    const p = currentExtendPreview();
    if (!p) return null;
    const of = (pick) => Object.freeze(p.targets.flatMap((t) => pick(t).map((treeId) => Object.freeze({ areaId: t.rackId, treeId }))));
    return Object.freeze({
      crop: of((t) => t.cropTreeIds),
      habitat: of((t) => t.habitatTreeIds),
      removal: of((t) => t.removals.map((r) => r.treeId)),
    });
  }

  export function openExtendTreatment() {
    if (!extendTreatmentAvailable()) return;
    const areas = allAreas();
    const prior = state.extendTreatment;
    const source = prior && areas.some((a) => a.areaId === prior.sourceRackId) ? prior.sourceRackId
      : (areas.find((a) => a.areaId === state.areaId) || areas[0]).areaId;
    state.extendTreatment = { open: true, sourceRackId: source, pending: null, key: null, preview: null, refusal: null, done: null };
    if (hooks.renderAll) hooks.renderAll();
    const select = byId('extend-source');
    if (select) select.focus();
  }

  // Dismiss: forget the preview (its highlights go with it) and fold the panel. Nothing was ever sent to change the woodland.
  export function dismissExtendTreatment() {
    state.extendTreatmentRequest += 1;
    const prior = state.extendTreatment;
    state.extendTreatment = { open: false, sourceRackId: prior ? prior.sourceRackId : null, pending: null, key: null, preview: null, refusal: null, done: null };
    if (hooks.renderAll) hooks.renderAll();
    const open = byId('extend-open');
    if (open && !open.hidden) open.focus();
  }

  export function onExtendSourceChange(event) {
    const et = state.extendTreatment;
    if (!et || !event || !event.target) return;
    state.extendTreatmentRequest += 1;
    state.extendTreatment = { ...et, sourceRackId: event.target.value, pending: null, key: null, preview: null, refusal: null, done: null };
    if (hooks.renderAll) hooks.renderAll();
  }

  export async function requestExtendPreview() {
    const et = state.extendTreatment;
    if (!et || !et.open || !state.view || !extendTreatmentAvailable() || state.busy) return;
    const key = rootKey();
    const req = ++state.extendTreatmentRequest;
    state.extendTreatment = { ...et, pending: key, key: null, preview: null, refusal: null, done: null };
    renderExtendTreatment();
    const outcome = await readOnlyPost('api/multi/extend-treatment/preview', { fence: currentFence(), sourceRackId: et.sourceRackId });
    if (req !== state.extendTreatmentRequest || !state.extendTreatment) return;
    let refusal = null;
    let preview = null;
    if (outcome.kind === 'ok' && outcome.payload && Array.isArray(outcome.payload.targets)) preview = outcome.payload;
    else if (outcome.kind === 'refused' && outcome.refusal) {
      // A stale fence reads as an ordinary "the woodland changed" line; every Extend Treatment refusal is already plain English.
      refusal = /^Player/.test(outcome.refusal.code || '') ? 'The woodland changed while it was being read. Choose Preview again.'
        : outcome.refusal.message;
    } else refusal = 'The preview could not be read right now. Check that the page server is running, then try again.';
    // A reply for an older woodland state is never shown as current.
    if (preview && rootKey() !== key) { preview = null; refusal = 'The woodland changed while it was being read. Choose Preview again.'; }
    state.extendTreatment = { ...state.extendTreatment, pending: null, key: preview ? key : null, preview, refusal };
    if (hooks.renderAll) hooks.renderAll();
  }

  function extendTargetNode(t) {
    const kept = [];
    if (t.manualCropMarksKept > 0) kept.push(plural(t.manualCropMarksKept, 'Crop Tree mark', 'Crop Tree marks'));
    if (t.manualHabitatMarksKept > 0) kept.push(plural(t.manualHabitatMarksKept, 'Habitat Tree mark', 'Habitat Tree marks'));
    if (t.existingOrdersKept > 0) kept.push(plural(t.existingOrdersKept, 'existing order', 'existing orders'));
    if (t.extractionRackTreesKept > 0) kept.push(plural(t.extractionRackTreesKept, 'tree in the extraction rack', 'trees in the extraction racks'));
    const notes = [...t.reasons, ...t.warnings];
    return el('li', { class: 'extend-target', 'data-extend-rack': t.rackId, 'data-extend-class': t.classification,
      'data-extend-crop': String(t.cropTreeIds.length), 'data-extend-habitat': String(t.habitatTreeIds.length),
      'data-extend-removal': String(t.removals.length) },
    el('p', { class: 'extend-target-head' }, el('strong', null, t.rackLabel), ' ',
      el('span', { class: 'extend-class', 'data-extend-class': t.classification }, t.classificationLabel)),
    el('p', { class: 'extend-target-summary' }, t.summary),
    notes.length === 0 ? null : el('ul', { class: 'extend-notes' }, ...notes.map((n) => el('li', null, n))),
    t.safeguardTrimmed ? el('p', { class: 'small-note' }, plural(t.trimmedRemovalCount, 'felling was', 'fellings were') + ' left out to stay within the 40% basal-area safeguard.') : null,
    kept.length === 0 ? null : el('p', { class: 'small-note' }, 'Kept as they are: ' + kept.join(', ') + '.'));
  }

  export function renderExtendTreatment() {
    const box = byId('extend-treatment');
    if (!box) return;
    const available = extendTreatmentAvailable();
    box.hidden = !available;
    if (!available) return;
    const et = state.extendTreatment || { open: false };
    const open = Boolean(et.open);
    const openBtn = byId('extend-open');
    openBtn.hidden = open;
    openBtn.setAttribute('aria-expanded', String(open));
    const done = byId('extend-done');
    done.hidden = open || !et.done;
    done.textContent = !open && et.done ? et.done : '';
    byId('extend-body').hidden = !open;
    if (!open) return;
    const areas = allAreas();
    const select = byId('extend-source');
    const wanted = areas.map((a) => a.areaId).join(',');
    if (select.getAttribute('data-racks') !== wanted) {
      select.replaceChildren(...areas.map((a) => el('option', { value: a.areaId }, rackName(a.areaId))));
      select.setAttribute('data-racks', wanted);
    }
    if (select.value !== et.sourceRackId) select.value = et.sourceRackId;
    const busy = state.busy || state.lock !== null || state.batch !== null || state.queueRunning;
    const key = rootKey();
    const preview = currentExtendPreview();
    const stale = Boolean(et.preview) && et.key !== key;
    const reading = et.pending === key;
    byId('extend-preview').disabled = busy || reading;
    byId('extend-preview').textContent = preview || stale ? 'Preview again' : 'Preview';
    const accept = byId('extend-accept');
    const total = preview ? preview.proposedCropTreeCount + preview.proposedHabitatTreeCount + preview.proposedRemovalCount : 0;
    accept.hidden = !preview || total === 0;
    const approvedBlocks = Boolean(preview && preview.proposedRemovalCount > 0 && state.view.approved);
    accept.disabled = busy || approvedBlocks;
    const result = byId('extend-result');
    box.setAttribute('data-extend-state', reading ? 'reading' : preview ? 'ready' : et.refusal ? 'refused' : stale ? 'stale' : 'idle');
    if (reading) { result.replaceChildren(el('p', { class: 'small-note' }, 'Reading ' + rackName(et.sourceRackId) + ' and the other racks…')); return; }
    if (et.refusal) { result.replaceChildren(el('p', { class: 'extend-refusal' }, et.refusal)); return; }
    if (stale) { result.replaceChildren(el('p', { class: 'small-note' }, 'The woodland changed since this preview. Choose Preview again.')); return; }
    if (!preview) {
      result.replaceChildren(el('p', { class: 'small-note' }, 'Choose the rack you treated this year, then Preview. Nothing changes until you accept.'));
      return;
    }
    const s = preview.source;
    const sampleLine = el('p', { class: 'extend-source-summary' }, el('strong', null, s.rackLabel + ' sample: '),
      plural(s.cropTreeCount, 'Crop Tree', 'Crop Trees') + ' · ' + plural(s.habitatTreeCount, 'Habitat Tree', 'Habitat Trees') + ' · ' +
      plural(s.removedTreeCount, 'tree', 'trees') + ' felled (' + s.removedBasalAreaPercent + ' of basal area), ' + s.windowText +
      '; ' + s.tendencyText + '.');
    // Each swatch stays on the same line as its words when the key wraps.
    const keyItem = (kind, words) => el('span', { class: 'extend-key-item' }, el('span', { class: 'extend-swatch is-' + kind, 'aria-hidden': 'true' }), words);
    const key2 = el('p', { class: 'extend-key', 'aria-label': 'Map key for the preview' },
      keyItem('crop', 'Proposed Crop Tree'), keyItem('habitat', 'Proposed Habitat Tree'), keyItem('removal', 'Proposed felling'));
    // replaceChildren would write a null child as the text "null", so the optional lines are filtered out first.
    result.replaceChildren(...[
      sampleLine,
      s.sampleAboveSafeguard ? el('p', { class: 'small-note' }, 'The sample removed more than 40% of its basal area; every proposal stays within the 40% safeguard.') : null,
      el('ul', { class: 'extend-targets' }, ...preview.targets.map(extendTargetNode)),
      el('p', { class: 'extend-totals', 'data-extend-total': String(total) }, el('strong', null, 'Proposed: '),
        plural(preview.proposedCropTreeCount, 'Crop Tree', 'Crop Trees') + ' · ' + plural(preview.proposedHabitatTreeCount, 'Habitat Tree', 'Habitat Trees') +
        ' · ' + plural(preview.proposedRemovalCount, 'tree', 'trees') + ' to fell'),
      total > 0 ? key2 : null,
      approvedBlocks ? el('p', { class: 'small-note' }, 'The Work Plan is approved, so new fellings cannot be added. Cancel the approved plan first.') : null,
      el('p', { class: 'small-note' }, preview.note),
    ].filter(Boolean));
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
    const baValue = p ? basalAreaChange(p.before.basalAreaM2PerHa, p.after.basalAreaM2PerHa, 1) : 'Projection unavailable';
    const baNote = p ? 'm²/ha · whole woodland · ' + (p.fellSet === 'None' ? 'no Fell planned' : p.fellSet.toLowerCase() + ' Fell set')
      : state.planProjectionError ? 'Not current: the projection could not be read' : 'Reading the server projection…';
    const floorNote = h ? (h.minimumJobFloorApplied ? 'Minimum fee applied (' + econ.minimumHarvestFloorDisplay + ')' : 'Minimum fee not applied') : offNote;
    if (!scopeShowsMoney()) {
      // Demo 1 (pure forestry): the trees and their effect on the stand only; no money rows, not even "Not quoted".
      box.replaceChildren(
        metric('Trees marked for Fell', String(fells), plan ? 'approved plan' : 'pending', { 'data-metric': 'fells' }),
        metric('Basal area before → after', baValue, baNote, { 'data-metric': 'basal', 'data-projection': p ? 'current' : 'unavailable' }));
      return;
    }
    box.replaceChildren(
      metric('Trees marked for Fell', String(fells), plan ? 'approved plan' : 'pending', { 'data-metric': 'fells' }),
      metric('Estimated timber volume', h ? h.totalStemVolumeDisplay : q ? 'No Fell quoted' : notQuoted, h ? 'engine-graded stem volume' : offNote, { 'data-metric': 'volume' }),
      metric('Contractor cost', q ? q.contractorHarvestCostDisplay : notQuoted, floorNote,
        { 'data-metric': 'contractor', title: h ? h.minimumJobFloorHighlight : null, 'data-floor-applied': h ? String(Boolean(h.minimumJobFloorApplied)) : null }),
      metric('Expected timber income', q ? q.timberSaleRevenueDisplay : notQuoted, offNote, { 'data-metric': 'income' }),
      metric('Net cash impact', q ? q.netCashDeltaDisplay : notQuoted, offNote,
        { 'data-metric': 'net', class: 'plan-metric' + (q ? (q.netCashIsLoss ? ' econ-loss' : ' econ-gain') : '') }),
      metric('Basal area before → after', baValue, baNote, { 'data-metric': 'basal', 'data-projection': p ? 'current' : 'unavailable' }));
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
      el('span', { class: 'order-reason' }, order.reason),
      fellExecutorRow(),
      fellDispositionRow(order, approved),
      removable ? el('button', { type: 'button', class: 'small', 'data-remove': order.treeId, 'data-area': order.areaId,
        'data-focus-key': 'remove:' + order.treeId, 'aria-label': label('MultiRemoveFromPlan') + ': ' + treeLabel(order.treeId) },
      actionIcon('ccf-action-fell'), label('MultiRemoveFromPlan')) : null)));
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
          'X ' + fixed(p.xm, 2) + ', Z ' + fixed(p.zm, 2) + (approved ? ' · commits on Execute' : ' · pending')),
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

  // Slice 2: the Work Plan always names the same four stages, Mark → Quote → Approve → Execute. Done stages are ticked and the
  // next one is highlighted. "Mark" and "Quote" are done once orders are pending (the quote is the server's live quote);
  // "Approve" once the plan is approved; "Execute" once the latest work revision is an executed plan and nothing new is marked.
  // The heading states the plan in plain words. Counts come from the server's orders; nothing is calculated here.
  function renderPlanStages(plan, pendingCount, nonFellPending) {
    const view = state.view;
    const justExecuted = !plan && pendingCount === 0 && view.events.length > 0 &&
      view.events[view.events.length - 1].workRevision === view.source.workRevision;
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
    byId('plan-heading').textContent = plan ? 'Plan approved · ' + plural(approvedCount, 'order', 'orders')
      : pendingCount > 0 ? (nonFellPending === 0 ? plural(view.pending.length, 'tree marked to fell', 'trees marked to fell') : plural(pendingCount, 'order in the plan', 'orders in the plan'))
        : justExecuted ? 'Work carried out · recorded in History' : 'Nothing marked yet';
  }

  function approvedOrders(kind, orders, contents) {
    return el('details', { class: 'work-plan-orders-collapse' },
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
    const salvageHost = byId('salvage-work-orders');
    const salvageSection = byId(plan ? 'approved-box' : 'pending-box');
    if (salvageHost.parentElement !== salvageSection) salvageSection.append(salvageHost);
    salvageHost.hidden = pendingS.length + approvedS.length === 0;
    salvageHost.replaceChildren(...[...pendingS, ...approvedS].map((order) => el('p', { class: 'small-note' },
      order.deadwoodId + ' · ' + salvageLabel(order.choice) + (approvedS.length ? ' · approved' : ' · pending'),
      approvedS.length ? null : el('button', { type: 'button', class: 'secondary small', 'data-salvage-remove': order.deadwoodId }, 'Remove'))));
    renderPlanStages(plan, pendingCount, pendingP.length + pendingC.length + pendingPl.length + pendingS.length);
    byId('plan-scope').textContent = label('MultiOnePlan') + '. ' + label('MultiLastLivingRefused') + '.';
    byId('readout-unavailable').hidden = readoutState() !== 'unavailable';
    renderEconomyQuote();
    byId('pending-total').textContent = pendingCount === 0 ? 'No pending orders' : pendingS.length > 0 ?
      plural(pendingCount, 'pending order', 'pending orders') :
      pendingP.length === 0 && pendingC.length === 0 && pendingPl.length === 0
        ? view.pending.length + ' pending Fell · not felled (' + perAreaCounts(view.pending) + ')'
        : workTotals(view.pending.length, pendingP.length, pendingC.length, pendingPl) + ' pending · nothing executed yet';
    // R4: racks with work get a compact section; racks without work are listed on one line instead of one block each.
    const pendingEmpty = [];
    const pendingSections = [];
    for (const area of allAreas()) {
      const orders = ordersIn(view.pending, area.areaId);
      const prunes = ordersIn(pendingP, area.areaId);
      const clears = ordersIn(pendingC, area.areaId);
      const plants = ordersIn(pendingPl, area.areaId);
      const n = orders.length + prunes.length + clears.length + plants.length;
      if (n === 0) { pendingEmpty.push(areaName(area.areaId)); continue; }
      pendingSections.push(el('section', { class: 'plan-area', 'aria-label': 'Pending in ' + areaName(area.areaId) },
        el('h4', null, areaName(area.areaId) + ' · ' + plural(n, 'pending order', 'pending orders')),
        orders.length === 0 ? null : fellTable(area.areaId, orders, false, true),
        prunes.length === 0 ? null : pruneList(prunes, false, true),
        ecoOrderList(clears, plants, false, true)));
    }
    if (pendingEmpty.length > 0 && pendingCount > 0) {
      pendingSections.push(el('p', { class: 'small-note plan-empty-racks' }, 'No pending orders in ' + pendingEmpty.join(', ') + '.'));
    }
    byId('pending-areas').replaceChildren(...pendingSections);
    const approve = byId('approve');
    approve.textContent = label('MultiApprove') + ' · ' + plural(pendingCount, 'order', 'orders');
    approve.hidden = pendingCount === 0 || plan !== null;
    byId('approved-empty').hidden = plan !== null || pendingCount > 0;
    if (plan && byId('approved-box').hidden) byId('plan-sheet-body').scrollTop = 0;
    byId('approved-box').hidden = plan === null;
    byId('pending-orders-summary').parentElement.hidden = Boolean(plan);
    byId('execute').hidden = plan === null;
    byId('cancel-approved').hidden = plan === null;
    byId('edit-approved').hidden = plan === null;
    renderPlanMetrics();
    syncPlanOverlay();
    if (isPlanOverlayOpen()) refreshPlanProjection();
    renderBatchPrune();
    renderExtendTreatment();
    renderQuickMark();
    const statusBox = byId('plan-commit-status');
    const q = isEconomyEnabled() && state.economy ? state.economy.activeQuote : null;
    const verdict = q && !q.isEligible && q.upfrontCashVerdict ? ' · ' + q.upfrontCashVerdict : '';
    if (plan === null) {
      statusBox.textContent = (pendingCount === 0
        ? 'No pending orders · mark trees on the map to propose work'
        : 'Draft · ' + plural(pendingCount, 'pending order', 'pending orders') + ' · editing open · Approve locks editing; Execute comes after approval') + verdict;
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
    const approvedSections = [];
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
    byId('execute').textContent = readoutState() === 'unavailable' ? label('MultiExecute') + ' · re-read needed' :
      label('MultiExecute') + ' · ' + plural(approvedCount, 'order', 'orders');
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
        event.areas.reduce((sum, change) => sum + change.fells.length, 0) + ' trees felled'));
      parts.push(table('Receipt per rack (actual before → actual after)', ['Rack', 'Living trees', 'Basal area (m²/ha)', 'Felled (recorded reason)'],
        event.areas.map((change) => [areaShort(change.areaId), change.before.livingCount + ' → ' + change.after.livingCount,
          basalAreaChange(change.before.basalAreaM2PerHa, change.after.basalAreaM2PerHa, 2),
          change.fells.length === 0 ? 'none' : change.fells.map((fell) => treeLabel(fell.treeId) + ' (' + fell.cause + '; ' + fell.reason + ')').join('; ')])));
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
          ecoRows.push([p.kind, areaShort(p.areaId), p.orderId, (p.speciesId ? speciesLabel(p.speciesId) + ' · ' : '') + 'X ' + fixed(p.xm, 2) + ', Z ' + fixed(p.zm, 2)]);
        }
        parts.push(table('Clearing and planting committed in this Execute', ['Action', 'Rack', 'Order / Cell', 'Detail'], ecoRows));
      }
      if (state.ecology && ((state.ecology.planted && state.ecology.planted.length > 0) ||
          (state.ecology.shelters && state.ecology.shelters.length > 0) ||
          (state.ecology.patches && state.ecology.patches.length > 0))) {
        const activePj = state.ecology.planted.filter((j) => j.isActive).length;
        const activeSh = state.ecology.shelters.filter((s) => s.isEffective).length;
        parts.push(el('p', { class: 'small-note' }, 'Committed Phase 2 objects: ' +
          plural(activePj, 'active PJ sapling', 'active PJ saplings') + ' · ' +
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

  function naturalDeathsText(year) {
    if (year.noLivingStems) return label('MultiAreaNoLivingStems');
    const deaths = year.naturalDeaths;
    if (!deaths.length) return label('MultiNoNaturalDeaths');
    const windthrown = deaths.filter(death => death.cause === 'windthrow').length;
    const other = deaths.filter(death => death.cause !== 'windthrow')
      .map(death => treeLabel(death.treeId) + ' (' + speciesLabel(speciesOf(death.treeId)) + ', ' + death.mechanism + ')');
    if (windthrown) other.unshift(plural(windthrown, 'windthrown stem', 'windthrown stems'));
    return other.join('; ');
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
    const latest = byId('year-latest');
    if (years.length === 0) {
      const hasAdvancedYear = Boolean(view.source && view.source.ecologicalYear > 0);
      if (state.historyTruncated && hasAdvancedYear) {
        const count = state.totalRecordedYears > 0 ? state.totalRecordedYears : (view.source.ecologicalYear + 1);
        latest.replaceChildren(el('p', { class: 'small-note' },
          'Compact view omits annual history rows to stay within the size limit; open History in the header to inspect all ' +
          plural(count, 'recorded year', 'recorded years') + '.'));
      } else if (hasAdvancedYear) {
        const count = state.totalRecordedYears > 0 ? state.totalRecordedYears : (view.source.ecologicalYear + 1);
        latest.replaceChildren(el('p', { class: 'small-note' },
          'Annual history rows are not included in this view; open History in the header to inspect all ' +
          plural(count, 'recorded year', 'recorded years') + '.'));
      } else {
        latest.replaceChildren(el('p', { class: 'small-note' }, 'No ecological year has been advanced in this session.'));
      }
    } else {
      const record = years[years.length - 1];
      latest.replaceChildren(
        el('p', null, 'Latest year ' + record.yearBefore + ' → ' + record.yearAfter + (record.cancelledUnexecutedWork ?
          ' · unexecuted work in every rack was cancelled at zero Fell.' : '.')),
        table('Year ' + record.yearBefore + ' → ' + record.yearAfter + ' per rack', ['Rack', 'Living trees', 'Basal area (m²/ha)', 'Natural deaths'],
          record.areas.map((year) => [areaShort(year.areaId), year.before.livingCount + ' → ' + year.after.livingCount,
            basalAreaChange(year.before.basalAreaM2PerHa, year.after.basalAreaM2PerHa, 2),
            naturalDeathsText(year)])));
    }
    const history = [];
    if (years.length > 0) {
      history.push(table('Every committed year, per rack', ['Year', 'Rack', 'Living trees', 'Basal area (m²/ha)', 'Natural deaths'],
        years.flatMap((record) => record.areas.map((year) => [record.yearBefore + ' → ' + record.yearAfter, areaShort(year.areaId),
          year.before.livingCount + ' → ' + year.after.livingCount,
          basalAreaChange(year.before.basalAreaM2PerHa, year.after.basalAreaM2PerHa, 2),
          year.noLivingStems ? 'no living stems' : String(year.naturalDeaths.length)]))));
    }
    if (view.events.length > 0) {
      history.push(el('p', null, statusChip('completed')));
      history.push(table('Executed work events', ['Year', 'Work revision', 'Felled per rack'],
        view.events.map((event) => [String(event.ecologicalYear), String(event.workRevision),
          event.areas.map((change) => rackName(change.areaId) + ': ' + (change.fells.length === 0 ? 'none' : change.fells.map((fell) => fell.treeId).join(', '))).join(' · ')])));
    }
    byId('history').replaceChildren(...history);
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
        const shNote = sh && sh.isEffective ? 'active shelter ' + sh.shelterId : sh ? 'expired shelter' : 'unsheltered';
        return el('li', null,
          el('span', { class: 'order-head' }, el('span', { class: 'mono' }, j.juvenileId), ' · ' + speciesLabel(j.speciesId)),
          el('span', { class: 'order-reason' }, (j.isActive ? 'H ' + fixed(j.heightM, 2) + ' m · ' + shNote : j.promotedTreeId ? 'Promoted ' + j.promotedTreeId : 'Dead')),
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
            ? 'No marked Crop Trees in the racks shown. Focus another rack to check it, or mark a living tree in Select Tree mode.'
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

  export function showPane(name) {
    if (!PANES.includes(name)) return;
    // CCF-2D-FULLSCREEN R5: opening any inspector view (tree, Work Plan, Learn, …) expands a collapsed inspector.
    if (typeof hooks.expandInspector === 'function') hooks.expandInspector();
    const previous = byId('side').getAttribute('data-pane');
    if (name === 'plan' && previous !== 'plan') state.planProjectionFailedKey = null;
    byId('side').setAttribute('data-pane', name);
    syncPlanOverlay();
    if (name === 'plan' && isPlanOverlayOpen()) refreshPlanProjection();
    // Opening the Work Plan does not re-render the page, so the batch-prune quote is requested here too.
    if (name === 'plan' && isPlanOverlayOpen() && state.view) renderBatchPrune();
    for (const button of document.querySelectorAll('[data-pane-button]')) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-pane-button') === name));
    }
    if (name === 'details' && state.view && !state.structure && !state.structureLoading && !state.lock) {
      hooks.refreshStructure();
    }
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

