// S0c provenance: map/contract.js [L3] — map renderer contract (SPEC-multi-2d-s0-seam-extraction-V1 §7.3, extended by SPEC-multi-2d-renderer-seam-v1-V1)
/**
 * Renderer-neutral map contract. Renderers draw strictly from the read-only MapFrame they are given
 * and emit normalised intents; they never import store.js, never mutate shared state, and compute
 * zero forestry, ecology, spacing, canopy, light or economy values (D-020).
 *
 * @typedef {{defaultM: number, readOnly: true}} MapElevationConvention
 * @typedef {{kind: 'tree'|'juvenile'|'cell'|null, areaId: string|null, id: string|null}} MapSelection
 * @typedef {{zoom: number, centre: {u: number, v: number}|null, zoomSteps: ReadonlyArray<number>}} MapCameraSnapshot
 * @typedef {{
 *   treeId: string,
 *   u: number,
 *   v: number,
 *   radiusM: number,
 *   status: string,
 *   isCrop: boolean,
 *   paintOrder: number,
 *   speciesId: string,
 *   prunePlanState: string|null,
 *   standsAsSnag: boolean,
 *   lifeKey: string,
 *   decayStageIndex: number,
 *   decayStage: string|null,
 *   stemDiameterM: number|null,
 *   heightM: number|null
 * }} MapTreeItemFrame
 *
 * CCF-2D-UI-REDESIGN (spec multi-2d-ui-redesign-v1 R14/R15), read-only dimensional fields:
 *   stemDiameterM  recorded DBH of a felled or naturally dead tree in metres (dbhCm / 100, display unit conversion only);
 *                  null for living trees or when the tree's record is not loaded. Felled stumps and standing snags are drawn
 *                  at this stem size; a snag's branch footprint is renderer symbology, never the former crown radius.
 *   heightM        recorded height of the tree in metres (living or dead; for a dead tree its last recorded height), or
 *                  null. The SVG renderer does not read it; the 2.5D Stand View sizes every tree from it.
 *   The 2.5D Stand View also reads xM, zM, elevationM, dbhCm, crownBaseM and lifeState on items, and xM, zM, dbhCm, heightM
 *   and elevationM on deadwood logs (all recorded values passed through; no forestry rule applied).
 * @typedef {{
 *   deadwoodId: string,
 *   u: number,
 *   v: number,
 *   stemDiameterM: number|null,
 *   lengthM: number|null,
 *   lengthSource: 'height-proxy',
 *   speciesId: string,
 *   decayStageIndex: number,
 *   decayStage: string|null,
 *   windBearing: number|null,
 *   title: string
 * }} MapDeadwoodLogFrame
 *   lengthM is the recorded pre-fall height used as a disclosed proxy for the fallen stem's length (no log length is
 *   recorded); lengthSource says so. Logs without both values fall back to the schematic log symbol.
 * @typedef {{
 *   areaId: string,
 *   name: string,
 *   rackName: string,
 *   areaM2Exact: number,
 *   areaHa: number,
 *   livingCount: number,
 *   extent: {minXM: number, minZM: number, sideM: number},
 *   polygon: ReadonlyArray<{xm: number, zm: number}>,
 *   items: ReadonlyArray<MapTreeItemFrame>,
 *   groundElevations: ReadonlyArray<{centreU: number, centreV: number, elevationM: number}>,
 *   overlayCells: ReadonlyArray<object>,
 *   clearCells: ReadonlyArray<object>,
 *   customMoistureCells: ReadonlyArray<object>,
 *   moistureSite: object|null,
 *   spotPatches: ReadonlyArray<object>,
 *   spotOrders: ReadonlyArray<object>,
 *   deadwoodLogs: ReadonlyArray<MapDeadwoodLogFrame>,
 *   planted: ReadonlyArray<object>,
 *   pineRecruits: ReadonlyArray<object>,
 *   nativeRecruits: ReadonlyArray<object>,
 *   shelters: ReadonlyArray<object>,
 *   plantingOrders: ReadonlyArray<object>
 * }} MapAreaFrame
 * @typedef {{
 *   lensId: string,
 *   lensLabel: string,
 *   compactKeys: ReadonlyArray<string>,
 *   deadwood: {standingLabel: string, fallenLabel: string}|null,
 *   hasPine: boolean,
 *   hasPineRecruits: boolean,
 *   dryRidgeMoistSlopeLabel: string|null,
 *   hasBirch: boolean,
 *   hasAlder: boolean,
 *   hasNativeRecruits: boolean,
 *   wetValleySlopeLabel: string|null,
 *   customMoistureClasses: ReadonlyArray<string>
 * }} MapLegendFrame
 * @typedef {{
 *   sceneRevision: number,
 *   ecologicalYear: number|null,
 *   totalAreaCount: number,
 *   knownAreaIds: ReadonlyArray<string>,
 *   useMultiLaneLayout: boolean,
 *   areaId: string|null,
 *   activeArea: MapAreaFrame|null,
 *   visibleAreas: ReadonlyArray<MapAreaFrame>,
 *   singleLaneMode: boolean,
 *   mapMode: 'tree'|'cell'|'plant'|'spot',
 *   lens: string,
 *   overlay: 'off'|'light'|'undergrowth'|'seedlings',
 *   selection: MapSelection,
 *   competition: {targetTreeId: string, topFive: ReadonlyArray<{treeId: string, blockedReason: string|null}>}|null,
 *   draftIds: ReadonlyArray<string>,
 *   referenceId: string|null,
 *   locked: boolean,
 *   camera: MapCameraSnapshot,
 *   cameraAnchor: {u: number, v: number}|null,
 *   legendExpanded: boolean,
 *   legend: MapLegendFrame|null,
 *   lightRamp: ReadonlyArray<{value: number, colour: string, opacity: string|number}>,
 *   seedlingsOverlayNote: string,
 *   mapStatusText: string,
 *   spotPreviewRadiusM: number,
 *   plantDraft: {areaId: string, u: number, v: number, wantSpot: boolean, wantShelter: boolean}|null,
 *   spotDraft: {areaId: string, u: number, v: number}|null,
 *   cellDetail: {areaId: string, polygon: ReadonlyArray<{u: number, v: number}>}|null,
 *   tutorialRingWhileSelecting: boolean,
 *   tutorialHalo: {areaId: string, treeId: string}|null,
 *   candidateHalos: {crop: ReadonlyArray<{areaId: string, treeId: string}>, habitat: ReadonlyArray<{areaId: string, treeId: string}>},
 *   elevationConvention: MapElevationConvention,
 *   mapOnly: boolean
 * }} MapFrame
 * @typedef {{
 *   areaId: string,
 *   u: number,
 *   v: number,
 *   xM: number,
 *   zM: number,
 *   elevationM: number,
 *   juvenileId: string|null,
 *   juvenileAreaId: string|null
 * }} MapHitPoint
 * @typedef {{kind: 'point-click', areaId: string, u: number, v: number, xM: number, zM: number, elevationM: number}} MapPointClickIntent
 * @typedef {{kind: 'juvenile-pick', areaId: string, juvenileId: string}} MapJuvenilePickIntent
 * @typedef {{kind: 'rank-toggle', areaId: string|null, treeId: string, rank: number, pressed: boolean, disabled: boolean}} MapRankToggleIntent
 * @typedef {{kind: 'camera-change', zoom: number, centre: {u: number, v: number}|null}} MapCameraChangeIntent
 * @typedef {MapPointClickIntent|MapJuvenilePickIntent|MapRankToggleIntent|MapCameraChangeIntent} MapIntent
 * @typedef {{kind: 'fit'}|{kind: 'zoom', step: number, anchor?: {u: number, v: number}|null}|{kind: 'pan', east: number, south: number}|{kind: 'sync'}|{kind: 'set', zoom: number, centre: {u: number, v: number}|null}} MapCameraCommand
 * @typedef {{
 *   zoom: number,
 *   centre: {u: number, v: number}|null,
 *   isFit: boolean,
 *   canZoomIn: boolean,
 *   canZoomOut: boolean,
 *   canPanNorth: boolean,
 *   canPanSouth: boolean,
 *   canPanWest: boolean,
 *   canPanEast: boolean
 * }} MapCameraState
 * @typedef {{onIntent?: (intent: MapIntent) => void, initialFrame?: MapFrame}} MapRendererDeps
 * @typedef {object} MapRenderer
 * @property {(container?: Element|null, deps?: MapRendererDeps) => void} mount
 * @property {(frame?: MapFrame) => void} render
 * @property {(selection: MapSelection, options?: {redraw?: boolean}) => void} setSelection
 * @property {(areaId: string, options?: {redraw?: boolean}) => boolean} focusArea
 * @property {() => void} destroy
 * @property {(clientX: number, clientY: number, target?: Element|null) => MapHitPoint|null} hitTestClientPoint
 * @property {(command: MapCameraCommand) => MapCameraState} setCamera
 * @property {() => MapCameraState} getCameraState
 * @property {(expanded: boolean, moveFocus?: boolean) => number} setLegendExpanded
 */

