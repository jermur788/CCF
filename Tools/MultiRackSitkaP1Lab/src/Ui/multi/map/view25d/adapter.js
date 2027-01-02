// Angled 2.5D Stand View adapter (Three.js WebGL2, SPEC-multi-2d-functional-25d-v1-V1).
// Implements the exact 9-method MapRenderer contract in ../contract.js, consumes frozen MapFrame,
// emits neutral MapIntent (select-tree, juvenile-pick, propose-ground-point, focus-area), and imports
// nothing from store.js or api.js. Optional mount option onQuickMark({ action: 'crop', areaId, treeId }) receives a
// stationary right click on the already-selected tree; the page decides and runs the real command. The middle-button Pending
// Fell quick mark was removed (playtest 2026-12-07): the middle button does nothing on the 2.5D canvas.
// Camera (strategy-game style): left-drag pans, right-drag orbits, wheel zooms, WASD / arrow keys glide camera-relative.
import { Box3, Color, DirectionalLight, Float32BufferAttribute, Frustum, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, MOUSE, Matrix3, Matrix4, OrthographicCamera, PCFShadowMap, Raycaster, Scene, Spherical, Vector2, Vector3, WebGLRenderer } from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { COMPETITOR_COLOURS, DEFAULT_ELEVATION_M, MAP_CAMERA_COMMANDS, MAP_INTENT_KINDS, createMapIntent, elevationOf } from '../contract.js';
import { BASE_STAND_PACKS, broadleafFormKey, buildHedgerowBankLayer, buildHedgerowTreesLayer, buildStandScene, createSharedPrimitives, OVERHEAD_CLEARANCE_M, prepareStandPack, standPacks, mapUVFromWorld, sceneZFromWorldZ, worldZFromSceneZ } from './geometry.js';
import { cancelPack, hasPack, packFailure } from './packs.js';
import { BANK_DRAW_OPTIONS, SURROUND_MIST, SURROUND_PALETTE, buildSurroundLayer, createSurroundAssets, deriveSurroundLayout, normaliseSurroundAnchors, surroundBaseHeightFromAreaBounds, surroundLayoutKey } from './surround.js';
import { fieldTag } from '../map-key.js';
import { competitorToggleFor } from './competitor-badges.js';
import { overlaySceneKey } from './overlays/registry.js';
import { TERRAIN_CONTOURS_FLAT_TITLE } from './terrain.js';
import { DEFAULT_GHOST_STRENGTH, DEFAULT_VIEW_MODE, GHOST_OPACITY, INSPECTION_DISPLAY, applyCameraStep, blockingTreeIds, cameraKeyStep, createInspectionLayer, createMaterialFader, createStandTreeHider, easeInOutCubic, flightPose, inspectionFraming, keyGlideAzimuth, returnDurationMs, shortestAngleDelta } from './turntable.js';
import { DEFAULT_BLOW_UP, DEFAULT_LIGHT_MODE, DEFAULT_TAG_MODE, LIGHT_MODES, TAG_LAYOUT, TAG_MODES, createBadgeShifter, createInspectStandOverlay, inspectStandInputsOf, inspectStandKeyAction, nearestTreeAt } from './turntable.js';

// A tree hit counts as hidden by the terrain only when the ground is clearly in front of it (trunk bases sit on the ground).
const TERRAIN_PICK_OCCLUSION_M = 0.05;

const DEFAULT_POLAR_RAD = (40 * Math.PI) / 180; // ~40 deg off vertical (within 35-45 deg requirement)
const DEFAULT_AZIMUTH_RAD = (22 * Math.PI) / 180;
const MIN_POLAR_RAD = 0.08;
// Overhead snap (O): OrbitControls gimbal-locks at a polar angle of exactly 0, so "straight down" is this tiny angle off
// vertical (0.006 deg). The azimuth is kept, so the screen orientation (camera up projected on the ground) does not flip.
const OVERHEAD_POLAR_RAD = 1e-4;
const SNAP_DURATION_MS = 420;
const MAX_POLAR_RAD = Math.PI * 0.44; // ~79 deg off vertical; never clips underground
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 8.0;
export const DRAG_THRESHOLD_PX = 5; // left button: a press that travels further than this is a pan, never a pick
// Quick mark on the selected tree: only the right button (2) toggles Crop Tree. The middle-button (1) Pending Fell toggle was
// removed on purpose (playtest 2026-12-07) so the mouse maps cleanly onto the camera; there is no 'fell' action here.
export const QUICK_MARK_ACTIONS = Object.freeze({ 2: 'crop' });
// A right press gets a slightly wider click allowance than the left button, because a physical right click drifts a little.
// Travel is the furthest excursion from the press point, so a right drag of more than 6 px only orbits and never marks.
// Time-safety pass (2026-12-10): tightened from 10 px to 6 px so a short right-drag rotation can never toggle a Crop Tree.
// Trade-off: the recorded real right clicks that drifted 7-9 px (tests/view25d-management-graphics QM-U02) now orbit instead.
// Owner decision (2026-12-10), after independent review: keep 6 px. Real click drift and short right-drags overlap, so no
// pixel gate can separate them; the owner chose "a drag never marks" over "every drifting click marks". The recorded
// 7.8-8.1 px boundary fixtures in QM-U02 are deliberately classed as drags now. Do not raise this without a new decision.
export const QUICK_MARK_TRAVEL_PX = 6;
// A middle press never moves the camera (CAMERA_MOUSE_BUTTONS.MIDDLE does nothing), so its click allowance can be generous:
// pressing the wheel button often nudges the mouse a few pixels (and rolls a notch, which onWheelDuringPress swallows).
export const MIDDLE_CLICK_TRAVEL_PX = 14;

// OrbitControls button mapping. Left = pan across the ground, right = orbit around the target, middle = nothing (-1 is
// OrbitControls' own "no action": no dolly, no pan, no rotate). The wheel zooms (enableZoom).
export const NO_MOUSE_ACTION = -1;
export const CAMERA_MOUSE_BUTTONS = Object.freeze({ LEFT: MOUSE.PAN, MIDDLE: NO_MOUSE_ACTION, RIGHT: MOUSE.ROTATE });

// Canvas press bookkeeping, kept free of DOM and Three.js so Node tests can replay real browser event sequences.
// down() starts a press for the left or right button (middle and others are ignored), move() records the furthest travel,
// up() ends it and says what it was, cancel() forgets it. Only the press's own button can finish it as a click or drag;
// the last button of a chord coming up (event.buttons === 0) still ends the press, with kind 'released' and no action,
// so a reversed-release chord cannot leave a stale press behind (which kept the cursor on grab).
export function createPressTracker() {
  let press = null;
  return {
    get active() { return press; },
    down(event) {
      if (event.button !== 0 && !QUICK_MARK_ACTIONS[event.button]) return null;
      press = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, button: event.button, maxTravelPx: 0 };
      return press;
    },
    move(event) {
      if (press && event.pointerId === press.pointerId) {
        press.maxTravelPx = Math.max(press.maxTravelPx, Math.hypot(event.clientX - press.x, event.clientY - press.y));
      }
    },
    up(event) {
      if (!press) return { kind: 'none' };
      if (event.button !== press.button) {
        if (event.buttons !== 0) return { kind: 'none' };
        press = null;
        return { kind: 'released' };
      }
      const p = press;
      press = null;
      const endPx = Math.hypot(event.clientX - p.x, event.clientY - p.y);
      // Both buttons use the furthest excursion from the press point: left drags pan now, so a pan that wanders out and back
      // must not end as a pick. Left allows DRAG_THRESHOLD_PX (5 px), right QUICK_MARK_TRAVEL_PX (6 px).
      const travelPx = Math.max(p.maxTravelPx, endPx);
      const limit = p.button === 0 ? DRAG_THRESHOLD_PX : QUICK_MARK_TRAVEL_PX;
      return { kind: travelPx > limit ? 'drag' : 'click', button: p.button, travelPx };
    },
    cancel() { press = null; },
  };
}

// ---- Keyboard camera panning (pure helpers, unit-tested in Node) --------------------------------------------------------
// [forward, right] per key: W / Up = away from the camera, S / Down = toward it, A / Left and D / Right = lateral. Matched on
// event.key (lower-cased) so the same physical letter the page's own `w` shortcut reads is the one taken over here.
const CAMERA_PAN_KEYS = Object.freeze({
  w: [1, 0], arrowup: [1, 0],
  s: [-1, 0], arrowdown: [-1, 0],
  a: [0, -1], arrowleft: [0, -1],
  d: [0, 1], arrowright: [0, 1],
});
export function cameraPanKeyOf(event) {
  if (!event || typeof event.key !== 'string') return null;
  const key = event.key.toLowerCase();
  return Object.prototype.hasOwnProperty.call(CAMERA_PAN_KEYS, key) ? key : null;
}

// True when `el` (or an ancestor) is a text field, list control or contenteditable region: keys there belong to typing.
export function isTypingTarget(el) {
  for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
    const tag = String(node.localName || node.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'option') return true;
    if (node.isContentEditable === true) return true;
    const ce = typeof node.getAttribute === 'function' ? node.getAttribute('contenteditable') : null;
    if (ce !== null && ce !== undefined && String(ce).toLowerCase() !== 'false') return true;
  }
  return false;
}

// An open modal layer: any open <dialog>, a visible aria-modal layer (e.g. the Starting Menu) or the open Encyclopedia
// (the page also suspends its own shortcuts while that is open).
export const MODAL_LAYER_SELECTOR = 'dialog[open], [aria-modal="true"]:not([hidden]), #encyclopedia:not([hidden])';
export function isModalOpen(doc) {
  return Boolean(doc && typeof doc.querySelector === 'function' && doc.querySelector(MODAL_LAYER_SELECTOR));
}

// The whole key guard in one place. Keys drive the camera only while the 2.5D view is mounted and visible, the canvas has
// focus or the pointer is over it, no modal is open, nobody is typing and no browser / OS modifier is held.
export function cameraKeyAllowed(ctx) {
  if (!ctx || !ctx.mounted || !ctx.visible) return false;
  if (!ctx.canvasFocused && !ctx.pointerOver) return false;
  if (ctx.modalOpen) return false;
  if (isTypingTarget(ctx.target) || isTypingTarget(ctx.activeElement)) return false;
  const e = ctx.event || {};
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
  return true;
}

// Ground-plane direction (scene X, Z) for the held keys at camera azimuth `azimuthRad` (OrbitControls theta: the camera sits
// at target + (sin(theta), ., cos(theta)) * horizontal distance). Forward = away from the camera; right = screen right.
// Diagonals are normalised so they are not faster. Returns { x: 0, z: 0 } when nothing (or opposing keys) is held.
export function cameraRelativePanDirection(heldKeys, azimuthRad) {
  let f = 0, r = 0;
  for (const key of heldKeys) {
    const v = CAMERA_PAN_KEYS[key];
    if (v) { f += v[0]; r += v[1]; }
  }
  f = Math.sign(f); r = Math.sign(r);
  if (f === 0 && r === 0) return { x: 0, z: 0 };
  const fx = -Math.sin(azimuthRad), fz = -Math.cos(azimuthRad);
  const rx = Math.cos(azimuthRad), rz = -Math.sin(azimuthRad);
  const x = f * fx + r * rx, z = f * fz + r * rz;
  const len = Math.hypot(x, z) || 1;
  return { x: x / len, z: z / len };
}

// A pan can leave the orbit target above or below the ground. Follow the
// centre ray to the nearest terrain surface, ignoring crowns and marks.
export function overheadGroundPoint(camera, target, groundMeshes, sampleHeight) {
  camera.updateMatrixWorld();
  const raycaster = new Raycaster();
  raycaster.setFromCamera(new Vector2(0, 0), camera);
  const hit = raycaster.intersectObjects(groundMeshes, false)[0];
  if (hit) return hit.point;

  // Beyond the pickable racks use the surrounding countryside's height.
  const point = target.clone();
  const look = raycaster.ray.direction;
  for (let i = 0; i < 8; i++) {
    const dy = sampleHeight(point.x, point.z) - point.y;
    if (Math.abs(dy) < 0.001) break;
    point.addScaledVector(look, dy / look.y);
  }
  return point;
}

// Overhead snap (O) zoom, playtest controls pass 2026-12-14. The fit used for the angled view leaves room for crowns
// projecting upwards at 40 degrees, which from straight overhead reads as a zoomed-out view of the countryside round a small
// stand. Overhead, the zoom instead fits the stand's footprint (as turned on screen by the camera's compass direction) to
// the view with a small margin, capped at OVERHEAD_MAX_ZOOM_GAIN. An elongated rack may need more room after an orbit.
// Pure: bounds { spanX, spanZ }, aspect = width / height, baseHalfHeightM = the angled fit's half-height.
export const OVERHEAD_FIT_MARGIN = 1.08;
export const OVERHEAD_MAX_ZOOM_GAIN = 2;
// Wave 4: the Overhead snap no longer changes the zoom (it keeps the player's zoom); this fit stays exported for its unit checks.
export function overheadFitZoom(bounds, aspect, azimuthRad, baseHalfHeightM) {
  if (!bounds || !(baseHalfHeightM > 0)) return 1;
  const a = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 1.6;
  const c = Math.abs(Math.cos(azimuthRad || 0));
  const s = Math.abs(Math.sin(azimuthRad || 0));
  const halfVert = (bounds.spanZ * c + bounds.spanX * s) / 2;
  const halfHoriz = (bounds.spanX * c + bounds.spanZ * s) / 2;
  const need = Math.max(halfVert, halfHoriz / a, 1) * OVERHEAD_FIT_MARGIN;
  return Math.min(OVERHEAD_MAX_ZOOM_GAIN, Math.max(MIN_ZOOM, baseHalfHeightM / need));
}

// Key pan speed: about one visible half-height per second at any zoom, so the glide feels the same zoomed in or out.
export const KEY_PAN_HALF_VIEWS_PER_S = 1.1;
// Frame-time cap: after a stall (hidden tab, slow software frame) the camera never jumps more than this much time's travel.
export const KEY_PAN_MAX_STEP_S = 0.1;
export function keyPanStepM(halfHeightM, zoom, dtS) {
  const dt = Math.min(KEY_PAN_MAX_STEP_S, Math.max(0, Number(dtS) || 0));
  return (Math.max(1, halfHeightM) / Math.max(zoom, 1e-3)) * KEY_PAN_HALF_VIEWS_PER_S * dt;
}

// ---- Pan limits (pure) ----------------------------------------------------------------------------------------------------
// The camera target may leave the stand by a margin (enough to look at the countryside surround's hedges and fields) but
// never wanders into empty world: when the surround is drawn the limit is also cut to its extent. Scene coordinates.
export const SURROUND_PAN_MARGIN_M = 40;
export function cameraPanLimits(bounds, surroundExtentScene) {
  if (!bounds) return null;
  const padX = Math.max(12, bounds.spanX * 0.45, surroundExtentScene ? SURROUND_PAN_MARGIN_M : 0);
  const padZ = Math.max(12, bounds.spanZ * 0.45, surroundExtentScene ? SURROUND_PAN_MARGIN_M : 0);
  let minX = bounds.minX - padX, maxX = bounds.maxX + padX, minZ = bounds.minZ - padZ, maxZ = bounds.maxZ + padZ;
  const e = surroundExtentScene;
  if (e && e.maxX > e.minX && e.maxZ > e.minZ) {
    minX = Math.max(minX, e.minX); maxX = Math.min(maxX, e.maxX);
    minZ = Math.max(minZ, e.minZ); maxZ = Math.min(maxZ, e.maxZ);
  }
  return { minX, maxX, minZ, maxZ };
}
export function clampToPanLimits(x, z, limits) {
  if (!limits) return { x, z };
  return { x: Math.min(limits.maxX, Math.max(limits.minX, x)), z: Math.min(limits.maxZ, Math.max(limits.minZ, z)) };
}

// Clear late-morning summer sun from the west-south-west so crowns show form and crisp shadows fall east-north-east.
// (Scene axes: +X East, -Z North, +Y Up.) Presentation only.
const SUN_DIRECTION = new Vector3(-0.62, 1.0, 0.38).normalize();
const SHADOW_MAP_SIZE = 2048;

// Bright, pleasant sunny Irish day lighting rig (presentation only; Settings Brightness slider scales on top at 100% baseline).
export const SUNNY_DAY_LIGHTING = Object.freeze({
  hemiSkyHex: 0xcfe8ff,
  hemiGroundHex: 0x6b7248,
  hemiIntensity: 1.35,
  sunHex: 0xfff6e0,
  sunIntensity: 3.15,
  sunShadowBias: -0.0006,
  sunShadowNormalBias: 0.04,
  sunShadowRadius: 2.0,
  fillHex: 0xbfd8f5,
  fillIntensity: 0.42,
  fillPosition: Object.freeze([55, 40, -45]),
});

// ---- Crop Tree inspection: what stays on the floor (pure) -----------------------------------------------------------------
// While the stand camera inspects one Crop Tree, everything in the stand build fades out except the forest floor and racks
// (named by geometry.js / paths-road.js) and the engine-ranked competitor badges. The bare ground grid is an unnamed line set.
const INSPECTION_FLOOR_NAME = /^(ground|floor-scatter|rack-|mg-rack-border|paths-road)/;
export function isInspectionFloorObject(obj, groundMeshes) {
  if (!obj) return false;
  if (groundMeshes && groundMeshes.has(obj)) return true;
  const name = typeof obj.name === 'string' ? obj.name : '';
  if (INSPECTION_FLOOR_NAME.test(name)) return true;
  if (name === 'competitor-badges') return true;
  return Boolean(obj.isLineSegments && name === '');
}
// Which racks a frame draws (the same choice as buildStandScene / updateSurround), as one comparable key.
export function visibleAreaKeyOf(frame) {
  if (!frame) return '';
  const areas = Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0 ? frame.visibleAreas : (frame.activeArea ? [frame.activeArea] : []);
  return areas.map((a) => a && a.areaId).join(',');
}
// The only things the inspection fades out as a whole: the management marks (rings, halos, links, symbols), which the
// inspection's own floor footprints replace. The rest of the stand, the deadwood, the regeneration and the countryside stay
// exactly as drawn; trees in the way are hidden (blockingTreeIds).
const INSPECTION_MARK_NAME = /^mg-/;
export function isInspectionMarkObject(obj) {
  const name = obj && typeof obj.name === 'string' ? obj.name : '';
  return INSPECTION_MARK_NAME.test(name);
}
// Re-check which trees stand in the way once the camera has turned or tilted by this much (radians).
const BLOCKER_REFRESH_RAD = (1 * Math.PI) / 180;
// One keyboard orbit / zoom step glides over this long, so a held key moves smoothly instead of in jumps.
const INSPECTION_KEY_GLIDE_MS = 160;
// The page's floating controls cover parts of the view: { top, right, bottom, left } in CSS pixels (missing or bad -> 0).
export function inspectionInsetsOf(insets) {
  const o = insets && typeof insets === 'object' ? insets : {};
  const px = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  return Object.freeze({ top: px(o.top), right: px(o.right), bottom: px(o.bottom), left: px(o.left) });
}

const byId = (id) => document.getElementById(id);

let activeInstance = null;

export function isWebGL2Available() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false;
  const probe = document.createElement('canvas');
  if (!probe || typeof probe.getContext !== 'function') return false;
  const gl = probe.getContext('webgl2');
  if (!gl) return false;
  const lose = typeof gl.getExtension === 'function' ? gl.getExtension('WEBGL_lose_context') : null;
  if (lose && typeof lose.loseContext === 'function') lose.loseContext();
  return true;
}

// The number of distinct material objects used by the scene's drawable objects (diagnostics only).
function countSceneMaterials(root) {
  const seen = new Set();
  root.traverse((obj) => {
    const m = obj.material;
    if (Array.isArray(m)) m.forEach((x) => { if (x) seen.add(x); });
    else if (m) seen.add(m);
  });
  return seen.size;
}

export function getActiveView25dDiagnostics() {
  return activeInstance ? activeInstance.getDiagnostics() : null;
}

// Straight module ends meet on the centreline but leave a wedge on the outside of a bend. Rotate
// both stone profiles to the same cross-section, including the across-slope rise. One bank batch
// owns each shared module geometry. Reuse its two endpoint attributes across footprint changes.
export function joinBankFaces(layer, plan) {
  if (layer.summary.modules !== plan.modules.length) throw new Error('Incomplete hedgerow bank placement');
  const joints = new Map();
  const transform = new Matrix4();
  for (const mesh of layer.rootGroup.children) {
    if (mesh.userData.node !== 'Bank') continue;
    const records = plan.modules.filter(r => r.module === mesh.userData.module);
    if (records.length !== mesh.count) throw new Error('Hedgerow bank instance count mismatch for ' + mesh.userData.module);
    const geo = mesh.geometry;
    if (!geo.hasAttribute('bankFraction')) {
      const pos = geo.getAttribute('position');
      const fraction = new Float32BufferAttribute(new Float32Array(pos.count), 1);
      const cap = mesh.userData.module === 'endcap';
      for (let i = 0; i < pos.count; i++) fraction.setX(i, cap ? pos.getX(i) / 2.5 : (pos.getX(i) + 3) / 6);
      geo.setAttribute('bankFraction', fraction);
    }
    const current = geo.getAttribute('bankStart');
    if (!current || current.count < mesh.count) {
      // Three requires releasing the old GPU buffers before growing attributes on a very large stand.
      if (current) geo.dispose();
      const capacity = Math.max(512, mesh.count * 2);
      for (const name of ['bankStart', 'bankEnd']) {
        geo.setAttribute(name, new InstancedBufferAttribute(new Float32Array(capacity * 3), 3));
      }
    }
    const ends = [geo.getAttribute('bankStart'), geo.getAttribute('bankEnd')];
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, transform);
      const across = new Vector3().setFromMatrixColumn(transform, 2);
      const inverse = new Matrix3().setFromMatrix4(transform).invert();
      records[i].joints.forEach((key, side) => {
        ends[side].setXYZ(i, 0, 0, 0);
        if (!key) return;
        const apply = direction => {
          direction.applyMatrix3(inverse);
          ends[side].setXYZ(i, direction.x, direction.y, direction.z - 1);
        };
        const other = joints.get(key);
        if (!other) {
          joints.set(key, { across, side, apply });
          return;
        }
        // Two starts (or two ends) meet when one module has been flipped.
        const sign = other.side === side ? -1 : 1;
        const shared = across.clone().addScaledVector(other.across, sign);
        shared.divideScalar(Math.hypot(shared.x, shared.z) || 1);
        other.apply(shared.clone().multiplyScalar(sign));
        apply(shared);
      });
    }
    for (const end of ends) end.needsUpdate = true;
  }
}

// Starts reading and decoding packs ahead of prepareView, which waits for the same requests. A failure here is not the last
// word: prepareView asks again and deals with it.
function readAhead(names) {
  for (const name of names) if (!hasPack(name)) prepareStandPack(name).catch(() => {});
}

// The packs every stand draws (ground, paths, hedges and their oak and beech), asked for while the page is still reading the
// opening stand. Which species that stand holds is not known yet, so their packs wait for mount().
export function prefetchBasePacks() {
  readAhead(BASE_STAND_PACKS);
}

