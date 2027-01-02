// Woodland stand view and page controls.
// Presentation authority (D-020): this script computes zero forestry, spacing, canopy, light, RD, DBH->radius or pruning rules.
// Every value comes from the server's atomic composite view/stage4/ecology/cell payload.
// S0c provenance: main.js [L5] — sections 7, 15, 17b(wire), 17b(bootstrap) from multi.js
import { RACK_MIDPOINT, oakProgress, rack1HalfOf } from './tutorial/checks.js';
import { initWalk } from './walk.js';
import { announce, applyPayload, buildAlertItems, call, clearAlert, currentFence, dismissAlert, ensureScenarioTwo, readOnlyPost, recoveryFor, refreshMultiStandFrame, refusedByLock, renderAlertStrip, renderCommandGate, rereadButton, run, showAlert, showBudgetExceeded, showGuardRefusal, showLockAlert, showRefusal } from './api.js';
import { candidateCacheFrom, chooseTabCycleSource, classifyFocus, firstCandidatePick, guidedCropCandidates, isPaneSwitchKey, keepsTabForTyping, mapWorkspaceOwnsTab, nextFocusPane, orderSpatially, paneTabWrapIndex, rackTabCycle, screenXKeyM, settleWithin, shouldHandleTab, stepThrough } from './candidate-cycling.js';
import { togglePlannedShelter, discardForSkip, advanceYearLabel, askRackChoice, returnApprovedPlanToDraft, onBatchPruneQueue, onHabitat, onHabitatFellConfirmed, setSalvage, onAdd, onAddReference, onAdvance, onApprove, onCancelApproved, onCellClearAdd, onCrop, onEconomyToggleConfirmed, executeApprovedPlan, onPjShelterAdd, onPlantQueue, onPruneAdd, onSetFellingDisposition, onSetOrderExecutor, onSpotQueue, openDialog, openEconomyToggleDialog, removeClear, removePending, restorePendingFell, returnRackOrders, removePlanting, removePrune, reread, returnFocus, sendAdvance, sendCropMark, sendHabitatMark } from './commands.js';
import { CHOICES_RESET_BY_LOAD_TEXT, askLoad, askRecover, initCheckpoints, choicesResetByLoad, endChoicesResetByLoad, onLoadConfirmed, onRecoverConfirmed, onSave, openSaves, updateSaveControls } from './dialogs/saves.js';
import { forgetSurveyFile, openSurveyUpload, wireSurveyUpload } from './dialogs/survey-upload.js';
import { openInspectionDialog, renderInspection, restoreInspection, wireInspection } from './dialogs/woodland-inspection.js';
import { createStarterWoodland, onWoodlandCancelDiscard, onWoodlandConfirmDiscard, onWoodlandCreate, onWoodlandFieldChanged, openDemo1Builder, openWoodlandDialog } from './dialogs/woodland.js';
import { closeExplain, el, explainTriggerNode, fill, fixed, initExplainPopover, isExplainOpen, label, pair, plural, svg } from './dom.js';
import { topicForExplanation, topicForSpecies } from './encyclopedia/discovery.js';
import { closeEncyclopedia, initEncyclopedia, isEncyclopediaOpen, openEncyclopedia } from './encyclopedia/panel.js';
import { ENCYCLOPEDIA_TEXT } from './encyclopedia/topics.js';
import { MAP_CAMERA_COMMANDS, MAP_INTENT_KINDS, assertMapRenderer, createMapFrame, createMapSelection, elevationOf } from './map/contract.js';
import { renderMinimap } from './map/minimap.js';
import { initSymbolArt, renderMapKey, setMapKeyExpanded } from './map/map-key.js';
import { wireBackdrop } from './map/backdrop.js';
import { createView25dRenderer, prefetchBasePacks } from './map/view25d/adapter.js';
import { DEFAULT_GHOST_STRENGTH, DEFAULT_LIGHT_MODE, LIGHT_MODES, STAND_INSPECTION_RING_LEGEND, buildTurntableModel, cameraKeyStep, contextCaveat, ghostOpacityOffsetOf } from './map/view25d/turntable.js';
import { dismissSquare, leavePlant, openActions, plantHover, squareClick, squareToolsAvailable, wireSquares } from './modes/square-tools.js';
import { pinPoint, toggleCellPin, inspectCellAtPoint, renderCellInspector, renderJuvenileInspector, renderPlantDrawer, renderSpotDrawer, setLens, setMapMode, setOverlay } from './modes/interactive.js';
import { CROP_GATE_TEXT, clearCompetition, clearDraft, competitionTag, competitorCropGateActive, competitorTag, onBatchResultClick, reconcileDrafts, refreshCompetition, renderBatchResult, renderCompetition, renderReasonPicker, resetReasonPicker, toggleDraft } from './panels/fell-draft.js';
import { renderInspector, renderLensSlots, renderOverlap, renderPruneGate } from './panels/inspector.js';
import { resumeSkip, skipStopped, cancelPendingSkip, closeHistoryDrawer, confirmPendingSkip, loadHistoryIndex, loadHistoryYear, onSkipReview, openHistoryDrawer, refreshReviewPreview, refreshStructure, renderHistoryDrawer, renderSkipControl, renderSkipSummary, renderStructure, showHistoryOverview } from './panels/time-history.js';
import { extendKeepsSelection, showExtendSelection, closeCompareAfterHalf, renderPlanCompare, renderQuickMark, toggleQuickMark, previewQuickMark, stageQuickMark, dismissExtendTreatment, executorForOrder, extendTreatmentHighlights, onExtendSourceChange, onExtendAccept, onExtendTargetChange, extendInspection, planCompareHighlights, togglePlanCompare, renderRack, renderExtendTreatment, extendTreatmentAvailable, requestExtendPreview, navigatorSnapshot, onPaneChange, planWorkCount, renderDetails, renderHistory, renderMapControls, renderNavigator, renderPaneButtons, renderPlan, renderPlanMetrics, renderBatchPrune, renderReceipt, renderTable, showPane, stemDispositionInfo, syncPlanOverlay, workTotals } from './panels/work-plan.js';
import { decorateControls, lessonById } from './tutorial/curriculum.js';
import { extractionRackFrame, onExtractionRackPaneChange, renderExtractionRack, startScenarioTwo, wireExtractionRack } from './panels/extraction-rack.js';
import { initIntro } from './intro/intro.js';
import { ensureBundledFonts } from './intro/intro.js';
import { openingReadSettled } from './intro/intro.js';
import { hideLoadingScreen, loadingScreenShown, showLoadingScreen } from './intro/intro.js';
import { useQuoteBank } from './intro/intro.js';
import { FORESTRY_QUOTES } from './forestry-quotes.js';
import { beginScenarioOne, chooseOpening, chooseScenarioOne, flushTutorialPanels, initTutorial, scenarioWalkLesson, scenarioWalkStage, openingWalkPending, restartScenarioOne, resumePausedStageFour, scenarioOneBeginDiscard, scenarioOneMenuState, scenarioOneUnderWay, settleStaleScenarioOne, sendFromWoodlandDialog, starterNeedsPlayer, tutorialAfterRender, tutorialDiscoveryState, tutorialEscape, tutorialRack1Half } from './tutorial/runner.js';
import { BRIGHTNESS, BRIGHTNESS_STORAGE_KEY, INSPECT_CONTRAST, INSPECT_CONTRAST_STORAGE_KEY, applyBrightness, brightnessText, rightClickMarkKind, displaySettings, inspectContrastText, readAutoSwitchToFell, saveAutoSwitchToFell, saveSetting } from './store.js';
import { cellName, clearGroundPin, readGroundPin, whenIdle, DEFAULT_REASON, isRackOrderReason, rootKey, isScenarioOneReplica, treeLabel, treeIdFromLabel, rackIndex, rackName, rackText, approvedSalvage, pendingSalvage, FOREST_MAKER_MIX_NAMES, READINGS_UNAVAILABLE, CHIPS, LENSES, LENS_IDS, SHORTCUTS, SPOT_PREVIEW_RADIUS_M, allAreas, approvedClears, approvedPlantings, approvedPrunes, areaName, areaOfTree, areaView, birchAlderEcology, blockedReason, byId, compactCellsFor, currentArea, currentJuvenile, currentLens, currentReport, deadwoodIsActive, deadwoodLifecycle, deadwoodOfTree, deadwoodStageIndex, draftOf, draftTotal, ecoArea, groundCell, hooks, isEconomyEnabled, isHabitatTree, isMultiLaneStand, itemOf, juvenileById, lightPaint, livingIn, markUndoStep, maxAdjacentLanes, nextCandidateRings, opacityText, toggledCandidateFilter, candidateTabTakesFocus, ordersIn, overviewArea, pct, pendingClears, pendingPlantings, pendingPrunes, popMarkUndo, recordMarkUndo, pruneStatusOf, readoutState, referenceIn, s4Area, sceneOf, scotsPineEcology, selectedId, shortcutAction, speciesLabel, speciesOf, state, treeIn, visibleLaneIds, visibleLensIds, isDemo1Scope, isScenarioTwoWoodland, DEMO1_BUILDER_TESTING_UNLOCK, builderUnlockState, hasSessionBuilderUnlockParam, STAND_INSPECTION_ENABLED, isPageZoomKey, isPageZoomWheel, quitDecision } from './store.js';

  // The loading screen's forestry quote, before anything else (intro/intro.js).
  useQuoteBank(FORESTRY_QUOTES);
  const mapRenderer = assertMapRenderer(createView25dRenderer());
  let backdrop; // Controls are wired during page startup, independently of stand mounting.
  let standViewStarted = false;
  let standViewAvailable = false;
  let cameraSessionId = null;
  // Floating panels call this to reframe the stand when their screen space changes.
  let requestReframe = () => {};

  function showStandViewUnavailable(contextLost) {
    const restoreFocus = endCropInspectionUi() || byId('view25d-host').contains(document.activeElement);
    standViewAvailable = false;
    backdrop?.standUnavailable();
    mapRenderer.destroy();
    syncCropInspectButton();
    renderMapControls(mapRenderer.getCameraState());
    byId('zoom-fit').disabled = true;
    const notice = byId('view25d-notice');
    notice.textContent = (contextLost ? 'The woodland stand lost its graphics connection. ' : '') +
      'WebGL2 is required to display the woodland stand. Reload this page to try again.';
    notice.hidden = false;
    if (restoreFocus) notice.focus();
  }

  function startStandView(initialFrame) {
    standViewStarted = true;
    const host = byId('view25d-host');
    host.hidden = false;
    try {
      mapRenderer.mount(host, {
        onIntent: handleMapIntent,
        onCameraMove: dismissSquare,
        onSquareClick: squareClick,
        onPlantHover: plantHover,
        onPlantLeave: leavePlant,
        onQuickMark: handleQuickMark,
        // Wave 2: a stationary middle click on a tree opens the Stand Inspection on it (handleInspectTreeRequest).
        onInspectTree: (request) => { handleInspectTreeRequest(request).catch(() => {}); },
        initialFrame,
        onContextLost: () => showStandViewUnavailable(true),
        onPreparing: onStandPreparing,
        onCandidateFrame: scheduleCandidateClearance,
      });
      standViewAvailable = true;
    } catch {
      showStandViewUnavailable(false);
    }
  }

  // ---- Crop Tree inspection inside the 2.5D stand view (display only) -----------------------------------------------------
  // Inspect the selected Crop Tree and its engine-ranked competitors inside the stand. Wave 2 (2026-12-11, owner): the Stand
  // Inspection is an inspection camera state, not a modal lock. Every panel, button and page shortcut stays live while it is open
  // (Add to Fell plan, Crop Tree marking, competitor ticks and the rest); Esc, Close or any camera move away ends it at once,
  // with no glide back and no second press. I, or a middle click on a tree, opens it (or moves it to another Crop Tree).
  let cropInspection = null; // selected tree and its latest competition report while inspection is open
  // Inspection floor light ('off' | 'map' | 'shafts'), chosen in the Overlays menu. A view preference held here (never in the
  // store or the save): the next inspection opens with it, and an open inspection takes a change at once.
  let inspectFloorLight = DEFAULT_LIGHT_MODE;

  // The camera can frame a living tree while its competition report loads.
  function cropInspectTarget() {
    const areaId = state.areaId;
    const treeId = selectedId();
    if (state.mapMode !== 'tree' || state.selectedJuvenile || !livingIn(areaId, treeId)) return null;
    const item = itemOf(areaId, treeId);
    const tree = treeIn(areaId, treeId);
    if (!item || !(tree.heightM > 0) || !(item.radiusM > 0)) return null;
    const report = currentReport();
    return { areaId, treeId, item, report: report?.targetTreeId === treeId ? report : null };
  }

  function isCropInspectionOpen() {
    return Boolean(cropInspection);
  }

  function syncCropInspectButton() {
    const button = byId('crop-inspect-open');
    if (!button) return;
    const target = cropInspectTarget();
    button.hidden = !STAND_INSPECTION_ENABLED || !standViewAvailable || !target || Boolean(cropInspection);
    if (target) button.setAttribute('aria-label', 'Inspect tree ' + treeLabel(target.treeId) + ' in the stand');
  }

  // Display inputs only, one entry per rack of the woodland, active rack first: { areaId, label, items }. Only the racks the
  // stand view actually draws give items (the frame items the map uses), because the inspection keeps and redraws the stand's
  // own trees: footprints from a rack the stand does not draw would have no tree above them. A rack the stand does not draw
  // gives no items, and the model then reports the context as incomplete (the controls say so). This never fetches and never
  // changes which racks the stand shows. Racks share one world position frame, so a neighbour across a drawn rack line is
  // still a neighbour. Plus the engine report's topFive entries, unchanged and in engine order.
  function cropInspectFrameData(target, frame = buildMapFrame()) {
    const racks = [];
    if (frame.activeArea && frame.activeArea.areaId === target.areaId) {
      const drawn = Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0 ? frame.visibleAreas : [frame.activeArea];
      const built = new Map(drawn.map((a) => [a.areaId, a]));
      const active = built.get(target.areaId) || frame.activeArea;
      racks.push({ areaId: target.areaId, label: rackName(target.areaId), items: active.items });
      for (const area of allAreas()) {
        if (area.areaId === target.areaId) continue;
        const rack = built.get(area.areaId) || null;
        racks.push({ areaId: area.areaId, label: rackName(area.areaId), items: rack ? rack.items : [] });
      }
    }
    return { racks, competition: target.report };
  }

  // False only while an open inspection has no engine floor-light cells to draw (the renderer says so). Outside an inspection
  // the choice is just the preference for the next one, so it stays available.
  function inspectLightAvailable() {
    if (!cropInspection || typeof mapRenderer.getCropInspectionState !== 'function') return true;
    const st = mapRenderer.getCropInspectionState();
    return !(st && st.active && st.lightAvailable === false);
  }

  // The Overlays menu's floor-light radio buttons show the current choice. With no light data for the inspected stand, Light
  // Map and Light + Sun Shafts are disabled (Off shows as chosen, the preference itself is kept) and a short note says why;
  // they come back as soon as light data is there again.
  function renderInspectLightChoices() {
    const available = inspectLightAvailable();
    let offChoice = null;
    let lostFocus = false;
    for (const choice of document.querySelectorAll('[data-inspect-light]')) {
      const value = choice.getAttribute('data-inspect-light');
      if (value === 'off') offChoice = choice;
      choice.setAttribute('aria-checked', String(available ? value === inspectFloorLight : value === 'off'));
      const disabled = !available && value !== 'off';
      if (disabled && document.activeElement === choice) lostFocus = true;
      choice.disabled = disabled;
      choice.title = disabled ? 'No light data for this stand' : '';
    }
    const note = byId('inspect-light-note');
    if (note) note.hidden = available;
    if (lostFocus && offChoice) offChoice.focus(); // a choice that just went disabled never drops focus to the page
  }

  function setInspectFloorLight(mode) {
    if (!LIGHT_MODES.includes(mode)) return;
    inspectFloorLight = mode;
    renderInspectLightChoices();
    if (cropInspection && typeof mapRenderer.setCropInspectionLight === 'function') mapRenderer.setCropInspectionLight(mode);
  }

  const INSPECT_NOT_DRAWN = Object.freeze({
    'not-in-rack': 'is not on a loaded rack',
    'not-living': 'is no longer standing',
    'no-recorded-size': 'has no recorded size',
  });

  // Subject and counts. The ranked competitor list itself stays in the right-hand panel; this line says only what the stand
  // camera cannot show ("Competitor 4 (R1-020) has no recorded size, so it is not drawn.").
  function fillCropInspectBar(model) {
    const subject = model.crop.isCrop ? 'Crop Tree' : model.crop.isHabitat ? 'Habitat Tree' : 'tree';
    byId('crop-inspect-subject').textContent = subject + ' ' + model.crop.label + (model.crop.speciesLabel ? ' · ' + model.crop.speciesLabel : '');
    const n = model.counts;
    const parts = ['Within ' + model.neighbourRadiusM + ' m of the inspected tree are ' +
      plural(n.neighbours, 'near neighbour', 'near neighbours') + ' and ' +
      plural(n.stumps, 'stump felled in an earlier thinning', 'stumps felled in earlier thinnings') + '.'];
    for (const c of model.competitorsNotDrawn) {
      parts.push('Competitor ' + c.rank + ' (' + (c.label || treeLabel(c.treeId)) + ') ' + (INSPECT_NOT_DRAWN[c.reason] || 'cannot be drawn') + ', so it is not drawn.');
    }
    if (n.skippedMissingSize > 0) {
      parts.push(plural(n.skippedMissingSize, 'tree has', 'trees have') + ' no recorded size and ' + (n.skippedMissingSize === 1 ? 'is' : 'are') + ' not drawn.');
    }
    byId('crop-inspect-counts').textContent = parts.join(' ');
    const caveat = contextCaveat(model);
    byId('crop-inspect-context').textContent = caveat || '';
    byId('crop-inspect-context').hidden = !caveat;
  }

  function renderInspectionRingKey(keys) {
    const bar = byId('crop-inspect-bar');
    let key = byId('stand-inspection-ring-key');
    if (!key) {
      key = el('ul', { id: 'stand-inspection-ring-key', class: 'ov-pill inspection-ring-key', 'aria-label': 'Ground ring colours' });
      bar.insertBefore(key, byId('crop-inspect-context'));
    }
    const items = STAND_INSPECTION_RING_LEGEND.filter((entry) => keys.includes(entry.key));
    key.replaceChildren(...items.map(({ key, label, colour, dashed }) => {
      const icon = svg('svg', { viewBox: '0 0 12 12', 'aria-hidden': 'true' });
      icon.append(svg('circle', { cx: 6, cy: 6, r: 4.5, fill: 'none', stroke: colour, 'stroke-width': 1.5,
        'stroke-dasharray': dashed ? '3 2' : null }));
      if (key === 'crop') icon.append(svg('circle', { cx: 6, cy: 6, r: 2.5, fill: 'none', stroke: colour }));
      return el('li', null, icon, label);
    }));
  }

  function reducedMotionPreferred() {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  // How far the floating pills and the right-hand panel reach into the map (CSS px from each edge of the map pane), so the
  // stand view frames the Crop Tree in the part of the map left uncovered. Layout reading only.
  function cropInspectInsets() {
    const pane = byId('map-pane');
    if (!pane) return null;
    const p = pane.getBoundingClientRect();
    const rectOf = (el) => (el && !el.hidden && el.getClientRects().length > 0 ? el.getBoundingClientRect() : null);
    const bar = rectOf(byId('crop-inspect-bar'));
    const side = rectOf(byId('side'));
    const foot = rectOf(pane.querySelector(':scope > .ov-foot'));
    const gap = 8;
    return {
      top: bar ? bar.bottom - p.top + gap : 0,
      right: side && side.left < p.right && side.right > p.left ? p.right - side.left + gap : 0,
      bottom: foot ? p.bottom - foot.top + gap : 0,
      left: 0,
    };
  }


  // Only spread resets on open. The other controls keep their values for this page.
  function branchDisplay() {
    return {
      blowUp: byId('branch-spread').valueAsNumber,
      showStumps: byId('branch-stumps').checked,
      stumpHeightM: byId('branch-height').valueAsNumber,
      crownRings: byId('branch-rings').checked,
      cropOverlay: Boolean(state.candidateFilter.crop && !state.extendTreatment?.open),
    };
  }

  function inspectionModel(target, frame) {
    return buildTurntableModel(cropInspectFrameData(target, frame), target.treeId,
      { neighbourRadiusM: byId('branch-radius').valueAsNumber });
  }

  function updateBranchLabels() {
    for (const id of ['branch-spread', 'branch-radius', 'branch-height']) {
      const field = byId(id);
      const text = id === 'branch-spread' ? Number(field.value).toFixed(1) + '×' : field.value + ' m';
      byId(id + '-value').value = text;
      field.setAttribute('aria-valuetext', text);
    }
    for (const kind of ['crop', 'habitat']) byId('branch-' + kind).setAttribute('aria-pressed', String(state.candidateFilter[kind]));
  }

  function openCropInspection(target) {
    byId('branch-spread').value = '1';
    updateBranchLabels();
    const model = inspectionModel(target);
    if (!model) {
      announce('This tree has no recorded size or position to frame in the stand.');
      return false;
    }
    const ins = { ...target, display: branchDisplay(), radius: model.neighbourRadiusM };
    const bar = byId('crop-inspect-bar');
    fillCropInspectBar(model);
    bar.hidden = false;
    const opened = mapRenderer.openCropInspection({
      model,
      ...ins.display,
      ghostStrength: DEFAULT_GHOST_STRENGTH,
      ghostOffset: ghostOpacityOffsetOf(displaySettings.inspectContrast),
      lightMode: inspectFloorLight,
      reducedMotion: reducedMotionPreferred(),
      viewInsets: cropInspectInsets(),
      onRingKeys: renderInspectionRingKey,
      onEnd: (result) => onCropInspectionEnded(ins, result),
    });
    if (!opened) {
      bar.hidden = true;
      announce('The stand inspection could not start.');
      return false;
    }
    cropInspection = ins;
    state.standInspection = { open: true, areaId: ins.areaId, treeId: ins.treeId, opens: (state.standInspection?.opens || 0) + 1 };
    ensureCandidates().catch(() => {});
    focusMapViewport();
    syncCropInspectButton();
    renderInspectLightChoices();
    announce('Inspecting ' + byId('crop-inspect-subject').textContent + '. Press Esc or Close to return to the Stand Map.');
    refreshTutorialAfterInspection();
    return true;
  }

  // The tutorial reads whether the inspection is open (checks.js standInspectionOpened); give it a render to notice.
  function refreshTutorialAfterInspection() {
    if (state.view && state.woodlandChosen) {
      tutorialAfterRender(state);
      syncTutorialDock();
    }
  }

  // Hides the controls (the renderer has already put the stand back, or has gone away). Returns the ended inspection.
  function endCropInspectionUi() {
    const ins = cropInspection;
    if (!ins) return null;
    cropInspection = null;
    state.standInspection = { ...(state.standInspection || { opens: 0 }), open: false, areaId: null, treeId: null };
    const focusWasInBar = byId('crop-inspect-bar').contains(document.activeElement) ||
      byId('branch-controls').contains(document.activeElement);
    byId('crop-inspect-bar').hidden = true;
    syncCropInspectButton();
    renderInspectLightChoices();
    if (focusWasInBar) focusAfterInspection();
    return ins;
  }

  // Focus that was on the inspection's Close (now hidden) goes to the panel's opener when it is shown, else to the map, so
  // the next key still reaches the page and never the document body.
  function focusAfterInspection() {
    const opener = byId('crop-inspect-open');
    if (opener && !opener.hidden) opener.focus();
    else focusMapViewport();
  }

  // Called by the renderer when it ended the inspection itself (a camera button, the racks shown changed, teardown). A close
  // the page asked for has already freed the page (closeCropInspection), so this then finds nothing to do.
  function onCropInspectionEnded(ins, { reason }) {
    if (cropInspection !== ins) return;
    endCropInspectionUi();
    syncOverheadAfterInspection();
    if (reason === 'stand-changed') announce('The racks shown changed, so the inspection closed. Back to the Stand Map.');
    else if (reason !== 'destroyed') announce('Inspection closed. Back to the Stand Map.');
    refreshTutorialAfterInspection();
  }

  // The camera after the inspection may be straight overhead or angled; the Overhead button follows it.
  function syncOverheadAfterInspection() {
    const camera = mapRenderer.getCameraState();
    if (camera) state.overheadView = camera.overhead;
    renderOverheadButton();
  }

  // Esc, Close, or a different tree selected: back to the stand view at once (no glide back, so nothing waits for a second
  // press). options.quiet: no announcement (the caller says what happens next).
  function closeCropInspection(options) {
    const ins = cropInspection;
    if (!ins) return;
    const o = options && typeof options === 'object' ? options : {};
    mapRenderer.closeCropInspection({ immediate: true, reason: o.reason || 'closed' });
    endCropInspectionUi();
    syncOverheadAfterInspection();
    if (!o.quiet) announce('Inspection closed. Back to the Stand Map.');
    refreshTutorialAfterInspection();
  }

  // I, the Tree Inspector button and middle-click all open the same view.
  function openOrFocusStandInspection() {
    if (!STAND_INSPECTION_ENABLED) return false; // hidden for this build (store.js)
    if (!standViewAvailable) {
      announce('The Stand Inspection needs the Stand Map, which is not available here.');
      return false;
    }
    const target = cropInspectTarget();
    if (!target) {
      announce('Select a living tree to inspect it in the stand.');
      return false;
    }
    if (cropInspection) syncCropInspectionToSelection();
    return Boolean(cropInspection) || openCropInspection(target);
  }

  // I: open the Stand Inspection on the selected tree, or close the open one (playtest controls pass: I and a middle click
  // are one toggle).
  function toggleStandInspection() {
    if (cropInspection) {
      closeCropInspection();
      return true;
    }
    return openOrFocusStandInspection();
  }

  // A middle click on the stand (adapter middleInspectAt): the same toggle as I. With an inspection open it closes it; on a
  // tree it selects that tree if needed and opens the inspection there; on open ground it inspects the selected tree.
  async function handleInspectTreeRequest(request) {
    if (!STAND_INSPECTION_ENABLED) return; // hidden for this build: a middle click does nothing
    if (!request || !state.woodlandChosen || !state.view) return;
    if (state.inspection || state.mapMode !== 'tree' || isEncyclopediaOpen() || isStartMenuOpen() || document.querySelector('dialog[open]')) return;
    if (request.inspecting || cropInspection) {
      closeCropInspection();
      return;
    }
    if (state.batch || state.queueRunning) { waitForBatch(); return; }
    if (state.busy || refusedByLock('Stand Inspection')) return;
    if (!request.areaId || !request.treeId) {
      openOrFocusStandInspection(); // open ground with nothing selected: says "Select a living tree…"
      return;
    }
    if (request.areaId !== state.areaId || request.treeId !== selectedId() || state.selectedJuvenile) {
      state.overlap = null;
      if (isMultiLaneStand() && !areaView(request.areaId)) await showArea(request.areaId, { keepCamera: true });
      chooseTree(request.areaId, request.treeId, false);
    }
    if (request.areaId === state.areaId && request.treeId === selectedId()) openOrFocusStandInspection();
  }

  // Follow a new living selection in the same rack. A late competition read adds the ranks without moving the camera.
  function syncCropInspectionToSelection(frame) {
    const ins = cropInspection;
    if (!ins) return;
    const target = cropInspectTarget();
    if (!target || target.areaId !== ins.areaId) {
      closeCropInspection({ quiet: true, reason: 'selection' });
      return;
    }
    const moved = ins.treeId !== target.treeId;
    if (!moved && !target.report) target.report = ins.report; // keep the current ranks during a re-read
    const display = branchDisplay();
    const radius = byId('branch-radius').valueAsNumber;
    if (!moved && ins.report === target.report && ins.item === target.item &&
        ins.radius === radius && Object.keys(display).every(key => ins.display[key] === display[key])) return;
    const model = inspectionModel(target, frame);
    if (!model || !mapRenderer.retargetCropInspection(model, moved, display)) {
      closeCropInspection({ quiet: true, reason: 'selection' });
      return;
    }
    Object.assign(ins, target, { display, radius });
    Object.assign(state.standInspection, { areaId: ins.areaId, treeId: ins.treeId });
    fillCropInspectBar(model);
    renderInspectLightChoices();
  }

  // The only keys the open inspection takes for itself: Esc (an open Overlays card or other floating menu closes first, then
  // the inspection) and the arrow keys, which orbit round the Crop Tree unless the focused control uses them. Everything
  // else, + / - included (they press the zoom buttons, which zoom the inspection), goes through the page's normal key map.
  // Returns true when the key was used here.
  function cropInspectionKeyHandled(event) {
    if (!isCropInspectionOpen() || event.ctrlKey || event.metaKey || event.altKey) return false;
    if (document.querySelector('dialog[open]')) return false;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (closeFloatingMenus()) return true;
      if (isExplainOpen()) { closeExplain(true); return true; }
      closeCropInspection();
      return true;
    }
    if (!/^Arrow(Up|Down|Left|Right)$/.test(event.key) || isTypingContext(event.target) || arrowKeyBelongsToFocus(event.target)) return false;
    if (!cameraKeyStep(event.key, event)) return false;
    event.preventDefault();
    mapRenderer.stepCropInspectionCamera(event.key, event);
    return true;
  }

  function wireCropInspection() {
    const controls = byId('branch-controls');
    let pending = null;
    function refresh() {
      updateBranchLabels();
      // Coalesce slider events. A fresh layer keeps the pose and disposes the previous meshes.
      if (pending !== null) return;
      pending = requestAnimationFrame(() => {
        pending = null;
        syncCropInspectionToSelection();
      });
    }
    controls.addEventListener('input', event => {
      if (event.target.id === 'branch-height') byId('branch-stumps').checked = true;
      refresh();
    });
    for (const [id, height] of [['branch-ground', 0], ['branch-metre', 1]]) {
      byId(id).addEventListener('click', () => {
        byId('branch-height').value = height;
        byId('branch-stumps').checked = true;
        refresh();
      });
    }
    for (const kind of ['crop', 'habitat']) byId('branch-' + kind).addEventListener('click', () => onCandidateToggle(kind));
    byId('crop-inspect-open').addEventListener('click', () => { openOrFocusStandInspection(); });
    byId('crop-inspect-close').addEventListener('click', () => closeCropInspection());
    // Overlays > Stand inspection: floor light (Off / Light Map / Light + Sun Shafts).
    byId('inspect-light-choices').addEventListener('click', (event) => {
      const choice = event.target.closest('[data-inspect-light]');
      if (choice) setInspectFloorLight(choice.getAttribute('data-inspect-light'));
    });
    renderInspectLightChoices();
  }

  // ---- MapFrame assembly (SPEC-multi-2d-renderer-seam-v1-V1 F-1/F-2) --------------------------------------------------
  // main.js owns all store reads/writes and pre-computes every selector output into a frozen MapFrame value.
  // The renderer draws strictly from MapFrame without importing store.js or mutating shared application state.
  const LIGHT_RAMP_SAMPLES = [0, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 1];
  const LIGHT_RAMP_STOPS = Object.freeze(LIGHT_RAMP_SAMPLES.map((value) => {
    const paint = lightPaint(value);
    return Object.freeze({
      value,
      colour: paint ? paint.colour : '#7f3b4a',
      opacity: paint ? paint.opacity : 0,
    });
  }));
  const NO_STEM_LIFE = Object.freeze({ posture: 'None', stage: 'None' });
  let mapSceneRevision = 0;
  let lastMapSceneDeps = null;

  function nextMapSceneRevision(deps) {
    if (!lastMapSceneDeps || lastMapSceneDeps.length !== deps.length || deps.some((v, i) => v !== lastMapSceneDeps[i])) {
      mapSceneRevision += 1;
      lastMapSceneDeps = deps;
    }
    return mapSceneRevision;
  }

  function currentMoistureSite() {
    const sp = scotsPineEcology();
    const ba = birchAlderEcology();
    if (sp && sp.site.mode === 'CustomGrid') return null;
    if (ba && ba.site.mode === 'CustomGrid') return null;
    return sp && sp.site.mode !== 'Whole' ? sp.site : ba && ba.site.mode !== 'Whole' ? ba.site : null;
  }

  function buildLegendFrame() {
    const lens = currentLens();
    const dl = deadwoodLifecycle();
    const sp = scotsPineEcology();
    const ba = birchAlderEcology();
    const birch = ba ? ba.species.find((s) => s.speciesId === 'downy-birch') : null;
    const alder = ba ? ba.species.find((s) => s.speciesId === 'common-alder') : null;
    // Slice 3: a hidden Soil Moisture overlay takes its zones out of the lens key as well.
    const keys = lens.legendKeys.filter((key) => !(state.moistureHidden && key === 'moisture-zones'));
    if (lens.id === 'harvesting' && state.stage4?.jayWindstorms?.exposure) keys.push('fallen-log');
    if (dl && (lens.id === 'woodland' || lens.id === 'harvesting')) {
      for (const key of ['standing-dead', 'fallen-log']) if (!keys.includes(key)) keys.push(key);
    }
    // Unified Woodland View: stem-detail chips join the Woodland key only while they are on the map (selected tree and its
    // ranked competitors, prune orders, candidate rings), so the always-shown key stays short.
    if (lens.id === 'woodland') {
      const contextual = [];
      if (selectedId()) contextual.push('selected');
      if (currentReport()) contextual.push('reference');
      if ((pendingPrunes() || []).length > 0 || (approvedPrunes() || []).length > 0) contextual.push('prune');
      if (state.candidateFilter?.crop) contextual.push('crop-candidate');
      if (state.candidateFilter?.habitat) contextual.push('habitat-candidate');
      for (const key of contextual) if (!keys.includes(key)) keys.push(key);
    }
    if (state.overlay === 'seedlings' && !keys.includes('seedlings')) keys.unshift('seedlings');
    if (state.overlay === 'undergrowth' && !keys.includes('clear-undergrowth')) keys.push('clear-undergrowth');
    if (state.overlay === 'undergrowth' && !keys.includes('undergrowth')) keys.unshift('undergrowth');
    const customMoistureClasses = [...new Set((state.view?.areas || []).flatMap((a) => a.moistureCells || []).map((c) => c.moistureClass))];
    return Object.freeze({
      lensId: lens.id,
      lensLabel: lens.label,
      compactKeys: Object.freeze(keys),
      deadwood: dl ? Object.freeze({ standingLabel: dl.postureLabels.Standing, fallenLabel: dl.postureLabels.Fallen }) : null,
      hasPine: Boolean(sp && (sp.livingPineAdults > 0 || sp.activePlantedPine > 0 || sp.recruits.length > 0)),
      hasPineRecruits: Boolean(sp && sp.recruits.length > 0),
      dryRidgeMoistSlopeLabel: sp && sp.site.mode === 'DryRidgeMoistSlope' ? sp.site.wholeStandLabel : null,
      hasBirch: Boolean(birch && (birch.livingAdults > 0 || birch.activePlanted > 0 || birch.activeRecruits > 0)),
      hasAlder: Boolean(alder && (alder.livingAdults > 0 || alder.activePlanted > 0 || alder.activeRecruits > 0)),
      hasNativeRecruits: Boolean((birch && birch.activeRecruits > 0) || (alder && alder.activeRecruits > 0)),
      wetValleySlopeLabel: ba && ba.site.mode === 'WetValleyAndSlope' ? ba.site.wholeStandLabel : null,
      customMoistureClasses: Object.freeze(customMoistureClasses),
    });
  }

  function buildMapStatusText(reference, draftCount) {
    const view = state.view;
    if (!view) return '';
    if (squareToolsAvailable() && state.mapMode === 'cell') return 'Inspect Cell · Right-click or Shift+F10 for planting and pin actions · Esc to exit';
    if (squareToolsAvailable() && state.mapMode === 'plant') return 'Plant · Click to preview · Hover or right-click for light · Esc to exit';
    if (state.mapMode === 'cell') return 'Inspect Cell mode: click any 2.5 m cell inside the rack · Esc turns it off (draft Fell ticks kept)';
    if (state.mapMode === 'plant') return 'Plant · Click the map to preview a point · Esc turns it off';
    if (state.mapMode === 'spot') return 'Spot Clear mode (snap OFF): click map for seedling-free 0.564 m Draft preview · Esc turns it off (draft Fell ticks kept)';
    if (state.batch) return 'Adding ' + (state.batch.confirmed.length + 1) + ' of ' + state.batch.ids.length + ' to the Fell plan…';
    if (state.queueRunning) return state.queueLabel || 'Queueing planting Work Plan orders in sequence…';
    if (view.approved) {
      const summary = workTotals(view.approved.orders.length, approvedPrunes().length, approvedClears().length, approvedPlantings());
      return summary + ' approved · nothing executed yet';
    }
    const pj = currentJuvenile();
    if (pj) return 'Sapling ' + pj.juvenileId + ' · ' + speciesLabel(pj.speciesId);
    if (reference) return 'Reference ' + treeLabel(reference) + ' · ' + plural(draftCount, 'draft choice', 'draft choices');
    return '';
  }

  function buildAreaFrame(area, ctx) {
    const aid = area.areaId;
    const s4 = s4Area(aid);
    const dl = ctx.dl;
    const compact = (s4 && (state.overlay === 'undergrowth' || state.overlay === 'seedlings' || state.ecology))
      ? compactCellsFor(aid)
      : null;

    // CCF-2D-UI-REDESIGN R14: recorded stem readings for deadwood geometry (felled stumps, snags, fallen stems). dbhCm / 100 is
    // a display unit conversion to metres; no forestry rule is applied. Only dead trees need them, so the lookup is built lazily.
    let treesById = null;
    const recordedTree = (treeId) => {
      if (!treesById) {
        const loaded = areaView(aid);
        treesById = new Map(loaded && Array.isArray(loaded.trees) ? loaded.trees.map((t) => [t.treeId, t]) : []);
      }
      return treesById.get(treeId) || null;
    };
    const stemDiameterOf = (tree) => (tree && typeof tree.dbhCm === 'number' && tree.dbhCm > 0 ? tree.dbhCm / 100 : null);
    // 2.5D Stand View: world position, size and crown base of every tree (living or dead) for the angled renderer.
    const treeById = new Map((area.trees || []).map((t) => [t.treeId, t]));
    const s4TreeById = new Map((s4 && Array.isArray(s4.trees) ? s4.trees : []).map((t) => [t.treeId, t]));
    const items = Object.freeze(sceneOf(aid).map((item) => {
      const sp = speciesOf(item.treeId);
      const deadTree = item.status === 'Felled' || item.status === 'NaturalDead' ? recordedTree(item.treeId) : null;
      const ps = pruneStatusOf(aid, item.treeId);
      const tr = treeById.get(item.treeId) || null;
      const st = s4TreeById.get(item.treeId) || null;
      let life = null;
      if (item.status === 'NaturalDead' && dl) {
        const record = deadwoodOfTree(aid, item.treeId);
        life = record && record.life ? record.life : NO_STEM_LIFE;
      }
      const standsAsSnag = !life || (life.posture === 'Standing' && deadwoodIsActive(life));
      const lifeKey = life ? life.posture + ':' + life.stage : '';
      const decayStageIndex = item.status === 'NaturalDead' && life ? deadwoodStageIndex(life) : -1;
      return Object.freeze({
        treeId: item.treeId,
        // CCF-2D-FULLSCREEN R6: the on-screen short label ("R3-215"), formatted here by the store helper so the renderer
        // shows it without importing store.js.
        label: treeLabel(item.treeId),
        // MG-04: species display name from the shared store helper, so the 2.5D hover pill reads "<Species> · R3-215"
        // without importing store.js.
        speciesLabel: speciesLabel(sp),
        u: item.u,
        v: item.v,
        xM: tr && Number.isFinite(tr.xm) ? tr.xm : (area.extent.minXM + item.u),
        zM: tr && Number.isFinite(tr.zm) ? tr.zm : (area.extent.minZM + area.extent.sideM - item.v),
        elevationM: elevationOf(item) || elevationOf(tr),
        dbhCm: tr && Number.isFinite(tr.dbhCm) ? tr.dbhCm : null,
        // One heightM for both renderers: the 2.5D view needs every tree's recorded height; the SVG renderer only uses
        // stemDiameterM. A dead tree missing from area.trees falls back to the R14 recorded-tree lookup.
        heightM: tr && Number.isFinite(tr.heightM) ? tr.heightM
          : (deadTree && typeof deadTree.heightM === 'number' ? deadTree.heightM : null),
        crownBaseM: st && Number.isFinite(st.crownBaseHeightM) && st.crownBaseHeightM > 0 ? st.crownBaseHeightM : null,
        lifeState: st && st.lifeState ? st.lifeState : (tr && tr.isLiving ? 'Living' : item.status),
        radiusM: item.radiusM,
        status: item.status,
        isCrop: Boolean(item.isCrop),
        sitkaVisualForm: tr?.sitkaVisualForm ?? item.sitkaVisualForm,
        // Retained Habitat Tree (the engine's Habitat set of this rack, carried on the view's tree record).
        isHabitat: Boolean(tr && tr.isLiving && tr.isHabitatTree),
        paintOrder: item.paintOrder,
        speciesId: sp,
        prunePlanState: ps && ps.planState ? ps.planState : null,
        standsAsSnag,
        lifeKey,
        decayStageIndex,
        decayStage: decayStageIndex >= 0 ? life.stage : null,
        stemDiameterM: stemDiameterOf(deadTree),
        // Read-only pass-through of the scene item's engine deathYear (Felled / dead trees; null otherwise). The 2.5D view
        // uses it only to draw felling brash for recent fellings; nothing here computes or changes it.
        deathYear: Number.isFinite(item.deathYear) ? item.deathYear : null,
      });
    }));

    const groundElevations = s4 && Array.isArray(s4.ground)
      ? Object.freeze(s4.ground.map((cell) => Object.freeze({
        centreU: cell.centreU,
        centreV: cell.centreV,
        xM: cell.centreXM,
        zM: cell.centreZM,
        elevationM: elevationOf(cell),
        polygon: cell.polygon,
      })))
      : Object.freeze([]);

    const overlayCells = [];
    if (s4 && state.overlay === 'light') {
      for (const cell of s4.ground) {
        const paint = lightPaint(cell.lightIndex);
        if (!paint) continue;
        overlayCells.push(Object.freeze({
          column: cell.column,
          row: cell.row,
          lightIndex: cell.lightIndex,
          colour: paint.colour,
          opacity: paint.opacity,
          polygon: cell.polygon,
        }));
      }
    } else if (s4 && state.overlay === 'undergrowth') {
      for (const cell of s4.ground) {
        const row = compact.get(cell.column + ':' + cell.row);
        if (!row) continue;
        const bramble = row[4], bracken = row[5];
        if (!(bramble > 0 || bracken > 0)) continue;
        overlayCells.push(Object.freeze({
          polygon: cell.polygon,
          brambleOpacity: bramble > 0 ? opacityText(Math.min(0.95, 0.2 + 0.75 * bramble)) : null,
          brackenOpacity: bracken > 0 ? opacityText(Math.min(0.95, 0.2 + 0.75 * bracken)) : null,
        }));
      }
    } else if (s4 && state.overlay === 'seedlings') {
      for (const cell of s4.ground) {
        const row = compact.get(cell.column + ':' + cell.row);
        if (!row || row[7] <= 0) continue;
        const mask = row[6];
        const tags = [];
        if (mask & 1) tags.push('S');
        if (mask & 2) tags.push('O');
        if (mask & 4) tags.push('B');
        overlayCells.push(Object.freeze({
          polygon: cell.polygon,
          centreU: cell.centreU,
          centreV: cell.centreV,
          tagsText: tags.join('·'),
        }));
      }
    }
    // Inspect Stand (2026-12-10): the same engine light cells as the Light overlay (engine lightIndex, the page's lightPaint
    // colour / opacity, ground polygon) for the inspection's Floor Light, whatever overlay is shown. Only the inspection reads
    // this field (view25d/turntable.js lightCellsFor); the stand view does not, so what it paints is unchanged. No new maths.
    const inspectLightCells = !s4 ? [] : state.overlay === 'light' ? overlayCells : s4.ground.flatMap((cell) => {
      const paint = lightPaint(cell.lightIndex);
      return paint ? [Object.freeze({ column: cell.column, row: cell.row, lightIndex: cell.lightIndex, colour: paint.colour, opacity: paint.opacity, polygon: cell.polygon })] : [];
    });

    const clearCells = [];
    if (state.ecology && s4) {
      const collectClears = (orders, cls) => {
        for (const o of orders) {
          if (o.areaId !== aid) continue;
          const cell = groundCell(aid, o.column, o.row);
          if (!cell) continue;
          const row = compact.get(o.column + ':' + o.row);
          clearCells.push(Object.freeze({
            column: o.column,
            row: o.row,
            cls,
            polygon: cell.polygon,
            centreU: cell.centreU,
            centreV: cell.centreV,
            hasSparedSeedlings: Boolean(row && row[7] > 0),
          }));
        }
      };
      collectClears(state.ecology.pendingClear || [], 'clear-cell-pending');
      collectClears(state.ecology.approvedClear || [], 'clear-cell-approved');
    }

    const showMoisture = moistureShown();
    const customMoistureCells = showMoisture && Array.isArray(area.moistureCells) && area.moistureCells.length > 0
      ? Object.freeze(area.moistureCells.slice())
      : Object.freeze([]);
    const moistureSite = showMoisture && state.ecology ? ctx.moistureSite : null;

    const spotPatches = [];
    const spotOrders = [];
    if (state.ecology) {
      for (const p of (state.ecology.patches || [])) {
        if (p.areaId !== aid) continue;
        spotPatches.push(Object.freeze({ patchId: p.patchId, u: p.u, v: p.v, radiusM: p.radiusM }));
      }
      const collectSpots = (orders, cls, stateTag) => {
        for (const o of orders) {
          if (o.areaId !== aid || o.kind !== 'SpotClear') continue;
          spotOrders.push(Object.freeze({ orderId: o.orderId, u: o.u, v: o.v, cls, stateTag }));
        }
      };
      collectSpots(ctx.pendingPlantingsList, 'spot-order-pending', 'Pending');
      collectSpots(ctx.approvedPlantingsList, 'spot-order-approved', 'Approved');
    }

    const deadwoodLogs = [];
    if (s4) {
      const records = dl
        ? s4.canopy.fallenDeadwood.filter((record) => record.life && record.life.posture === 'Fallen' && deadwoodIsActive(record.life))
        : s4.canopy.fallenDeadwood;
      for (const record of records) {
        const spId = speciesOf(record.treeId);
        const spLbl = speciesLabel(spId);
        const stage = dl ? deadwoodStageIndex(record.life) : -1;
        const rawBearing = record.cause === 'windthrow'
          ? state.stage4?.jayWindstorms?.fallenStemBearings[record.deathYear]
          : null;
        const windBearing = Number.isFinite(rawBearing) ? rawBearing : null;
        const direction = windBearing !== null ? 'storm blew towards ' + (Math.round(windBearing) % 360) + '°' : 'schematic direction';
        const title = dl
          ? spLbl + ' · ' + dl.postureLabels.Fallen + ' · ' + dl.stageLabels[record.life.stage] + ' · ' +
            fixed(record.life.remainingVolumeM3, 3) + ' m³ (' + direction + ')'
          : spLbl + ' fallen log (year ' + record.deathYear + ', ' + direction + ')';
        const stemTree = recordedTree(record.treeId);
        deadwoodLogs.push(Object.freeze({
          deadwoodId: record.deadwoodId,
          treeId: record.treeId,
          u: record.u,
          v: record.v,
          // R14: recorded stem diameter (m) and recorded pre-fall height used as a disclosed length proxy (no log length is recorded).
          stemDiameterM: stemDiameterOf(stemTree),
          lengthM: stemTree && typeof stemTree.heightM === 'number' && stemTree.heightM > 0 ? stemTree.heightM : null,
          lengthSource: 'height-proxy',
          // 2.5D Stand View: world position and recorded size of the fallen stem.
          xM: record.xm,
          zM: record.zm,
          dbhCm: record.dbhCm,
          heightM: record.heightM,
          elevationM: elevationOf(record),
          speciesId: spId,
          decayStageIndex: stage,
          decayStage: stage >= 0 ? record.life.stage : null,
          windBearing,
          title,
        }));
      }
    }

    const planted = [];
    const pineRecruits = [];
    const nativeRecruits = [];
    const shelters = [];
    const plantingOrders = [];
    if (state.ecology) {
      const selectedPj = ctx.selectedPj;
      for (const j of (state.ecology.planted || [])) {
        if (j.areaId !== aid || !j.isActive) continue;
        planted.push(Object.freeze({
          juvenileId: j.juvenileId,
          speciesId: j.speciesId,
          speciesLabel: speciesLabel(j.speciesId),
          u: j.u,
          v: j.v,
          heightM: j.heightM,
          lastYearBrowsed: j.lastYearBrowsed === true,
          isSelected: Boolean(selectedPj && selectedPj.juvenileId === j.juvenileId),
        }));
      }
      for (const r of (ctx.spEco ? ctx.spEco.recruits : [])) {
        if (r.areaId !== aid) continue;
        pineRecruits.push(Object.freeze({
          recruitId: r.recruitId,
          u: r.u,
          v: r.v,
          establishYear: r.establishYear,
          heightM: r.heightM,
        }));
      }
      for (const r of (ctx.baEco ? ctx.baEco.recruits : [])) {
        if (r.areaId !== aid) continue;
        nativeRecruits.push(Object.freeze({
          recruitId: r.recruitId,
          speciesId: r.speciesId,
          speciesLabel: speciesLabel(r.speciesId),
          u: r.u,
          v: r.v,
          establishYear: r.establishYear,
          heightM: r.heightM,
        }));
      }
      for (const sh of (state.ecology.shelters || [])) {
        if (sh.areaId !== aid) continue;
        shelters.push(Object.freeze({
          shelterId: sh.shelterId,
          juvenileId: sh.juvenileId,
          u: sh.u,
          v: sh.v,
          isEffective: Boolean(sh.isEffective),
          expiryYear: sh.expiryYear,
        }));
      }
      const collectPlanting = (orders, approved) => {
        for (const o of orders) {
          if (o.areaId !== aid || o.kind === 'SpotClear') continue;
          plantingOrders.push(Object.freeze({
            orderId: o.orderId,
            kind: o.kind,
            speciesId: o.speciesId || null,
            speciesLabel: o.speciesId ? speciesLabel(o.speciesId) : null,
            u: o.u,
            v: o.v,
            approved,
          }));
        }
      };
      collectPlanting(ctx.pendingPlantingsList, false);
      collectPlanting(ctx.approvedPlantingsList, true);
    }

    return Object.freeze({
      areaId: aid,
      name: areaName(aid),
      rackName: rackName(aid),
      areaM2Exact: area.areaM2Exact,
      areaHa: area.areaHa,
      livingCount: area.stand.livingCount,
      extent: Object.freeze({ minXM: area.extent.minXM, minZM: area.extent.minZM, sideM: area.extent.sideM }),
      polygon: Object.freeze(area.polygon.slice()),
      items,
      groundElevations,
      overlayCells: Object.freeze(overlayCells),
      inspectLightCells: Object.freeze(inspectLightCells),
      inspectCandidates: inspectCandidatesIn(aid),
      clearCells: Object.freeze(clearCells),
      customMoistureCells,
      moistureSite,
      spotPatches: Object.freeze(spotPatches),
      spotOrders: Object.freeze(spotOrders),
      deadwoodLogs: Object.freeze(deadwoodLogs),
      planted: Object.freeze(planted),
      pineRecruits: Object.freeze(pineRecruits),
      nativeRecruits: Object.freeze(nativeRecruits),
      shelters: Object.freeze(shelters),
      plantingOrders: Object.freeze(plantingOrders),
    });
  }

  // Shared inputs for buildAreaFrame (one rack's frame). Used by buildMapFrame and by the Crop Tree inspection, which needs the
  // same frame items for every rack of the woodland, not only the racks the stand map currently shows.
  function mapAreaContext(dl, selectedPj) {
    return {
      dl,
      selectedPj,
      spEco: scotsPineEcology(),
      baEco: birchAlderEcology(),
      moistureSite: currentMoistureSite(),
      pendingPlantingsList: pendingPlantings(),
      approvedPlantingsList: approvedPlantings(),
    };
  }

  function moistureShown() {
    return !state.moistureHidden && ['woodland', 'regeneration', 'habitat'].includes(state.lens);
  }

  function buildMapFrame(options) {
    const areasAll = allAreas();
    const areaId = state.areaId || null;
    const activeRaw = currentArea();
    const isMultiArea = Boolean(state.view && areasAll.length >= 2);
    const visRaw = isMultiArea
      ? visibleLaneIds(areasAll, areaId, state.singleLaneMode, window.innerWidth).map((id) => areaView(id)).filter(Boolean)
      : (activeRaw ? [activeRaw] : []);
    const useMultiLaneLayout = isMultiArea && visRaw.length > 0;
    const dl = deadwoodLifecycle();
    const report = currentReport();
    const selectedTree = selectedId();
    const selectedPj = currentJuvenile();
    const reference = areaId ? referenceIn(areaId) : null;
    const draftIds = areaId ? draftOf(areaId).slice() : [];
    const clearPlantKey = state.ecology
      ? [
        (state.ecology.pendingClear || []).map((c) => c.areaId + ':' + c.column + ',' + c.row).join(';'),
        (state.ecology.approvedClear || []).map((c) => c.areaId + ':' + c.column + ',' + c.row).join(';'),
        (state.ecology.pendingPlanting || []).map((o) => o.orderId).join(';'),
        (state.ecology.approvedPlanting || []).map((o) => o.orderId).join(';'),
      ].join('|')
      : '';
    // Everything the 2.5D view's trees, ground and shadows are built from. While it is unchanged a new frame (selection,
    // marks, queued work, halos) only updates the scene in place (view25d/adapter.js).
    const structuralRevision = [
      state.view ? state.view.sessionId : '',
      state.view && state.view.source ? state.view.source.ecologicalYear : '',
      state.view && state.view.source ? state.view.source.annualRevision : '',
      state.view && state.view.source ? state.view.source.workRevision : '',
      state.overlay || '',
      moistureShown() ? '1' : '0',
      visRaw.map((a) => a.areaId).join(','),
      clearPlantKey,
      dl ? dl.ecologicalYear + ':' + (dl.woodland ? dl.woodland.totalCount : 0) : '',
    ].join('|');
    const sceneRevision = nextMapSceneRevision([
      state.view, state.scenes, state.ecology, state.stage4, state.standOverview,
      state.view ? state.view.planStateRevision : null,
      areaId, state.mapMode, state.lens, state.overlay, state.moistureHidden, state.lock,
      report, selectedTree, reference, draftIds.join(','), visRaw.map((a) => a.areaId).join(','), dl,
    ]);

    const ctx = mapAreaContext(dl, selectedPj);
    const visibleAreas = visRaw.map((a) => buildAreaFrame(a, ctx));
    const activeArea = activeRaw
      ? (visibleAreas.find((a) => a.areaId === activeRaw.areaId) || buildAreaFrame(activeRaw, ctx))
      : null;

    const selection = selectedPj
      ? createMapSelection('juvenile', selectedPj.areaId, selectedPj.juvenileId)
      : selectedTree
        ? createMapSelection('tree', areaId, selectedTree)
        : createMapSelection(null, areaId, null);

    const planLocked = Boolean(state.view && state.view.approved !== null);
    const frozenNow = state.lock !== null || state.batch !== null;
    const cropGate = competitorCropGateActive();
    const competition = report
      ? Object.freeze({
        targetTreeId: report.targetTreeId,
        topFive: Object.freeze(report.topFive.map((entry, index) => Object.freeze({
          treeId: entry.treeId,
          fieldTag: competitorTag(activeRaw, report.targetTreeId, entry.treeId, index + 1),
          blockedReason: blockedReason(areaId, entry.treeId) ||
            (planLocked ? 'The plan is approved, so editing is locked' : frozenNow ? 'Please wait' :
              cropGate ? 'Mark the selected tree as a Crop Tree first' : null),
        }))),
      })
      : null;

    const plantDraft = state.plantDraft
      ? {
        areaId: state.plantDraft.areaId,
        u: state.plantDraft.u,
        v: state.plantDraft.v,
        wantSpot: Boolean(byId('plant-opt-spot') && byId('plant-opt-spot').checked),
        wantShelter: Boolean(byId('plant-opt-shelter') && byId('plant-opt-shelter').checked),
      }
      : null;
    const spotDraft = state.spotDraft
      ? { areaId: state.spotDraft.areaId, u: state.spotDraft.u, v: state.spotDraft.v }
      : null;
    const cellDetail = state.cellDetail && !state.cellDetail.missing
      ? { areaId: state.cellDetail.areaId, polygon: state.cellDetail.polygon,
          point: state.scenarioOneWoodland && state.mapMode === 'cell' && state.cellDetail.areaId === state.areaId
            ? pinPoint(state.cellDetail, areaView(state.areaId)) : null }
      : null;

    const contractFrame = createMapFrame({
      sceneRevision,
      ecologicalYear: state.view && state.view.source ? state.view.source.ecologicalYear : null,
      totalAreaCount: areasAll.length,
      knownAreaIds: areasAll.map((a) => a.areaId),
      useMultiLaneLayout,
      areaId,
      activeArea,
      visibleAreas,
      singleLaneMode: Boolean(state.singleLaneMode),
      mapMode: state.mapMode,
      lens: state.lens,
      // Demo 1 rectangular woodlands: Core's RectangularSurroundAnchors (read-only; null for every other woodland).
      surroundAnchors: state.recipe && state.recipe.surroundAnchors ? state.recipe.surroundAnchors : null,
      overlay: state.overlay,
      selection,
      competition,
      draftIds,
      referenceId: reference,
      locked: Boolean(state.lock),
      legendExpanded: Boolean(state.legendExpanded),
      legend: buildLegendFrame(),
      lightRamp: LIGHT_RAMP_STOPS,
      seedlingsOverlayNote: label('MultiNaturalSeedlingsNote') || 'Cell-level presence only — Density is abstract occupancy, not a literal stem count',
      mapStatusText: buildMapStatusText(reference, draftIds.length),
      spotPreviewRadiusM: SPOT_PREVIEW_RADIUS_M,
      plantDraft,
      spotDraft,
      cellDetail,
      groundPin: readGroundPin(),
      tutorialRingWhileSelecting: Boolean(state.tutorialRingWhileSelecting),
      tutorialHalo: state.tutorialHalo ? { areaId: state.tutorialHalo.areaId, treeId: state.tutorialHalo.treeId } : null,
      candidateHalos: candidateHaloLists({ forDisplay: true }),
    }, options);
    // Custom woodland terrain: the engine's ground grid, contour lines and labels ride on the frame for the 2.5D view, which
    // only draws them. Absent on flat ground, so a flat woodland's frame is exactly the contract's frame.
    const terrainFrame = Object.freeze({
      ...contractFrame,
      structuralRevision,
      ...(state.view && state.view.terrain ? { terrain: state.view.terrain } : {}),
    });
    // Extend Treatment highlights only the proposed habitat tree under inspection.
    const inspecting = extendInspection();
    const proposalInspection = inspecting && { ...inspecting, label: treeLabel(inspecting.treeId) + ' · suggested Habitat Tree' };
    const frame = proposalInspection ? Object.freeze({ ...terrainFrame, proposalInspection }) : terrainFrame;
    // Extend Treatment: while a current preview is open, its proposed trees ride on the frame for the 2.5D view's read-only
    // highlight rings (geometry.js frame.extendPreview). The map contract itself is unchanged; without a preview the frame
    // is exactly the contract's frame. The Work Plan's open "Compare with proposed" shows its proposal with the same rings.
    const extendPreview = extendTreatmentHighlights() ?? planCompareHighlights();
    // Scenario 1, Rack 1: tint the half that is not open yet (the second half, until the walk step opens it). The label says
    // what it is waiting for in words that are true with and without the desktop app.
    const rack1Half = rackIndex(state.areaId) === 0 ? tutorialRack1Half() : null;
    if (rack1Half) {
      const reservedHalfLabel = rack1Half === 'none' ? 'Opens after your 3D walk'
        : desktopHost() ? 'Saved for your 3D walk' : 'Saved for the second half';
      return Object.freeze({ ...frame, ...(extendPreview ? { extendPreview } : {}), rack1Half, rackMidpoint: RACK_MIDPOINT,
        reservedHalfLabel: rack1Half === 'second' ? null : reservedHalfLabel });
    }
    // Scenario 2: the cut, staged and previewed extraction racks for the 2.5D overlay (null, and absent, on other woodlands).
    const extractionRacks = extractionRackFrame();
    // Scenario 2 Habitat lens: mark the engine's standing snags (overlays/snag-marker-overlay.js).
    const snagMarkers = isScenarioTwoWoodland() && state.lens === 'habitat';
    if (!extendPreview && !extractionRacks && !snagMarkers) return frame;
    return Object.freeze({ ...frame, ...(extendPreview ? { extendPreview } : {}), ...(extractionRacks ? { extractionRacks } : {}),
      ...(snagMarkers ? { snagMarkers } : {}) });
  }

  // ---- Candidate filters (UI & map controls) -------------------------------------------------------------------------------
  // The candidate lists are the engine's (POST api/multi/candidates, ordinal by tree ID, read for the current root). The page
  // only shows them as halos and lets Tab step through them.
  function currentCandidates() {
    const cached = state.candidates;
    return cached && cached.key === rootKey() && !cached.refusal && !cached.pending ? cached : null;
  }

  // The rings follow the same lists, with one difference: every mark changes the woodland, so the lists are read again, and
  // until the new ones arrive the last ones stay on the map (candidateHaloLists drops trees marked or felled meanwhile).
  // Without this every suggested ring blinked off after each mark, as if a tree had lost its mark.
  let lastCandidateLists = null; // { sessionId, crop, habitat }
  function candidatesToDraw() {
    const current = currentCandidates();
    if (current) return current;
    if (state.candidates?.refusal && state.candidates.key === rootKey()) return null;
    return lastCandidateLists && lastCandidateLists.sessionId === state.view?.sessionId ? lastCandidateLists : null;
  }

  function guidedCandidates(unmarked, forDisplay) {
    const half = rackIndex(state.areaId) === 0 ? tutorialRack1Half() : null;
    return guidedCropCandidates(unmarked, half, ({ areaId, treeId }) => rack1HalfOf(treeIn(areaId, treeId)?.zm), forDisplay);
  }

  // The unmarked candidates left in the guided half of Rack 1, or null when that is not known: not on Rack 1, the Crop rings
  // are off, or the list for this woodland state is still being read. The tutorial moves on by itself only on a real 0.
  function rack1HalfCandidatesLeft() {
    if (rackIndex(state.areaId) !== 0 || !tutorialRack1Half() || !state.candidateFilter.crop || state.extendTreatment?.open) return null;
    if (!currentCandidates()) return null;
    return candidateHaloLists().crop.length;
  }

  function candidateHaloLists({ forDisplay = false } = {}) {
    const c = !forDisplay && state.extendTreatment?.open ? null : candidatesToDraw();
    const areaId = state.areaId;
    const cropIds = areaView(areaId)?.cropTreeIds || [];
    const active = (entry) => entry.areaId === areaId && livingIn(areaId, entry.treeId) &&
      !cropIds.includes(entry.treeId) && !isHabitatTree(areaId, entry.treeId);
    const habitat = c && state.candidateFilter.habitat ? c.habitat.filter(active) : [];
    // The first Habitat lesson spotlights one eligible example. All other
    // steps, racks and free play keep the complete engine list.
    const example = habitat.length > 1 && habitatExample();
    const guided = example && habitat.find(entry => treeLabel(entry.treeId) === example);
    return {
      crop: c && state.candidateFilter.crop ? guidedCandidates(c.crop.filter(active), forDisplay) : [],
      habitat: guided ? [guided] : habitat,
    };
  }

  // Inspection also shows potential habitat trees, only in the active rack.
  function inspectCandidatesIn(areaId) {
    const c = state.extendTreatment?.open ? null : currentCandidates();
    const of = (list) => Object.freeze(c && areaId === state.activeRackId ? list.filter((e) => e.areaId === areaId) : []);
    return Object.freeze({ crop: of(c ? c.crop : []), habitat: of(c ? c.habitat : []) });
  }

  // Read the candidate lists for the current root once. Every caller gets the same in-flight promise, so a caller that needs
  // the lists (the first-candidate pick) can await a read another caller (a render) already started. The promise always
  // resolves: a failed, refused, malformed or stalled reply settles the cache as a refusal instead of leaving it pending
  // for ever.
  function ensureCandidates() {
    // An open stand inspection also reads them (Inspect Stand potential markers), through this same read.
    if (!state.view || (!state.candidateFilter.crop && !state.candidateFilter.habitat && !cropInspection)) return Promise.resolve();
    const key = rootKey();
    const cached = state.candidates;
    if (cached && cached.key === key) return Promise.resolve();
    if (cached && cached.pending === key && cached.read) return cached.read;
    const req = ++state.candidateRequest;
    const read = readCandidates(key, req);
    state.candidates = { pending: key, read };
    return read;
  }

  // readOnlyPost has no timeout of its own; a stalled fetch or body is settled here as a refusal after this long. A reply
  // arriving later is ignored (settleWithin resolves once), so it never overwrites that refusal.
  const CANDIDATE_READ_TIMEOUT_MS = 15000;

  async function readCandidates(key, req) {
    let outcome;
    try {
      outcome = await settleWithin(readOnlyPost('api/multi/candidates', { fence: currentFence() }), CANDIDATE_READ_TIMEOUT_MS,
        { set: (callback, ms) => setTimeout(callback, ms), clear: (handle) => clearTimeout(handle) });
    } catch (failure) {
      outcome = { kind: 'transport', detail: String((failure && failure.message) || failure) };
    }
    // A newer read replaced this one (the root changed meanwhile); its own promise settles the cache.
    if (req !== state.candidateRequest) return;
    state.candidates = candidateCacheFrom(key, outcome);
    const read = currentCandidates();
    if (read) lastCandidateLists = { sessionId: state.view.sessionId, crop: read.crop, habitat: read.habitat };
    try {
      renderLateData('candidates');
    } catch {
      // The cache is settled either way; a render failure here must not leave the shared read rejected.
    }
  }

  // Raised on every filter toggle: only the latest toggle may still move the selection once the list has been read.
  let candidateToggleToken = 0;

  // The Overlays menu holds the only candidate switches (Wave 4: the Rack tab copies are gone). They are mutually exclusive:
  // turning one on turns the other off (store.js toggledCandidateFilter).
  async function toggleCandidateFilter(kind) {
    state.candidateFilter = toggledCandidateFilter(state.candidateFilter, kind);
    const on = state.candidateFilter[kind];
    const token = ++candidateToggleToken;
    // A previous refused read must not disable explicit switches until the next mark.
    if (on && state.candidates?.refusal) state.candidates = null;
    const read = ensureCandidates();
    renderAll();
    const toggleText = (on ? 'Showing ' : 'Hiding ') + (kind === 'crop' ? 'Crop' : 'Habitat') + ' candidates on the map.';
    announce(toggleText);
    if (!on) return;
    const keepPane = ['rack', 'extend'].includes(byId('side')?.getAttribute('data-pane'));
    // Remember the page as it was when the player turned the filter on: if they pick a tree, toggle again, reload or change
    // woodland while the list is still being read, the first-candidate pick below no longer applies.
    const asked = { token, areaId: state.areaId, pick: state.mapPick, resets: state.sessionResets, root: rootKey() };
    await read;
    if (token !== candidateToggleToken || asked.root !== rootKey() || asked.areaId !== state.areaId) return;
    if (!keepPane) autoSelectFirstCandidate(kind, asked, toggleText);
  }

  // Draws, async reads and layout changes often arrive in the same turn.
  // Measure after layout, once per distinct set of rings, camera and chrome.
  let clearanceFrame = 0;
  let clearanceKey = null;
  function scheduleCandidateClearance() {
    if (clearanceFrame || !(state.candidateFilter.crop || state.candidateFilter.habitat)) return;
    clearanceFrame = requestAnimationFrame(clearCandidateOutline);
  }

  // The foot pop-ups share vertical space with the Esc hint and candidate labels.
  function positionMapStatus(status, shift = 0) {
    status.style.translate = shift ? '0 ' + shift + 'px' : '';
    const bottom = status.offsetTop + status.offsetHeight + shift;
    document.querySelector('.ov-foot').style.maxHeight = 'calc(100% - ' + bottom + 'px - 2 * var(--s2-gap))';
  }

  function clearCandidateOutline() {
    clearanceFrame = 0;
    const kind = state.candidateFilter.crop ? 'crop' : state.candidateFilter.habitat ? 'habitat' : null;
    if (!kind || !state.view || !standViewAvailable || loadingScreenShown() || isStartMenuOpen()) return;
    const view = mapRenderer.candidateView(kind);
    if (!view) return;
    const panel = byId('overlays-panel');
    const status = byId('candidate-cue').parentElement;
    // Offsets ignore our own translation. Opening Overlays to change a switch
    // must not itself invalidate the last check and dismiss the menu.
    const box = el => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight];
    const key = JSON.stringify([kind, state.view.sessionId, state.areaId, view, box(byId('map-pane')),
      readGroundPin(), box(byId('lens-dock')), box(byId('view25d-tools')),
      box(byId('side')), box(byId('tutorial-dock')), box(status), [...status.children].map(box),
      status.textContent, byId('alert-badge-count').textContent]);
    if (key === clearanceKey) return;
    clearanceKey = key;
    status.style.translate = '';
    const footTop = Math.min(...[document.querySelector('.map-tool-row'), byId('woodland-minimap'), byId('lens-dock')]
      .filter(el => el.offsetHeight).map(el => el.getBoundingClientRect().top));
    let obstruction = mapRenderer.candidateObstruction(kind, status, footTop);
    if (!panel.hidden && obstruction) {
      setPopup('overlays-toggle', 'overlays-panel', false);
      if (panel.contains(document.activeElement)) byId('overlays-toggle').focus();
      obstruction = mapRenderer.candidateObstruction(kind, status, footTop);
    }
    positionMapStatus(status, obstruction?.shift);
  }

  // Click listeners cannot await: a failure in the read or the pick is reported in words instead of escaping as an
  // unhandled rejection. The filter and its halos are already on by then.
  function onCandidateToggle(kind) {
    toggleCandidateFilter(kind).catch(() => {
      announce('Candidates shown. The first candidate could not be selected; click the map and press Tab to step through them.');
    });
  }

  // True while the first-candidate pick asked for by this toggle still applies. Checked after every wait.
  function autoSelectStillWanted(kind, asked) {
    return Boolean(!state.extendTreatment?.open && state.candidateFilter[kind] && asked.token === candidateToggleToken &&
      state.areaId === asked.areaId && state.mapPick === asked.pick &&
      state.sessionResets === asked.resets && rootKey() === asked.root && state.view && state.woodlandChosen &&
      !state.busy && !state.lock && !state.batch && !state.queueRunning && !state.inspection && !cropInspection &&
      !document.querySelector('dialog[open]') && !isStartMenuOpen());
  }

  function selectedKey() {
    const treeId = selectedId();
    return treeId ? { areaId: state.areaId, treeId } : null;
  }

  // Offer a first candidate in the focused rack without reframing the stand or retargeting an open inspection.
  function autoSelectFirstCandidate(kind, asked, toggleText) {
    if (!autoSelectStillWanted(kind, asked)) return;
    const entries = spatialOrder(candidateHaloLists()[kind]);
    const pick = firstCandidatePick({ entries, selectedKey: selectedKey(), hasUnsentTicks: draftOf(state.areaId).length > 0 });
    if (pick.action === 'defer') {
      announce(toggleText + ' Finish or clear the ticked competitors first.');
      return;
    }
    if (pick.action !== 'select') return;
    const target = pick.entry;
    chooseTree(target.areaId, target.treeId, true);
    announce(toggleText + ' Selected ' + (kind === 'crop' ? 'Crop' : 'Habitat') + ' candidate 1 of ' + entries.length + ': ' +
      treeLabel(target.treeId) + ' in ' + areaName(target.areaId) + '.');
  }

  function renderCandidateTools() {
    if (cropInspection) updateBranchLabels();
    const crop = byId('cand-crop-toggle');
    const habitat = byId('cand-habitat-toggle');
    if (!crop || !habitat) return;
    crop.setAttribute('aria-pressed', String(state.candidateFilter.crop));
    habitat.setAttribute('aria-pressed', String(state.candidateFilter.habitat));
    const cue = byId('candidate-cue');
    cue.hidden = !state.candidateFilter.crop && !state.candidateFilter.habitat;
    if (cue.hidden) {
      clearanceKey = null;
      if (cue.parentElement.style.translate) positionMapStatus(cue.parentElement);
    }
    const names = [];
    if (state.candidateFilter.crop) names.push('Crop');
    if (state.candidateFilter.habitat) names.push('Habitat');
    const text = names.length ? names.join(' & ') + ' Candidates' : '';
    if (cue.textContent !== text) cue.textContent = text;
    // A render never waits for the read; the read re-renders when it settles. The catch only stops a stray rejection.
    if (state.candidateFilter.crop || state.candidateFilter.habitat || cropInspection) ensureCandidates().catch(() => {});
    crop.setAttribute('title', currentCandidates() ? currentCandidates().crop.length + ' Crop candidates in the woodland' : 'Crop candidates (engine)');
    habitat.setAttribute('title', currentCandidates() ? currentCandidates().habitat.length + ' Habitat candidates in the woodland' : 'Habitat candidates (engine)');
  }

  // Tab selects a loaded tree and centres it in the stand view.
  // Returns false (and does nothing) when the tree is not in a loaded rack.
  function selectAndCentreTree(target, keepScroll = false) {
    if (!treeIn(target.areaId, target.treeId)) return false;
    chooseTree(target.areaId, target.treeId, true, keepScroll);
    const item = itemOf(target.areaId, target.treeId);
    const tree = treeIn(target.areaId, target.treeId);
    if (item && tree && !cropInspection) {
      const cam = mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.FOCUS, areaId: target.areaId, u: item.u, v: item.v,
        xM: tree.xm, zM: tree.zm, elevationM: elevationOf(item) || elevationOf(tree) });
      renderMapControls(cam);
    }
    return true;
  }

  // ---- Tab / Shift+Tab cycling (candidates first, then marked Crop Trees) -------------------------------------------------
  // The list and its order live in candidate-cycling.js (pure, unit-tested); this adapter only reads the page.

  // Read at call time (never cached): rack loads, year advances and new marks all change positions and lists. The position
  // is the tree's world zM. This gives a stable order even when the camera orbits. For a rack with missing positions,
  // orderSpatially orders that whole rack by tree ID.
  function spatialOrder(entries) {
    const placed = (entries || []).map((entry) => ({ areaId: entry.areaId, treeId: entry.treeId,
      zM: screenXKeyM(treeIn(entry.areaId, entry.treeId)) }));
    return orderSpatially(placed, allAreas().map((area) => area.areaId));
  }

  // Use exactly the rings on the map, including the guided half and Habitat example.
  function tabCycleList() {
    const areaId = state.areaId;
    const cropIds = areaView(areaId)?.cropTreeIds || [];
    const markedCropTrees = cropIds.map(treeId => ({ areaId, treeId }));
    // A mark starts a new read. Never mistake an in-flight list for exhaustion.
    if (candidatesShown() && !currentCandidates() && !state.candidates?.refusal) {
      return { kind: 'none', entries: [], reading: true };
    }
    const rings = candidateHaloLists();
    const source = chooseTabCycleSource({
      cropOn: state.candidateFilter.crop, habitatOn: state.candidateFilter.habitat,
      cropCandidates: rings.crop, habitatCandidates: rings.habitat, markedCropTrees,
    });
    const cycle = rackTabCycle({ source, areaId, markedCropTrees, isLiving: treeId => livingIn(areaId, treeId),
      isMarked: treeId => cropIds.includes(treeId) || isHabitatTree(areaId, treeId) });
    return { ...cycle, entries: spatialOrder(cycle.entries), reading: false };
  }

  // The selected tree with its position along the rack, so a Tab from a tree that just left the list (it was marked)
  // continues to the next tree along the rack.
  function selectedCycleKey() {
    const key = selectedKey();
    return key ? { ...key, zM: screenXKeyM(treeIn(key.areaId, key.treeId)) } : null;
  }

  let pendingMarkSave = null;
  async function waitForMarkSave(save) {
    pendingMarkSave = save;
    try {
      await save;
    } finally {
      pendingMarkSave = null;
    }
  }

  async function stepTabCycle(cycle, direction) {
    // Each press waits on the same save and candidate read, in arrival order. Rebuild the list and read
    // the selection at landing time so consecutive presses step from one another, even after a refusal.
    if (pendingMarkSave || cycle.reading) {
      const areaId = state.areaId;
      const sessionId = state.view?.sessionId;
      if (pendingMarkSave) await pendingMarkSave;
      if (candidatesShown()) await ensureCandidates();
      if (state.lock || state.areaId !== areaId || state.view?.sessionId !== sessionId) return;
      cycle = tabCycleList();
    }
    if (state.busy || state.batch || state.queueRunning) return;
    const noun = cycle.kind === 'crop' ? 'Crop candidate' : cycle.kind === 'habitat' ? 'Habitat candidate' : 'Crop Tree';
    if (cycle.reading) {
      announce('Reading the candidates. Press Tab again in a moment.');
      return;
    }
    if (!cycle.entries.length) {
      announce(candidatesShown() ? 'No candidates or marked Crop Trees in ' + areaName(state.areaId) + '.'
        : 'No Crop Trees to step through in ' + areaName(state.areaId) + '. Turn on Show Crop Candidates in Overlays to find some.');
      return;
    }
    const outcome = stepThrough(cycle.entries, selectedCycleKey(), direction);
    if (!outcome) return;
    if (!selectAndCentreTree(outcome.entry, true)) {
      showAlert([el('p', { class: 'alert-title' }, noun + ' not shown'), el('p', null, 'The tree ' +
        treeLabel(outcome.entry.treeId) + ' could not be read. Choose Re-read and try again.')], null,
      { tier: 'info', id: 'candidate-not-found' });
      return;
    }
    if (!cropInspection && outcome.length === 1) focusMapViewport();
    renderCandidateTools();
    announce(noun + ' ' + (outcome.index + 1) + ' of ' + outcome.length + ': ' + treeLabel(outcome.entry.treeId) + ' in ' +
      areaName(outcome.entry.areaId) + '.');
  }

  // The focused element and its ancestors (up to <body>) as plain descriptors for classifyFocus. Empty: focus is on the page.
  function focusPath() {
    const path = [];
    for (let node = document.activeElement; node && node !== document.body && node !== document.documentElement;
      node = node.parentElement) {
      path.push({ tag: node.localName, id: node.id || '', role: node.getAttribute('role') || '',
        href: node.hasAttribute('href'), editable: Boolean(node.isContentEditable) });
    }
    return path;
  }

  // The plain descriptor shouldHandleTab reads (field meanings are documented there). The Tab list is built only when focus is
  // on the map, so a Tab anywhere else costs nothing extra.
  const TAB_DIALOG_SELECTOR = 'dialog[open], [role="dialog"]:not([hidden]), [role="alertdialog"]:not([hidden])';
  function tabKeyContext(event) {
    const focus = classifyFocus(focusPath());
    const mapReady = standViewAvailable && Boolean(state.view && state.woodlandChosen);
    const cycle = focus.focusInsideMap && mapReady ? tabCycleList() : { kind: 'none', entries: [] };
    return {
      cycle,
      env: {
        key: event.key,
        defaultPrevented: event.defaultPrevented,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        dialogOpen: Boolean(document.querySelector(TAB_DIALOG_SELECTOR)),
        encyclopediaOpen: isEncyclopediaOpen(),
        startMenuOpen: isStartMenuOpen(),
        historyOpen: Boolean(state.historyOpen),
        inspection: Boolean(state.inspection),
        typingContext: isTextEntryContext(event.target),
        ...focus,
        mapFocusFromPress: Boolean(mapPressFocus && mapPressFocus.contains(document.activeElement)),
        mapReady,
        paneFocusFromF6: paneTabActive(),
        pageBusy: Boolean(state.busy || state.batch || state.queueRunning),
        // A candidate list with no unmarked tree left still takes the key (a no-op that says so), so Tab never
        // walks focus off the map while the player is stepping through candidates.
        cycleLength: cycle.noOp || cycle.reading ? 1 : cycle.entries.length,
      },
    };
  }

  // Tab cycles trees only after a press on the map. A canvas reached by keyboard keeps normal Tab navigation.
  let mapPressFocus = null;
  function makeMapFocusable() {
    const host = byId('view25d-host');
    host.setAttribute('tabindex', '-1');
    // Capture phase: runs even if the canvas stops the press from bubbling.
    host.addEventListener('pointerdown', () => {
      mapPressFocus = host;
      if (!host.contains(document.activeElement)) host.focus({ preventScroll: true });
    }, true);
    host.addEventListener('focusout', (event) => {
      if (!(event.relatedTarget && host.contains(event.relatedTarget))) mapPressFocus = null;
    });
  }

  // Time-advance safety and the marking rhythm: keyboard focus goes to the stand map, never onto Advance Year or a skip
  // button, so a following Spacebar or Enter cannot press a time button again. Tab cycling is armed exactly as after a click
  // on the map (it ends as soon as focus leaves the map), so the player can keep stepping through trees. Without a drawn
  // stand (no WebGL2) the hidden map heading takes focus instead. Returns true when the map itself holds focus.
  function focusMapViewport() {
    const host = byId('view25d-host');
    if (standViewAvailable && host && !host.hidden && typeof host.focus === 'function') {
      if (!host.contains(document.activeElement) || document.activeElement.closest?.('.field-tags button')) {
        host.focus({ preventScroll: true });
      }
      if (host.contains(document.activeElement)) {
        mapPressFocus = host;
        return true;
      }
    }
    const heading = byId('map-heading');
    if (heading && typeof heading.focus === 'function') heading.focus({ preventScroll: true });
    return false;
  }

  // ---- Stage 1 playtest polish: while candidates are shown, Tab steps through them --------------------------------------
  // While Show Crop Candidates or Show Habitat Candidates is on, Tab / Shift+Tab visits the next / previous candidate from
  // the page itself, from the Overlays button and from anywhere inside the open Overlays card, so the card's own buttons and
  // switches are never stepped through. From the map it still needs a press on the map first (shouldHandleTab), so a keyboard
  // user who tabbed onto the canvas can Tab on. Everywhere else (the right-hand panel, the top bar, dialogs, text fields)
  // Tab moves between controls as usual, and with both switches off nothing here applies. G, or the switch itself, turns
  // the candidates off and gives Tab back to the card.
  // The decision itself is pure (store.js candidateTabTakesFocus, unit-tested); this only reads the page for it.
  const candidatesShown = () => !state.extendTreatment?.open && Boolean(state.candidateFilter.crop || state.candidateFilter.habitat);
  function candidateTabFocus() {
    const active = document.activeElement;
    if (!active || active === document.body || active === document.documentElement) return 'page';
    if (active === byId('overlays-toggle')) return 'overlays-button';
    const card = byId('overlays-panel');
    if (card && !card.hidden && card.contains(active)) return 'overlays-card';
    const host = byId('view25d-host');
    return host && host.contains(active) ? 'map' : 'other';
  }
  function candidateTabOwnsFocus(event) {
    return candidateTabTakesFocus({
      candidatesShown: candidatesShown(),
      standReady: Boolean(standViewAvailable && state.view && state.woodlandChosen),
      blocked: Boolean(event.ctrlKey || event.metaKey || event.altKey || isEncyclopediaOpen() ||
        isStartMenuOpen() || state.inspection || state.historyOpen || document.querySelector(TAB_DIALOG_SELECTOR) ||
        isTextEntryContext(event.target)),
      focus: candidateTabFocus(),
    });
  }
  // Take the key immediately so focus never walks into the card while a mark is being saved.
  function onCandidateTab(event) {
    event.preventDefault();
    requestTabStep(event);
  }

  function requestTabStep(event) {
    const cycle = tabCycleList();
    stepTabCycle(cycle, event.shiftKey ? -1 : 1).catch(() => {
      announce('That tree could not be shown. Choose Re-read and try again.');
    });
  }

  // Wave 4: a Tab the map workspace owns (candidate-cycling.js mapWorkspaceOwnsTab). The browser never moves focus; the active
  // list (candidates while a switch is on, otherwise the rack's Crop Trees) steps, and the map takes focus back.
  function onWorkspaceTab(event) {
    event.preventDefault();
    focusMapViewport();
    requestTabStep(event);
  }

  // ---- F6 / Shift+F6: move keyboard focus between the map, the tutorial card and the inspector (Wave 4 review cleanup) -----
  // Tab stays locked to tree cycling while the map workspace is active; F6 is the keyboard way into the tutorial card
  // (#tutorial-dock) and the right-hand inspector (#side). candidate-cycling.js holds the order and wrap rules. Only panes
  // with something focusable on screen are stops, so a hidden dock or a collapsed inspector is skipped. Inside a pane reached
  // with F6, Tab is the browser's again and wraps at the pane's ends; F6 back to the map (or any focus outside the pane, such
  // as a click on the map) ends that, and the Tab lock is back.
  let paneFocusFromF6 = null;
  const PANE_FOCUSABLE = 'button, [href], input, select, textarea, summary, [tabindex]';
  function paneElement(pane) {
    if (pane === 'branches') return byId('branch-controls');
    if (pane === 'dock') return byId('tutorial-dock');
    if (pane === 'inspector') return byId('side');
    return byId('map-pane');
  }
  function paneFocusables(pane) {
    const root = paneElement(pane);
    if (!root || root.hidden || root.getClientRects().length === 0) return [];
    return [...root.querySelectorAll(PANE_FOCUSABLE)].filter((node) => {
      if (node.disabled || node.tabIndex < 0 || node.closest('[hidden], [inert]')) return false;
      // Controls inside a closed <details> (such as the "Read in the Encyclopedia" link or collapsed Work Plan orders)
      // are skipped by browser Tab order even when content-visibility keeps layout boxes; only a direct <summary> stays tabbable.
      for (let d = node.closest('details:not([open])'); d; d = d.parentElement?.closest('details:not([open])')) {
        if (node.closest('summary')?.parentElement !== d) return false;
      }
      return node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
    });
  }
  function currentFocusPane() {
    const active = document.activeElement;
    if (paneElement('dock')?.contains(active)) return 'dock';
    if (paneElement('inspector')?.contains(active)) return 'inspector';
    return 'map';
  }
  function paneTabActive() {
    return paneFocusFromF6 !== null && Boolean(paneElement(paneFocusFromF6)?.contains(document.activeElement));
  }
  function paneSwitchEnv(event) {
    return {
      key: event.key,
      defaultPrevented: event.defaultPrevented,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      altKey: event.altKey,
      dialogOpen: Boolean(document.querySelector(TAB_DIALOG_SELECTOR)),
      encyclopediaOpen: isEncyclopediaOpen(),
      startMenuOpen: isStartMenuOpen(),
      historyOpen: Boolean(state.historyOpen),
      inspection: Boolean(state.inspection),
      mapReady: Boolean(state.view && state.woodlandChosen),
    };
  }
  // The pane's first sensible stop: the tutorial's highlighted next action, the inspector's open tab, or its first control.
  function paneEntry(pane, list) {
    return list.find((node) => node.hasAttribute('data-next-action')) ||
      (pane === 'inspector' ? list.find((node) => node.matches('[data-pane-button][aria-pressed="true"]')) : null) || list[0];
  }
  function onPaneSwitch(event) {
    const lists = { dock: paneFocusables('dock'), inspector: paneFocusables('inspector') };
    const current = currentFocusPane();
    const pane = nextFocusPane(current, { dock: lists.dock.length > 0, inspector: lists.inspector.length > 0 }, event.shiftKey);
    // Insert inspection controls immediately after the map in the usual cycle.
    const branches = paneFocusables('branches');
    if (branches.length) {
      const inside = paneElement('branches').contains(document.activeElement);
      if (!inside && (event.shiftKey ? pane === 'map' : current === 'map')) {
        event.preventDefault();
        branches[0].focus();
        paneFocusFromF6 = 'branches';
        return;
      }
      if (inside && (event.shiftKey || pane === 'map')) {
        event.preventDefault();
        focusMapViewport();
        return;
      }
    }
    if (!lists.dock.length && !lists.inspector.length) return;
    event.preventDefault();
    paneFocusFromF6 = null;
    if (pane === 'map') {
      focusMapViewport();
      return;
    }
    paneEntry(pane, lists[pane]).focus();
    paneFocusFromF6 = pane;
  }
  function onPaneTab(event) {
    const list = paneFocusables(paneFocusFromF6);
    const index = paneTabWrapIndex(list.indexOf(document.activeElement), list.length, event.shiftKey);
    if (index === -1) return;
    event.preventDefault();
    list[index].focus();
  }
  function onPaneFocusIn(event) {
    if (paneFocusFromF6 !== null && !paneElement(paneFocusFromF6)?.contains(event.target)) paneFocusFromF6 = null;
  }

  // ---- UI Redesign Slice 3: the Overlays menu ------------------------------------------------------------------------------
  // Which ground overlays the current woodland and lens can draw, read from what the server sent (presentation only): the
  // light guide needs the Stage 4 ground readings, undergrowth and seedlings also need the ecology cells, and soil moisture is
  // drawn only by the lenses that show it and only when the woodland carries moisture data.
  const MOISTURE_LENSES = ['woodland', 'regeneration', 'habitat'];
  function woodlandHasMoisture() {
    if ((state.view?.areas || []).some((a) => Array.isArray(a.moistureCells) && a.moistureCells.length > 0)) return true;
    return Boolean(state.ecology && currentMoistureSite());
  }
  function overlayAvailability() {
    const ground = Boolean(state.stage4);
    const cells = ground && Boolean(state.ecology);
    return {
      off: true,
      light: ground,
      undergrowth: cells,
      seedlings: cells,
      moisture: MOISTURE_LENSES.includes(state.lens) && woodlandHasMoisture(),
    };
  }
  // The number of view aids drawing on the map now: a ground overlay, soil moisture, Crop and Habitat candidates.
  function activeOverlayCount() {
    const available = overlayAvailability();
    let count = 0;
    if (state.overlay !== 'off' && available[state.overlay]) count += 1;
    if (available.moisture && !state.moistureHidden) count += 1;
    if (state.candidateFilter.crop) count += 1;
    if (state.candidateFilter.habitat) count += 1;
    return count;
  }
  function renderOverlayMenu() {
    const available = overlayAvailability();
    let shownGround = 0;
    const choices = Array.from(document.querySelectorAll('[data-overlay-choice]'));
    const tabStop = choices.find((choice) => available[choice.getAttribute('data-overlay-choice')] &&
      state.overlay === choice.getAttribute('data-overlay-choice')) || choices.find((choice) => available[choice.getAttribute('data-overlay-choice')]);
    for (const choice of choices) {
      const id = choice.getAttribute('data-overlay-choice');
      choice.hidden = !available[id];
      if (available[id] && id !== 'off') shownGround += 1;
      choice.setAttribute('aria-checked', String(state.overlay === id));
      // Review R2: roving tabindex, so the group is one Tab stop on its checked (or first offered) choice.
      choice.setAttribute('tabindex', choice === tabStop ? '0' : '-1');
    }
    byId('overlay-choices').hidden = shownGround === 0;
    byId('overlay-none-note').hidden = shownGround > 0 || available.moisture;
    const moisture = byId('overlay-moisture');
    moisture.hidden = !available.moisture;
    moisture.setAttribute('aria-pressed', String(!state.moistureHidden));
    const count = activeOverlayCount();
    const badge = byId('overlays-badge');
    badge.hidden = count === 0;
    if (badge.textContent !== String(count)) badge.textContent = String(count);
    const toggle = byId('overlays-toggle');
    toggle.setAttribute('aria-label', count > 0 ? 'Overlays, ' + plural(count, 'overlay', 'overlays') + ' on' : 'Overlays');
    toggle.setAttribute('title', count > 0 ? 'Overlays · ' + count + ' on' : 'Overlays');
  }
  function toggleMoistureOverlay() {
    state.moistureHidden = !state.moistureHidden;
    renderAll();
    announce(state.moistureHidden ? 'Soil Moisture overlay hidden.' : 'Soil Moisture overlay shown.');
  }

  // ---- 2.5D overhead snap (O) ---------------------------------------------------------------------------------------------
  function showOverheadView(focus = cropInspection || extendInspection()) {
    if (!standViewAvailable) return;
    const tree = focus && treeIn(focus.areaId, focus.treeId);
    closeCropInspection({ quiet: true });
    state.overheadView = true;
    const cam = mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.OVERHEAD, on: true, xM: tree?.xm, zM: tree?.zm });
    renderMapControls(cam);
    renderOverheadButton();
    hooks.tutorialControl?.('overhead');
    refreshNextAction();
    announce(tree ? 'Overhead view centred on ' + treeLabel(focus.treeId) + '.' : 'Looking straight down at the same spot.');
  }

  function resetStandView() {
    if (!standViewAvailable) return;
    const camera = mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.FIT });
    endCropInspectionUi();
    state.overheadView = false;
    renderOverheadButton();
    renderMapControls(camera);
  }

  function renderOverheadButton() {
    const btn = byId('view25d-overhead');
    if (btn) btn.setAttribute('aria-pressed', String(Boolean(state.overheadView)));
  }

  // keepCamera: a tree selection (map click, middle click, Tab, a candidate pick) changes the active rack without moving the
  // camera. Only a deliberate rack change (Q / E, the rack strip, the minimap, a navigator rack) frames the new rack.
  function commitFocusArea(areaId, keepCamera = false) {
    state.areaId = areaId;
    return mapRenderer.focusArea(areaId, { redraw: false, keepCamera: Boolean(keepCamera) });
  }

  function setLegendExpandedState(expanded, moveFocus) {
    const next = Boolean(expanded);
    state.legendExpanded = next;
    const symbolCount = setMapKeyExpanded(next);
    if (state.view) renderAll();
    // Slice 3: "Show all symbols" is a switch inside the Map Key, so focus stays on it either way.
    if (moveFocus) {
      const target = byId('legend-toggle');
      if (target && !target.hidden) target.focus();
    }
    announce(next ? 'Map Key: showing all ' + symbolCount + ' map symbols.' : 'Map Key: showing the symbols this lens uses.');
  }

  // ---- Screen polish R1: blank start ------------------------------------------------------------------------------------
  // Until the player starts a tutorial woodland, creates a new woodland or loads a save, nothing of the server's start-up
  // woodland is drawn: renderAll() leaves the map an empty canvas with a quiet prompt and the New / Saves / Learn buttons.
  // The start-up read itself stays, because New, Load and the tutorial runner need its command fence and labels; its
  // woodland is never composed into a MapFrame. state.woodlandChosen turns true in resetSessionUiState() (New / Load).

  // A woodland the player chose before this page loaded (one built by New, or with unsaved progress or an advanced year)
  // is resumed rather than hidden, so reloading the page never strands unsaved work behind the blank canvas.
  let resumeChecked = false;
  function updateWoodlandChosen() {
    if (!state.view) return;
    if (!state.woodlandChosen && !resumeChecked) {
      resumeChecked = true;
      if (state.recipe || state.hasUnsavedProgress === true || state.view.source.ecologicalYear > 0) state.woodlandChosen = true;
      if (state.woodlandChosen || menuWait?.button === 'saves-open') queueMicrotask(finishMenuWait);
      if (!state.woodlandChosen) checkStaleScenarioOne();
    }
    if (state.inspection) noteWhatIsBehindSurvey();
  }

  // A survey takes the whole screen, so it is drawn whether or not a woodland was chosen. What it covers decides where leaving
  // it goes: back to the woodland, or to the Starting Menu instead of a start-up woodland nobody chose. A New Woodland or a
  // Load moves state.sessionResets, so an older note can never match afterwards.
  let menuBehindSurvey = null; // state.sessionResets when the survey opened over the Starting Menu
  // After a reload the server shows most chosen woodlands by itself (the checks above), but not one opened at Year 0 without a
  // recipe. This tab therefore also notes the woodland behind a survey by its session ID. The server makes a new random ID on
  // every start, New Woodland and Load, so a note about any other woodland is ignored.
  const SURVEY_OVER_WOODLAND_KEY = 'ccf.multi.surveyOverWoodland';
  let woodlandNote = readWoodlandNote();
  let woodlandBeforeReload = woodlandNote; // used only for a survey that was already open when this page loaded
  function readWoodlandNote() {
    try { return window.sessionStorage.getItem(SURVEY_OVER_WOODLAND_KEY); } catch { return null; }
  }
  function writeWoodlandNote(sessionId) {
    if (woodlandNote === sessionId) return;
    woodlandNote = sessionId;
    try {
      if (sessionId) window.sessionStorage.setItem(SURVEY_OVER_WOODLAND_KEY, sessionId);
      else window.sessionStorage.removeItem(SURVEY_OVER_WOODLAND_KEY);
    } catch { /* storage unavailable: a reload then relies on the server's signs alone */ }
  }
  function noteWhatIsBehindSurvey() {
    if (!state.woodlandChosen) {
      if (woodlandBeforeReload !== state.view.sessionId) menuBehindSurvey = state.sessionResets;
      state.woodlandChosen = true;
    }
    writeWoodlandNote(menuBehindSurvey === state.sessionResets ? null : state.view.sessionId);
  }

  function setBlankStart(blank) {
    const ws = byId('workspace');
    if (blank) ws.setAttribute('data-blank-start', 'true');
    else ws.removeAttribute('data-blank-start');
    syncPlanOverlay();
  }

  function renderBlankStart() {
    setBlankStart(true);
    document.title = 'Woodland Rack Map';
    // The tutorial still runs: it shows a running lesson's step (and its starter button) while its woodland is created.
    tutorialAfterRender(state);
    syncTutorialDock();
  }

  // Starting a lesson that has no starter woodland of its own (such as "Just show me the controls") is an explicit choice
  // to use the woodland already open, so it is drawn. A lesson with a starter waits until its starter woodland is created.
  function revealForLesson(lessonId) {
    const lesson = lessonId ? lessonById(lessonId) : null;
    if (!lesson || lesson.starter || state.woodlandChosen) return;
    state.woodlandChosen = true;
    renderAll();
  }

  // Starting a lesson from Learn while nothing is drawn yet: a lesson with its own starter woodland creates that starter at
  // once, exactly as the opening dialog's "Guide me…" choice does (the runner's createStarterWoodland, same New Woodland
  // path), so its first read-only steps ("check the stand numbers", "inspect a tree") have a woodland to read. Without
  // this the runner only offers its "Create the starter woodland" button on the first action step, two steps later.
  // Once a woodland is open the tutorial keeps its own behaviour (it offers the starter when its check needs one).
  function startLessonWoodland(lessonId) {
    const lesson = lessonId ? lessonById(lessonId) : null;
    if (lesson && lesson.starter && !state.woodlandChosen) createStarterWoodland(lesson.starter);
    else revealForLesson(lessonId);
  }

  // ---- UI Redesign Slice 2: the Starting Menu ----------------------------------------------------------------------------
  // A full-window panel over the first introduction painting (not a <dialog>, so the New Woodland and Saves dialogs open on
  // top of it). It opens after the introduction's Begin, from the status bar's Menu button and from Learn's "Choose how to
  // start". Every button opens an existing path; nothing here sends a forestry command. It closes once a woodland is open:
  // a lesson choice, a successful New Woodland or Load (state.sessionResets moves), or "Back to the woodland".
  let startMenuOpener = null;
  let startMenuResets = 0;
  // Quit's unsaved-work check in flight ({ id, controller }), if any (repair rounds 2 and 3; see onQuitClick below).
  let quitCheck = null;
  let quitCheckSerial = 0;
  const isStartMenuOpen = () => !byId('start-menu').hidden;
  // Review R2: the menu is modal, so while it covers the woodland the covered page is made `inert` (the browser's built-in
  // way to take a region out of the Tab order and ignore clicks on it). The live announcer and the map heading stay outside
  // these regions; the New Woodland, Saves and Settings dialogs are separate top-level <dialog>s and are not affected.
  const START_MENU_COVERED_IDS = ['skip-trees', 'map-pane', 'inspector-toggle', 'side', 'history-backdrop', 'history-drawer', 'explain-popover'];
  function setStartMenuCovered(covered) {
    for (const id of START_MENU_COVERED_IDS) {
      const node = byId(id);
      if (node) node.inert = covered;
    }
    if (covered) document.body.setAttribute('data-start-menu', 'open');
    else document.body.removeAttribute('data-start-menu');
  }
  function showStartPage(page) {
    byId('start-menu-main').hidden = page !== 'main';
    byId('start-menu-settings').hidden = page !== 'settings';
    const focusTarget = page === 'settings' ? byId('start-settings-title') : byId('start-guided');
    if (focusTarget) focusTarget.focus();
  }
  function openStartMenu() {
    if (state.inspection) return;
    const menu = byId('start-menu');
    if (menu.hidden) {
      const active = document.activeElement;
      startMenuOpener = active && active !== document.body ? active : null;
    }
    closeFloatingMenus();
    closeEncyclopedia(false);
    startMenuResets = state.sessionResets || 0;
    byId('start-resume').hidden = !state.woodlandChosen;
    renderStartMoney();
    renderStartDemo1();
    menu.hidden = false;
    setStartMenuCovered(true);
    showStartPage('main');
  }
  // ---- Demo 1: adaptive Scenario 1 button and the Woodland Builder card ------------------------------------------------------
  // Start / Continue / Replay follows the stored tutorial progress; the builder card shows its lock overlay until Scenario 1
  // has been finished once (or for this tab only when ?unlock=builder / ?unlock=1 is present in the URL, or while store.js
  // DEMO1_BUILDER_TESTING_UNLOCK is true). The lock is read from its own browser-storage key on every render, and a URL
  // session unlock never writes to localStorage.
  function browserStorage() {
    try { return window.localStorage; } catch { return null; }
  }
  function sessionBuilderUnlock() {
    try { return hasSessionBuilderUnlockParam(window.location ? window.location.search : ''); } catch { return false; }
  }
  function currentBuilderUnlock() {
    return builderUnlockState(browserStorage(), DEMO1_BUILDER_TESTING_UNLOCK || sessionBuilderUnlock());
  }
  function renderStartDemo1() {
    const s1 = scenarioOneMenuState();
    const title = byId('start-guided-title'), sub = byId('start-guided-sub');
    let subText = s1.sub;
    if (s1.mode === 'continue' && !state.woodlandChosen) {
      if (menuWait?.button === 'start-guided') subText = menuWait.message;
      else if (staleNeedsLoad) subText = s1.sub.replace(/ · .*$/, '') + ' · Load your saved woodland to continue';
    }
    const loadSub = byId('saves-open').querySelector('.start-tile-sub');
    const loadText = menuWait?.button === 'saves-open' ? menuWait.message : 'Open or save your woodlands';
    if (loadSub && loadSub.textContent !== loadText) loadSub.textContent = loadText;
    if (title && title.textContent !== s1.title) title.textContent = s1.title;
    if (sub && sub.textContent !== subText) sub.textContent = subText;
    byId('start-guided').setAttribute('data-scenario-one', s1.mode);
    // Restart Scenario 1 whenever Scenario 1 is part-way through: stored stage progress, or (Repair round 1, B4) its starter
    // woodland open and already moved on before any step was completed.
    byId('start-restart').hidden = !(s1.mode === 'continue' || scenarioOneUnderWay());
    const tile = byId('woodland-open');
    if (!tile || !isDemo1Scope()) return;
    const unlock = currentBuilderUnlock();
    tile.setAttribute('data-locked', String(!unlock.unlocked));
    byId('woodland-open-lock').hidden = unlock.unlocked;
    byId('woodland-open-sub').textContent = unlock.unlocked ? 'Presets or a custom woodland' : 'Woodland Builder unavailable';
  }
  // New Woodland in Demo 1 is the Woodland Builder (a locked card opens the lock explanation); later scopes keep the full
  // New Woodland dialog.
  function onNewWoodlandClick() {
    if (isDemo1Scope()) openDemo1Builder(currentBuilderUnlock());
    else openWoodlandDialog();
  }
  // Repair round 3 (G1): both Quit buttons live in the Starting Menu, so leaving it abandons a Quit whose check is still out.
  // The check is aborted and forgotten; its reply then counts as superseded and never quits, even if the menu has been
  // opened again by the time it arrives.
  function cancelQuitCheck() {
    if (quitCheck) quitCheck.controller.abort();
    quitCheck = null;
  }
  function closeStartMenu(restoreFocus) {
    const menu = byId('start-menu');
    if (menu.hidden) return false;
    cancelQuitCheck();
    cancelMenuWait();
    menu.hidden = true;
    setStartMenuCovered(false);
    const opener = startMenuOpener;
    startMenuOpener = null;
    if (restoreFocus && opener && opener.isConnected && !opener.closest('[hidden]')) opener.focus();
    else if (byId('map-heading')) byId('map-heading').focus();
    // The stand may still be preparing behind the menu: the loading screen takes over from the menu.
    if (standPreparing && !standLoadingCovered()) showLoadingFor('stand', 'Preparing the woodland…');
    return true;
  }
  // A lesson choice from the menu: the runner records it and starts the lesson (and its starter woodland); a lesson without
  // a starter of its own (the controls lesson) shows the woodland already open, with every lens.
  function onStartChoice(key) {
    closeStartMenu(false);
    // Demo 1: the Scenario 1 button starts, continues or replays the guided stages (tutorial/runner.js chooseScenarioOne).
    const lessonId = key === 'guided' ? chooseScenarioOne() : chooseOpening(key);
    if (lessonId) revealForLesson(lessonId);
  }
  // The introduction never starts a walk. Only an explicit start or confirmed restart can do that.
  // Playtest R3 (2026-12-23): the Scenario 1 briefing (intro page 3) shows only here, after the player has chosen Start (or
  // Replay) Scenario 1, never during the opening. Over unsaved Scenario 1 progress the discard question comes first, so the
  // briefing's Begin leads straight into Scenario 1. Continue goes straight back to the running stage, with no briefing.
  let briefingPlan = null;
  function openBriefing(plan) {
    briefingPlan = plan;
    byId('intro-screen').dispatchEvent(new CustomEvent('intro-briefing'));
  }
  async function onScenarioOneClick() {
    if (scenarioOneMenuState().mode === 'continue') {
      if (!state.view) waitForMenuRead('start-guided');
      else if (state.woodlandChosen) onStartChoice('guided');
      else if (staleNeedsLoad) {
        const resets = state.sessionResets;
        // Only Continue followed by a successful Load asks to resume a paused lesson.
        byId('saves-dialog').addEventListener('close', () => {
          if (state.sessionResets !== resets && state.scenarioOneWoodland) resumePausedStageFour();
        }, { once: true });
        openSaveList();
      } else waitForMenuRead('start-guided');
      return;
    }
    const discard = scenarioOneBeginDiscard();
    if (discard && !(await askToConfirm(scenarioOneDiscardQuestion(discard.year)))) return;
    openBriefing({ restart: false, discardConfirmed: Boolean(discard) });
  }
  // Begin Scenario 1 on the briefing: the loading screen covers the woodland until the opening 3D walk has opened and closed
  // again, so the 2D map never flashes up first. Back leaves the Starting Menu exactly as it was.
  function onBriefingBegin() {
    const plan = briefingPlan;
    briefingPlan = null;
    if (plan) startGuidedScenario(plan);
  }
  function onBriefingBack() {
    briefingPlan = null;
    if (isStartMenuOpen()) showStartPage('main');
  }

  // Scenario 2 — Working Mixed Forest: no briefing, tutorial or Builder unlock. The open woodland's unsaved progress gets
  // the same discard question as Scenario 1; Cancel leaves the Starting Menu open and the woodland unchanged.
  async function onScenarioTwoClick() {
    if (await startScenarioTwo(askToConfirm)) closeStartMenu(false);
  }

  function startGuidedScenario({ restart, discardConfirmed }) {
    closeStartMenu(false);
    showOpeningVeil();
    if (restart) restartScenarioOne(startOpeningWalk);
    else beginScenarioOne(startOpeningWalk, { discardConfirmed: Boolean(discardConfirmed) });
  }
  function scenarioOneDiscardQuestion(year) {
    return { title: 'Restart Scenario 1?', text: 'Your unsaved progress (Year ' + year + ') will be lost.', confirm: 'Restart Scenario 1' };
  }

  // ---- Playtest fixes 2026-12-17: one confirmation dialog, Quit, Restart Scenario 1, no phantom Continue, opening veil ------
  // askToConfirm opens #app-confirm-dialog on its safe button and resolves true only for the confirm button; Cancel, Esc and
  // closing it any other way resolve false.
  let confirmAnswer = null;
  function askToConfirm({ title, text, confirm, cancel = 'Cancel' }) {
    const dialog = byId('app-confirm-dialog');
    if (dialog.open) return Promise.resolve(false);
    byId('app-confirm-title').textContent = title;
    byId('app-confirm-text').textContent = text;
    byId('app-confirm-do').textContent = confirm;
    byId('app-confirm-cancel').textContent = cancel;
    openDialog(dialog, byId('app-confirm-cancel'));
    return new Promise((resolve) => { confirmAnswer = resolve; });
  }
  function settleConfirm(answer) {
    const resolve = confirmAnswer;
    confirmAnswer = null;
    const dialog = byId('app-confirm-dialog');
    if (dialog.open) dialog.close();
    if (resolve) resolve(answer);
  }

  // Quit closes the desktop app (CCFSimulator.exe) through its WebView2 message bridge. A page in an ordinary browser cannot
  // close itself, so there the buttons stay hidden and the browser's own tab controls apply.
  function desktopHost() {
    try {
      const host = window.chrome && window.chrome.webview;
      return host && typeof host.postMessage === 'function' ? host : null;
    } catch { return null; }
  }
  function syncQuitButtons() {
    const show = Boolean(desktopHost());
    for (const id of ['start-quit', 'start-settings-quit']) byId(id).hidden = !show;
  }
  // Repair round 1 (B1): the page's copy of the unsaved-work flag can be out of date (a reply that leaves it out keeps the
  // older value), and the desktop app does not ask again once the page has. So Quit asks the page server first, and asks the
  // player whenever the server says there is unsaved work or cannot say.
  // Repair round 2 (F1): the check is bounded (QUIT_CHECK_MS covers the headers and the body), a newer Quit cancels an older
  // check, and a reply counts only for the Quit that asked and only if the woodland is still the one it described (the same
  // session and revisions: any mark, plan change or year step changes them). A superseded reply is dropped. A reply about an
  // older woodland never closes the app: Quit asks instead if the Starting Menu is still open, and otherwise does nothing.
  // A timeout or failure also asks. The reply never writes the page's own unsaved-work flag.
  // Repair round 3 (G1): closing the Starting Menu cancels the check (cancelQuitCheck), and a reply that arrives while the
  // menu is shut is dropped (store.js quitDecision).
  const QUIT_CHECK_MS = 5000;
  async function unsavedProgressNow() {
    if (quitCheck) quitCheck.controller.abort();
    const check = { id: ++quitCheckSerial, controller: new AbortController() };
    quitCheck = check;
    const fenceBefore = JSON.stringify(currentFence());
    const timer = window.setTimeout(() => check.controller.abort(), QUIT_CHECK_MS);
    let serverUnsaved = null;
    try {
      const response = await fetch('api/multi/woodland/options', { method: 'GET', cache: 'no-store', credentials: 'omit',
        redirect: 'error', signal: check.controller.signal });
      const payload = response.ok ? await response.json() : null;
      const current = payload && payload.current;
      if (current && typeof current.hasUnsavedProgress === 'boolean') serverUnsaved = current.hasUnsavedProgress;
    } catch { serverUnsaved = null; } finally { window.clearTimeout(timer); }
    const superseded = quitCheck !== check;
    if (!superseded) quitCheck = null;
    return { superseded, woodlandChanged: JSON.stringify(currentFence()) !== fenceBefore, busy: Boolean(state.busy),
      menuOpen: isStartMenuOpen(), serverUnsaved, pageUnsaved: state.hasUnsavedProgress === true };
  }
  async function onQuitClick() {
    const host = desktopHost();
    if (!host) return;
    const facts = await unsavedProgressNow();
    const decision = quitDecision(facts);
    if (decision === 'drop') return;
    if (decision === 'ask') {
      const known = facts.serverUnsaved === true || facts.pageUnsaved;
      const quit = await askToConfirm({
        title: 'Quit without saving?',
        text: (known ? 'This woodland has changes that are not saved.' : 'The simulator could not check for unsaved changes.') +
          ' Quitting now loses them. To keep them, choose Keep playing, then save from Load / Continue Save on the Starting Menu.',
        confirm: 'Quit without saving', cancel: 'Keep playing',
      });
      if (!quit) return;
    }
    try { host.postMessage({ type: 'ccf-quit-app' }); } catch { announce('The simulator could not be closed from here. Press Alt+F4 to close it.'); }
  }

  async function onRestartScenarioOne() {
    const unsaved = state.hasUnsavedProgress === true && state.view && state.view.source;
    const restart = await askToConfirm(unsaved ? scenarioOneDiscardQuestion(state.view.source.ecologicalYear) : {
      title: 'Restart Scenario 1?',
      text: 'Scenario 1 starts again from Stage 1 on a fresh woodland. Saved games are not changed.',
      confirm: 'Restart Scenario 1',
    });
    if (restart) openBriefing({ restart: true, discardConfirmed: true });
  }

  // The press expires separately from the read. A late reply can refresh the menu, but
  // only a current press may open anything (and a different menu choice cancels it).
  let menuWait = null;
  let savesCheck = null;
  let staleNeedsLoad = false;
  function cancelMenuWait() {
    if (!menuWait) return;
    window.clearTimeout(menuWait.timer);
    menuWait = null;
    renderStartDemo1();
  }
  function finishMenuWait() {
    const button = menuWait?.timer ? menuWait.button : null;
    cancelMenuWait();
    if (!button || !isStartMenuOpen()) return;
    if (button === 'saves-open') openSaveList();
    else onScenarioOneClick(); // no saves may have changed Continue to Start
  }
  function stopWaiting(message) {
    if (!menuWait) return;
    window.clearTimeout(menuWait.timer);
    menuWait.timer = null;
    menuWait.message = message;
    renderStartDemo1();
    announce(message);
  }
  function waitForMenuRead(button) {
    if (menuWait?.timer) return;
    const message = state.view ? 'Checking for saved woodlands…' : 'Checking the woodland…';
    const timer = window.setTimeout(() => stopWaiting(state.view
      ? 'Still checking saved woodlands. Press Continue to keep waiting.'
      : 'Still reading the woodland. Try again or reload the page.'), 10000);
    menuWait = { button, timer, message };
    renderStartDemo1();
    announce(message);
    if (state.view) checkStaleScenarioOne();
    else if (!state.busy) readOpeningWoodland();
  }
  async function readOpeningWoodland() {
    await reread(false);
    if (!state.view) stopWaiting('Could not read the woodland. Try again.');
  }
  async function openSaveList() {
    // Without a view Load has no command fence, so recover the woodland first.
    if (!state.view) { waitForMenuRead('saves-open'); return; }
    const opening = openSaves();
    const status = byId('saves-status');
    const message = 'Checking saved woodlands…';
    status.textContent = message;
    await opening;
    if (status.textContent === message) status.textContent = '';
  }
  async function checkStaleScenarioOne() {
    if (scenarioOneMenuState().mode !== 'continue') return;
    // Join a slow check across successive presses. Only an explicit retry after a minute
    // replaces an unanswered request. Abort it so retries cannot accumulate open reads.
    if (savesCheck && performance.now() - savesCheck.started < 60000) return;
    savesCheck?.controller.abort();
    const request = { controller: new AbortController(), started: performance.now() };
    savesCheck = request;
    let slots = null;
    try {
      const response = await fetch('api/multi/saves', { cache: 'no-store', credentials: 'omit',
        redirect: 'error', signal: request.controller.signal });
      const payload = await response.json();
      if (payload?.refusal?.code === 'UnityBridgeLocked') hooks.checkWalk?.();
      if (response.ok && !payload?.refusal) slots = payload?.slots;
    } catch { /* An unreadable list must never clear progress. */ }
    if (savesCheck !== request) return;
    savesCheck = null;
    if (!Array.isArray(slots)) {
      stopWaiting('Could not check saved woodlands. Try Continue again or choose Load / Continue Save.');
      return;
    }
    // Repair round 1 (N2): only a save that can be loaded (or recovered from its backup) can continue anything, so corrupt,
    // incompatible and missing entries do not count. The list does not say which woodland a save holds, so a loadable
    // Woodland Builder save still counts; Continue then opens the saved games and the player chooses.
    const usable = slots.filter((slot) => slot && (slot.canLoad === true || slot.recoverable === true)).length;
    const verdict = settleStaleScenarioOne({ startedFresh: !state.woodlandChosen, savedGameCount: usable });
    staleNeedsLoad = verdict === 'load';
    renderStartDemo1();
    finishMenuWait();
  }

  // ---- The loading screen (#opening-veil, drawn by intro/intro.js) ------------------------------------------------------
  // ONE loading screen for every loading moment: the first paint and start-up (multi.html shows it before any script runs),
  // Scenario 1's start and its opening walk, every Walk This Rack in 3D, and the 2.5D stand while it is being prepared. Each
  // moment adds a reason; the screen comes down by itself after two quiet checks in a row in which none of its reasons is
  // still under way, so a failed read, a cancelled or failed walk, or an error can never leave it stuck. The stand's
  // preparation also keeps an already-shown screen up, so the player never sees a second loading picture after the first.
  const loadingReasons = new Set();
  let veilTimer = 0;
  let veilQuietTicks = 0;
  let startupPending = true;
  let standPreparing = false;
  // The longest the start-up reason waits for the first woodland read, in case that read never settles.
  const STARTUP_LOADING_LIMIT_MS = 30000;
  function setVeilCovered(covered) {
    for (const id of START_MENU_COVERED_IDS) {
      const node = byId(id);
      if (node) node.inert = covered || isStartMenuOpen();
    }
  }
  // The Starting Menu and the introduction already cover the stand, so its preparation never raises the screen over them.
  function standLoadingCovered() {
    return isStartMenuOpen() || Boolean(byId('intro-screen')?.open);
  }
  function loadingReasonActive(reason) {
    const walking = typeof hooks.walkActive === 'function' && hooks.walkActive();
    if (reason === 'startup') return startupPending;
    if (reason === 'scenario') return openingWalkPending() || walking || state.busy;
    if (reason === 'walk') return walking || state.busy;
    if (reason === 'stand') return standPreparing && !standLoadingCovered();
    return false;
  }
  function showLoadingFor(reason, status) {
    loadingReasons.add(reason);
    showLoadingScreen(status, reason);
    setVeilCovered(true);
    veilQuietTicks = 0;
    if (!veilTimer) veilTimer = window.setInterval(settleOpeningVeil, 250);
  }
  function showOpeningVeil() {
    showLoadingFor('scenario', desktopHost() ? 'Opening the woodland in 3D…' : 'Setting up the woodland…');
  }
  function onStandPreparing(preparing) {
    standPreparing = Boolean(preparing);
    if (!standPreparing) return;
    if (loadingScreenShown()) loadingReasons.add('stand');
    else if (!standLoadingCovered()) showLoadingFor('stand', 'Preparing the woodland…');
  }
  function hideOpeningVeil(focusId = 'map-heading') {
    window.clearInterval(veilTimer);
    veilTimer = 0;
    veilQuietTicks = 0;
    loadingReasons.clear();
    if (!loadingScreenShown()) return;
    const veil = byId('opening-veil');
    hideLoadingScreen();
    scheduleCandidateClearance();
    setVeilCovered(false);
    // Move focus only when it was lost under the screen: a walk's own return focus or the Starting Menu keep theirs.
    const active = document.activeElement;
    if (document.querySelector('dialog[open]') || (active && active !== document.body && !veil.contains(active))) return;
    const focusTarget = byId(focusId) || byId('map-heading');
    if (focusTarget) focusTarget.focus();
    // A disabled or hidden button takes no focus: use the heading, never nothing.
    if (document.activeElement !== focusTarget) byId('map-heading').focus();
  }
  function settleOpeningVeil() {
    // A slow start-up read keeps the page busy past the tutorial's 30 s starter wait: its step card then asks the player to
    // create the starter woodland, so the screen comes down at once and the button is reachable (weekend fix 2026-12-19).
    if (loadingReasons.has('scenario') && starterNeedsPlayer()) { hideOpeningVeil('tutorial-create-starter'); return; }
    const busy = [...loadingReasons].some(loadingReasonActive) || (standPreparing && !standLoadingCovered());
    veilQuietTicks = busy ? 0 : veilQuietTicks + 1;
    // Two quiet checks in a row: the walk's start runs one task after the woodland appears.
    // walk.js cannot focus its button while this screen covers it. The heading is never covered, so Scenario 1's opening walk
    // has already focused that, and hideOpeningVeil leaves it there.
    if (veilQuietTicks >= 2) hideOpeningVeil(loadingReasons.has('walk') ? 'walk-rack' : undefined);
  }
  // walk.js raises the same screen for every Walk This Rack in 3D (and a walk found live after a reload).
  hooks.showLoadingScreen = (status) => showLoadingFor('walk', status);
  // The menu closes by itself once a New Woodland or a Load has replaced the woodland behind it.
  function syncStartMenuAfterRender() {
    if (!isStartMenuOpen()) return;
    // Slice 3: a survey opened from the menu's "Inspect a real woodland" replaces the screen, so the menu steps aside.
    if (state.inspection) { closeStartMenu(false); return; }
    if (state.woodlandChosen && (state.sessionResets || 0) !== startMenuResets) { closeStartMenu(false); return; }
    // A woodland resumed by the start-up read (unsaved work, an advanced year) can be returned to.
    byId('start-resume').hidden = !state.woodlandChosen;
    renderStartMoney();
    renderStartDemo1();
  }
  // Slice 3: Money On / Off in Settings & Controls, offered while a woodland is open. It opens the same confirmation as the
  // Woodland details button (a fresh Year-0 session); the label is the current mode.
  function renderStartMoney() {
    const row = byId('start-money');
    if (!row) return;
    row.hidden = !state.woodlandChosen || Boolean(state.inspection);
    const text = isEconomyEnabled() ? 'Money: On' : 'Money: Off';
    const labelNode = byId('start-economy-label');
    if (labelNode.textContent !== text) labelNode.textContent = text;
    byId('start-economy').setAttribute('aria-pressed', String(isEconomyEnabled()));
  }
  // Leaving a survey (see noteWhatIsBehindSurvey). True when the player is back at the Starting Menu.
  function afterInspectionExit() {
    const backToMenu = menuBehindSurvey === state.sessionResets;
    menuBehindSurvey = null;
    writeWoodlandNote(null);
    if (!backToMenu) return false;
    state.woodlandChosen = false;
    renderAll();
    openStartMenu();
    return true;
  }

  // ---- Slice 2: small floating menus (Advance Year split menu, More views, Overlays, Map Key) ----------------------------
  function setPopup(toggleId, popupId, open) {
    const toggle = byId(toggleId);
    const popup = byId(popupId);
    if (!toggle || !popup) return;
    popup.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (popupId === 'overlays-panel') {
      if (open) hooks.tutorialControl?.('overlays');
      if (tutorialStepOnScreen() === 'inspect-gap') tutorialAfterRender(state);
      refreshNextAction();
    }
  }
  // Slice 3: the Overlays menu and the Map Key are floating cards of the same family, so Esc and an outside click close them
  // too. Focus that was inside a closing card goes back to the button that opened it.
  const FLOATING_MENUS = [['advance-more', 'advance-menu'], ['side-more', 'side-more-menu'], ['overlays-toggle', 'overlays-panel'],
    ['map-key-toggle', 'map-key-panel']];
  const FLOATING_MENU_SELECTOR = FLOATING_MENUS.flat().map((id) => '#' + id).join(', ') + ', #explain-popover';
  const FOOT_CARDS = { 'overlays-panel': 'overlays-toggle', 'map-key-panel': 'map-key-toggle' };
  // reclaimLostFocus (outside click only): a click on the bare map drops focus to the page body, so a foot card closing
  // that way also hands focus back to its button. A click on another control keeps the focus that control took.
  function closeFloatingMenus(keepFootCards, reclaimLostFocus) {
    let closed = false;
    for (const [toggleId, popupId] of FLOATING_MENUS) {
      const footCard = Boolean(FOOT_CARDS[popupId]);
      if (keepFootCards && footCard) continue;
      const popup = byId(popupId);
      if (!popup || popup.hidden) continue;
      const active = document.activeElement;
      const hadFocus = popup.contains(active);
      const lostFocus = Boolean(reclaimLostFocus && footCard && (!active || active === document.body));
      setPopup(toggleId, popupId, false);
      if ((hadFocus || lostFocus) && byId(toggleId)) byId(toggleId).focus();
      closed = true;
    }
    return closed;
  }
  // Overlays and Map Key open one at a time; a second click on the same button closes its card.
  // Review R1: both cards come before the lens bar in the page, so opening one moves focus to the card itself (its first
  // Tab then reaches the card's first control), and closing it by its button keeps focus on that button.
  function toggleFootPopup(toggleId, popupId) {
    const popup = byId(popupId);
    const open = popup.hidden;
    closeFloatingMenus();
    setPopup(toggleId, popupId, open);
    if (open && typeof popup.focus === 'function') popup.focus();
    else if (!open) byId(toggleId).focus();
  }
  // The keyboard path through a foot card, as if it sat right after its button: Tab on the button (card open) enters the
  // card, Shift+Tab from the card's start returns to the button, and Tab past the card's last control moves on to whatever
  // follows the button. The card stays open until Esc, an outside click or its button closes it.
  // BEGIN focus-helpers. Pure: no page state, only the element passed in (tests/inspect-focus/inspect-focus.test.mjs runs
  // this block on its own against a small DOM stand-in).
  // Can Tab land on this element now? Not when it is disabled, hidden, out of the Tab order, hidden from assistive technology,
  // inside an inert or hidden part of the page (focus() on it would do nothing), or not laid out at all.
  function canTakeTabFocus(node) {
    if (!node || node.disabled || node.hidden) return false;
    if (node.getAttribute('tabindex') === '-1' || node.getAttribute('aria-hidden') === 'true') return false;
    if (typeof node.closest === 'function' && node.closest('[inert], [hidden]')) return false;
    return node.getClientRects().length > 0;
  }
  // END focus-helpers

  function tabbableIn(root) {
    const selector = 'button, [href], input, select, textarea, [tabindex]';
    return Array.from(root.querySelectorAll(selector)).filter(canTakeTabFocus);
  }
  function wireFootCardFocus(toggleId, popupId) {
    const toggle = byId(toggleId);
    const popup = byId(popupId);
    // Wave 1 F-01 (fixed in Wave 2): only a Tab that the candidate cycle really takes (candidateTabOwnsFocus: focus on the page,
    // the Overlays button or inside the Overlays card while a candidate switch is on) bypasses these listeners. The Overlays
    // card also stays out of the keyboard path while candidates are shown, so Tab never walks through its controls. The Map
    // Key card keeps its own Tab path with or without candidates. The Stand Inspection is no longer a focus trap, so it never
    // switches them off.
    const candidatesOwnCard = () => popupId === 'overlays-panel' && candidatesShown();
    const standAside = (event) => candidatesOwnCard() || candidateTabOwnsFocus(event);
    // Review R9: Shift+Tab on the button (card open) enters the card too, at its last control, so the open card is reached
    // from its own button in both directions. Esc, a re-click or an outside click closes it as before.
    toggle.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab' || event.defaultPrevented || popup.hidden || standAside(event)) return;
      const inside = tabbableIn(popup);
      const target = event.shiftKey ? inside[inside.length - 1] : inside[0];
      if (!target) return;
      event.preventDefault();
      target.focus();
    });
    popup.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab' || standAside(event)) return;
      const inside = tabbableIn(popup);
      const active = document.activeElement;
      if (event.shiftKey && (active === popup || active === inside[0])) {
        event.preventDefault();
        toggle.focus();
      } else if (!event.shiftKey && (active === inside[inside.length - 1] || inside.length === 0)) {
        const page = tabbableIn(document).filter((node) => !popup.contains(node));
        const next = page[page.indexOf(toggle) + 1];
        if (next) {
          event.preventDefault();
          next.focus();
        }
      }
    });
    // Review R5: the reverse of that last step. Shift+Tab from the control that follows the button (the Map Key button after
    // Overlays, the first control after the lens bar after the Map Key) goes back into the open card at its last control.
    document.addEventListener('keydown', (event) => {
      // Wave 4: a Shift+Tab the map workspace already took (strict guard in onKeyDown) never re-enters the card.
      if (event.key !== 'Tab' || !event.shiftKey || event.defaultPrevented || popup.hidden || standAside(event)) return;
      const page = tabbableIn(document).filter((node) => !popup.contains(node));
      const after = page[page.indexOf(toggle) + 1];
      const inside = tabbableIn(popup);
      if (!after || document.activeElement !== after || inside.length === 0) return;
      event.preventDefault();
      inside[inside.length - 1].focus();
    }, true);
  }
  // Review R2: the ground choices behave as one radio group: a single Tab stop (the checked choice) and the arrow keys
  // move the selection between the choices this woodland and lens offer, wrapping at the ends.
  function onOverlayChoiceKey(event) {
    const steps = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const choice = event.target.closest('[data-overlay-choice]');
    if (!choice || !(event.key in steps || event.key === 'Home' || event.key === 'End')) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const choices = Array.from(document.querySelectorAll('[data-overlay-choice]')).filter((node) => !node.hidden);
    if (choices.length === 0) return;
    let index = choices.indexOf(choice);
    if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = choices.length - 1;
    else index = (index + steps[event.key] + choices.length) % choices.length;
    event.preventDefault();
    const target = choices[index];
    setOverlay(target.getAttribute('data-overlay-choice'));
    target.focus();
  }
  // ---- UI Redesign Slice 4: the In-Game Encyclopedia (encyclopedia/panel.js) ---------------------------------------------
  // Every way in opens the same panel; each passes the control that opened it, so Esc or the Back button returns focus there.
  // `fallback` finds the same control again when a render has replaced it (the species link, the tutorial link).
  function onEncyclopediaOpenChange(open, origin) {
    // Keep the menu painting visible, while the encyclopedia is the sole active modal.
    if (origin === 'start') byId('start-menu').inert = open;
    byId('encyclopedia-open').setAttribute('aria-expanded', String(open));
    if (open) {
      closeFloatingMenus();
      closeExplain(false);
    }
    // The tutorial card folds to its one-line strip while the player reads (syncTutorialDock), and the map is framed again
    // for the wider panel.
    syncTutorialDock();
    requestReframe();
  }
  function openEncyclopediaFromTopBar() {
    if (isEncyclopediaOpen()) { closeEncyclopedia(true); return; }
    openEncyclopedia({ opener: byId('encyclopedia-open'), origin: 'woodland' });
  }
  // The tutorial card's "Why does this matter?" deep link: the step's own reason is quoted on top of its page.
  function openEncyclopediaFromTutorial(button) {
    const [lessonId, stepId] = String(button.getAttribute('data-encyclopedia-step') || '').split('/');
    const lesson = lessonById(lessonId);
    const index = lesson && Array.isArray(lesson.steps) ? lesson.steps.findIndex((step) => step.id === stepId) : -1;
    openEncyclopedia({
      topicId: button.getAttribute('data-encyclopedia-topic'),
      opener: button,
      fallback: () => document.querySelector('#learn-step [data-encyclopedia-topic]'),
      origin: 'tutorial',
      stepNumber: index >= 0 ? index + 1 : null,
      quote: index >= 0 ? lesson.steps[index].why : null,
    });
  }
  // The pinned explanation's "More about this": focus later returns to the ? button the explanation belongs to.
  function openEncyclopediaFromExplanation() {
    const key = byId('explain-popover').getAttribute('data-explain-key');
    const topicId = topicForExplanation(key);
    if (!topicId) return;
    const trigger = explainTriggerNode();
    // Opening the encyclopedia dismisses floating menus. Restore Overlays before trying to focus its help button.
    const fallback = trigger?.closest('#overlays-panel') ? () => {
      setPopup('overlays-toggle', 'overlays-panel', true);
      return trigger;
    } : null;
    openEncyclopedia({ topicId, opener: trigger, fallback, origin: 'woodland' });
  }
  // The right-hand panel's More tab names the view it is showing.
  const MORE_PANES = ['navigator', 'trees', 'history', 'details', 'learn'];
  function renderMoreTab(pane) {
    const more = byId('side-more');
    if (!more) return;
    const inMore = MORE_PANES.includes(pane);
    more.setAttribute('aria-pressed', String(inMore));
    const names = { navigator: 'Navigator', trees: 'Tree list', history: 'Results', details: 'Details', learn: 'Learn' };
    more.setAttribute('aria-label', inMore ? 'More · ' + names[pane] : 'More');
    const text = 'More';
    const labelNode = byId('side-more-label');
    if (labelNode.textContent !== text) labelNode.textContent = text;
  }

  // ---- Screen polish R2 + Floating tutorial R1: the running tutorial step stays visible --------------------------------
  // tutorial/runner.js renders the step card into #learn-step, inside #tutorial-dock, which floats over the map below the
  // action bar (so the inspector keeps its full height). This only marks whether a lesson is running (CSS shows the card
  // then), keeps the player's minimise choice and the short title, expands a collapsed inspector each time a new step
  // starts, and moves the yellow-gold next-action highlight. The runner's own "Pause this lesson" control still hides the
  // card, because the card then goes idle. Everything here is read from the rendered card; nothing in tutorial/ is changed.
  let lastTutorialStepKey = null;
  let lastRackHalf = null;
  let lastHabitatExample;
  const habitatExample = () => byId('learn-step')?.querySelector?.('[data-habitat-example]')?.dataset.habitatExample;
  // The rack (1-based) a guided step keeps new Crop Trees to (lesson data cropRackOnly, drawn by the runner on the step card),
  // or null. Free play, the Woodland Builder and every other step return null: no restriction.
  function tutorialCropRackOnly() {
    const dock = byId('tutorial-dock');
    if (!dock || dock.getAttribute('data-tutorial-active') !== 'true') return null;
    const stepNode = byId('learn-step')?.querySelector('[data-tutorial-step]');
    const rack = Number(stepNode ? stepNode.getAttribute('data-tutorial-crop-rack') : NaN);
    return Number.isInteger(rack) && rack >= 1 ? rack : null;
  }
  const TUTORIAL_CROP_RACK_NOTICE = 'For this tutorial, please select a Crop Tree in Rack 1 so we can follow the steps in order.';

  function tutorialStepOnScreen() {
    const box = byId('learn-step');
    const dock = byId('tutorial-dock');
    if (!box || !dock || dock.getAttribute('data-tutorial-active') !== 'true') return null;
    const stepNode = box.querySelector('[data-tutorial-step]');
    return stepNode ? stepNode.getAttribute('data-tutorial-step') : null;
  }
  function syncTutorialDock() {
    const dock = byId('tutorial-dock');
    const box = byId('learn-step');
    if (!dock || !box) return;
    const half = tutorialRack1Half();
    const example = state.candidateFilter.habitat ? habitatExample() : undefined;
    const exampleChanged = state.candidateFilter.habitat && example !== lastHabitatExample;
    lastHabitatExample = example;
    if ((closeCompareAfterHalf(lastRackHalf, half) || exampleChanged) && standViewAvailable) {
      // The map may already have drawn this turn using the previous card's rings.
      mapRenderer.render(buildMapFrame({ mapOnly: true }));
    }
    lastRackHalf = half;
    const running = box.childElementCount > 0 && box.querySelector('[data-tutorial-state="idle"]') === null;
    if (dock.getAttribute('data-tutorial-active') !== String(running)) {
      dock.setAttribute('data-tutorial-active', String(running));
      // Extend Treatment is hidden while the guided tutorial runs: an open preview is dropped (its highlights go with it).
      if (running && state.extendTreatment) { state.extendTreatmentRequest += 1; state.extendTreatment = null; }
      if (running) state.planCompare = null;
      renderExtendTreatment();
      renderPlanCompare();
      renderQuickMark();
      // The card's space is kept clear of trees, so the map is framed again.
      requestReframe();
    }
    const stepNode = running ? box.querySelector('[data-tutorial-step]') : null;
    const lessonName = box.querySelector('.tutorial-lesson-name');
    const key = stepNode ? (lessonName ? lessonName.textContent : '') + '/' + stepNode.getAttribute('data-tutorial-step') : null;
    if (key !== null && key !== lastTutorialStepKey) {
      box.scrollTop = 0;
      expandInspector();
    }
    lastTutorialStepKey = key;
    renderDockBar(dock, box);
    refreshNextAction();
  }

  // R1.4: a minimise toggle. The choice is kept for this browser tab only (sessionStorage, never simulation state); when
  // minimised the bar still shows the current step's prompt so the lesson stays visible.
  const DOCK_COLLAPSED_KEY = 'ccf.multi.tutorialDockCollapsed';
  let dockCollapsed = readDockCollapsed();
  function readDockCollapsed() {
    try { return window.sessionStorage.getItem(DOCK_COLLAPSED_KEY) === 'true'; } catch { return false; }
  }
  function setDockCollapsed(collapsed) {
    dockCollapsed = Boolean(collapsed);
    try { window.sessionStorage.setItem(DOCK_COLLAPSED_KEY, String(dockCollapsed)); } catch { /* storage unavailable: keep it in memory */ }
    syncTutorialDock();
    requestReframe();
  }
  function renderDockBar(dock, box) {
    // Slice 4: while the encyclopedia is open the card shows only its strip ("Waiting while you read"), without changing the
    // player's own minimise choice; it unfolds again when the encyclopedia closes.
    const reading = isEncyclopediaOpen();
    const visiting = Boolean(cropInspection && box.querySelector('#tutorial-next'));
    const folded = (dockCollapsed && !visiting) || reading;
    const collapsed = String(folded);
    if (dock.getAttribute('data-collapsed') !== collapsed) dock.setAttribute('data-collapsed', collapsed);
    const toggle = byId('tutorial-dock-toggle');
    toggle.hidden = visiting;
    toggle.setAttribute('aria-expanded', String(!folded));
    const toggleText = dockCollapsed ? 'Reopen' : '–';
    if (toggle.textContent !== toggleText) toggle.textContent = toggleText;
    toggle.setAttribute('aria-label', dockCollapsed ? 'Reopen the tutorial step' : 'Minimise the tutorial step');
    toggle.setAttribute('title', dockCollapsed ? 'Reopen' : 'Minimise');
    const prompt = box.querySelector('.tutorial-step-prompt') || box.querySelector('.tutorial-complete');
    const progress = box.querySelector('.tutorial-progress');
    const chapterNode = box.querySelector('[data-chapter-label]');
    const chapter = chapterNode ? chapterNode.getAttribute('data-chapter-label') : '';
    const stepText = progress ? progress.textContent.trim() : '';
    const head = [chapter, stepText].filter(Boolean).join(' · ') || 'Tutorial';
    const title = reading ? head + ' · ' + ENCYCLOPEDIA_TEXT.dockReading
      : dockCollapsed && prompt ? head + ' · ' + (prompt.getAttribute('data-plain-title') || prompt.textContent).trim() : head;
    const titleNode = byId('tutorial-dock-title');
    if (titleNode.getAttribute('data-plain-title') !== title) {
      titleNode.setAttribute('data-plain-title', title);
      titleNode.textContent = title;
      if (folded) decorateControls(titleNode);
    }
    renderTutorialStrip(progress);
  }
  // The segmented progress strip under the card's heading: one segment per step, done ones lighter, the current one butter.
  function renderTutorialStrip(progress) {
    const strip = byId('tutorial-strip');
    if (!strip) return;
    const index = progress ? Number(progress.getAttribute('data-step-index')) : NaN;
    const total = progress ? Number(progress.getAttribute('data-step-total')) : NaN;
    const key = Number.isFinite(index) && Number.isFinite(total) && total > 0 ? index + '/' + total : '';
    if (strip.getAttribute('data-key') === key) return;
    strip.setAttribute('data-key', key);
    if (!key) { strip.replaceChildren(); return; }
    const segments = [];
    for (let i = 1; i <= total; i += 1) segments.push(el('span', { class: 'seg' + (i < index ? ' done' : i === index ? ' current' : '') }));
    strip.replaceChildren(...segments);
  }

  // ---- Floating tutorial R2: one yellow-gold next-action highlight ---------------------------------------------------
  // The active step id is read from the rendered card (#learn-step [data-tutorial-step]) and mapped to the control the
  // player needs next. A step whose control lives in a side pane that is not open highlights that pane's tab first; once
  // the tab is open, the control itself takes the highlight. Exactly one element is highlighted at a time. An unknown step
  // id (for example, one renamed in a later lesson) simply highlights nothing. The element gets data-next-action (the gold
  // ring, fill and pulsing glow in multi.css) and aria-describedby pointing at #next-action-cue, so screen readers announce
  // it too. Playtest UI pass (2026-12-12): there is no visible "Next" tag any more; the glow alone marks the control.
  const NEXT_ACTION_CUE = 'next-action-cue';
  const inDom = (node) => Boolean(node && node.isConnected && !node.hidden && !node.closest('[hidden]'));
  const onScreen = (node) => inDom(node) && (typeof node.checkVisibility !== 'function' || node.checkVisibility());

  function inspectedLivingTree() {
    const id = selectedId();
    return id && livingIn(state.areaId, id) ? id : null;
  }
  // The open side pane, or the tab (or the collapsed-inspector toggle) that opens it. Slice 2: Learn is opened from the top bar,
  // and the other views behind the panel's More tab are reached through More (its menu is closed until clicked).
  function viaPane(pane, control) {
    if (!control) return null;
    if (state.inspectorCollapsed) return { node: byId('inspector-toggle'), role: 'tab' };
    const openPane = byId('side').getAttribute('data-pane');
    if (openPane !== pane) {
      if (pane === 'learn') return { node: byId('learn-open'), role: 'tab' };
      // Slice 3: inside the More views the segmented strip is the visible way between them.
      const strip = document.querySelector('#more-subtabs [data-pane-button="' + pane + '"]');
      if (MORE_PANES.includes(openPane) && openPane !== 'learn' && strip && onScreen(strip)) return { node: strip, role: 'tab' };
      if (MORE_PANES.includes(pane) && byId('side-more-menu').hidden) return { node: byId('side-more'), role: 'tab' };
      return { node: document.querySelector('[data-pane-button="' + pane + '"]'), role: 'tab' };
    }
    return inDom(control) ? { node: control, role: 'action' } : null;
  }
  // With no living tree inspected, the next thing to do is choose one on the map, so the Tree panel's "No tree selected"
  // prompt (which says how) takes the highlight; the map itself is never marked.
  function chooseTreePrompt() {
    return !inspectedLivingTree() && !selectedId() && inDom(byId('inspector-empty')) ? byId('inspector-empty') : null;
  }
  // Crop Tree first, then its competitors' Add to Work Plan (R3: the competitor list is locked until the tree is a Crop Tree).
  // Stage 1 playtest polish: between the two, the five-competitors list takes the highlight until at least one competitor
  // is ticked, so the player is shown where to choose before being shown where to add.
  function treeReleaseControl() {
    const id = inspectedLivingTree();
    const crop = byId('crop-button');
    if (!id || !inDom(crop)) return chooseTreePrompt();
    const area = areaView(state.areaId);
    if (!(area && area.cropTreeIds.includes(id))) return crop;
    const list = byId('competition-content');
    const ticked = draftOf(state.areaId).length > 0;
    if (!ticked && !inDom(document.querySelector('#batch-result [data-batch="dismiss"]')) &&
      inDom(list) && list.querySelector('input[data-draft]:not(:disabled)')) return list;
    const form = byId('add-form');
    if (!inDom(form)) return null;
    // Right after an Add, the result note stands in for the Add form at desktop widths (CSS); its Dismiss button brings the
    // form back, so it is the visible next control until the player picks another tree.
    const dismiss = document.querySelector('#batch-result [data-batch="dismiss"]');
    if (getComputedStyle(form).display === 'none' && inDom(dismiss)) return dismiss;
    return byId('add-button');
  }
  function cropControl() {
    const id = inspectedLivingTree();
    const area = areaView(state.areaId);
    if (!id) return chooseTreePrompt();
    return !(area && area.cropTreeIds.includes(id)) && inDom(byId('crop-button')) ? byId('crop-button') : null;
  }
  // Work Plan: Approve while orders are pending, then Execute once approved (Wave 4: Execute runs directly).
  function planControl() {
    if (state.view && state.view.approved) return viaPane('plan', byId('execute'));
    return viaPane('plan', inDom(byId('approve')) ? byId('approve') : null);
  }
  // Follow the release from the selected tree to approval and execution of the Work Plan.
  function approvingWaveControl() {
    if (state.view && state.view.approved) return planControl();
    const pane = byId('side').getAttribute('data-pane');
    const treeControl = treeReleaseControl();
    if (pane === 'plan' && !state.inspectorCollapsed && inDom(byId('approve'))) return { node: byId('approve'), role: 'action' };
    if (treeControl) return viaPane('tree', treeControl);
    return state.view && state.view.pending.length > 0 ? planControl() : null;
  }
  // Playtest controls pass: Stage 1 drafts the first thinning before it approves anything, so the drafting steps only ever
  // point at the selected tree's release control (tick rivals, Add to Fell plan) and never at Approve or Execute.
  function draftingWaveControl() {
    if (selectedId() && treeLabel(selectedId()) === 'R1-122' && !isHabitatTree(state.areaId, selectedId())) {
      return viaPane('tree', byId('habitat-button'));
    }
    if (!state.candidateFilter.crop) {
      return action(byId(byId('overlays-panel').hidden ? 'overlays-toggle' : 'cand-crop-toggle'));
    }
    if (!state.overheadView) return action(byId('view25d-overhead'));
    const treeControl = treeReleaseControl();
    return treeControl ? viaPane('tree', treeControl) : null;
  }
  // Wave 4: the Rack 2 step points at the Extend tab until it is open, then at Apply once the target cards are ready. The
  // manual route (Q / E and the marking rhythm) needs no cue of its own.
  function extendTabControl() {
    const pane = byId('side').getAttribute('data-pane');
    if (pane !== 'extend') return { node: byId('extend-tab'), role: 'tab' };
    const et = state.extendTreatment;
    if (!et) return null;
    if (et.sourceRackId !== allAreas()[0]?.areaId) return action(byId('extend-source'));
    const target = allAreas()[1]?.areaId;
    if (!target) return null;
    if (!et.ids.includes(target)) return action(document.querySelector('[data-include-rack="' + CSS.escape(target) + '"]'));
    const accept = byId('extend-accept');
    return !accept.disabled && et.preview?.targets.some(t => t.rackId === target && t.removals.length) ? action(accept) : null;
  }
  function advanceControl() {
    const skip = byId('skip-review');
    const more = byId('advance-more');
    const menuClosed = byId('advance-menu').hidden;
    if (skip.hidden || skip.disabled || skip.classList.contains('blocked') ||
        (menuClosed ? more.disabled || !onScreen(more) : !onScreen(skip))) return action(byId('advance'));
    return action(menuClosed ? more : skip);
  }
  const action = (node) => (node ? { node, role: 'action' } : null);
  function beechControl(step) {
    // An occupied pin asks for another square even when the walk is unavailable.
    if (step === 'plant-beech' && desktopHost() && !state.view.approved) return null; // The runner owns Walk and retry.
    const movePin = step === 'pin-beech' && state.groundPin;
    if (state.view.approved || (!movePin && (!desktopHost() || hooks.walkUnavailable?.('plant-beech')))) {
      return NEXT_ACTION_BY_STEP['choose-planting']();
    }
    const pin = byId('cell-pin');
    return action(state.mapMode === 'cell' && onScreen(pin) && !pin.classList.contains('is-pinned') ? pin : byId('mode-cell'));
  }
  function inspectGapControl() {
    if (state.overlay !== 'light') {
      const choice = document.querySelector('[data-overlay-choice="light"]');
      return action(byId('overlays-panel').hidden ? byId('overlays-toggle') : choice);
    }
    return state.mapMode === 'cell' ? null : action(byId('mode-cell'));
  }

  // Keyed by the active tutorial step id, observed from the card.
  const NEXT_ACTION_BY_STEP = Object.freeze({
    // Unified Woodland View: inspecting a tree happens in the Woodland lens; the cue points at the Tree tab.
    trees: () => action(document.querySelector('[data-pane-button="tree"]')),
    crop: () => viaPane('tree', cropControl()),
    competitors: () => viaPane('tree', cropControl() || (inspectedLivingTree() ? byId('competition-content') : null)),
    mark: () => viaPane('tree', treeReleaseControl()),
    habitat: () => inspectedLivingTree() ? viaPane('tree', byId('habitat-button')) : action(byId('tutorial-find-example')),
    gap: () => action(byId('overlays-toggle')),
    'inspect-gap': inspectGapControl,
    'choose-planting': () => state.view.approved ? viaPane('plan', byId('edit-approved')) :
      state.lens !== 'regeneration' ? action(document.querySelector('[data-lens-btn="regeneration"]'))
      : state.mapMode !== 'plant' ? action(byId('mode-plant')) : null,
    'pin-beech': () => beechControl('pin-beech'),
    'plant-beech': () => beechControl('plant-beech'),
    'rack1-framework': draftingWaveControl,
    // The runner lights Walk This Rack in 3D until the second half is open on the map.
    'walk-mark': () => tutorialRack1Half() === 'second' ? draftingWaveControl() : null,
    'solo-one': draftingWaveControl,
    'solo-two': draftingWaveControl,
    'marks-above': () => action(byId('view25d-overhead')),
    'review-plant-plan': () => onScreen(byId('pane-plan')) && !state.inspectorCollapsed
      ? planControl() : action(byId('workplan-open')),
    'rack-overview': () => state.inspectorCollapsed ? action(byId('inspector-toggle')) :
      { node: document.querySelector('[data-pane-button="rack"]'), role: 'tab' },
    'rack2-thinning': extendTabControl,
    'thinning-execute': planControl,
    advance1: advanceControl,
    // Then vs. Now lives in History (the drawer): its button until the drawer is open, then the comparison itself.
    compare1: () => action(state.historyOpen && inDom(byId('history-then-now')) ? byId('history-then-now') : byId('history-open')),
    'cycle-review': advanceControl,
    independent: () => {
      if (oakProgress(state).ready) return NEXT_ACTION_BY_STEP['review-plant-plan']();
      const choose = NEXT_ACTION_BY_STEP['choose-planting']();
      if (choose) return choose;
      const species = byId('plant-species');
      if (!onScreen(species) || species.value !== 'sessile-oak') return viaPane('tree', species);
      return state.plantDraft ? action(byId('plant-queue')) : null;
    },
    advance2: advanceControl,
    wave3: approvingWaveControl,
    finalReview: advanceControl,
    historyOpen: () => action(byId('history-open')),
    'select-rack': () => action(byId('woodland-minimap')),
    'lenses-tools': () => action(byId('lens-bar')),
    'crop-and-competitors': approvingWaveControl,
    'review-approve': planControl,
    execute: planControl,
    'advance-history': advanceControl,
    'advance-regen': advanceControl,
    'advance-and-review': advanceControl,
    'long-view': advanceControl,
  });

  function clearNextAction(node) {
    node.classList.remove('next-action');
    node.removeAttribute('data-next-action');
    const rest = (node.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== NEXT_ACTION_CUE);
    if (rest.length) node.setAttribute('aria-describedby', rest.join(' '));
    else node.removeAttribute('aria-describedby');
  }
  function markNextAction(node, role) {
    node.classList.add('next-action');
    if (node.getAttribute('data-next-action') !== role) node.setAttribute('data-next-action', role);
    const ids = (node.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (!ids.includes(NEXT_ACTION_CUE)) node.setAttribute('aria-describedby', ids.concat(NEXT_ACTION_CUE).join(' '));
  }
  function refreshNextAction() {
    const stepId = tutorialStepOnScreen();
    const resolve = stepId && Object.prototype.hasOwnProperty.call(NEXT_ACTION_BY_STEP, stepId) ? NEXT_ACTION_BY_STEP[stepId] : null;
    const target = resolve && state.view ? resolve() : null;
    const node = target && target.node && target.node.isConnected ? target.node : null;
    for (const old of document.querySelectorAll('[data-next-action], .next-action')) if (old !== node) clearNextAction(old);
    if (node) markNextAction(node, target.role);
    if (node?.dataset?.overlayChoice === 'light') node.scrollIntoView({ block: 'nearest' });
  }

  // ---- Screen polish R3.1: no stray "null" text --------------------------------------------------------------------------
  // Renderers outside this lane's files pass a child that can be null to replaceChildren(), which the DOM turns into a
  // literal "null" text node: the tutorial Then vs. Now box (no caution line, tutorial/runner.js), the New Woodland
  // preview (no site label, dialogs/woodland.js) and the survey-inspection tree card (no local-origin note,
  // dialogs/woodland-inspection.js). Until those are fixed at source, a text node that is exactly "null" is removed from
  // these containers as soon as it is added (observer callbacks run before the next paint). The windthrow salvage box is
  // fixed at source (panels/inspector.js) and is watched as well, as a safety net.
  const NULL_TEXT_CONTAINERS = ['learn-step', 'learn-then-now', 'woodland-preview', 'inspection-tree', 'salvage-inspector'];
  function removeNullText(node) {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE && child.nodeValue === 'null') child.remove();
    }
  }
  function watchNullText() {
    if (typeof MutationObserver !== 'function') return;
    const observer = new MutationObserver((records) => {
      for (const record of records) if (record.target.nodeType === Node.ELEMENT_NODE) removeNullText(record.target);
    });
    for (const id of NULL_TEXT_CONTAINERS) {
      const node = byId(id);
      if (!node) continue;
      removeNullText(node);
      observer.observe(node, { childList: true, subtree: true });
    }
  }

  // ---- rendering ------------------------------------------------------------------------------------------------------

  // P2-B.3: Dirty-flag hidden/collapsed inspector panes so clicks do not rebuild closed Tree Table, History, Work Plan,
  // Details, Navigator, Rack, Extend, or Learn drawers; each pane flushes immediately on any open/expand/tab switch.
  const ALL_DIRTY_PANES = Object.freeze(['tree', 'navigator', 'rack', 'extend', 'plan', 'trees', 'history', 'details', 'learn']);
  const dirtyPanes = new Set(ALL_DIRTY_PANES);

  function renderPaneContents(pane) {
    switch (pane) {
      case 'tree':
        renderOverlap();
        renderCellInspector();
        renderPlantDrawer();
        renderSpotDrawer();
        renderJuvenileInspector();
        renderInspector();
        syncCropInspectButton();
        renderLensSlots();
        renderCompetition();
        renderBatchResult();
        break;
      case 'navigator':
        renderNavigator();
        break;
      case 'rack':
        renderRack();
        break;
      case 'extend':
        renderExtendTreatment();
        break;
      case 'plan':
        renderPlan();
        renderExtractionRack();
        renderChoicesReset();
        renderReceipt();
        break;
      case 'trees':
        renderTable();
        break;
      case 'history':
        renderHistory();
        flushTutorialPanels();
        break;
      case 'details':
        renderDetails();
        renderStructure();
        break;
      case 'learn':
        flushTutorialPanels();
        break;
      default:
        break;
    }
  }

  function flushDirtyPane(pane) {
    if (!pane || !state.view || !state.labels || !state.woodlandChosen || state.inspectorCollapsed) return;
    if (dirtyPanes.has(pane)) {
      dirtyPanes.delete(pane);
      renderPaneContents(pane);
      renderCommandGate();
    } else if (pane === 'learn' || pane === 'history') {
      flushTutorialPanels();
    }
  }

  function renderAll() {
    backdrop.bind(state.view?.sessionId);
    if (!state.view || !state.labels) return;
    updateWoodlandChosen();
    syncStartMenuAfterRender();
    if (!state.woodlandChosen) { hooks.renderWalk(); renderBlankStart(); return; }
    setBlankStart(false);
    enforceLensLimit();
    if (state.mapMode !== 'cell' && state.mapMode !== 'plant') dismissSquare();
    const active = document.activeElement;
    const focusKey = active && active.getAttribute ? active.getAttribute('data-focus-key') : null;
    const treePane = byId('pane-tree');
    // A later selection or a manual scroll takes precedence over a pending Tab restore.
    if (tabScroll && (tabScroll.pick !== state.mapPick || tabScroll.applied !== treePane.scrollTop ||
        state.mapMode !== 'tree' || byId('side').dataset.pane !== 'tree')) tabScroll = null;
    renderStatus();
    renderAlertStrip();
    renderAlertBadge();
    renderSkipControl();
    renderModeAndOverlayControls();
    if (state.tutorialViewReset && state.singleLaneMode) {
      state.singleLaneMode = false;
      if (isMultiLaneStand() && !state.busy && !state.lock) {
        refreshMultiStandFrame(state.areaId, false, 'Show the whole stand', {
          beforePublish: () => { state.tutorialViewReset = true; },
        }).catch(() => {});
      }
    }
    // The mini-map first: the map fit keeps the rack content out from under it (repair cycle 1, F2).
    renderMinimap(showArea);
    const frame = buildMapFrame();
    renderMapKey(frame);
    if (!standViewStarted) startStandView(frame);
    else if (standViewAvailable) mapRenderer.render(frame);
    if (state.tutorialViewReset || cameraSessionId !== state.view.sessionId) {
      state.tutorialViewReset = false;
      cameraSessionId = state.view.sessionId;
      resetStandView();
    }
    if (cropInspection) renderInspectLightChoices(); // the new frame may bring or drop the engine floor-light cells
    if (standViewAvailable && cropInspection) syncCropInspectionToSelection(frame);
    if (isScenarioTwoWoodland() && !state.inspection) ensureScenarioTwo();
    for (const p of ALL_DIRTY_PANES) dirtyPanes.add(p);
    const openPane = state.inspectorCollapsed ? null : byId('side').getAttribute('data-pane');
    byId('extend-tab').disabled = !extendTreatmentAvailable();
    if (openPane) {
      dirtyPanes.delete(openPane);
      renderPaneContents(openPane);
    }
    if (state.historyOpen) renderHistoryDrawer();
    renderPaneButtons();
    renderCommandGate();
    renderMapControls(mapRenderer.getCameraState());
    renderCandidateTools();
    const pin = readGroundPin();
    byId('map-clear-pin').hidden = !pin;
    const size = state.ecology?.gridCellM;
    byId('pin-target').textContent = pin && size && state.scenarioOneWoodland
      ? cellName({ areaId: pin.rackId, column: Math.floor(pin.x / size), row: Math.floor(pin.z / size) }) : '';
    byId('active-rack').textContent = 'Active ' + rackName(state.activeRackId);
    renderOverheadButton();
    renderInspection();
    if (!state.inspection || !state.inspection.upload) forgetSurveyFile();
    syncTutorialAfterDraw();
    if (focusKey) {
      const again = document.querySelector('[data-focus-key="' + CSS.escape(focusKey) + '"]');
      if (again && again !== document.activeElement) again.focus({ preventScroll: Boolean(tabScroll) });
    }
    if (tabScroll) {
      treePane.scrollTop = tabScroll.top;
      tabScroll.applied = treePane.scrollTop;
      if (!state.treeHistory?.pending && (!state.competitionTarget || state.competition)) tabScroll = null;
    }
  }

  function syncTutorialAfterDraw() {
    // Tutorial (TUT-P1): observes the state just rendered; it never switches panes and never sends a forestry command.
    tutorialAfterRender(state);
    syncTutorialDock();
    // Playtest fixes 2026-12-17: the step card drawn just above decides whether a guided lesson may use Extend (its
    // data-tutorial-extend flag), so the Extend tab follows that card in this same render, not one render later.
    if (byId('extend-tab').disabled === extendTreatmentAvailable()) renderExtendTreatment();
  }

  function experimentBadgeText() {
    const recipe = state.recipe;
    const summary = state.view?.woodlandSummary;
    // Custom Woodland Builder woodlands share the generator ID but keep the server's own badge.
    if (recipe?.generatorId === 'ccf-2d-forest-maker' && recipe.speciesMix !== 'CustomWoodland' && summary) {
      return ['Forest Maker', fixed(summary.areaHa, 2) + ' ha', plural(recipe.laneCount, 'rack', 'racks'),
        FOREST_MAKER_MIX_NAMES[recipe.speciesMix], 'Simulated woodland'].filter(Boolean).join(' · ');
    }
    if (state.experimentBadge) return state.experimentBadge;
    if (state.ecology && state.ecology.experimentBadge) return state.ecology.experimentBadge;
    return state.view && state.view.experiment.experimentId === 'mad-ma1-mixed-demo-v1'
      ? 'Synthetic MA-1-MIXED demo — Area A Sitka; Area B ⅓ Sitka / ⅓ Oak / ⅓ Beech (not a surveyed Irish forecast)'
      : 'Synthetic MA-1 (all Sitka)';
  }

  // The open woodland is the guided tutorial's own starter (Scenario 1): the same recipe fields the tutorial checks compare.
  function isScenarioOneStarter() {
    const starter = lessonById('01-reading-releasing')?.starter;
    const recipe = state.recipe;
    return Boolean(starter && recipe && recipe.presetId === null &&
      ['widthM', 'lengthM', 'laneCount', 'startAgeYears', 'stemsPerHa', 'seed', 'speciesMix'].every((field) => recipe[field] === starter[field]));
  }

  function renderStatus() {
    const view = state.view;
    const isMulti = isMultiLaneStand();
    const badgeText = rackText(experimentBadgeText());
    const titlePrefix = 'Woodland Rack Map';
    document.title = titlePrefix + ' — ' + badgeText;
    byId('page-title').textContent = titlePrefix;
    const badgeEl = byId('experiment-badge');
    badgeEl.textContent = badgeText;
    badgeEl.setAttribute('title', badgeText);
    byId('year-value').textContent = String(view.source.ecologicalYear);
    // Slice 2: the status bar names the woodland: "Tutorial woodland" for the guided tutorial's own starter woodland (the
    // same recipe fields the tutorial checks compare), otherwise the first part of its badge. The whole badge is the tooltip.
    const nameNode = byId('status-woodland-name');
    // The Woodland Builder's Scenario 1 Replica has the starter's recipe but is free play: it keeps its own name and is not
    // treated as the tutorial's woodland anywhere (Plant drawer note, Multi-Cycle Skip gate, Extend Treatment), exactly like
    // any other Woodland Builder stand.
    const replica = isScenarioOneReplica();
    const isTutorialStarter = !replica && isScenarioOneStarter();
    // Presentation flag read by the Plant drawer (playtest R6): Scenario 1 offers Sessile oak and European beech only.
    state.scenarioOneWoodland = isTutorialStarter;
    const woodlandName = replica ? 'Scenario 1 Replica'
      : isTutorialStarter ? 'Tutorial woodland' : isScenarioTwoWoodland() ? 'Working Mixed Forest'
        : badgeText.split(' · ')[0].split(' — ')[0].trim();
    if (nameNode.textContent !== woodlandName) nameNode.textContent = woodlandName;
    nameNode.setAttribute('title', badgeText);
    renderStandChip(view);
    const custom = state.recipe?.speciesMix === 'CustomWoodland';
    const scenarioTwo = isScenarioTwoWoodland();
    for (const id of ['status-cash', 'start-money', 'economy-strip', 'economy-toggle', 'plan-quote-details']) {
      byId(id).dataset.scopeHide = custom || scenarioTwo ? '' : 'demo1';
    }
    // Scenario 2 shows all four lenses (store.js 'scenario-2' scope); every other woodland keeps the Demo 1 lens bar.
    for (const lensId of ['harvesting', 'habitat']) {
      const button = document.querySelector('[data-lens-btn="' + lensId + '"]');
      if (button) button.dataset.scopeHide = scenarioTwo ? '' : 'demo1';
    }
    const econOn = isEconomyEnabled();
    const econ = state.economy;
    const econToggle = byId('economy-toggle');
    if (econToggle) econToggle.setAttribute('aria-pressed', String(econOn));
    const econToggleLabel = byId('economy-toggle-label');
    if (econToggleLabel) econToggleLabel.textContent = econOn ? 'Money: On' : 'Money: Off';
    const econStrip = byId('economy-strip');
    if (econStrip) {
      econStrip.hidden = !econOn;
      if (econOn) {
        byId('economy-cash').textContent = econ ? econ.cashBalanceDisplay : 'Unavailable — Re-read';
        byId('economy-hours').textContent = econ ? econ.landownerHoursDisplay : '–';
        const retainedEl = byId('economy-retained');
        if (retainedEl) {
          retainedEl.textContent = econ && econ.retainedTimber ? econ.retainedTimber.volumeDisplay : '–';
        }
        const retainedWrap = byId('economy-retained-wrap');
        if (retainedWrap && econ && econ.retainedTimber) {
          const spParts = (econ.retainedTimber.bySpecies || []).map((sp) => sp.speciesLabel + ': ' + sp.volumeDisplay);
          retainedWrap.setAttribute('title', spParts.length > 0
            ? 'Cumulative retained timber kept for own use (physical, non-cash): ' + spParts.join(', ')
            : 'Cumulative retained timber kept for own use (physical, non-cash; 0.000 m³ so far)');
        }
        byId('economy-stage').textContent = econ
          ? (econ.nextHarvestStageLabel + ' · ' + econ.minimumHarvestFloorDisplay + ' floor')
          : 'Money readings unavailable — choose Re-read';
        const hoursWrap = byId('economy-hours-wrap');
        if (hoursWrap && econ && econ.landownerAllowanceTooltip) {
          hoursWrap.setAttribute('title', econ.landownerAllowanceTooltip);
        }
        const stripNote = byId('economy-strip-note');
        if (stripNote) {
          stripNote.textContent = econ && econ.canSaveV3
            ? 'Save v3 enabled (Forest Maker) · Sell / Keep / Leave per felled stem'
            : 'Built-in stand (Save v3 requires Forest Maker) · Sell / Keep / Leave per felled stem';
        }
      }
    }
    // R2: the slim status pill (top right): Year, Cash and Landowner hours only while Money is On, Avg DBH, Basal Area,
    // alert badge and Advance Year. The numbers are the server's own display strings; nothing is computed here.
    const cashItem = byId('status-cash');
    const hoursItem = byId('status-hours');
    if (cashItem) {
      cashItem.hidden = !econOn;
      byId('status-cash-value').textContent = econOn ? (econ ? econ.cashBalanceDisplay : 'Cash unavailable') : '–';
    }
    if (hoursItem) {
      hoursItem.hidden = !econOn;
      byId('status-hours-value').textContent = econOn && econ ? econ.landownerHoursDisplay : '–';
      hoursItem.setAttribute('aria-label', 'Landowner hours: ' + (econOn && econ ? econ.landownerHoursDisplay : 'unavailable'));
    }
    // Scenario 2 adds the engine's retained timber volume to the status pill, so cash, hours and kept timber read together.
    const retainedItem = byId('status-retained');
    if (retainedItem) {
      const showRetained = econOn && scenarioTwo;
      // multi.css keeps the Scenario 2 money pill compact: the stand chip steps aside (its readings are on the Rack tab).
      if (showRetained) retainedItem.parentElement.setAttribute('data-money-strip', 'true');
      else retainedItem.parentElement.removeAttribute('data-money-strip');
      retainedItem.hidden = !showRetained;
      const retained = showRetained && econ && econ.retainedTimber ? econ.retainedTimber.volumeDisplay : '–';
      byId('status-retained-value').textContent = retained;
      retainedItem.setAttribute('aria-label', 'Retained timber: ' + retained);
    }
    byId('advance-label').textContent = 'Advance Year';
    const advSub = byId('advance-sub');
    if (advSub) {
      advSub.textContent = ' · ' + advanceYearLabel() +
        ' · review waiting orders first';
    }
    const planEyebrow = byId('plan-card-eyebrow');
    if (planEyebrow) planEyebrow.textContent = 'Shared Work Plan · all racks';
    const summaryEl = document.querySelector('.summary');
    if (summaryEl) summaryEl.classList.toggle('multi-lane', true);

    // One rack strip for every woodland (1, 2 or many racks), then the focused rack's own read-out card.
    const focusedArea = areaView(state.areaId);
    byId('area-cards').replaceChildren(...allAreas().map((area) => {
      const s4 = s4Area(area.areaId);
      const canopy = s4 ? s4.canopy : area.canopy;
      const cov = canopy ? pct(canopy.geometricCoverFraction) : '–';
      const rd = canopy ? fixed(canopy.relativeDensity, 2) : '–';
      const isCurrent = area.areaId === state.areaId;
      return el('button', {
        type: 'button',
        class: 'lane-strip-pill' + (isCurrent ? ' current' : ''),
        'data-strip-lane': area.areaId,
        'aria-pressed': String(isCurrent),
        title: rackName(area.areaId) + (isCurrent ? ' (focused)' : '') + ' · ' + area.stand.livingCount + ' living · Cover ' + cov + ' · RD ' + rd,
      },
      el('span', { class: 'lane-strip-name' }, rackName(area.areaId)),
      el('span', { class: 'lane-strip-stat' }, String(area.stand.livingCount) + ' trees'),
      el('span', { class: 'lane-strip-sub' }, cov + ' · RD ' + rd));
    }), ...(focusedArea ? [el('div', { class: 'card area-card current', 'data-focused-rack': focusedArea.areaId },
      el('span', { class: 'dot', 'aria-hidden': 'true' }),
      el('div', { class: 'area-card-main' },
        el('p', { class: 'eyebrow' }, rackName(focusedArea.areaId) + ' · focused · living stand'),
        el('p', { class: 'area-card-count' }, el('strong', null, String(focusedArea.stand.livingCount)), ' ', el('span', null, 'living trees'))),
      el('div', { class: 'area-card-side' },
        el('strong', null, fixed(focusedArea.stand.basalAreaM2PerHa, 1)),
        el('span', null, 'm²/ha BA · ' + fixed(focusedArea.areaHa, 4) + ' ha')),
      areaReadouts(focusedArea.areaId))] : []));
    const approved = view.approved ? view.approved.orders.length : 0;
    const approvedP = approvedPrunes().length;
    const approvedC = approvedClears().length;
    const approvedPl = approvedPlantings();
    const pendingP = pendingPrunes().length;
    const pendingC = pendingClears().length;
    const pendingPl = pendingPlantings();
    const totalApproved = approved + approvedP + approvedC + approvedPl.length + approvedSalvage().length;
    const totalPending = view.pending.length + pendingP + pendingC + pendingPl.length + pendingSalvage().length;
    const drafts = draftTotal();
    byId('plan-summary').textContent = totalApproved > 0
      ? (approvedSalvage().length ? plural(totalApproved, 'order', 'orders') : workTotals(approved, approvedP, approvedC, approvedPl)) + ' approved'
      : totalPending > 0
        ? (pendingSalvage().length ? plural(totalPending, 'order', 'orders') : workTotals(view.pending.length, pendingP, pendingC, pendingPl)) + ' pending'
        : 'No queued work';
    byId('plan-summary-sub').textContent = [totalApproved > 0 ? 'nothing executed yet' : totalPending > 0 ? 'not approved' : '',
      drafts > 0 ? plural(drafts, 'draft choice', 'draft choices') : ''].filter(Boolean).join(' · ');
    byId('notice-line').textContent = badgeText + ' · Site unknown';
    const readout = readoutState();
    // The accepted experiment disclosure is shown verbatim. Only the unavailable branch's lead sentence uses the plain
    // READINGS_UNAVAILABLE wording (Guardrail 7 audit); its four statements stay as they were.
    byId('disclosure').textContent = readout === 'phase2' || readout === 'stage4'
      ? (view.experiment.experimentId === 'mad-ma1-mixed-demo-v1' ? rackText(view.experiment.disclosure) : label('MultiDisclosureStage4'))
      : readout === 'legacy' ? label('MultiDisclosure') :
      READINGS_UNAVAILABLE + ' ' +
      [label('MultiSyntheticStatement'), label('MultiNotComparable'), label('MultiSiteUnknown'), label('MultiNoTransfer')].join('. ') + '.';
    const chips = [];
    const chipList = (readout === 'phase2' || readout === 'stage4')
      ? CHIPS.map((pair) => pair[0] === 'MultiChipEdgeExcluded' ? ['MultiChipConnectedWoodland', 'MultiConnectedWoodland'] : pair)
      : readout === 'legacy' ? CHIPS : CHIPS.filter((pair) => pair[0] !== 'MultiChipEdgeExcluded');
    chipList.forEach(([chip, full], index) => {
      if (index > 0) chips.push(' · ');
      chips.push(el('abbr', { title: full === 'MultiConnectedWoodland' ? 'Growth and crowns reflect crowding across the woodland.' : label(full) }, label(chip)));
    });
    byId('flags').replaceChildren(...chips);
    byId('session-note').replaceChildren(el('abbr', { title: label('MultiSessionOnly') }, label('MultiChipSessionOnly')));
  }

  // Whole-woodland Average DBH and Basal Area (TUT-P1-R17): formatted from the C# woodland summary only. When the summary is
  // absent the chip shows a dash; the page never computes a fallback.
  function renderStandChip(view) {
    const chip = byId('stand-chip');
    const summary = view.woodlandSummary;
    // Engine baseline delta (current average DBH minus the last pre-thinning baseline, computed in C#); the page only adds
    // the sign and names the thinning by the engine's count of recorded baselines.
    const deltaText = summary && summary.hasThinningBaseline && Number.isFinite(summary.deltaDbhSinceLastThin)
      ? fixed(summary.deltaDbhSinceLastThin, 1).replace(/^-0\.0$/, '0.0') : null;
    const delta = deltaText === null ? null
      : el('span', { class: 'stand-delta', 'data-delta-dbh': deltaText },
        ' (' + (deltaText.startsWith('-') || deltaText === '0.0' ? '' : '+') + deltaText + ' cm since ' +
        (view.thinningCount > 0 ? 'Thinning ' + view.thinningCount : 'the last thinning') + ')');
    // Slice 2: plain words in the status bar, "Avg diameter" and "Basal area", each with its own label and reading.
    const dbhText = summary ? fixed(summary.averageDbhCm, 1) + ' cm' : '–';
    const baText = summary ? fixed(summary.basalAreaM2PerHa, 1) + ' m²/ha' : '–';
    const text = 'Avg diameter ' + dbhText + (delta ? delta.textContent : '') + ' · Basal area ' + baText;
    if (chip.getAttribute('data-text') === text) return;
    chip.setAttribute('data-text', text);
    chip.replaceChildren(
      el('span', { class: 'st-sub' }, el('span', { class: 'st-label' }, 'Avg diameter'), ' ', el('strong', null, dbhText), ...(delta ? [delta] : [])),
      el('span', { class: 'sr-only' }, ' · '),
      el('span', { class: 'st-sub' }, el('span', { class: 'st-label' }, 'Basal area'), ' ', el('strong', null, baText)));
  }

  // Standing deadwood & decay: the area's Core standing and fallen counts; otherwise the existing deadwood-record count.
  function deadwoodCountText(areaId, canopy) {
    const dl = deadwoodLifecycle();
    const area = dl ? dl.areas.find((a) => a.areaId === areaId) : null;
    return area ? area.summary.standingCount + ' standing · ' + area.summary.fallenCount + ' fallen'
      : plural(canopy.fallenDeadwoodCount, 'log', 'logs');
  }

  function areaReadouts(areaId) {
    const s4 = s4Area(areaId);
    const readout = state.stage4;
    if (!s4 || !readout) {
      return el('p', { class: 'area-readouts' }, READINGS_UNAVAILABLE);
    }
    const c = s4.canopy;
    const ea = ecoArea(areaId);
    let speciesText = null;
    if (ea && ea.liveAdultsBySpecies) {
      const s = ea.liveAdultsBySpecies['sitka-spruce'] || 0;
      const o = ea.liveAdultsBySpecies['sessile-oak'] || 0;
      const b = ea.liveAdultsBySpecies['beech'] || 0;
      speciesText = (o > 0 || b > 0) ? (s + ' S · ' + o + ' O · ' + b + ' B') : (s + ' Sitka');
    }
    return el('dl', { class: 'area-readouts' },
      el('div', null, el('dt', null, 'Cover'), el('dd', null, pct(c.geometricCoverFraction), ' ',
        el('small', null, '· open ' + fixed(c.geometricUncoveredM2, 0) + ' m²'))),
      el('div', null, el('dt', null, 'RD'), el('dd', null, fixed(c.relativeDensity, 2))),
      el('div', null, el('dt', null, 'Deaths'), el('dd', null, c.annualNaturalDeaths + '/yr', ' ',
        el('small', null, '· ' + deadwoodCountText(areaId, c)))),
      speciesText ? el('div', null, el('dt', null, 'Species'), el('dd', null, speciesText)) : null);
  }

  // ---- Slice 2 locked lens rule + Demo 1 scope ------------------------------------------------------------------------------
  // The scenario scope sets the lens bar (Demo 1: Woodland and Regeneration; Scenario 2+: Woodland, Regeneration, Harvesting,
  // Habitat). A running Scenario 1 stage narrows it further to the lenses it teaches (tutorial/runner.js sets state.lensLimit
  // from the lesson's `lenses`: Stages 1-2 Woodland only, Stages 3-5 add Regeneration). Free Play, the controls lesson and
  // "Show all controls" clear the stage limit, leaving the scope's lenses. A hidden lens can never stay active.
  function lensAllowed(lensId) {
    return visibleLensIds(state.lensLimit).includes(lensId);
  }
  function enforceLensLimit() {
    if (lensAllowed(state.lens)) return;
    const fallback = visibleLensIds(state.lensLimit)[0] || 'woodland';
    state.lens = fallback;
    // Unified Woodland View: an overlay the player switched on stays on; only "no overlay" picks up the lens default.
    if (state.overlay === 'off') state.overlay = LENSES[fallback].defaultOverlay;
    state.mapMode = 'tree';
    state.plantDraft = null;
    state.spotDraft = null;
  }

  function renderModeAndOverlayControls() {
    const lens = currentLens();
    const shown = visibleLensIds(state.lensLimit);
    for (const btn of document.querySelectorAll('[data-lens-btn]')) {
      const id = btn.getAttribute('data-lens-btn');
      btn.setAttribute('aria-pressed', String(id === lens.id));
      btn.hidden = !shown.includes(id);
      // Each lens button shows the number Shift + n uses: its place in the lens bar as shown.
      const keyNode = btn.querySelector('.lens-key');
      const number = String(shown.indexOf(id) + 1);
      if (keyNode && shown.includes(id) && keyNode.textContent !== number) keyNode.textContent = number;
      if (shown.includes(id)) btn.setAttribute('aria-keyshortcuts', 'Shift+' + number);
      else btn.removeAttribute('aria-keyshortcuts');
    }
    const lensDesc = byId('lens-active-desc');
    if (lensDesc) lensDesc.textContent = lens.shortDesc;
    const mode = state.mapMode;
    for (const toolId of ['cell', 'plant', 'spot']) {
      const btn = byId('mode-' + toolId);
      if (!btn) continue;
      const allowed = lens.tools.includes(toolId);
      btn.hidden = !allowed;
      btn.setAttribute('aria-pressed', String(mode === toolId));
    }
    const pane = byId('map-pane');
    pane.classList.toggle('cell-mode', mode === 'cell');
    pane.classList.toggle('plant-mode', mode === 'plant');
    pane.classList.toggle('spot-mode', mode === 'spot');
    const sel = byId('overlay-select');
    if (sel.value !== state.overlay) sel.value = state.overlay;
    renderOverlayMenu();
    // Explicit swap of the right-hand inspector body: exactly ONE panel is visible at a time (never stacks).
    const showPj = mode === 'tree' && currentJuvenile() !== null;
    byId('cell-panel').hidden = mode !== 'cell';
    byId('plant-panel').hidden = mode !== 'plant';
    byId('spot-panel').hidden = mode !== 'spot';
    byId('juvenile-panel').hidden = !showPj;
    byId('tree-panel').hidden = mode !== 'tree' || showPj;
  }

  // ---- CCF-2D-FULLSCREEN: quiet alert badge, slim inspector, species hover tag --------------------------------------------

  // R1/R2: alerts no longer push the map down. The status pill shows a compact badge whenever alerts exist; a newly raised
  // alert (a refusal, a lock, a search miss) opens the floating toast at once, while passive notices wait behind the badge.
  // Blocking and attention alerts always show (CSS). Clicking the badge shows or hides the toast.
  let alertToastOpen = false;
  let lastManualAlertSeq = null;
  function renderAlertBadge() {
    const badge = byId('alert-badge');
    const box = byId('alert');
    if (!badge || !box) return;
    const items = state.view ? buildAlertItems() : [];
    const manualSeq = state.manualAlert ? state.manualAlert.seq : null;
    if (manualSeq !== null && manualSeq !== lastManualAlertSeq) alertToastOpen = true;
    lastManualAlertSeq = manualSeq;
    if (items.length === 0) alertToastOpen = false;
    badge.hidden = items.length === 0;
    byId('alert-badge-count').textContent = String(items.length);
    if (items.length > 0) badge.setAttribute('data-tier', items[0].tier);
    else badge.removeAttribute('data-tier');
    box.setAttribute('data-open', String(alertToastOpen));
    scheduleCandidateClearance();
    badge.setAttribute('aria-expanded', String(alertToastOpen));
    badge.setAttribute('aria-label', plural(items.length, 'woodland alert', 'woodland alerts') + (alertToastOpen ? ' (shown; click to hide)' : ' (click to show)'));
  }

  // Scenario 2, after a Load: the Work Plan says the felling choices are back at Sell & Extract, while that is still true and
  // until the player reviews or changes a choice or approves (dialogs/saves.js choicesResetByLoad).
  function renderChoicesReset() {
    const box = byId('plan-choices-reset');
    if (!box) return;
    const on = choicesResetByLoad();
    box.hidden = !on;
    box.textContent = on ? CHOICES_RESET_BY_LOAD_TEXT : '';
  }
  // Approve. After such a Load it first asks once, on the safe button, whether to approve every felling job as Sell & Extract;
  // "Review choices first" ends the question and the note for that Load and opens the pending orders so each choice can be
  // set again. The answer is checked against the server again before approving: if the plan changed meanwhile, nothing is
  // approved. Everywhere else it approves at once.
  async function approveFromPlan() {
    if (choicesResetByLoad()) {
      const asked = rootKey();
      const go = await askToConfirm({ title: 'Approve with every felling job as Sell & Extract?', text: CHOICES_RESET_BY_LOAD_TEXT,
        confirm: 'Approve as shown', cancel: 'Review choices first' });
      if (go && asked !== rootKey()) {
        announce('Not approved: the Work Plan changed while the question was open. Check it, then choose Approve again.');
        renderAll();
        return;
      }
      if (!go) {
        endChoicesResetByLoad();
        renderAll();
        const summary = byId('pending-orders-summary');
        const details = summary ? summary.closest('details') : null;
        if (details) details.open = true;
        if (summary) summary.focus();
        return;
      }
    }
    return onApprove();
  }

  // Consume the modal once. Its deferred close event must not steal focus from the plan or the map.
  function takeYearChoice() {
    const dialog = byId('consent-dialog');
    if (!dialog.open || state.busy || state.batch || state.queueRunning || state.inspection) return false;
    state.opener = null;
    dialog.close();
    focusMapViewport();
    if (dialog.dataset.root !== rootKey()) {
      showAlert([el('p', null, 'The Work Plan changed. Check it before advancing the year.')]);
      return false;
    }
    return hooks.allowLessonTime?.() !== false;
  }

  async function carryOutAndAdvance() {
    if (!takeYearChoice() || !state.consentWork) return;
    const skip = state.consentSkip;
    const previous = state.manualAlert;
    const session = state.view.sessionId;
    const start = state.view.source;
    let stage = 'Approval was not confirmed. No work was carried out.';
    let completed = false;
    showPane('plan');
    try {
      if (!state.view.approved) {
        if (byId('approve').disabled) return explainPlanBlock();
        // Keep the felling-choice confirmation on a plan restored from a save.
        const approved = await approveFromPlan();
        if (!approved) return;
        if (!state.view.approved || state.view.approved.planId !== approved.view.approved?.planId) return explainPlanBlock();
      }
      stage = 'The plan was approved. Work was not confirmed.';
      if (byId('execute').disabled || state.view.sessionId !== session ||
          state.view.source.annualRevision !== start.annualRevision ||
          state.view.source.workRevision !== start.workRevision) return explainPlanBlock();
      const result = await executeApprovedPlan();
      if (!result) return; // run has already shown the refusal or read failure.
      if (result.execution?.replayed || !result.execution || state.view.approved || planWorkCount() ||
          result.execution.workRevision !== state.view.source.workRevision ||
          state.view.sessionId !== session || state.view.source.annualRevision !== start.annualRevision ||
          result.execution.workRevision <= start.workRevision) return explainPlanBlock();
      completed = true;
      if (skip) return resumeSkip(skip, 'The Work Plan was carried out.');
      sendAdvance(false);
    } catch {
      explainPlanBlock();
    } finally {
      if (skip && !completed) skipStopped(stage + ' No years were skipped.', previous);
    }
  }

  async function discardAndSkip(skip) {
    if (!takeYearChoice() || !state.consentWork) return;
    showPane('plan');
    const previous = state.manualAlert;
    const { done } = await discardForSkip();
    if (!done) {
      skipStopped('Discard was not confirmed. Check the Work Plan. No work was carried out and no years were skipped.', previous);
      return;
    }
    await resumeSkip(skip, 'Orders discarded. No work was carried out.');
  }

  function explainPlanBlock() {
    showAlert([el('p', { class: 'alert-title' }, 'The year has not advanced.'),
      el('p', null, state.economy?.activeQuote?.upfrontCashVerdict || 'Choose Re-read and check the Work Plan before continuing.'),
      rereadButton()]);
  }

  // R5: the slim right-hand inspector collapses with one click; choosing a tree, the Work Plan or Learn opens it again.
  function setInspectorCollapsed(collapsed) {
    state.inspectorCollapsed = Boolean(collapsed);
    const ws = byId('workspace');
    if (ws) ws.setAttribute('data-inspector', state.inspectorCollapsed ? 'collapsed' : 'open');
    const toggle = byId('inspector-toggle');
    if (toggle) {
      toggle.textContent = state.inspectorCollapsed ? '»' : '«';
      toggle.setAttribute('aria-expanded', String(!state.inspectorCollapsed));
      toggle.setAttribute('aria-label', state.inspectorCollapsed ? 'Expand the inspector' : 'Collapse the inspector');
    }
    syncPlanOverlay();
    if (!state.inspectorCollapsed) flushDirtyPane(byId('side')?.getAttribute('data-pane'));
    refreshNextAction();
    requestReframe();
    onExtractionRackPaneChange();
  }
  function expandInspector() { if (state.inspectorCollapsed) setInspectorCollapsed(false); }

  // ---- selection & Escape precedence ----------------------------------------------------------------------------------

  function waitForBatch() { announce('Please wait: the selected trees are still being added to the Fell plan.'); }

  // options.keepCamera: the rack change is part of selecting a tree there (see commitFocusArea).
  async function showArea(areaId, options) {
    if (!overviewArea(areaId) || areaId === state.areaId) return;
    if (state.batch || state.queueRunning) { waitForBatch(); return; }
    const keepCamera = Boolean(options && options.keepCamera);
    if (isMultiLaneStand()) {
      if (state.busy) return;
      const prevAreaId = state.areaId;
      state.mapPick += 1;
      state.cellPick += 1;
      commitFocusArea(areaId, keepCamera);
      state.overlap = null;
      state.selectedJuvenile = null;
      state.cellDetail = null;
      state.cellLoading = false;
      state.plantDraft = null;
      state.spotDraft = null;
      resetReasonPicker();
      clearCompetition();
      state.busy = true;
      document.documentElement.classList.add('busy');
      let frame;
      try {
        frame = await refreshMultiStandFrame(areaId, state.singleLaneMode, 'Switch to ' + areaName(areaId));
      } finally {
        state.busy = false;
        document.documentElement.classList.remove('busy');
      }
      if (!frame || frame.kind === 'superseded') return;
      if (frame.kind !== 'ok') {
        state.areaId = prevAreaId;
        renderAll();
        if (frame.kind !== 'budget') {
          showAlert([el('p', { class: 'alert-title' }, 'Could not load the racks around ' + areaName(areaId) + '.'), rereadButton()]);
        }
        return;
      }
      const id = selectedId();
      if (id && livingIn(areaId, id)) {
        state.competitionTarget = { areaId, treeId: id };
        refreshCompetition(); // the new racks are drawn already
      }
      const drafts = draftOf(areaId).length;
      announce('Showing ' + areaName(areaId) + '.' + (id ? ' Selected tree ' + id + '.' : '') +
        (drafts ? ' ' + plural(drafts, 'draft choice', 'draft choices') + ' kept for this reference.' : ''));
      return;
    }

    state.mapPick += 1;
    state.cellPick += 1;
    commitFocusArea(areaId, keepCamera);
    state.overlap = null;
    state.selectedJuvenile = null;
    state.cellDetail = null;
    state.cellLoading = false;
    state.plantDraft = null;
    state.spotDraft = null;
    resetReasonPicker();
    const id = selectedId();
    if (id && livingIn(areaId, id)) {
      state.competitionTarget = { areaId, treeId: id };
      state.competition = null;
      renderAll();
      refreshCompetition({ alreadyCleared: true });
    } else {
      clearCompetition();
      renderAll();
    }
    const drafts = draftOf(areaId).length;
    announce('Showing ' + areaName(areaId) + '.' + (id ? ' Selected tree ' + id + '.' : '') +
      (drafts ? ' ' + plural(drafts, 'draft choice', 'draft choices') + ' kept for this reference.' : ''));
  }

  // A click on a living tree waits for its competitor reply (a few ms) so that both are drawn by one renderAll. If the reply
  // takes longer than this, the selection is drawn without it and the reply draws the competitors later.
  const CHOOSE_TREE_REPLY_WAIT_MS = 60;
  let chooseTreeRenderTimer = 0;
  function cancelChooseTreeCoalesce() {
    const waiting = chooseTreeRenderTimer !== 0;
    clearTimeout(chooseTreeRenderTimer);
    chooseTreeRenderTimer = 0;
    return waiting; // true: the click has not been drawn yet
  }

  // Which parts show each kind of late reply (store.js drawLateData). map: the stand view and its key; panes: tabs, of which
  // a closed one is drawn when it opens.
  const LATE_DATA = Object.freeze({
    competition: { map: true, panes: ['tree'] },
    candidates: { map: true, panes: [] },
    scenarioTwo: { map: false, panes: ['tree', 'rack'] },
    planFigures: { map: false, panes: ['plan'], update: renderPlanMetrics },
    pruneQuote: { map: false, panes: ['plan'], update: renderBatchPrune },
    extend: { map: true, panes: ['extend'] },
    compare: { map: true, panes: ['plan'] },
  });
  function renderLateData(kind) {
    if (!state.view || !state.labels || !state.woodlandChosen) return;
    const { map, panes, update } = LATE_DATA[kind];
    keepingPlace(() => {
      if (map) {
        const frame = buildMapFrame();
        renderMapKey(frame);
        if (standViewAvailable) mapRenderer.render(frame);
        if (standViewAvailable && cropInspection) syncCropInspectionToSelection(frame);
        renderCandidateTools();
      }
      const openPane = state.inspectorCollapsed ? null : byId('side').getAttribute('data-pane');
      for (const pane of panes) {
        // A projection or quote changes only its own figures. Preserve the order rows and receipt.
        if (pane === openPane && update && !dirtyPanes.has(pane)) {
          update();
          continue;
        }
        dirtyPanes.add(pane);
        if (pane !== openPane) continue;
        dirtyPanes.delete(pane);
        renderPaneContents(pane);
      }
      renderCommandGate();
      syncTutorialAfterDraw();
    });
  }

  // A partial draw keeps keyboard focus and the remembered Tab scroll, unless the player has scrolled or moved on since.
  function keepingPlace(draw) {
    const treePane = byId('pane-tree');
    if (tabScroll && (tabScroll.pick !== state.mapPick || tabScroll.applied !== treePane.scrollTop)) tabScroll = null;
    const focused = document.activeElement && document.activeElement.getAttribute ? document.activeElement.getAttribute('data-focus-key') : null;
    draw();
    if (focused) {
      const again = document.querySelector('[data-focus-key="' + CSS.escape(focused) + '"]');
      if (again && again !== document.activeElement) again.focus({ preventScroll: true });
    }
    if (tabScroll) {
      treePane.scrollTop = tabScroll.top;
      tabScroll.applied = treePane.scrollTop;
      if (!state.treeHistory?.pending && (!state.competitionTarget || state.competition)) tabScroll = null;
    }
  }

  // Async read-only inspector reads (tree growth history, Scots pine / birch-alder detail) only change the open Tree
  // inspector card and never alter the 2.5D scene, minimap, or other panels.
  function renderTreeDetailsOnly() {
    if (!state.view || !state.labels || !state.woodlandChosen) return;
    if (state.inspectorCollapsed || byId('side').getAttribute('data-pane') !== 'tree') return;
    keepingPlace(() => {
      renderInspector();
      syncCropInspectButton();
      renderLensSlots();
      renderCommandGate();
    });
  }

  // Both the history and competitor reads temporarily shorten the inspector. Remember the
  // requested offset across those renders, even if the browser clamps it while loading.
  let tabScroll = null;
  function chooseTree(areaId, treeId, fromList, keepScroll = false) {
    if (!treeIn(areaId, treeId)) return;
    if (state.batch || state.queueRunning) { waitForBatch(); return; }
    cancelChooseTreeCoalesce();
    // Then vs. Now and Extend keep their panel open, so picking a tree there does not lose the player's place.
    const shown = hooks.keepsThenNow?.(areaId, treeId) ? 'history' : extendKeepsSelection() ? 'extend' : 'tree';
    const pane = byId('pane-tree');
    const top = tabScroll?.pick === state.mapPick && tabScroll.applied === pane.scrollTop ? tabScroll.top : pane.scrollTop;
    state.mapPick += 1;
    tabScroll = keepScroll && shown === 'tree' ? { pick: state.mapPick, top, applied: pane.scrollTop } : null;
    state.selectedJuvenile = null;
    if (state.mapMode !== 'tree') {
      state.plantDraft = null;
      state.spotDraft = null;
      state.mapMode = 'tree';
    }
    if (areaId !== state.areaId) commitFocusArea(areaId, true);
    expandInspector();
    let cleared = '';
    const draft = state.drafts[areaId];
    if (draft && draft.ref !== treeId) {
      if (draft.ids.length > 0) cleared = ' Cleared ' + plural(draft.ids.length, 'unsent draft choice', 'unsent draft choices') +
        ' for the previous reference ' + treeLabel(draft.ref) + '.';
      delete state.drafts[areaId];
    }
    if (state.batchResult && state.batchResult.areaId === areaId && state.batchResult.ref !== treeId) state.batchResult = null;
    state.draftNotice = cleared ? { areaId, text: cleared.trim() } : null;
    state.selected[areaId] = treeId;
    state.selectedJuvenile = null;
    mapRenderer.setSelection(createMapSelection('tree', areaId, treeId), { redraw: false });
    if (fromList) state.overlap = null;
    resetReasonPicker();
    if (livingIn(areaId, treeId)) {
      state.competitionTarget = { areaId, treeId };
      state.competition = null;
    } else {
      clearCompetition();
    }
    if (shown === 'tree') {
      dirtyPanes.delete('tree'); // drawn by the renderAll below, not once more when the pane opens
      showPane('tree', { callerDraws: true });
    } else {
      dirtyPanes.add('tree');
      if (shown === 'history') hooks.showThenNow();
      else showExtendSelection();
    }
    if (state.competitionTarget) {
      // The tree's own card is drawn at once: callers focus its heading straight away and must not find the previous tree there.
      renderTreeDetailsOnly();
      const pickSeq = state.mapPick;
      chooseTreeRenderTimer = setTimeout(() => {
        chooseTreeRenderTimer = 0;
        if (state.mapPick !== pickSeq) return;
        renderAll();
        if (!keepScroll) pane.scrollTop = 0;
      }, CHOOSE_TREE_REPLY_WAIT_MS);
      announce('Selected tree ' + treeLabel(treeId) + ' (' + speciesLabel(speciesOf(treeId)) + ') in ' + areaName(areaId) + '.' + cleared);
      refreshCompetition({ coalesced: true, keepScroll });
      return;
    }
    renderAll();
    if (!keepScroll) pane.scrollTop = 0;
    announce('Selected tree ' + treeLabel(treeId) + ' (' + speciesLabel(speciesOf(treeId)) + ') in ' + areaName(areaId) + '.' + cleared);
    if (state.competitionTarget) refreshCompetition({ alreadyCleared: true });
  }

  function chooseJuvenile(areaId, juvenileId) {
    const j = juvenileById(juvenileId);
    if (!j) return;
    if (state.batch || state.queueRunning) { waitForBatch(); return; }
    state.mapPick += 1;
    if (state.mapMode !== 'tree') {
      state.plantDraft = null;
      state.spotDraft = null;
      state.mapMode = 'tree';
    }
    if (j.areaId !== state.areaId) commitFocusArea(j.areaId, true);
    state.selectedJuvenile = { areaId: j.areaId, juvenileId: j.juvenileId };
    mapRenderer.setSelection(createMapSelection('juvenile', j.areaId, j.juvenileId), { redraw: false });
    showPane('tree', { callerDraws: true });
    renderAll();
    byId('pane-tree').scrollTop = 0;
    byId('pj-heading').focus();
    announce('Selected planted sapling ' + j.juvenileId + ' (' + speciesLabel(j.speciesId) + ') in ' + areaName(j.areaId) + '. Draft Fell ticks preserved.');
  }

  function closeJuvenileInspection(moveFocus) {
    if (!state.selectedJuvenile) return false;
    const id = state.selectedJuvenile.juvenileId;
    state.selectedJuvenile = null;
    renderAll();
    if (moveFocus) focusMapViewport();
    announce('Closed inspection of planted sapling ' + id + '. Draft Fell ticks preserved.');
    return true;
  }

  // ---- Playtest R3: Crop on a tree that is already in the pending Fell Plan ---------------------------------------------
  // The engine refuses that Crop mark (a tree cannot be both felled and retained). Instead of sending it and showing the
  // refusal, the page says so in plain words and offers one click that removes the pending Fell and then sets the Crop mark,
  // as two ordinary engine commands.
  function cropConflictsWithFell(areaId, treeId) {
    const item = treeId ? itemOf(areaId, treeId) : null;
    return Boolean(item && item.status === 'PendingFell' && !item.isCrop);
  }

  async function onCropRequest(retainOnly = false) {
    const areaId = state.areaId;
    const treeId = selectedId();
    const area = areaView(areaId);
    if (!treeId || !area || state.busy || state.batch || state.queueRunning) return;
    if (refusedByLock('Crop Tree')) return;
    const marked = area.cropTreeIds.includes(treeId);
    if (retainOnly && marked) {
      announce(treeLabel(treeId) + ' is already retained as a Crop Tree. Use 1–5 to choose its competitors. To remove it, choose ' +
        label('MultiUnmarkCrop') + ' in the Tree tab.');
      return;
    }
    // Scenario 1's first Crop Tree steps keep the new mark in Rack 1 (button, C and right-click all arrive here). Removing a
    // mark is never blocked.
    const cropRack = tutorialCropRackOnly();
    if (!marked && cropRack !== null && areaId !== allAreas()[cropRack - 1]?.areaId) {
      showAlert([el('p', { class: 'alert-title' }, 'Crop Tree not marked'), el('p', null, TUTORIAL_CROP_RACK_NOTICE)], null,
        { tier: 'info', id: 'tutorial-crop-rack' });
      announce(TUTORIAL_CROP_RACK_NOTICE);
      return;
    }
    if (!marked && hooks.allowFollowUpCrop?.(areaId, treeId) === false) return;
    if (cropConflictsWithFell(areaId, treeId)) { showCropFellConflict(areaId, treeId); return; }
    // A read started on the old fence (from a rack refresh or the recently closed inspection) must not publish
    // over the command result. The command starts its own reads once it has the result.
    state.laneRequest += 1;
    const previousRead = ++state.competitionRequest;
    await waitForMarkSave(onCrop());
    if (!state.lock && state.competitionRequest === previousRead && state.competitionTarget && !currentReport()) {
      refreshCompetition();
    }
  }

  async function rereadFromControls() {
    if (state.busy) return;
    const recovering = Boolean(state.lock);
    if (recovering) {
      state.laneRequest += 1;
      state.competitionRequest += 1;
      state.competition = null;
      state.competitionTag = null;
      const treeId = selectedId();
      state.competitionTarget = treeId && livingIn(state.areaId, treeId) ? { areaId: state.areaId, treeId } : null;
    }
    await reread(true);
    if (recovering && !state.lock) focusMapViewport();
  }

  function showCropFellConflict(areaId, treeId) {
    const fix = el('button', { type: 'button', class: 'small', 'data-focus-key': 'crop-conflict-fix' }, 'Remove Fell Mark & Set as Crop Tree');
    fix.addEventListener('click', () => removeFellThenCrop(areaId, treeId));
    showAlert([
      el('p', { class: 'alert-title' }, 'This tree is already in your Fell Plan.'),
      el('p', null, treeLabel(treeId) + ' is marked to be felled, so it cannot also be kept as a Crop Tree. ' +
        'Remove the Fell mark to keep it as a Crop Tree instead. Nothing has been cut.'),
      el('p', { class: 'crop-conflict-actions' }, fix),
    ], fix, { id: 'crop-fell-conflict' });
  }

  async function removeFellThenCrop(areaId, treeId) {
    if (!state.view || state.busy || state.batch || state.queueRunning) return;
    const item = itemOf(areaId, treeId);
    if (!item || item.isCrop) { clearAlert(); return; }
    // Z (undo) treats this as ONE mark with two halves. The pending order's own reason is kept so undo can put the order back
    // exactly as the player wrote it. Without that reason (the order was not in the view) only the Crop half is undoable.
    const order = (state.view.pending || []).find((o) => o.areaId === areaId && o.treeId === treeId);
    const fellReason = order && typeof order.reason === 'string' && order.reason ? order.reason : null;
    // The engine drops the order's felling disposition and executor with the order, so they are read now (from the same view
    // data the Work Plan buttons show) for undo to put back. The engine defaults (Sell & Extract, Contractor) are kept as null:
    // nothing to restore.
    const shownDisposition = stemDispositionInfo(areaId, treeId);
    const disposition = shownDisposition.disposition !== 'SellAndExtract' ? shownDisposition.disposition : null;
    const dispositionLabel = disposition ? shownDisposition.label : null;
    const shownExecutor = executorForOrder('Fell', areaId, treeId);
    const executor = shownExecutor && shownExecutor !== 'Contractor' ? shownExecutor : null;
    let removed = false;
    const recordUndo = (cropped) => {
      if (removed && fellReason) recordMarkUndo({ kind: 'crop-over-fell', areaId, treeId, treeIds: [treeId], reason: fellReason, cropped,
        disposition, dispositionLabel, executor });
      else if (cropped) recordMarkUndo({ kind: 'crop', areaId, treeId, on: true });
    };
    if (item.status === 'PendingFell') {
      await run('api/multi/pending/remove', { fence: currentFence(), areaId, treeId },
        'Remove ' + treeLabel(treeId) + ' from the Fell Plan', () => { removed = true; });
      if (!removed) return; // run() has already said why nothing changed
    }
    const now = itemOf(areaId, treeId);
    if (!now || now.status !== 'Living') {
      recordUndo(false); // Z can still put the removed Fell order back
      showAlert([el('p', { class: 'alert-title' }, treeLabel(treeId) + ' was removed from the Fell Plan'),
        el('p', null, 'It could not be set as a Crop Tree because it is no longer a living tree that can be marked.')]);
      return;
    }
    if (now.isCrop) return;
    let cropped = false;
    // If the engine refuses the Crop mark, its alert names this step, so the player knows the Fell mark is already gone.
    await run('api/multi/crop/mark', { fence: currentFence(), areaId, treeId },
      'Set ' + treeLabel(treeId) + ' as a Crop Tree (it has already been removed from the Fell Plan)', () => { cropped = true; });
    recordUndo(cropped);
    if (cropped) announce('Done: ' + treeLabel(treeId) + ' removed from the Fell Plan and retained as a Crop Tree in ' + areaName(areaId) + '.');
  }

  // Right and middle clicks on the selected tree use the Tree panel commands and their eligibility checks.
  // Middle-click queues the chosen competitors, adds the selected tree, or removes its pending order.
  function handleQuickMark(request) {
    if (!request || !state.woodlandChosen || state.inspection || !state.view || state.mapMode !== 'tree' || state.selectedJuvenile) return;
    if (state.batch || state.queueRunning) { waitForBatch(); return; }
    const areaId = state.areaId;
    const treeId = selectedId();
    if (!treeId || request.treeId !== treeId || request.areaId !== areaId) return;
    // A real click on the selected tree is never dropped without a word: a click while the previous command is still
    // being sent, or on a selected tree that is no longer living, says so (non-blocking info) instead of doing nothing.
    const notSent = (why) => showAlert([el('p', { class: 'alert-title' }, 'Not sent: ' + (request.action === 'crop' ? 'Crop Tree ' :
      request.action === 'habitat' ? 'Habitat Tree ' : 'Fell ') + treeLabel(treeId)),
      el('p', null, why)], null, { tier: 'info', id: 'quick-mark-not-sent' });
    if (state.busy) { notSent('The previous change is still being sent. Click again in a moment.'); return; }
    if (!livingIn(areaId, treeId)) { notSent('Only living trees can be marked.'); return; }
    // A right click follows what the player is choosing (Habitat candidates or lens: Habitat Tree; otherwise Crop Tree).
    // C and H arrive here as 'crop' / 'habitat' without a button.
    const action = request.button === 2
      ? rightClickMarkKind({ cropCandidatesShown: state.candidateFilter.crop, habitatCandidatesShown: state.candidateFilter.habitat, lens: state.lens })
      : request.action;
    // Scenario 1 marks Rack 1 in two halves: on the map (rack1-framework), then on the walk or in 2.5D (walk-mark). On both,
    // a repeated right click, C or H keeps a retained tree marked and says so, so the fast rhythm never undoes a mark by
    // accident. The Tree panel buttons still remove a mark on purpose. Everywhere else C and H stay direct toggles.
    if (action === 'crop') {
      if (tutorialStepOnScreen() === 'walk-mark') onCropRequest(true);
      else onCropRequest(tutorialStepOnScreen() === 'rack1-framework');
      return;
    }
    // The H key and a context-aware right click share these gates.
    if (action === 'habitat') {
      const markingRack1Half = ['rack1-framework', 'walk-mark'].includes(tutorialStepOnScreen());
      if (markingRack1Half && isHabitatTree(areaId, treeId)) {
        announce(treeLabel(treeId) + ' is already protected as a Habitat Tree. To remove it, choose Remove Habitat Designation in the Tree tab.');
        return;
      }
      return waitForMarkSave(onHabitat());
    }
    if (action !== 'fell') return;
    const item = itemOf(areaId, treeId);
    if (!item) return;
    if (item.status === 'PendingFell') { removePending(areaId, treeId); return; }
    // onAddReference returns without a word for these two cases (the side panel hides Fell this tree for them), so show
    // the recovery text the engine refusal would carry instead of failing silently. Everything else, including a Living
    // tree under an approved plan (onAddReference's own alert), goes through onAddReference unchanged.
    if (item.status === 'ApprovedFell') {
      showAlert([el('p', { class: 'alert-title' }, 'Not sent: Fell ' + treeLabel(treeId)), el('p', null, recoveryFor('WorkPlanAlreadyApproved'))]);
      return;
    }
    if (item.isCrop) {
      const competitors = activeCropCompetitors();
      const draft = draftOf(areaId);
      if (competitors.some(rival => rival && draft.includes(rival.treeId))) { onAdd(); return; }
      showAlert([el('p', { class: 'alert-title' }, 'Not sent: Fell ' + treeLabel(treeId)), el('p', null, recoveryFor('CropTreeRetained'))]);
      return;
    }
    onAddReference();
  }

  function activeCropCompetitors() {
    if (state.mapMode !== 'tree' || state.selectedJuvenile) return [];
    const areaId = state.areaId;
    const treeId = referenceIn(areaId);
    const comp = state.competition;
    if (!treeId || !itemOf(areaId, treeId)?.isCrop || comp?.areaId !== areaId || comp.report?.targetTreeId !== treeId) return [];
    if (currentReport() !== comp.report || state.inspectorCollapsed || byId('side').dataset.pane !== 'tree') return [];
    const ticks = byId('competition-content').querySelectorAll('input[data-draft]');
    return (comp.report.topFive ?? []).slice(0, 5).map((rival, index) => {
      const tick = ticks[index];
      return tick?.dataset.draft === rival.treeId && !tick.disabled && tick.getClientRects().length ? rival : null;
    });
  }

  // Number key 1-5: tick or untick that competitor of the selected Crop Tree. Returns false when there are no competitors.
  // The number keys never switch lens (Shift + 1-5 does, locked key map 2026-12-10).
  function tickCompetitorByKey(key, event) {
    const competitors = activeCropCompetitors();
    if (competitors.length === 0) return false;
    const rank = Number(key);
    const competitor = competitors[rank - 1];
    if (competitor && !(event && event.repeat)) {
      const areaId = state.areaId;
      toggleCompetitorRank(areaId, competitor.treeId, rank, draftOf(areaId).includes(competitor.treeId));
    }
    return true;
  }

  function toggleCompetitorRank(areaId, treeId, rank, pressed, disabled = false) {
    const reason = blockedReason(areaId, treeId);
    const cropGate = competitorCropGateActive();
    if (disabled || reason || state.lock || state.batch || state.queueRunning || cropGate) {
      if (!reason && cropGate) { announce(CROP_GATE_TEXT); return; }
      announce('Competitor ' + rank + ', ' + treeLabel(treeId) + ', cannot be chosen: ' + (reason || 'please wait') + '.');
      return;
    }
    tickCompetitor(treeId, !pressed);
  }

  // Edit plan (Work Plan tab and the Tree tab's approved note; Repair 2 R1-02): the same return-to-draft sequence as a tick,
  // without needing a free competitor. Focus goes to the Work Plan heading so the player can take trees out there.
  async function editApprovedPlan() {
    if (!state.view || !state.view.approved) return;
    if (await returnApprovedPlanToDraft()) { showPane('plan'); byId('plan-heading').focus(); }
  }

  // Pointer and number-key ticks continue the map shortcut sequence. Activating a control
  // with the keyboard instead keeps focus there for the next native Space or Tab.
  let focusMapAfterTick = false;

  // Every competitor tick (checkbox, 1-5, a numbered badge on the map) goes through here. Repair 1 (F-01): with an approved
  // plan the first tick returns the plan to draft with every order kept (commands.js returnApprovedPlanToDraft, existing
  // calls only), then the tick is made; nothing is executed and nothing in the plan is lost. If the plan could not be put back
  // in draft, the tick is not made and the alert says why.
  async function tickCompetitor(treeId, on) {
    if (state.view && state.view.approved) {
      const areaId = state.areaId;
      if (!(await returnApprovedPlanToDraft())) { renderAll(); return; }
      if (state.areaId !== areaId) return;
    }
    const returnToMap = focusMapAfterTick;
    focusMapAfterTick = false;
    toggleDraft(treeId, on);
    if (returnToMap && draftOf(state.areaId).includes(treeId) === on) focusMapViewport();
  }

  function plantAt(areaId, localU, localV, xM, zM) {
    state.plantDraft = { areaId, u: localU, v: localV, xM, zM };
    state.plantResult = null;
    showPane('tree', { callerDraws: true });
    renderAll();
    byId('plant-heading').focus();
    announce('Planting preview in ' + areaName(areaId) + '. Choose Queue to Work Plan to add it.');
  }

  async function handleMapIntent(intent) {
    if (!intent || !state.woodlandChosen) return;
    if (intent.kind === MAP_INTENT_KINDS.RANK_TOGGLE) {
      toggleCompetitorRank(intent.areaId || state.areaId, intent.treeId, intent.rank, intent.pressed, intent.disabled);
      return;
    }

    if (state.batch || state.queueRunning) { waitForBatch(); return; }
    if (!state.view || refusedByLock('Map selection') || state.busy) return;

    if (intent.kind === MAP_INTENT_KINDS.JUVENILE_PICK) {
      chooseJuvenile(intent.areaId, intent.juvenileId);
      return;
    }

    if (intent.kind === MAP_INTENT_KINDS.FOCUS_AREA) {
      if (intent.areaId) await showArea(intent.areaId);
      return;
    }

    if (intent.kind === MAP_INTENT_KINDS.SELECT_TREE) {
      if (!intent.areaId || !intent.treeId) return;
      state.overlap = null;
      if (isMultiLaneStand() && intent.areaId !== state.areaId) {
        if (!areaView(intent.areaId)) await showArea(intent.areaId, { keepCamera: true });
        chooseTree(intent.areaId, intent.treeId, false);
        // The racks this focus shows are already loaded: the competition read checks the fence, so no second stand read.
        const wanted = visibleLaneIds(allAreas(), intent.areaId, state.singleLaneMode, window.innerWidth);
        if (livingIn(intent.areaId, intent.treeId) && wanted.length === state.view.areas.length && wanted.every((id) => areaView(id))) return;
        await refreshMultiStandFrame(intent.areaId, state.singleLaneMode, 'Focus ' + areaName(intent.areaId));
        return;
      }
      chooseTree(intent.areaId, intent.treeId, false);
      return;
    }

    if (intent.kind !== MAP_INTENT_KINDS.PROPOSE_GROUND_POINT) return;
    const areaId = intent.areaId;
    const localU = intent.u;
    const localV = intent.v;
    const xM = intent.xM;
    const zM = intent.zM;
    if (!areaId) return;

    // Inspect Cell mode: click queries POST api/multi/cell cleanly without altering selection or Fell draft.
    if (state.mapMode === 'cell') {
      if (areaId !== state.areaId) { state.areaId = areaId; }
      await inspectCellAtPoint(areaId, localU, localV);
      return;
    }

    // Plant mode: click places a provisional local Draft preview only (dashed slate, snap OFF, zero engine order).
    if (state.mapMode === 'plant') {
      if (areaId !== state.areaId) { state.areaId = areaId; }
      plantAt(areaId, localU, localV, xM, zM);
      return;
    }

    // Spot Clear mode: click places a provisional seedling-free 0.564 m circular preview at exact (X, Z) (snap OFF).
    if (state.mapMode === 'spot') {
      if (areaId !== state.areaId) { state.areaId = areaId; }
      state.spotDraft = { areaId, u: localU, v: localV, xM, zM };
      state.spotResult = null;
      showPane('tree', { callerDraws: true });
      renderAll();
      byId('spot-heading').focus();
      announce('Provisional Draft Spot Clear (~1 m², 0.564 m ring) in ' + areaName(areaId) + ' at X ' + fixed(xM, 2) + ' m, Z ' + fixed(zM, 2) + ' m (snap OFF; zero order queued).');
      return;
    }

    // A ground click changes the rack under review without moving the camera or picking a tree.
    if (areaId !== state.areaId) {
      await showArea(areaId, { keepCamera: true });
      return;
    }
    announce('No tree at this point — the selection is unchanged.');
  }

  function closeInspection() {
    state.mapPick += 1;
    const areaId = state.areaId;
    const id = selectedId();
    if (!id) return false;
    if (state.batch || state.queueRunning) { waitForBatch(); return true; }
    const drafts = draftOf(areaId).length;
    delete state.selected[areaId];
    state.selectedJuvenile = null;
    mapRenderer.setSelection(createMapSelection(null, areaId, null), { redraw: false });
    delete state.drafts[areaId];
    if (state.batchResult && state.batchResult.areaId === areaId) state.batchResult = null;
    state.draftNotice = null;
    state.overlap = null;
    clearCompetition();
    resetReasonPicker();
    renderAll();
    byId('map-heading').focus();
    announce('Closed the inspection of ' + treeLabel(id) + '.' + (drafts ? ' Cleared ' + plural(drafts, 'unsent draft choice', 'unsent draft choices') + '.' : ''));
    return true;
  }

  // ---- Keyboard navigation, safe bounded hotkeys, Navigator cycling & Escape precedence -------------------------------

  function isTypingContext(target) {
    if (!target || target === document.body || target === document.documentElement) return false;
    if (target.isContentEditable) return true;
    const tag = target.localName;
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'option') return true;
    return Boolean(target.closest && target.closest('input, textarea, select, [contenteditable]'));
  }

  // Playtest fixes 2026-12-17: for Tab only, a focused tick box, radio button or slider is not typing (candidate-cycling.js
  // keepsTabForTyping), so Tab keeps stepping through the trees after a click on a competitor's tick box. Every other key
  // still treats them as form controls (Space ticks the box).
  function isTextEntryContext(target) {
    if (!isTypingContext(target)) return false;
    if (target.isContentEditable) return true;
    const field = target.closest ? target.closest('input, textarea, select, [contenteditable]') : target;
    return keepsTabForTyping({ tag: field && field.localName, type: field && field.getAttribute ? field.getAttribute('type') : null,
      editable: Boolean(field && field.isContentEditable) });
  }

  async function toggleSingleLaneMode() {
    if (!state.view || state.busy || state.batch || state.queueRunning) return;
    if (allAreas().length < 2) {
      announce('This woodland has one rack, so it is always shown on its own.');
      return;
    }
    if (!isMultiLaneStand()) {
      // Two racks: both are already loaded, so the focus toggle only changes what the map shows.
      state.singleLaneMode = !state.singleLaneMode;
      renderAll();
      announce(state.singleLaneMode ? 'Single-rack focus on: only ' + areaName(state.areaId) + ' is shown.'
        : 'Single-rack focus off: all racks are shown.');
      return;
    }
    const prevSingle = state.singleLaneMode;
    const nextSingle = !prevSingle;
    state.singleLaneMode = nextSingle;
    state.busy = true;
    document.documentElement.classList.add('busy');
    let frame;
    try {
      frame = await refreshMultiStandFrame(state.areaId, nextSingle, 'Toggle single-rack focus');
    } finally {
      state.busy = false;
      document.documentElement.classList.remove('busy');
    }
    if (!frame || frame.kind === 'superseded') return;
    if (frame.kind !== 'ok') {
      state.singleLaneMode = prevSingle;
      renderAll();
      return;
    }
    announce(state.singleLaneMode ? 'Single-rack focus on: only ' + areaName(state.areaId) + ' is shown.'
      : 'Single-rack focus off: all racks are shown.');
  }

  function cycleLane(delta) {
    const areas = allAreas();
    if (areas.length <= 1) return;
    const idx = Math.max(0, areas.findIndex((a) => a.areaId === state.areaId));
    const next = areas[(idx + delta + areas.length) % areas.length];
    if (next) showArea(next.areaId);
  }

  async function selectNavigatorItem(areaId, treeId) {
    if (!areaId) return;
    if (treeId) {
      if (!areaView(areaId)) await showArea(areaId);
      if (treeIn(areaId, treeId)) {
        chooseTree(areaId, treeId, true);
        if (!state.batch) byId('inspector-heading').focus();
        return;
      }
    }
    showPane('plan');
    byId('plan-heading').focus();
  }

  function cycleNavigator(kind, delta) {
    if (kind === 'lanes') {
      cycleLane(delta);
      return;
    }
    const snap = navigatorSnapshot();
    if (kind === 'crops') {
      if (snap.crops.length === 0) return;
      const curIdx = snap.crops.findIndex((c) => c.areaId === state.areaId && c.treeId === selectedId());
      const base = curIdx >= 0 ? curIdx : state.navigatorCursor.crops;
      const nextIdx = (base + delta + snap.crops.length) % snap.crops.length;
      state.navigatorCursor.crops = nextIdx;
      const item = snap.crops[nextIdx];
      chooseTree(item.areaId, item.treeId, true);
      showPane('navigator');
      announce('Crop Tree ' + (nextIdx + 1) + ' of ' + snap.crops.length + ': ' + treeLabel(item.treeId) + ' (' + item.areaLabel + ').');
      return;
    }
    if (kind === 'work') {
      if (snap.work.length === 0) return;
      const base = state.navigatorCursor.work;
      const nextIdx = (base + delta + snap.work.length) % snap.work.length;
      state.navigatorCursor.work = nextIdx;
      const item = snap.work[nextIdx];
      announce('Unfinished work ' + (nextIdx + 1) + ' of ' + snap.work.length + ': ' +
        (item.approved ? 'Approved ' : 'Pending ') + item.kind + ' ' + item.target + ' (' + item.areaLabel + ').');
      selectNavigatorItem(item.areaId, item.treeId);
    }
  }

  function openShortcutsDialog() {
    cancelMenuWait();
    const dlg = byId('shortcuts-dialog');
    if (!dlg) return;
    if (dlg.open) {
      dlg.close();
      return;
    }
    const list = byId('shortcuts-list');
    if (list) {
      list.replaceChildren(...SHORTCUTS.map(([keys, desc]) =>
        el('tr', null, el('th', { scope: 'row' }, el('kbd', { class: 'kbd' }, keys)), el('td', null, desc))));
    }
    openDialog(dlg, byId('shortcuts-close'));
  }

  // Unified Escape & safe bounded hotkey handler:
  // Escape precedence (topmost layer first):
  // 1) open native <dialog open> closes itself;
  // 2) open shared explanation popover (#explain-popover) dismisses first;
  // 3) a tutorial spotlight hides (TUT-P1-R14); the step, tutorial progress and pane are unchanged;
  // 4) expanded full-legend list in a visible Map Key collapses to the lens symbols (a dismissed Map Key takes no Escape);
  // 5) open on-demand History drawer closes WITHOUT clearing drafts, selection, lens, map mode or overlay;
  // 6) non-empty search box clears itself;
  // 7) Plant / Spot Clear / Inspect Cell mode exits to Select Tree WITHOUT clearing draft Fell ticks or overlay;
  // 8) PJ sapling inspection closes back to adult tree inspector WITHOUT clearing draft Fell ticks;
  // 9) adult tree selection closes;
  // 10) on the unobstructed Stand Map, open Menu. Work Plan is NEVER mutated by Escape.
  // Safe hotkeys (the locked left-hand key map in store.js shortcutAction: 1-5, Shift+1-5, Space, C, H, Z, R, Q, E, F, G, X,
  // W A S D / arrows, N, [ ], M, O, plus ? and Tab) are strictly ignored in text-entry/input/select/textarea/contenteditable
  // contexts and whenever a modal dialog (every confirmation is one) is open; zero unguarded shortcuts exist for Approve,
  // Execute, Advance Year, Skip or session reset.
  function onKeyDown(event) {
    focusMapAfterTick = false;
    // Time-advance safety: a held Enter or Space never presses a time control. Opening the time menu from the keyboard moves
    // focus onto its Advance Year item, so an auto-repeated Enter would otherwise land there and advance a year.
    if (event.repeat && (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') && isTimeControl(event.target)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape') {
      // A held key must not reach the next layer, including the browser's native dialog cancel action.
      if (event.repeat) { event.preventDefault(); return; }
      // A dialog owns the entire press, even if its own handler already closed it before the event bubbled here.
      if (event.defaultPrevented || event.isComposing || event.target?.closest?.('dialog') ||
          document.querySelector('dialog[open]') || loadingScreenShown()) return;
    }
    // Slice 4: while the encyclopedia is open it is the top layer: Esc closes it (focus returns to whatever opened it) and every
    // other page shortcut (the whole key map, ?, Tab) is ignored, so typing in its search box never switches a lens or opens a card.
    if (isEncyclopediaOpen()) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeEncyclopedia(true);
      }
      return;
    }
    // The stand map is hidden during survey inspection, so its hotkeys and Escape layers do nothing there.
    if (state.inspection && !document.querySelector('dialog[open]')) return;
    // Slice 3: ? opens the keyboard shortcuts card from anywhere on the page (Starting Menu and blank start included), but
    // never while a dialog is open or the player is typing in a field.
    if (isShortcutsKey(event)) {
      event.preventDefault();
      openShortcutsDialog();
      return;
    }
    // Slice 2: while the Starting Menu covers the screen, only Escape works (it returns to an open woodland).
    if (isStartMenuOpen()) {
      // Holding Enter on the last painting must not start a walk when focus moves to the menu.
      if (event.repeat && event.key === 'Enter') event.preventDefault();
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!byId('start-menu-settings').hidden) showStartPage('main');
        else if (state.woodlandChosen) closeStartMenu(true);
      }
      return;
    }
    // Wave 2: the open Stand Inspection takes only Esc and the arrow keys (cropInspectionKeyHandled); every other key reaches
    // the page's key map as usual, so the panels, Tab cycling and shortcuts all keep working inside it.
    if (cropInspectionKeyHandled(event)) return;
    if (event.key === 'Escape' && dismissSquare()) {
      event.preventDefault();
      focusMapViewport();
      return;
    }
    if (event.key === 'Escape') {
      // Slice 2: an open Advance Year or More menu closes first.
      if (closeFloatingMenus()) {
        event.preventDefault();
        return;
      }
      if (isExplainOpen()) {
        event.preventDefault();
        closeExplain(true);
        return;
      }
      // Layer 3 (TUT-P1-R14): a tutorial spotlight hides; the step, progress and pane are unchanged.
      // A tool's Esc hint also applies while the lesson points at its toggle.
      if ((state.mapMode === 'tree' || byId('walk-rack').classList.contains('tutorial-spotlight')) && tutorialEscape()) {
        event.preventDefault();
        return;
      }
      // Review R3: only a Map Key the player can see takes this Escape; a dismissed card keeps its Show all symbols choice
      // for the next time it opens, and the next Escape goes to Inspect Cell or whatever layer is below.
      if (state.legendExpanded && !byId('map-key-panel').hidden) {
        event.preventDefault();
        setLegendExpandedState(false, true);
        return;
      }
      if (state.historyOpen) {
        event.preventDefault();
        closeHistoryDrawer(true);
        return;
      }
      state.mapPick += 1;
      state.cellPick += 1;
      const target = event.target;
      if (target && target.localName === 'input' && target.getAttribute('type') === 'search' && target.value !== '') return;
      if (state.mapMode !== 'tree') {
        event.preventDefault();
        state.plantDraft = null;
        state.spotDraft = null;
        setMapMode('tree', true);
        return;
      }
      if (state.selectedJuvenile) {
        event.preventDefault();
        closeJuvenileInspection(true);
        return;
      }
      if (closeInspection()) {
        event.preventDefault();
        return;
      }
      if (state.view && state.woodlandChosen && !isTypingContext(target)) {
        event.preventDefault();
        openStartMenu();
      }
      return;
    }

    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    if (event.shiftKey && event.key === 'F10' && !isTypingContext(event.target) && openActions()) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Tab' && byId('square-actions').contains(event.target)) {
      event.preventDefault();
      const buttons = [...byId('square-actions').querySelectorAll('button:enabled')];
      const next = buttons[buttons.indexOf(event.target) + (event.shiftKey ? -1 : 1)];
      if (next) next.focus();
      else { dismissSquare(); byId('cell-heading').focus(); }
      return;
    }
    // Wave 4 review cleanup: F6 / Shift+F6 switch panes (from a text box too), and inside a pane reached with F6, Tab stays
    // the browser's and wraps within that pane. Both come before the typing guard and the Tab lock below.
    if (isPaneSwitchKey(paneSwitchEnv(event))) {
      onPaneSwitch(event);
      return;
    }
    if (event.key === 'Tab' && paneTabActive()) {
      // Native Tab order lets keyboard users leave the inspection controls at either end.
      if (paneFocusFromF6 !== 'branches') onPaneTab(event);
      return;
    }
    // Space activates the focused control. Tab after a pointer click still steps trees.
    if (event.key === ' ' &&
        event.target.closest?.('button, a, input, select, textarea, summary, [contenteditable], [role="button"]')) return;
    // A range owns its navigation keys. Letters and the other page shortcuts still work.
    if (event.target.closest?.('#branch-controls')) {
      if (event.key === ' ' && event.target.matches('button, input[type="checkbox"]')) return;
      if (/^(Arrow|Home|End|Page)/.test(event.key)) return;
    } else if (isTypingContext(event.target) && !(event.key === 'Tab' && !isTextEntryContext(event.target))) return;
    if (!state.view || !state.woodlandChosen) return;

    const key = event.key;
    // Text fields, dialogs and panes reached with F6 keep native navigation.
    if (key === 'Tab') {
      if (candidateTabOwnsFocus(event)) {
        onCandidateTab(event);
        return;
      }
      const { cycle, env } = tabKeyContext(event);
      if (shouldHandleTab(env)) {
        event.preventDefault();
        stepTabCycle(cycle, event.shiftKey ? -1 : 1).catch(() => {
          announce('That tree could not be shown. Choose Re-read and try again.');
        });
        return;
      }
      // Keep navigation on the map when the page itself has focus.
      if (!mapWorkspaceOwnsTab(env)) return;
      onWorkspaceTab(event);
      return;
    }
    // Every other key goes through the locked left-hand key map (store.js shortcutAction, unit-tested). The guards above
    // (Ctrl / Meta / Alt, an open dialog, typing in a field, no woodland drawn) already apply to all of it.
    const shortcut = shortcutAction(event, visibleLensIds(state.lensLimit));
    if (!shortcut) return;
    const handler = SHORTCUT_HANDLERS[shortcut.action];
    if (handler) handler(shortcut, event);
  }

  // Buttons that move time (or confirm a time move). A key repeat on one of them is dropped (onKeyDown).
  // Wave 4: Execute now fells at once (no confirmation dialog), so a held Enter or Space can never repeat it either.
  const TIME_CONTROL_IDS = Object.freeze(['advance', 'advance-menu-year', 'skip-review', 'skip-cycles-2', 'skip-cycles-3', 'consent-advance', 'consent-execute',
    'skip-confirm', 'execute']);
  function isTimeControl(target) {
    return Boolean(target && typeof target.id === 'string' && TIME_CONTROL_IDS.includes(target.id));
  }

  const TICK_KEY_HINT ='Select a Crop Tree to tick its numbered competitors with 1 to 5. To switch lens, hold Shift and press the lens number shown on its button.';

  // One handler per action of the locked key map. Each decides whether to take the key from the page (preventDefault). None
  // approves, executes, advances or skips time, and none discards work: Z only reaches drafts, marks and pending orders.
  const SHORTCUT_HANDLERS = {
    // 1-5: tick or untick a competitor of the selected Crop Tree. Never a lens switch, even with no Crop Tree selected.
    tick(shortcut, event) {
      focusMapAfterTick = true;
      event.preventDefault();
      if (!tickCompetitorByKey(shortcut.rank, event) && !event.repeat) announce(TICK_KEY_HINT);
    },
    // Shift + number: switch to the lens at that place in the lens bar as shown (scope and chapter limit applied).
    lens(shortcut, event) {
      event.preventDefault();
      if (event.repeat) return;
      if (shortcut.lensId && lensAllowed(shortcut.lensId)) setLens(shortcut.lensId, false);
      else announce('There is no lens with that number here. The lens bar shows each lens with its number.');
    },
    // Playtest R2: Spacebar adds the ticked competitors of the selected Crop Tree to the Fell Plan (the same path as the Add
    // button). Only then is Space taken from the page; otherwise it keeps its normal job. Keyboard focus stays where it is (the
    // map), so Tab / Shift+Tab keep cycling trees without another click on the map.
    queue(shortcut, event) {
      if (event.repeat) {
        if (spaceQueuedCompetitors) event.preventDefault(); // a held Space never queues twice or scrolls
        return;
      }
      spaceQueuedCompetitors = false;
      if (state.busy || state.lock || state.batch || state.queueRunning) return;
      const draft = draftOf(state.areaId);
      const displayed = activeCropCompetitors();
      const ticks = byId('competition-content').querySelectorAll('input[data-draft]');
      if (!draft.length || !draft.every(id => displayed.some((rival, index) => rival?.treeId === id && ticks[index]?.checked))) return;
      event.preventDefault();
      spaceQueuedCompetitors = true;
      onAdd(null, { keepFocus: true });
    },
    // Playtest R2: keyboard pan. W A S D and the arrow keys press the pad button in that screen position (up, left, down,
    // right); N presses the North button. The pad is arranged west, south, east, north in that order.
    pan(shortcut, event) {
      if (shortcut.arrow && arrowKeyBelongsToFocus(event.target)) return;
      event.preventDefault();
      const button = byId(shortcut.buttonId);
      if (button && !button.disabled) button.click();
    },
    // + / - (also = and the number-pad + / -): zoom the stand view in / out, through the zoom pad's own buttons, so a key
    // and a click always do the same thing and a button the view has disabled (fully zoomed) also stops the key.
    zoom(shortcut, event) {
      event.preventDefault();
      const button = byId(shortcut.step > 0 ? 'zoom-in' : 'zoom-out');
      if (button && !button.disabled && !button.hidden) button.click();
    },
    // Q / E (and [ / ]): previous / next rack.
    rack(shortcut, event) {
      event.preventDefault();
      cycleLane(shortcut.delta);
    },
    // C: Crop Tree on the selected tree, through exactly the same gates as a right-click on the map.
    crop(shortcut, event) {
      event.preventDefault();
      if (!event.repeat) markSelectedFromKey('crop');
    },
    // H: Habitat Tree on the selected tree. (The Woodland History drawer has no key; its History button stays.)
    habitat(shortcut, event) {
      event.preventDefault();
      if (!event.repeat) markSelectedFromKey('habitat');
    },
    // Z: undo the last mark (drafts, designations and still-pending Fell orders only).
    undo(shortcut, event) {
      event.preventDefault();
      if (event.repeat) return;
      undoLastMark().catch(() => announce('The undo could not finish. Choose Re-read and check the Work Plan.'));
    },
    // R resets the stand camera. Shift+R opens or closes the Work Plan.
    resetCamera(shortcut, event) {
      event.preventDefault();
      if (!event.repeat) resetStandView();
    },
    workplan(shortcut, event) {
      event.preventDefault();
      if (!event.repeat) toggleWorkPlanFromKey();
    },
    // G: candidate rings off -> Crop -> Habitat -> off.
    rings(shortcut, event) {
      // Branch sliders normally allow letter shortcuts, but a field always keeps F.
      if (isTypingContext(event.target)) return;
      event.preventDefault();
      if (!event.repeat) cycleCandidateRings();
    },
    // X: crown see-through in the 2.5D stand view (display only).
    seeThrough(shortcut, event) {
      event.preventDefault();
      if (!event.repeat) toggleCrownSeeThrough();
    },
    singleRack(shortcut, event) {
      event.preventDefault();
      toggleSingleLaneMode();
    },
    // O: overhead snap.
    overhead(shortcut, event) {
      event.preventDefault();
      showOverheadView();
    },
    // I: open the Stand Inspection on the selected living tree, or close it again (the same toggle as a middle click).
    inspect(shortcut, event) {
      if (!STAND_INSPECTION_ENABLED) return; // hidden for this build: I does nothing
      event.preventDefault();
      if (!event.repeat) toggleStandInspection();
    },
  };

  // C and H act on the selected tree. Both reuse the right-click quick-mark gates (Select Tree tool, a living tree selected,
  // not busy, no survey inspection), so the key and the mouse can never disagree about when a mark is allowed.
  function markSelectedFromKey(kind) {
    const treeId = selectedId();
    if (!treeId || state.mapMode !== 'tree' || state.selectedJuvenile) {
      announce('Select a tree first: ' + (kind === 'crop' ? 'C toggles its Crop Tree mark.' : 'H toggles its Habitat Tree mark.'));
      return;
    }
    handleQuickMark({ action: kind, areaId: state.areaId, treeId });
  }

  // ---- Z: undo the last mark ------------------------------------------------------------------------------------------------
  // The newest recorded mark of this session and year is reversed (store.js recordMarkUndo / markUndoStep). An entry that no
  // longer applies (the tick was cleared, the order was approved, the mark was changed by hand) is dropped and the next older
  // one is tried. Only drafts, Crop / Habitat designations and PENDING Fell orders are ever reached.
  async function undoLastMark() {
    if (!state.view || state.inspection) return;
    if (state.busy || state.batch || state.queueRunning) {
      announce('Undo waits until the current change has finished. Press Z again in a moment.');
      return;
    }
    if (refusedByLock('Undo the last mark')) return;
    for (;;) {
      const entry = popMarkUndo();
      if (!entry) {
        announce('Nothing to undo: there is no mark from this year left to take back.');
        return;
      }
      const step = markUndoStep(entry, undoFacts(entry));
      if (step.skip) continue;
      await applyUndoStep(entry, step);
      return;
    }
  }

  function isPendingFell(areaId, treeId) {
    if (itemOf(areaId, treeId)?.status === 'PendingFell') return true;
    return Boolean(state.view && (state.view.pending || []).some((o) => o.areaId === areaId && o.treeId === treeId));
  }

  function undoFacts(entry) {
    const shown = Boolean(entry.treeId && treeIn(entry.areaId, entry.treeId));
    const area = areaView(entry.areaId);
    const draft = state.drafts[entry.areaId];
    return {
      approved: Boolean(state.view && state.view.approved),
      crop: shown && area ? (area.cropTreeIds || []).includes(entry.treeId) : undefined,
      habitat: shown ? isHabitatTree(entry.areaId, entry.treeId) : undefined,
      draftOpen: entry.kind === 'tick' && entry.areaId === state.areaId && referenceIn(entry.areaId) === entry.ref,
      draftHas: Boolean(draft && draft.ref === entry.ref && draft.ids.includes(entry.treeId)),
      pendingIds: (entry.treeIds || []).filter((id) => isPendingFell(entry.areaId, id)),
      // Scenario 2: whether the extraction rack this entry's order came from is still staged in the draft (rack entries only).
      rackStaged: isRackOrderReason(entry.reason) ? rackStillStaged(entry.reason) : undefined,
    };
  }
  function rackStillStaged(reason) {
    return Boolean(state.view && !state.view.approved && (state.view.pending || []).some((o) => o.reason === reason));
  }

  async function applyUndoStep(entry, step) {
    if (step.step === 'untick' || step.step === 'retick') {
      toggleDraft(step.treeId, step.step === 'retick', true);
      return;
    }
    if (step.step === 'crop') { await sendCropMark(entry.areaId, step.treeId, step.on, true); return; }
    if (step.step === 'habitat') { await sendHabitatMark(entry.areaId, step.treeId, step.on, true); return; }
    // "Remove Fell Mark & Set as Crop Tree" undone as one mark, in reverse order: take the Crop mark off first, then put the
    // Fell order back as a PENDING order with the player's reason. If the un-crop did not happen, the Fell half is not sent.
    if (step.step === 'restore-fell') {
      // Scenario 2: an extraction rack order comes back through the server's rack return route, in ONE change that also takes
      // the Crop mark off and sets its felling choice again (the ordinary pending/add refuses the rack's reason).
      if (isRackOrderReason(step.reason)) {
        if (!state.view || state.view.approved || isPendingFell(entry.areaId, step.treeId)) return;
        if (rackStillStaged(step.reason)) {
          await returnRackOrders([{ areaId: entry.areaId, treeId: step.treeId, disposition: entry.disposition || null,
            dispositionLabel: entry.dispositionLabel || null, uncrop: Boolean(step.uncrop) }], true);
          return;
        }
        // The rack itself has left the plan (its last order was removed): the tree comes back as ordinary thinning.
        step = { ...step, reason: DEFAULT_REASON };
      }
      if (step.uncrop) {
        await sendCropMark(entry.areaId, step.treeId, false, true);
        if (state.lock || (areaView(entry.areaId)?.cropTreeIds || []).includes(step.treeId)) return;
      }
      // Checked again before the send: an order is only ever put back while the plan is not approved.
      if (!state.view || state.view.approved || isPendingFell(entry.areaId, step.treeId)) return;
      await restorePendingFell(entry.areaId, step.treeId, step.reason,
        { disposition: entry.disposition || null, dispositionLabel: entry.dispositionLabel || null, executor: entry.executor || null });
      return;
    }
    if (step.step !== 'remove-pending') return;
    for (const treeId of step.treeIds) {
      // Checked again before every send: only an order that is still pending (never approved or executed) is removed.
      if (!state.view || state.view.approved || !isPendingFell(entry.areaId, treeId)) continue;
      await removePending(entry.areaId, treeId, true);
      if (state.lock) return;
    }
  }

  // ---- Shift+R: open or close the Work Plan ------------------------------------------------------------------------------
  let paneBeforeWorkPlan = 'tree';
  function toggleWorkPlanFromKey() {
    const side = byId('side');
    const current = side ? side.getAttribute('data-pane') : null;
    if (current === 'plan') {
      showPane(paneBeforeWorkPlan);
      focusMapViewport();
      announce('Work Plan closed.');
      return;
    }
    paneBeforeWorkPlan = current && current !== 'plan' ? current : 'tree';
    showPane('plan');
    byId('plan-heading').focus();
  }

  // ---- F / G: candidate rings off -> Crop candidates -> Habitat candidates -> off --------------------------------------------
  function cycleCandidateRings() {
    const now = state.candidateFilter;
    const next = nextCandidateRings(now);
    const turnOn = next.crop && !now.crop ? 'crop' : next.habitat && !now.habitat ? 'habitat' : null;
    if (turnOn) {
      state.candidateFilter = { ...next, [turnOn]: false };
      onCandidateToggle(turnOn);
      return;
    }
    state.candidateFilter = { crop: next.crop, habitat: next.habitat };
    candidateToggleToken += 1;
    renderAll();
    announce(next.habitat ? 'Showing Habitat candidates on the map.' : 'Candidate rings off.');
  }

  // ---- X: crown see-through (display only) -------------------------------------------------------------------------------
  // Presses the stand view's own Reduce crown opacity button, so the key and the button share one state.
  function toggleCrownSeeThrough() {
    const button = byId('view25d-crown-opacity');
    if (!standViewAvailable || !button || button.disabled || button.hidden) {
      announce('Crown see-through is not available right now.');
      return;
    }
    button.click();
    announce(button.getAttribute('aria-pressed') === 'true' ? 'Crowns see-through: the ground under dense crowns shows (display only).'
      : 'Crowns drawn solid again.');
  }
  // Arrow keys keep their own job inside the right-hand panel, menus, tab rows and other arrow-key widgets.
  function arrowKeyBelongsToFocus(target) {
    if (!target || target === document.body || target === document.documentElement || !target.closest) return false;
    return Boolean(target.closest('#side, .ov-pop, [role="menu"], [role="menubar"], [role="tablist"], [role="listbox"], ' +
      '[role="radiogroup"], [role="slider"], [role="tree"], [role="grid"]'));
  }
  // True from a Space press that queued competitors until that key is released, so the release cannot press a focused button.
  let spaceQueuedCompetitors = false;
  function onKeyUp(event) {
    if ((event.key === ' ' || event.key === 'Spacebar') && spaceQueuedCompetitors) {
      event.preventDefault();
      spaceQueuedCompetitors = false;
    }
  }

  function isShortcutsKey(event) {
    return event.key === '?' && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !document.querySelector('dialog[open]') && !isTypingContext(event.target);
  }

  function exactIdKey(inputId) {
    return async (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      // The player may type the short label shown on screen ("R3-215") or the exact engine ID.
      const typed = treeIdFromLabel(byId(inputId).value) || byId(inputId).value;
      let area = state.view ? areaOfTree(typed) : null;
      if (!area && state.view && isMultiLaneStand()) {
        const lane = allAreas().find((a) => typed.startsWith(a.areaId + '-'));
        if (lane && !areaView(lane.areaId) && !state.busy) {
          state.busy = true;
          try {
            await refreshMultiStandFrame(lane.areaId, state.singleLaneMode, 'Find tree ' + typed);
          } finally {
            state.busy = false;
          }
          area = areaOfTree(typed);
        }
      }
      if (area) {
        clearAlert();
        chooseTree(area.areaId, typed, true);
        if (!state.batch) byId('inspector-heading').focus();
        return;
      }
      const pj = juvenileById(typed);
      if (pj) {
        clearAlert();
        chooseJuvenile(pj.areaId, pj.juvenileId);
        return;
      }
      showAlert([el('p', { class: 'alert-title' }, 'No exact match — the selection is unchanged'),
        el('p', null, 'No tree or planted sapling in the woodland has the label or exact ID "' + typed + '".')], byId(inputId), { tier: 'info', id: 'search-no-match' });
    };
  }

  function wireSlice2() {
    // The Starting Menu: after the introduction's Begin, from Menu, and from Learn's "Choose how to start" (hooks.openStartMenu).
    byId('intro-screen').addEventListener('intro-begin', openStartMenu);
    byId('intro-screen').addEventListener('briefing-begin', onBriefingBegin);
    byId('intro-screen').addEventListener('briefing-back', onBriefingBack);
    hooks.openStartMenu = openStartMenu;
    // Demo 1: the runner stores the Woodland Builder unlock when Scenario 1 is finished; the menu card follows at once.
    hooks.onBuilderUnlockChanged = renderStartDemo1;
    if (document.body) document.body.setAttribute('data-scope', isDemo1Scope() ? 'demo1' : 'scenario-2');
    byId('menu-open').addEventListener('click', openStartMenu);
    byId('start-menu').addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button && button.id !== menuWait?.button) cancelMenuWait();
    }, true);
    byId('start-guided').addEventListener('click', onScenarioOneClick);
    byId('start-scenario-two').addEventListener('click', onScenarioTwoClick);
    wireExtractionRack();
    byId('start-controls').addEventListener('click', () => onStartChoice('controls'));
    byId('start-encyclopedia').addEventListener('click', () => openEncyclopedia({ opener: byId('start-encyclopedia'), origin: 'start' }));
    byId('start-settings').addEventListener('click', () => showStartPage('settings'));
    byId('start-settings-back').addEventListener('click', () => showStartPage('main'));
    byId('start-shortcuts').addEventListener('click', openShortcutsDialog);
    byId('start-inspect').addEventListener('click', openInspectionDialog);
    byId('start-survey-upload').addEventListener('click', openSurveyUpload);
    byId('start-economy').addEventListener('click', openEconomyToggleDialog);
    hooks.afterInspectionExit = afterInspectionExit;
    byId('start-resume').addEventListener('click', () => closeStartMenu(true));
    byId('start-quit').addEventListener('click', onQuitClick);
    byId('start-settings-quit').addEventListener('click', onQuitClick);
    byId('start-restart').addEventListener('click', onRestartScenarioOne);
    byId('app-confirm-do').addEventListener('click', () => settleConfirm(true));
    byId('app-confirm-cancel').addEventListener('click', () => settleConfirm(false));
    byId('app-confirm-dialog').addEventListener('cancel', (event) => { event.preventDefault(); settleConfirm(false); });
    byId('app-confirm-dialog').addEventListener('close', () => { settleConfirm(false); returnFocus(); });
    syncQuitButtons();
    byId('start-replay-intro').addEventListener('click', () => {
      cancelQuitCheck();
      byId('start-menu').hidden = true;
      setStartMenuCovered(false);
      byId('intro-screen').dispatchEvent(new CustomEvent('intro-replay'));
    });
    // Top-right panel buttons.
    byId('workplan-open').addEventListener('click', () => { showPane('plan'); byId('plan-heading').focus(); });
    // Slice 4: the In-Game Encyclopedia and its ways in (top bar, Tree tab species link, tutorial deep link, explanation link).
    // Keep the shared encyclopedia article aligned with the label in this workspace's History charts.
    const article = byId('ency-article');
    new MutationObserver(() => {
      for (const paragraph of article.querySelectorAll('p')) {
        if (/quadratic mean DBH/i.test(paragraph.textContent)) {
          paragraph.textContent = paragraph.textContent.replace(/quadratic mean DBH/gi, 'Mean DBH');
        }
      }
    }).observe(article, { childList: true, subtree: true });
    initEncyclopedia({ readTutorial: tutorialDiscoveryState, onOpenChange: onEncyclopediaOpenChange });
    byId('encyclopedia-open').addEventListener('click', openEncyclopediaFromTopBar);
    byId('insp-summary').addEventListener('click', (event) => {
      const target = event.target;
      const link = target && typeof target.closest === 'function' ? target.closest('[data-encyclopedia-species]') : null;
      const topicId = link ? topicForSpecies(link.getAttribute('data-encyclopedia-species')) : null;
      if (topicId) openEncyclopedia({ topicId, opener: link, fallback: () => document.querySelector('#insp-summary [data-encyclopedia-species]'), origin: 'woodland' });
    });
    byId('learn-step').addEventListener('click', (event) => {
      const target = event.target;
      const link = target && typeof target.closest === 'function' ? target.closest('[data-encyclopedia-topic]') : null;
      if (link) openEncyclopediaFromTutorial(link);
    });
    byId('explain-more').addEventListener('click', openEncyclopediaFromExplanation);
    // The other top-bar panels (and the Menu) take the screen back from the encyclopedia: it closes first.
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('click', (event) => {
        const target = event.target;
        if (!isEncyclopediaOpen() || !target || typeof target.closest !== 'function') return;
        if (target.closest('#workplan-open, #history-open, #learn-open, #menu-open, #tutorial-dock-lessons')) closeEncyclopedia(false);
      }, true);
    }
    // Advance Year split menu: the main button advances one year; the arrow offers Advance Year and Skip to Review.
    // The review preview arrives asynchronously, and cycle skips can close the menu independently.
    const timeCue = new MutationObserver(records => {
      // Ignore our own next-action class changes.
      if (records.some(r => r.attributeName !== 'class' ||
          r.target.classList.contains('blocked') !== (r.oldValue || '').split(/\s+/).includes('blocked'))) refreshNextAction();
    });
    for (const id of ['advance-more', 'advance-menu', 'skip-review']) {
      timeCue.observe(byId(id), { attributeOldValue: true, attributeFilter: ['hidden', 'disabled', 'class'] });
    }
    byId('advance-more').addEventListener('click', (event) => {
      event.stopPropagation();
      const open = byId('advance-menu').hidden;
      closeFloatingMenus();
      setPopup('advance-more', 'advance-menu', open);
      if (open) byId('advance-menu-year').focus();
    });
    // Time-advance safety: a time button hands keyboard focus to the stand map as it is pressed, so a following Spacebar or
    // Enter cannot press it again (whatever the outcome). A confirmation dialog then opens on Cancel and returns focus there.
    byId('advance-menu-year').addEventListener('click', () => { setPopup('advance-more', 'advance-menu', false); focusMapViewport(); onAdvance(); });
    byId('skip-review').addEventListener('click', () => { setPopup('advance-more', 'advance-menu', false); focusMapViewport(); });
    // The panel's More tab.
    byId('side-more').addEventListener('click', (event) => {
      event.stopPropagation();
      const open = byId('side-more-menu').hidden;
      closeFloatingMenus();
      setPopup('side-more', 'side-more-menu', open);
    });
    byId('side-more-menu').addEventListener('click', () => setPopup('side-more', 'side-more-menu', false));
    // Overlays and Map Key pop up above the lens bar (view only). Slice 3: Esc, an outside click or the same button closes them.
    byId('overlays-toggle').addEventListener('click', () => toggleFootPopup('overlays-toggle', 'overlays-panel'));
    // Stage 1 playtest polish: the card's own × closes it (as Esc, an outside click or Overlays again do) and hands focus back
    // to the Overlays button.
    byId('overlays-close').addEventListener('click', () => {
      setPopup('overlays-toggle', 'overlays-panel', false);
      byId('overlays-toggle').focus();
    });
    byId('map-key-toggle').addEventListener('click', () => toggleFootPopup('map-key-toggle', 'map-key-panel'));
    wireFootCardFocus('overlays-toggle', 'overlays-panel');
    wireFootCardFocus('map-key-toggle', 'map-key-panel');
    byId('overlay-choices').addEventListener('click', (event) => {
      const choice = event.target.closest('[data-overlay-choice]');
      if (choice) setOverlay(choice.getAttribute('data-overlay-choice'));
    });
    byId('overlay-choices').addEventListener('keydown', onOverlayChoiceKey);
    byId('overlay-moisture').addEventListener('click', toggleMoistureOverlay);
    // The More views' segmented strip (Slice 3) switches between Navigator, Trees, Results and Details.
    byId('more-subtabs').addEventListener('click', (event) => {
      const button = event.target.closest('[data-pane-button]');
      if (button) showPane(button.getAttribute('data-pane-button'));
    });
    // The tutorial card's heading opens the lessons list; the Tree tab's foot offers the Work Plan once trees are in it.
    byId('tutorial-dock-lessons').addEventListener('click', () => { showPane('learn'); byId('learn-heading').focus(); });
    byId('add-foot-view-plan').addEventListener('click', () => { showPane('plan'); byId('plan-heading').focus(); });
    // A click anywhere else closes the small menus. (The DOM stand-in of the smoke tests has no document listeners.)
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('click', (event) => {
        const target = event.target;
        if (!target || typeof target.closest !== 'function') { closeFloatingMenus(); return; }
        if (target.closest(FLOATING_MENU_SELECTOR)) return;
        // Slice 3: the lens bar is where the Overlays and Map Key cards are anchored, so switching a lens (or the view) keeps an
        // open card open and its contents follow the new lens; any other click outside closes it.
        closeFloatingMenus(Boolean(target.closest('#lens-dock')), true);
      });
    }
    onPaneChange((pane) => {
      hooks.tutorialControl?.('pane-' + pane);
      renderMoreTab(pane);
      onExtractionRackPaneChange();
      if (tutorialStepOnScreen() === 'draft-review') tutorialAfterRender(state);
      refreshNextAction();
    });
  }

  // ---- Settings & Controls: stand view brightness and Stand Inspection contrast ----------------------------------------
  // Each slider saves on every change (store.js saveSetting validates and clamps), shows its value beside it and applies at
  // once: brightness to the stand view canvas, contrast to an open Stand Inspection (and to every later one). Reset to
  // default puts the default back the same way. The stored values were already read and validated when store.js loaded.
  function wireDisplaySlider(rangeId, valueId, resetId, key, range, textOf, apply) {
    const input = byId(rangeId);
    const output = byId(valueId);
    if (!input || !output) return;
    const show = (value) => {
      input.value = String(value);
      output.textContent = textOf(value);
      input.setAttribute('aria-valuetext', textOf(value));
    };
    const commit = (raw) => { const value = saveSetting(key, range, raw); apply(value); show(value); };
    show(apply(range === BRIGHTNESS ? displaySettings.brightness : displaySettings.inspectContrast));
    input.addEventListener('input', () => commit(input.value));
    const reset = byId(resetId);
    if (reset) reset.addEventListener('click', () => { commit(range.defaultValue); announce('Reset to the default, ' + textOf(range.defaultValue) + '.'); });
  }
  function applyInspectContrast(value) {
    displaySettings.inspectContrast = value;
    if (cropInspection && typeof mapRenderer.setCropInspectionGhostOffset === 'function') mapRenderer.setCropInspectionGhostOffset(ghostOpacityOffsetOf(value));
    return value;
  }
  function wireDisplaySettings() {
    wireDisplaySlider('brightness-range', 'brightness-value', 'brightness-reset', BRIGHTNESS_STORAGE_KEY, BRIGHTNESS, brightnessText, applyBrightness);
    // Its setting goes with the hidden Stand Inspection (store.js STAND_INSPECTION_ENABLED).
    byId('inspect-contrast-range').closest('.start-setting').hidden = !STAND_INSPECTION_ENABLED;
    byId('overlay-inspect-section').hidden = !STAND_INSPECTION_ENABLED;
    wireDisplaySlider('inspect-contrast-range', 'inspect-contrast-value', 'inspect-contrast-reset', INSPECT_CONTRAST_STORAGE_KEY, INSPECT_CONTRAST,
      inspectContrastText, applyInspectContrast);
    // The 3D walk preference: a saved switch only; walk.js reads it again each time it registers a walk.
    const autoFell = byId('auto-fell-toggle');
    if (autoFell) {
      autoFell.checked = readAutoSwitchToFell();
      autoFell.addEventListener('change', () => { autoFell.checked = saveAutoSwitchToFell(autoFell.checked); });
    }
  }

  function wire() {
    wireSlice2();
    wireDisplaySettings();
    wireCropInspection();
    // CCF-2D-FULLSCREEN: floating panel buttons, inspector toggle, details dialog, alert badge and hover tag.
    byId('learn-open').addEventListener('click', () => { showPane('learn'); byId('learn-heading').focus(); });
    byId('learn-menu').addEventListener('click', (event) => {
      const button = event.target.closest('[data-tutorial-start]');
      if (button) startLessonWoodland(button.getAttribute('data-tutorial-start'));
    });
    byId('inspector-toggle').addEventListener('click', () => setInspectorCollapsed(!state.inspectorCollapsed));
    byId('tutorial-dock-toggle').addEventListener('click', () => setDockCollapsed(!dockCollapsed));
    byId('details-open').addEventListener('click', () => openDialog(byId('details-dialog'), byId('details-close')));
    byId('details-close').addEventListener('click', () => { byId('details-dialog').close(); });
    // Any action chosen inside the details dialog closes it first, so the map, inspector or next dialog it opens is in front.
    byId('details-dialog').addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button && button.id !== 'details-close' && byId('details-dialog').open) byId('details-dialog').close();
    }, true);
    byId('alert-badge').addEventListener('click', () => { alertToastOpen = !alertToastOpen; renderAlertBadge(); });
    if (typeof MutationObserver === 'function') {
      new MutationObserver(() => renderAlertBadge()).observe(byId('alert'), { childList: true, attributes: true, attributeFilter: ['class'] });
    }
    byId('area-cards').addEventListener('click', (event) => {
      const pill = event.target.closest('[data-strip-lane]');
      if (pill) showArea(pill.getAttribute('data-strip-lane'));
    });
    byId('view25d-overhead').addEventListener('click', () => showOverheadView());
    byId('cand-crop-toggle').addEventListener('click', () => onCandidateToggle('crop'));
    byId('cand-habitat-toggle').addEventListener('click', () => onCandidateToggle('habitat'));
    makeMapFocusable();
    byId('habitat-button').addEventListener('click', onHabitat);
    byId('habitat-fell-cancel').addEventListener('click', () => { state.habitatFellPending = null; byId('habitat-fell-dialog').close(); });
    byId('habitat-fell-confirm').addEventListener('click', onHabitatFellConfirmed);
    byId('habitat-fell-dialog').addEventListener('cancel', () => { state.habitatFellPending = null; });
    byId('habitat-fell-dialog').addEventListener('close', returnFocus);
    byId('batch-prune-queue').addEventListener('click', onBatchPruneQueue);
    byId('quick-mark-open').addEventListener('click', toggleQuickMark);
    byId('quick-mark-rack').addEventListener('click', () => previewQuickMark('rack'));
    byId('quick-mark-stand').addEventListener('click', () => previewQuickMark('stand'));
    byId('quick-mark-stage').addEventListener('click', stageQuickMark);
    byId('rack-selector').addEventListener('click', event => {
      const button = event.target.closest('[data-rack-focus]');
      if (button) showArea(button.dataset.rackFocus);
    });
    byId('plan-compare-toggle').addEventListener('click', togglePlanCompare);
    byId('extend-result').addEventListener('change', onExtendTargetChange);
    byId('extend-source').addEventListener('change', onExtendSourceChange);
    byId('extend-preview').addEventListener('click', requestExtendPreview);
    byId('extend-accept').addEventListener('click', onExtendAccept);
    byId('extend-dismiss').addEventListener('click', dismissExtendTreatment);
    byId('lens-bar').addEventListener('click', (event) => {
      const btn = event.target.closest('[data-lens-btn]');
      if (btn) setLens(btn.getAttribute('data-lens-btn'), true);
    });
    byId('alert').addEventListener('click', (event) => {
      const btn = event.target.closest('[data-alert-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-alert-action');
      if (action === 'reread') rereadFromControls();
      else if (action === 'plan') { showPane('plan'); byId('plan-heading').focus(); }
      else if (action === 'history') openHistoryDrawer();
      else if (action === 'results') { showPane('history'); byId('year-heading').focus(); }
      else if (action === 'focus-area') { const aid = btn.getAttribute('data-area-id'); if (aid) showArea(aid); }
      else if (action === 'dismiss') dismissAlert(btn.getAttribute('data-alert-id'));
      else if (action === 'toggle-expand') { state.alertsExpanded = !state.alertsExpanded; renderAlertStrip({ force: true, restoreFocus: true }); }
    });
    byId('pane-navigator').addEventListener('click', (event) => {
      const cyc = event.target.closest('[data-nav-cycle]');
      if (cyc) {
        cycleNavigator(cyc.getAttribute('data-nav-cycle'), Number(cyc.getAttribute('data-nav-dir') || 1));
        return;
      }
      const treeBtn = event.target.closest('[data-nav-tree]');
      if (treeBtn) {
        selectNavigatorItem(treeBtn.getAttribute('data-nav-area'), treeBtn.getAttribute('data-nav-tree'));
        return;
      }
      const areaBtn = event.target.closest('[data-nav-area]');
      if (areaBtn) {
        showArea(areaBtn.getAttribute('data-nav-area'));
        return;
      }
      const workBtn = event.target.closest('[data-nav-work-area]');
      if (workBtn) {
        selectNavigatorItem(workBtn.getAttribute('data-nav-work-area'), workBtn.getAttribute('data-nav-work-tree'));
      }
    });
    byId('shortcuts-open').addEventListener('click', openShortcutsDialog);
    byId('shortcuts-close').addEventListener('click', () => byId('shortcuts-dialog').close());
    byId('shortcuts-dialog').addEventListener('close', returnFocus);
    byId('woodland-open').addEventListener('click', onNewWoodlandClick);
    byId('woodland-cancel').addEventListener('click', () => byId('woodland-dialog').close());
    byId('woodland-dialog').addEventListener('close', () => {
      byId('woodland-confirm-box').hidden = true;
      // Closed without creating anything: a Scenario 1 start that was waiting for this dialog must not resume later. The
      // runner ignores this once the create has been sent.
      hooks.cancelPendingReplay?.();
      returnFocus();
    });
    byId('woodland-choices').addEventListener('change', onWoodlandFieldChanged);
    byId('woodland-site-moisture').addEventListener('change', onWoodlandFieldChanged);
    byId('woodland-natural').addEventListener('change', onWoodlandFieldChanged);
    byId('salvage-inspector').addEventListener('change', (event) => {
      if (event.target.id === 'inspect-salvage-choice')
        setSalvage(event.target.getAttribute('data-salvage-id'), Number(event.target.value));
    });
    byId('salvage-work-orders').addEventListener('click', (event) => {
      const button = event.target.closest('[data-salvage-remove]');
      if (button) setSalvage(button.getAttribute('data-salvage-remove'), 0);
    });
    byId('woodland-custom-fields').addEventListener('input', onWoodlandFieldChanged);
    byId('woodland-custom-fields').addEventListener('change', onWoodlandFieldChanged);
    byId('woodland-create').addEventListener('click', () => sendFromWoodlandDialog(onWoodlandCreate));
    byId('woodland-confirm-discard').addEventListener('click', () => sendFromWoodlandDialog(onWoodlandConfirmDiscard));
    byId('woodland-confirm-cancel').addEventListener('click', onWoodlandCancelDiscard);
    wireInspection();
    byId('inspect-dialog').addEventListener('close', returnFocus);
    wireSurveyUpload();
    byId('survey-upload-dialog').addEventListener('close', returnFocus);
    byId('mode-cell').addEventListener('click', () => setMapMode('cell', true));
    byId('mode-plant').addEventListener('click', () => setMapMode('plant', true));
    byId('mode-spot').addEventListener('click', () => setMapMode('spot', true));
    wireSquares(plantAt);
    byId('cell-pin').addEventListener('click', toggleCellPin);
    byId('map-clear-pin').addEventListener('click', () => {
      clearGroundPin();
      renderAll();
      focusMapViewport();
      announce('Pin cleared.');
    });
    byId('cell-close').addEventListener('click', () => setMapMode('tree', true));
    byId('plant-close').addEventListener('click', () => setMapMode('tree', true));
    byId('spot-close').addEventListener('click', () => setMapMode('tree', true));
    byId('pj-close').addEventListener('click', () => closeJuvenileInspection(true));
    byId('cell-clear-add').addEventListener('click', onCellClearAdd);
    byId('cell-clear-remove').addEventListener('click', () => {
      const c = state.cellDetail;
      if (c && !c.missing) removeClear(c.areaId, c.column, c.row);
    });
    byId('plant-opt-shelter').addEventListener('change', () => {
      if (standViewAvailable) mapRenderer.render(buildMapFrame({ mapOnly: true }));
    });
    byId('plant-species').addEventListener('change', () => renderPlantDrawer());
    byId('plant-opt-spot').addEventListener('change', () => {
      if (standViewAvailable) mapRenderer.render(buildMapFrame({ mapOnly: true }));
    });
    byId('plant-queue').addEventListener('click', onPlantQueue);
    byId('plant-clear-draft').addEventListener('click', () => { state.plantDraft = null; renderAll(); });
    byId('plant-result').addEventListener('click', (event) => {
      const rm = event.target.closest('[data-planting-remove]');
      if (rm) removePlanting(rm.getAttribute('data-planting-remove'));
    });
    byId('spot-queue').addEventListener('click', onSpotQueue);
    byId('spot-clear-draft').addEventListener('click', () => { state.spotDraft = null; renderAll(); });
    byId('spot-result').addEventListener('click', (event) => {
      const rm = event.target.closest('[data-planting-remove]');
      if (rm) removePlanting(rm.getAttribute('data-planting-remove'));
    });
    byId('pj-shelter-add').addEventListener('click', onPjShelterAdd);
    byId('pj-shelter-remove').addEventListener('click', () => {
      const orderId = byId('pj-shelter-remove').getAttribute('data-pj-remove-order');
      if (orderId) removePlanting(orderId);
    });
    byId('planted-list').addEventListener('click', (event) => {
      const btn = event.target.closest('[data-pj-select]');
      if (btn) chooseJuvenile(state.areaId, btn.getAttribute('data-pj-select'));
    });
    byId('overlay-select').addEventListener('change', (event) => setOverlay(event.target.value));
    byId('crop-button').addEventListener('click', () => onCropRequest());
    byId('reread').addEventListener('click', rereadFromControls);
    byId('economy-toggle').addEventListener('click', openEconomyToggleDialog);
    byId('economy-toggle-cancel').addEventListener('click', () => {
      state.economyToggleTarget = null;
      byId('economy-toggle-dialog').close();
    });
    byId('economy-toggle-confirm').addEventListener('click', onEconomyToggleConfirmed);
    byId('economy-toggle-dialog').addEventListener('cancel', () => { state.economyToggleTarget = null; });
    byId('economy-toggle-dialog').addEventListener('close', returnFocus);
    byId('advance').addEventListener('click', () => { focusMapViewport(); onAdvance(); });
    byId('skip-review').addEventListener('click', () => onSkipReview());
    // Skip to Review / Skip N cycles confirmation: opens on Cancel; Cancel and Esc (the native cancel event) send nothing.
    byId('skip-confirm').addEventListener('click', confirmPendingSkip);
    byId('skip-cancel').addEventListener('click', cancelPendingSkip);
    byId('skip-dialog').addEventListener('cancel', cancelPendingSkip);
    byId('skip-dialog').addEventListener('close', returnFocus);
    byId('history-open').addEventListener('click', openHistoryDrawer);
    byId('history-close').addEventListener('click', () => closeHistoryDrawer(true));
    byId('history-backdrop').addEventListener('click', () => closeHistoryDrawer(true));
    byId('history-load-older').addEventListener('click', () => {
      if (state.historyNextCursor !== null && state.historyNextCursor !== undefined && !state.historyLoading) {
        loadHistoryIndex(state.historyNextCursor, true);
      }
    });
    byId('history-year-list').addEventListener('click', (event) => {
      const btn = event.target.closest('[data-history-year]');
      if (btn) loadHistoryYear(Number(btn.getAttribute('data-history-year')));
    });
    // CCF-2D-UI-REDESIGN R7/R10: a chart column opens that year; "← Overview" (and the header button) return in one action.
    byId('history-overview-btn').addEventListener('click', showHistoryOverview);
    byId('history-detail-pane').addEventListener('click', (event) => {
      if (event.target.closest('[data-history-overview]')) { showHistoryOverview(); return; }
      const hit = event.target.closest('[data-history-year]');
      if (hit) loadHistoryYear(Number(hit.getAttribute('data-history-year')));
    });
    byId('structure-refresh').addEventListener('click', refreshStructure);
    byId('notice-structure').addEventListener('click', () => {
      showPane('details');
      refreshStructure();
      byId('structure-heading').focus();
    });
    initCheckpoints(askToConfirm, () => {
      setDockCollapsed(false);
      closeHistoryDrawer(false);
      closeFloatingMenus();
      showPane('tree', { callerDraws: true });
    });
    byId('saves-open').addEventListener('click', openSaveList);
    byId('saves-close').addEventListener('click', () => byId('saves-dialog').close());
    byId('saves-dialog').addEventListener('close', () => {
      byId('load-confirm').hidden = true;
      byId('recover-confirm').hidden = true;
      state.loadSlot = null;
      state.recoverSlot = null;
      returnFocus();
    });
    byId('save-slot').addEventListener('input', updateSaveControls);
    byId('save-overwrite').addEventListener('change', updateSaveControls);
    byId('save-do').addEventListener('click', onSave);
    byId('saves-rows').addEventListener('click', (event) => {
      const load = event.target.closest('[data-load]');
      if (load) { askLoad(load.getAttribute('data-load')); return; }
      const recover = event.target.closest('[data-recover]');
      if (recover) askRecover(recover.getAttribute('data-recover'));
    });
    byId('recover-cancel').addEventListener('click', () => {
      byId('recover-confirm').hidden = true;
      state.recoverSlot = null;
      byId('save-slot').focus();
    });
    byId('recover-do').addEventListener('click', onRecoverConfirmed);
    byId('load-cancel').addEventListener('click', () => {
      byId('load-confirm').hidden = true;
      state.loadSlot = null;
      byId('save-slot').focus();
    });
    byId('load-do').addEventListener('click', onLoadConfirmed);
    byId('view-plan').addEventListener('click', () => { showPane('plan'); byId('plan-heading').focus(); });
    byId('notice-provenance').addEventListener('click', () => { showPane('details'); byId('details-heading').focus(); });
    byId('inspect-close').addEventListener('click', closeInspection);
    byId('readout-reread').addEventListener('click', rereadFromControls);
    document.documentElement.addEventListener('keydown', onKeyDown);
    // Playtest fixes 2026-12-17: Ctrl+wheel and Ctrl +/-/0 never zoom the page, so the panels keep their size at 100% and at
    // 125-150% display scaling (the Windows launcher also turns its own zoom off). The map's own wheel zoom is untouched.
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('wheel', (event) => { if (isPageZoomWheel(event)) event.preventDefault(); }, { capture: true, passive: false });
      window.addEventListener('keydown', (event) => { if (isPageZoomKey(event)) event.preventDefault(); }, { capture: true });
    }
    // Plain-node and DOM stand-in harnesses have no document listeners; the F6 pane state then simply never clears.
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('focusin', onPaneFocusIn);
      // A click ends F6 navigation even inside the same pane, where focusin may never fire.
      document.addEventListener('pointerdown', (event) => {
        paneFocusFromF6 = null;
        focusMapAfterTick = Boolean(event.target.closest?.('.comp-rows label, .field-tags button'));
      }, true);
    }
    document.documentElement.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => { spaceQueuedCompetitors = false; });
    byId('legend-hide').addEventListener('click', () => setLegendExpandedState(false, true));
    byId('legend-toggle').addEventListener('click', () => setLegendExpandedState(!state.legendExpanded, true));
    for (const id of ['side', 'legend-panel', 'history-drawer', 'explain-popover']) {
      const node = byId(id);
      if (node) {
        node.addEventListener('wheel', (event) => { event.stopPropagation(); }, { passive: true });
      }
    }
    byId('competition-content').addEventListener('change', (event) => {
      const box = event.target.closest('[data-draft]');
      // Repair 2 (R1-04): the same busy guard as the 1-5 keys; the box is drawn back as it was.
      if (box && (state.busy || state.batch || state.queueRunning)) { announce('Please wait: the Work Plan is still being updated.'); renderAll(); return; }
      if (box) tickCompetitor(box.getAttribute('data-draft'), box.checked);
    });
    byId('draft-clear').addEventListener('click', clearDraft);
    // Dismissing the Add result re-renders only that box, so the next-action highlight is moved here as well.
    byId('batch-result').addEventListener('click', (event) => { onBatchResultClick(event); refreshNextAction(); });
    byId('add-reference').addEventListener('click', onAddReference);
    byId('overlap-list').addEventListener('click', (event) => {
      const button = event.target.closest('[data-pick]');
      if (button) chooseTree(state.areaId, button.getAttribute('data-pick'), false);
    });
    byId('tree-rows').addEventListener('click', (event) => {
      const button = event.target.closest('[data-select]');
      if (button) {
        chooseTree(state.areaId, button.getAttribute('data-select'), true);
        if (!state.batch) byId('inspector-heading').focus();
      }
    });
    byId('tree-search').addEventListener('input', renderTable);
    byId('tree-search').addEventListener('keydown', exactIdKey('tree-search'));
    byId('quick-id').addEventListener('keydown', exactIdKey('quick-id'));
    byId('reason-release').addEventListener('change', renderReasonPicker);
    byId('reason').addEventListener('input', renderReasonPicker);
    byId('add-form').addEventListener('submit', onAdd);
    byId('insp-remove').addEventListener('click', () => removePending(state.areaId, selectedId()));
    byId('pending-areas').addEventListener('click', async (event) => {
      const button = event.target.closest('button');
      // A click made while another edit is saving waits its turn. It is dropped only if the woodland changed
      // or the same control is no longer offered (for example a double-click on Remove).
      if (button && state.busy) {
        const session = state.view?.sessionId;
        const same = JSON.stringify(button.dataset);
        while (state.busy) await whenIdle();
        const now = [...byId('pending-areas').querySelectorAll('button')].find(b => JSON.stringify(b.dataset) === same);
        if (state.view?.sessionId !== session || !now || now.getAttribute('aria-pressed') === 'true') return;
      }
      const dispBtn = event.target.closest('[data-disposition-value]');
      if (dispBtn) {
        onSetFellingDisposition(
          dispBtn.getAttribute('data-disposition-area'),
          dispBtn.getAttribute('data-disposition-tree'),
          dispBtn.getAttribute('data-disposition-value'));
        return;
      }
      const execBtn = event.target.closest('[data-executor-value]');
      if (execBtn) {
        onSetOrderExecutor(
          execBtn.getAttribute('data-executor-kind'),
          execBtn.getAttribute('data-executor-area'),
          execBtn.getAttribute('data-executor-target'),
          execBtn.getAttribute('data-executor-value'));
        return;
      }
      const rm = event.target.closest('[data-remove]');
      if (rm) { removePending(rm.getAttribute('data-area'), rm.getAttribute('data-remove')); return; }
      const pr = event.target.closest('[data-prune-remove]');
      if (pr) { removePrune(pr.getAttribute('data-area'), pr.getAttribute('data-prune-remove')); return; }
      const cl = event.target.closest('[data-clear-remove]');
      if (cl) { removeClear(cl.getAttribute('data-area'), cl.getAttribute('data-clear-col'), cl.getAttribute('data-clear-row')); return; }
      const shelter = event.target.closest('[data-plan-shelter]');
      if (shelter) { togglePlannedShelter(shelter.dataset.planShelter); return; }
      const pl = event.target.closest('[data-planting-remove]');
      if (pl) removePlanting(pl.getAttribute('data-planting-remove'));
    });
    byId('tree-pruning').addEventListener('click', () => {
      const box = byId('prune-box');
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: 'center' });
    });
    byId('prune-back').addEventListener('click', () => {
      byId('tree-pruning').focus({ preventScroll: true });
      byId('pane-tree').scrollTop = 0;
    });
    byId('prune-add').addEventListener('click', onPruneAdd);
    byId('prune-remove').addEventListener('click', () => removePrune(state.areaId, selectedId()));
    byId('approve').addEventListener('click', approveFromPlan);
    byId('cancel-approved').addEventListener('click', onCancelApproved);
    // The approved-plan note in the competitor list (panels/fell-draft.js): Open the Work Plan, and Edit plan (Repair 2 R1-02).
    byId('competition-content').addEventListener('click', (event) => {
      if (!event.target || typeof event.target.closest !== 'function') return;
      if (event.target.closest('[data-open-plan]')) { showPane('plan'); byId('plan-heading').focus(); }
      else if (event.target.closest('[data-edit-plan]')) editApprovedPlan();
    });
    byId('edit-approved').addEventListener('click', editApprovedPlan);
    // Wave 4: Execute carries out the approved plan directly (Approve is the confirmation; no second dialog).
    byId('execute').addEventListener('click', executeApprovedPlan);
    byId('consent-keep').addEventListener('click', () => {
      if (!state.consentWork) { byId('consent-dialog').close(); return; }
      state.opener = null;
      byId('consent-dialog').close();
      showPane('plan');
      document.querySelector('#side [data-pane-button="plan"]').focus();
    });
    byId('consent-dialog').addEventListener('cancel', event => {
      if (!state.consentSkip) return;
      event.preventDefault();
      byId('consent-keep').click();
    });
    byId('consent-execute').addEventListener('click', carryOutAndAdvance);
    byId('consent-advance').addEventListener('click', () => {
      if (state.consentSkip) return discardAndSkip(state.consentSkip);
      if (takeYearChoice()) sendAdvance(state.consentWork);
    });
    byId('consent-dialog').addEventListener('close', returnFocus);
    document.querySelector('.view-tabs').addEventListener('click', (event) => {
      const button = event.target.closest('[data-pane-button]');
      if (button) showPane(button.getAttribute('data-pane-button'));
    });
    byId('skip-trees').addEventListener('click', () => showPane('trees'));
    byId('zoom-in').addEventListener('click', () => renderMapControls(mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.ZOOM, step: 1 })));
    byId('zoom-out').addEventListener('click', () => renderMapControls(mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.ZOOM, step: -1 })));
    byId('zoom-fit').addEventListener('click', resetStandView);
    byId('pan-north').addEventListener('click', () => renderMapControls(mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.PAN, east: 0, south: -1 })));
    byId('pan-south').addEventListener('click', () => renderMapControls(mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.PAN, east: 0, south: 1 })));
    byId('pan-west').addEventListener('click', () => renderMapControls(mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.PAN, east: -1, south: 0 })));
    byId('pan-east').addEventListener('click', () => renderMapControls(mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.PAN, east: 1, south: 0 })));
    let frame = 0;
    let lastLaneCap = maxAdjacentLanes(window.innerWidth);
    const reframe = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(async () => {
        frame = 0;
        if (!state.view || !state.labels || !state.woodlandChosen) return;
        const nextLaneCap = maxAdjacentLanes(window.innerWidth);
        if (nextLaneCap !== lastLaneCap) {
          lastLaneCap = nextLaneCap;
          if (isMultiLaneStand() && !state.singleLaneMode) {
            const wanted = visibleLaneIds(allAreas(), state.areaId, false, window.innerWidth);
            const missing = wanted.some((id) => !areaView(id));
            if (missing && !state.busy && !state.lock) {
              await refreshMultiStandFrame(state.areaId, false, 'Resize the racks shown');
              return;
            }
          }
        }
        renderMinimap(showArea);
        if (standViewAvailable) mapRenderer.render(buildMapFrame({ mapOnly: true }));
        renderMapControls(mapRenderer.getCameraState());
      });
    };
    if (typeof ResizeObserver === 'function') new ResizeObserver(reframe).observe(byId('map-pane'));
    else window.addEventListener('resize', reframe);
    window.addEventListener('resize', reframe);
    requestReframe = reframe;
    const status = byId('candidate-cue').parentElement;
    if (typeof ResizeObserver === 'function') {
      // Keep lessons clear of wrapped tools without resizing the observed card in the same frame.
      const lessons = document.querySelector('.ov-left');
      new ResizeObserver(([row]) => {
        requestAnimationFrame(() => lessons.style.setProperty('--map-tools-h', row.contentRect.height + 'px'));
      }).observe(document.querySelector('.map-tool-row'));
      const observer = new ResizeObserver(() => {
        if (!status.style.translate) positionMapStatus(status);
        scheduleCandidateClearance();
      });
      for (const node of [status, ...status.children, byId('side'), byId('tutorial-dock'), byId('start-menu')]) observer.observe(node);
    }
  }

  // S0c P4 hook assignments
  hooks.clearCompetition = clearCompetition;
  hooks.askRackChoice = askRackChoice;
  hooks.competitionTag = competitionTag;
  hooks.experimentBadgeText = experimentBadgeText;
  hooks.fill = fill;
  hooks.fixed = fixed;
  // Keep the source rack and its draft intact while inspecting a preview. Only a tree whose rack is not on the map (single-rack
  // focus, or a large woodland) needs its rack shown first. Answers whether the tree is on the map now.
  hooks.focusProposal = async (areaId, id) => {
    if (!standViewAvailable) return false;
    if (areaId !== state.areaId && state.singleLaneMode && !isMultiLaneStand()) {
      state.singleLaneMode = false;
      renderAll();
    }
    if (!treeIn(areaId, id)) await showArea(areaId, { keepCamera: true });
    const tree = treeIn(areaId, id);
    if (!tree) return false;
    closeCropInspection({ quiet: true });
    // The pin sits on the tree top, so aim there, and come close enough to pick the tree out.
    renderMapControls(mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.FOCUS, areaId, xM: tree.xm, zM: tree.zm,
      elevationM: elevationOf(tree), aimAboveM: tree.heightM, spanM: 6 }));
    return true;
  };
  hooks.focusTutorialExample = (tree) => {
    if (selectAndCentreTree(tree)) showOverheadView(tree);
  };
  hooks.focusMapAfterTimeStep = focusMapViewport;
  hooks.rack1HalfCandidatesLeft = rack1HalfCandidatesLeft;
  hooks.label = label;
  hooks.loadHistoryIndex = loadHistoryIndex;
  hooks.reconcileDrafts = reconcileDrafts;
  hooks.refreshCompetition = refreshCompetition;
  hooks.cancelChooseTreeCoalesce = cancelChooseTreeCoalesce;
  hooks.renderTreeDetailsOnly = renderTreeDetailsOnly;
  hooks.renderLateData = renderLateData;
  hooks.refreshReviewPreview = refreshReviewPreview;
  hooks.refreshStructure = refreshStructure;
  hooks.renderAll = renderAll;
  hooks.renderPruneGate = renderPruneGate;
  hooks.renderSkipSummary = renderSkipSummary;
  hooks.reread = rereadFromControls;
  hooks.toggleDraft = toggleDraft;
  hooks.workTotals = workTotals;
  hooks.expandInspector = expandInspector;
  hooks.flushDirtyPane = flushDirtyPane;
  hooks.flushTutorialPanels = flushTutorialPanels;
  hooks.syncTutorialDock = syncTutorialDock;
  hooks.walkView = mapRenderer.walkView;
  hooks.restoreWalkView = view => {
    if (!view) return;
    mapRenderer.restoreWalkView(view);
    state.overheadView = view.overhead;
    renderOverheadButton();
    renderMapControls(mapRenderer.getCameraState());
  };
  const startOpeningWalk = initWalk(() => {
    // A reload during a walk resumes the live session under the modal.
    byId('intro-screen').close();
    closeStartMenu(false);
    state.woodlandChosen = true;
    return scenarioOneMenuState().mode === 'start';
  }, scenarioWalkStage, showArea, scenarioWalkLesson);
  backdrop = wireBackdrop(mapRenderer, allAreas);
  initSymbolArt();
  initExplainPopover();
  wire();
  watchNullText();
  // The first paint already shows the loading screen (multi.html); take it over before anything else can run.
  showLoadingFor('startup', 'Loading the simulator…');
  window.setTimeout(() => { startupPending = false; }, STARTUP_LOADING_LIMIT_MS);
  initIntro();
  initTutorial();
  // Newsreader + Figtree for the whole workspace (intro/intro.js shares one cached load). Not awaited: the page is usable in
  // the fallback system fonts at once, and stays so if a face fails to load.
  ensureBundledFonts();
  // Overlap base pack fetches with the opening stand read (the 2.5D woodland mounts behind the intro/start screen).
  prefetchBasePacks();
  // Ask whether a survey inspection is open only after the boot read, so the stand/view boot order is unchanged.
  readOpeningWoodland().finally(() => { startupPending = false; openingReadSettled(); }).then(restoreInspection)
    .finally(() => { woodlandBeforeReload = null; }).then(() => hooks.checkWalk());