export const MAP_RENDERER_METHODS = Object.freeze([
  'mount',
  'render',
  'setSelection',
  'focusArea',
  'destroy',
  'hitTestClientPoint',
  'setCamera',
  'getCameraState',
  'setLegendExpanded',
]);

export const MAP_INTENT_KINDS = Object.freeze({
  POINT_CLICK: 'point-click',
  JUVENILE_PICK: 'juvenile-pick',
  RANK_TOGGLE: 'rank-toggle',
  CAMERA_CHANGE: 'camera-change',
  SELECT_TREE: 'select-tree',
  PROPOSE_GROUND_POINT: 'propose-ground-point',
  FOCUS_AREA: 'focus-area',
});

const VALID_INTENT_KINDS = new Set(Object.values(MAP_INTENT_KINDS));

export const MAP_CAMERA_COMMANDS = Object.freeze({
  FIT: 'fit',
  ZOOM: 'zoom',
  PAN: 'pan',
  SYNC: 'sync',
  SET: 'set',
  // UI & map controls. focus: {kind, areaId, u, v, xM, zM, elevationM} centres the view on one recorded tree position
  // without changing the view angle. overhead: {kind, on} tilts a 3D view between its angled default and straight down
  // (a top-down renderer has nothing to tilt and only reports its state). Both are camera-only: no selection or state.
  FOCUS: 'focus',
  OVERHEAD: 'overhead',
});

