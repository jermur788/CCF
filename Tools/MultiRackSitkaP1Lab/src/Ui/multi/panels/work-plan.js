// S0c provenance: panels/work-plan.js [L4] — section(s) 14 from multi.js
import { actionIcon, el, expandable, fixed, label, pair, plural, table, technicalPlan, useIcon } from '../dom.js';
import { svgRenderer, usableCentre, viewBox } from '../map/renderer-svg.js';
import { rackName, approvedSalvage, pendingSalvage, salvageLabel, PANES, PANE_NAMES, STATEMENTS, ZOOMS, allAreas, approvedClears, approvedPlantings, approvedPrunes, areaName, areaShort, areaView, byId, currentArea, currentJuvenile, hooks, isEconomyEnabled, isMultiLaneStand, itemOf, ordersIn, pendingClears, pendingPlantings, pendingPrunes, plantedIn, pruneStatusOf, readoutState, selectedId, shelterForJuvenile, speciesLabel, speciesOf, state, statusText, visibleLaneIds } from '../store.js';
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

  function executorForOrder(kind, areaId, targetKey) {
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

  function stemDispositionInfo(areaId, treeId) {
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
      el('span', { class: 'disp-group', role: 'group', 'aria-label': 'Felling disposition for ' + order.treeId },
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

  function nonHarvestExecutorRow(kind, areaId, targetKey, approved) {
    if (!isEconomyEnabled()) return null;
    const current = executorForOrder(kind, areaId, targetKey);
    if (approved) {
      return el('span', { class: 'exec-row' }, el('span', { class: 'exec-pill' }, 'Executor: ' + current));
    }
    return el('span', { class: 'exec-row' },
      el('span', { class: 'small-note' }, 'Executor:'),
      el('span', { class: 'exec-group', role: 'group', 'aria-label': 'Executor for ' + kind + ' ' + targetKey },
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
        el('span', { class: 'mono' }, order.treeId)),
      el('span', { class: 'order-reason' }, order.reason),
      fellExecutorRow(),
      fellDispositionRow(order, approved),
      removable ? el('button', { type: 'button', class: 'small', 'data-remove': order.treeId, 'data-area': order.areaId,
        'data-focus-key': 'remove:' + order.treeId, 'aria-label': label('MultiRemoveFromPlan') + ': ' + order.treeId },
      actionIcon('ccf-action-fell'), label('MultiRemoveFromPlan')) : null)));
  }

  export function pruneList(orders, approved, removable) {
    return el('ul', { class: 'list orders prune-orders' }, ...orders.map((order) => el('li', null,
      el('span', { class: 'order-head' }, statePill(approved, 'ccf-action-prune', 'Prune'),
        el('span', { class: 'mono' }, order.treeId)),
      el('span', { class: 'order-reason' }, 'one lift · crown base to ' + fixed(order.targetCrownBaseHeightM, 1) + ' m' +
        (approved ? ' · cut on Execute' : ' · not cut')),
      nonHarvestExecutorRow('Prune', order.areaId, order.treeId, approved),
      removable ? el('button', { type: 'button', class: 'small', 'data-prune-remove': order.treeId, 'data-area': order.areaId,
        'data-focus-key': 'prune-remove:' + order.treeId, 'aria-label': 'Remove the pending Prune of ' + order.treeId },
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
            d.treeId,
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
          l.kind + ' ' + l.targetKey + (l.materialCostCents > 0 ? ' · ' + l.materialLabel : ''),
          l.executor, l.timeDisplay, l.totalExternalCostDisplay]))));
    }

    if (Array.isArray(q.evidenceLabels) && q.evidenceLabels.length > 0) {
      parts.push(el('details', { class: 'more' },
        el('summary', null, 'Calibration & evidence notes'),
        el('ul', { class: 'list statements' }, ...q.evidenceLabels.map((txt) => el('li', null, txt)))));
    }
    body.replaceChildren(...parts);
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
    const salvageHost = byId('salvage-work-orders');
    salvageHost.hidden = pendingS.length + approvedS.length === 0;
    salvageHost.replaceChildren(...[...pendingS, ...approvedS].map((order) => el('p', { class: 'small-note' },
      order.deadwoodId + ' · ' + salvageLabel(order.choice) + (approvedS.length ? ' · approved' : ' · pending'),
      approvedS.length ? null : el('button', { type: 'button', class: 'secondary small', 'data-salvage-remove': order.deadwoodId }, 'Remove'))));
    byId('plan-heading').textContent = plan ? 'Approved work plan' : 'Work plan';
    byId('step-pending').className = !plan && pendingCount > 0 ? 'now' : '';
    byId('step-approved').className = plan ? 'now' : '';
    byId('plan-scope').textContent = label('MultiOnePlan') + '. ' + label('MultiLastLivingRefused') + '.';
    byId('readout-unavailable').hidden = readoutState() !== 'unavailable';
    renderEconomyQuote();
    byId('pending-box').hidden = plan !== null && pendingCount === 0;
    byId('pending-total').textContent = pendingCount === 0 ? 'No pending orders' : pendingS.length > 0 ?
      plural(pendingCount, 'pending order', 'pending orders') :
      pendingP.length === 0 && pendingC.length === 0 && pendingPl.length === 0
        ? view.pending.length + ' pending Fell · not felled (' + perAreaCounts(view.pending) + ')'
        : workTotals(view.pending.length, pendingP.length, pendingC.length, pendingPl) + ' pending · nothing executed yet';
    byId('pending-areas').replaceChildren(...allAreas().map((area) => {
      const orders = ordersIn(view.pending, area.areaId);
      const prunes = ordersIn(pendingP, area.areaId);
      const clears = ordersIn(pendingC, area.areaId);
      const plants = ordersIn(pendingPl, area.areaId);
      const n = orders.length + prunes.length + clears.length + plants.length;
      return el('section', { class: 'plan-area', 'aria-label': 'Pending in ' + areaName(area.areaId) },
        el('h4', null, areaName(area.areaId) + ' · ' + plural(n, 'pending order', 'pending orders')),
        n === 0 ? el('p', { class: 'small-note' }, 'No pending orders in this rack.') : null,
        orders.length === 0 ? null : orderList(orders, false, true),
        prunes.length === 0 ? null : pruneList(prunes, false, true),
        ecoOrderList(clears, plants, false, true));
    }));
    const approve = byId('approve');
    approve.textContent = label('MultiApprove') + ' · ' + plural(pendingCount, 'order', 'orders');
    approve.hidden = pendingCount === 0 || plan !== null;
    byId('approved-empty').hidden = plan !== null;
    byId('approved-box').hidden = plan === null;
    if (plan === null) {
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
    byId('approved-areas').replaceChildren(...allAreas().map((area) => {
      const orders = ordersIn(plan.orders, area.areaId);
      const prunes = ordersIn(approvedP, area.areaId);
      const clears = ordersIn(approvedC, area.areaId);
      const plants = ordersIn(approvedPl, area.areaId);
      const n = orders.length + prunes.length + clears.length + plants.length;
      return el('section', { class: 'plan-area', 'aria-label': 'Approved in ' + areaName(area.areaId) },
        el('h4', null, areaName(area.areaId) + ' · ' + (n === 0 ? 'no orders' : plural(n, 'order', 'orders'))),
        orders.length === 0 ? null : orderList(orders, true, false),
        prunes.length === 0 ? null : pruneList(prunes, true, false),
        ecoOrderList(clears, plants, true, false));
    }), technicalPlan(plan.planId, plan.executionKey));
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
          fixed(change.before.basalAreaM2PerHa, 2) + ' → ' + fixed(change.after.basalAreaM2PerHa, 2),
          change.fells.length === 0 ? 'none' : change.fells.map((fell) => fell.treeId + ' (' + fell.cause + '; ' + fell.reason + ')').join('; ')])));
      const pruned = state.stage4 ? state.stage4.pruneLog.filter((record) => record.executionKey === event.executionKey) : [];
      if (pruned.length > 0) {
        parts.push(table('Pruned in this Execute (engine record)', ['Tree', 'Species', 'Crown radius (m)', 'Crown base', 'Lifts'],
          pruned.map((record) => {
            const ps = pruneStatusOf(record.areaId, record.treeId);
            const maxLifts = ps ? ps.maxLifts : 3;
            return [record.treeId, speciesLabel(speciesOf(record.treeId)), fixed(record.crownRadiusBeforeM, 3) + ' → ' + fixed(record.crownRadiusAfterM, 3),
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
      .map(death => death.treeId + ' (' + speciesLabel(speciesOf(death.treeId)) + ', ' + death.mechanism + ')');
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
        parts.push('Notice: this view payload exceeded the 512 KiB / 150 KiB transport budget (see server log).');
      }
      truncNote.textContent = parts.join(' ');
    }
    const latest = byId('year-latest');
    if (years.length === 0) {
      const hasAdvancedYear = Boolean(view.source && view.source.ecologicalYear > 0);
      if (state.historyTruncated && hasAdvancedYear) {
        const count = state.totalRecordedYears > 0 ? state.totalRecordedYears : (view.source.ecologicalYear + 1);
        latest.replaceChildren(el('p', { class: 'small-note' },
          'Compact view omits annual history rows to stay within payload budget; open History in the header to inspect all ' +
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
            fixed(year.before.basalAreaM2PerHa, 2) + ' → ' + fixed(year.after.basalAreaM2PerHa, 2),
            naturalDeathsText(year)])));
    }
    const history = [];
    if (years.length > 0) {
      history.push(table('Every committed year, per rack', ['Year', 'Rack', 'Living trees', 'Basal area (m²/ha)', 'Natural deaths'],
        years.flatMap((record) => record.areas.map((year) => [record.yearBefore + ' → ' + record.yearAfter, areaShort(year.areaId),
          year.before.livingCount + ' → ' + year.after.livingCount,
          fixed(year.before.basalAreaM2PerHa, 2) + ' → ' + fixed(year.after.basalAreaM2PerHa, 2),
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
    const rows = [];
    for (const tree of area.trees) {
      const item = itemOf(area.areaId, tree.treeId);
      if (!item || (query !== '' && !tree.treeId.includes(query))) continue;
      const selected = tree.treeId === selectedId();
      rows.push(el('tr', { class: selected ? 'current' : null, 'aria-current': selected ? 'true' : null },
        el('td', null, el('button', { type: 'button', class: 'small', 'data-select': tree.treeId, 'data-focus-key': 'select:' + tree.treeId,
          'aria-label': (selected ? 'Selected ' : 'Select ') + tree.treeId }, selected ? 'Selected' : 'Select')),
        el('th', { scope: 'row', class: 'mono' }, tree.treeId),
        el('td', null, speciesLabel(speciesOf(tree.treeId))),
        el('td', null, statusText(item)),
        el('td', null, fixed(tree.dbhCm, 1)),
        el('td', null, fixed(tree.heightM, 1)),
        el('td', null, fixed(tree.crownRadiusM, 2)),
        el('td', null, fixed(tree.xm, 2)),
        el('td', null, fixed(tree.zm, 2))));
    }
    byId('tree-rows').replaceChildren(...rows);
    byId('tree-caption').textContent = 'Every tree of ' + areaName(area.areaId) + ', with its exact ID and species';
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
      el('li', null, e.disclosure),
      ...(readout === 'unavailable' ? [el('li', null, 'Model read-out unavailable for this view. Choose Re-read.')] : []),
      ...statements.concat(['MultiReviewStatus', 'MultiEmptyAreaRule'])
        .map((name) => label(name)).filter((text) => text !== '').map((text) => el('li', null, text)));
    const m = state.stage4 ? state.stage4.models : null;
    const em = state.ecology ? state.ecology.models : null;
    const econStatements = isEconomyEnabled() && state.economy && Array.isArray(state.economy.evidenceLabels) ? state.economy.evidenceLabels : [];
    byId('stage4-statements').replaceChildren(...(m ? [
      'Models: ' + (em ? [em.adult, em.mortality, em.crown, em.regeneration, em.species].join('/') : [m.adultModelVersion, m.mortalityModelVersion, m.crownModelVersion].join('/')) +
        ' · light ' + m.lightModelVersion + ' (' + fixed(m.lightCellM, 1) + ' m cells, shade buffer b = ' + fixed(m.shadeBufferM, 1) + ' m)',
      'Modelled light · not calibrated PAR — ' + m.notCalibratedCaveat,
      'Fallen deadwood: ' + label('MultiDeadwoodNote') +
        (state.stage4.jayWindstorms?.exposure ? ' Windthrown stem icons follow the storm bearing.' : ' (schematic direction).'),
    ].concat(m.evidenceLabels, m.lightUncertainties, econStatements) : []).map((text) => el('li', null, text)));
    byId('details-note').textContent = readout === 'phase2' ? label('MultiNotModelledPhase2') :
      readout === 'stage4' ? label('MultiNotModelledStage4') :
        readout === 'legacy' ? 'Light, seed, regeneration, site and money: NOT MODELLED. Saving keeps this forest in named slots on this computer.' :
          'Model read-out unavailable for this view; choose Re-read to see what the active engine models.';
    byId('facts').replaceChildren(
      pair('Experiment', e.experimentId), pair('Badge', hooks.experimentBadgeText(), 'wide'),
      pair('Format', e.format + ' v' + e.schemaVersion), pair('Domain', e.domain),
      pair('Source class', e.sourceClass), pair('Manifest content hash', expandable(e.manifestContentHash)),
      pair('Generator', e.generatorId + ' v' + e.generatorVersion + ', seed ' + e.generatorSeed),
      pair('Review status', e.reviewStatus), pair('Edge model', e.edgeModel, 'wide'), pair('Site', e.siteNote, 'wide'),
      ...allAreas().map((area) => {
        const loaded = areaView(area.areaId);
        const seedPart = loaded && loaded.simulationSeed !== undefined ? ' · seed ' + loaded.simulationSeed : '';
        const countPart = loaded && loaded.trees ? loaded.trees.length + ' tree records' : area.stand.livingCount + ' living trees';
        return pair(rackName(area.areaId) + ' (' + area.areaId + ')', area.areaM2Exact + ' m² (' + fixed(area.areaHa, 4) + ' ha)' + seedPart + ' · ' + countPart);
      }),
      pair('Models', 'RNG v' + s.rngModelVersion + ' · growth model v' + s.growthModelVersion + ' · rules ' + s.p1AlgorithmVersion +
        ' · ' + s.areaModelVersion, 'wide'),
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
            el('span', { class: 'mono' }, c.treeId),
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
            el('span', { class: 'mono' }, w.target)),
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
      plan: view.pending.length + (view.approved ? view.approved.orders.length : 0) + pendingPrunes().length +
        approvedPrunes().length + pendingClears().length + approvedClears().length +
        pendingPlantings().length + approvedPlantings().length + pendingSalvage().length + approvedSalvage().length,
      history: view.annualHistory.length,
    };
    for (const button of document.querySelectorAll('[data-pane-button]')) {
      const name = button.getAttribute('data-pane-button');
      const wanted = PANE_NAMES[name] + (name in counts ? '|' + counts[name] : '');
      if (button.getAttribute('data-text') === wanted) continue;
      button.setAttribute('data-text', wanted);
      button.replaceChildren(PANE_NAMES[name], ...(name in counts ? [' ', el('span', { class: 'count' }, String(counts[name]))] : []));
    }
  }

  export function showPane(name) {
    if (!PANES.includes(name)) return;
    byId('side').setAttribute('data-pane', name);
    for (const button of document.querySelectorAll('[data-pane-button]')) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-pane-button') === name));
    }
    if (name === 'details' && state.view && !state.structure && !state.structureLoading && !state.lock) {
      hooks.refreshStructure();
    }
  }

  export function renderMapControls() {
    const area = currentArea();
    if (!area) return;
    const fit = state.zoom === ZOOMS[0];
    const box = viewBox(area);
    byId('zoom-in').disabled = state.zoom === ZOOMS[ZOOMS.length - 1];
    byId('zoom-out').disabled = fit;
    byId('pan-north').disabled = fit || !box.north;
    byId('pan-south').disabled = fit || !box.south;
    byId('pan-west').disabled = fit || !box.west;
    byId('pan-east').disabled = fit || !box.east;
  }

  export function zoomMap(step) {
    const area = currentArea();
    if (!area) return;
    const index = ZOOMS.indexOf(state.zoom);
    const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, index + step))];
    if (next === state.zoom) return;
    if (state.zoom === ZOOMS[0]) {
      const item = selectedId() ? itemOf(area.areaId, selectedId()) : null;
      state.centre = item ? { u: item.u, v: item.v } : null;
    } else {
      state.centre = usableCentre(viewBox(area));
    }
    state.zoom = next;
    if (next === ZOOMS[0]) state.centre = null;
    else state.centre = usableCentre(viewBox(area));
    svgRenderer.camera();
    renderMapControls();
  }

  export function panMap(east, south) {
    const area = currentArea();
    if (!area || state.zoom === ZOOMS[0]) return;
    const box = viewBox(area);
    const centre = usableCentre(box);
    state.centre = { u: centre.u + east * box.uw / 4, v: centre.v + south * box.uh / 4 };
    state.centre = usableCentre(viewBox(area));
    svgRenderer.camera();
    renderMapControls();
  }