export function createView25dRenderer() {
  let mounted = false;
  let containerEl = null;
  let canvasEl = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let primitives = null;
  let sun = null;
  let currentBuild = null;
  // Countryside surround (surround.js, presentation only): shared shapes per mount, one layer per stand footprint. It is
  // rebuilt only when the footprint or the stand edge heights change, not on every scene rebuild.
  let surroundAssets = null;
  let surroundBuild = null;
  let surroundLayout = null;
  // Realistic countryside hedgerow trees (Spring Hawthorn + shared oak/beech), drawn in a sibling scene group
  // ('surround-hedgerow-trees') so 'surround' stays texture-isolated; rebuilt per stand footprint and disposed on switch/destroy.
  let hedgerowTreesBuild = null;
  // Earth-and-stone banks (Pass 2 kit modules from the surround layout's hedgerowBanks plan), drawn in the
  // sibling scene group 'surround-hedgerow-banks'; rebuilt per stand footprint and disposed on switch/destroy.
  let hedgerowBanksBuild = null;
  let surroundKey = null;
  let surroundExtentScene = null; // the drawn surround's extent in scene X / Z (pan limit), or null
  let deps = null;
  let lastFrame = null;
  let lastStructuralKey = null;
  let lastOverlayKey = null;
  let lastDrawnMapMode = null;
  let baseHalfHeight = 28;
  let hasInitialCameraFit = false;
  let pendingFocusAreaId = null;
  let pendingZoom = null;
  // Read-only evidence of the last focusArea call: whether it framed the rack or kept the camera (tree selection).
  let lastFocusArea = null;
  // Read-only evidence: the working camera the last inspection close restored.
  let lastInspectionRestore = null;
  const presses = createPressTracker(); // the button currently held on the canvas, if any

  let lastRenderMs = 0;
  let renderCount = 0;
  let lastPickMs = 0;
  let pickCount = 0;
  let webglErrors = 0;
  // Incremented on every mount and destroy so a texture decode that finishes after destroy (or after a remount) can
  // never rebuild or draw into a disposed scene.
  let mountGeneration = 0;
  let mountStartedMs = 0;
  let assetsReadyAfterMs = null;
  let lodRebuckets = 0; // workshop snag LOD re-buckets (living asset trees have one model each and never re-bucket)
  const viewProjection = new Matrix4();
  let lastOverlay = null;
  let lastOverlayMs = 0;
  // MG-04: one reusable hover pill (species-first short label), owned by this renderer and removed with it.
  let hoverEl = null;
  let exampleMarker = null, halfOutline = null, reservedTint = null, reservedLabel = null;
  let proposalLabel = null;
  let pinMarker = null;
  let cellMarker = null;
  let tagLayer = null;
  let tagFrame = null;
  let hoverPending = null;
  let hoverRaf = 0;
  let hoverInfo = { visible: false, text: '', areaId: null, treeId: null, lastHideReason: 'init', rect: null, apexPx: null };
  let hoverPick = null; // the frame record the pill currently names
  // A camera snap (O) keeps the tree that was hovered when it started: the pill follows that crown while the camera tilts and
  // stays on it afterwards. The pointer has not moved, so the tree now under it is not the player's choice; hit-based hover
  // resumes only when the pointer really moves (or on leave, press, rebuild, mode change or any other camera move).
  let hoverHold = null; // { pick, x, y } while held
  let onPointerMove = null;
  let onPointerLeave = null;
  // Pointer cursor over a selectable tree (same raycast as hitTestClientPoint), Select Tree mode only.
  let lastPointer = null; // last hover position over the canvas, or null once the pointer has left it
  let lastCompetitorToggle = null; // last 2.5D click that toggled a badged competitor (diagnostics only)
  let cursorOnTree = false;
  let cursorRaf = 0;
  let onContextMenu = null;
  let onMouseDownAux = null;
  let onAuxClick = null;
  let onWheelDuringPress = null;
  // Keyboard camera panning: held pan keys, the animation frame that glides while any is held, and the listeners.
  const heldPanKeys = new Set();
  let keyPanRaf = 0;
  let keyPanLastMs = 0;
  let pointerOverCanvas = false;
  let onKeyDown = null;
  let onKeyUp = null;
  let onWindowBlur = null;
  let keyPanInfo = { active: false, frames: 0, lastKey: null, lastOutcome: 'none', consumed: 0, ignored: 0 };
  // Read-only evidence of the last right click (why it was or was not sent as a quick mark).
  let quickMarkInfo = { lastButton: null, lastOutcome: 'none', lastTravelPx: null, pickedAt: null, dispatched: 0, lastRequest: null };
  // Wave 2: a stationary middle click on a tree asks the page to open (or move) the Stand Inspection on it. middleDown holds
  // the press position until the release; middleInspectInfo is read-only evidence.
  let middleDown = null;
  let middleInspectInfo = { lastOutcome: 'none', requested: 0, lastRequest: null };
  // MG-06: display-only crown opacity (opaque by default; reset on every mount).
  let crownOpacityReduced = false;
  let onCrownToggle = null;
  // Display only. Keep both choices through stand rebuilds until this renderer is unmounted.
  const contourChoices = { angled: false, overhead: true };
  let contourView = 'angled';
  let onContoursToggle = null;
  // Read-only evidence of tree picks refused because the ground in front hides the tree (terrain only).
  const terrainPickInfo = { occluded: 0 };

  let onPointerDown = null;
  let onPointerUp = null;
  let onPointerCancel = null;
  let onContextLost = null;
  let onControlsChange = null;
  let honourFramedTargetY = false; // screenshot hook only: see frameWorldPoint
  // Overhead snap state: overhead is the requested end state; snapRaf animates the polar angle towards it and snapTimer
  // guarantees the end state by the animation deadline.
  let overhead = false;
  let snapRaf = 0;
  let snapTimer = 0; // completion deadline: the snap reaches its end state even when animation frames are slow or absent
  let snapInfo = { snaps: 0, lastFromDeg: null, lastToDeg: null, animating: false };
  let skipChangeDraw = false; // screenshot hook only: see frameWorldPoint
  // Crop Tree inspection (display only): null, or the live inspection (see openCropInspection). While it is set the stand
  // takes no picks, no hover, no quick marks and no camera commands from the page, and the stand's asset LOD is held still.
  let inspection = null;
  let inspectionCycles = 0; // completed open -> close cycles on this renderer (diagnostics)

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const tmpOffset = new Vector3();
  const tmpSpherical = new Spherical();

  function emitIntent(intent) {
    if (deps && typeof deps.onIntent === 'function') {
      return deps.onIntent(intent);
    }
    return undefined;
  }

  function containerSize() {
    const el = containerEl || byId('map-pane');
    const w = Math.max(1, el ? el.clientWidth : 800);
    const h = Math.max(1, el ? el.clientHeight : 600);
    return { w, h };
  }

  function updateFrustum() {
    if (!camera || !renderer) return;
    const { w, h } = containerSize();
    const aspect = w / h;
    camera.left = -baseHalfHeight * aspect;
    camera.right = baseHalfHeight * aspect;
    camera.top = baseHalfHeight;
    camera.bottom = -baseHalfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function updateHudReadouts() {
    if (!camera) return;
    const { h } = containerSize();
    const worldHeight = (camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4);
    const pxPerM = h / Math.max(worldHeight, 1e-4);
    const barM = [1, 2, 5, 10, 20, 50, 100].reduce((best, cand) =>
      Math.abs(cand * pxPerM - 78) < Math.abs(best * pxPerM - 78) ? cand : best, 10);
    const scaleText = byId('scale-text');
    if (scaleText) scaleText.textContent = barM + ' m';
    const scaleBar = byId('scale-bar');
    if (scaleBar) {
      const px = Math.max(24, Math.min(110, Math.round(barM * pxPerM)));
      scaleBar.setAttribute('width', String(px));
      scaleBar.setAttribute('viewBox', '0 0 ' + px + ' 9');
      const path = byId('scale-path');
      if (path) path.setAttribute('d', 'M 1 1 V 8 H ' + (px - 1) + ' V 1');
    }
    const mapStatus = byId('map-status');
    if (mapStatus && lastFrame) {
      const text = lastFrame.mapStatusText || '';
      mapStatus.hidden = !text;
      if (text) mapStatus.textContent = text;
    }
  }

  function sampleTargetGroundY(sceneX, sceneZ) {
    if (!currentBuild) return DEFAULT_ELEVATION_M;
    const zM = worldZFromSceneZ(sceneZ);
    for (const ab of currentBuild.areaBounds.values()) {
      if (sceneX >= ab.minX && sceneX <= ab.maxX && sceneZ >= ab.minZ && sceneZ <= ab.maxZ) {
        return ab.sampler.sampleY(sceneX, zM);
      }
    }
    // Outside the racks the target rests on the drawn countryside ground when the surround is there.
    if (surroundBuild && typeof surroundBuild.groundAt === 'function') {
      const y = surroundBuild.groundAt(sceneX, zM);
      if (Number.isFinite(y)) return y;
    }
    return currentBuild.bounds.cy;
  }

  function clampControlsTarget() {
    // Opened from the flat map, the inspection orbits a point above the Crop Tree's ground on purpose: no pan limit or ground
    // snap while it is open. In the stand view panning works as usual and keeps to the pan limits, but the aim keeps its height
    // (Whole trees / Floor close-up aim above the floor; snapping it to the ground would jump the picture). The close slides
    // the aim onto the ground along the line of sight, which changes nothing on screen.
    if (!controls || !currentBuild) return;
    if (inspection?.flying) return;
    const keepHeight = honourFramedTargetY || Boolean(inspection);
    const prevX = controls.target.x;
    const prevY = controls.target.y;
    const prevZ = controls.target.z;
    const { x: nx, z: nz } = clampToPanLimits(prevX, prevZ, cameraPanLimits(currentBuild.bounds, surroundExtentScene));
    // frameWorldPoint may aim at a point above the ground (e.g. canopy level); keep that height for its own update.
    const ny = keepHeight ? prevY : sampleTargetGroundY(nx, nz);
    const dx = nx - prevX;
    const dy = ny - prevY;
    const dz = nz - prevZ;
    if (Math.abs(dx) > 1e-5 || Math.abs(dy) > 1e-5 || Math.abs(dz) > 1e-5) {
      controls.target.set(nx, ny, nz);
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
    }
  }

  // Workshop snag LOD (deadwood pack, LOD0 / LOD1) from projected height. Living asset trees are not part of this: every stand
  // tree draws its single close-up LOD0 model at every zoom (geometry.js ASSET_TREE_LOD). Orthographic: pixels per metre depend
  // on zoom and viewport height only. Hysteresis lives in geometry.js.
  function updateAssetLod() {
    // Also runs while inspecting: the fader only touches the management marks.
    if (!currentBuild || typeof currentBuild.updateLod !== 'function' || !camera) return;
    const { w, h } = containerSize();
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const worldHeight = (camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4);
    const changed = currentBuild.updateLod({
      viewProjection,
      pxPerM: h / Math.max(worldHeight, 1e-4),
      viewportWidthPx: w,
      viewportHeightPx: h,
    });
    if (changed) {
      lodRebuckets += 1;
      if (renderer) renderer.shadowMap.needsUpdate = true; // shadows follow the newly selected geometry
    }
  }

  // MG-01/05/07: place the screen-facing symbols beside their trees for the current camera (CPU pass over the few marked
  // trees only; it writes per-instance pixel offsets and never changes geometry or state).
  function updateOverlayPlacement() {
    if (!currentBuild || typeof currentBuild.placeOverlay !== 'function' || !camera || !controls) return;
    const { w, h } = containerSize();
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const worldHeight = (camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4);
    tmpOffset.copy(camera.position).sub(controls.target);
    const len = tmpOffset.length();
    const t0 = performance.now();
    const m = camera.matrixWorld.elements; // columns: camera right, up, and back (towards the viewer)
    lastOverlay = currentBuild.placeOverlay({
      viewProjection,
      pxPerM: h / Math.max(worldHeight, 1e-4),
      viewportWidthPx: w,
      viewportHeightPx: h,
      cosPolar: len > 1e-6 ? tmpOffset.y / len : 0.77,
      cameraRight: { x: m[0], y: m[1], z: m[2] },
      cameraUp: { x: m[4], y: m[5], z: m[6] },
      cameraDir: { x: m[8], y: m[9], z: m[10] },
      crownsSeeThrough: crownOpacityReduced,
    });
    lastOverlayMs = performance.now() - t0;
  }

  // Wave 4: overhead field tags have one fixed compact screen size at every zoom level (the same Style 1 artwork drawn at
  // FIELD_TAG_MAP_HEIGHT_PX instead of 26 px) and sit exactly on their own tree's projected anchor: no collision shifting, so
  // a tag never drifts away from its tree as the view zooms. Rank 1 is drawn on top where tags overlap.
  const FIELD_TAG_MAP_HEIGHT_PX = 20;
  function compactFieldTag(tag) {
    const scale = FIELD_TAG_MAP_HEIGHT_PX / Number(tag.getAttribute('height'));
    tag.setAttribute('width', String(Math.round(Number(tag.getAttribute('width')) * scale * 10) / 10));
    tag.setAttribute('height', String(FIELD_TAG_MAP_HEIGHT_PX));
    return tag;
  }

  // Overhead replaces the atlas numbers with focusable SVG tags at the same projected
  // anchors. Keep the buttons through camera moves and let the existing intent own all ticks.
  function placeFieldTags() {
    const badges = currentBuild?.management?.competitorBadges;
    const mesh = badges?.length && currentBuild.rootGroup.getObjectByName('competitor-badges');
    const show = mesh && overhead && !inspection && controls.getPolarAngle() < MIN_POLAR_RAD;
    if (mesh) mesh.visible = !show;
    if (!show) {
      tagLayer?.remove();
      tagLayer = tagFrame = null;
      return;
    }
    if (!tagLayer) {
      tagLayer = document.createElement('div');
      tagLayer.className = 'field-tags';
      containerEl.append(tagLayer);
    }
    if (tagFrame !== lastFrame) {
      tagFrame = lastFrame;
      tagLayer.replaceChildren(...badges.map(({ rank, treeId }) => {
        const entry = lastFrame.competition.topFive[rank - 1];
        const tag = compactFieldTag(fieldTag(entry.fieldTag));
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.rank = rank;
        button.dataset.treeId = treeId;
        button.dataset.focusKey = 'map-draft:' + treeId;
        button.setAttribute('aria-pressed', String(lastFrame.draftIds.includes(treeId)));
        button.setAttribute('aria-disabled', String(Boolean(entry.blockedReason)));
        button.setAttribute('aria-label', tag.getAttribute('aria-label') + ' · ' + (entry.blockedReason || 'Toggle Fell draft'));
        button.append(tag);
        button.addEventListener('click', () => {
          const hit = { hitKind: 'tree', areaId: lastFrame.areaId, treeId };
          const toggle = competitorToggleFor(lastFrame, badges, hit);
          if (toggle) emitIntent(createMapIntent(MAP_INTENT_KINDS.RANK_TOGGLE, toggle));
        });
        return button;
      }));
    }
    const { w, h } = containerSize();
    const matrix = new Matrix4(), point = new Vector3();
    for (const [i, button] of Array.from(tagLayer.children).entries()) {
      mesh.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix).project(camera);
      button.hidden = Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
      if (button.hidden) continue;
      const half = Number(button.firstChild.getAttribute('width')) / 2;
      const x = Math.round((point.x + 1) * w / 2), y = Math.round((1 - point.y) * h / 2);
      button.style.left = (x - half) + 'px';
      button.style.top = (y - FIELD_TAG_MAP_HEIGHT_PX / 2) + 'px';
      button.style.zIndex = String(10 - Number(button.dataset.rank));
      button.dataset.anchorX = String(x);
      button.dataset.anchorY = String(y);
    }
  }

  function placeRackHalf() {
    const half = !inspection && lastFrame?.rack1Half;
    const mid = lastFrame?.rackMidpoint;
    const project = (x, z) => new Vector3(x, 0, sceneZFromWorldZ(z)).project(camera);
    const square = z => [project(0, z), project(0, z + mid), project(mid, z + mid), project(mid, z)];
    const { w, h } = containerSize();
    if (half === 'first' || half === 'second') {
      if (!halfOutline) {
        const ns = 'http://www.w3.org/2000/svg';
        halfOutline = document.createElementNS(ns, 'svg');
        halfOutline.setAttribute('class', 'tutorial-half-outline');
        halfOutline.setAttribute('aria-hidden', 'true');
        halfOutline.append(document.createElementNS(ns, 'polygon'));
        containerEl.append(halfOutline);
      }
      halfOutline.dataset.half = half;
      const corners = square(half === 'first' ? mid : 0);
      halfOutline.firstChild.setAttribute('points', corners.map(p => (p.x + 1) * w / 2 + ',' + (1 - p.y) * h / 2).join(' '));
    } else {
      halfOutline?.remove();
      halfOutline = null;
    }
    if (!half || !lastFrame.reservedHalfLabel) {
      reservedTint?.remove();
      reservedLabel?.remove();
      reservedTint = reservedLabel = null;
      return;
    }
    if (!reservedTint) {
      reservedTint = document.createElement('div');
      reservedTint.className = 'tutorial-reserved-half';
      reservedLabel = document.createElement('span');
      reservedLabel.className = 'tutorial-reserved-label';
      containerEl.append(reservedTint, reservedLabel);
    }
    if (reservedLabel.textContent !== lastFrame.reservedHalfLabel) reservedLabel.textContent = lastFrame.reservedHalfLabel;
    const points = square(0);
    reservedTint.style.clipPath = 'polygon(' + points.map(p => (p.x + 1) * 50 + '% ' + (1 - p.y) * 50 + '%').join(',') + ')';
    const centre = project(mid / 2, mid / 2);
    // Never leave half a word at the viewport edge or label a different patch when panned away.
    reservedLabel.hidden = Math.abs(centre.x) > 1 || Math.abs(centre.y) > 1;
    if (reservedLabel.hidden) return;
    const insetX = reservedLabel.offsetWidth / 2 + 4;
    const insetY = reservedLabel.offsetHeight / 2 + 4;
    reservedLabel.style.left = Math.max(insetX, Math.min(w - insetX, (centre.x + 1) * w / 2)) + 'px';
    reservedLabel.style.top = Math.max(insetY, Math.min(h - insetY, (1 - centre.y) * h / 2)) + 'px';
  }

  // The tutorial's optional pointer follows the crown through camera moves. It is
  // outside the picking and badge layers and disappears during Stand Inspection.
  function placeExample() {
    const target = !inspection && lastFrame?.tutorialHalo;
    const tree = target && lastFrame.visibleAreas.find(a => a.areaId === target.areaId)
      ?.items.find(t => t.treeId === target.treeId);
    if (!tree) {
      exampleMarker?.remove();
      exampleMarker = null;
      return;
    }
    if (!exampleMarker) {
      exampleMarker = document.createElement('span');
      exampleMarker.className = 'tutorial-example-marker';
      const label = document.createElement('span');
      label.textContent = 'Good first example';
      exampleMarker.append(label);
      exampleMarker.setAttribute('aria-hidden', 'true');
      containerEl.append(exampleMarker);
    }
    placePointer(exampleMarker, tree);
  }

  // The tutorial's round pointers lie in the plane of the tree's own rings, POINTER_GAP_PX outside the crown edge (the
  // engine crown radius), so they show which tree is meant without covering it or its other marks.
  const POINTER_GAP_PX = 4;
  const POINTER_MIN_PX = 14;
  function placePointer(node, tree) {
    const { w } = containerSize();
    const pxPerM = (w * camera.zoom) / (camera.right - camera.left);
    const tilt = Math.abs(camera.matrixWorld.elements[9]); // 1 straight down, towards 0 as the view flattens
    const width = Math.max(POINTER_MIN_PX, 2 * (tree.radiusM * pxPerM + POINTER_GAP_PX));
    const height = Math.max(POINTER_MIN_PX, 2 * (tree.radiusM * pxPerM * tilt + POINTER_GAP_PX));
    const centre = new Vector3(tree.xM, (tree.elevationM || 0) + tree.heightM + OVERHEAD_CLEARANCE_M, sceneZFromWorldZ(tree.zM)).project(camera);
    node.style.width = width.toFixed(1) + 'px';
    node.style.height = height.toFixed(1) + 'px';
    node.style.left = (centre.x + 1) * 50 + '%';
    node.style.top = (1 - centre.y) * 50 + '%';
  }

  // Only the tree currently under inspection in Extend Treatment needs a label.
  function placeProposalLabel() {
    const proposal = !inspection && lastFrame?.proposalInspection;
    const tree = proposal && lastFrame.visibleAreas.find(area => area.areaId === proposal.areaId)
      ?.items.find(item => item.treeId === proposal.treeId);
    if (!tree) {
      proposalLabel?.remove();
      proposalLabel = null;
      return;
    }
    if (!proposalLabel) {
      proposalLabel = document.createElement('span');
      proposalLabel.className = 'mark-check-pin';
      proposalLabel.setAttribute('aria-hidden', 'true');
      proposalLabel.append(document.createElement('span'));
      containerEl.append(proposalLabel);
    }
    proposalLabel.dataset.mark = 'HabitatTree';
    proposalLabel.dataset.treeId = tree.treeId;
    if (proposalLabel.firstChild.textContent !== proposal.label) proposalLabel.firstChild.textContent = proposal.label;
    placePointer(proposalLabel, tree);
  }

  // The kit and boundary trees are instanced by model across the entire countryside. Three's default
  // culling sees only the aggregate bounds. Keep the original transforms and tints, and submit just the
  // visible instances in the same order. No lower-detail meshes or opaque cut at the edge of the view.
  const hedgeBatches = new WeakMap();
  const hedgeFrustum = new Frustum();
  function cullHedgerows() {
    camera.updateMatrixWorld();
    hedgeFrustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const layer of [hedgerowBanksBuild, hedgerowTreesBuild]) {
      if (!layer) continue;
      for (const mesh of layer.rootGroup.children) {
        let batch = hedgeBatches.get(mesh);
        if (!batch) {
          const transform = new Matrix4();
          if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
          const boxes = Array.from({ length: mesh.count }, (_, i) => {
            mesh.getMatrixAt(i, transform);
            const box = new Box3().copy(mesh.geometry.boundingBox).applyMatrix4(transform);
            // Allow the 1.08 m stone profile to turn about the endpoint.
            return mesh.userData.node === 'Bank' ? box.expandByScalar(1.1) : box;
          });
          const attributes = [mesh.instanceMatrix, mesh.instanceColor];
          if (mesh.userData.node === 'Bank') attributes.push(mesh.geometry.attributes.bankStart, mesh.geometry.attributes.bankEnd);
          const sources = attributes.map(attr => attr.array.slice(0, mesh.count * attr.itemSize));
          batch = { boxes, attributes, sources, indices: [] };
          hedgeBatches.set(mesh, batch);
        }
        let count = 0, changed = false;
        for (let i = 0; i < batch.boxes.length; i++) {
          if (!hedgeFrustum.intersectsBox(batch.boxes[i])) continue;
          if (batch.indices[count] !== i) {
            for (let j = 0; j < batch.attributes.length; j++) {
              const attr = batch.attributes[j], size = attr.itemSize;
              attr.array.set(batch.sources[j].subarray(i * size, (i + 1) * size), count * size);
            }
            batch.indices[count] = i;
            changed = true;
          }
          count++;
        }
        mesh.count = count;
        if (changed) for (const attr of batch.attributes) attr.needsUpdate = true;
      }
    }
  }

  // Screen-sized like the field tags. Only the needle tip follows the sampled ground.
  function placeCellMarker() {
    const point = lastFrame?.cellDetail?.point;
    const rack = point && currentBuild.areaBounds.get(point.rackId);
    if (!rack) {
      cellMarker?.remove();
      cellMarker = null;
      return;
    }
    if (!cellMarker) {
      cellMarker = document.createElement('span');
      cellMarker.className = 'inspected-square';
      cellMarker.setAttribute('aria-hidden', 'true');
      containerEl.append(cellMarker);
    }
    placeMarker(cellMarker, point, rack);
  }

  function placeGroundPin() {
    const pin = lastFrame?.groundPin;
    const rack = pin && currentBuild.areaBounds.get(pin.rackId);
    if (!rack) {
      pinMarker?.remove();
      pinMarker = null;
      return;
    }
    if (!pinMarker) {
      pinMarker = document.createElement('span');
      pinMarker.className = 'ground-pin';
      pinMarker.setAttribute('aria-hidden', 'true');
      pinMarker.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
       <path d="M4 23V17H10M22 17H28V23M4 26V30H10M22 30H28V26" stroke="#0a211d" stroke-width="4" fill="none" stroke-linejoin="round"/>
       <path d="M4 23V17H10M22 17H28V23M4 26V30H10M22 30H28V26" stroke="#fffef3" stroke-width="2" fill="none"/>
       <path id="tip" d="M16 27 9 11A7.6 7.6 0 1 1 23 11Z" fill="#fffef3" stroke="#0a211d" stroke-width="1.8" stroke-linejoin="round"/>
       <circle cx="16" cy="8.5" r="4.6" fill="#f2d472" stroke="#10231f" stroke-width="2"/>
       <path d="M16 15V21" stroke="#10231f" stroke-width="1.8"/>
      </svg>`;
      containerEl.append(pinMarker);
    }
    placeMarker(pinMarker, pin, rack);
  }

  function placeMarker(marker, pin, rack) {
    const y = rack.sampler.sampleY(pin.x, pin.z);
    const point = new Vector3(pin.x, y, sceneZFromWorldZ(pin.z)).project(camera);
    marker.hidden = Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || Math.abs(point.z) > 1;
    const { w, h } = containerSize();
    marker.style.left = Math.round((1 + point.x) * w / 2) + 'px';
    marker.style.top = Math.round((1 - point.y) * h / 2) + 'px';
  }

  function drawNow() {
    if (loading || !currentBuild) return;
    if (!mounted || !renderer || !scene || !camera) return;
    // A free orbit can leave or regain the overhead angle without a camera command.
    if (contourView !== currentContourView()) applyContours();
    const t0 = performance.now();
    updateAssetLod();
    cullHedgerows();
    updateOverlayPlacement();
    placeRackHalf();
    placeExample();
    placeProposalLabel();
    placeFieldTags();
    placeCellMarker();
    placeGroundPin();
    if (inspection && inspection.layer && typeof inspection.layer.renderOffscreen === 'function') {
      inspection.layer.renderOffscreen(renderer, camera);
    }
    renderer.render(scene, camera);
    if (inspection) refreshInspectOverlay(inspection); // Inspect Stand markers and tags follow the camera
    lastRenderMs = performance.now() - t0;
    renderCount += 1;
    updateHudReadouts();
    if (!snapInfo.animating && !keyPanInfo.active && !presses.active && !inspection) deps?.onCandidateFrame?.();
  }

  function frameBounds(b, resetAngles) {
    if (!camera || !controls || !b) return;
    const { w, h } = containerSize();
    const aspect = w / h;
    const diag = Math.hypot(b.spanX, b.spanZ);
    const span = Math.max(diag, 22);
    // Keep the orthographic frustum comfortably padded (accounting for ~20 m vertical crown height projecting upward at 40 deg)
    // so back-row crowns and markers stay cleanly inside the viewport with zero top-edge clipping.
    const halfHForZ = Math.max(b.spanZ * 0.68, b.spanX / Math.max(aspect * 1.45, 0.5), 16);
    baseHalfHeight = Math.max(halfHForZ, span * 0.42) + 7.5;

    const dist = Math.max(span * 2.4, 140);
    let polar = overhead ? OVERHEAD_POLAR_RAD : DEFAULT_POLAR_RAD;
    let azimuth = DEFAULT_AZIMUTH_RAD;
    if (!resetAngles) {
      tmpOffset.copy(camera.position).sub(controls.target);
      if (tmpOffset.lengthSq() > 1e-4) {
        tmpSpherical.setFromVector3(tmpOffset);
        polar = Math.min(MAX_POLAR_RAD, Math.max(controls.minPolarAngle, tmpSpherical.phi));
        azimuth = tmpSpherical.theta;
      }
    }

    controls.target.set(b.cx, b.cy, b.cz);
    tmpSpherical.set(dist, polar, azimuth);
    tmpOffset.setFromSpherical(tmpSpherical);
    camera.position.copy(controls.target).add(tmpOffset);
    controls.maxZoom = MAX_ZOOM;
    camera.zoom = 1.0;
    camera.near = -Math.max(400, dist * 2);
    camera.far = Math.max(1600, dist * 6);
    updateFrustum();
    controls.update();
  }

  function structuralSceneKey(frame) {
    if (!frame) return '';
    const areaIds = (frame.visibleAreas || []).map((a) => a.areaId).join(',');
    const structuralRev = frame.structuralRevision !== undefined ? frame.structuralRevision : frame.sceneRevision;
    // The packs read in idle time (PRELOAD_PACKS) count only while this stand draws them. Leaving one out is safe because the
    // scene builder then takes nothing from it either (checked by view25d-packs-table.test.mjs).
    const wanted = standPacks(frame);
    return [
      structuralRev,
      // Felling brash freshness compares engine deathYears with the frame's ecological year.
      Number.isFinite(frame.ecologicalYear) ? frame.ecologicalYear : '',
      areaIds,
      frame.overlay || '',
      // Oak/beech broadleaf display forms (and legacy Sitka frames without sitkaVisualForm) switch shadow-casting meshes on marks.
      broadleafFormKey(frame, primitives),
      // Asset readiness: the first build after the embedded textures finish decoding switches procedural -> asset. Scots
      // pine has its own readiness group (hidden while pending/failed), so its state is part of the key too.
      // CORE pending hides the asset species (no procedural flash); CORE failure draws them procedurally, so all three differ.
      primitives && primitives.assets ? (primitives.assets.ready ? 'assets' : primitives.assets.failed ? 'core-failed' : 'core-pending') : 'procedural',
      wanted.has('pine') && primitives && primitives.assets && primitives.assets.pineState ? 'pine-' + primitives.assets.pineState : '',
      // Realistic Sitka (Pass 5) / oak / beech textures: their own group (hidden while pending, V2 fallback after a failure).
      primitives && primitives.assets && primitives.assets.treesState ? 'trees-' + primitives.assets.treesState : '',
      wanted.has('sitkaforms') && primitives && primitives.assets && primitives.assets.sitkaFormsState ? 'sitkaforms-' + primitives.assets.sitkaFormsState : '',
      primitives?.assets?.broadleafFormsKey || '',
      // V2 deadwood texture groups, one per V2 species (B1): hidden while pending, V2 when ready, procedural only after a failure.
      primitives && primitives.assets && primitives.assets.deadwoodTextureStates
        ? 'dwv2-' + Object.values(primitives.assets.deadwoodTextureStates).join(',') : '',
      [...primitives.assets.pendingPacks].filter((name) => wanted.has(name)).join(','),
      primitives.hedgerow.state,
      primitives.hedgebank.state,
      // Workshop deadwood / regen packs: each has its own texture readiness group (drawn once 'ready').
      wanted.has('deadwood') && primitives?.assets?.deadwoodPack ? 'dw-' + primitives.assets.deadwoodPack.state : '',
      primitives && primitives.assets && primitives.assets.regenPack ? 'rg-' + primitives.assets.regenPack.state : '',
      // Walking path / gravel road layer: drawn once its own textures are ready (independent of CORE and pine).
      primitives && primitives.pathsRoad ? 'paths-' + primitives.pathsRoad.state : '',
    ].join('|');
  }

  function overlaySceneKeyOf(frame) {
    if (!frame) return '';
    const sel = frame.selection || {};
    const draftKey = (frame.draftIds || []).join(',');
    const plantKey = frame.plantDraft ? frame.plantDraft.areaId + ':' + frame.plantDraft.u + ':' + frame.plantDraft.v : '';
    const spotKey = frame.spotDraft ? frame.spotDraft.areaId + ':' + frame.spotDraft.u + ':' + frame.spotDraft.v : '';
    // Management graphics inputs that are not covered by sceneRevision (tutorial spacing aid, engine competitor list).
    const comp = frame.competition;
    const compKey = comp ? comp.targetTreeId + '>' + (comp.topFive || []).map((e) => e.treeId).join(',') : '';
    // Candidate filter halos are not covered by sceneRevision either (they follow the page's toggles).
    const halos = frame.candidateHalos || { crop: [], habitat: [] };
    const haloKey = halos.crop.map((c) => c.areaId + ':' + c.treeId).join(',') + '/' + halos.habitat.map((c) => c.areaId + ':' + c.treeId).join(',');
    return [
      haloKey,
      // Overlay plug-ins (overlays/registry.js) follow page state that sceneRevision does not cover, e.g. the open Extend
      // Treatment preview (main.js frame.extendPreview).
      overlaySceneKey(frame),
      frame.tutorialRingWhileSelecting ? 'tut-ring' : '',
      compKey,
      frame.sceneRevision,
      frame.areaId || '',
      sel.kind || '',
      sel.areaId || '',
      sel.id || '',
      draftKey,
      plantKey,
      spotKey,
      frame.mapMode || '',
    ].join('|');
  }

  // Keep the directional shadow camera tight around the visible racks so the 2048 px shadow map stays crisp.
  function fitSunToBounds(b) {
    if (!sun || !b) return;
    const reach = Math.hypot(b.spanX, b.spanZ) * 0.5 + 18;
    const lift = Math.max(25, (b.maxTreeTopY || b.maxY) - b.minY + 10);
    sun.target.position.set(b.cx, b.cy, b.cz);
    sun.position.set(b.cx + SUN_DIRECTION.x * 200, b.cy + SUN_DIRECTION.y * 200, b.cz + SUN_DIRECTION.z * 200);
    const cam = sun.shadow.camera;
    cam.left = -reach;
    cam.right = reach;
    cam.top = reach;
    cam.bottom = -reach;
    cam.near = 200 - reach - lift;
    cam.far = 200 + reach + lift;
    cam.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  }

  // The scene batches rings in tree order and links in report order. Match both to the badge by ID.
  function styleStandMarks(build) {
    const { rootGroup, management } = build;
    const colours = new Map(management.competitorBadges.map(b => [b.treeId, new Color(COMPETITOR_COLOURS[b.rank - 1])]));
    const rings = rootGroup.getObjectByName('mg-overhead-marker-dotted');
    if (rings) {
      management.competitors.filter(c => c.state === 'competitor').forEach((c, i) => rings.setColorAt(i, colours.get(c.treeId)));
      rings.instanceColor.needsUpdate = true;
    }
    // A marked rival keeps its rank colour on the link and badge. Only the work mark changes colour.
    for (const kind of ['competitor', 'marked', 'approved']) {
      const lines = rootGroup.getObjectByName('mg-link-' + kind);
      if (!lines) continue;
      const rgb = [];
      for (const link of management.competitorLinks) {
        const bucket = ['draft', 'pending'].includes(link.state) ? 'marked' : link.state;
        if (bucket !== kind) continue;
        const colour = colours.get(link.treeId);
        for (let i = 1; i < link.samples; ++i) rgb.push(colour.r, colour.g, colour.b, colour.r, colour.g, colour.b);
      }
      lines.geometry.setAttribute('color', new Float32BufferAttribute(rgb, 3));
      lines.material.color.set(0xffffff);
      lines.material.vertexColors = true;
    }
  }

  function rebuildSceneIfNeeded(frame, force) {
    if (!scene || !primitives || !frame || (loading && !force)) return;
    const sKey = structuralSceneKey(frame);
    const oKey = overlaySceneKeyOf(frame);
    if (!force && sKey === lastStructuralKey && currentBuild) {
      if (oKey === lastOverlayKey) return;
      lastOverlayKey = oKey;
      // Selection, marks and overlays only: update them in place. The trees do not move, so a hovered tree's name can stay,
      // except when the map mode changes: then name (or stop naming) whatever is under a still pointer.
      if (frame.mapMode !== lastDrawnMapMode) {
        lastDrawnMapMode = frame.mapMode;
        refreshCursorSoon();
        reapplyHoverSoon();
      }
      detachInspectionScene();
      currentBuild.updateOverlay(frame);
      styleStandMarks(currentBuild);
      attachInspectionScene();
      return;
    }
    lastStructuralKey = sKey;
    lastOverlayKey = oKey;
    lastDrawnMapMode = frame.mapMode;
    hoverHold = null;
    hideHover('invalidated'); // the hovered record may no longer exist after a rebuild
    // Single post-rebuild pick (P2-B.2): runHover already updates the tree cursor, so avoid scheduling both cursorRaf and hoverRaf.
    if (pointerOverCanvas && treeCursorAllowed() && !snapInfo.animating) reapplyHoverSoon();
    else refreshCursorSoon();

    // An open inspection lets go of the old build (exact restore) and takes hold of the new one at the same progress, so a
    // late texture decode or other rebuild never leaves a stand faded or the inspection pointing at disposed objects.
    detachInspectionScene();
    if (currentBuild) {
      scene.remove(currentBuild.rootGroup);
      currentBuild.dispose();
      currentBuild = null;
    }

    currentBuild = buildStandScene(frame, primitives);
    styleStandMarks(currentBuild);
    scene.add(currentBuild.rootGroup);
    applyContours();
    // First build: the graphics driver can compile the stand's shaders while the countryside is being built below.
    if (force) compileVisible(currentBuild.rootGroup);
    updateSurround(frame);
    fitSunToBounds(currentBuild.bounds);
    if (renderer) renderer.shadowMap.needsUpdate = true;
    // The inspection model holds the trees of the racks drawn when it opened. If the stand now draws other racks, those
    // footprints would no longer match the trees on screen: close at once (exact restore) and let the page say so.
    if (inspection && inspection.areaKey !== visibleAreaKeyOf(frame)) finishCropInspection('stand-changed', false);
    else attachInspectionScene();
    if (inspection || !currentBuild) return; // the inspection owns the camera until it closes
    fitCamera();
  }

  // Frames the rack chosen while there was nothing to frame yet, or the whole stand the first time.
  function fitCamera() {
    const rack = pendingFocusAreaId ? currentBuild.areaBounds.get(pendingFocusAreaId) : null;
    if (!rack && hasInitialCameraFit) return;
    skipChangeDraw = true; // the caller draws once the whole camera command has been applied
    try {
      frameBounds(rack || currentBuild.bounds, !hasInitialCameraFit);
    } finally {
      skipChangeDraw = false;
    }
    if (rack) pendingFocusAreaId = null;
    hasInitialCameraFit = true;
  }

  function disposeHedgerowTrees() {
    if (hedgerowTreesBuild) {
      if (scene) scene.remove(hedgerowTreesBuild.rootGroup);
      hedgerowTreesBuild.dispose();
      hedgerowTreesBuild = null;
    }
  }

  function updateHedgerowTrees() {
    detachInspectionScene(); // re-taken below with the new hedgerow group (no-op when nothing is being inspected)
    try {
      rebuildHedgerowTrees();
    } finally {
      attachInspectionScene();
    }
  }

  function rebuildHedgerowTrees() {
    disposeHedgerowTrees();
    if (!mounted || !scene || !surroundBuild || !surroundLayout) return;
    const hedgerow = primitives && primitives.hedgerow;
    const assets = primitives && primitives.assets;
    const ready = Boolean(hedgerow && hedgerow.ready && assets && assets.ready);
    if (!ready) {
      if (typeof surroundBuild.setBroadleafVisible === 'function') surroundBuild.setBroadleafVisible(true);
      return;
    }
    const built = buildHedgerowTreesLayer(surroundLayout, surroundBuild.groundAt, hedgerow);
    if (built && built.summary && built.summary.drawn) {
      hedgerowTreesBuild = built;
      scene.add(hedgerowTreesBuild.rootGroup);
      if (typeof surroundBuild.setBroadleafVisible === 'function') surroundBuild.setBroadleafVisible(false);
    } else {
      if (built) built.dispose();
      if (typeof surroundBuild.setBroadleafVisible === 'function') surroundBuild.setBroadleafVisible(true);
    }
  }

  function disposeHedgerowBanks() {
    if (hedgerowBanksBuild) {
      if (scene) scene.remove(hedgerowBanksBuild.rootGroup);
      hedgerowBanksBuild.dispose();
      hedgerowBanksBuild = null;
    }
  }

  function updateHedgerowBanks() {
    disposeHedgerowBanks();
    if (!mounted || !scene || !surroundBuild || !surroundLayout) return;
    const hedgebank = primitives && primitives.hedgebank;
    if (!hedgebank || !hedgebank.ready) return;
    const built = buildHedgerowBankLayer(surroundLayout, surroundBuild.groundAt, hedgebank, BANK_DRAW_OPTIONS);
    if (built && built.summary && built.summary.drawn) {
      joinBankFaces(built, surroundLayout.hedgerowBanks);
      // The generic layer reports the original Foundation skirt. Read the actual depth from the packed kit.
      const skirtDepthM = hedgebank.modelFor('full_a', 0).reference.skirtDepthM;
      const groundContact = Object.freeze({ ...built.summary.groundContact, skirtDepthM });
      built.summary = Object.freeze({ ...built.summary, groundContact });
      hedgerowBanksBuild = built;
      scene.add(hedgerowBanksBuild.rootGroup);
    } else if (built) {
      built.dispose();
    }
  }

  function disposeSurround() {
    disposeHedgerowTrees();
    disposeHedgerowBanks();
    if (surroundBuild) {
      if (scene) scene.remove(surroundBuild.rootGroup);
      surroundBuild.dispose();
      surroundBuild = null;
    }
    surroundLayout = null;
    surroundKey = null;
    surroundExtentScene = null;
  }

  // Same displayed areas as buildStandScene; the stand floor heights come from the build's own per-rack samplers, read on
  // the rack polygons themselves.
  function updateSurround(frame) {
    if (!mounted || !scene || !currentBuild || !surroundAssets || surroundAssets.disposed) return;
    const areas = Array.isArray(frame.visibleAreas) && frame.visibleAreas.length > 0 ? frame.visibleAreas : (frame.activeArea ? [frame.activeArea] : []);
    const baseHeightAt = surroundBaseHeightFromAreaBounds(currentBuild.areaBounds, areas);
    // Playtest fix: the woodland entrance and the outside gravel access road follow the central extraction rack the stand
    // build already derived (the shared edge between the two plots); the approved gravel maps are used once the path / road
    // textures are ready (plain stone grey until then). Both are part of the surround key.
    // Demo 1 rectangular woodlands: Core's RectangularSurroundAnchors place the hedge, hedgerow trees, gateway and entrance
    // path for every plot size (surround.js surroundOptionsFromAnchors); other woodlands keep the derived central rack line.
    const anchors = normaliseSurroundAnchors(frame.surroundAnchors);
    const entrance = anchors ? null : surroundEntranceOf(currentBuild);
    const pathsRoad = primitives && primitives.pathsRoad;
    const gravelTextures = pathsRoad && pathsRoad.ready && pathsRoad.textures && pathsRoad.textures['ccf-road-albedo']
      ? { map: pathsRoad.textures['ccf-road-albedo'], normalMap: pathsRoad.textures['ccf-road-normal'] || null, roughnessMap: pathsRoad.textures['ccf-road-orm'] || null }
      : null;
    const anchorKey = anchors ? [anchors.widthM, anchors.lengthM, anchors.rackEnds.length, anchors.setbackM, anchors.gateway.rackIndex,
      anchors.gateway.centre.x, anchors.gateway.widthM].join(',') : 'none';
    const key = surroundLayoutKey(areas, baseHeightAt) + '|entrance:' + (entrance ? [entrance.rackStart.xM, entrance.rackStart.zM, entrance.rackEnd.xM, entrance.rackEnd.zM].join(',') : 'none') +
      '|anchors:' + anchorKey + '|gravel:' + (gravelTextures ? 'textured' : 'plain');
    if (surroundBuild && key === surroundKey) return;
    disposeSurround();
    surroundKey = key;
    const layout = deriveSurroundLayout(areas, undefined, anchors ? { anchors } : { entrance });
    if (!layout.available) return;
    surroundLayout = layout;
    surroundBuild = buildSurroundLayer(layout, surroundAssets, { baseHeightAt, gravelTextures });
    scene.add(surroundBuild.rootGroup);
    updateHedgerowTrees();
    updateHedgerowBanks();
    const ext = layout.extent;
    surroundExtentScene = ext ? { minX: ext.minXM, maxX: ext.maxXM, minZ: sceneZFromWorldZ(ext.maxZM), maxZ: sceneZFromWorldZ(ext.minZM) } : null;
  }

  // The central extraction rack line of the current build (the walking path / road layout's shared edge between the two
  // plots, whether or not standing trunks block some of its modules), or null when no two displayed areas share an edge.
  function surroundEntranceOf(build) {
    const road = build && build.ground && build.ground.pathsRoad && build.ground.pathsRoad.road;
    if (!road || !road.edge) return null;
    return { rackStart: { xM: road.edge.start.xM, zM: road.edge.start.zM }, rackEnd: { xM: road.edge.end.xM, zM: road.edge.end.zM } };
  }

  const SAPLING_PICK_RADIUS_PX = 14;

  function pickPlantedSapling(clientX, clientY, rect) {
    const base = new Vector3();
    const top = new Vector3();
    let best = null;
    let bestDistancePx = Infinity;
    let bestDepth = Infinity;
    for (const stem of currentBuild.plantedPickStems) {
      const z = sceneZFromWorldZ(stem.zM);
      base.set(stem.xM, stem.elevationM, z).project(camera);
      top.set(stem.xM, stem.topY, z).project(camera);
      if (base.z < -1 || base.z > 1 || top.z < -1 || top.z > 1) continue;
      const dx = (top.x - base.x) * rect.width / 2;
      const dy = (base.y - top.y) * rect.height / 2;
      const px = clientX - (rect.left + (base.x + 1) * rect.width / 2);
      const py = clientY - (rect.top + (1 - base.y) * rect.height / 2);
      const lengthSquared = dx * dx + dy * dy;
      const along = lengthSquared > 0 ? Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared)) : 0;
      const distance = Math.hypot(px - along * dx, py - along * dy);
      if (distance > SAPLING_PICK_RADIUS_PX) continue;
      // Within the same CSS pixel, prefer the stem closer to the camera.
      const distancePx = Math.round(distance);
      const depth = base.z + along * (top.z - base.z);
      if (distancePx > bestDistancePx || (distancePx === bestDistancePx && depth >= bestDepth)) continue;
      best = stem;
      bestDistancePx = distancePx;
      bestDepth = depth;
    }
    return best;
  }

  function hitTestClientPoint(clientX, clientY) {
    if (!mounted || loading || !canvasEl || !camera || !currentBuild) return null;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const rect = canvasEl.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;

    const t0 = performance.now();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    const mapMode = lastFrame ? lastFrame.mapMode : 'tree';
    let result = null;

    // In Select Tree mode, raycast crowns/trunks/snags/stumps first so angled 3D crown picks hit the frontmost tree.
    if (mapMode === 'tree' && currentBuild.pickableTreeMeshes.length > 0) {
      const hits = raycaster.intersectObjects(currentBuild.pickableTreeMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const lookup = hit.object && hit.object.userData ? hit.object.userData.lookup : null;
        let pick = lookup && hit.instanceId !== undefined ? lookup[hit.instanceId] : null;
        // Custom woodland terrain: a tree behind a rise is hidden by the ground in front of it, so a click on that hillside
        // must not pick it (the engine-height pick ground is the occluder). Flat ground never runs this.
        if (pick && currentBuild.terrain && currentBuild.terrain.present && currentBuild.pickableGroundMeshes.length > 0) {
          const ground = raycaster.intersectObjects(currentBuild.pickableGroundMeshes, false);
          if (ground.length > 0 && ground[0].distance < hit.distance - TERRAIN_PICK_OCCLUSION_M) {
            pick = null;
            terrainPickInfo.occluded += 1;
          }
        }
        if (pick) {
          result = Object.freeze({
            areaId: pick.areaId,
            u: pick.u,
            v: pick.v,
            xM: pick.xM,
            zM: pick.zM,
            elevationM: elevationOf(pick),
            juvenileId: null,
            juvenileAreaId: null,
            treeId: pick.treeId,
            hitKind: 'tree',
          });
        }
      }
    }

    if (!result && mapMode === 'tree') {
      const stem = pickPlantedSapling(clientX, clientY, rect);
      if (stem) {
        const { areaId, juvenileId, u, v, xM, zM, elevationM } = stem;
        result = Object.freeze({ areaId, juvenileId, juvenileAreaId: areaId, u, v, xM, zM, elevationM,
          treeId: null, hitKind: 'juvenile' });
      }
    }

    // Bare ground pick (or cell / plant / spot placement mode).
    if (!result && currentBuild.pickableGroundMeshes.length > 0) {
      const gHits = raycaster.intersectObjects(currentBuild.pickableGroundMeshes, false);
      if (gHits.length > 0) {
        const hit = gHits[0];
        const area = hit.object && hit.object.userData ? hit.object.userData.area : null;
        if (area) {
          const xM = hit.point.x;
          const zM = worldZFromSceneZ(hit.point.z);
          const elevationM = Number.isFinite(hit.point.y) ? hit.point.y : DEFAULT_ELEVATION_M;
          const uv = mapUVFromWorld(area, xM, zM);
          result = Object.freeze({
            areaId: area.areaId,
            u: uv.u,
            v: uv.v,
            xM,
            zM,
            elevationM,
            juvenileId: null,
            juvenileAreaId: null,
            treeId: null,
            hitKind: 'ground',
          });
        }
      }
    }

    lastPickMs = performance.now() - t0;
    pickCount += 1;
    return result;
  }

  // ---- MG-04 hover pill --------------------------------------------------------------------------------------------------
  // Tree under the pointer for the hover pill only (same raycast as picking, but it never counts as a pick).
  function treePickAt(clientX, clientY) {
    if (!mounted || !canvasEl || !camera || !currentBuild || currentBuild.pickableTreeMeshes.length === 0) return null;
    const rect = canvasEl.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(currentBuild.pickableTreeMeshes, false);
    if (hits.length === 0) return null;
    const hit = hits[0];
    const lookup = hit.object && hit.object.userData ? hit.object.userData.lookup : null;
    return lookup && hit.instanceId !== undefined ? lookup[hit.instanceId] || null : null;
  }

  function hideHover(reason) {
    if (hoverEl && !hoverEl.hidden) hoverEl.hidden = true;
    if (hoverInfo.visible || reason) hoverInfo = { ...hoverInfo, visible: false, lastHideReason: reason || hoverInfo.lastHideReason, rect: null };
  }

  // Place the pill beside the crown (right, else left, else above the tip, else below the base), clamped to the view and
  // never over the crown's tip. Text: "<Species> · R<n>-<num>" from the frame (no raw engine ID, no extra stats).
  function showHoverFor(pick) {
    if (!hoverEl || !containerEl || !camera || !pick || !pick.label) { hideHover('no-label'); return; }
    const text = (pick.speciesLabel ? pick.speciesLabel + ' · ' : '') + pick.label;
    if (hoverEl.textContent !== text) hoverEl.textContent = text;
    hoverEl.hidden = false;
    const host = containerEl.getBoundingClientRect();
    const { h: viewH } = containerSize();
    const worldHeight = (camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4);
    const pxPerM = viewH / Math.max(worldHeight, 1e-4);
    const toLocal = (x, y, z) => {
      const v = new Vector3(x, y, sceneZFromWorldZ(z)).project(camera);
      return { x: (v.x + 1) * 0.5 * host.width, y: (1 - v.y) * 0.5 * host.height };
    };
    const apex = toLocal(pick.xM, pick.topY, pick.zM);
    const base = toLocal(pick.xM, pick.elevationM, pick.zM);
    const rPx = Math.max(6, (pick.crownRadiusM || 1) * pxPerM);
    const w = hoverEl.offsetWidth || 120, h = hoverEl.offsetHeight || 24;
    const m = 6;
    const fits = (l, t) => l >= m && t >= m && l + w <= host.width - m && t + h <= host.height - m;
    const coversTip = (l, t) => apex.x > l - 10 && apex.x < l + w + 10 && apex.y > t - 10 && apex.y < t + h + 10;
    const cands = [
      [apex.x + rPx + 10, apex.y + 2],
      [apex.x - rPx - 10 - w, apex.y + 2],
      [apex.x - w / 2, apex.y - h - 12],
      [base.x - w / 2, base.y + 10],
    ];
    let spot = cands.find(([l, t]) => fits(l, t) && !coversTip(l, t));
    if (!spot) {
      const clamp = ([l, t]) => [Math.min(host.width - m - w, Math.max(m, l)), Math.min(host.height - m - h, Math.max(m, t))];
      spot = cands.map(clamp).find(([l, t]) => !coversTip(l, t)) || clamp(cands[3]);
    }
    hoverEl.style.left = Math.round(spot[0]) + 'px';
    hoverEl.style.top = Math.round(spot[1]) + 'px';
    hoverPick = pick;
    hoverInfo = { visible: true, text, areaId: pick.areaId, treeId: pick.treeId, lastHideReason: hoverInfo.lastHideReason,
      rect: [Math.round(spot[0]), Math.round(spot[1]), Math.round(spot[0] + w), Math.round(spot[1] + h)],
      apexPx: [Math.round(apex.x), Math.round(apex.y)],
      // Diagnostics only (never shown): the supplied-asset tier the picked tree is drawn with (growth form, LOD, source GLB,
      // impostor), or null for a procedural / hidden tree.
      assetTier: currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.tierOf(pick.treeId) : null };
  }

  // ---- Pointer cursor over a selectable tree ---------------------------------------------------------------------------
  // An inline cursor style overrides the stylesheet's grab / :active grabbing, so it is set only while the pointer rests
  // on a pickable tree in Select Tree mode and cleared ('' = back to the stylesheet) for ground, drags, other modes and exit.
  function setTreeCursor(onTree) {
    cursorOnTree = Boolean(onTree);
    if (canvasEl) {
      const want = cursorOnTree ? 'pointer' : '';
      if (canvasEl.style.cursor !== want) canvasEl.style.cursor = want;
    }
  }

  function treeCursorAllowed() {
    return mounted && !inspection && Boolean(lastPointer) && !presses.active && Boolean(lastFrame) && lastFrame.mapMode === 'tree';
  }

  function runCursor() {
    cursorRaf = 0;
    setTreeCursor(treeCursorAllowed() && Boolean(treePickAt(lastPointer.x, lastPointer.y)));
  }

  function refreshCursorSoon() {
    if (!treeCursorAllowed()) { setTreeCursor(false); return; }
    // runHover updates the tree cursor in the same pick, so skip scheduling a duplicate cursor raycast.
    if (hoverRaf) return;
    if (!cursorRaf && typeof requestAnimationFrame === 'function') cursorRaf = requestAnimationFrame(runCursor);
  }

  // During an Overhead snap the held tree's pill follows its crown; any other camera move hides the pill (anchored to a crown that
  // just moved on screen), ends the hold and names whatever is now under a still pointer.
  function followCameraMoveWithHover() {
    if (hoverHold && snapInfo.animating) { showHoverFor(hoverHold.pick); return; }
    hoverHold = null;
    hideHover('camera');
    reapplyHoverSoon();
  }

  // Any other camera move under a still pointer (rack focus, centring on a selection, key panning, zoom, R): the named crown
  // has moved, so the pill was hidden; name whatever is under the pointer now, once per frame, as a pointer move would. Not
  // during a drag, an inspection, an Overhead snap (it keeps its own hold) or while anything covers the canvas at the pointer.
  function reapplyHoverSoon() {
    if (!pointerOverCanvas || !treeCursorAllowed() || snapInfo.animating) return;
    if (document.elementFromPoint(lastPointer.x, lastPointer.y) !== canvasEl) return;
    if (cursorRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(cursorRaf);
      cursorRaf = 0;
    }
    hoverPending = { x: lastPointer.x, y: lastPointer.y };
    if (!hoverRaf && typeof requestAnimationFrame === 'function') hoverRaf = requestAnimationFrame(runHover);
  }

  function runHover() {
    hoverRaf = 0;
    const p = hoverPending;
    hoverPending = null;
    if (!p || !mounted || hoverHold) return;
    // The inspection picks nothing; hovering a tree there only shows its Inspect Stand tag and readout.
    if (inspection) { hideHover('inspection'); inspectHoverAt(inspection, p.x, p.y); return; }
    // Hover names a tree only where a click would pick one: hitTestClientPoint ignores trees outside Select Tree mode.
    if (!lastFrame || lastFrame.mapMode !== 'tree') { hideHover('mode'); setTreeCursor(false); return; }
    const pick = treePickAt(p.x, p.y);
    setTreeCursor(Boolean(pick) && !presses.active);
    if (!pick) { hideHover('ground'); return; }
    if (hoverInfo.visible && hoverInfo.areaId === pick.areaId && hoverInfo.treeId === pick.treeId) return; // stays put per tree
    showHoverFor(pick);
  }

  // ---- MG-06 crown opacity ---------------------------------------------------------------------------------------------
  function setCrownOpacityReduced(reduced) {
    if (!primitives || typeof primitives.setCrownOpacity !== 'function') return false;
    // The inspection fader holds the crown materials' recorded state; changing them now would be undone on close.
    if (inspection) return crownOpacityReduced;
    crownOpacityReduced = primitives.setCrownOpacity(Boolean(reduced));
    const btn = byId('view25d-crown-opacity');
    if (btn) btn.setAttribute('aria-pressed', String(crownOpacityReduced));
    drawNow();
    return crownOpacityReduced;
  }

  // ---- Terrain contours toggle -----------------------------------------------------------------------------------------
  // Shows or hides the current build's contour group (display only; nothing is rebuilt and the camera stays put). On flat
  // ground there are no contours: the button is disabled and says why.
  function currentContourView() {
    // Follow the requested view throughout a snap, then the actual angle (as for overhead field tags).
    return overhead && (snapInfo.animating || controls.getPolarAngle() < MIN_POLAR_RAD) ? 'overhead' : 'angled';
  }

  function applyContours() {
    contourView = currentContourView();
    const contoursShown = contourChoices[contourView];
    const group = currentBuild ? currentBuild.terrainContours : null;
    if (group) group.visible = contoursShown;
    const btn = byId('view25d-contours');
    if (!btn) return;
    const available = Boolean(group);
    // Flat ground: hidden as well as disabled, so a flat stand's display controls look exactly as before.
    btn.hidden = !available;
    btn.disabled = !available;
    btn.setAttribute('aria-pressed', String(available && contoursShown));
    btn.title = available ? (contoursShown ? 'Hide the ground contour lines' : 'Show the ground contour lines') : TERRAIN_CONTOURS_FLAT_TITLE;
  }

  // ---- Custom woodland terrain: live read-only probes for the tests (they read the scene as drawn, never change it) -------
  // True only when the object and every parent are visible and the chain reaches the live scene.
  function drawnInLiveScene(object) {
    for (let o = object; o && scene; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; }
    return false;
  }
  const probeFrustum = new Frustum();
  const probeMatrix = new Matrix4();
  const probeScale = new Vector3();
  // Why an object would not be drawn this frame, as the renderer decides it: the object or a parent hidden, outside the
  // live scene, not on a layer the camera draws, no material, a hidden material, zero opacity, colour writes off, empty
  // geometry or draw range, or a zero world scale. Returns the reasons (an empty list means it is drawn).
  function notRenderedBecause(o) {
    const why = [];
    if (!drawnInLiveScene(o)) why.push('hidden-or-detached');
    if (!camera || !o.layers.test(camera.layers)) why.push('camera-layers');
    const m = o.material;
    if (!m || Array.isArray(m)) why.push('material');
    else {
      if (!m.visible) why.push('material-hidden');
      if (!(m.opacity > 0)) why.push('opacity');
      if (m.colorWrite === false) why.push('color-write');
    }
    const g = o.geometry;
    const vertices = g && g.attributes && g.attributes.position ? g.attributes.position.count : 0;
    const available = g ? (g.index ? g.index.count : vertices) - g.drawRange.start : 0;
    if (!(vertices > 0) || !(Math.min(available, g.drawRange.count) > 0)) why.push('empty-geometry');
    o.getWorldScale(probeScale);
    if (!(Math.abs(probeScale.x * probeScale.y * (o.isSprite ? 1 : probeScale.z)) > 1e-9)) why.push('zero-scale');
    return why;
  }
  // What the contour layer really holds right now: its line meshes (drawable triangles, inside the camera's view) and its
  // label sprites (text, a non-empty texture, inside the view, and the screen rectangle the label placement gave it), each
  // with `rendered` (notRenderedBecause finds nothing) and `notRendered` (the reasons). Build-time counts are not used.
  function liveContours() {
    const group = currentBuild && currentBuild.terrainContours;
    if (!group || !camera) return null;
    camera.updateMatrixWorld();
    probeMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    probeFrustum.setFromProjectionMatrix(probeMatrix);
    const lines = [], labels = [];
    // Each label's on-screen rectangle measured here from the live sprite (projected anchor, world scale times pixels per
    // metre; the sprite stands on its point), independent of what the label placement recorded.
    const { w: vw, h: vh } = containerSize();
    const pxPerM = vh / Math.max((camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4), 1e-4);
    const anchor = new Vector3();
    group.traverse((o) => {
      if (o.isSprite) {
        const img = o.material && o.material.map ? o.material.map.image : null;
        o.getWorldPosition(anchor).project(camera);
        const sx = (anchor.x + 1) * 0.5 * vw, sy = (1 - anchor.y) * 0.5 * vh;
        const wPx = o.scale.x * pxPerM, hPx = o.scale.y * pxPerM;
        const rect = [sx - wPx * o.center.x, sy - hPx * (1 - o.center.y), sx + wPx * (1 - o.center.x), sy + hPx * o.center.y].map((v) => Number(v.toFixed(1)));
        const notRendered = notRenderedBecause(o);
        labels.push({ text: o.userData.text, drawn: drawnInLiveScene(o), rendered: notRendered.length === 0, notRendered,
          textured: Boolean(img && img.width > 0 && img.height > 0), opacity: o.material ? o.material.opacity : 0,
          inView: probeFrustum.intersectsSprite(o), rect, placedRect: o.userData.screenRect || null });
      } else if (o.isMesh) {
        const g = o.geometry;
        const vertices = g && g.attributes && g.attributes.position ? g.attributes.position.count : 0;
        const indexed = g && g.index ? g.index.count : vertices;
        const range = g ? Math.max(0, Math.min(indexed - g.drawRange.start, g.drawRange.count)) : 0;
        const notRendered = notRenderedBecause(o);
        lines.push({ name: o.name, triangles: Math.floor(range / 3), vertices, drawn: drawnInLiveScene(o),
          rendered: notRendered.length === 0, notRendered, opacity: o.material ? o.material.opacity : 0,
          materialVisible: Boolean(o.material && o.material.visible), inView: Boolean(g) && vertices > 0 && probeFrustum.intersectsObject(o) });
      }
    });
    const drawableLines = lines.filter((l) => l.rendered && l.triangles > 0 && l.inView);
    const drawnLabels = labels.filter((l) => l.rendered && l.textured && l.inView);
    return { inScene: drawnInLiveScene(group), viewportPx: [vw, vh], lines, labels, drawableLines: drawableLines.length,
      drawableTriangles: drawableLines.reduce((n, l) => n + l.triangles, 0), drawnLabels: drawnLabels.length,
      labelRects: drawnLabels.map((l) => ({ text: l.text, rect: l.rect })) };
  }
  // Trunk seating as drawn: for up to `limit` live trunk instances (asset tree batches with a pick lookup), the base the
  // instance is drawn at and the drawn floor straight below it (a vertical ray against the visible ground and relief-skin
  // meshes in the scene). Returns { floors, trunks, samples: [{ treeId, xM, zM, baseY, groundY }] }.
  function probeTerrainSeating(limit) {
    if (!scene || !currentBuild) return null;
    const floors = [], trunks = [];
    scene.traverse((o) => {
      if (!o.isMesh || !drawnInLiveScene(o)) return;
      const u = o.userData || {};
      if ((u.hitKind === 'ground' && !o.isInstancedMesh) || u.role === 'ground-relief') floors.push(o);
      else if (o.isInstancedMesh && u.node === 'Trunk' && Array.isArray(u.lookup) && o.count > 0) trunks.push(o);
    });
    const all = [];
    for (const mesh of trunks) for (let i = 0; i < mesh.count; i++) if (mesh.userData.lookup[i]) all.push([mesh, i]);
    const n = Math.max(1, Math.min(all.length, Number.isFinite(limit) ? limit : 120));
    const ray = new Raycaster();
    const down = new Vector3(0, -1, 0), from = new Vector3(), base = new Vector3();
    const m = new Matrix4();
    const samples = [];
    for (let k = 0; k < n && all.length > 0; k++) {
      const [mesh, i] = all[Math.floor((k * all.length) / n)];
      m.fromArray(mesh.instanceMatrix.array, i * 16).premultiply(mesh.matrixWorld);
      base.setFromMatrixPosition(m);
      from.set(base.x, base.y + 200, base.z);
      ray.set(from, down);
      const hit = ray.intersectObjects(floors, false)[0];
      const pick = mesh.userData.lookup[i];
      samples.push({ treeId: pick.treeId, xM: pick.xM, zM: pick.zM, baseY: Number(base.y.toFixed(4)), groundY: hit ? Number(hit.point.y.toFixed(4)) : null });
    }
    return { floors: floors.length, trunks: all.length, samples };
  }

  function setContoursShown(shown) {
    if (!currentBuild || !currentBuild.terrainContours) { applyContours(); return false; }
    contourChoices[contourView] = Boolean(shown);
    applyContours();
    drawNow();
    return contourChoices[contourView];
  }

  // ---- Quick mark: a stationary right click acts on the already-selected tree ------------------------------------------
  // Owner decision (2026-12-03): once a tree is selected, a right click ANYWHERE on the 2.5D canvas acts on that selected
  // tree, wherever the pointer is (over another tree, bare ground or empty sky). The pointer position is not hit-tested.
  // Gate: Select Tree mode, a tree selected in the frame, and travel <= QUICK_MARK_TRAVEL_PX, so a right-drag orbit never
  // marks. The middle-click Pending Fell toggle was removed (playtest 2026-12-07); the press tracker ignores the middle button. With no tree selected nothing happens. The page's onQuickMark runs the side
  // panel's own command and re-checks the selection, so eligibility, refusals and plan state stay with the engine.
  function tryQuickMark(button, travelPx) {
    const action = QUICK_MARK_ACTIONS[button] || null;
    const outcome = (why, request) => {
      quickMarkInfo = { lastButton: button, lastOutcome: why, lastTravelPx: Number(travelPx.toFixed(2)), pickedAt: request ? 'selection' : null,
        dispatched: quickMarkInfo.dispatched + (request ? 1 : 0), lastRequest: request || null };
      return why;
    };
    if (!action) return outcome('button');
    if (travelPx > QUICK_MARK_TRAVEL_PX) return outcome('drag');
    if (!lastFrame || lastFrame.mapMode !== 'tree') return outcome('mode');
    const sel = lastFrame.selection;
    if (!sel || sel.kind !== 'tree' || !sel.id) return outcome('no-selection');
    if (!deps || typeof deps.onQuickMark !== 'function') return outcome('no-handler');
    // button: the page turns a right click into Crop or Habitat Tree from what the player is choosing (store.js
    // rightClickMarkKind); action stays 'crop' for older callers.
    const request = Object.freeze({ action, areaId: sel.areaId, treeId: sel.id, button });
    outcome('dispatched', request);
    deps.onQuickMark(request);
    return 'dispatched';
  }

  // Wave 2 + playtest controls pass: a stationary middle click (at most MIDDLE_CLICK_TRAVEL_PX of travel) toggles the Stand
  // Inspection, like I. The page decides; this only says what was under the pointer:
  //   { inspecting: true }                              an inspection is open (the page closes it);
  //   { areaId, treeId, hit: 'tree' }                   a tree under the pointer (the page selects it if needed, then opens);
  //   { areaId, treeId, hit: 'ground' }                 open ground: the selected tree (ids null when nothing is selected).
  // Nothing is selected or marked here.
  function middleInspectAt(clientX, clientY, travelPx) {
    const outcome = (why, request) => {
      middleInspectInfo = { lastOutcome: why, requested: middleInspectInfo.requested + (request ? 1 : 0), lastRequest: request || null,
        lastTravelPx: Number.isFinite(travelPx) ? Number(travelPx.toFixed(2)) : null };
      return why;
    };
    if (!(travelPx <= MIDDLE_CLICK_TRAVEL_PX)) return outcome('drag');
    if (!lastFrame || lastFrame.mapMode !== 'tree') return outcome('mode');
    if (!deps || typeof deps.onInspectTree !== 'function') return outcome('no-handler');
    let request;
    if (inspection) {
      request = Object.freeze({ inspecting: true, areaId: null, treeId: null, hit: null });
    } else {
      const hit = hitTestClientPoint(clientX, clientY);
      if (hit && hit.hitKind === 'tree' && hit.treeId && hit.areaId) {
        request = Object.freeze({ inspecting: false, areaId: hit.areaId, treeId: hit.treeId, hit: 'tree' });
      } else {
        const sel = lastFrame.selection;
        const selected = sel && sel.kind === 'tree' && sel.id ? sel : null;
        request = Object.freeze({ inspecting: false, areaId: selected ? selected.areaId : null, treeId: selected ? selected.id : null, hit: 'ground' });
      }
    }
    outcome('requested', request);
    deps.onInspectTree(request);
    return 'requested';
  }

  function inspectTreeHitAt(clientX, clientY) {
    if (!inspection) return null;
    const p = inspectLocalPoint(clientX, clientY);
    const treeId = nearestTreeAt(inspection.overlayResult?.targets || [], p.x, p.y, { solidOnly: true });
    if (!treeId) return null;
    const area = (lastFrame.visibleAreas || []).find((a) => (a.items || []).some((it) => it.treeId === treeId));
    return area ? { hitKind: 'tree', areaId: area.areaId, treeId } : null;
  }

  // The live key scope, shared by keydown and every glide frame so both apply exactly the same rule (cameraKeyAllowed):
  // mounted + visible + (canvas focused or pointer over) + no modal + not typing. `event` is the key event on keydown; a glide
  // frame passes none, so only the current focus is checked for typing.
  function keyScopeContext(event) {
    return {
      mounted,
      visible: Boolean(canvasEl && canvasEl.isConnected && canvasEl.getClientRects().length > 0 && !(containerEl && containerEl.hidden)),
      canvasFocused: Boolean(canvasEl && document.activeElement === canvasEl),
      pointerOver: pointerOverCanvas,
      modalOpen: isModalOpen(document),
      target: event ? event.target : document.activeElement,
      activeElement: document.activeElement,
      event: event || {},
    };
  }

  // One glide step per animation frame while a pan key is held. Movement = speed x elapsed time (capped), so it is the same
  // at any frame rate. It stops (and forgets the keys, so their keyup is left to the page) as soon as the scope no longer
  // holds: pointer left an unfocused canvas, the view was hidden, a dialog opened or typing started mid-glide.
  function stopKeyPan() {
    if (keyPanRaf) cancelAnimationFrame(keyPanRaf);
    keyPanRaf = 0;
    heldPanKeys.clear();
    if (keyPanInfo.active) deps?.onCandidateFrame?.();
    keyPanInfo = { ...keyPanInfo, active: false };
  }
  function startKeyPan() {
    if (keyPanRaf || heldPanKeys.size === 0 || typeof requestAnimationFrame !== 'function') return;
    keyPanLastMs = performance.now();
    keyPanInfo = { ...keyPanInfo, active: true };
    keyPanRaf = requestAnimationFrame(keyPanStep);
  }
  function keyPanStep(now) {
    keyPanRaf = 0;
    if (!camera || !controls || heldPanKeys.size === 0 || !cameraKeyAllowed(keyScopeContext(null))) {
      stopKeyPan();
      return;
    }
    const t = Math.max(Number(now) || 0, performance.now());
    const dtS = (t - keyPanLastMs) / 1000;
    keyPanLastMs = t;
    const dir = cameraRelativePanDirection(heldPanKeys, polarNow().theta);
    const step = keyPanStepM(baseHalfHeight, camera.zoom, dtS);
    if (step > 0 && (dir.x !== 0 || dir.z !== 0)) {
      controls.target.x += dir.x * step;
      controls.target.z += dir.z * step;
      camera.position.x += dir.x * step;
      camera.position.z += dir.z * step;
      controls.update(); // 'change' -> clampControlsTarget (pan limits, ground height) + draw
      keyPanInfo = { ...keyPanInfo, frames: keyPanInfo.frames + 1 };
    }
    keyPanRaf = requestAnimationFrame(keyPanStep);
  }

  function getCameraState() {
    const zoom = camera ? camera.zoom : 1;
    const isFit = Math.abs(zoom - 1.0) < 0.03;
    const centre = controls
      ? Object.freeze({ u: controls.target.x, v: controls.target.z })
      : null;
    return Object.freeze({
      zoom: Number(zoom.toFixed(3)),
      centre,
      isFit,
      canZoomIn: mounted && zoom < controls.maxZoom - 0.05,
      canZoomOut: mounted && zoom > MIN_ZOOM + 0.05,
      canPanNorth: mounted,
      canPanSouth: mounted,
      canPanWest: mounted,
      canPanEast: mounted,
      overhead,
    });
  }

  // ---- Overhead snap and focus (camera only: selection, hover target, Work Plan marks and the scene are untouched) -------
  function polarNow() {
    tmpOffset.copy(camera.position).sub(controls.target);
    tmpSpherical.setFromVector3(tmpOffset);
    return tmpSpherical;
  }

  function setPolar(phi) {
    const s = polarNow();
    s.phi = phi;
    tmpOffset.setFromSpherical(s);
    camera.position.copy(controls.target).add(tmpOffset);
    controls.update(); // fires 'change' -> clamp + draw
  }

  // Stops a running snap animation and its completion timer (a new snap or unmount).
  function cancelSnap() {
    if (snapRaf) cancelAnimationFrame(snapRaf);
    snapRaf = 0;
    if (snapTimer) clearTimeout(snapTimer);
    snapTimer = 0;
  }

  function resetView() {
    cancelSnap();
    snapInfo = { ...snapInfo, animating: false };
    stopKeyPan();
    presses.cancel();
    middleDown = null;
    overhead = false;
    applyContours();
    controls.minPolarAngle = MIN_POLAR_RAD;
    pendingFocusAreaId = null;
    if (loading) {
      hasInitialCameraFit = false;
      pendingZoom = null;
      camera.zoom = 1;
    }
    if (!currentBuild || loading) return;
    skipChangeDraw = true;
    try {
      frameBounds(currentBuild.bounds, true);
      // Reset OrbitControls' active pan/orbit gesture at the fitted pose.
      controls.saveState();
      controls.reset();
    } finally {
      skipChangeDraw = false;
    }
  }

  // The animation runs on requestAnimationFrame, but its end state never depends on frame cadence: a large software-rendered
  // canvas (e.g. SwiftShader at 1920x1080) can take longer than the whole animation per frame, or frames can stop entirely
  // (hidden tab). A completion timer at the animation's duration therefore applies the final angle and ends the snap if the
  // frames have not done so by then; whichever finishes first wins and cancels the other.
  function snapOverhead(cmd) {
    if (!camera || !controls) return;
    overhead = Boolean(cmd.on);
    cancelSnap();
    // Keep the hovered tree (if any) for the whole snap; a hover pick queued before the snap must not replace it. The hold
    // and the animating flag are set before the re-centre below: that pan is part of the snap, and its camera change would
    // otherwise hide the pill (reason "camera") before the hold could be taken.
    if (!hoverHold && hoverInfo.visible && hoverPick && lastPointer) hoverHold = { pick: hoverPick, x: lastPointer.x, y: lastPointer.y };
    hoverPending = null;
    const from = polarNow().phi; // a re-centre is a pure pan, so it never changes this angle
    const to = overhead ? OVERHEAD_POLAR_RAD : DEFAULT_POLAR_RAD;
    snapInfo = { snaps: snapInfo.snaps + 1, lastFromDeg: Number(((from * 180) / Math.PI).toFixed(2)),
      lastToDeg: Number(((to * 180) / Math.PI).toFixed(2)), animating: true };
    applyContours();
    if (overhead && currentBuild) {
      if (Number.isFinite(cmd.xM) && Number.isFinite(cmd.zM)) focusPoint(cmd);
      else {
        const point = overheadGroundPoint(camera, controls.target, currentBuild.pickableGroundMeshes, sampleTargetGroundY);
        centreOnScenePoint(point.x, point.y, point.z);
      }
    }
    // Widen the orbit limit first so the controls never clamp the animation; narrow it again once back at 40 degrees.
    controls.minPolarAngle = OVERHEAD_POLAR_RAD;
    const started = performance.now();
    const generation = mountGeneration;
    const alive = () => mounted && generation === mountGeneration && camera && controls;
    const finish = () => {
      cancelSnap();
      if (!alive()) return;
      setPolar(to);
      if (!overhead) controls.minPolarAngle = MIN_POLAR_RAD;
      snapInfo = { ...snapInfo, animating: false };
      deps?.onCandidateFrame?.();
      // The pointer did not move: the pill stays on the tree hovered before the snap (re-placed beside its crown), and no
      // new tree is named from the still pointer until it moves.
      if (hoverHold) showHoverFor(hoverHold.pick);
    };
    const step = (now) => {
      snapRaf = 0;
      if (!alive()) { cancelSnap(); return; }
      const t = Math.min(1, (Math.max(now, performance.now()) - started) / SNAP_DURATION_MS);
      if (t >= 1) { finish(); return; }
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setPolar(from + (to - from) * eased);
      snapRaf = requestAnimationFrame(step);
    };
    snapRaf = requestAnimationFrame(step);
    snapTimer = setTimeout(() => { snapTimer = 0; finish(); }, SNAP_DURATION_MS);
  }

  // Centre the view on one recorded tree position (engine world metres), keeping the angle and zoom.
  function focusPoint(cmd) {
    if (!camera || !controls || !Number.isFinite(cmd.xM) || !Number.isFinite(cmd.zM)) return;
    const y = Number.isFinite(cmd.elevationM) ? cmd.elevationM : controls.target.y;
    let x = cmd.xM;
    let z = sceneZFromWorldZ(cmd.zM);
    // Optional aimAboveM: centre on a point that high above
    // the ground. The aim itself stays on the ground (the pan limits snap it there): it slides down the line of sight instead,
    // so the raised point lands in the middle of the tilted view and nothing jumps on the next pan.
    if (Number.isFinite(cmd.aimAboveM) && cmd.aimAboveM > 0) {
      const look = camera.getWorldDirection(new Vector3());
      if (look.y < -1e-3) {
        const t = cmd.aimAboveM / -look.y;
        x += look.x * t;
        z += look.z * t;
      }
    }
    centreOnScenePoint(x, y, z);
    // Optional spanM: zoom so a group of trees that far apart fits, with room for their crowns
    // and labels. Never closer than the default framing would allow nor further out than the whole rack.
    if (Number.isFinite(cmd.spanM) && cmd.spanM >= 0) {
      camera.zoom = Math.min(controls.maxZoom, Math.max(1, baseHalfHeight / (cmd.spanM / 2 + 9)));
      camera.updateProjectionMatrix();
      followCameraMoveWithHover();
      refreshCursorSoon();
    }
  }

  // Moves the orbit target (and the camera with it) to a scene point: a pure pan, so zoom and view angles are unchanged.
  function centreOnScenePoint(x, y, z) {
    if (!camera || !controls || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const dx = x - controls.target.x;
    const dy = (Number.isFinite(y) ? y : controls.target.y) - controls.target.y;
    const dz = z - controls.target.z;
    controls.target.set(controls.target.x + dx, controls.target.y + dy, controls.target.z + dz);
    camera.position.set(camera.position.x + dx, camera.position.y + dy, camera.position.z + dz);
    controls.update();
  }

  function setCamera(command) {
    if (!mounted || !camera || !controls) return getCameraState();
    const cmd = command && typeof command === 'object' ? command : { kind: MAP_CAMERA_COMMANDS.SYNC };

    // Wave 2: the Stand Inspection is a camera state, not a lock. The page's zoom buttons zoom the inspection camera; any other
    // camera command (pan, fit, overhead, focus) ends the inspection at once (no glide back, no second press) and then runs
    // from the restored stand view. A sync only refits the viewport.
    if (inspection && cmd.kind === MAP_CAMERA_COMMANDS.ZOOM) {
      const step = Number(cmd.step) || 0;
      if (step !== 0) stepCropInspectionCamera(step > 0 ? '+' : '-', {});
      return getCameraState();
    }
    if (inspection && cmd.kind !== MAP_CAMERA_COMMANDS.SYNC) finishCropInspection('camera', false);

    if (loading && pendingWalkView) {
      if (cmd.kind === MAP_CAMERA_COMMANDS.FIT) pendingWalkView = null; // Reset View, or another woodland
      else if (cmd.kind !== MAP_CAMERA_COMMANDS.SYNC) {
        afterWalkView.push(() => setCamera(cmd));
        return getCameraState();
      }
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.FIT) {
      resetView();
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.ZOOM) {
      const step = Number(cmd.step) || 0;
      const factor = step > 0 ? 1.25 : step < 0 ? 1 / 1.25 : 1;
      camera.zoom = Math.min(controls.maxZoom, Math.max(MIN_ZOOM, camera.zoom * factor));
      if (loading) pendingZoom = camera.zoom;
      camera.updateProjectionMatrix();
      // A zoom does not go through the controls, so it fires no 'change': follow it here (pill and tree cursor).
      followCameraMoveWithHover();
      refreshCursorSoon();
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.PAN) {
      // N / S / E / W buttons: target and camera move together (angle and zoom kept), then the pan limits and the ground height
      // apply through clampControlsTarget.
      const east = Number(cmd.east) || 0;
      const south = Number(cmd.south) || 0;
      const panStepM = Math.max(3, (baseHalfHeight * 0.45) / Math.max(camera.zoom, 0.5));
      const dx = east * panStepM;
      const dz = south * panStepM; // North is -Z, South is +Z
      controls.target.x += dx;
      controls.target.z += dz;
      camera.position.x += dx;
      camera.position.z += dz;
      clampControlsTarget();
      controls.update();
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.OVERHEAD) {
      snapOverhead(cmd);
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.FOCUS) {
      focusPoint(cmd);
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.SET) {
      if (Number.isFinite(cmd.zoom) && cmd.zoom > 0) {
        camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cmd.zoom));
        camera.updateProjectionMatrix();
        followCameraMoveWithHover();
        refreshCursorSoon();
      }
      if (cmd.centre === null && currentBuild) {
        frameBounds(currentBuild.bounds, true);
      }
      drawNow();
      return getCameraState();
    }

    updateFrustum();
    drawNow();
    return getCameraState();
  }

  // ---- Crop Tree inspection: the stand camera flies onto one Crop Tree (display only) ----------------------------------
  // The page hands in the display model (turntable.js buildTurntableModel, from the frozen MapFrame and the engine report).
  // This renderer then: saves the player's camera, glides it in one eased flight onto the Crop Tree while the inspection layer
  // (solid Crop Tree and competitors, neighbour stumps, floor footprints and stem dots) fades in and the rest of the stand and
  // the countryside fade out; lets the player orbit and zoom round the tree; and on close glides back the same way and puts
  // the camera, the controls and every faded material back exactly as they were. No state, pick or command leaves here.

  function poseNow() {
    const s = polarNow();
    return { x: controls.target.x, y: controls.target.y, z: controls.target.z, zoom: camera.zoom, polarRad: s.phi, azimuthRad: s.theta };
  }

  // Places the camera at `pose` (target, angles, zoom) at the fixed orbit distance. controls.update() fires 'change', which
  // draws the frame (clampControlsTarget is off while inspecting).
  function applyPose(pose, distance) {
    controls.target.set(pose.x, pose.y, pose.z);
    tmpSpherical.set(distance, pose.polarRad, pose.azimuthRad);
    tmpOffset.setFromSpherical(tmpSpherical);
    camera.position.copy(controls.target).add(tmpOffset);
    camera.zoom = pose.zoom;
    camera.updateProjectionMatrix();
    controls.update();
  }

  // The part of the view the page's floating controls and panels leave uncovered: { left, top, width, height } in pixels.
  // The page passes its insets on open; without them the whole view is free.
  function inspectionFreeArea(ins) {
    const { w, h } = containerSize();
    const i = ins.insets;
    const left = Math.min(w * 0.4, i.left);
    const top = Math.min(h * 0.45, inspectOverlayTop(ins));
    const width = Math.max(w * 0.35, w - left - Math.min(w * 0.4, i.right));
    const height = Math.max(h * 0.4, h - top - Math.min(h * 0.3, i.bottom));
    return { h, width, height };
  }

  // The framed pose for a view mode, looking from the given camera angles (kept as they are: only the target and zoom
  // change). Orthographic: the zoom makes the framing's visible half-height fit the free area (not the whole view), so
  // nothing framed hides under the page's floating controls.
  function inspectionPose(ins, viewMode, azimuthRad, polarRad) {
    const free = inspectionFreeArea(ins);
    const f = inspectionFraming(ins.model, viewMode, free.width / free.height, polarRad);
    const x = ins.model.crop.xM;
    const z = sceneZFromWorldZ(ins.model.crop.zM);
    return {
      x, y: sampleTargetGroundY(x, z) + f.targetY, z,
      zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (baseHalfHeight * free.height) / (f.halfHeightM * free.h))),
      polarRad: f.polarRad,
      azimuthRad,
    };
  }

  // 0 = the stand as the player left it, 1 = fully inspecting. The shadow map is re-rendered whenever the stand trees go fully
  // out or start coming back, so no hidden tree leaves a shadow behind and no returning tree is missing one.
  function setInspectionProgress(ins, p) {
    const prev = ins.progress;
    ins.progress = Math.min(1, Math.max(0, p));
    if (ins.layer) ins.layer.setProgress(ins.progress);
    if (ins.fader) ins.fader.setAmount(1 - ins.progress);
    if (renderer && ((prev >= 1) !== (ins.progress >= 1) || (prev >= 0.5) !== (ins.progress >= 0.5))) renderer.shadowMap.needsUpdate = true;
  }

  // Which other trees stand between the camera and the inspected trees from the current viewing angle: those are hidden and the stand stops drawing its own copies of them and of every tree the layer draws. Re-checked
  // whenever the camera has turned or tilted by BLOCKER_REFRESH_RAD (zoom and aim never change it: orthographic camera).
  function refreshInspectionBlockers(ins, force) {
    if (!ins || !ins.layer || !ins.hider || !controls) return false;
    const pose = poseNow();
    const last = ins.blockerAngles;
    if (!force && last && Math.abs(shortestAngleDelta(last.azimuthRad, pose.azimuthRad)) < BLOCKER_REFRESH_RAD
      && Math.abs(pose.polarRad - last.polarRad) < BLOCKER_REFRESH_RAD) return false;
    ins.blockerAngles = { azimuthRad: pose.azimuthRad, polarRad: pose.polarRad };
    const blocking = blockingTreeIds(ins.model, ins.blockerAngles, { sceneZ: sceneZFromWorldZ, groundAt: (x, z) => sampleTargetGroundY(x, z) });
    const key = [...blocking].sort().join('|');
    if (!force && key === ins.blockerKey) return false;
    ins.blockerKey = key;
    ins.layer.setFaded(blocking);
    ins.hider.setHidden(ins.layer.coveredTreeIds());
    ins.blockerRefreshes += 1;
    if (renderer) renderer.shadowMap.needsUpdate = true;
    return true;
  }

  function attachInspectionScene() {
    const ins = inspection;
    if (!ins || ins.layer || !scene || !currentBuild) return;
    const assets = primitives && primitives.assets;
    const inputs = inspectStandInputsOf(lastFrame, ins.model);
    ins.inputsKey = inputs.key;
    ins.layer = createInspectionLayer({
      model: ins.model,
      groundAt: (x, z) => sampleTargetGroundY(x, z),
      sceneZ: sceneZFromWorldZ,
      assetRecords: currentBuild.assetLayer ? currentBuild.assetLayer.records : [],
      modelFor: assets && typeof assets.modelFor === 'function' ? (s, v) => assets.modelFor(s, v) : null, // the single LOD0 model
      standBatches: currentBuild.pickableTreeMeshes,
      ghostStrength: ins.ghostStrength,
      ghostOffset: ins.ghostOffset,
      // Competitors the player has ticked for felling are drawn see-through, as they would be once felled. A tick changes
      // the frame's draft, which rebuilds the stand and re-attaches the inspection, so this is always current.
      proposedIds: new Set(lastFrame && Array.isArray(lastFrame.draftIds) ? lastFrame.draftIds : []),
      // Inspect Stand clarity: patch blow-up, the engine light cells and candidate lists already in the frame, and light mode.
      ...ins.display,
      blowUp: ins.blowUp,
      lightCells: inputs.lightCells,
      lightMode: ins.lightMode,
      cropCandidateIds: inputs.cropIds,
      habitatCandidateIds: inputs.habitatIds,
    });
    scene.add(ins.layer.group);
    // Only the management marks fade as a whole; everything else in the stand and the countryside is kept as drawn.
    ins.fader = createMaterialFader([currentBuild.rootGroup], { keep: (obj) => !isInspectionMarkObject(obj) });
    ins.hider = createStandTreeHider({ standBatches: currentBuild.pickableTreeMeshes, assetLayer: currentBuild.assetLayer });
    // The ranked badges stay on top and follow their rivals to the blown-up places (put back exactly on detach).
    ins.badgeShifter = createBadgeShifter(currentBuild.rootGroup.getObjectByName('competitor-badges'), (id) => ins.layer.shiftOf(id));
    syncInspectHud(ins);
    const ringKey = ins.layer.ringKeys.slice().sort().join('|');
    if (ins.onRingKeys && ins.ringKey !== ringKey) {
      ins.ringKey = ringKey;
      ins.onRingKeys(ins.layer.ringKeys);
    }
    ins.attachments += 1;
    refreshInspectionBlockers(ins, true);
    setInspectionProgress(ins, ins.progress);
  }

  // Exact restore of the faded stand, and release of every inspection geometry and material. Safe to call at any time.
  function detachInspectionScene() {
    const ins = inspection;
    if (!ins) return;
    if (ins.fader) {
      ins.fader.restore();
      ins.fader = null;
    }
    if (ins.hider) {
      ins.hider.restore();
      ins.hider = null;
    }
    if (ins.badgeShifter) {
      ins.badgeShifter.restore();
      ins.badgeShifter = null;
    }
    ins.blockerAngles = null;
    ins.blockerKey = null;
    if (ins.layer) {
      ins.layer.dispose(); // also takes its group out of the scene
      ins.layer = null;
    }
    if (renderer) renderer.shadowMap.needsUpdate = true;
  }

  // ---- Inspect Stand clarity and floor light (2026-12-10; display only) ------------------------------------------------
  // The screen overlay draws crown markers, overtopping callouts and tags over the canvas. Nothing here changes the frame, the draft or
  // the engine: a click on a rival sends the same 'rank-toggle' intent as a click on its badge in the stand view.

  function syncInspectHud(ins) {
    if (!ins || !ins.overlay) return;
    ins.overlay.sync({ lightMode: ins.lightMode, lightAvailable: Boolean(ins.layer && ins.layer.lightAvailable), tagMode: ins.tagMode,
      blowUp: ins.blowUp });
    ins.overlayTopPx = null; // the bar may have grown: measured again on the next draw
  }

  // Pixels at the top of the view covered by the inspection bar (measured after the overlay added its controls).
  function inspectOverlayTop(ins) {
    if (ins.overlayTopPx !== null && ins.overlayTopPx !== undefined) return ins.overlayTopPx;
    let top = ins.insets.top;
    const bar = byId('crop-inspect-bar');
    if (bar && !bar.hidden && containerEl && typeof bar.getBoundingClientRect === 'function' && typeof containerEl.getBoundingClientRect === 'function') {
      const b = bar.getBoundingClientRect();
      const c = containerEl.getBoundingClientRect();
      if (b && c && b.height > 0) top = Math.max(top, b.bottom - c.top + 8);
    }
    ins.overlayTopPx = top;
    return top;
  }

  const overlayPoint = new Vector3();
  function refreshInspectOverlay(ins) {
    if (!ins || !ins.overlay || !ins.layer || !camera) return null;
    const { w, h } = containerSize();
    if (ins.overlaySizeKey !== w + 'x' + h) { ins.overlaySizeKey = w + 'x' + h; ins.overlayTopPx = null; } // resized: measure the bar again
    const worldHeight = (camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4);
    camera.updateMatrixWorld();
    const panel = ins.hoverId && byId('branch-controls')?.getBoundingClientRect?.();
    const host = panel?.width && containerEl.getBoundingClientRect();
    const minimap = host && byId('woodland-minimap')?.getBoundingClientRect?.();
    ins.overlayResult = ins.overlay.update({
      opacity: ins.progress,
      items: ins.layer.overlayItems(),
      // View pixels plus depth (normalised device z: smaller is nearer the camera), so the nearest drawn crown wins a click.
      project: (x, y, z) => {
        overlayPoint.set(x, y, z).project(camera);
        return { x: (overlayPoint.x + 1) * 0.5 * w, y: (1 - overlayPoint.y) * 0.5 * h, depth: overlayPoint.z };
      },
      pxPerM: h / Math.max(worldHeight, 1e-4),
      viewport: { width: w, height: h, top: inspectOverlayTop(ins), bottom: ins.insets.bottom > 0 ? ins.insets.bottom : TAG_LAYOUT.bottomBarPx,
        left: ins.insets.left, right: ins.insets.right,
        controls: host ? { left: panel.left - host.left, bottom: panel.bottom - host.top,
          space: minimap?.width ? minimap.left - panel.left - 8 : w - ins.insets.right - (panel.left - host.left) } : null },
      tagMode: ins.tagMode,
      hoverId: ins.hoverId,
      lightAvailable: ins.layer.lightAvailable,
    });
    return ins.overlayResult;
  }

  // Client coordinates -> overlay pixels (the overlay covers the stand container).
  function inspectLocalPoint(clientX, clientY) {
    const r = containerEl && typeof containerEl.getBoundingClientRect === 'function' ? containerEl.getBoundingClientRect() : { left: 0, top: 0 };
    return { x: clientX - r.left, y: clientY - r.top };
  }

  // Hover inside the Inspect Stand: the tree under the pointer gets its tag, crown footprint and readout (pointer cursor on rivals).
  function inspectHoverAt(ins, clientX, clientY) {
    const targets = ins.overlayResult ? ins.overlayResult.targets : [];
    let id = null;
    let clickId = null;
    if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      const p = inspectLocalPoint(clientX, clientY);
      id = nearestTreeAt(targets, p.x, p.y);
      clickId = nearestTreeAt(targets, p.x, p.y, { solidOnly: true });
    }
    // Pointer cursor exactly where a click would preview-fell a rival (previewFellAt uses the same rule).
    setTreeCursor(Boolean(clickId) && targets.some((t) => t.treeId === clickId && t.role === 'rival') && !presses.active);
    if (id === ins.hoverId) return id;
    ins.hoverId = id;
    refreshInspectOverlay(ins);
    return id;
  }

  // Preview Fell from a click on a rival: the page ticks or unticks it in the Fell draft exactly as for a badge click in the
  // stand view (no cut, no time step, no engine call from here). Returns the intent payload, or null for no rival.
  function previewFellAt(ins, clientX, clientY) {
    if (!ins || ins.phase !== 'open' || !lastFrame || !lastFrame.competition || lastFrame.competition.targetTreeId !== ins.model.crop.treeId) return null;
    const p = inspectLocalPoint(clientX, clientY);
    const targets = ins.overlayResult ? ins.overlayResult.targets : [];
    // The nearest solid crown drawn under the pointer (see-through neighbours never block a click on the rival behind them).
    const id = nearestTreeAt(targets, p.x, p.y, { solidOnly: true });
    const target = targets.find((t) => t.treeId === id && t.role === 'rival');
    if (!target) return null;
    const entry = (lastFrame.competition.topFive || [])[target.rank - 1];
    if (!entry || entry.treeId !== id) return null;
    const payload = { areaId: lastFrame.selection && lastFrame.selection.areaId ? lastFrame.selection.areaId : null, treeId: id, rank: target.rank,
      pressed: (lastFrame.draftIds || []).includes(id), disabled: Boolean(entry.blockedReason) };
    lastCompetitorToggle = { ...payload, inspect: true, atMs: Number(performance.now().toFixed(1)) };
    emitIntent(createMapIntent(MAP_INTENT_KINDS.RANK_TOGGLE, payload));
    return payload;
  }

  // One Inspect Stand option: 'light' (off | map | shafts; chosen in the page's Overlays menu, setCropInspectionLight) or
  // 'tags' (hover | ranked; the T key).
  function applyInspectOption(ins, kind, value) {
    if (!ins || inspection !== ins || ins.phase === 'closing') return false;
    if (kind === 'light' && LIGHT_MODES.includes(value)) {
      ins.lightMode = value;
      if (ins.layer) ins.layer.setLightMode(value);
    } else if (kind === 'tags' && TAG_MODES.includes(value)) {
      ins.tagMode = value;
    } else {
      return false;
    }
    syncInspectHud(ins);
    drawNow();
    return true;
  }

  function cancelInspectionFlight(ins) {
    if (!ins) return;
    if (ins.raf) cancelAnimationFrame(ins.raf);
    if (ins.timer) clearTimeout(ins.timer);
    ins.raf = 0;
    ins.timer = 0;
    ins.flying = false;
  }

  // One eased glide from pose `from` to pose `to`, taking the inspection progress from p0 to p1. Like the overhead snap it
  // runs on animation frames, and a timer at the duration guarantees the end state when frames are slow or stop (hidden tab,
  // software rendering). durationMs 0 lands at once (reduced motion). The mouse controls are off while gliding.
  // from / to null: a fade only - the camera is not touched at all (turning the inspection on or off in the stand view).
  function flyInspection(ins, from, to, p0, p1, durationMs, done) {
    cancelInspectionFlight(ins);
    ins.flying = true;
    ins.flights += 1;
    controls.enabled = false;
    const moves = Boolean(from && to);
    const started = performance.now();
    const alive = () => inspection === ins && mounted && Boolean(camera && controls);
    const frame = (t) => {
      const e = easeInOutCubic(t);
      setInspectionProgress(ins, p0 + (p1 - p0) * e);
      if (moves) applyPose(flightPose(from, to, e), ins.distance);
      else drawNow();
    };
    const finish = () => {
      cancelInspectionFlight(ins);
      if (!alive()) return;
      frame(1);
      done();
    };
    if (!(durationMs > 0)) {
      finish();
      return;
    }
    const step = (now) => {
      ins.raf = 0;
      if (!alive()) { cancelInspectionFlight(ins); return; }
      const t = (Math.max(Number(now) || 0, performance.now()) - started) / durationMs;
      if (t >= 1) { finish(); return; }
      frame(t);
      ins.raf = requestAnimationFrame(step);
    };
    ins.raf = requestAnimationFrame(step);
    ins.timer = setTimeout(() => { ins.timer = 0; finish(); }, durationMs);
  }

  // Back to free orbit / zoom round the Crop Tree after a glide.
  function settleInspection(ins) {
    ins.phase = 'open';
    ins.keyGoal = null;
    controls.enabled = true;
    drawNow();
  }

  // Save the actual position as well as the orbit angles. Reconstructing it near vertical loses precision.
  function workingCameraOf() {
    return { pose: poseNow(), position: camera.position.clone(), distance: camera.position.distanceTo(controls.target),
      overhead, minPolarAngle: controls.minPolarAngle };
  }

  // Unlike the public zoom readout this is unrounded. A walk can outlive a page reload.
  let pendingWalkView = null;
  let afterWalkView = []; // camera commands given while that view waits for the stand; they are played after it
  function walkView() {
    if (!camera || !controls || loading) return null;
    const { pose, position, overhead, minPolarAngle } = workingCameraOf();
    return { pose, position: position.toArray(), overhead, minPolarAngle };
  }

  function restoreWalkView(view) {
    if (!view?.pose || view.position?.length !== 3 || !Array.isArray(view.position) ||
        ![...view.position, view.pose.x, view.pose.y, view.pose.z, view.pose.zoom, view.minPolarAngle].every(Number.isFinite) ||
        view.pose.zoom <= 0 || typeof view.overhead !== 'boolean') return;
    if (loading || !camera || !controls) { pendingWalkView = view; afterWalkView = []; return; }
    applyWalkView(view);
    drawNow();
  }

  function applyWalkView(view) {
    cancelSnap();
    overhead = view.overhead;
    controls.minPolarAngle = view.minPolarAngle;
    controls.target.set(view.pose.x, view.pose.y, view.pose.z);
    camera.position.fromArray(view.position);
    camera.zoom = view.pose.zoom;
    camera.updateProjectionMatrix();
    skipChangeDraw = true; // the pan limits may move this view for a moment: only the exact one is drawn
    try {
      controls.update();
    } finally {
      skipChangeDraw = false;
    }
    controls.target.set(view.pose.x, view.pose.y, view.pose.z);
    camera.position.fromArray(view.position);
    camera.updateMatrixWorld();
    applyContours();
  }

  function openCropInspection(spec) {
    if (!mounted || !camera || !controls || !scene || !currentBuild || inspection) return false;
    if (!spec || !spec.model || !spec.model.crop) return false;
    const working = workingCameraOf();
    cancelSnap();
    snapInfo = { ...snapInfo, animating: false };
    stopKeyPan();
    presses.cancel();
    hoverHold = null;
    hoverPending = null;
    hideHover('inspection');
    setTreeCursor(false);
    const ins = {
      model: spec.model,
      ghostStrength: GHOST_OPACITY[spec.ghostStrength] ? spec.ghostStrength : DEFAULT_GHOST_STRENGTH,
      // Settings: Stand Inspection contrast as an opacity offset for the see-through trees (turntable.js ghostOpacityOffsetOf).
      ghostOffset: Number.isFinite(spec.ghostOffset) ? spec.ghostOffset : 0,
      viewMode: DEFAULT_VIEW_MODE, // the only framing (no Whole trees / Floor close-up toggle; the wheel zooms)
      reducedMotion: Boolean(spec.reducedMotion),
      insets: inspectionInsetsOf(spec.viewInsets),
      areaKey: visibleAreaKeyOf(lastFrame),
      // The page's "Reduce crown opacity" aid is paused while inspecting (the Crop Tree and competitors must be solid) and
      // switched back on after the exact restore.
      crownAidPaused: Boolean(crownOpacityReduced && primitives && typeof primitives.setCrownOpacity === 'function'),
      onEnd: typeof spec.onEnd === 'function' ? spec.onEnd : null,
      onRingKeys: typeof spec.onRingKeys === 'function' ? spec.onRingKeys : null,
      ringKey: null,
      phase: 'preparing',
      openedAtMs: performance.now(),
      preparedMs: null,
      progress: 0,
      reason: null,
      distance: Math.max(1, camera.position.distanceTo(controls.target)),
      working,
      savedControls: {
        minPolarAngle: controls.minPolarAngle,
        maxPolarAngle: controls.maxPolarAngle,
        enabled: controls.enabled,
      },
      layer: null,
      fader: null,
      hider: null,
      blockerAngles: null,
      blockerKey: null,
      blockerRefreshes: 0,
      raf: 0,
      timer: 0,
      flying: false,
      flights: 0,
      attachments: 0,
      keyGoal: null,
      display: { showStumps: spec.showStumps, stumpHeightM: spec.stumpHeightM, crownRings: spec.crownRings, cropOverlay: spec.cropOverlay },
      blowUp: Number(spec.blowUp) >= 1 ? Number(spec.blowUp) : DEFAULT_BLOW_UP,
      lightMode: LIGHT_MODES.includes(spec.lightMode) ? spec.lightMode : DEFAULT_LIGHT_MODE,
      tagMode: DEFAULT_TAG_MODE,
      hoverId: null,
      badgeShifter: null,
      overlay: null,
      overlayResult: null,
      overlayTopPx: null,
    };
    if (ins.crownAidPaused) primitives.setCrownOpacity(false); // before the fader records and the layer clones the materials
    inspection = ins;
    // The overlay only draws over the canvas.
    ins.overlay = createInspectStandOverlay({ host: containerEl });
    attachInspectionScene();
    controls.enabled = false;
    // The camera moves only once the stand is ready to be drawn mid-flight, so the flight is smooth the first time too.
    const go = () => {
      if (inspection !== ins || ins.phase !== 'preparing') return;
      ins.phase = 'opening';
      ins.preparedMs = Number((performance.now() - ins.openedAtMs).toFixed(1));
      flyToInspectionTree(ins, INSPECTION_DISPLAY.flightMs);
    };
    // spec.prepare === false skips the wait (Node tests only; the page never passes it).
    const waiting = spec.prepare === false ? null : prepareInspection(ins);
    if (waiting) waiting.then(go);
    else go();
    return true;
  }

  // Centre on the new subject at the current orbit angles, including straight overhead.
  function flyToInspectionTree(ins, duration) {
    const from = poseNow();
    const goal = inspectionPose(ins, ins.viewMode, from.azimuthRad, from.polarRad);
    flyInspection(ins, from, goal, ins.progress, 1, ins.reducedMotion ? 0 : duration, () => settleInspection(ins));
  }

  // Swap the subject layer while keeping the open inspection, display preferences and current camera pose.
  function retargetCropInspection(model, moveCamera, display) {
    const ins = inspection;
    if (!ins || ins.phase === 'closing' || !model?.crop) return false;
    detachInspectionScene();
    ins.model = model;
    if (display) {
      ins.display = display;
      ins.blowUp = display.blowUp;
    }
    ins.hoverId = null;
    attachInspectionScene();
    if (moveCamera) {
      ins.phase = 'opening';
      ins.keyGoal = null;
      flyToInspectionTree(ins, INSPECTION_DISPLAY.reframeMs);
    } else {
      drawNow();
    }
    return true;
  }

  // What the first open waits for before the camera moves (never longer than prepareMaxMs in all), or null when nothing:
  //   1. the stand's tree textures, when they are still decoding at startup; the stand
  //      rebuild that follows hands the inspection over to the new build by itself;
  //   2. the shader programs for the see-through (faded) stand materials and the inspection layer. The first open would
  //      otherwise compile them during the flight, which made it stutter. The materials are put in their mid-flight state for
  //      one synchronous compile request and straight back (nothing is drawn in between), then the browser builds the programs
  //      in the background. Later opens find them ready.
  function prepareInspection(ins) {
    const assets = primitives && primitives.assets;
    const settled = !assets || (assets.settled === undefined ? Boolean(assets.ready || assets.failed) : assets.settled);
    const assetWaits = [];
    if (!settled) {
      if (assets.whenCoreReady && !assets.ready && !assets.failed) assetWaits.push(assets.whenCoreReady);
      if (assets.treesState === 'pending' && assets.whenTreesReady) assetWaits.push(assets.whenTreesReady);
      if (assets.pineState === 'pending' && assets.whenPineReady) assetWaits.push(assets.whenPineReady);
      if (assets.deadwoodTextureStates && assets.whenDeadwoodTexturesReady) {
        for (const [sp, state] of Object.entries(assets.deadwoodTextureStates)) {
          if (state === 'pending' && assets.whenDeadwoodTexturesReady[sp]) assetWaits.push(assets.whenDeadwoodTexturesReady[sp]);
        }
      }
      if (assetWaits.length === 0 && assets.whenReady) assetWaits.push(assets.whenReady);
    }
    const canCompile = Boolean(renderer && typeof renderer.compile === 'function');
    if (assetWaits.length === 0 && !canCompile) return null;
    // One synchronous compile request while the camera still stands at the player's view (nothing moves, so the short wait is
    // not seen); the async variant needs a WebGL extension that software renderers lack, and then throws inside Three.js.
    const warm = () => {
      if (inspection !== ins || ins.phase !== 'preparing' || !renderer || !scene || !camera || typeof renderer.compile !== 'function') return;
      if (!ins.layer || !ins.fader) return;
      ins.fader.setAmount(0.5);
      ins.layer.setProgress(0.5);
      try {
        if (typeof ins.layer.warmShaders === 'function') ins.layer.warmShaders(renderer, camera);
        renderer.compile(scene, camera);
      } catch {
        // a failed warm-up only means the first flight compiles as before
      } finally {
        ins.fader.setAmount(1);
        ins.layer.setProgress(0);
      }
    };
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const assetsDone = assetWaits.length
      ? Promise.race([Promise.all(assetWaits.map((p) => Promise.resolve(p).catch(() => {}))), sleep(INSPECTION_DISPLAY.prepareMaxMs)])
      : Promise.resolve();
    // After the warm-up, one task's pause lets the browser paint before the first flight frame.
    return assetsDone.then(() => { warm(); return sleep(0); });
  }

  // Puts everything back exactly and tells the page once. silent: no onEnd (the renderer itself is going away).
  function finishCropInspection(reason, silent) {
    const ins = inspection;
    if (!ins) return;
    cancelInspectionFlight(ins);
    detachInspectionScene();
    if (ins.overlay) {
      ins.overlay.dispose(); // the SVG layer and the controls it added to the inspection bar
      ins.overlay = null;
      ins.overlayResult = null;
    }
    if (ins.crownAidPaused && primitives && !primitives.disposed) primitives.setCrownOpacity(true);
    if (camera && controls) {
      // Exact restore of the working stand camera saved on open (target, angles, zoom, overhead state).
      const saved = ins.savedControls;
      const working = ins.working;
      controls.enabled = saved.enabled;
      controls.maxPolarAngle = saved.maxPolarAngle;
      overhead = working.overhead;
      controls.minPolarAngle = Math.min(working.minPolarAngle, working.pose.polarRad);
      skipChangeDraw = true;
      try {
        controls.target.set(working.pose.x, working.pose.y, working.pose.z);
        camera.position.copy(working.position);
        camera.zoom = working.pose.zoom;
        camera.updateProjectionMatrix();
        controls.update();
        camera.position.copy(working.position);
      } finally { skipChangeDraw = false; }
      controls.minPolarAngle = working.minPolarAngle;
      camera.updateMatrixWorld();
      lastInspectionRestore = { ...working.pose, overhead: working.overhead };
    }
    inspection = null;
    inspectionCycles += 1;
    if (renderer) renderer.shadowMap.needsUpdate = true;
    drawNow();
    // A close can start during a scene rebuild. Notify the page after the rebuild's call stack unwinds.
    if (!silent && ins.onEnd) Promise.resolve().then(() => ins.onEnd({ reason }));
  }

  // Glide back to the saved stand view (from wherever the camera is, mid-flight included) and restore. A second close while
  // already gliding back lands at once. options: { immediate, reason }.
  function closeCropInspection(options) {
    const ins = inspection;
    if (!ins) return false;
    const o = options && typeof options === 'object' ? options : {};
    if (ins.phase === 'closing') {
      finishCropInspection(ins.reason || 'closed', false);
      return true;
    }
    if (ins.phase === 'preparing') {
      // The camera has not moved yet: nothing to glide back from.
      finishCropInspection(typeof o.reason === 'string' ? o.reason : 'closed', false);
      return true;
    }
    ins.phase = 'closing';
    ins.reason = typeof o.reason === 'string' ? o.reason : 'closed';
    ins.keyGoal = null;
    const duration = o.immediate ? 0 : returnDurationMs(ins.progress, ins.reducedMotion);
    flyInspection(ins, null, null, ins.progress, 0, duration, () => finishCropInspection(ins.reason, false));
    return true;
  }

  function setCropInspectionGhost(name) {
    const ins = inspection;
    if (!ins || ins.phase === 'closing' || !GHOST_OPACITY[name]) return false;
    ins.ghostStrength = name;
    if (ins.layer) ins.layer.setGhostStrength(name);
    drawNow();
    return true;
  }

  // Settings: the page's Stand Inspection contrast changed while an inspection is open; applied at once, and kept for every
  // later re-attach of the layer (a competitor tick rebuilds it).
  function setCropInspectionGhostOffset(offset) {
    const ins = inspection;
    if (!ins || ins.phase === 'closing' || !Number.isFinite(offset)) return false;
    ins.ghostOffset = offset;
    if (ins.layer) ins.layer.setGhostOffset(offset);
    drawNow();
    return true;
  }

  // Floor light of the open inspection ('off' | 'map' | 'shafts'), from the page's Overlays menu. The Whole trees / Floor
  // close-up toggle is gone (2026-12-11): the inspection always opens on the whole-trees framing and the mouse wheel / + / -
  // zoom from there. Returns true when the inspection took the mode.
  function setCropInspectionLight(mode) {
    return applyInspectOption(inspection, 'light', mode);
  }

  // Keyboard orbit / zoom (turntable.js cameraKeyStep: arrows, + / = / -; Ctrl / Meta / Alt chords are left to the browser).
  // Each press glides briefly; presses that arrive mid-glide build on the glide's goal, so a held key keeps a steady pace.
  // Returns true when the key moved the camera.
  function stepCropInspectionCamera(key, modifiers) {
    const ins = inspection;
    if (!ins || ins.phase !== 'open') return false;
    const step = cameraKeyStep(key, modifiers);
    if (!step) return false;
    const now = poseNow();
    const base = ins.keyGoal || now;
    const { w, h } = containerSize();
    const f = inspectionFraming(ins.model, ins.viewMode, w / h, base.polarRad);
    const next = applyCameraStep({ azimuthRad: base.azimuthRad, polarRad: base.polarRad, halfHeightM: baseHalfHeight / base.zoom }, step, {
      minPolarRad: ins.savedControls.minPolarAngle,
      maxPolarRad: ins.savedControls.maxPolarAngle,
      minHalfHeightM: Math.max(f.minHalfHeightM, baseHalfHeight / MAX_ZOOM),
      maxHalfHeightM: Math.min(Math.max(f.maxHalfHeightM, f.minHalfHeightM), baseHalfHeight / MIN_ZOOM),
    });
    // The turn is measured from where the camera is now, capped ahead of it, so a fast key repeat can never pile the goal up
    // past half a turn (the glide would then take the short way round, backwards).
    const azimuthRad = keyGlideAzimuth(now.azimuthRad, ins.keyGoal ? ins.keyGoal.azimuthRad : null, step.azimuthRad);
    const goal = { ...base, polarRad: next.polarRad, azimuthRad, zoom: baseHalfHeight / next.halfHeightM };
    ins.keyGoal = goal;
    flyInspection(ins, poseNow(), goal, 1, 1, ins.reducedMotion ? 0 : INSPECTION_KEY_GLIDE_MS, () => settleInspection(ins));
    return true;
  }

  function getCropInspectionState() {
    const ins = inspection;
    if (!ins) return Object.freeze({ active: false, phase: null, cycles: inspectionCycles });
    return Object.freeze({
      active: true,
      phase: ins.phase,
      flying: ins.flying,
      progress: Number(ins.progress.toFixed(4)),
      viewMode: ins.viewMode,
      ghostStrength: ins.ghostStrength,
      ghostOffset: ins.ghostOffset,
      ghostOpacity: ins.layer ? ins.layer.ghostOpacity : null,
      neighbourRadiusM: ins.model.neighbourRadiusM,
      cropTreeId: ins.model.crop.treeId,
      preparedMs: ins.preparedMs,
      cycles: inspectionCycles,
      blowUp: ins.blowUp,
      lightMode: ins.lightMode,
      lightAvailable: Boolean(ins.layer && ins.layer.lightAvailable),
      tagMode: ins.tagMode,
      hoverId: ins.hoverId,
    });
  }

  let loading = false;
  let veil = null;
  let switchingSpecies = false;
  let loadTimer = null;
  let revealFrame = null;
  let gpuFence = null;
  const installed = new Set();
  const retries = new Map();
  const background = new Map();
  // Scots pine and Sitka spruce packs that the shown stand does not draw are loaded in idle time a few seconds after it
  // appears, one at a time, so a later switch to a pine or Sitka stand draws at once instead of behind the loading veil.
  // Each is tried once per mount; a failure leaves the normal on-demand load (veil, retries) to the stand that needs it.
  const PRELOAD_PACKS = ['pine', 'sitka-spruce', 'sitkaforms'];
  const PRELOAD_DELAY_MS = 3000;
  const preloadTried = new Set();
  let preloadTimer = null;
  let preloadIdle = null;

  // A background tab can stop animation frames entirely. Count only visible time.
  let remainingMs, startedMs, onDeadline;
  function updateDeadline() {
    if (document.hidden) {
      if (loadTimer !== null) remainingMs -= performance.now() - startedMs;
      clearTimeout(loadTimer);
      loadTimer = null;
    } else if (loadTimer === null) {
      startedMs = performance.now();
      loadTimer = setTimeout(onDeadline, remainingMs);
    }
  }

  function stopDeadline() {
    if (onDeadline) document.removeEventListener('visibilitychange', updateDeadline);
    clearTimeout(loadTimer);
    loadTimer = null;
    onDeadline = null;
  }

  function startDeadline(callback) {
    stopDeadline();
    remainingMs = 30000;
    onDeadline = callback;
    document.addEventListener('visibilitychange', updateDeadline);
    updateDeadline();
  }

  function clearVeil() {
    switchingSpecies = false;
    stopDeadline();
    if (revealFrame !== null) cancelAnimationFrame(revealFrame);
    revealFrame = null;
    if (gpuFence) renderer.getContext().deleteSync(gpuFence);
    gpuFence = null;
    const wasPreparing = Boolean(veil);
    veil?.remove();
    veil = null;
    if (wasPreparing) reportPreparing(false);
  }

  // The page shows its one loading screen (main.js, intro/intro.js) while the stand is being prepared; the in-map veil itself
  // only shields the canvas from input until the first complete draw.
  function reportPreparing(preparing) {
    try { if (deps && typeof deps.onPreparing === 'function') deps.onPreparing(preparing); } catch { /* presentation only */ }
  }

  function failLoading(error, contextLost = false) {
    if (error) console.error('Woodland view unavailable', error);
    // Let the page end inspection, disable controls and restore focus before the canvas disappears.
    if (deps && typeof deps.onContextLost === 'function') deps.onContextLost();
    if (mounted) destroy();
    const notice = byId('view25d-notice');
    if (notice && (!contextLost || notice.hidden)) {
      notice.textContent = 'The woodland could not be displayed. Reload this page to try again.';
      notice.hidden = false;
    }
  }

  function showVeil() {
    clearVeil();
    veil = document.createElement('div');
    veil.className = 'view25d-veil';
    veil.setAttribute('aria-hidden', 'true');
    containerEl.appendChild(veil);
    reportPreparing(true);
  }

  function revealWhenDrawn() {
    // The first complete draw warms the shaders, shadow map and textures. Poll a WebGL2
    // fence without blocking input or redrawing the same frame to reveal it.
    const gl = renderer.getContext();
    gpuFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!gpuFence) throw new Error('Cannot track woodland render');
    gl.flush();
    const check = () => {
      const result = gl.clientWaitSync(gpuFence, 0, 0);
      if (result === gl.WAIT_FAILED || gl.isContextLost()) {
        failLoading(new Error('WebGL fence failed'), gl.isContextLost());
        return;
      }
      if (result === gl.TIMEOUT_EXPIRED) {
        revealFrame = requestAnimationFrame(check);
        return;
      }
      stopDeadline();
      gl.deleteSync(gpuFence);
      gpuFence = null;
      revealFrame = null;
      veil.setAttribute('aria-hidden', 'true');
      veil.classList.add('is-ready');
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) clearVeil();
      else loadTimer = setTimeout(clearVeil, 220);
      schedulePreload(PRELOAD_DELAY_MS);
    };
    // A submitted frame survives even if the driver never signals its fence.
    startDeadline(clearVeil);
    revealFrame = requestAnimationFrame(check);
  }

  function stopPreload() {
    clearTimeout(preloadTimer);
    preloadTimer = null;
    if (preloadIdle !== null) cancelIdleCallback(preloadIdle);
    preloadIdle = null;
  }

  // Without idle callbacks (offline tools, fake test hosts) the packs simply load on demand as before.
  function schedulePreload(delayMs) {
    if (typeof requestIdleCallback !== 'function' || preloadTimer !== null || preloadIdle !== null) return;
    preloadTimer = setTimeout(() => {
      preloadTimer = null;
      preloadIdle = requestIdleCallback(preloadNext, { timeout: 2000 });
    }, delayMs);
  }

  function preloadNext() {
    preloadIdle = null;
    if (!mounted || !primitives) return;
    // Never compete with a first load, a covered species switch or one of these packs already loading for the stand.
    if (loading || veil || PRELOAD_PACKS.some(name => background.has(name))) {
      schedulePreload(PRELOAD_DELAY_MS);
      return;
    }
    const name = PRELOAD_PACKS.find(n => !preloadTried.has(n) && !installed.has(n) && !retries.has(n) && !packFailure(n));
    if (!name) return;
    preloadTried.add(name);
    const kit = primitives;
    const next = () => { if (mounted && primitives === kit) schedulePreload(0); };
    loadInBackground(name).then(next, next);
  }

  function installPrimitives() {
    primitives = createSharedPrimitives();
    // A remount also picks up complete packs cached by a previous woodland.
    for (const name of ['pine', 'sitka-spruce', 'sitkaforms', 'oakforms', 'beechforms', 'deadwood', 'regen']) {
      if (hasPack(name)) installed.add(name);
    }
    configureHedge(primitives.hedgerow);
    configureHedge(primitives.hedgebank);
    primitives.materials.candidateHabitatHaloTop.color.set('#6fbf73');
    primitives.materials.markerDottedTop.opacity = 1;
  }

  function configureHedge(kit) {
    // Geometry's generic kit has its own default fade. Both sibling groups use the same mounted
    // horizon as the ground, including when a material recompiles after a context restore.
    for (const material of kit.resources().materials) {
      // Baked occlusion on the Pass 2 cards is deep. A little diffuse sky and pasture bounce
      // keeps the shaded face readable under the map lights without changing the atlas or COLOR_0.
      if (material.name === 'hedgebank-foliage') {
        material.color.multiplyScalar(1.7);
        material.emissive.setHex(0x1d260f);
      }
      if (material.name === 'hedgebank-bank') material.color.multiplyScalar(1.5);
      const compile = material.onBeforeCompile;
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.uSurroundMistRange.value.w = SURROUND_MIST.fullM;
        if (material.name === 'hedgebank-bank') {
          // The bank has centred 6 m modules and 2.5 m caps starting at zero. Blend the two
          // profile corrections along X. Multiplying by Z leaves the centreline and trunks fixed.
          shader.vertexShader = 'attribute float bankFraction; attribute vec3 bankStart, bankEnd;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', [
              '#include <begin_vertex>',
              'transformed += position.z * mix(bankStart, bankEnd, bankFraction);',
            ].join('\n'));
        }
      };
    }
  }

  function neededPacks() {
    const names = standPacks(lastFrame);
    for (const [name, retry] of retries) {
      if (!names.has(name)) {
        clearTimeout(retry.timer);
        retries.delete(name);
      }
    }
    return [...names].filter(name => !installed.has(name) && !background.has(name) && !retries.has(name));
  }

  function scheduleRetries() {
    // Start backoff after drawing the fallback. Stop after three retries until the group leaves the stand.
    for (const [name, retry] of retries) {
      if (retry.timer || retry.attempt > 3) continue;
      retry.timer = setTimeout(() => {
        if (standPacks(lastFrame).has(name)) loadInBackground(name);
      }, 2000 * 2 ** (retry.attempt - 1));
    }
  }

  function deferPack(name, error) {
    console.error('Woodland pack unavailable: ' + name, error);
    const attempt = (retries.get(name)?.attempt || 0) + 1;
    retries.set(name, { attempt, timer: null });
  }

  const layers = ['hedgerow', 'hedgebank', 'pathroad'];

  async function loadInBackground(name) {
    const kit = primitives;
    const active = () => mounted && primitives === kit;
    // Keep an existing fallback visible on retry. Only a first request needs invisible pick proxies.
    if (!retries.has(name)) kit.assets.pendingPacks.add(name);
    background.set(name, setTimeout(() => cancelPack(name), 30000));
    try {
      await prepareStandPack(name);
      if (!active()) return;
      if (layers.includes(name)) {
        kit.restoreLayer(name);
        if (name !== 'pathroad') configureHedge(kit[name]);
        surroundKey = null;
      } else {
        await kit.assets.addPack(name, async textures => {
          for (const texture of textures) {
            if (!active()) return;
            renderer.initTexture(texture);
            // Let input and drawing run between uploads, without waiting for a visible tab.
            await new Promise(resolve => setTimeout(resolve, 0));
          }
        });
      }
      if (!active()) return;
      if (crownOpacityReduced && !inspection?.crownAidPaused) kit.setCrownOpacity(true);
      installed.add(name);
      retries.delete(name);
    } catch (error) {
      if (!active()) return;
      deferPack(name, error);
    }
    clearTimeout(background.get(name));
    background.delete(name);
    kit.assets.pendingPacks.delete(name);
    if (standPacks(lastFrame).has(name)) {
      lastStructuralKey = null;
      lastOverlayKey = null;
      render(lastFrame);
      scheduleRetries();
    } else retries.delete(name);
  }

  // Asks the driver for the shaders of everything `root` will draw. Hidden pick proxies and empty batches need none, so they
  // are left out (renderer.compile alone would take them too). The lights and the mist come from the whole scene.
  function compileVisible(root) {
    const target = {
      traverse(cb) {
        root.traverseVisible((obj) => {
          if (obj.isInstancedMesh && obj.count === 0) return;
          cb(obj);
        });
      },
      traverseVisible() {}, // compile() looks for extra lights here; the scene already gives them all
    };
    renderer.compile(target, camera, scene);
  }

  // The hedge and bank shaders are the slowest to compile and need only the kits, so the driver starts on them before the
  // stand is built. Each stand-in mesh has the same features as the real ones (instance tint, stem-fit morph, no shadows), because
  // three.js would otherwise compile a second version.
  function precompileHedges() {
    const { hedgerow, hedgebank } = primitives;
    const models = [
      ...(hedgerow.ready ? ['hawthorn-01', 'oak', 'beech-01'].map((name) => hedgerow.modelFor(name)) : []),
      ...(hedgebank.ready ? [hedgebank.modelFor('full_a', 0)] : []),
    ].filter(Boolean);
    const group = new Group();
    for (const { geometry, material } of models.flatMap((model) => model.primitives)) {
      const mesh = new InstancedMesh(geometry, material, 1);
      mesh.setColorAt(0, new Color(1, 1, 1));
      const morphs = geometry.morphAttributes.position;
      if (morphs) mesh.setMorphAt(0, { morphTargetInfluences: morphs.map(() => 0) });
      group.add(mesh);
    }
    renderer.compile(group, camera, scene);
    for (const mesh of group.children) mesh.dispose();
  }

  // Lets input and painting in between two long steps of the first build.
  const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

  async function prepareView(names) {
    const generation = mountGeneration;
    const active = () => mounted && generation === mountGeneration;
    try {
      // A stand change may arrive while another group is decoding. Always build the latest frame.
      while (names.length) {
        startDeadline(() => names.forEach(cancelPack));
        await Promise.all(names.map(async name => {
          try {
            await prepareStandPack(name);
            if (!active()) return;
            installed.add(name);
            retries.delete(name);
          } catch (error) {
            if (!active()) return;
            // Optional display forms fall back to the existing species models.
            if (!layers.includes(name) && !['pine', 'deadwood', 'regen', 'sitkaforms', 'oakforms', 'beechforms'].includes(name)) throw error;
            deferPack(name, error);
          }
        }));
        if (!active()) return;
        stopDeadline();
        names = neededPacks();
      }
      installPrimitives();
      precompileHedges();
      await pause();
      if (!active()) return;
      const a = primitives.assets;
      const groups = [];
      for (const name of layers) {
        if (installed.has(name)) groups.push(name === 'pathroad' ? primitives.pathsRoad : primitives[name]);
      }
      if (installed.has('deadwood')) groups.push(a.deadwoodPack);
      if (installed.has('regen')) groups.push(a.regenPack);
      if (!a.ready || !a.ground || a.treesState !== 'ready' || (installed.has('pine') && a.pineState !== 'ready') ||
          groups.some(group => !group.ready)) throw new Error('Incomplete woodland assets');
      assetsReadyAfterMs ??= Number((performance.now() - mountStartedMs).toFixed(3));
      updateFrustum();
      rebuildSceneIfNeeded(lastFrame, true);
      compileVisible(scene);
      await pause();
      if (!active()) return;
      loading = false;
      // Draws what was built, or first catches up with a stand that changed during a pause (even one with another species,
      // which then keeps the veil until its trees are ready). It also applies the camera chosen
      // meanwhile: a fit, rack or zoom, or the view from before a walk.
      render(lastFrame);
      if (!switchingSpecies) revealWhenDrawn();
      scheduleRetries();
    } catch (error) {
      if (active()) failLoading(error);
    }
  }

  function mount(container, mountDeps) {
    if (mountDeps && typeof mountDeps === 'object') {
      deps = mountDeps;
      if (mountDeps.initialFrame) {
        lastFrame = mountDeps.initialFrame;
      }
    }
    if (mounted) return;
    if (lastFrame) readAhead(standPacks(lastFrame)); // the rest of this stand's packs load while WebGL is being set up
    containerEl = container || byId('view25d-host');
    if (!containerEl) throw new Error('2.5D host container missing');

    canvasEl = document.createElement('canvas');
    canvasEl.className = 'view25d-canvas';
    canvasEl.setAttribute('aria-label', 'Stand Map');
    canvasEl.setAttribute('aria-describedby', 'map-subtitle map-note');
    const gl = typeof canvasEl.getContext === 'function'
      ? canvasEl.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true })
      : null;
    if (!gl) {
      canvasEl = null;
      throw new Error('WebGL2 context unavailable');
    }

    containerEl.replaceChildren(canvasEl);
    hoverEl = document.createElement('div');
    hoverEl.className = 'view25d-hover';
    hoverEl.setAttribute('aria-hidden', 'true');
    hoverEl.hidden = true;
    containerEl.appendChild(hoverEl);

    renderer = new WebGLRenderer({
      canvas: canvasEl,
      context: gl,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    // The countryside surround fades into this mist colour at the edge of the world (orthographic camera: no sky).
    renderer.setClearColor(new Color(SURROUND_PALETTE.mist), 1);
    // Soft directional shadows (percentage-closer filtering with a small blur radius).
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    // The sun and the stand only change when the scene is rebuilt, so the shadow map is re-rendered then (see
    // rebuildSceneIfNeeded) instead of on every orbit / pan / zoom frame.
    renderer.shadowMap.autoUpdate = false;

    scene = new Scene();
    scene.background = new Color(SURROUND_PALETTE.mist);

    // Sunny Irish day lighting rig: bright sky-blue / sunlit meadow-bounce hemisphere, warm-white direct sun with crisp
    // readable shadows, and lifted sky-bounce fill so shaded crown interiors stay rich sunlit shadow rather than near-black.
    const hemi = new HemisphereLight(SUNNY_DAY_LIGHTING.hemiSkyHex, SUNNY_DAY_LIGHTING.hemiGroundHex, SUNNY_DAY_LIGHTING.hemiIntensity);
    scene.add(hemi);
    sun = new DirectionalLight(SUNNY_DAY_LIGHTING.sunHex, SUNNY_DAY_LIGHTING.sunIntensity);
    sun.position.copy(SUN_DIRECTION).multiplyScalar(200);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    sun.shadow.bias = SUNNY_DAY_LIGHTING.sunShadowBias;
    sun.shadow.normalBias = SUNNY_DAY_LIGHTING.sunShadowNormalBias;
    sun.shadow.radius = SUNNY_DAY_LIGHTING.sunShadowRadius;
    scene.add(sun);
    scene.add(sun.target);
    const fill = new DirectionalLight(SUNNY_DAY_LIGHTING.fillHex, SUNNY_DAY_LIGHTING.fillIntensity);
    fill.position.set(SUNNY_DAY_LIGHTING.fillPosition[0], SUNNY_DAY_LIGHTING.fillPosition[1], SUNNY_DAY_LIGHTING.fillPosition[2]);
    scene.add(fill);

    camera = new OrthographicCamera(-30, 30, 20, -20, -400, 1600);
    controls = new OrbitControls(camera, canvasEl);
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.screenSpacePanning = false; // pans along the ground plane, not the screen plane
    controls.mouseButtons = { ...CAMERA_MOUSE_BUTTONS };
    controls.enableDamping = false;
    controls.minPolarAngle = MIN_POLAR_RAD;
    controls.maxPolarAngle = MAX_POLAR_RAD;
    controls.minZoom = MIN_ZOOM;
    controls.maxZoom = MAX_ZOOM;

    mountGeneration += 1;
    mountStartedMs = performance.now();
    assetsReadyAfterMs = null;
    surroundAssets = createSurroundAssets();
    surroundKey = null;

    onControlsChange = () => {
      deps?.onCameraMove?.();
      clampControlsTarget();
      if (inspection) refreshInspectionBlockers(inspection, false); // walking round: other trees come into / leave the way
      followCameraMoveWithHover();
      if (presses.active) setTreeCursor(false); // pan / orbit drag in progress: the stylesheet's grabbing cursor
      else refreshCursorSoon(); // wheel zoom or a programmatic move under a still pointer
      if (!skipChangeDraw) drawNow();
    };
    controls.addEventListener('change', onControlsChange);

    onPointerDown = (event) => {
      pointerOverCanvas = true;
      // The middle button never dollies, zooms or quick-marks. A stationary middle click on a tree opens the Stand Inspection
      // on it (Wave 2; see onPointerUp); the press itself only records where it started.
      if (event.button === 1) { middleDown = { x: event.clientX, y: event.clientY }; return; }
      hoverHold = null;
      hideHover('pointerdown');
      setTreeCursor(false); // let the stylesheet show grabbing while a button is held
      presses.down(event);
    };
    onPointerMove = (event) => {
      pointerOverCanvas = true;
      lastPointer = { x: event.clientX, y: event.clientY };
      // A pointermove at the held position (browsers may send one after layout or camera changes) is not real movement.
      if (hoverHold && event.buttons === 0 && event.clientX === hoverHold.x && event.clientY === hoverHold.y) return;
      hoverHold = null;
      presses.move(event);
      // Any held button means a drag (orbit / pan) or a click in progress: no hover pill while it lasts.
      if (event.buttons !== 0) { hideHover('drag'); setTreeCursor(false); return; }
      if (lastFrame?.mapMode === 'plant') deps?.onPlantHover?.(event.clientX, event.clientY, hitTestClientPoint);
      hoverPending = { x: event.clientX, y: event.clientY };
      if (!hoverRaf) hoverRaf = requestAnimationFrame(runHover);
    };
    onPointerLeave = () => {
      deps?.onPlantLeave?.();
      pointerOverCanvas = false;
      hoverPending = null;
      hoverHold = null;
      lastPointer = null;
      hideHover('exit');
      setTreeCursor(false);
      if (inspection && inspection.hoverId) { inspection.hoverId = null; refreshInspectOverlay(inspection); }
      // Leaving an unfocused canvas ends the key scope: stop any glide now. A focused canvas keeps gliding.
      if (!(canvasEl && document.activeElement === canvasEl)) stopKeyPan();
    };
    // The canvas owns right and middle clicks: no browser context menu and no middle-button autoscroll over the 2.5D view
    // (OrbitControls already swallows contextmenu while enabled; this keeps it true regardless). Elsewhere on the page the
    // browser behaves normally because these listeners sit on the canvas only.
    onContextMenu = (event) => { event.preventDefault(); };
    // The middle press is cancelled on mousedown (that is what stops Chromium's autoscroll; cancelling pointerdown instead
    // would suppress the mousedown and leave autoscroll free to start), and again on mouseup / auxclick, which is where a
    // Linux primary-selection paste would act.
    onMouseDownAux = (event) => { if (event.button === 1) event.preventDefault(); };
    onAuxClick = (event) => { if (event.button === 1) event.preventDefault(); };
    // The wheel over the canvas never scrolls the page: OrbitControls zooms when idle but returns before preventDefault while
    // a pan / orbit drag is held, so this capture listener always prevents the default. While the middle button is held
    // (it is the wheel, and pressing it often rolls a notch) the notch is also stopped before OrbitControls sees it, so a
    // middle press does nothing at all: no zoom, no dolly, no quick mark.
    onWheelDuringPress = (event) => { event.preventDefault(); if ((event.buttons & 4) !== 0) event.stopImmediatePropagation(); };
    canvasEl.addEventListener('contextmenu', onContextMenu);
    canvasEl.addEventListener('mousedown', onMouseDownAux);
    canvasEl.addEventListener('mouseup', onMouseDownAux);
    canvasEl.addEventListener('auxclick', onAuxClick);
    canvasEl.addEventListener('wheel', onWheelDuringPress, { passive: false, capture: true });
    // The canvas can take keyboard focus (clicking it focuses it), so WASD / arrows also work without hovering it.
    canvasEl.tabIndex = 0;

    // ---- WASD / arrow keys: smooth camera-relative panning -----------------------------------------------------------
    // Window capture phase, so the keys are claimed before the page's own shortcuts (the global `w` = Work Plan) when, and
    // only when, cameraKeyAllowed says the 2.5D view owns them. Otherwise the event is left completely untouched.
    onKeyDown = (event) => {
      if (inspection) {
        // The page sends the inspection its orbit / zoom keys itself. Only Shift + T is taken here, and only while inspecting:
        // it switches the Inspect Stand tags between Hover and Ranked (the Crop Tree and its 1-5 competitors; no page
        // shortcut changes).
        const typing = !event.target?.closest?.('#branch-controls') &&
          (isTypingTarget(event.target) || isTypingTarget(typeof document !== 'undefined' ? document.activeElement : null));
        if (inspectStandKeyAction(event, typing) === 'toggle-tags') {
          event.preventDefault();
          event.stopPropagation();
          applyInspectOption(inspection, 'tags', inspection.tagMode === 'ranked' ? 'hover' : 'ranked');
        }
        return;
      }
      const key = cameraPanKeyOf(event);
      if (!key) return;
      if (!cameraKeyAllowed(keyScopeContext(event))) {
        keyPanInfo = { ...keyPanInfo, lastKey: key, lastOutcome: 'ignored', ignored: keyPanInfo.ignored + 1 };
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      heldPanKeys.add(key);
      keyPanInfo = { ...keyPanInfo, lastKey: key, lastOutcome: 'pan', consumed: keyPanInfo.consumed + 1 };
      startKeyPan();
    };
    onKeyUp = (event) => {
      const key = cameraPanKeyOf(event);
      if (!key || !heldPanKeys.has(key)) return;
      heldPanKeys.delete(key);
      event.preventDefault();
      event.stopPropagation();
    };
    onWindowBlur = () => { heldPanKeys.clear(); };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur);
    canvasEl.addEventListener('pointermove', onPointerMove);
    canvasEl.addEventListener('pointerleave', onPointerLeave);

    // MG-06 control in the page (shown only while this renderer is mounted). Always starts opaque.
    crownOpacityReduced = false;
    const crownBtn = byId('view25d-crown-opacity');
    const crownTools = byId('view25d-tools');
    if (crownTools) crownTools.hidden = false;
    if (crownBtn) {
      crownBtn.setAttribute('aria-pressed', 'false');
      onCrownToggle = () => setCrownOpacityReduced(!crownOpacityReduced);
      crownBtn.addEventListener('click', onCrownToggle);
    }
    // The Contours button controls only the current view.
    const contoursBtn = byId('view25d-contours');
    if (contoursBtn) {
      onContoursToggle = () => setContoursShown(!contourChoices[contourView]);
      contoursBtn.addEventListener('click', onContoursToggle);
      applyContours();
    }
    onPointerUp = (event) => {
      if (event.button === 1) {
        const start = middleDown;
        middleDown = null;
        if (start) middleInspectAt(event.clientX, event.clientY, Math.hypot(event.clientX - start.x, event.clientY - start.y));
        return;
      }
      const press = presses.up(event);
      if (press.kind === 'none') return;
      deps?.onCandidateFrame?.(); // a pan or orbit may have settled on either button
      lastPointer = { x: event.clientX, y: event.clientY };
      refreshCursorSoon(); // also after a 'released' chord, so the cursor does not stay on grab
      if (press.kind === 'released') return;
      if (press.button !== 0) {
        if (press.button === 2 && press.kind === 'click' && !inspection &&
            (lastFrame?.mapMode === 'plant' || lastFrame?.mapMode === 'cell')) {
          const hit = hitTestClientPoint(event.clientX, event.clientY);
          if (hit?.hitKind === 'ground') deps?.onSquareClick?.(hit, event.clientX, event.clientY);
        }
        tryQuickMark(press.button, press.travelPx);
        return;
      }
      // Inside inspection, a tree in another rack deliberately switches racks. A rival in this rack still previews Fell.
      if (inspection) {
        if (press.kind === 'click') {
          const hit = inspectTreeHitAt(event.clientX, event.clientY) || hitTestClientPoint(event.clientX, event.clientY);
          if (hit?.hitKind === 'tree' && hit.areaId !== lastFrame.selection?.areaId) {
            emitIntent(createMapIntent(MAP_INTENT_KINDS.SELECT_TREE, { areaId: hit.areaId, treeId: hit.treeId }));
          } else {
            previewFellAt(inspection, event.clientX, event.clientY);
          }
        }
        return;
      }
      if (press.kind === 'drag') return;
      const hit = hitTestClientPoint(event.clientX, event.clientY);
      if (!hit) return;
      const mapMode = lastFrame ? lastFrame.mapMode : 'tree';
      // Playtest fix: a click on a badged competitor of the selected reference toggles its checked state through the same
      // 'rank-toggle' path as the Competitors panel; the reference stays selected.
      const toggle = competitorToggleFor(lastFrame, currentBuild && currentBuild.management ? currentBuild.management.competitorBadges : null, hit);
      if (toggle) {
        lastCompetitorToggle = { ...toggle, atMs: Number(performance.now().toFixed(1)) };
        emitIntent(createMapIntent(MAP_INTENT_KINDS.RANK_TOGGLE, toggle));
        return;
      }
      if (hit.hitKind === 'tree' && hit.treeId && mapMode === 'tree') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.SELECT_TREE, {
          areaId: hit.areaId,
          treeId: hit.treeId,
          u: hit.u,
          v: hit.v,
          xM: hit.xM,
          zM: hit.zM,
          elevationM: hit.elevationM,
        }));
      } else if (hit.hitKind === 'juvenile' && mapMode === 'tree') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.JUVENILE_PICK, {
          areaId: hit.areaId,
          juvenileId: hit.juvenileId,
        }));
      } else {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.PROPOSE_GROUND_POINT, {
          areaId: hit.areaId,
          u: hit.u,
          v: hit.v,
          xM: hit.xM,
          zM: hit.zM,
          elevationM: hit.elevationM,
        }));
      }
    };
    onPointerCancel = () => { presses.cancel(); middleDown = null; setTreeCursor(false); deps?.onCandidateFrame?.(); };
    onContextLost = (event) => {
      event.preventDefault();
      webglErrors += 1;
      failLoading(null, true);
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('pointercancel', onPointerCancel);
    canvasEl.addEventListener('webglcontextlost', onContextLost, false);

    mounted = true;
    hasInitialCameraFit = false;
    activeInstance = api;

    updateFrustum();
    if (lastFrame) render(lastFrame);
  }

  function render(frame) {
    if (frame) {
      lastFrame = frame;
      if (frame.mapMode !== 'tree') hoverHold = null;
      if (frame.mapMode !== 'tree' && hoverInfo.visible) hideHover('mode');
      if (frame.mapMode !== 'tree') setTreeCursor(false);
    }
    if (!mounted || !lastFrame || loading) return;
    const names = neededPacks();
    if (!primitives) {
      showVeil();
      loading = true;
      prepareView(names);
      return;
    }
    for (const name of names) loadInBackground(name);
    // Prepare stumps during planning so the first Execute need not build the stand once without them
    // and again on arrival. Until a tree falls this is an unused pack, outside the structural key.
    if (!installed.has('deadwood') && !background.has('deadwood') && !packFailure('deadwood') &&
        lastFrame.visibleAreas?.some(area => area.items?.some(item =>
          item.status === 'PendingFell' || item.status === 'ApprovedFell'))) {
      loadInBackground('deadwood');
    }
    // The first request hides living trees until their textures are ready. Cover only those frames,
    // including switches during a pending load. Scenery and retry loads can still run unobtrusively.
    const pending = primitives.assets.pendingPacks;
    const waiting = pending.size && [...standPacks(lastFrame)].some(name =>
      (name === 'pine' || name === 'sitka-spruce' || name === 'sitkaforms' || name === 'oakforms' || name === 'beechforms') && pending.has(name));
    if (waiting && !switchingSpecies) {
      showVeil();
      switchingSpecies = true;
    }
    updateFrustum();
    rebuildSceneIfNeeded(lastFrame, false);
    // A rack, fit or zoom chosen while the first build was paused. Only now is the newest stand built, so an earlier fit would
    // frame the one it replaced. The bounds come from the racks and the ground: a stand still waiting for models fits right too.
    if (!inspection) fitCamera();
    if (pendingZoom !== null) {
      camera.zoom = pendingZoom;
      camera.updateProjectionMatrix();
      pendingZoom = null;
    }
    // The view from before a walk comes last, so that no fit replaces it. What the player chose after it still counts.
    if (pendingWalkView) {
      const view = pendingWalkView, commands = afterWalkView;
      pendingWalkView = null;
      afterWalkView = [];
      applyWalkView(view);
      for (const command of commands) command();
    }
    // Inspect Stand: the page reads the engine candidate lists when the inspection opens, so they can arrive in a later frame
    // without a stand rebuild. Take the stand again (exact restore, same progress) when those inputs or the light cells change.
    if (inspection && inspection.layer && inspectStandInputsOf(lastFrame, inspection.model).key !== inspection.inputsKey) {
      detachInspectionScene();
      attachInspectionScene();
    }
    drawNow();
    if (switchingSpecies && !waiting) {
      switchingSpecies = false;
      revealWhenDrawn();
    }
  }

  function setSelection(selection, options) {
    const fallbackAreaId = lastFrame ? lastFrame.areaId : null;
    const raw = selection && typeof selection === 'object' ? selection : { kind: null, areaId: fallbackAreaId, id: null };
    const normalized = Object.freeze({
      kind: raw.kind === 'tree' || raw.kind === 'juvenile' || raw.kind === 'cell' ? raw.kind : null,
      areaId: raw.areaId || fallbackAreaId,
      id: raw.id || null,
    });
    if (lastFrame) {
      lastFrame = Object.freeze({ ...lastFrame, selection: normalized });
      if (!options || options.redraw !== false) {
        rebuildSceneIfNeeded(lastFrame, false);
        drawNow();
      }
    }
  }

  // options.keepCamera: make areaId the active rack without moving the camera. Selecting a tree in another rack uses it, so
  // the first click on a tree outside the active rack never re-fits the view to that rack (the playtest "bounce-out": zoom
  // reset to 1 and the target jumping to the rack centre). Deliberate rack changes (Q / E, the rack strip, the minimap)
  // still frame the rack they switch to.
  function focusArea(areaId, options) {
    if (!areaId || !lastFrame) return false;
    const keepCamera = Boolean(options && options.keepCamera);
    const targetArea = (lastFrame.visibleAreas || []).find((a) => a.areaId === areaId) || null;
    const known = Boolean(targetArea || (Array.isArray(lastFrame.knownAreaIds) && lastFrame.knownAreaIds.includes(areaId)));
    if (!known) return false;
    if (targetArea) {
      lastFrame = Object.freeze({ ...lastFrame, areaId, activeArea: targetArea });
      if (loading && pendingWalkView && !keepCamera && !inspection) {
        afterWalkView.push(() => { pendingFocusAreaId = areaId; fitCamera(); });
      } else if (loading && !keepCamera && !inspection) {
        pendingFocusAreaId = areaId;
        pendingZoom = null;
        camera.zoom = 1;
      } else if (mounted && !loading) {
        if (!options || options.redraw !== false) rebuildSceneIfNeeded(lastFrame, false);
        const ab = currentBuild ? currentBuild.areaBounds.get(areaId) : null;
        if (ab && !keepCamera && !inspection) frameBounds(ab, false);
        pendingFocusAreaId = null;
        if (!options || options.redraw !== false) drawNow();
      }
    } else {
      pendingFocusAreaId = keepCamera ? null : areaId;
    }
    lastFocusArea = { areaId, keepCamera, framed: Boolean(targetArea && !keepCamera && !inspection) };
    return true;
  }

  function destroy() {
    clearVeil();
    stopPreload();
    preloadTried.clear();
    loading = false;
    installed.clear();
    pendingZoom = null;
    afterWalkView = [];
    for (const retry of retries.values()) clearTimeout(retry.timer);
    retries.clear();
    for (const timer of background.values()) clearTimeout(timer);
    background.clear();
    // An open inspection is put back and released first (no onEnd: the page is already tearing this renderer down).
    if (inspection) finishCropInspection('destroyed', true);
    mountGeneration += 1; // invalidates any pending asset-ready callback
    if (controls) {
      if (onControlsChange) controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      controls = null;
    }
    if (canvasEl) {
      if (onPointerDown) canvasEl.removeEventListener('pointerdown', onPointerDown);
      if (onPointerUp) canvasEl.removeEventListener('pointerup', onPointerUp);
      if (onPointerCancel) canvasEl.removeEventListener('pointercancel', onPointerCancel);
      if (onContextLost) canvasEl.removeEventListener('webglcontextlost', onContextLost);
      if (onPointerMove) canvasEl.removeEventListener('pointermove', onPointerMove);
      if (onPointerLeave) canvasEl.removeEventListener('pointerleave', onPointerLeave);
      if (onContextMenu) canvasEl.removeEventListener('contextmenu', onContextMenu);
      if (onMouseDownAux) { canvasEl.removeEventListener('mousedown', onMouseDownAux); canvasEl.removeEventListener('mouseup', onMouseDownAux); }
      if (onAuxClick) canvasEl.removeEventListener('auxclick', onAuxClick);
      if (onWheelDuringPress) canvasEl.removeEventListener('wheel', onWheelDuringPress, { capture: true });
      canvasEl.style.cursor = '';
    }
    if (onKeyDown) window.removeEventListener('keydown', onKeyDown, true);
    if (onKeyUp) window.removeEventListener('keyup', onKeyUp, true);
    if (onWindowBlur) window.removeEventListener('blur', onWindowBlur);
    onKeyDown = null;
    onKeyUp = null;
    onWindowBlur = null;
    stopKeyPan();
    pointerOverCanvas = false;
    keyPanInfo = { active: false, frames: 0, lastKey: null, lastOutcome: 'none', consumed: 0, ignored: 0 };
    if (hoverRaf) cancelAnimationFrame(hoverRaf);
    hoverRaf = 0;
    cancelSnap();
    snapInfo = { ...snapInfo, animating: false };
    overhead = false;
    if (cursorRaf) cancelAnimationFrame(cursorRaf);
    cursorRaf = 0;
    cursorOnTree = false;
    lastPointer = null;
    onContextMenu = null;
    onMouseDownAux = null;
    onAuxClick = null;
    onWheelDuringPress = null;
    quickMarkInfo = { lastButton: null, lastOutcome: 'none', lastTravelPx: null, pickedAt: null, dispatched: 0, lastRequest: null };
    middleDown = null;
    middleInspectInfo = { lastOutcome: 'none', requested: 0, lastRequest: null };
    hoverPending = null;
    hoverHold = null;
    hoverPick = null;
    hideHover('destroyed');
    exampleMarker = halfOutline = reservedTint = reservedLabel = null;
    proposalLabel = null;
    cellMarker = null;
    pinMarker = null;
    tagLayer = tagFrame = null;
    hoverEl = null; // removed with the host's children below
    const crownBtn = byId('view25d-crown-opacity');
    if (crownBtn) {
      if (onCrownToggle) crownBtn.removeEventListener('click', onCrownToggle);
      crownBtn.setAttribute('aria-pressed', 'false');
    }
    const crownTools = byId('view25d-tools');
    if (crownTools) crownTools.hidden = true;
    onCrownToggle = null;
    crownOpacityReduced = false;
    const contoursBtn = byId('view25d-contours');
    if (contoursBtn) {
      if (onContoursToggle) contoursBtn.removeEventListener('click', onContoursToggle);
      contoursBtn.setAttribute('aria-pressed', 'false');
      contoursBtn.disabled = true;
      contoursBtn.hidden = true;
      contoursBtn.title = TERRAIN_CONTOURS_FLAT_TITLE;
    }
    onContoursToggle = null;
    contourChoices.angled = false;
    contourChoices.overhead = true;
    contourView = 'angled';
    onPointerMove = null;
    onPointerLeave = null;
    lastOverlay = null;
    if (currentBuild) {
      if (scene) scene.remove(currentBuild.rootGroup);
      currentBuild.dispose();
      currentBuild = null;
    }
    disposeSurround();
    if (primitives) {
      primitives.dispose();
      primitives = null;
    }
    if (surroundAssets) {
      surroundAssets.dispose(); // shared surround shapes and materials, exactly once
      surroundAssets = null;
    }
    if (sun) {
      if (sun.shadow && typeof sun.shadow.dispose === 'function') sun.shadow.dispose();
      sun = null;
    }
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    if (containerEl) {
      containerEl.replaceChildren();
      containerEl = null;
    }
    canvasEl = null;
    scene = null;
    camera = null;
    deps = null;
    lastFrame = null;
    lastStructuralKey = null;
    lastOverlayKey = null;
    presses.cancel();
    onPointerDown = null;
    onPointerUp = null;
    onPointerCancel = null;
    onContextLost = null;
    onControlsChange = null;
    mounted = false;
    hasInitialCameraFit = false;
    pendingFocusAreaId = null;
    if (activeInstance === api) activeInstance = null;
  }

  function getDiagnostics() {
    let polarAngleDeg = null;
    let azimuthAngleDeg = null;
    if (camera && controls) {
      tmpOffset.copy(camera.position).sub(controls.target);
      tmpSpherical.setFromVector3(tmpOffset);
      polarAngleDeg = Number(((tmpSpherical.phi * 180) / Math.PI).toFixed(2));
      azimuthAngleDeg = Number(((tmpSpherical.theta * 180) / Math.PI).toFixed(2));
    }
    return {
      mounted,
      lastRenderMs: Number(lastRenderMs.toFixed(3)),
      renderCount,
      lastPickMs: Number(lastPickMs.toFixed(3)),
      pickCount,
      webglErrors,
      memory: renderer ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures } : null,
      // Distinct material objects in the scene and compiled shader programs (shared-material reuse evidence; read on demand).
      sceneMaterials: scene ? countSceneMaterials(scene) : null,
      programs: renderer && Array.isArray(renderer.info.programs) ? renderer.info.programs.length : null,
      renderInfo: renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } : null,
      camera: camera && controls ? {
        type: camera.type,
        zoom: Number(camera.zoom.toFixed(3)),
        visibleHeightM: (camera.top - camera.bottom) / camera.zoom,
        polarAngleDeg,
        // Camera elevation above the horizon: 50 at the angled default, ~90 when snapped overhead.
        elevationDeg: polarAngleDeg === null ? null : Number((90 - polarAngleDeg).toFixed(2)),
        overhead,
        snap: { ...snapInfo },
        azimuthAngleDeg,
        position: [Number(camera.position.x.toFixed(2)), Number(camera.position.y.toFixed(2)), Number(camera.position.z.toFixed(2))],
        target: [Number(controls.target.x.toFixed(2)), Number(controls.target.y.toFixed(2)), Number(controls.target.z.toFixed(2))],
      } : null,
      counts: currentBuild ? currentBuild.counts : null,
      // MG-01..MG-13 read-only evidence: what each management graphic was drawn from, the current symbol placement, the
      // hover pill and the crown opacity aid.
      management: currentBuild ? currentBuild.management : null,
      // Read back the live materials and instance colours for the rendered checks.
      standMarks: () => {
        const root = currentBuild.rootGroup;
        const rings = root.getObjectByName('mg-overhead-marker-dotted');
        const colour = new Color();
        const rankRings = currentBuild.management.competitors.filter(c => c.state === 'competitor').map((c, i) => {
          rings.getColorAt(i, colour);
          return { treeId: c.treeId, colour: '#' + colour.getHexString() };
        });
        // Sample an unlettered pixel inside each disc in the badge atlas.
        const atlas = root.getObjectByName('competitor-badges')?.material.uniforms.uMap.value.image;
        const badges = atlas ? currentBuild.management.competitorBadges.map((_, i) => {
          const pixel = atlas.getContext('2d').getImageData((i + 0.2) * atlas.height, atlas.height / 2, 1, 1).data;
          return '#' + Array.from(pixel.slice(0, 3), n => n.toString(16).padStart(2, '0')).join('');
        }) : [];
        return {
          rankRings, badges,
          border: root.children.find(o => o.material?.name === 'mg-rack-border-active')?.name,
          floor: inspection?.layer?.group.children.filter(o => o.material?.name?.startsWith('inspection-rim-'))
            .map(o => [o.material.name, '#' + o.material.color.getHexString()]) || [],
        };
      },
      overlay: lastOverlay ? { ...lastOverlay, placeMs: Number(lastOverlayMs.toFixed(3)) } : null,
      hover: { ...hoverInfo, held: Boolean(hoverHold), domNodes: containerEl ? containerEl.querySelectorAll('.view25d-hover').length : 0 },
      // Selection polish: the canvas cursor actually applied (computed style) and the last right / middle click outcome.
      cursor: canvasEl ? { onTree: cursorOnTree, inline: canvasEl.style.cursor, computed: getComputedStyle(canvasEl).cursor, heldButton: presses.active ? presses.active.button : null } : null,
      quickMark: { ...quickMarkInfo, lastRequest: quickMarkInfo.lastRequest ? { ...quickMarkInfo.lastRequest } : null,
        actions: { ...QUICK_MARK_ACTIONS }, middleButton: 'none (fell quick mark removed)' },
      // Wave 2: a stationary middle click on a tree asks the page for the Stand Inspection (no quick mark, no selection here).
      middleInspect: { ...middleInspectInfo, lastRequest: middleInspectInfo.lastRequest ? { ...middleInspectInfo.lastRequest } : null },
      lastFocusArea: lastFocusArea ? { ...lastFocusArea } : null,
      inspectionRestore: lastInspectionRestore ? { ...lastInspectionRestore } : null,
      // Strategy-game camera controls: button mapping, keyboard glide evidence and the current pan limits (scene X / Z).
      controls: controls ? {
        mouseButtons: { ...controls.mouseButtons },
        keyPan: { ...keyPanInfo, held: [...heldPanKeys], pointerOver: pointerOverCanvas,
          canvasFocused: Boolean(canvasEl && document.activeElement === canvasEl) },
        panLimits: currentBuild ? cameraPanLimits(currentBuild.bounds, surroundExtentScene) : null,
      } : null,
      // Last click on a badged competitor that toggled its checked state (rank-toggle intent) instead of selecting it.
      competitorToggle: lastCompetitorToggle ? { ...lastCompetitorToggle } : null,
      // Crop Tree inspection (display only): phase and progress, what the inspection layer drew and what the fader holds.
      cropInspection: {
        ...getCropInspectionState(),
        layer: inspection && inspection.layer ? inspection.layer.stats() : null,
        fader: inspection && inspection.fader ? inspection.fader.stats() : null,
        hider: inspection && inspection.hider ? inspection.hider.stats() : null,
        assetHidden: currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.stats().hidden : null,
        blockerRefreshes: inspection ? inspection.blockerRefreshes : 0,
        // Inspect Stand overlay (display only): what the last frame drew over the canvas and how many badges follow the blow-up.
        overlay: inspection && inspection.overlayResult ? {
          drawing: Boolean(inspection.overlay && inspection.overlay.drawing),
          tagsShown: inspection.overlayResult.tags.filter((t) => t.shown).length,
          tagged: inspection.overlayResult.tags.filter((t) => t.shown).map((t) => t.id),
          tagsCrowded: inspection.overlayResult.tags.filter((t) => t.crowded).length,
          // Neighbours are hovered on their floor disc / stump only: each disc's centre in view pixels (tests drive hover there).
          hoverDiscs: inspection.overlayResult.targets.filter((t) => t.floorDisc).map((t) => ({ treeId: t.treeId, role: t.role, x: t.cx, y: t.cy })),
          callouts: inspection.overlayResult.callouts.map((c) => c.text),
          markers: inspection.overlayResult.markers.length,
          readout: inspection.overlayResult.readout.slice(),
        } : null,
        badgesMoved: inspection && inspection.badgeShifter ? inspection.badgeShifter.moved : 0,
        flights: inspection ? inspection.flights : 0,
        attachments: inspection ? inspection.attachments : 0,
        controls: controls ? { enabled: controls.enabled, enablePan: controls.enablePan, mouseButtons: { ...controls.mouseButtons },
          minPolarAngle: controls.minPolarAngle, maxPolarAngle: controls.maxPolarAngle } : null,
        sceneChildren: scene ? scene.children.length : null,
        // Picture shift that centres the Crop Tree in the free area ([x, y] px), or null when none is applied.
        viewOffset: camera && camera.view && camera.view.enabled ? [Number(camera.view.offsetX.toFixed(2)), Number(camera.view.offsetY.toFixed(2))] : null,
      },
      // Custom woodland terrain: the Contours toggle and what the current build drew (read-only).
      contours: {
        shown: contourChoices[contourView],
        available: Boolean(currentBuild && currentBuild.terrainContours),
        pickOccluded: terrainPickInfo.occluded,
        labelHeightM: currentBuild && currentBuild.terrainLabelHeightM ? currentBuild.terrainLabelHeightM() : null,
        groupVisible: currentBuild && currentBuild.terrainContours ? currentBuild.terrainContours.visible : null,
        // The layer as drawn now (see liveContours), and the last screen-space label placement.
        live: liveContours(),
        labelPlacement: currentBuild && currentBuild.terrainLabelPlacement ? currentBuild.terrainLabelPlacement() : null,
        // True only when the contour group and every parent are visible and the chain reaches the live scene.
        drawnInScene: (() => {
          const group = currentBuild && currentBuild.terrainContours;
          for (let o = group; o && scene; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; }
          return false;
        })(),
        terrain: currentBuild ? currentBuild.terrain : null,
      },
      crownOpacity: primitives ? {
        reduced: crownOpacityReduced,
        crownMaterials: Object.values(primitives.crownMaterials).map((m) => ({ name: m.name, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite })),
        foliageMaterials: (primitives.assets && primitives.assets.foliageMaterials ? primitives.assets.foliageMaterials : [])
          .map((m) => ({ name: m.name, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite, alphaTest: m.alphaTest })),
      } : null,
      species: currentBuild ? currentBuild.species : null,
      meshes: currentBuild ? currentBuild.meshes : null,
      deadwood: currentBuild ? currentBuild.deadwood : null,
      // Procedural catalogs: drawn for fallback species; for asset species they are invisible pick proxies only.
      crownCatalog: primitives ? primitives.crownCatalog : null,
      trunkCatalog: primitives ? primitives.trunkCatalog : null,
      proceduralCatalogRole: 'fallback species render path + invisible raycast proxies for asset species',
      renderPath: currentBuild ? currentBuild.renderPath : null,
      // Sitka floor pack: per-rack surface / relief / scatter and the Rack 1 / Rack 2 corridor with its drawn strip modules.
      ground: currentBuild ? currentBuild.ground : null,
      // Countryside surround (presentation only): what was drawn round the stand footprint (read-only summary).
      surround: surroundBuild ? surroundBuild.summary : null,
      // Realistic countryside hedgerow trees (sibling 'surround-hedgerow-trees' group; presentation only, zero simulated).
      hedgerowTrees: hedgerowTreesBuild ? hedgerowTreesBuild.summary : {
        drawn: false,
        fallback: Boolean(surroundBuild && surroundBuild.summary && surroundBuild.summary.drawn),
        state: primitives && primitives.hedgerow ? primitives.hedgerow.state : 'unavailable',
        error: primitives && primitives.hedgerow ? primitives.hedgerow.error : null,
        displayOnly: true,
        presentationOnly: true,
        simulatedTrees: 0,
      },
      hedgerow: primitives && primitives.hedgerow && typeof primitives.hedgerow.diagnostics === 'function'
        ? primitives.hedgerow.diagnostics() : null,
      // Earth-and-stone banks (sibling 'surround-hedgerow-banks' group; presentation only) and their shared primitives.
      hedgerowBanks: hedgerowBanksBuild ? hedgerowBanksBuild.summary : {
        drawn: false,
        state: primitives && primitives.hedgebank ? primitives.hedgebank.state : 'unavailable',
        error: primitives && primitives.hedgebank ? primitives.hedgebank.error : null,
        displayOnly: true,
        presentationOnly: true,
        simulatedTrees: 0,
      },
      hedgebank: primitives && primitives.hedgebank && typeof primitives.hedgebank.diagnostics === 'function'
        ? { ...primitives.hedgebank.diagnostics(), lodDistancesM: BANK_DRAW_OPTIONS.lodDistancesM } : null,
      // The leaf-card alpha-to-coverage needs a multisampled (antialiased) drawing buffer: what the WebGL context reports.
      antialias: renderer && typeof renderer.getContext === 'function' && renderer.getContext() && typeof renderer.getContext().getContextAttributes === 'function'
        ? Boolean((renderer.getContext().getContextAttributes() || {}).antialias) : null,
      assets: primitives && primitives.assets && typeof primitives.assets.diagnostics === 'function' ? {
        ...primitives.assets.diagnostics(),
        readyAfterMountMs: assetsReadyAfterMs,
        assetRebuilds: 0, // No incremental readiness rebuilds.
        lodRebuckets,
        // The living asset tree layer: every tree on its single LOD0 model (treeLod 0), per-species / per-form counts, tiers.
        treeLayer: currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.stats() : null,
      } : null,
      // Workshop deadwood / regen packs: per-category counts, fallbacks, placement samples and snag LOD (read-only).
      workshop: currentBuild && typeof currentBuild.workshopDiagnostics === 'function' ? currentBuild.workshopDiagnostics() : null,
      shadows: renderer && sun ? {
        enabled: renderer.shadowMap.enabled,
        mapSize: sun.shadow.mapSize.x,
        groundTexture: Boolean(primitives && primitives.groundTexture),
        groundTextureSource: primitives ? primitives.groundTextureSource : null,
      } : null,
      // Test hook: the drawn tier of one asset tree (species, art variant, growth form, the single LOD0 tier, source GLB), or null.
      assetTierOf(treeId) {
        return currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.tierOf(treeId) : null;
      },
      // Sitka spruce Pass 5 build diagnostics: the source living Sitka draws, its texture groups, forms and edge facings.
      sitka: currentBuild ? currentBuild.sitka || null : null,
      // Sessile oak Pass 2 build diagnostics: the source living oak draws, its texture groups and growth forms (open-grown edge oaks).
      oak: currentBuild ? currentBuild.oak || null : null,
      // European beech Pass 3 build diagnostics: the source living beech draws, its texture groups and its single model.
      beech: currentBuild ? currentBuild.beech || null : null,
      // Test hook: read-only sample of asset tree records (instance translation + the authoritative dimensions used).
      assetTreeSample(limit) {
        if (!currentBuild || !currentBuild.assetLayer) return [];
        return currentBuild.assetLayer.records.slice(0, Math.max(0, limit | 0)).map((r) => ({
          treeId: r.treeId,
          areaId: r.areaId,
          speciesId: r.speciesId,
          variant: r.variant,
          growthForm: r.growthForm || null,
          trunkTranslation: [r.trunkMatrix[12], r.trunkMatrix[13], r.trunkMatrix[14]],
          dims: { ...r.dims },
        }));
      },
      // Test hook (read-only): drawn trunk bases against the drawn floor below them (see probeTerrainSeating).
      probeTerrainSeating(limit) { return probeTerrainSeating(limit); },
      // Test hook: the live contour line meshes and label sprites themselves (nothing is changed here). The browser test
      // hides one layer's materials for a single synchronous frame to measure the other layer's own pixels, then restores
      // them before the frame ends; no player control reaches this.
      contourLayerObjects() {
        const group = currentBuild && currentBuild.terrainContours;
        if (!group) return null;
        const lines = [], labels = [];
        group.traverse((o) => { if (o.isSprite) labels.push(o); else if (o.isMesh) lines.push(o); });
        return { lines, labels };
      },
      // Test/screenshot hook: aim the camera at an authoritative world point (xM, elevation, zM).
      frameWorldPoint(xM, yM, zM, opts) {
        if (!camera || !controls) return null;
        const o = opts || {};
        const polar = Math.min(MAX_POLAR_RAD, Math.max(MIN_POLAR_RAD, Number.isFinite(o.polarDeg) ? (o.polarDeg * Math.PI) / 180 : DEFAULT_POLAR_RAD));
        const azimuth = Number.isFinite(o.azimuthDeg) ? (o.azimuthDeg * Math.PI) / 180 : DEFAULT_AZIMUTH_RAD;
        const dist = camera.position.distanceTo(controls.target) || 140;
        controls.target.set(xM, yM, sceneZFromWorldZ(zM));
        tmpSpherical.set(dist, polar, azimuth);
        tmpOffset.setFromSpherical(tmpSpherical);
        camera.position.copy(controls.target).add(tmpOffset);
        if (Number.isFinite(o.zoom) && o.zoom > 0) camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, o.zoom));
        camera.updateProjectionMatrix();
        // controls.update() fires 'change' -> clampControlsTarget(); honour the requested height for this update only.
        // X/Z are still clamped, and the next user orbit/pan/zoom snaps the target back to the ground as usual.
        // opts.render === false only moves the camera (for cheap candidate scoring with projections / hit tests).
        const draw = o.render !== false;
        honourFramedTargetY = true;
        skipChangeDraw = !draw;
        try {
          controls.update();
        } finally {
          honourFramedTargetY = false;
          skipChangeDraw = false;
        }
        camera.updateMatrixWorld();
        if (draw) drawNow();
        return { zoom: camera.zoom, target: controls.target.toArray() };
      },
      // Renders n frames, forcing GPU completion with a 1-pixel readback, and returns per-frame wall times (ms).
      benchmarkFrames(n) {
        if (!renderer || !scene || !camera) return null;
        const gl = renderer.getContext();
        const px = new Uint8Array(4);
        const times = [];
        for (let i = 0; i < Math.max(1, n | 0); i++) {
          const t0 = performance.now();
          cullHedgerows();
          renderer.render(scene, camera);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          times.push(performance.now() - t0);
        }
        return times;
      },
      projectWorldToClient(xM, yM, zM) {
        if (!camera || !canvasEl) return null;
        const rect = canvasEl.getBoundingClientRect();
        const v = new Vector3(xM, yM, sceneZFromWorldZ(zM)).project(camera);
        return {
          clientX: rect.left + (v.x + 1) * 0.5 * rect.width,
          clientY: rect.top + (1 - v.y) * 0.5 * rect.height,
          ndcX: v.x,
          ndcY: v.y,
        };
      },
      // Test hook: renders one frame and reads back the drawn RGBA at each client point (same task, so no preserved buffer
      // is needed). Used to prove a canopy mark is actually visible over an opaque crown.
      readCanvasPixels(points) {
        if (!renderer || !canvasEl || !Array.isArray(points)) return null;
        drawNow();
        const gl = renderer.getContext();
        const rect = canvasEl.getBoundingClientRect();
        const sx = gl.drawingBufferWidth / Math.max(1, rect.width), sy = gl.drawingBufferHeight / Math.max(1, rect.height);
        const px = new Uint8Array(4);
        return points.map((p) => {
          const x = Math.floor((p.clientX - rect.left) * sx), y = Math.floor(gl.drawingBufferHeight - (p.clientY - rect.top) * sy);
          if (x < 0 || y < 0 || x >= gl.drawingBufferWidth || y >= gl.drawingBufferHeight) return null;
          gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return [px[0], px[1], px[2], px[3]];
        });
      },
      // Test hook: the canopy-height marks under a client point. `hits` uses each object's own raycast (a no-op, so always
      // 0); `geometricHits` raycasts the same objects with Three's stock routine, proving the ray really crosses a mark.
      overheadRaycastAt(clientX, clientY) {
        if (!camera || !canvasEl || !currentBuild) return null;
        const objs = currentBuild.overheadObjects || [];
        const rect = canvasEl.getBoundingClientRect();
        ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(objs, false).length;
        const geometric = [];
        for (const o of objs) {
          const stock = Object.getPrototypeOf(o).raycast;
          const out = [];
          if (typeof stock === 'function') stock.call(o, raycaster, out);
          if (out.length > 0) geometric.push(o.name);
        }
        const pickable = new Set([...currentBuild.pickableTreeMeshes, ...currentBuild.pickableGroundMeshes]);
        return { objects: objs.length, hits, geometricHits: geometric, inPickLists: objs.filter((o) => pickable.has(o)).length };
      },
      hitTestClientPoint,
      focusArea,
      setCamera,
    };
  }

  // Only settled Stand Map frames can give a reliable screen position.
  function candidateView(kind) {
    if (!currentBuild || !camera || inspection || snapInfo.animating || keyPanInfo.active || presses.active) return null;
    const rings = currentBuild.management.candidates[kind];
    return [camera.matrixWorld.elements, camera.projectionMatrix.elements,
      rings.map(r => [r.treeId, r.xM, r.zM, r.overheadY, r.radiusM])];
  }

  // Test the outline against the controls
  // and the painted labels, which are transparent to pointer hit testing.
  function candidateObstruction(kind, status, footTop) {
    const rings = currentBuild?.management.candidates[kind];
    if (!rings?.length || !canvasEl || !camera) return null;
    const bounds = canvasEl.getBoundingClientRect();
    const labels = [...status.children]
      .filter(el => !el.hidden && !el.classList.contains('sr-only'))
      .map(el => el.getBoundingClientRect());
    const stack = status.getBoundingClientRect();
    const pin = pinMarker && !pinMarker.hidden ? pinMarker.getBoundingClientRect() : null;
    const behindPin = (x, y) => pin && x >= pin.left && x <= pin.right && y >= pin.top && y <= pin.bottom;
    const point = new Vector3();
    let shift = 0;
    for (const { xM, zM, overheadY, radiusM } of rings) {
      let exposed = 0, underLabel = 0, bottom = 0;
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12;
        point.set(xM + radiusM * Math.cos(angle), overheadY, sceneZFromWorldZ(zM + radiusM * Math.sin(angle))).project(camera);
        const x = bounds.left + (point.x + 1) * bounds.width / 2;
        const y = bounds.top + (1 - point.y) * bounds.height / 2;
        bottom = Math.max(bottom, y);
        const hit = document.elementFromPoint(x, y);
        if (behindPin(x, y) || (hit !== canvasEl && !status.contains(hit))) continue;
        if (labels.some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) underLabel++;
        else exposed++;
      }
      // Allow a little margin above three quarters of a clear outline.
      if (exposed >= 20) return null;
      if (!shift && exposed + underLabel >= 20) {
        let offset = Math.ceil(bottom - stack.top) + 6;
        if (pin && stack.left < pin.right && stack.right > pin.left &&
            stack.top + offset < pin.bottom && stack.bottom + offset > pin.top) {
          offset = Math.ceil(pin.bottom - stack.top) + 6;
        }
        if (stack.bottom + offset < Math.min(bounds.bottom, footTop)) shift = offset;
      }
    }
    return { shift };
  }

  const api = Object.freeze({
    candidateView,
    candidateObstruction,
    mount,
    render,
    setSelection,
    focusArea,
    destroy,
    hitTestClientPoint,
    setCamera,
    getCameraState,
    backdropLimit: () => renderer?.capabilities.maxTextureSize || 0,
    setBackdrop(snapshot, opacity) {
      if (!primitives) return;
      primitives.setBackdrop(snapshot, opacity);
      drawNow();
    },
    walkView, restoreWalkView,
    getDiagnostics,
    // Optional extension beyond the MapRenderer contract (the 2D renderer has none of these; main.js checks before use).
    openCropInspection,
    retargetCropInspection,
    closeCropInspection,
    setCropInspectionGhost,
    setCropInspectionGhostOffset,
    setCropInspectionLight,
    stepCropInspectionCamera,
    getCropInspectionState,
  });

  return api;
}