// Halo entries of one candidate list, frozen for the renderers (engine candidates, never re-derived by a renderer).
function freezeHaloList(list) {
  return Object.freeze((Array.isArray(list) ? list : [])
    .filter((c) => c && c.areaId && c.treeId)
    .map((c) => Object.freeze({ areaId: String(c.areaId), treeId: String(c.treeId) })));
}

export const DEFAULT_ELEVATION_M = 0;

export const ELEVATION_CONVENTION = Object.freeze({
  defaultM: DEFAULT_ELEVATION_M,
  readOnly: true,
});

/** Read-only ground elevation convention: absent or non-finite values default to 0.0 m (flat woodland). */
export function elevationOf(record) {
  const value = record && typeof record === 'object' ? record.elevationM : undefined;
  return typeof value === 'number' && Number.isFinite(value) ? value : DEFAULT_ELEVATION_M;
}

/** @returns {MapSelection} */
export function createMapSelection(kind, areaId, id) {
  const normalizedKind = kind === 'tree' || kind === 'juvenile' || kind === 'cell' ? kind : null;
  return Object.freeze({
    kind: normalizedKind,
    areaId: areaId || null,
    id: id || null,
  });
}

/** @returns {MapFrame} */
export function createMapFrame(frameData, options) {
  const f = frameData || {};
  const areaId = f.areaId || null;
  const rawSelection = f.selection && typeof f.selection === 'object'
    ? f.selection
    : createMapSelection(null, areaId, null);
  const selection = createMapSelection(rawSelection.kind, rawSelection.areaId || areaId, rawSelection.id);
  const visibleAreas = Array.isArray(f.visibleAreas) ? Object.freeze(f.visibleAreas.slice()) : Object.freeze([]);
  const activeArea = f.activeArea || (areaId ? visibleAreas.find((a) => a.areaId === areaId) || null : null);
  const rawCamera = f.camera && typeof f.camera === 'object' ? f.camera : {};
  const zoomSteps = Array.isArray(rawCamera.zoomSteps) && rawCamera.zoomSteps.length > 0
    ? Object.freeze(rawCamera.zoomSteps.slice())
    : Object.freeze([1]);
  const centre = rawCamera.centre && Number.isFinite(rawCamera.centre.u) && Number.isFinite(rawCamera.centre.v)
    ? Object.freeze({ u: Number(rawCamera.centre.u), v: Number(rawCamera.centre.v) })
    : null;
  const cameraAnchor = f.cameraAnchor && Number.isFinite(f.cameraAnchor.u) && Number.isFinite(f.cameraAnchor.v)
    ? Object.freeze({ u: Number(f.cameraAnchor.u), v: Number(f.cameraAnchor.v) })
    : null;
  return Object.freeze({
    sceneRevision: Number.isFinite(f.sceneRevision) ? f.sceneRevision : 0,
    ecologicalYear: f.ecologicalYear ?? null,
    totalAreaCount: Number.isFinite(f.totalAreaCount) ? f.totalAreaCount : visibleAreas.length,
    knownAreaIds: Array.isArray(f.knownAreaIds)
      ? Object.freeze(f.knownAreaIds.slice())
      : Object.freeze(visibleAreas.map((a) => a.areaId)),
    useMultiLaneLayout: Boolean(f.useMultiLaneLayout),
    areaId,
    activeArea,
    visibleAreas,
    singleLaneMode: Boolean(f.singleLaneMode),
    mapMode: f.mapMode || 'tree',
    lens: f.lens || 'woodland',
    overlay: f.overlay || 'off',
    selection,
    competition: f.competition || null,
    draftIds: Array.isArray(f.draftIds) ? Object.freeze(f.draftIds.slice()) : Object.freeze([]),
    referenceId: f.referenceId || null,
    locked: Boolean(f.locked),
    camera: Object.freeze({
      zoom: typeof rawCamera.zoom === 'number' && Number.isFinite(rawCamera.zoom) ? rawCamera.zoom : zoomSteps[0],
      centre,
      zoomSteps,
    }),
    cameraAnchor,
    legendExpanded: Boolean(f.legendExpanded),
    legend: f.legend || null,
    lightRamp: Array.isArray(f.lightRamp) ? Object.freeze(f.lightRamp.slice()) : Object.freeze([]),
    seedlingsOverlayNote: typeof f.seedlingsOverlayNote === 'string' ? f.seedlingsOverlayNote : '',
    mapStatusText: typeof f.mapStatusText === 'string' ? f.mapStatusText : '',
    spotPreviewRadiusM: typeof f.spotPreviewRadiusM === 'number' && Number.isFinite(f.spotPreviewRadiusM)
      ? f.spotPreviewRadiusM
      : Math.sqrt(1 / Math.PI),
    plantDraft: f.plantDraft ? Object.freeze({ ...f.plantDraft }) : null,
    spotDraft: f.spotDraft ? Object.freeze({ ...f.spotDraft }) : null,
    cellDetail: f.cellDetail ? Object.freeze({ ...f.cellDetail }) : null,
    tutorialRingWhileSelecting: Boolean(f.tutorialRingWhileSelecting),
    tutorialHalo: f.tutorialHalo ? Object.freeze({ areaId: f.tutorialHalo.areaId, treeId: f.tutorialHalo.treeId }) : null,
    candidateHalos: Object.freeze({
      crop: freezeHaloList(f.candidateHalos && f.candidateHalos.crop),
      habitat: freezeHaloList(f.candidateHalos && f.candidateHalos.habitat),
    }),
    elevationConvention: ELEVATION_CONVENTION,
    mapOnly: Boolean((options && options.mapOnly) || f.mapOnly),
  });
}

