// S0c provenance: map/contract.js [L3] — map renderer contract (SPEC-multi-2d-s0-seam-extraction-V1 §7.3, extended by SPEC-multi-2d-renderer-seam-v1-V1)
/**
 * Renderer-neutral map contract. Renderers draw the frame they are given and emit normalised intents;
 * they compute zero forestry, ecology, spacing, canopy, light or economy values (D-020).
 *
 * @typedef {{defaultM: number, readOnly: true}} MapElevationConvention
 * @typedef {{kind: 'tree'|'juvenile'|'cell'|null, areaId: string|null, id: string|null}} MapSelection
 * @typedef {{zoom: number, centre: {u: number, v: number}|null}} MapCameraSnapshot
 * @typedef {{
 *   view: object|null,
 *   scenes: Record<string, Array<object>>,
 *   stage4: object|null,
 *   ecology: object|null,
 *   standOverview: object|null,
 *   areaId: string|null,
 *   singleLaneMode: boolean,
 *   mapMode: 'tree'|'cell'|'plant'|'spot',
 *   lens: string,
 *   overlay: 'off'|'light'|'undergrowth'|'seedlings',
 *   selection: MapSelection,
 *   competition: object|null,
 *   draftIds: Array<string>,
 *   referenceId: string|null,
 *   lock: object|null,
 *   camera: MapCameraSnapshot,
 *   legendExpanded: boolean,
 *   plantDraft: object|null,
 *   spotDraft: object|null,
 *   cellDetail: object|null,
 *   tutorialRingWhileSelecting: boolean,
 *   tutorialHalo: {areaId: string, treeId: string}|null,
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
 * @typedef {MapPointClickIntent|MapJuvenilePickIntent|MapRankToggleIntent} MapIntent
 * @typedef {{kind: 'fit'}|{kind: 'zoom', step: number, anchor?: {u: number, v: number}|null}|{kind: 'pan', east: number, south: number}|{kind: 'sync'}} MapCameraCommand
 * @typedef {{
 *   zoom: number,
 *   isFit: boolean,
 *   canZoomIn: boolean,
 *   canZoomOut: boolean,
 *   canPanNorth: boolean,
 *   canPanSouth: boolean,
 *   canPanWest: boolean,
 *   canPanEast: boolean
 * }} MapCameraState
 * @typedef {{onIntent?: (intent: MapIntent) => void}} MapRendererDeps
 * @typedef {object} MapRenderer
 * @property {(container?: Element|null, deps?: MapRendererDeps) => void} mount
 * @property {(frame?: MapFrame) => void} render
 * @property {(selection: MapSelection, options?: {redraw?: boolean}) => void} setSelection
 * @property {(areaId: string, options?: {redraw?: boolean}) => boolean} focusArea
 * @property {() => void} destroy
 * @property {(clientX: number, clientY: number, target?: Element|null) => MapHitPoint|null} hitTestClientPoint
 * @property {(command: MapCameraCommand) => MapCameraState} setCamera
 * @property {() => MapCameraState} getCameraState
 * @property {(expanded: boolean, moveFocus?: boolean) => void} setLegendExpanded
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
});

const VALID_INTENT_KINDS = new Set(Object.values(MAP_INTENT_KINDS));

export const MAP_CAMERA_COMMANDS = Object.freeze({
  FIT: 'fit',
  ZOOM: 'zoom',
  PAN: 'pan',
  SYNC: 'sync',
});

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
export function createMapFrame(stateSlice, options) {
  const s = stateSlice || {};
  const areaId = s.areaId || null;
  const juvenile = s.selectedJuvenile && s.selectedJuvenile.areaId === areaId ? s.selectedJuvenile : null;
  const selectedTreeId = areaId && s.selected ? s.selected[areaId] || null : null;
  const selection = juvenile
    ? createMapSelection('juvenile', juvenile.areaId, juvenile.juvenileId)
    : selectedTreeId
      ? createMapSelection('tree', areaId, selectedTreeId)
      : createMapSelection(null, areaId, null);
  const draft = areaId && s.drafts && s.drafts[areaId] ? s.drafts[areaId] : null;
  return Object.freeze({
    view: s.view || null,
    scenes: s.scenes || {},
    stage4: s.stage4 || null,
    ecology: s.ecology || null,
    standOverview: s.standOverview || null,
    areaId,
    singleLaneMode: Boolean(s.singleLaneMode),
    mapMode: s.mapMode || 'tree',
    lens: s.lens || 'woodland',
    overlay: s.overlay || 'off',
    selection,
    competition: s.competition || null,
    draftIds: draft && Array.isArray(draft.ids) ? draft.ids.slice() : [],
    referenceId: draft && draft.ref ? draft.ref : null,
    lock: s.lock || null,
    camera: Object.freeze({
      zoom: typeof s.zoom === 'number' ? s.zoom : 1,
      centre: s.centre ? Object.freeze({ u: s.centre.u, v: s.centre.v }) : null,
    }),
    legendExpanded: Boolean(s.legendExpanded),
    plantDraft: s.plantDraft || null,
    spotDraft: s.spotDraft || null,
    cellDetail: s.cellDetail || null,
    tutorialRingWhileSelecting: Boolean(s.tutorialRingWhileSelecting),
    tutorialHalo: s.tutorialHalo || null,
    elevationConvention: ELEVATION_CONVENTION,
    mapOnly: Boolean(options && options.mapOnly),
  });
}

/** @returns {MapIntent} */
export function createMapIntent(kind, payload) {
  if (!VALID_INTENT_KINDS.has(kind)) {
    throw new TypeError('Unknown MapIntent kind: ' + String(kind));
  }
  const p = payload || {};
  if (kind === MAP_INTENT_KINDS.POINT_CLICK) {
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
  if (kind === MAP_INTENT_KINDS.JUVENILE_PICK) {
    return Object.freeze({
      kind,
      areaId: String(p.areaId || ''),
      juvenileId: String(p.juvenileId || ''),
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
  if (intent.kind === MAP_INTENT_KINDS.POINT_CLICK) {
    if (!intent.areaId || !Number.isFinite(intent.u) || !Number.isFinite(intent.v) ||
      !Number.isFinite(intent.xM) || !Number.isFinite(intent.zM) || !Number.isFinite(intent.elevationM)) {
      throw new TypeError('point-click MapIntent requires areaId and finite u, v, xM, zM, elevationM');
    }
  } else if (intent.kind === MAP_INTENT_KINDS.JUVENILE_PICK) {
    if (!intent.areaId || !intent.juvenileId) {
      throw new TypeError('juvenile-pick MapIntent requires areaId and juvenileId');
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
