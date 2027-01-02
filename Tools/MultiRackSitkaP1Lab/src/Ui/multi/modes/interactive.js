// S0c provenance: modes/interactive.js [L4] — section(s) 10 from multi.js
import { announce, applyPayload, call, clearAlert, currentFence, refreshMultiStandFrame, rereadButton, showAlert, showBudgetExceeded, showGuardRefusal, showLockAlert, showRefusal } from '../api.js';
import { el, fixed, lightIndexText, pair, plural, svg, table } from '../dom.js';
import { showPane } from '../panels/work-plan.js';
import { cellName, areaView, clearGroundPin, readGroundPin, setGroundPin, PLANTING_LIGHT_GUIDE, naturalProcesses, LENSES, LENS_IDS, SLATE, scopeAllowsSpecies, approvedClears, approvedPlantings, areaName, birchAlderEcology, byId, compactCellsFor, currentJuvenile, currentLens, currentScenarioTwo, rootKey, deadwoodLifecycle, hooks, isMultiLaneStand, lightPaint, lightWord, matchingShelterOrder, pct, pct1, pendingClears, pendingPlantings, rackText, s4Area, scenarioTwoGroundCellAt, scotsPineEcology, shelterForJuvenile, shelterStatus, speciesLabel, state, treeLabel, whenIdle } from '../store.js';
  // ---- Task-focused Lenses (strictly separate from active tools; Option B) & Interactive modes ------------------------

  // Switching lenses changes presentation/overlay defaults and available tools ONLY:
  // never mutates simulation, never submits/approves/executes work, always defaults to safe inspection ('tree'),
  // and preserves selection, Fell draft ticks, marks, and map pan/zoom/lane position.
  // Unified Woodland View: a ground overlay the player has switched on (Light Guide, Undergrowth, Natural Seedlings) stays on
  // across lens switches; a lens's default overlay is used only when no overlay is on.
  export function setLens(lensId, moveFocus) {
    if (!LENS_IDS.includes(lensId)) return;
    const lens = LENSES[lensId];
    const changed = state.lens !== lensId;
    state.lens = lensId;
    if (changed) hooks.tutorialControl?.('lens');
    if (state.overlay === 'off' || !state.overlay) state.overlay = lens.defaultOverlay;
    state.mapMode = 'tree';
    state.cellPick += 1;
    state.cellLoading = false;
    state.plantDraft = null;
    state.spotDraft = null;
    const natural = naturalProcesses();
    if ((lensId === 'regeneration' && natural?.options.jayAcornDispersal) ||
        (['harvesting', 'habitat'].includes(lensId) && natural?.exposure) ||
        (lensId === 'habitat' && deadwoodLifecycle())) {
      showPane('tree');
      byId('lens-slots-details').open = true;
    } else if (lensId === 'habitat') {
      // The deadwood card says plainly that this woodland does not record standing deadwood.
      byId('lens-slots-details').open = true;
    }
    hooks.renderAll();
    if (moveFocus) {
      const btn = document.querySelector('[data-lens-btn="' + lensId + '"]');
      if (btn) btn.focus();
    }
    const overlayNames = { off: 'Off', light: 'Light Guide', undergrowth: 'Undergrowth', seedlings: 'Natural Seedlings' };
    announce(lens.label + ' lens active (overlay: ' + (overlayNames[state.overlay] || 'Off') +
      '). Click a tree to inspect it. Selection, drafts, marks, and map view preserved.');
  }

  export function setMapMode(mode, moveFocus) {
    if (!['tree', 'cell', 'plant', 'spot'].includes(mode)) return;
    const allowed = currentLens().tools;
    if (mode !== 'tree' && !allowed.includes(mode)) {
      announce(mode + ' tool is available in the Regeneration lens.');
      return;
    }
    // Choosing an armed tool again has the same effect as its Exit button.
    if (state.mapMode === mode && mode !== 'tree') mode = 'tree';
    if (state.mapMode === mode) return;
    const toggle = byId('mode-' + (mode === 'tree' ? state.mapMode : mode));
    state.mapMode = mode;
    state.cellPick += 1;
    state.cellLoading = false;
    if (mode !== 'plant') state.plantDraft = null;
    if (mode !== 'spot') state.spotDraft = null;
    showPane('tree', { callerDraws: true });
    byId('pane-tree').scrollTop = 0;
    hooks.renderAll();
    if (moveFocus) {
      // A simplified lesson can hide Plant or Spot Clear as soon as it is switched off.
      const target = toggle.checkVisibility && !toggle.checkVisibility() ? byId('mode-cell') : toggle;
      target.focus();
    }
    const msgs = {
      tree: 'No tool on: clicking a crown or planted sapling inspects it. Draft Fell ticks preserved.',
      cell: 'Inspect Cell mode active: click any 2.5 m cell inside the rack to inspect or queue ClearUndergrowth. Draft Fell ticks preserved. Press Escape to turn Inspect Cell off.',
      plant: 'Click a ground square to plant, then choose Queue to Work Plan. Press Escape to turn Plant off.',
      spot: 'Spot Clear mode active (snap OFF): click any point on the map for a provisional seedling-free 0.564 m preview, then Queue Spot Clear. Draft Fell ticks preserved. Press Escape to turn Spot Clear off.',
    };
    announce(msgs[mode]);
  }

  export function setOverlay(value) {
    if (!['off', 'light', 'undergrowth', 'seedlings'].includes(value)) return;
    state.overlay = value;
    hooks.renderAll();
    const names = { off: 'Off', light: 'Light Guide (simulated light)',
      undergrowth: 'Undergrowth (bramble and bracken hatches)',
      seedlings: 'Natural Seedlings (cell-level presence only)' };
    announce('Ground overlay: ' + names[value] + '.');
  }

  function insidePolygon(points, u, v) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if ((a.v > v) !== (b.v > v) && u < (b.u - a.u) * (v - a.v) / (b.v - a.v) + a.u) inside = !inside;
    }
    return inside;
  }

  // The reading supplies woodland metres and the portion of the square inside
  // the rack. A clipped or concave piece need not contain the grid centre.
  export function pinPoint(cell, rack) {
    if (!cell?.polygon?.length || !rack?.polygon?.length || cell.areaId !== rack.areaId) return null;
    const metres = points => points.map(p => ({ u: p.xm, v: p.zm }));
    const square = metres(cell.polygon);
    const boundary = metres(rack.polygon);
    const point = (x, z) => insidePolygon(square, x, z) && insidePolygon(boundary, x, z)
      ? { x, z, rackId: cell.areaId } : null;
    const centre = point(cell.centreXM, cell.centreZM);
    if (centre) return centre;

    // Slice between vertex heights, away from corners. Test the intervals
    // between crossings against both outlines, including narrow edge pieces.
    const heights = [...new Set(square.map(p => p.v))].sort((a, b) => a - b);
    for (let i = 1; i < heights.length; i++) {
      const z = (heights[i - 1] + heights[i]) / 2;
      const xs = [];
      for (const outline of [square, boundary]) {
        let a = outline.at(-1);
        for (const b of outline) {
          if ((a.v > z) !== (b.v > z)) xs.push(a.u + (b.u - a.u) * (z - a.v) / (b.v - a.v));
          a = b;
        }
      }
      xs.sort((a, b) => a - b);
      for (let j = 1; j < xs.length; j++) {
        if (xs[j] === xs[j - 1]) continue;
        const candidate = point((xs[j - 1] + xs[j]) / 2, z);
        if (candidate) return candidate;
      }
    }
    return null;
  }

  function pinnedHere(point) {
    const pin = readGroundPin();
    return pin && pin.rackId === point.rackId && pin.x === point.x && pin.z === point.z;
  }

  export function toggleCellPin() {
    const cell = state.cellDetail;
    if (state.inspection || state.cellLoading || state.mapMode !== 'cell' || cell?.areaId !== state.areaId) return;
    const point = pinPoint(cell, areaView(cell.areaId));
    if (!point) return;
    const clear = pinnedHere(point);
    const moving = Boolean(readGroundPin());
    if (clear) clearGroundPin();
    else setGroundPin(point);
    hooks.renderAll();
    announce(clear ? 'Pin cleared.' : (moving ? 'Pin moved to ' : 'Pinned ') + byId('cell-heading').textContent + '.');
  }

  export function cellAtPoint(areaId, u, v) {
    return s4Area(areaId)?.ground.find(c => insidePolygon(c.polygon, u, v));
  }

  export function readCell(areaId, cell) {
    return call('api/multi/cell', { fence: currentFence(), areaId, column: cell.column, row: cell.row });
  }

  export async function inspectCellAtPoint(areaId, u, v) {
    const cell = cellAtPoint(areaId, u, v);
    if (!cell) {
      state.cellDetail = { areaId, missing: true };
      state.cellLoading = false;
      showPane('tree', { callerDraws: true });
      hooks.renderAll();
      byId('cell-heading').focus();
      announce('No modelled 2.5 m cell at that point; nothing is estimated.');
      return;
    }
    const pick = ++state.cellPick;
    const key = rootKey();
    state.cellLoading = true;
    renderCellInspector();
    const outcome = await readCell(areaId, cell);
    while (state.busy) await whenIdle(); // never change the page under a command that is still running
    if (pick !== state.cellPick || state.mapMode !== 'cell') return; // replaced, or retired by a new year or woodland (api.js publishPayload)
    state.cellLoading = false;
    const moved = key !== rootKey(); // only the plan can have moved: anything else retires the reading
    if (outcome.kind === 'ok') {
      state.cellDetail = outcome.payload.cell;
      // Orders and marks do not change the ground, so the reading still holds. The older woodland that came with it does not.
      if (!moved) clearAlert();
      if (moved || isMultiLaneStand()) hooks.renderAll();
      else applyPayload(outcome.payload, false);
      byId('cell-heading').focus();
      hooks.tutorialControl?.('cell');
      const d = outcome.payload.cell;
      announce('Inspected cell (' + d.column + ', ' + d.row + ') in ' + areaName(d.areaId) + ': light ' + lightIndexText(d.lightIndex) +
        ', cohorts ' + d.cohorts.length + '. Read-only; draft Fell ticks unchanged.');
      return d;
    }
    // A failure of an older request says nothing about the woodland on screen, and a lock already has its own alert.
    if (moved || (state.lock && outcome.kind !== 'locked')) {
      state.cellDetail = null;
      hooks.renderAll();
      return;
    }
    if (outcome.kind === 'refused') {
      state.cellDetail = null;
      renderCellInspector(); // repaint cleared cell panel before waiting for recovery
      let refreshed = true;
      if (isMultiLaneStand()) {
        const frame = await refreshMultiStandFrame(state.areaId, state.singleLaneMode, 'Inspect cell', { silentBudget: true });
        if (frame.kind === 'superseded') return; // a newer read or command has drawn the page since
        refreshed = frame.kind === 'ok';
      } else {
        refreshed = applyPayload(outcome.payload, false);
      }
      if (state.lock) showLockAlert('Refused: Inspect cell.');
      else if (refreshed) showRefusal('Inspect cell', outcome.payload.refusal);
      else {
        const refusal = outcome.payload.refusal;
        showAlert([
          el('p', { class: 'alert-title' }, 'Refused: Inspect cell'),
          el('p', { 'data-refusal-code': refusal.code }, rackText(refusal.message)),
          el('p', null, 'Could not refresh the current Stand Map; re-read before trying again.'),
          rereadButton(),
        ]);
      }
      return;
    }
    renderCellInspector(); // no longer "Reading"
    if (outcome.kind === 'budget') {
      showBudgetExceeded('Inspect cell', outcome.budget);
    } else if (outcome.kind === 'guard') {
      showGuardRefusal('Inspect cell', outcome.status, outcome.error);
    } else if (outcome.kind === 'locked') {
      showLockAlert('Not sent: Inspect cell.');
    } else {
      showAlert([el('p', { class: 'alert-title' }, 'Cell inspection could not reach the local session; nothing changed.'), rereadButton()]);
    }
  }

  export function renderCellInspector() {
    if (state.mapMode !== 'cell') return;
    const pinButton = byId('cell-pin');
    const c = state.cellDetail && state.cellDetail.areaId === state.areaId ? state.cellDetail : null;
    const point = !state.inspection && !state.cellLoading && c && !c.missing && pinPoint(c, areaView(c.areaId));
    pinButton.hidden = !point;
    if (point) {
      const pinned = Boolean(pinnedHere(point));
      pinButton.classList.toggle('is-pinned', pinned);
      pinButton.querySelector('.btn-label').textContent = pinned ? 'Clear pin' : 'Pin spot for 3D walk';
    }
    const actionsBox = byId('cell-actions');
    const summaryBox = byId('cell-summary');
    const cohortsBox = byId('cell-cohorts');
    const treesBox = byId('cell-trees');
    const techBox = byId('cell-tech');
    if (state.cellLoading) {
      byId('cell-heading').textContent = 'Reading cell detail…';
      actionsBox.hidden = true;
      summaryBox.replaceChildren(el('p', { class: 'small-note' }, 'Checking ground conditions…'));
      cohortsBox.replaceChildren();
      treesBox.hidden = true;
      techBox.hidden = true;
      return;
    }
    if (!c) {
      byId('cell-heading').textContent = areaName(state.areaId) + ' · choose a 2.5 m cell';
      actionsBox.hidden = true;
      summaryBox.replaceChildren(
        el('p', null, 'Click any spot inside ' + areaName(state.areaId) + ' to check the light, undergrowth and seedlings.'),
        el('p', { class: 'small-note' }, 'Inspecting is read-only: draft Fell ticks and Work Plan are unchanged. Press Escape or Exit cell mode to turn it off.'));
      cohortsBox.replaceChildren();
      treesBox.hidden = true;
      techBox.hidden = true;
      return;
    }
    if (c.missing) {
      byId('cell-heading').textContent = areaName(state.areaId) + ' · outside cells';
      actionsBox.hidden = true;
      summaryBox.replaceChildren(el('p', null, 'Choose a point inside a rack to inspect the ground.'));
      cohortsBox.replaceChildren();
      treesBox.hidden = true;
      techBox.hidden = true;
      return;
    }

    const hasPendingClear = pendingClears().some((o) => o.areaId === c.areaId && o.column === c.column && o.row === c.row);
    const hasApprovedClear = approvedClears().some((o) => o.areaId === c.areaId && o.column === c.column && o.row === c.row);
    const planLocked = Boolean(state.view && state.view.approved);
    actionsBox.hidden = false;
    byId('cell-clear-add').hidden = hasPendingClear || hasApprovedClear;
    byId('cell-clear-remove').hidden = !hasPendingClear;
    byId('cell-clear-status').textContent = hasPendingClear
      ? 'Pending ClearUndergrowth in Work Plan (zero undergrowth cleared yet).'
      : hasApprovedClear
        ? 'Approved ClearUndergrowth awaiting Execute (cancel the approved plan to edit).'
        : planLocked
          ? 'The plan is approved, so editing is locked. Cancel the approved plan to change it.'
          : 'Whole 2.5 m cell selective clear (bramble & bracken to 0 on Execute; spares seedlings).';

    byId('cell-heading').textContent = cellName(c);
    byId('cell-clear-target').textContent = state.scenarioOneWoodland ? cellName(c) : '';
    const paint = lightPaint(c.lightIndex);
    const swatch = svg('svg', { class: 'ground-swatch', viewBox: '0 0 10 10', 'aria-hidden': 'true', focusable: 'false' });
    swatch.append(svg('rect', { width: 10, height: 10, fill: 'rgb(' + SLATE.join(',') + ')' }));
    if (paint) swatch.append(svg('rect', { width: 10, height: 10, fill: paint.colour, 'fill-opacity': paint.opacity }));
    const clearLabel = hasPendingClear ? 'Pending ClearUndergrowth (Whole 2.5 m cell · spares seedlings)'
      : hasApprovedClear ? 'Approved ClearUndergrowth (Whole 2.5 m cell · spares seedlings)' : 'None';

    // Sync live bramble/bracken from compact cells when available so post-Execute clearing reflects immediately.
    const compactRow = compactCellsFor(c.areaId).get(c.column + ':' + c.row);
    const liveBramble = compactRow ? compactRow[4] : c.bramble;
    const liveBracken = compactRow ? compactRow[5] : c.bracken;

    const terrainRows = [];
    if (state.view?.terrain) {
      const elevation = Number.isFinite(c.elevationM) ? fixed(c.elevationM, 1) : null;
      terrainRows.push(el('dt', null, 'Elevation'), el('dd', { 'data-cell-elevation': elevation ?? 'unavailable' },
        elevation === null ? 'Not available' : elevation + ' m'));
    }
    const s2 = currentScenarioTwo();
    const groundCellReading = scenarioTwoGroundCellAt(s2 && s2.ground, c.centreXM, c.centreZM);
    if (groundCellReading) {
      if (groundCellReading.moistureLabel) terrainRows.push(el('dt', null, 'Ground moisture'), el('dd', { 'data-cell-moisture': groundCellReading.moistureCode }, groundCellReading.moistureLabel));
      if (groundCellReading.slopePercent !== null) terrainRows.push(el('dt', null, 'Slope'), el('dd', { 'data-cell-slope': String(groundCellReading.slopePercent) }, groundCellReading.slopePercent + '%'));
      if (groundCellReading.exposurePercent !== null) {
        const expText = (groundCellReading.exposurePercent > 0 ? '+' : '') + groundCellReading.exposurePercent + '% (−100 sheltered to +100 exposed)';
        terrainRows.push(el('dt', null, 'Exposure'), el('dd', { 'data-cell-exposure': String(groundCellReading.exposurePercent) }, expText));
      }
      if (groundCellReading.aspectDegrees !== undefined) {
        terrainRows.push(el('dt', null, 'Downhill aspect'), el('dd', { 'data-cell-aspect': groundCellReading.aspectDegrees === null ? 'level' : String(groundCellReading.aspectDegrees) },
          groundCellReading.aspectDegrees === null ? 'Level' : groundCellReading.aspectDegrees + '°'));
      }
    }

    summaryBox.replaceChildren(
      el('p', { class: 'ground-level' }, swatch, lightWord(c.lightIndex)),
      el('p', { class: 'small-note' }, 'Simulated light (Light Index 0.0–1.0) · < 0.10 Very shaded · 0.10–< 0.35 Low · 0.35–< 0.65 Moderate · ≥ 0.65 Bright'),
      el('dl', null,
        el('dt', null, 'Light index'), el('dd', null, lightIndexText(c.lightIndex) + ' (0–1 modelled)'),
        el('dt', null, 'Canopy cover'), el('dd', null, pct(c.geometricCoveredFraction)),
        ...terrainRows,
        el('dt', null, 'Bramble cover'), el('dd', null, liveBramble === null ? 'not modelled' : pct1(liveBramble)),
        el('dt', null, 'Bracken cover'), el('dd', null, liveBracken === null ? 'not modelled' : pct1(liveBracken)),
        el('dt', null, 'Browse pressure'), el('dd', null, c.browsePressure === null ? 'not modelled' : fixed(c.browsePressure, 2)),
        el('dt', null, 'Clear state'), el('dd', null, clearLabel)));

    const cohorts = c.cohorts || [];
    if (cohorts.length === 0) {
      cohortsBox.replaceChildren(
        el('h3', null, 'Natural regeneration cohorts (0)'),
        el('p', { class: 'small-note' }, 'No natural regeneration bands in this cell yet. Density is abstract occupancy, never a literal stem count.'));
    } else {
      cohortsBox.replaceChildren(
        el('h3', null, 'Natural regeneration cohorts (' + cohorts.length + ')'),
        el('p', { class: 'small-note' }, 'Cell-level cohorts — Density is abstract occupancy, not a literal stem count.'),
        table('Cohorts in cell (' + c.column + ', ' + c.row + ')', ['Species', 'Est. yr', 'H (m)', 'Density', 'Browsed'],
          cohorts.map((b) => [speciesLabel(b.species), String(b.establishYear), fixed(b.heightM, 2), fixed(b.density, 3),
            b.lastBrowseAssessmentYear >= 0 ? pct1(b.lastBrowsedFraction) : '–'])));
    }

    const contributors = c.contributingTreeIds || [];
    treesBox.hidden = false;
    byId('cell-trees-summary').textContent = 'Contributing trees (' + contributors.length + ')';
    byId('cell-tree-ids').replaceChildren(...(contributors.length === 0 ? ['none (no living crown shades this cell centre)'] :
      contributors.flatMap((id, i) => [i > 0 ? ', ' : null, el('span', { class: 'id' }, id)].filter((part) => part !== null))));

    techBox.hidden = false;
    byId('cell-facts').replaceChildren(
      pair('Modelled light index', fixed(c.lightIndex, 4) + ' (0–1)'),
      pair('Overhead cover fraction', fixed(c.geometricCoveredFraction, 4)),
      pair('Clipped cell size', fixed(c.clippedAreaM2, 2) + ' m²'),
      pair('Cell centre', 'X ' + fixed(c.centreXM, 2) + ' m east, Z ' + fixed(c.centreZM, 2) + ' m north'),
      pair('Cross-border trees', String(c.crossBorderTrees)),
      pair('Polygon vertices', String((c.polygon || []).length)));
    byId('cell-caveat').textContent = 'Simulated light. Inspecting changes nothing; ClearUndergrowth commits only on Execute.';
  }

  export function renderPlantDrawer() {
    if (state.mapMode !== 'plant') return;
    const d = state.plantDraft && state.plantDraft.areaId === state.areaId ? state.plantDraft : null;
    const planLocked = Boolean(state.view && state.view.approved);
    byId('plant-heading').textContent = d ? areaName(d.areaId) + ' · planting preview' : areaName(state.areaId) + ' · choose where to plant';
    byId('plant-coords').textContent = d
      ? 'Click elsewhere to move this point before queueing it.'
      : 'Click a ground square to plant. You can check your choice before queuing it.';
    byId('plant-clear-draft').hidden = !d;
    // Playtest R6: the Scenario 1 tutorial starter offers Sessile oak and European beech only, even though its Forest Maker
    // ecology also carries Scots pine, Downy birch and Common alder. Scenario 2 and custom woodlands keep every species their
    // ecology allows. main.js sets state.scenarioOneWoodland from the tutorial starter's recipe (presentation only).
    const scenarioOne = Boolean(state.scenarioOneWoodland);
    const scenarioNote = byId('plant-scenario-note');
    if (scenarioNote) scenarioNote.hidden = !scenarioOne;
    // Scots pine (Part 2) is offered only on Forest Maker woodlands, whose Core ecology carries the Scots pine plant option.
    // Demo 1 scope plants only Sitka spruce, sessile oak and beech, so pine, birch and alder stay hidden there.
    const pine = scenarioOne || !scopeAllowsSpecies('scots-pine') ? null : scotsPineEcology();
    const pineOption = byId('plant-species-pine');
    if (pineOption) {
      pineOption.hidden = !pine;
      pineOption.disabled = !pine;
      if (!pine && byId('plant-species').value === 'scots-pine') byId('plant-species').value = 'sessile-oak';
    }
    // Downy birch and Common alder (Part 2): the same rule, driven by the Core native broadleaf ecology section.
    const native = scenarioOne || !scopeAllowsSpecies('downy-birch') ? null : birchAlderEcology();
    const nativeOptions = [['plant-species-birch', 'downy-birch'], ['plant-species-alder', 'common-alder']];
    for (const [elementId, speciesId] of nativeOptions) {
      const option = byId(elementId);
      if (!option) continue;
      option.hidden = !native;
      option.disabled = !native;
      if (!native && byId('plant-species').value === speciesId) byId('plant-species').value = 'sessile-oak';
    }
    const speciesNote = byId('plant-species-note');
    if (speciesNote) {
      const selected = byId('plant-species').value;
      let note = selected === 'sessile-oak' || selected === 'beech'
        ? PLANTING_LIGHT_GUIDE : '';
      if (selected === 'scots-pine' && pine) {
        note = pine.plant.note + ' Site at this woodland: ' + pine.site.wholeStandLabel + '.' +
          (pine.site.habitatCaution ? ' ' + pine.site.habitatCautionText : '');
      } else if (native && (selected === 'downy-birch' || selected === 'common-alder')) {
        const species = native.species.find((entry) => entry.speciesId === selected);
        if (species) {
          note = species.displayName + ' sapling €' + fixed(species.saplingMaterialEurPerTree, 2) + '/tree; optional 8-year shelter and ~1 m² spot ' +
            'clear use the shared Phase 2 rules. Bulk timber €' + fixed(species.bulkPriceEurPerTonne, 0) + '/t at ' +
            fixed(species.greenDensityTPerM3, 3) + ' green t/m³. Site at this woodland: ' + native.site.wholeStandLabel + '.';
        }
      }
      speciesNote.hidden = note === '';
      speciesNote.textContent = note;
    }
    byId('plant-note').textContent = planLocked
      ? 'The plan is approved, so editing is locked. Cancel the approved plan before queueing new planting orders.'
      : 'Review the planting and any extras in the Work Plan. Only Execute changes the woodland.';

    const box = byId('plant-result');
    const r = state.plantResult && state.plantResult.areaId === state.areaId ? state.plantResult : null;
    box.hidden = !r;
    if (!r) { box.replaceChildren(); return; }
    const queued = new Set([...pendingPlantings(), ...approvedPlantings()].map(o => o.orderId));
    const hasErr = Boolean(r.refused || r.guard || r.unconfirmed);
    const partial = hasErr && r.queued.length > 0;
    box.setAttribute('class', 'drawer-result' + (partial ? ' partial' : hasErr ? ' failed' : ''));
    const parts = [];
    if (partial) {
      parts.push(el('p', { class: 'alert-title' }, 'Stopped at ' + (r.refused ? r.refused.kind : r.guard ? r.guard.kind : r.unconfirmed.kind) +
        ' — earlier pending order(s) remain queued'));
    } else if (hasErr) {
      parts.push(el('p', { class: 'alert-title' }, 'Refused: ' + (r.refused ? r.refused.kind : r.guard ? r.guard.kind : r.unconfirmed.kind) + ' (nothing queued)'));
    } else {
      const count = r.queued.filter(o => queued.has(o.orderId)).length;
      const status = planLocked ? 'Approved' : 'Pending';
      parts.push(el('p', { class: 'alert-title' }, count ? status + ' · ' + plural(count, 'order', 'orders') : 'Removed from the Work Plan'));
    }
    if (r.refused) {
      parts.push(el('p', { 'data-refusal-code': r.refused.code }, r.refused.message));
    }
    if (r.guard) {
      parts.push(el('p', { 'data-refusal-code': r.guard.code }, r.guard.message + ' (HTTP ' + r.guard.status + ')'));
    }
    if (r.unconfirmed) {
      parts.push(el('p', null, 'Unconfirmed outcome — re-read required before further commands.'));
    }
    if (r.queued.length > 0) {
      if (partial) parts.push(el('p', { class: 'small-note' }, 'Already queued (one-click remove below):'));
      parts.push(el('ul', { class: 'partial-list' }, ...r.queued.map((o) => {
        const active = queued.has(o.orderId);
        return el('li', null,
          el('span', null, el('span', { class: 'mono' }, o.orderId), ' · ' + o.kind + (o.speciesId ? ' (' + speciesLabel(o.speciesId) + ')' : '') +
            (active ? '' : ' · removed')),
          active && !planLocked ? el('button', { type: 'button', class: 'small secondary', 'data-planting-remove': o.orderId,
            'aria-label': 'Remove pending order ' + o.orderId }, 'Remove') : null);
      })));
    }
    if (r.unattempted && r.unattempted.length > 0) {
      parts.push(el('p', { class: 'small-note' }, 'Not attempted: ' + r.unattempted.join(', ') + '.'));
    }
    box.replaceChildren(...parts);
  }

  export function renderSpotDrawer() {
    if (state.mapMode !== 'spot') return;
    const d = state.spotDraft && state.spotDraft.areaId === state.areaId ? state.spotDraft : null;
    const planLocked = Boolean(state.view && state.view.approved);
    byId('spot-heading').textContent = d ? areaName(d.areaId) + ' · provisional Spot Clear' : areaName(state.areaId) + ' · place a ~1 m² spot clear';
    byId('spot-coords').textContent = d
      ? 'Provisional Draft (snap OFF · seedling-free 0.564 m ring · zero order queued): X ' + fixed(d.xM, 2) + ' m east, Z ' + fixed(d.zM, 2) + ' m north'
      : 'Click anywhere on the map to place a provisional seedling-free 0.564 m circular preview (snap OFF; zero order sent yet).';
    byId('spot-clear-draft').hidden = !d;
    byId('spot-note').textContent = planLocked
      ? 'The plan is approved, so editing is locked. Cancel the approved plan before queueing new Spot Clear orders.'
      : 'Selective ~1 m² circle (r ≈ 0.564 m, spares natural seedlings). Queues Pending order only; Approve and Execute are separate.';

    const box = byId('spot-result');
    const r = state.spotResult && state.spotResult.areaId === state.areaId ? state.spotResult : null;
    box.hidden = !r;
    if (!r) { box.replaceChildren(); return; }
    const stillPending = new Set(pendingPlantings().map((o) => o.orderId));
    const active = r.order && stillPending.has(r.order.orderId);
    box.setAttribute('class', 'drawer-result' + (r.refused ? ' failed' : ''));
    if (r.refused) {
      box.replaceChildren(
        el('p', { class: 'alert-title' }, 'Refused: Spot Clear'),
        el('p', { 'data-refusal-code': r.refused.code }, r.refused.message));
    } else if (r.order) {
      box.replaceChildren(
        el('p', { class: 'alert-title' }, 'Queued pending SpotClear (not executed)'),
        el('ul', { class: 'partial-list' }, el('li', null,
          el('span', null, el('span', { class: 'mono' }, r.order.orderId), ' · X ' + fixed(r.order.xm, 2) + ', Z ' + fixed(r.order.zm, 2) +
            (active ? '' : ' · removed')),
          active && !planLocked ? el('button', { type: 'button', class: 'small secondary', 'data-planting-remove': r.order.orderId,
            'aria-label': 'Remove pending order ' + r.order.orderId }, 'Remove') : null)));
    }
  }

  // Display bands only, over the engine's 0–0.35 vegetation loss probability.
  function groundCompetition(probability) {
    if (!Number.isFinite(probability)) return 'Not assessed yet';
    return probability < .10 ? 'Low' : probability < .20 ? 'Moderate' : 'High';
  }

  export function renderJuvenileInspector() {
    const j = currentJuvenile();
    if (state.mapMode !== 'tree' || !j) return;
    const label = speciesLabel(j.speciesId);
    const spName = label === j.speciesId ? 'Unknown species' : label;
    byId('pj-area').textContent = areaName(j.areaId);
    byId('pj-id').textContent = j.juvenileId;
    byId('pj-species').textContent = spName;
    const cause = { vegetation: 'ground competition', light: 'low light', browse: 'browsing' }[j.deathCause];
    byId('pj-summary').textContent = j.isActive ? '' : j.promotedTreeId ? 'Promoted to adult tree ' + treeLabel(j.promotedTreeId)
      : 'Died in Year ' + j.deathYear + (cause ? ' · ' + cause : '');
    byId('pj-facts').replaceChildren(
      pair('Species', spName), pair('Height', fixed(j.heightM, 2) + ' m'),
      pair('Age', fixed(j.ageYears, 1) + ' years'), pair('Planted', 'Year ' + j.plantingYear));
    const assessed = j.lastAssessmentYear >= 0;
    // Vegetation deaths precede the year's browse check, so the browse flag may be from an earlier year.
    const browse = !assessed ? 'Not assessed yet' : j.deathCause === 'vegetation' ? 'Not assessed that year'
      : j.lastYearBrowsed ? 'Browsed' : 'Unbrowsed';
    byId('pj-assessment').replaceChildren(pair('Browse status', browse),
      pair('Ground competition', assessed ? groundCompetition(j.lastVegetationLossProbability) : 'Not assessed yet'));

    const shelter = shelterForJuvenile(j);
    const pending = matchingShelterOrder(pendingPlantings(), j);
    const approved = matchingShelterOrder(approvedPlantings(), j);
    const addBtn = byId('pj-shelter-add');
    const remBtn = byId('pj-shelter-remove');
    addBtn.hidden = true;
    remBtn.hidden = true;
    const expired = byId('pj-shelter-expired');
    expired.hidden = !shelter || shelter.isEffective;
    if (!expired.hidden) expired.querySelector('.shelter-state-note').textContent = 'Year ' + shelter.expiryYear;
    byId('pj-shelter-detail').textContent = shelter ? 'First protected season · Year ' + shelter.installedYear : '';
    const status = byId('pj-shelter-state');
    byId('pj-shelter-box').classList.toggle('compact-shelter', state.scenarioOneWoodland);
    const note = byId('pj-shelter-note');
    if (state.scenarioOneWoodland && !pending && !approved && j.isActive) expired.hidden = true;
    if (!j.isActive) {
      status.textContent = 'No longer a sapling';
      note.textContent = 'Only living saplings can receive a shelter.';
    } else if (shelter?.isEffective) {
      status.textContent = state.scenarioOneWoodland ? shelterStatus(shelter) : 'Active · Expires Year ' + shelter.expiryYear;
      note.textContent = 'This shelter protects the sapling from deer browsing.';
    } else if (pending) {
      status.textContent = 'Pending';
      note.textContent = 'Approve and execute the Work Plan to install the shelter.';
      remBtn.hidden = false;
      remBtn.setAttribute('data-pj-remove-order', pending.orderId);
    } else if (approved) {
      status.textContent = 'Approved';
      note.textContent = 'Execute the Work Plan to install the shelter, or cancel the plan to make changes.';
    } else {
      status.textContent = state.scenarioOneWoodland ? shelterStatus(shelter) : 'Unsheltered';
      addBtn.hidden = false;
      note.textContent = state.view?.approved
        ? 'Plan locked. Cancel the approved Work Plan to queue a shelter.'
        : 'A shelter protects this sapling from deer browsing for eight years once installed.';
    }
  }