/** @returns {MapIntent} */
export function createMapIntent(kind, payload) {
  if (!VALID_INTENT_KINDS.has(kind)) {
    throw new TypeError('Unknown MapIntent kind: ' + String(kind));
  }
  const p = payload || {};
  if (kind === MAP_INTENT_KINDS.POINT_CLICK || kind === MAP_INTENT_KINDS.PROPOSE_GROUND_POINT) {
    return Object.freeze({
      kind,
      areaId: String(p.areaId || ''),
      u: Number(p.u),
      v: Number(p.v),
      xM: Number(p.xM),
      zM: Number(p.zM),
      elevationM: elevationOf(p),
    });
  }
  if (kind === MAP_INTENT_KINDS.SELECT_TREE) {
    return Object.freeze({
      kind,
      areaId: String(p.areaId || ''),
      treeId: String(p.treeId || ''),
      u: Number(p.u),
      v: Number(p.v),
      xM: Number(p.xM),
      zM: Number(p.zM),
      elevationM: elevationOf(p),
    });
  }
  if (kind === MAP_INTENT_KINDS.FOCUS_AREA) {
    return Object.freeze({
      kind,
      areaId: String(p.areaId || ''),
    });
  }
  if (kind === MAP_INTENT_KINDS.JUVENILE_PICK) {
    return Object.freeze({
      kind,
      areaId: String(p.areaId || ''),
      juvenileId: String(p.juvenileId || ''),
    });
  }
  if (kind === MAP_INTENT_KINDS.CAMERA_CHANGE) {
    const c = p.centre && typeof p.centre === 'object'
      ? Object.freeze({ u: Number(p.centre.u), v: Number(p.centre.v) })
      : null;
    return Object.freeze({
      kind,
      zoom: Number(p.zoom),
      centre: c,
    });
  }
  return Object.freeze({
    kind,
    areaId: p.areaId ? String(p.areaId) : null,
    treeId: String(p.treeId || ''),
    rank: Number(p.rank || 0),
    pressed: Boolean(p.pressed),
    disabled: Boolean(p.disabled),
  });
}

/** @param {unknown} intent @returns {MapIntent} @throws {TypeError} when malformed. */
export function assertMapIntent(intent) {
  if (!intent || typeof intent !== 'object' || !VALID_INTENT_KINDS.has(intent.kind)) {
    throw new TypeError('MapIntent must be an object with a known kind');
  }
  if (intent.kind === MAP_INTENT_KINDS.POINT_CLICK || intent.kind === MAP_INTENT_KINDS.PROPOSE_GROUND_POINT) {
    if (!intent.areaId || !Number.isFinite(intent.u) || !Number.isFinite(intent.v) ||
      !Number.isFinite(intent.xM) || !Number.isFinite(intent.zM) || !Number.isFinite(intent.elevationM)) {
      throw new TypeError(intent.kind + ' MapIntent requires areaId and finite u, v, xM, zM, elevationM');
    }
  } else if (intent.kind === MAP_INTENT_KINDS.SELECT_TREE) {
    if (!intent.areaId || !intent.treeId || !Number.isFinite(intent.u) || !Number.isFinite(intent.v) ||
      !Number.isFinite(intent.xM) || !Number.isFinite(intent.zM) || !Number.isFinite(intent.elevationM)) {
      throw new TypeError('select-tree MapIntent requires areaId, treeId, and finite u, v, xM, zM, elevationM');
    }
  } else if (intent.kind === MAP_INTENT_KINDS.FOCUS_AREA) {
    if (!intent.areaId) {
      throw new TypeError('focus-area MapIntent requires areaId');
    }
  } else if (intent.kind === MAP_INTENT_KINDS.JUVENILE_PICK) {
    if (!intent.areaId || !intent.juvenileId) {
      throw new TypeError('juvenile-pick MapIntent requires areaId and juvenileId');
    }
  } else if (intent.kind === MAP_INTENT_KINDS.CAMERA_CHANGE) {
    if (!Number.isFinite(intent.zoom) || intent.zoom <= 0 ||
      (intent.centre !== null && (!intent.centre || !Number.isFinite(intent.centre.u) || !Number.isFinite(intent.centre.v)))) {
      throw new TypeError('camera-change MapIntent requires positive finite zoom and null or finite { u, v } centre');
    }
  } else if (intent.kind === MAP_INTENT_KINDS.RANK_TOGGLE) {
    if (!intent.treeId) {
      throw new TypeError('rank-toggle MapIntent requires treeId');
    }
  }
  return intent;
}

/** @param {unknown} candidate @returns {MapRenderer} @throws {TypeError} when a method is missing. */
export function assertMapRenderer(candidate) {
  if (!candidate || (typeof candidate !== 'object' && typeof candidate !== 'function')) {
    throw new TypeError('MapRenderer candidate must be a non-null object');
  }
  for (const method of MAP_RENDERER_METHODS) {
    if (typeof candidate[method] !== 'function') {
      throw new TypeError('MapRenderer missing required method: ' + method);
    }
  }
  return candidate;
}
